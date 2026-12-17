# /// script
# requires-python = "==3.11.*"
# dependencies = [
#   "chatterbox-tts==0.1.7",  # MIT, archived upstream: hence the pins
#   "torch==2.6.0",
#   "torchaudio==2.6.0",
#   "soundfile==0.14.0",
#   "setuptools==80.9.0",  # resemble-perth still imports pkg_resources
# ]
# [tool.uv]
# exclude-newer = "2026-12-17T00:00:00Z"
# ///
"""Speaks the lines of lines.json in the handler's voice (reference.wav) with Chatterbox Multilingual.
Everything runs on this machine. Use run.sh for the whole pipeline; the two steps here are:

  uv run tts.py takes N [I/OF]  make takes 0..N-1 of each line that needs a clip and has no accepted
                                take yet (I/OF: only this worker's share, to run several side by side);
                                exit status 3 means "run me again, there is more"
  uv run tts.py finish          master the best take of each such line to public/voice/<lang>/<id>.mp3,
                                then rewrite manifest.json and report.json

A line needs a clip when its MP3 is missing or its text, the reference or the settings below changed.
check.py scores the takes in between. Takes live in $VOICES_WORK; the device is $VOICES_DEVICE (mps).
"""
import gc
import hashlib
import json
import logging
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parents[1] / "public" / "voice"
WORK = Path(os.environ.get("VOICES_WORK") or Path(tempfile.gettempdir()) / "handler-voice")
DEVICE = os.environ.get("VOICES_DEVICE", "mps")
MODEL = "Chatterbox Multilingual (chatterbox-tts 0.1.7, weights ResembleAI/chatterbox)"
REFERENCE = HERE / "reference.wav"
REFERENCE_MADE = ("synthetic, by reference.py: Kokoro-82M stock voice am_onyx reading one English sentence at "
                  "speed 0.9; no pitch shift, no recording of a person")

# Take k is spoken with seed k. Takes 3 and up are only made when the first three all failed the check,
# so each of them also moves a knob. cfg_weight 0 keeps the English reference's accent out of the
# other languages (it also transcribed better there: 39 of 48 test takes against 33 at 0.5).
VOICE = {
    "exaggeration": 0.5,
    "temperature": 0.8,
    "cfg_weight": {"en": 0.5, "other": 0.0},
    "retries": [{"temperature": 0.6}, {"cfg_weight": 0.3}, {"temperature": 0.6, "cfg_weight": 0.3},
                {"exaggeration": 0.35}, {"cfg_weight": 0.7}, {"temperature": 1.0}],
}
# One process speaks this many takes, then exits with status MORE and run.sh starts a fresh one: on
# Apple's GPU, PyTorch keeps growing with every new sentence length (8 GB at the start, twice that
# some fifty takes later).
BATCH, MORE = 30, 3
# A pass in check.py needs a ratio of 0.8, and just above that a take often carries an extra word.
# So a line only stops getting takes once one passed this clearly, or two passed and were heard alike
# (then the recogniser just spells the line its own way, as in "come" for "cum").
SETTLED_RATIO = 0.9
# The pitch the voice normally sits at; among equally good takes, one inside this band is preferred.
PITCH_BAND_HZ = (70, 130)
# What the model is told differently from what is written (matched ignoring case, anywhere in the line).
STRESSED = ("сиде́ть ла́пу покажи́ ды́рку ря́дом лежа́ть смотри́ меня́ коле́ни пола́й пожа́луйста поме́дленнее "
            "сильне́е мо́жно ко́нчить спаси́бо лижи́ мои́ сапоги́ откро́й умоля́й ра́но держи́те замко́м хоро́ший "
            "ма́льчик молоде́ц како́й")
SAY = {
    "el": {";": "?"},  # the Greek question mark; the model's own cleanup would make it a comma
    "ja": {"開けろ": "あけろ"},  # the model's kana converter reads it "ひらけろ"
    # Russian is expected with stress marks. The package the model uses to add them is not on PyPI, so
    # the words of the current lines are marked here by hand; a word not listed is left to the model.
    "ru": {word.replace("\u0301", ""): word for word in STRESSED.split()},
}
MASTER = {"lufs": -18.0, "peak_db": -1.0, "lead_ms": 40, "tail_ms": 120, "fade_in_ms": 5, "fade_out_ms": 30,
          "mp3": ["-ac", "1", "-ar", "24000", "-b:a", "48k", "-codec:a", "libmp3lame"]}


def read(path, default=None):
    return json.loads(path.read_text()) if path.exists() else default


def write(path, data):
    text = json.dumps(data, ensure_ascii=False, indent=1) + "\n"
    if not path.exists() or path.read_text() != text:
        draft = path.with_suffix(".tmp")
        draft.write_text(text)
        draft.replace(path)


def sha(*parts):
    return hashlib.sha1(json.dumps(parts, sort_keys=True).encode()).hexdigest()[:12]


def pending():
    """The lines that need a clip, each with its manifest key, takes folder and MP3 path."""
    reference = hashlib.sha1(REFERENCE.read_bytes()).hexdigest()
    manifest = read(HERE / "manifest.json", {})
    lines = []
    for index, line in enumerate(read(HERE / "lines.json")):
        lang, name = line["lang"], line["id"]
        voiced = sha(lang, line["text"], reference, VOICE, SAY.get(lang))
        line |= {"index": index, "key": sha(voiced, MASTER), "mp3": PUBLIC / lang / f"{name}.mp3",
                 "takes": WORK / "takes" / lang / name / voiced}
        if manifest.get(f"{lang}/{name}") != line["key"] or not line["mp3"].exists():
            lines.append(line)
    return lines


def takes(count, share="0/1"):
    worker, workers = map(int, share.split("/"))
    jobs = []
    for line in pending():
        passed = [t for t in map(read, line["takes"].glob("*.json")) if t.get("ok")]
        heard = [re.sub(r"\W", "", t["heard"].lower()) for t in passed]
        settled = any(t["ratio"] >= SETTLED_RATIO for t in passed) or len(set(heard)) < len(heard)
        wanted = min(count, 3) if settled else count  # three takes for every line, more for the unsettled
        if line["index"] % workers == worker:
            jobs += [(line, k) for k in range(wanted) if not (line["takes"] / f"{k}.json").exists()]
    if not jobs:
        return print(f"takes {count} [{share}]: nothing to say")

    import librosa
    import soundfile
    import torch
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS

    logging.getLogger("chatterbox").setLevel(logging.ERROR)  # it warns on every forced stop and Russian line
    model = ChatterboxMultilingualTTS.from_pretrained(device=DEVICE)
    model.prepare_conditionals(str(REFERENCE))
    for n, (line, k) in enumerate(jobs[:BATCH], 1):
        if (line["takes"] / f"{k}.json").exists():  # another worker got there first
            continue
        cfg_weight = VOICE["cfg_weight"].get(line["lang"], VOICE["cfg_weight"]["other"])
        knobs = {"exaggeration": VOICE["exaggeration"], "temperature": VOICE["temperature"], "cfg_weight": cfg_weight}
        if k >= 3:
            knobs |= VOICE["retries"][(k - 3) % len(VOICE["retries"])]
        said = line["text"]
        for written, spoken in SAY.get(line["lang"], {}).items():
            said = re.sub(re.escape(written), spoken, said, flags=re.IGNORECASE)
        torch.manual_seed(k)
        audio = model.generate(said, language_id=line["lang"], **knobs).squeeze().numpy()
        # Keep the speech only, with a short lead-in and tail; "seconds" is the speech itself.
        _, (start, end) = librosa.effects.trim(audio, top_db=40, frame_length=1024, hop_length=128)
        lead, tail = (int(model.sr * MASTER[m] / 1000) for m in ("lead_ms", "tail_ms"))
        line["takes"].mkdir(parents=True, exist_ok=True)
        audio = audio[max(0, start - lead):end + tail]
        soundfile.write(line["takes"] / f"{k}.wav", audio, model.sr)
        write(line["takes"] / f"{k}.json", {"lang": line["lang"], "id": line["id"], "text": line["text"],
                                           "said": said, "seed": k, **knobs,
                                           "seconds": round((end - start) / model.sr, 2),
                                           "medianF0Hz": pitch(audio, model.sr)})
        print(f"takes {count} [{share}]: {n}/{len(jobs)} {line['lang']}/{line['id']} take {k}", flush=True)
        # Housekeeping, or each take is slower than the one before and the process grows into swap:
        # chatterbox 0.1.7 hooks three attention layers on every call and never unhooks them, which
        # also keeps each call's tensors alive, and PyTorch holds on to every GPU buffer it used.
        for layer in model.t3.tfmr.layers:
            layer.self_attn._forward_hooks.clear()
        gc.collect()
        if DEVICE == "mps":
            torch.mps.empty_cache()
    if len(jobs) > BATCH:
        sys.exit(MORE)


def pitch(audio, rate):
    """Median F0 of the voiced frames, in Hz (None when too few frames are voiced to tell)."""
    import librosa
    import numpy as np

    f0, voiced, _ = librosa.pyin(audio, fmin=50, fmax=300, sr=rate)
    f0 = f0[voiced]
    return round(float(np.median(f0)), 1) if len(f0) >= 5 else None


def master(take, mp3):
    """Fades, the same loudness for every clip, MP3 without tags. Returns (seconds, median F0)."""
    import numpy as np
    import pyloudnorm
    import soundfile

    audio, rate = soundfile.read(take, dtype="float32")
    fade_in, fade_out = (int(rate * MASTER[m] / 1000) for m in ("fade_in_ms", "fade_out_ms"))
    audio[:fade_in] *= np.linspace(0, 1, fade_in, dtype="float32")
    audio[-fade_out:] *= np.linspace(1, 0, fade_out, dtype="float32")
    peak = float(np.abs(audio).max())
    loudness = pyloudnorm.Meter(rate).integrated_loudness(audio) if len(audio) >= 0.45 * rate else -np.inf
    if np.isfinite(loudness):  # to the common loudness, but never above the peak ceiling
        gain = min(10 ** ((MASTER["lufs"] - loudness) / 20), 10 ** (MASTER["peak_db"] / 20) / peak)
    else:  # too short to measure: peak at -3 dBFS
        gain = 10 ** (-3 / 20) / peak
    audio *= gain
    mp3.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "-",
                    *MASTER["mp3"], "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
                    "-id3v2_version", "0", "-write_id3v1", "0", str(mp3)], input=audio.tobytes(), check=True)
    return round(len(audio) / rate, 2), pitch(audio, rate)


def finish():
    manifest = read(HERE / "manifest.json", {})
    report = read(HERE / "report.json", {})
    clips = {(c["lang"], c["id"]): c for c in report.get("clips", [])}
    unchecked = []
    for line in pending():
        checked = [read(f) | {"wav": f.with_suffix(".wav")} for f in sorted(line["takes"].glob("*.json"))]
        checked = [t for t in checked if "ratio" in t]
        if not checked:
            unchecked.append(f"{line['lang']}/{line['id']}")
            continue
        # Passing takes first, then the closest to the text, then the voice's usual pitch, then the shortest.
        low, high = PITCH_BAND_HZ
        best = min(checked, key=lambda t: (not t["ok"], -t["ratio"],
                                           not low <= (t["medianF0Hz"] or 0) <= high, t["seconds"]))
        seconds, f0 = master(best["wav"], line["mp3"])
        clips[line["lang"], line["id"]] = {
            "lang": line["lang"], "id": line["id"], "text": line["text"], "heard": best["heard"],
            "ratio": best["ratio"], "seconds": seconds, "medianF0Hz": f0, "takes": len(checked), "ok": best["ok"]}
        manifest[f"{line['lang']}/{line['id']}"] = line["key"]
        print(f"finish: {line['lang']}/{line['id']} {'ok' if best['ok'] else 'NOT OK'} "
              f"(heard {best['heard']!r}, take {best['seed']} of {len(checked)})", flush=True)

    lines = read(HERE / "lines.json")
    write(HERE / "manifest.json", {k: manifest[k] for k in (f"{l['lang']}/{l['id']}" for l in lines) if k in manifest})
    made = [clips[l["lang"], l["id"]] for l in lines if (l["lang"], l["id"]) in clips]
    if made != report.get("clips") or "reference" not in report:
        import soundfile
        reference = {"file": REFERENCE.name, "made": REFERENCE_MADE, "medianF0Hz": pitch(*soundfile.read(REFERENCE))}
        write(HERE / "report.json", {"model": MODEL, "device": DEVICE, "reference": reference,
                                     "settings": {"voice": VOICE, "say": SAY, "master": MASTER}, "clips": made})
    failed = [f"{c['lang']}/{c['id']}" for c in made if not c["ok"]]
    print(f"finish: {len(made)}/{len(lines)} clips, {len(failed)} not ok {failed}")
    if unchecked:
        sys.exit(f"finish: no checked take for {unchecked}")


if __name__ == "__main__":
    {"takes": lambda n, share="0/1": takes(int(n), share), "finish": finish}[sys.argv[1]](*sys.argv[2:])

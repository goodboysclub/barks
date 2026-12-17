# /// script
# requires-python = "==3.11.*"
# dependencies = ["mlx-whisper==0.4.3", "pykakasi==2.3.0", "pypinyin==0.55.0", "soundfile==0.14.0"]
# [tool.uv]
# exclude-newer = "2026-12-17T00:00:00Z"
# ///
"""Listens to the takes tts.py made and decides which ones say their line. Runs on this machine
(Whisper large-v3-turbo through MLX, language forced to the line's language).

  uv run check.py

Every take <k>.wav under $VOICES_WORK/takes has a <k>.json; this adds to it:
  heard  what the recogniser wrote down
  ratio  how close that is to the line, 0 to 1 (difflib, after normalising both)
  ok     ratio >= 0.8 and a plausible length (0.35 s to 0.9 s + 0.13 s per character; 0.30 s for zh, ja)
The model often says the line and then repeats it or rambles on. So a take that fails is also tried
cut at its first pauses ("cut": true). A cut only passes with a ratio of 0.95 or more, so that it
cannot be the line minus its last word; a cut that does not pass is still kept when it is closer to
the line than the whole take was.
Takes that already have a verdict are skipped. run.sh calls this between the two steps of tts.py.
"""
import difflib
import itertools
import json
import os
import tempfile
import unicodedata
from pathlib import Path

WORK = Path(os.environ.get("VOICES_WORK") or Path(tempfile.gettempdir()) / "handler-voice")
RECOGNISER = "mlx-community/whisper-large-v3-turbo"
MIN_RATIO, MIN_SECONDS, BASE_SECONDS = 0.8, 0.35, 0.9
SECONDS_PER_CHARACTER = {"zh": 0.30, "ja": 0.30}  # the other languages: 0.13
PAUSE_SECONDS, CUTS_TRIED, CUT_RATIO = 0.2, 2, 0.95  # a failed take may be cut at its first pauses
LEAD_SECONDS, TAIL_SECONDS = 0.04, 0.12  # the silence tts.py leaves around the speech

_kakasi = None


def normalise(text, lang):
    """Letters and digits only, lowercase, no accents. Japanese is compared as hiragana and Chinese as
    toneless pinyin, because the recogniser may write the same words with other characters."""
    global _kakasi
    if lang == "ja":
        import pykakasi
        _kakasi = _kakasi or pykakasi.kakasi()
        text = "".join(part["hira"] for part in _kakasi.convert(text))
    elif lang == "zh":
        from pypinyin import lazy_pinyin
        text = "".join(lazy_pinyin(text))
    else:
        text = "".join(c for c in unicodedata.normalize("NFD", text) if unicodedata.category(c) != "Mn")
    text = text.casefold().replace("ё", "е")
    return "".join(c for c in text if unicodedata.category(c)[0] in "LN")


def judge(take, heard, seconds):
    lang = take["lang"]
    # "said" is the line as tts.py spelled it for the model; either spelling may match.
    ratio = round(max(difflib.SequenceMatcher(None, normalise(wanted, lang), normalise(heard, lang)).ratio()
                      for wanted in {take["text"], take["said"]}), 2)
    longest = BASE_SECONDS + SECONDS_PER_CHARACTER.get(lang, 0.13) * len(take["text"])
    return {"heard": heard, "ratio": ratio, "seconds": seconds,
            "ok": ratio >= MIN_RATIO and MIN_SECONDS <= seconds <= longest}


def beginnings(wav):
    """The take up to each pause inside it, as (samples, rate, seconds of speech)."""
    import soundfile

    audio, rate = soundfile.read(wav, dtype="float32")
    step = rate // 100  # look at the level every 10 ms; quiet is 40 dB under the loudest step
    level = abs(audio[:len(audio) // step * step]).reshape(-1, step).max(axis=1)
    quiet, pause = 0, round(PAUSE_SECONDS * 100)
    for n, is_quiet in enumerate(level < level.max() / 100):
        quiet = quiet + 1 if is_quiet else 0
        speech = (n + 1 - pause) / 100 - LEAD_SECONDS  # what came before this pause
        if quiet == pause and speech >= MIN_SECONDS:
            yield audio[:round((LEAD_SECONDS + speech + TAIL_SECONDS) * rate)], rate, round(speech, 2)


def main():
    todo = [f for f in sorted(WORK.glob("takes/*/*/*/*.json")) if "ok" not in json.loads(f.read_text())]
    if not todo:
        return print("check: nothing to listen to")
    import mlx_whisper
    import soundfile

    def listen(wav, lang):
        return mlx_whisper.transcribe(str(wav), path_or_hf_repo=RECOGNISER, language=lang, temperature=0.0,
                                      condition_on_previous_text=False, verbose=None)["text"].strip()

    for n, path in enumerate(todo, 1):
        take = json.loads(path.read_text())
        wav, cut = path.with_suffix(".wav"), path.with_suffix(".cut.wav")
        verdict = judge(take, listen(wav, take["lang"]), take["seconds"])
        if not verdict["ok"]:
            for audio, rate, seconds in itertools.islice(beginnings(wav), CUTS_TRIED):
                soundfile.write(cut, audio, rate)
                shorter = judge(take, listen(cut, take["lang"]), seconds) | {"cut": True}
                shorter["ok"] = shorter["ok"] and shorter["ratio"] >= CUT_RATIO
                if not shorter["ok"] and shorter["ratio"] <= verdict["ratio"]:
                    cut.unlink()
                    continue
                cut.replace(wav)  # it passes, or at least it is closer to the line than what we had
                verdict = shorter
                if verdict["ok"]:
                    break
        take |= verdict
        draft = path.with_suffix(".tmp")
        draft.write_text(json.dumps(take, ensure_ascii=False, indent=1) + "\n")
        draft.replace(path)
        print(f"check: {n}/{len(todo)} {take['lang']}/{take['id']} take {take['seed']} "
              f"{'ok' if take['ok'] else 'no'}{' (cut)' if take.get('cut') else ''} {take['ratio']:.2f} "
              f"{take['seconds']}s {take['heard']!r}", flush=True)


if __name__ == "__main__":
    main()

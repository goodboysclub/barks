# /// script
# requires-python = "==3.11.*"
# dependencies = ["kokoro==0.9.4", "misaki[en]==0.9.4", "soundfile==0.14.0"]
# [tool.uv]
# exclude-newer = "2026-12-17T00:00:00Z"
# ///
"""Makes reference.wav, the ten seconds of speech the handler's voice is cloned from.

  uv run reference.py

The clip is synthetic: Kokoro-82M (Apache-2.0) reads a neutral sentence with its deepest stock voice,
a little slower than normal. No recording of a person is involved. run.sh only calls this when
reference.wav is missing. Changing the voice here changes reference.wav, and then every clip is
spoken again on the next run.
"""
from pathlib import Path

import soundfile
import torch
from huggingface_hub import hf_hub_download
from kokoro import KModel
from misaki import espeak

REPO, VOICE, SPEED = "hexgrad/Kokoro-82M", "am_onyx", 0.9
TEXT = ("The harbour was quiet that evening. A slow tide moved under the old wooden pier, "
        "and the lamps along the water came on, one by one, as the last boats returned home.")

torch.manual_seed(0)
phonemes, _ = espeak.EspeakG2P(language="en-us")(TEXT)  # espeak-ng, bundled with the wheels
style = torch.load(hf_hub_download(REPO, f"voices/{VOICE}.pt"), weights_only=True)[len(phonemes) - 1]
with torch.no_grad():
    audio = KModel(repo_id=REPO).eval()(phonemes, style, speed=SPEED)
soundfile.write(Path(__file__).with_name("reference.wav"), audio.squeeze().numpy(), 24000)
print(f"reference.wav: {audio.numel() / 24000:.1f} s of {VOICE}")

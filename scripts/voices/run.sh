#!/bin/sh
# Makes public/voice/<lang>/<id>.mp3 for every line of lines.json, in the handler's voice.
#
#   scripts/voices/run.sh
#
# Everything runs on this machine (Apple Silicon): Chatterbox Multilingual speaks each line a few
# times (tts.py), Whisper listens to every take (check.py), and the best take of each line becomes
# the MP3. Safe to re-run: a line is only spoken again when its text, reference.wav or the settings
# in tts.py changed, or when its MP3 is gone. manifest.json remembers that; report.json says what the
# recogniser heard for each clip and which clips it could not confirm ("ok": false).
#
# Needs uv and ffmpeg. The first run downloads the models (about 5 GB) into ~/.cache/huggingface.
# VOICES_WORK     where the takes go (default: a folder in the temp directory; safe to delete)
# VOICES_WORKERS  how many copies of the model speak side by side (default 2: each takes 8 to 12 GB
#                 of memory, and a third hardly adds speed because they share the GPU)
set -eu
cd "$(dirname "$0")"
export VOICES_WORK="${VOICES_WORK:-${TMPDIR:-/tmp}/handler-voice}"
workers="${VOICES_WORKERS:-2}"
export TQDM_DISABLE=1 PYTHONWARNINGS=ignore  # the models are chatty

[ -f reference.wav ] || uv run reference.py

# One worker. tts.py leaves after a batch of takes to give its memory back; status 3 asks for more.
speak() {
  while :; do
    uv run tts.py takes "$1" "$2" && return 0
    [ $? -eq 3 ] || return 1
  done
}

# Three takes of every line first; lines with no good take yet get three more, twice at most.
for takes in 3 6 9; do
  worker=0
  while [ "$worker" -lt "$workers" ]; do
    speak "$takes" "$worker/$workers" &
    worker=$((worker + 1))
  done
  wait
  uv run check.py
done

uv run tts.py finish

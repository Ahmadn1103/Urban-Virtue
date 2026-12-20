#!/bin/bash
# Urban Virtue: makes the launch film from nothing, or again after something has changed.
#
#   tools/launch/make.sh <work folder> [opening.mp4] [site address]
#
# The work folder keeps everything that takes time to make (the studio footage, the flacon's
# turn, the voice): a step whose result is already there is not done again, so after the
# opening has been filmed again this only draws the film. Delete a folder inside it to have
# that step done afresh. The opening defaults to the one in demo/opener.
#
# It needs Playwright with its Chromium, ffmpeg, and Python with numpy, scipy, soundfile and
# kokoro-onnx (pip install numpy scipy soundfile kokoro-onnx). None is a dependency of the site.

set -euo pipefail
cd "$(dirname "$0")/../.."

WORK="${1:?Give a work folder, e.g. /tmp/uv-launch}"
OPENING="${2:-demo/opener/opening-desktop.mp4}"
SITE="${3:-https://urban-virtue.vercel.app}"
MODELS="https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0"
mkdir -p "$WORK/models"

# The site's pages, photographed (they are kept in the repository: only if they are missing)
[ -d demo/launch/screens/home ] || node tools/launch/capture.mjs --base "$SITE" --large "$WORK/shots"

# The studio being used, and the flacon turning by itself
[ -f "$WORK/studio/studio.json" ] || node tools/launch/film-studio.mjs "$SITE" "$WORK/studio"
[ -f "$WORK/flacon/f-00000.png" ] || node tools/launch/film-flacon.mjs "$SITE" "$WORK/flacon"

# The voice, then the whole sound
for file in kokoro-v1.0.onnx voices-v1.0.bin; do
  [ -f "$WORK/models/$file" ] || curl -sSL -o "$WORK/models/$file" "$MODELS/$file"
done
[ -f "$WORK/voice/voice.json" ] && [ "$WORK/voice/voice.json" -nt tools/launch/script.json ] || python3 tools/launch/voice.py "$WORK/models" "$WORK/voice"
python3 tools/launch/audio.py "$WORK/voice" "$WORK/studio" "$OPENING" "$WORK/mix.wav"

# The film
node tools/launch/render.mjs --opening "$OPENING" --studio "$WORK/studio" --flacon "$WORK/flacon" --audio "$WORK/mix.wav" --work "$WORK/render"

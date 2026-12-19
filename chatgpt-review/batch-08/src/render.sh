#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist proof
if [ ! -s proof/score.wav ]; then python3 src/score.py; fi
export W=1600 H=900
node src/film.cjs all | ffmpeg -nostdin -y -loglevel error -f rawvideo -pix_fmt rgba -video_size 1600x900 -framerate 24 -i - -i proof/score.wav -c:v libx264 -threads 3 -preset veryfast -crf 15 -g 48 -pix_fmt yuv420p -profile:v high -c:a aac -b:a 224k -movflags faststart -metadata title="ORBIT / 08   Saturn Veil" -metadata artist="The Dismal Studio" dist/Orbit-Saturn-Veil.mp4


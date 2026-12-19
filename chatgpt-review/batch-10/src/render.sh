#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist proof
g++ -std=c++17 -O3 -fPIC -shared src/egl.cpp -o src/egl.node -l:libEGL.so.1 -l:libGLESv2.so.2
if [ ! -s proof/score.wav ]; then python3 src/score.py; fi
export W=1440 H=810 LP_NUM_THREADS=7
node src/film.cjs all | ffmpeg -nostdin -y -loglevel error -f rawvideo -pix_fmt rgba -video_size 1440x810 -framerate 24 -i - -i proof/score.wav -c:v libx264 -threads 3 -preset veryfast -crf 16 -g 48 -pix_fmt yuv420p -profile:v high -c:a aac -b:a 224k -movflags faststart -metadata title="ORBIT / 10   Umbra Passage" -metadata artist="The Dismal Studio" dist/Orbit-Umbra-Passage.mp4


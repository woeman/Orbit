#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist proof
g++ -std=c++17 -O3 -fPIC -shared src/egl.cpp -o src/egl.node -l:libEGL.so.1 -l:libGLESv2.so.2
if [ ! -s proof/score.wav ]; then python3 src/music.py; fi
export W=1280 H=720 LP_NUM_THREADS=7
node src/film.cjs all | ffmpeg -nostdin -y -loglevel error -f rawvideo -pix_fmt rgba -video_size 1280x720 -framerate 24 -i - -i proof/score.wav -c:v libx264 -threads 3 -preset veryfast -crf 15 -g 48 -pix_fmt yuv420p -profile:v high -c:a aac -b:a 224k -movflags faststart -metadata title="ORBIT / 07   Enceladus Feint" -metadata artist="The Dismal Studio" dist/Orbit-Enceladus-Feint.mp4

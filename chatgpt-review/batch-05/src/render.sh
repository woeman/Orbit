#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p proof dist
g++ -std=c++17 -O3 -fPIC -shared src/egl.cpp -o src/egl.node -l:libEGL.so.1 -l:libGLESv2.so.2
if [ ! -s proof/score.wav ]; then python3 src/score.py; fi
export W=1440 H=810 LP_NUM_THREADS=3
node src/film.cjs all | ffmpeg -y -loglevel error -nostdin -f rawvideo -pix_fmt rgba -video_size "${W}x${H}" -framerate 24 -i - -i proof/score.wav -c:v libx264 -preset veryfast -crf 15 -threads 2 -pix_fmt yuv420p -g 48 -profile:v high -c:a aac -b:a 224k -movflags +faststart -metadata title="ORBIT / 05   First exchange at Enceladus" -metadata artist="The Dismal Studio" dist/Orbit-First-Contact.mp4


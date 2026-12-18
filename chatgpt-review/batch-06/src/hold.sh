#!/usr/bin/env bash
# Alternate ending from the same 3D scene. Start one second before contact.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p proof dist
[ -s src/egl.node ] || g++ -std=c++17 -O3 -fPIC -shared src/egl.cpp -o src/egl.node -l:libEGL.so.1 -l:libGLESv2.so.2
[ -s proof/score.wav ] || python3 src/score.py
export W=1280 H=720 LP_NUM_THREADS=6 HOLD=1
node src/film.cjs all 984 1488 | ffmpeg -y -loglevel error -nostdin -f rawvideo -pix_fmt rgba -video_size 1280x720 -framerate 24 -i - -c:v libx264 -preset veryfast -crf 16 -threads 3 -pix_fmt yuv420p -g 48 -profile:v high proof/alt.mp4
python3 src/hold.py
ffmpeg -y -loglevel error -i proof/alt.mp4 -i proof/hold.wav -c:v copy -c:a aac -b:a 224k -movflags faststart -metadata title="ORBIT / 06   Keep Cargo" -metadata artist="The Dismal Studio" dist/Orbit-Keep-Cargo.mp4

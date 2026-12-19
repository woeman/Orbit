set -e
clang++ -std=c++17 -O3 -fPIC -bundle -undefined dynamic_lookup egl.cpp -o egl.node -framework OpenGL

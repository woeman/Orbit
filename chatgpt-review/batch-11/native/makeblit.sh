set -e
clang++ -std=c++17 -O3 -fPIC -bundle -undefined dynamic_lookup blit.cpp -o blit.node -framework OpenGL

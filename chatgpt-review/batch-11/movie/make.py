"""Orbit 11 movie encoder. Use Python 3, NumPy and Blender 5.3.
python3 make.py frames_dir 12 path/to/movie.mp4 [combat_seconds result_seconds]
Frame files must have numeric sequential names and use JPG or PNG.
Set BLENDER to the Blender executable if not on macOS.
"""
import os, sys, subprocess, tempfile
from pathlib import Path
base=Path(__file__).parent.resolve()
def make():
    folder = Path(sys.argv[1]).resolve()
    fps = int(sys.argv[2])
    movie = Path(sys.argv[3]).resolve()
    if movie.exists():
        sys.exit('Choose another output path. File exists.')
    frames=sorted([f for f in folder.iterdir() if f.stem.isdigit() and f.suffix.lower() in ['.jpeg','.jpg','.png']],key=lambda f:int(f.stem))
    assert frames and fps in [1,2,3,4,6,8,12,24]
    assert all(int(f.stem)==i+int(frames[0].stem) for i,f in enumerate(frames))
    seconds=len(frames)/fps
    print('Frames:',len(frames),'Source fps:',fps,'Duration:',seconds,flush=True)
    blender=os.environ.get("BLENDER","/Applications/Blender.app/Contents/MacOS/Blender")
    with tempfile.TemporaryDirectory(dir=base) as t:
        wav=Path(t)/'score.wav'
        subprocess.run([sys.executable,base/'Score.py',str(seconds),wav,*sys.argv[4:]],check=True)
        with open(str(movie)+'.log','w') as log:
            proc=subprocess.run([blender,'-b','-t','4','--factory-startup','--python-exit-code','1','--python',base/'BlenderEncode.py','--',folder,str(fps),wav,movie,str(len(frames))],env={**os.environ,'BLENDER_USER_RESOURCES':t},stdout=log,stderr=subprocess.STDOUT)
        print(Path(str(movie)+'.log').read_text()[-950:])
        proc.check_returncode()
        print(movie,round(movie.stat().st_size/1e6,2),'MB')
if __name__=='__main__': make()

from pathlib import Path
import bpy,sys
folder, fps, music, movie, count, *opts = sys.argv[sys.argv.index('--')+1:]
fps = int(fps)
files = sorted((p for p in Path(folder).resolve().iterdir() if p.suffix.lower() in ['.jpeg','.jpg','.png'] and p.stem.isdigit()),key=lambda p:int(p.stem))
assert int(count)==len(files)
assert all(int(f.stem)==int(files[0].stem)+i for i,f in enumerate(files))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
image=bpy.data.images.load(str(files[0]))
w,h=image.size
scene.render.resolution_x=w
scene.render.resolution_y=h
scene.render.resolution_percentage=100
scene.render.fps=24
scene.render.fps_base=1
scene.render.use_sequencer=True
scene.render.use_compositing=False
scene.render.filepath=str(Path(movie).resolve())
scene.render.use_file_extension=False
scene.render.image_settings.media_type="VIDEO"
scene.render.image_settings.file_format='FFMPEG'
enc=scene.render.ffmpeg
enc.format='MPEG4'
enc.codec='H264'
enc.audio_codec='AAC'
enc.audio_bitrate=160
enc.audio_mixrate=48000
enc.audio_channels='STEREO'
enc.constant_rate_factor='HIGH'
enc.ffmpeg_preset='GOOD'
scene.view_settings.view_transform='Standard'
scene.view_settings.look='None'
scene.view_settings.gamma=1
scene.frame_start=1
scene.frame_end=len(files)*(24//fps)
edit=scene.sequence_editor_create()
seq=edit.strips.new_image(name='frames',filepath=str(files[0]),channel=1,frame_start=1)
for i,f in enumerate(files):
    for j in range(24//fps):
        if i or j:seq.elements.append(f.name)
seq.frame_final_duration=scene.frame_end
a=edit.strips.new_sound(name='score',filepath=str(Path(music).resolve()),channel=2,frame_start=1)
print('Video frames',seq.frame_final_duration,'audio',a.frame_final_duration)
bpy.ops.render.render(animation=True)
check=edit.strips.new_movie(name='check',filepath=str(Path(movie).resolve()),channel=3,frame_start=1)
assert check.frame_duration==scene.frame_end
assert abs(check.fps-24)<.05
print('Verified:',w,h,check.frame_duration,check.fps)

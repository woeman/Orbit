from pathlib import Path
import subprocess, json
from playwright.sync_api import sync_playwright
P=Path(__file__).resolve().parents[1]
out=P/'review'/'Batch01_Gameplay.mp4'
fps=20
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content((P/'standalone.html').read_text(),wait_until='load')
 proc=subprocess.Popen(['ffmpeg','-y','-hide_banner','-loglevel','error','-f','image2pipe','-framerate',str(fps),'-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','fast','-crf','21','-pix_fmt','yuv420p','-movflags','+faststart',str(out)],stdin=subprocess.PIPE)
 try:
  for n in range(22*fps):
   page.evaluate('t=>lab.demoFrame(t)',n/fps)
   proc.stdin.write(page.screenshot(type='jpeg',quality=90))
   if n%200==0:print('Recorded',n/fps,'seconds',flush=True)
  proc.stdin.close();assert proc.wait()==0
 finally:
  if proc.poll() is None:
   if proc.stdin and not proc.stdin.closed: proc.stdin.close()
   proc.wait(timeout=60)
  b.close()
 assert not errors,errors
print(out)

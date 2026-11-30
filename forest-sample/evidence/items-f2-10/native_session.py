"""Shared native-browser plumbing. Never writes simulation state."""
from pathlib import Path
from urllib.parse import urlparse
import time,math,hashlib

class NativeSession:
 def __init__(self,pw,url,out,dpr=1,profile=None):
  self.out=Path(out);self.out.mkdir(parents=True,exist_ok=True);self.sources=[];self.errors=[];self.failed=[];self.actions=[]
  args=['--no-sandbox','--disable-gpu','--disable-accelerated-2d-canvas']
  options=dict(viewport={'width':390,'height':844},device_scale_factor=dpr,is_mobile=True,has_touch=True,record_video_dir=str(self.out/'raw'),record_video_size={'width':390,'height':844})
  self.profile=str(profile)if profile else None
  if profile:
   self.c=pw.chromium.launch_persistent_context(str(profile),executable_path='/usr/bin/chromium',headless=True,args=args,**options);self.b=self.c.browser
  else:
   self.b=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=args);self.c=self.b.new_context(**options)
  self.epoch=time.monotonic();self.q=self.c.new_page();self.q.on('response',self.capture);self.q.on('pageerror',lambda e:self.errors.append(str(e)));self.q.on('requestfailed',lambda r:self.failed.append([r.url,r.failure]))
  self.q.goto(url,wait_until='domcontentloaded');self.q.wait_for_function('window.__FOREST?.snapshot().ready',timeout=60000);self.q.evaluate('document.fonts.ready');self.d=self.c.new_cdp_session(self.q);box=self.q.locator('#joystick').bounding_box();self.jx=box['x']+box['width']/2;self.jy=box['y']+box['height']/2;self.active=False;self.current=(self.jx,self.jy)
 def capture(self,r):
  path=urlparse(r.url).path
  if not path.startswith('/forest-sample/'):return
  name=path[len('/forest-sample/'):]or'index.html'
  if not name.endswith(('.html','.js','.css','.json','.webp','.png','.woff2','.woff')):return
  try:
   data=r.body();self.sources.append({'file':name,'url':r.url,'status':r.status,'bytes':len(data),'SHA256':hashlib.sha256(data).hexdigest()})
  except Exception as e:self.sources.append({'file':name,'url':r.url,'captureError':str(e)})
 def s(self):return self.q.evaluate('__FOREST.snapshot()')
 def touch(self,kind,points):self.d.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'id':i,'x':x,'y':y,'radiusX':5,'radiusY':5,'force':1}for i,x,y in points]})
 def neutral(self):self.touch('touchStart',[(1,self.jx,self.jy)]);self.touch('touchEnd',[]);self.q.wait_for_timeout(50)
 def move(self,dx,dy,strength=1):
  n=math.hypot(dx,dy)
  if n<.001:
   if self.active:self.touch('touchEnd',[]);self.active=False
   return
  if not self.active:self.touch('touchStart',[(1,self.jx,self.jy)]);self.active=True
  self.current=(self.jx+dx/n*34*strength,self.jy+dy/n*34*strength);self.touch('touchMove',[(1,*self.current)])
 def tap(self,selector,wall,reason):
  box=self.q.locator(selector).bounding_box();assert box,selector;x,y=box['x']+box['width']/2,box['y']+box['height']/2;before=self.s();held=[(1,*self.current)]if self.active else[];self.touch('touchStart',held+[(2,x,y)]);self.touch('touchEnd',[(2,x,y)])
  try:after=self.s()
  except Exception:after={}
  self.actions.append({'wall':wall,'selector':selector,'reason':reason,'nativeTouch':True,'joystickHeld':self.active,'beforeTime':before['time'],'afterTime':after.get('time'),'beforeAttackId':before['player'].get('attackId'),'afterAttackId':after.get('player',{}).get('attackId'),'afterSnapshotAvailable':bool(after)})
 def close(self):
  raw=str(self.q.video.path());self.c.close();
  if self.b:
   try:self.b.close()
   except Exception:pass
  return raw

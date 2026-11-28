from playwright.sync_api import sync_playwright
from pathlib import Path
import json,time,math,os
OUT=Path(os.environ.get('SHOWCASE_OUT','/workspace/qa-forest/vfx/public-showcase'));OUT.mkdir(parents=True,exist_ok=True)
URL=os.environ.get('SHOWCASE_URL','https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f1-2')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-gpu','--disable-accelerated-2d-canvas'])
 c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,record_video_dir=str(OUT/'raw'),record_video_size={'width':390,'height':844})
 v0=time.monotonic();q=c.new_page();errors=[];failed=[];q.on('pageerror',lambda e:errors.append(str(e)));q.on('requestfailed',lambda r:failed.append([r.url,r.failure]));q.goto(URL,wait_until='domcontentloaded');q.wait_for_function('window.__FOREST?.snapshot().ready',timeout=60000)
 q.screenshot(path=str(OUT/'first.png'));cdp=c.new_cdp_session(q);r=q.locator('#joystick').bounding_box();jx,jy=r['x']+r['width']/2,r['y']+r['height']/2;active=False;current=(jx,jy);actions=[];samples=[];began=time.monotonic();clip_start=began-v0
 def touch(kind,points):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'id':i,'x':x,'y':y,'radiusX':5,'radiusY':5,'force':1}for i,x,y in points]})
 def move(dx,dy):
  global active,current
  n=math.hypot(dx,dy)
  if n<.01:
   if active:touch('touchEnd',[]);active=False
   return
  dx/=max(1,n);dy/=max(1,n)
  if not active:touch('touchStart',[(1,jx,jy)]);active=True
  current=(jx+dx*34,jy+dy*34);touch('touchMove',[(1,*current)])
 def tap(selector,wall):
  rr=q.locator(selector).bounding_box();x,y=rr['x']+rr['width']/2,rr['y']+rr['height']/2
  held=[(1,*current)]if active else[]
  touch('touchStart',held+[(2,x,y)]);touch('touchEnd',[(2,x,y)]);actions.append({'wall':wall,'action':selector,'joystickHeld':active})
 casts=set();last_attack=-3
 while time.monotonic()-began<20:
  wall=time.monotonic()-began;s=q.evaluate('__FOREST.snapshot()')
  if not samples or wall-samples[-1]['wall']>.3:samples.append({'wall':wall,'time':s['time'],'hp':s['player']['hp'],'phase':s['phase'],'kills':s['kills'],'effects':[{'id':e['id'],'type':e['type'],'t':e['t']}for e in s['effects']],'player':{'x':s['player']['x'],'y':s['player']['y']}})
  if s['phase']=='upgrade':
   move(0,0);q.wait_for_selector('#choices .choice');q.locator('#choices .choice').first.tap();actions.append({'wall':wall,'action':'choose'});continue
  if s['phase']!='play':break
  if wall<1.25:move(1,0)
  elif wall<2.2:move(-.7,.4)
  elif wall<3.0:move(0,-.6)
  else:
   ds=sorted(s['drops'],key=lambda d:math.hypot(d['x']-s['player']['x'],d['y']-s['player']['y']))
   if ds and math.hypot(ds[0]['x']-s['player']['x'],ds[0]['y']-s['player']['y'])>65:move(ds[0]['x']-s['player']['x'],ds[0]['y']-s['player']['y'])
   else:move(0,0)
  for n,when in enumerate([.75,9.1,17.5]):
   if wall>when and n not in casts and s['player']['pulseCooldown']<=.001:tap('#pulse',wall);casts.add(n)
  if wall-last_attack>2.2:tap('#attack',wall);last_attack=wall
  q.wait_for_timeout(70)
 move(0,0);end=q.evaluate('__FOREST.snapshot()');q.screenshot(path=str(OUT/'end.png'));frames=q.evaluate('__FOREST.frames()');video=q.video.path();c.close();b.close()
 ds=[z['time']-a['time']for a,z in zip(frames,frames[1:])if a['phase']=='play'and z['phase']=='play'and z['runTime']>a['runTime']]
 report={'url':URL,'version':end['version'],'environment':'Cloud Linux Chromium CPU Canvas2D,390x844 DPR1, native CDP touchscreen','physicalIPhone':False,'wechatDevice':False,'nativeTouch':True,'measuredActiveFPS':1000/(sum(ds)/len(ds)),'frameTimes':frames,'actions':actions,'samples':samples,'state':end,'video':{'rawPath':str(video),'gameplayStartOffset':clip_start,'originalSpeed':True,'noTimeScaleChanges':True,'audioTrack':False},'errors':errors,'failedRequests':failed};(OUT/'test.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print('SHOWCASE',end['version'],'casts',len(casts),'kills',end['kills'],'FPS',report['measuredActiveFPS'],'errors',errors,'failed',failed)

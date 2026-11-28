from playwright.sync_api import sync_playwright
from pathlib import Path
import json,time,math,os
OUT=Path(os.environ.get('JOY_OUT','/workspace/qa-forest/joystick/local'));OUT.mkdir(parents=True,exist_ok=True)
URL=os.environ.get('JOY_URL','http://127.0.0.1:3000/forest-sample/?v=f1-1')
with sync_playwright()as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-gpu','--disable-accelerated-2d-canvas']);c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,record_video_dir=str(OUT/'raw'),record_video_size={'width':390,'height':844});q=c.new_page();errors=[];failed=[];q.on('pageerror',lambda e:errors.append(str(e)));q.on('requestfailed',lambda r:failed.append([r.url,r.failure]));v0=time.monotonic();q.goto(URL,wait_until='domcontentloaded',timeout=60000);q.wait_for_function('window.__FOREST?.snapshot().ready',timeout=60000);cdp=c.new_cdp_session(q);cases=[];nativeActive=False;clipStart=time.monotonic()-v0
 def S():return q.evaluate('__FOREST.snapshot()')
 def center():
  r=q.locator('#joystick').bounding_box();return(r['x']+r['width']/2,r['y']+r['height']/2)
 def touch(kind,points):
  global nativeActive
  if kind in ['touchEnd','touchCancel']and not nativeActive:return
  cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'id':i,'x':x,'y':y,'radiusX':5,'radiusY':5,'force':1}for i,x,y in points]});nativeActive=bool(points)if kind!='touchCancel'else False
 def stop():touch('touchEnd',[])
 def fresh():
  stop();q.locator('#pause').tap();q.locator('#restart-pause').tap();q.wait_for_timeout(70)
 def delta(a,z):return{'x':z['player']['x']-a['player']['x'],'y':z['player']['y']-a['player']['y']}
 def hold(name,dx,dy,originOffset=(0,0),duration=260,wantFace=None):
  fresh();cx,cy=center();ox,oy=cx+originOffset[0],cy+originOffset[1];before=S();touch('touchStart',[(1,ox,oy)]);q.wait_for_timeout(45);atPress=S();assert abs(atPress['joystick']['x'])<.001 and abs(atPress['joystick']['y'])<.001;touch('touchMove',[(1,ox+dx,oy+dy)]);q.wait_for_timeout(duration);during=S();d=delta(before,during);assert during['joystick']['backend']=='touch',during['joystick']
  for axis,desired in [('x',dx),('y',dy)]:
   if abs(desired)>1:assert d[axis]*desired>3,(name,d,during['joystick'])
   else:assert abs(d[axis])<1,(name,d)
  if wantFace:assert any(during['telemetry']['heroFrames'].get(k,0)>before['telemetry']['heroFrames'].get(k,0) for k in ['idle-'+wantFace,'walk-'+wantFace,'walk-opposite-'+wantFace]),(name,'wrong facing')
  stop();released=S();q.wait_for_timeout(150);after=S();drift=math.hypot(after['player']['x']-released['player']['x'],after['player']['y']-released['player']['y']);assert drift<.2,(name,drift);assert not after['joystick']['active'];r={'name':name,'start':before['player'],'delta':d,'input':during['joystick'],'direction':[during['player']['dirX'],during['player']['dirY']],'expectedFacing':wantFace,'releasedDrift':drift};cases.append(r);print('PASS',name,d,flush=True)
  if name in ['right','down','off-center-down']:q.screenshot(path=str(OUT/(name+'.png')))
 for name,dx,dy,face in [('up',0,-34,'back'),('down',0,34,'front'),('left',-34,0,'left'),('right',34,0,'right'),('up-left',-24,-24,None),('up-right',24,-24,None),('down-left',-24,24,None),('down-right',24,24,None)]:hold(name,dx,dy,wantFace=face)
 hold('off-center-down',0,20,(0,-35),duration=300,wantFace='front');hold('off-center-left',-22,0,(25,10),wantFace='left');hold('outside-pad',130,75,wantFace=None)
 fresh();cx,cy=center();touch('touchStart',[(10,cx,cy)]);touch('touchMove',[(10,cx+34,cy)]);q.wait_for_timeout(100);touch('touchStart',[(10,cx+34,cy),(11,cx,cy-40)]);s=S();assert s['joystick']['x']>.95 and abs(s['joystick']['y'])<.01,s['joystick'];touch('touchMove',[(10,cx,cy+34),(11,cx,cy-40)]);q.wait_for_timeout(100);s=S();assert s['joystick']['y']>.95 and abs(s['joystick']['x'])<.01;touch('touchEnd',[(11,cx,cy-40)]);s=S();assert s['joystick']['active'] and s['joystick']['y']>.95;pr=q.locator('#pulse').bounding_box();tx,ty=pr['x']+pr['width']/2,pr['y']+pr['height']/2;touch('touchStart',[(10,cx,cy+34),(12,tx,ty)]);q.wait_for_timeout(80);s=S();assert s['player']['pulseCooldown']>0 and s['joystick']['y']>.95;touch('touchEnd',[(12,tx,ty)]);assert S()['joystick']['active'];stop();assert not S()['joystick']['active'];cases.append({'name':'second-finger-cannot-steal-and-move-plus-pulse','passed':True});print('PASS multitouch',flush=True)
 fresh();cx,cy=center();touch('touchStart',[(0,cx,cy)]);touch('touchMove',[(0,cx,cy-34)]);s=S();assert s['joystick']['id']==0 and s['joystick']['y']<-.95;touch('touchStart',[(0,cx,cy-34),(2,cx-20,cy)]);touch('touchEnd',[(0,cx,cy-34)]);assert not S()['joystick']['active'];touch('touchMove',[(2,cx-34,cy)]);assert not S()['joystick']['active'];stop();cases.append({'name':'zero-identifier-owner-release-does-not-transfer','passed':True})
 fresh();cx,cy=center();touch('touchStart',[(1,cx,cy)]);touch('touchMove',[(1,cx+34,cy)]);touch('touchCancel',[]);assert not S()['joystick']['active'];cases.append({'name':'touchcancel-releases','passed':True})
 fresh();cx,cy=center();touch('touchStart',[(1,cx,cy)]);touch('touchMove',[(1,cx+34,cy)]);q.set_viewport_size({'width':844,'height':390});q.wait_for_timeout(120);assert not S()['joystick']['active'];stop();hold('landscape-down',0,30,wantFace='front');hold('landscape-left',-30,0,wantFace='left');q.set_viewport_size({'width':390,'height':844});q.wait_for_timeout(100);fresh();end=S();q.screenshot(path=str(OUT/'final.png'));frames=q.evaluate('__FOREST.frames()');path=q.video.path();c.close();b.close();report={'url':URL,'version':end['version'],'environment':'Cloud Linux Chromium CPU Canvas2D,390x844 and844x390 DPR1, native CDP touchscreen input','physicalIPhone':False,'cases':cases,'passed':len(cases),'errors':errors,'failedRequests':failed,'video':{'path':str(path),'clipStart':clipStart},'end':end};(OUT/'test.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print('ALL PASS',len(cases),'errors',errors,'failed',failed,flush=True)

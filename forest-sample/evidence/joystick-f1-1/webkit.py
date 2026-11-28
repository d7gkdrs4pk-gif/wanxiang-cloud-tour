from playwright.sync_api import sync_playwright
from pathlib import Path
import json,os,math
out=Path('/workspace/qa-forest/joystick/webkit');out.mkdir(exist_ok=True);url=os.environ.get('JOY_URL','http://127.0.0.1:3000/forest-sample/?v=f1-1')
with sync_playwright()as p:
 b=p.webkit.launch(headless=True);c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True);q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)));q.goto(url,wait_until='domcontentloaded');q.wait_for_function('window.__FOREST?.snapshot().ready',timeout=60000);cases=[]
 q.evaluate("window.__nativeTouch=[];for(const type of ['touchstart','touchend'])window.addEventListener(type,e=>{if(e.target.closest?.('#joystick'))__nativeTouch.push({type,trusted:e.isTrusted,ids:Array.from(e.changedTouches,t=>t.identifier)})},true)");before=q.evaluate('__FOREST.snapshot().telemetry.inputEvents');q.locator('#joystick').tap();assert q.evaluate('__FOREST.snapshot().telemetry.inputEvents')==before+1;nativeTap=q.evaluate('__nativeTouch');assert all(e['trusted']for e in nativeTap);assert not q.evaluate('__FOREST.snapshot().joystick.active')
 def S():return q.evaluate('__FOREST.snapshot()')
 def fresh():q.locator('#pause').tap();q.locator('#restart-pause').tap();q.wait_for_timeout(80)
 def center():
  r=q.locator('#joystick').bounding_box();return(r['x']+r['width']/2,r['y']+r['height']/2)
 def emit(typ,pts,changed):
  q.evaluate('''({typ,pts,changed})=>{const el=document.getElementById('joystick'),mk=p=>({identifier:p[0],target:el,clientX:p[1],clientY:p[2],pageX:p[1],pageY:p[2]});const e=new Event(typ,{bubbles:true,cancelable:true});Object.defineProperties(e,{touches:{value:pts.map(mk)},targetTouches:{value:pts.map(mk)},changedTouches:{value:changed.map(mk)}});el.dispatchEvent(e);}''',{'typ':typ,'pts':pts,'changed':changed})
 for name,dx,dy in [('up',0,-34),('down',0,34),('left',-34,0),('right',34,0),('up-left',-24,-24),('up-right',24,-24),('down-left',-24,24),('down-right',24,24)]:
  fresh();x,y=center();a=S();emit('touchstart',[[0,x,y]],[[0,x,y]]);emit('touchmove',[[0,x+dx,y+dy]],[[0,x+dx,y+dy]]);q.wait_for_timeout(220);z=S();d={'x':z['player']['x']-a['player']['x'],'y':z['player']['y']-a['player']['y']};assert z['joystick']['backend']=='touch';assert all(d[k]*v>2 if v else abs(d[k])<1 for k,v in [('x',dx),('y',dy)]),(name,d);emit('touchend',[],[[0,x+dx,y+dy]]);assert not S()['joystick']['active'];cases.append({'method':'TouchEvent-compatible synthetic DOM fields (not native touch injection)','direction':name,'delta':d})
 for name,dx,dy in [('mouse-up',0,-34),('mouse-down',0,34),('mouse-left',-34,0),('mouse-right',34,0)]:
  fresh();x,y=center();a=S();q.mouse.move(x,y);q.mouse.down();q.mouse.move(x+dx,y+dy,steps=3);q.wait_for_timeout(200);z=S();d={'x':z['player']['x']-a['player']['x'],'y':z['player']['y']-a['player']['y']};assert z['joystick']['backend']=='pointer';assert all(d[k]*v>2 if v else abs(d[k])<1 for k,v in [('x',dx),('y',dy)]),(name,d);q.mouse.up();assert not S()['joystick']['active'];cases.append({'method':'native mouse pointer fallback','direction':name,'delta':d})
 q.screenshot(path=str(out/'final.png'));(out/'test.json').write_text(json.dumps({'url':url,'environment':'Cloud Linux WebKit26.5/WPE 390x844 DPR2','physicalIPhone':False,'nativeTapStartEnd':nativeTap,'nativeContinuousTouchClaimed':False,'cases':cases,'errors':errors},ensure_ascii=False,indent=2)+'\n');print('WEBKIT PASS',len(cases),'errors',errors,flush=True);b.close()

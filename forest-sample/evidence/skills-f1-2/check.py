from playwright.sync_api import sync_playwright
from pathlib import Path
import json, time, math, os

OUT=Path(os.environ.get('VFX_OUT','/workspace/qa-forest/vfx/local')); OUT.mkdir(parents=True,exist_ok=True)
URL=os.environ.get('VFX_URL','http://127.0.0.1:3000/forest-sample/?v=f1-2')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-accelerated-2d-canvas'])
 c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,record_video_dir=str(OUT/'raw'),record_video_size={'width':390,'height':844})
 q=c.new_page(); errors=[];failed=[];q.on('pageerror',lambda e:errors.append(str(e)));q.on('requestfailed',lambda r:failed.append([r.url,r.failure]));record_start=time.monotonic()
 q.goto(URL,wait_until='domcontentloaded',timeout=60000);q.wait_for_function('window.__FOREST?.snapshot().ready',timeout=60000)
 clip_start=time.monotonic()-record_start
 q.evaluate('''()=>{window.__VFX_QA=[];const tick=(now)=>{const r=__FOREST.simulation;__VFX_QA.push({now,time:r.time,phase:r.phase,attackT:r.player.attackT,attackPhase:r.player.attackPhase,pulseCooldown:r.player.pulseCooldown,effects:r.effects.map(e=>({id:e.id,type:e.type,t:e.t,duration:e.duration,x:e.x,y:e.y,dirX:e.dirX,dirY:e.dirY,r:e.r,boss:e.boss})),enemies:r.enemies.map(e=>({id:e.id,hp:e.hp,type:e.type,x:e.x,y:e.y,hurtT:e.hurtT})),kills:r.kills});if(__VFX_QA.length<10000)requestAnimationFrame(tick)};requestAnimationFrame(tick)}''')
 def s():return q.evaluate('__FOREST.snapshot()')
 def restart():q.locator('#pause').tap();q.locator('#restart-pause').tap();q.wait_for_timeout(330)
 q.wait_for_timeout(330); q.screenshot(path=str(OUT/'before.png'))
 q.locator('#attack').tap();q.wait_for_function('__FOREST.simulation.player.attackPhase==="windup"');q.screenshot(path=str(OUT/'slash-windup.png'))
 q.wait_for_function('__FOREST.simulation.player.attackPhase==="sweep"');q.screenshot(path=str(OUT/'slash-sweep.png'))
 q.wait_for_function('__FOREST.simulation.player.attackPhase==="recover"');q.screenshot(path=str(OUT/'slash-recover.png'))
 q.wait_for_timeout(350)
 # Freeze an actual pulse while pause is visible; no simulation edits.
 q.locator('#pulse').tap(); q.wait_for_timeout(65); q.screenshot(path=str(OUT/'pulse-burst.png'));q.locator('#pause').tap();before=s();q.wait_for_timeout(320);after=s()
 assert before['paused'] and after['paused'] and abs(before['time']-after['time'])<.0001
 frozen={'before':before['effects'],'after':after['effects'],'time':after['time']};q.locator('#resume').tap();q.wait_for_timeout(120)
 assert s()['time']>after['time']
 restart()
 # Wait for a naturally arriving enemy inside the real radius, before melee can kill it.
 q.wait_for_function('()=>{const r=__FOREST.simulation,p=r.player;return r.enemies.some(e=>e.hp>0&&Math.hypot(e.x-p.x,e.y-p.y)<175)}',timeout=25000)
 before=s();q.locator('#pulse').tap();after=s();q.screenshot(path=str(OUT/'pulse-hit.png'))
 old={e['id']:e for e in before['enemies']};new={e['id']:e for e in after['enemies']}
 damaged=[{'id':i,'before':e['hp'],'after':new.get(i,{}).get('hp',0)} for i,e in old.items() if new.get(i,{}).get('hp',0)<e['hp']]
 assert damaged,(before['enemies'],after['enemies'])
 assert after['player']['pulseCooldown']>7
 pulse_ids=[e['id'] for e in after['effects'] if e['type']=='pulse'];q.locator('#pulse').tap();q.wait_for_timeout(45)
 assert [e['id'] for e in s()['effects'] if e['type']=='pulse']==pulse_ids
 pulse_test={'beforeTime':before['time'],'afterTime':after['time'],'damaged':damaged,'cooldown':after['player']['pulseCooldown'],'pulseEventIds':pulse_ids}
 # Actual multitouch: hold joystick to the right, cast with other finger, no owner handoff.
 restart();cdp=c.new_cdp_session(q);r=q.locator('#joystick').bounding_box();x,y=r['x']+r['width']/2,r['y']+r['height']/2
 def touch(kind,points):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'id':i,'x':px,'y':py,'radiusX':5,'radiusY':5,'force':1} for i,px,py in points]})
 touch('touchStart',[(1,x,y)]);touch('touchMove',[(1,x+34,y)]);q.wait_for_timeout(100);before=s();r=q.locator('#pulse').bounding_box();px,py=r['x']+r['width']/2,r['y']+r['height']/2
 touch('touchStart',[(1,x+34,y),(2,px,py)]);q.wait_for_timeout(100);after=s();q.screenshot(path=str(OUT/'moving-pulse.png'))
 assert after['joystick']['active'] and after['joystick']['id']==1 and after['joystick']['x']>.95
 assert after['player']['x']>before['player']['x'] and after['player']['pulseCooldown']>7
 touch('touchEnd',[(2,px,py)]);touch('touchEnd',[]);q.wait_for_timeout(200);released=s();q.wait_for_timeout(200);assert abs(s()['player']['x']-released['player']['x'])<.1
 # Allow subsequent enemy melee and hits to occur naturally; no damage/position injection.
 q.wait_for_function('__FOREST.simulation.kills>=1',timeout=25000);q.wait_for_timeout(700);q.screenshot(path=str(OUT/'natural-melee.png'))
 rows=q.evaluate('__VFX_QA');end=s();q.locator('#pause').tap();video=q.video.path();c.close();b.close()
 damage_observations=[]
 for a,z in zip(rows,rows[1:]):
  if z['time']<a['time']:continue
  previous={e['id']:e for e in a['enemies']};current={e['id']:e for e in z['enemies']}
  hit=[i for i,e in previous.items() if current.get(i,{}).get('hp',0)<e['hp']]
  if hit:damage_observations.append({'time':z['time'],'enemyIds':hit,'slashTimes':[e['t'] for e in z['effects'] if e['type']=='slash'],'pulseTimes':[e['t'] for e in z['effects'] if e['type']=='pulse'],'attackT':z['attackT']})
 melee=[o for o in damage_observations if o['slashTimes'] and not o['pulseTimes']]
 assert melee and all(.22<=o['attackT']<.56 for o in melee),damage_observations
 def perf(fx=False):
  deltas=[b['now']-a['now'] for a,b in zip(rows,rows[1:]) if a['phase']=='play' and b['phase']=='play' and b['time']>a['time'] and (not fx or any(e['type'] in ['slash','pulse','impact'] for e in b['effects']))]
  deltas=sorted(deltas);return {'n':len(deltas),'fps':1000/(sum(deltas)/len(deltas)) if deltas else 0,'medianMs':deltas[len(deltas)//2] if deltas else None,'p95Ms':deltas[int(len(deltas)*.95)] if deltas else None}
 report={'url':URL,'version':end['version'],'environment':'Cloud Linux Chromium CPU Canvas2D,390x844 DPR1 native CDP touchscreen','physicalIPhone':False,'wechatDevice':False,'nativeTouch':True,'frameSize':[390,844],'tests':{'pauseFreezesEffectTime':frozen,'naturalPulseHit':pulse_test,'secondFingerPreservesMovement':True,'pulseCooldownRejectsRepeat':True,'naturalMeleeKills':end['kills'],'damageFrameObservations':damage_observations},'performance':{'allActive':perf(),'skillActive':perf(True)},'frames':rows,'end':end,'video':{'rawPath':str(video),'gameplayStartOffset':clip_start,'originalSpeed':True},'errors':errors,'failedRequests':failed}
 (OUT/'test.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps({'tests':report['tests'],'performance':report['performance'],'errors':errors,'failedRequests':failed},ensure_ascii=False),flush=True)

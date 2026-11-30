"""Normal-camera weapon stills from UI-equipped earned weapons.
Readonly pause freezes naturally reached idle/melee phases for diagnosis only;
this is not the continuous gameplay video or a FPS benchmark.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,math,traceback
from native_session import NativeSession
from native_pan import pan_modal
Q=Path('/workspace/qa-forest/weapons-f2-9');source=Q/'local/test.json';r=json.loads(source.read_text());out=Q/'weapon-visual';out.mkdir(exist_ok=True);rows=[];n=None;errors=[]
with sync_playwright()as pw:
 try:
  n=NativeSession(pw,r['url'],out,dpr=2,profile=Path(r['profilePath']));q=n.q
  for wid in ['qingfeng','xuantie']:
   n.tap('#pause',0,'pause-for-UI-weapon-comparison');n.tap('#equipment-open-pause',0,'open-earned-two-sword-library');current=n.s()['equipment']['equipped']
   if current!=wid:n.tap(f'button[data-equip-weapon="{wid}"]',0,'select-earned-'+wid)
   box=q.locator('#equipment-start').bounding_box()
   if box['y']+box['height']>844:pan_modal(n,'#equipment-panel',reason='native-pan-to-new-comparison-run')
   n.tap('#equipment-start',0,'new-run-for-same-camera-'+wid);q.wait_for_function('w=>{const s=__FOREST.snapshot();if(s.weaponId===w&&s.time>=.68&&s.player.attackT<0){__FOREST.pause();return true}return false}',arg=wid,polling='raf',timeout=12000);snap=n.s();assert snap['weaponId']==wid;assert snap['weaponVisual']['fallbacks']==0;assert snap['weaponVisual']['ready'];assert snap['weaponVisual']['poseCount']==28;assert snap['weaponVisual']['handCanvases']==28;assert snap['weaponVisual']['weaponCanvases']==2;last=snap['weaponVisual']['lastLayer'];assert last['weaponId']==wid and last['oldMetalRemoved'];assert last['frameName']=='idle-back';q.screenshot(path=str(out/(wid+'-idle.png')),scale='css');rows.append({'weaponId':wid,'phase':'idle','snapshot':snap})
   for target in [.06,.18,.24,.36,.50]:
    q.evaluate('''t=>{window.__WEAPON_POSE_STOP=false;const f=()=>{const p=__FOREST.simulation.player;if(p.attackT>=t&&p.attackT<.56){__FOREST.pause();window.__WEAPON_POSE_STOP=true}else requestAnimationFrame(f)};requestAnimationFrame(f)}''',target);q.evaluate('__FOREST.resume()');q.wait_for_function('__WEAPON_POSE_STOP',polling='raf',timeout=10000);s=n.s();l=s['weaponVisual']['lastLayer'];assert l and l['weaponId']==wid and l['oldMetalRemoved'];assert s['weaponVisual']['fallbacks']==0;assert abs(math.hypot(l['tipX']-l['guardX'],l['tipY']-l['guardY'])-(22 if wid=='qingfeng'else 27))<1e-6;q.screenshot(path=str(out/(wid+'-attack-'+str(target)+'.png')),scale='css');rows.append({'weaponId':wid,'phaseTarget':target,'snapshot':s})
  a=next(x['snapshot']for x in rows if x.get('phase')=='idle'and x['weaponId']=='qingfeng');b=next(x['snapshot']for x in rows if x.get('phase')=='idle'and x['weaponId']=='xuantie');assert a['camera']==b['camera']and a['zoom']==b['zoom']and a['viewport']==b['viewport'];assert a['player']['x']==b['player']['x']and a['player']['y']==b['player']['y'];raw=n.close();n=None;report={'passed':True,'normalPhoneCamera':True,'viewport':[390,844],'DPR':2,'sourceOfOwnership':str(source),'actualEarnedProfile':r['profilePath'],'noOwnershipInjection':True,'noHPPositionClockInjection':True,'diagnosticReadonlyPauseOnly':True,'sameCameraZoomFootAndHeroScale':True,'rows':rows,'rawVideo':raw,'performanceMeasurement':False,'physicalIPhone':False,'physicalWeChat':False}
 except Exception as e:
  report={'passed':False,'failure':str(e),'stack':traceback.format_exc(),'rows':rows}
  if n:
   try:report['failureSnapshot']=n.s();n.q.screenshot(path=str(out/'failure.png'));report['errors']=n.errors;report['rawVideo']=n.close()
   except Exception as secondary:report['closeError']=str(secondary)
(out/'test.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps({'passed':report['passed'],'frames':len(rows),'failure':report.get('failure')},ensure_ascii=False));assert report['passed']

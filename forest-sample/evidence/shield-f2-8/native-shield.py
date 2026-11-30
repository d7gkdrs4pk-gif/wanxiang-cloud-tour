"""F.2.8: native shield lifetime, body rendering and actual in-run audio.

Only reads game state and uses trusted CDP joystick/button inputs. The only
page writes create recording/sampling plumbing and a pre-take capture-only
calibration marker, never HP, positions, clocks, damage or shield values.
"""
from pathlib import Path
import hashlib,json,math,os,time
from playwright.sync_api import sync_playwright
from native_session import NativeSession
from controller import GuardianController
from actual_audio import start_actual_audio,stop_actual_audio

QA=Path('/workspace/qa-forest/shield-f2-8')
OUT=Path(os.environ.get('SHIELD_OUT',str(QA/'local')))
URL=os.environ.get('SHIELD_URL','http://127.0.0.1:3000/forest-sample/?v=f2-8&mode=guardian&relic=choose&seed=36')
DURATION=float(os.environ.get('SHIELD_SECONDS','15'))
SOURCE_COMMIT=os.environ.get('SHIELD_SOURCE_COMMIT')
ROOT=Path('/workspace/wanxiang-cloud-tour/forest-sample')
EXPECTED_SIM='d2973a91fc511043c7022a439a8553c7204ec9a4c2e5b76206cdc292cf3d5c56'
OUT.mkdir(parents=True,exist_ok=True)
def hashes():return{f:hashlib.sha256((ROOT/f).read_bytes()).hexdigest()for f in ['simulation.js','main.js','relic-render.js','index.html']}
def body(s):
 b=s.get('relicFX',{}).get('lastShieldBody')
 assert isinstance(b,dict),'Missing actual lastShieldBody, no replacement fixture is used'
 return b
SAMPLER='''()=>{window.__SHIELD_ROWS=[];const tick=now=>{const s=__FOREST.snapshot();__SHIELD_ROWS.push({now,time:s.time,phase:s.phase,paused:s.paused,player:s.player,build:s.build,boss:s.enemies.find(e=>e.type==='stag'&&!e.dead)||null,effects:s.effects.filter(e=>e.type.startsWith('relic-')||e.type.startsWith('guardian-')),relicFX:s.relicFX,camera:s.camera,zoom:s.zoom});if(__SHIELD_ROWS.length<5000)requestAnimationFrame(tick)};requestAnimationFrame(tick)}'''
with sync_playwright() as pw:
 before_source=hashes();assert before_source['simulation.js']==EXPECTED_SIM
 n=NativeSession(pw,URL,OUT,dpr=1);q=n.q;choice=n.s();assert choice['phase']=='upgrade'and choice['time']==0
 n.tap('#choices .choice:nth-child(3)',0,'official-wood-selection')
 q.wait_for_function('__FOREST.snapshot().relicFX.lastShieldBody?.active===true')
 initial=n.s();assert initial['build']['activeRelic']['id']=='wood'and initial['build']['shield']['current']==12
 n.neutral();audio=start_actual_audio(q);assert audio.get('available'),audio
 q.evaluate(SAMPLER);lo=time.monotonic();movie_perf=q.evaluate('performance.now()');hi=time.monotonic();start=(lo+hi)/2;clip_start=start-n.epoch
 controller=GuardianController(n);samples=[];inputs=[]
 while time.monotonic()-start<DURATION:
  wall=time.monotonic()-start;s=n.s();p=s['player'];shield=s['build']['shield']['current'];c=s['build']['counters']
  if not samples or wall-samples[-1]['wall']>.2:samples.append({'wall':wall,'snapshot':s})
  if s['phase']!='play':break
  if s['time']<1.2:
   n.move(0,1);inputs.append({'wall':wall,'gameTime':s['time'],'kind':'opening-down-movement'})
  elif c['shieldAbsorbed']==0:
   boss=next((e for e in s['enemies']if e['type']=='stag'and not e.get('dead')),None)
   if boss and boss['attackSerial']==1 and boss['attackKind']=='charge'and boss['mode']in('windup','charge'):
    controller.step(s,wall,use_pulse=False)
   else:n.move(0,0)
  else:
   controller.step(s,wall,use_pulse=False)
  q.wait_for_timeout(45)
 n.move(0,0);end=n.s();elapsed=time.monotonic()-start;window=min(DURATION,elapsed)
 rows=q.evaluate('a=>__SHIELD_ROWS.filter(r=>r.now>=a[0]&&r.now<a[1])',[movie_perf,movie_perf+window*1000])
 audio=stop_actual_audio(q,OUT,audio,movie_perf)
 q.screenshot(path=str(OUT/'take-end.png'),scale='css');raw=n.close();after_source=hashes()
 recording={'sourceCommit':SOURCE_COMMIT,'url':URL,'version':end['version'],'sourceBefore':before_source,'sourceAfter':after_source,'initialChoice':choice,'initial':initial,'end':end,'rows':rows,'samples':samples,'actions':n.actions,'controllerTransitions':controller.transitions,'loadedRuntimeSources':n.sources,'audio':audio,'rawPath':raw,'movieStartPerformanceNow':movie_perf,'gameplayStartOffset':clip_start,'dataWindowSeconds':window,'errors':n.errors,'failedRequests':n.failed,'noGameplayStateInjection':True,'physicalIPhone':False}
 (OUT/'recording.json').write_text(json.dumps(recording,ensure_ascii=False,indent=2)+'\n')
 assert before_source==after_source,'Source changed during actual recording'
 mismatches=[];active_rows=[];empty_rows=[];max_foot_error=0;max_center_error=0
 for row in rows:
  b=body(row);expected=row['build']['activeRelic']['id']=='wood'and row['build']['shield']['current']>0
  if b['active']!=expected or b['shield']!=row['build']['shield']['current']:mismatches.append({'time':row['time'],'body':b,'build':row['build']})
  if expected:
   active_rows.append(row);p=row['player'];max_foot_error=max(max_foot_error,math.hypot(b['footX']-p['x'],b['footY']-p['y']));max_center_error=max(max_center_error,abs(b['centerX']-p['x']),abs(b['centerY']-(p['y']-31)));assert b['rx']==28 and b['ry']==38
  else:empty_rows.append(row)
 assert not mismatches,mismatches[:2]
 assert active_rows and empty_rows,'The continuous native take must contain both persistent shield and actual broken state'
 assert max_foot_error<1e-6 and max_center_error<1e-6
 c=end['build']['counters'];assert c['shieldAbsorbed']>=12 and c['shieldRefreshes']>=2
 assert max(r['build']['shield']['current']for r in rows)<=12
 assert any(r['player']['moving']and r['build']['shield']['current']>0 for r in rows)
 assert any(r['build']['counters']['shieldRefreshes']>=2 and r['player']['moving']and r['build']['shield']['current']>0 for r in rows),'A refreshed shield must be shown moving in this take'
 assert end['relicFX']['shieldBodyFrontFrames']>0 and end['relicFX']['shieldBodyRearFrames']>0
 deltas=[z['now']-a['now']for a,z in zip(rows,rows[1:])if a['phase']=='play'and z['phase']=='play'and not a['paused']and not z['paused']and z['time']>a['time']];deltas.sort()
 performance={'frames':len(deltas),'fps':1000/(sum(deltas)/len(deltas))if deltas else None,'p95Ms':deltas[min(len(deltas)-1,int(len(deltas)*.95))]if deltas else None,'maxMs':max(deltas)if deltas else None}
 report={'sourceCommit':SOURCE_COMMIT,'url':URL,'version':end['version'],'environment':'Cloud Linux Chromium software Canvas2D,390x844 DPR1, native CDP touchscreen','viewport':[390,844],'DPR':1,'physicalIPhone':False,'physicalWeChat':False,'nativeTouch':True,'noGameplayStateInjection':True,'originalSpeed':True,'simulationUnchangedFromF27':True,'sourceHashes':before_source,'sourceFrozenDuringRun':True,'initialChoice':choice,'initial':initial,'end':end,'rows':rows,'samples':samples,'actions':n.actions,'movementInputs':inputs,'controllerTransitions':controller.transitions,'loadedRuntimeSources':n.sources,'performance':performance,'bodyValidation':{'actualCurrentControlsPersistentBody':True,'activeFrames':len(active_rows),'zeroShieldFramesWithoutPersistentBody':len(empty_rows),'maxLogicalFootError':max_foot_error,'maxBodyCenterError':max_center_error,'radius':[28,38],'bothLayersDrawn':True,'movementBeforeHitAndAfterRefresh':True,'route':'Opening down movement; first visible charge side-step; deliberately stand through first stomp; after actual absorption use visible tells for movement, including before the10s refresh','mismatches':mismatches},'audio':audio,'video':{'rawPath':raw,'gameplayStartOffset':clip_start,'gameplayEndOffset':clip_start+window,'dataWindowSeconds':window,'movieStartPerformanceNow':movie_perf,'clockMappingUncertaintySeconds':(hi-lo)/2,'originalSpeed':True,'noTimeScaleChanges':True,'audioTrack':False,'separateActualAudioAvailable':True},'errors':n.errors,'failedRequests':n.failed}
 assert not n.errors and not n.failed
 (OUT/'test.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
 print(json.dumps({'version':end['version'],'performance':performance,'bodyValidation':report['bodyValidation'],'counters':c,'endHP':end['player']['hp'],'endShield':end['build']['shield']['current'],'audio':audio['available'],'errors':n.errors,'failedRequests':n.failed},ensure_ascii=False),flush=True)

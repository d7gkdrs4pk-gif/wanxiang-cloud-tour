"""Official boss trial, real native touch + actual game audio. No state injection."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,time,os
from native_session import NativeSession
from controller import GuardianController,stag
from actual_audio import start_actual_audio,stop_actual_audio

OUT=Path(os.environ.get('GUARDIAN_OUT','/workspace/qa-forest/relic-f2-7/local'));OUT.mkdir(parents=True,exist_ok=True)
URL=os.environ.get('GUARDIAN_URL','http://127.0.0.1:3000/forest-sample/?v=f2-7&mode=guardian&relic=choose&seed=15734582')
RELIC_ID=os.environ.get('RELIC_ID','wind')
CONTINUE=os.environ.get('CONTINUE_VICTORY','1')=='1'
DURATION=float(os.environ.get('GUARDIAN_SECONDS','25'))
SAMPLER='''()=>{window.__GUARDIAN_ROWS=[];const tick=now=>{const r=__FOREST.simulation,s=__FOREST.snapshot(),b=r.enemies.find(e=>e.type==='stag'&&!e.dead);__GUARDIAN_ROWS.push({now,time:r.time,phase:r.phase,paused:s.paused,mode:s.mode,player:{...r.player},boss:b?{...b}:null,effects:r.effects.map(e=>({...e})),numbers:r.numbers.map(e=>({...e})),stats:{...r.stats},camera:{...s.camera},zoom:s.zoom,guardian:s.guardian,combat:s.combat,build:s.build,relicFX:s.relicFX});if(__GUARDIAN_ROWS.length<14000)requestAnimationFrame(tick)};requestAnimationFrame(tick)}'''
with sync_playwright() as pw:
 n=NativeSession(pw,URL,OUT);q=n.q;initial=n.s();assert initial['mode']=='guardian-trial';assert len([e for e in initial['enemies']if e['type']=='stag'])==1
 assert initial['phase']=='upgrade'and initial['trialRelicChoice'];q.screenshot(path=str(OUT/'relic-choice.png'));n.tap('#choices .choice:nth-child('+str(['wind','frost','wood'].index(RELIC_ID)+1)+')',0,'official-relic-selection');chosen=n.s();assert chosen['build']['activeRelic']['id']==RELIC_ID;assert chosen['phase']=='play';n.neutral();audio=start_actual_audio(q);q.evaluate(SAMPLER)
 before=time.monotonic();movie_perf=q.evaluate('performance.now()');after=time.monotonic();began=(before+after)/2;clip_start=began-n.epoch
 controller=GuardianController(n);samples=[]
 while time.monotonic()-began<DURATION:
  wall=time.monotonic()-began;s=n.s()
  if not samples or wall-samples[-1]['wall']>.25:samples.append({'wall':wall,'snapshot':s})
  if s['phase']!='play':break
  controller.step(s,wall);q.wait_for_timeout(42)
 n.move(0,0);take_end=n.s();elapsed=time.monotonic()-began;window=min(DURATION,elapsed)
 rows=q.evaluate('a=>__GUARDIAN_ROWS.filter(r=>r.now>=a[0]&&r.now<a[1])',[movie_perf,movie_perf+window*1000]);audio=stop_actual_audio(q,OUT,audio,movie_perf)
 q.screenshot(path=str(OUT/'take-end.png'));print('TAKE FINISHED',take_end['phase'],take_end['time'],'playerHP',take_end['player']['hp'],'bossHP',stag(take_end)['hp']if stag(take_end)else 0,flush=True)
 # Continue the same actual trial to its normal victory. This extension is not
 # mixed into the primary25s FPS/audio sample and never skips the game clock.
 win_started=time.monotonic();continuation=[]
 while CONTINUE and n.s()['phase']=='play'and time.monotonic()-win_started<85:
  s=n.s();wall=time.monotonic()-began;controller.step(s,wall)
  if not continuation or s['time']-continuation[-1]['time']>.3:continuation.append(s)
  q.wait_for_timeout(42)
 final=n.s();q.screenshot(path=str(OUT/('trial-victory.png'if final['phase']=='won'else'trial-final.png')));raw=n.close()

 def perf(active_only=False):
  intervals=[z['now']-a['now']for a,z in zip(rows,rows[1:])if a['phase']=='play'and z['phase']=='play'and not a['paused']and not z['paused']and z['time']>a['time']and(not active_only or(z['boss']and z['boss']['mode']in('windup','charge','recover')))];intervals.sort();return{'frames':len(intervals),'fps':1000/(sum(intervals)/len(intervals))if intervals else None,'p95Ms':intervals[min(len(intervals)-1,int(len(intervals)*.95))]if intervals else None,'maxMs':max(intervals)if intervals else None}
 report={'sourceCommit':os.environ.get('GUARDIAN_SOURCE_COMMIT'),'url':URL,'version':take_end['version'],'mode':take_end['mode'],'officialSupportedTrialMode':True,'controllerPolicy':{'neutralDistanceRange':[115,135],'usesHiddenNextAttackKind':False,'dodgeDecisionsOnlyAfterVisibleTell':True},'trialConfig':initial.get('trialConfig'),'initial':initial,'chosen':chosen,'relicId':RELIC_ID,'nativeTouch':True,'noGameplayStateInjection':True,'physicalIPhone':False,'wechatDevice':False,'environment':'Cloud Linux Chromium software Canvas2D390x844 DPR1, native CDP touchscreen','viewport':[390,844],'DPR':1,'performance':{'allActive':perf(),'bossAttackActive':perf(True)},'rows':rows,'samples':samples,'controllerTransitions':controller.transitions,'actions':n.actions,'takeEndState':take_end,'finalState':final,'continuedActualPlayToVictory':final['phase']=='won','continuationWallSeconds':time.monotonic()-win_started,'continuationSamples':continuation,'audio':audio,'loadedRuntimeSources':n.sources,'video':{'rawPath':raw,'gameplayStartOffset':clip_start,'gameplayEndOffset':clip_start+window,'dataWindowSeconds':window,'movieStartPerformanceNow':movie_perf,'clockMappingUncertaintySeconds':(after-before)/2,'originalSpeed':True,'noTimeScaleChanges':True,'audioTrack':False,'separateActualAudioAvailable':audio.get('available',False),'continuationAfterPrimaryTakeIsNotInPrimaryAudio':True},'errors':n.errors,'failedRequests':n.failed}
 (OUT/'test.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps({'version':report['version'],'mode':report['mode'],'performance':report['performance'],'take':take_end['phase'],'final':final['phase'],'HP':final['player']['hp'],'audio':audio.get('available'),'errors':n.errors,'failed':n.failed},ensure_ascii=False),flush=True)

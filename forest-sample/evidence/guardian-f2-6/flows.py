"""Separate actual native pause/retry/loss/story/DPR smoke. No state injection."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,time,os
from native_session import NativeSession
from controller import stag

OUT=Path(os.environ.get('GUARDIAN_OUT','/workspace/qa-forest/guardian-f2-6/flows'));OUT.mkdir(parents=True,exist_ok=True)
URL=os.environ.get('GUARDIAN_URL','http://127.0.0.1:3000/forest-sample/?v=f2-6&mode=guardian&seed=15734582')
def mechanics(s):return{k:s.get(k)for k in ['mode','phase','time','player','enemies','effects','stats','rngState','trialConfig']}
with sync_playwright() as pw:
 n=NativeSession(pw,URL,OUT/'native');q=n.q;n.neutral();assert n.s()['mode']=='guardian-trial';n.move(0,1);q.wait_for_timeout(400);n.move(0,0)
 q.wait_for_function("__FOREST.snapshot().enemies.some(e=>e.type==='stag'&&e.mode==='windup')",timeout=12000,polling='raf')
 n.tap('#pause',0,'pause-active-boss-tell');a=n.s();q.wait_for_timeout(350);b=n.s();assert a['paused']and b['paused']and mechanics(a)==mechanics(b)
 q.screenshot(path=str(OUT/'boss-paused.png'));n.tap('#resume',0,'resume-real-tell');q.wait_for_timeout(120);c=n.s();assert not c['paused']and c['time']>b['time']
 n.tap('#pause',0,'pause-for-native-retry');n.tap('#restart-pause',0,'official-trial-retry');q.wait_for_timeout(75);restart=n.s();boss=stag(restart);assert restart['mode']=='guardian-trial'and restart['time']<.5 and restart['player']['level']==7 and boss['hp']==130
 # Do not dodge: this is a normal, honestly recorded defeat, not an HP fixture.
 rows=[];began=time.monotonic()
 while n.s()['phase']=='play'and time.monotonic()-began<60:
  s=n.s();bb=stag(s);rows.append({'wall':time.monotonic()-began,'snapshot':s})
  if len(rows)==1 or(len(rows)>1 and s['player']['hp']!=rows[-2]['snapshot']['player']['hp']):print('NATIVE LOSS RUN',s['time'],s['player']['hp'],bb['hp']if bb else None,flush=True)
  q.wait_for_timeout(200)
 defeated=n.s();q.screenshot(path=str(OUT/'trial-real-defeat.png'));assert defeated['phase']=='lost',defeated['phase']
 n.tap('#result-panel .mode-switch',0,'official-return-to-complete-story');q.wait_for_function("window.__FOREST?.snapshot().ready&&__FOREST.snapshot().mode==='story'",timeout=60000);story=n.s();assert story['player']['level']==1 and not any(e['type']=='stag'for e in story['enemies'])
 q.screenshot(path=str(OUT/'story-default.png'));n.tap('#pause',0,'story-pause');n.tap('#pause-panel .mode-switch',0,'official-enter-boss-trial');q.wait_for_function("window.__FOREST?.snapshot().ready&&__FOREST.snapshot().mode==='guardian-trial'",timeout=60000);again=n.s();assert again['player']['level']==7 and stag(again)['maxHp']==130
 raw=n.close();report={'sourceCommit':os.environ.get('GUARDIAN_SOURCE_COMMIT'),'purpose':'Separate real native flow checks; no game-state injection or performance benchmark','nativeTouch':True,'noGameplayStateInjection':True,'physicalIPhone':False,'nativePauseFrozen':True,'pausedSnapshot':a,'resumedSnapshot':c,'nativeRetry':restart,'normalDefeatObserved':True,'defeatedSnapshot':defeated,'lossRun':rows,'returnStorySnapshot':story,'reenteredOfficialTrial':again,'rawVideo':raw,'actions':n.actions,'errors':n.errors,'failedRequests':n.failed}
 # A short DPR3-request smoke verifies the production cap, without a new FPS run.
 report['DPR3RequestedSmoke']={'status':'delegated-to-root-final-public-smoke','notClaimedAsExecutedByThisScript':True}
 (OUT/'test.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print('NATIVE FLOWS PASS loss/pause/retry/story/trial',flush=True)

from pathlib import Path
import json,time
from playwright.sync_api import sync_playwright
from native_session import NativeSession
from controller import GuardianController
ROOT=Path('/workspace/qa-forest/relic-f2-7/variants');reports=[]
with sync_playwright() as pw:
 for rid,ix in [('frost',2),('wood',3)]:
  out=ROOT/rid;n=NativeSession(pw,'http://127.0.0.1:3000/forest-sample/?v=f2-7&mode=guardian&relic=choose&seed=36',out);q=n.q;n.tap(f'#choices .choice:nth-child({ix})',0,'choose-'+rid);initial=n.s();assert initial['build']['activeRelic']['id']==rid;controller=GuardianController(n);rows=[];start=time.monotonic();shot=False
  while time.monotonic()-start<12:
   s=n.s();rows.append(s)
   if rid=='frost':controller.step(s,time.monotonic()-start)
   c=s['build']['counters'];trigger=c['frostProcs']>0 if rid=='frost'else c['shieldAbsorbed']>0
   if trigger and not shot:q.screenshot(path=str(out/'real-effect.png'));shot=True
   q.wait_for_timeout(55)
  n.move(0,0);end=n.s();assert shot
  if rid=='frost':assert end['build']['counters']['frostProcs']>0 and end['build']['counters']['frostSecondsSaved']>0
  else:assert end['build']['counters']['shieldAbsorbed']>=12 and end['build']['counters']['shieldRefreshes']>=2
  n.tap('#pause',12,'pause-build');a=n.s();q.wait_for_timeout(250);b=n.s();assert a['paused']and a['time']==b['time']and a['build']==b['build'];q.screenshot(path=str(out/'build-pause.png'));n.tap('#restart-pause',12,'reselect-reset');fresh=n.s();assert fresh['time']==0 and fresh['phase']=='upgrade'and fresh['build']['activeRelic']is None;n.tap('#choices .choice:nth-child(1)',12,'choose-wind-after-restart');n.tap('#pause',12,'pause-to-story');n.tap('#pause-panel .mode-switch',12,'normal-first-level');q.wait_for_function("window.__FOREST?.snapshot().ready&&__FOREST.snapshot().mode==='story'");story=n.s();assert story['player']['level']==1 and story['build']['activeRelic']is None
  raw=n.close();report={'relic':rid,'nativeTouch':True,'noGameplayStateInjection':True,'physicalIPhone':False,'purpose':'Actual native relic effect, pause/reset and return-to-story validation, not a FPS benchmark','initial':initial,'end':end,'samples':rows,'freshSelection':fresh,'normalStory':story,'actions':n.actions,'rawVideo':raw,'errors':n.errors,'failedRequests':n.failed};assert not n.errors and not n.failed;(out/'test.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');reports.append({'relic':rid,'counters':end['build']['counters'],'shield':end['build']['shield'],'HP':end['player']['hp'],'errors':n.errors});print(rid,'passed',end['build']['counters'],flush=True)
(ROOT/'summary.json').write_text(json.dumps(reports,ensure_ascii=False,indent=2)+'\n')

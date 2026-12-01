from pathlib import Path
import sys,json,time,hashlib
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
sys.path.insert(0,'/workspace/qa-wizard-battle')
from native_session import NativeBattleSession
from legal_policy import desired_input,legal_combo_reason,gameplay_fingerprint
class PublicSession(NativeBattleSession):
 def _capture(self,response):
  if urlparse(response.url).path=='/wizard-lab/play':
   try:
    body=response.body();self.sources.append({'path':'/wizard-lab/play.html','actualPath':'/wizard-lab/play','url':response.url,'status':response.status,'bytes':len(body),'SHA256':hashlib.sha256(body).hexdigest(),'canonicalEntryRedirect':True})
   except Exception as e:self.sources.append({'path':'/wizard-lab/play','captureError':str(e)})
  elif 300<=response.status<400:
   self.sources.append({'path':urlparse(response.url).path,'url':response.url,'status':response.status,'redirect':True})
  else:super()._capture(response)
Q=Path('/workspace/qa-wizard-battle/public-open');Q.mkdir(exist_ok=True)
manifest=json.loads(Path('/workspace/wanxiang-cloud-tour/wizard-lab/battle/runtime-manifest.json').read_text())
result={'scope':'Public HTTPS normal TLS real native-touch startup/down/choice/fire-hit/pause smoke. Full two-route victories were independently captured locally from the identical frozen source. Not a public full victory or physical iPhone/WeChat test.','url':'https://wanxiang-cloud-tour.pages.dev/wizard-lab/play.html?v=w03','sourceCommit':'cf5a1c7'}
with sync_playwright() as pw:
 s=PublicSession(pw,result['url'],Q,record_video=False)
 try:
  initial=s.read();result['initial']={k:initial.get(k) for k in ['ready','phase','version','model','viewport','softwareRendering','quality','errors']}
  assert initial['ready'] and initial['phase']=='start'
  s.p.screenshot(path=str(Q/'ready.png'))
  s.tap('#start');s.wait(250);before=s.read()
  g=s.stick_geometry();x=g['x']+g['width']/2;y=g['y']+g['height']/2-40
  s.start(x,y,reason='public-offset-first-touch');s.move(x,y+24,reason='public-down-from-offset');s.wait(420);after=s.read();s.release()
  result['relativeDown']={'beforePlayer':before['player'],'afterPlayer':after['player'],'beforeFoot':before['footCSS'],'afterFoot':after['footCSS'],'input':after['input'],'passed':after['player']['y']>before['player']['y']+.1}
  assert result['relativeDown']['passed']
  s.p.wait_for_function('__WIZARD_BATTLE.snapshot().phase==="choice"',timeout=15000)
  choice=s.read();s.wait(300);s.tap('#choose-fire');s.wait(220);s.cache_hit('#combo')
  deadline=time.monotonic()+11;cast=False
  while time.monotonic()<deadline:
   state=s.read()
   assert state['phase']=='play'
   x,y,reason=desired_input(state);s.steer(x,y,reason)
   if legal_combo_reason(state):s.tap('#combo',before_snapshot=state,fast=True);cast=True
   if state['stats']['steamHits']>0:break
   s.wait(80)
  s.release_all();s.wait(350);battle=s.read();result['battle']={k:battle.get(k) for k in ['time','phase','player','stats','combo','model','audio','renderer']}
  assert cast and battle['stats']['steamBursts']>0 and battle['stats']['steamHits']>0
  s.p.screenshot(path=str(Q/'play.png'))
  s.tap('#pause');paused=s.read();s.wait(330);still=s.read();result['pauseFreeze']=gameplay_fingerprint(paused)==gameplay_fingerprint(still);assert result['pauseFreeze']
  s.tap('#resume');s.wait(180);assert not s.read()['paused']
  result['gl']=s.gl();result['sources']=s.sources
  checks=[]
  for f in manifest['runtimeFiles']:
   responses=[r for r in s.sources if r.get('path')=='/'+f['path'] and not r.get('redirect')]
   checks.append({'path':f['path'],'passed':bool(responses) and all(r['status']==200 and r['bytes']==f['bytes'] and r['SHA256']==f['SHA256'] for r in responses)})
  result['runtimeChecks']=checks;assert all(r['passed'] for r in checks)
  result.update(errors=s.errors,consoleErrors=s.consoleErrors,failedRequests=s.failed,contextLoss=s.context_loss(),touchEvents=s.observed_touch_events(),actions=s.actions)
  assert not any(result[k] for k in ['errors','consoleErrors','failedRequests','contextLoss'])
  result['status']='passed'
 except Exception as e:
  result['status']='failed';result['exception']=str(e);s.p.screenshot(path=str(Q/'failure.png'))
 finally:s.close()
(Q/'report.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'status':result['status'],'exception':result.get('exception'),'down':result.get('relativeDown',{}).get('passed'),'hits':result.get('battle',{}).get('stats',{}).get('steamHits'),'runtimeChecks':sum(c['passed'] for c in result.get('runtimeChecks',[]))},ensure_ascii=False))

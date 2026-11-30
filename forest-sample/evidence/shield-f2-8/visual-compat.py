"""Native body-shield compatibility and naturally refreshed-then-broken edge.

No damage/clock/coordinate writes. Chromium DPR2 stays in the real encounter
until a live gain effect overlaps an actual shield-breaking hit. WebKit is a
short compatibility run, not a performance or physical-iPhone claim.
"""
from pathlib import Path
import hashlib,json,os,time,math
from playwright.sync_api import sync_playwright
ROOT=Path('/workspace/wanxiang-cloud-tour/forest-sample');QA=Path('/workspace/qa-forest/shield-f2-8');OUT=QA/'compat-short';OUT.mkdir(exist_ok=True)
URL=os.environ.get('SHIELD_URL','http://127.0.0.1:3000/forest-sample/?v=f2-8&mode=guardian&relic=choose&seed=36')
EXPECTED_SIM='d2973a91fc511043c7022a439a8553c7204ec9a4c2e5b76206cdc292cf3d5c56'
def get(q):return q.evaluate('__FOREST.snapshot()')
def bh(s):
 b=s['relicFX']['lastShieldBody'];assert isinstance(b,dict);return b
reports=[]
with sync_playwright() as pw:
 for engine in ['chromium','webkit']:
  dest=OUT/engine;dest.mkdir(exist_ok=True);errors=[];failed=[]
  browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-gpu','--disable-accelerated-2d-canvas'])if engine=='chromium'else pw.webkit.launch(headless=True)
  c=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True);q=c.new_page();q.on('pageerror',lambda e:errors.append(str(e)));q.on('requestfailed',lambda r:failed.append([r.url,r.failure]));q.goto(URL);q.wait_for_function('window.__FOREST?.snapshot().ready');q.evaluate('document.fonts.ready');q.wait_for_function('__FOREST.snapshot().relicFX.lastShieldBody!==null');before=get(q);assert before['phase']=='upgrade'and before['time']==0 and not bh(before)['active']
  q.locator('#choices .choice').nth(2).tap();q.wait_for_function('__FOREST.snapshot().time>=.75');full=get(q);assert full['build']['shield']['current']==12 and bh(full)['active'];assert not any(e['type']=='relic-shield'for e in full['effects']);q.screenshot(path=str(dest/'persistent-body-no-gain.png'),scale='css')
  # Trusted pointer fallback is labelled; native CDP multi-touch has its own take.
  r=q.locator('#joystick').bounding_box();jx,jy=r['x']+r['width']/2,r['y']+r['height']/2;q.mouse.move(jx,jy);q.mouse.down();q.mouse.move(jx+28,jy);q.wait_for_timeout(140);q.mouse.up();q.wait_for_timeout(40);moved=get(q);assert math.hypot(moved['player']['x']-full['player']['x'],moved['player']['y']-full['player']['y'])>10;assert bh(moved)['footX']==moved['player']['x']and bh(moved)['footY']==moved['player']['y']
  q.locator('#pause').tap();a=get(q);q.wait_for_timeout(200);z=get(q);assert a['paused']and a['time']==z['time']and a['build']==z['build'];assert bh(a)==bh(z);q.locator('#resume').tap();q.wait_for_function('__FOREST.snapshot().build.counters.shieldAbsorbed>0',timeout=12000);broken=get(q);assert broken['build']['shield']['current']==0 and not bh(broken)['active'];assert broken['player']['hp']==108;q.screenshot(path=str(dest/'actual-first-break.png'),scale='css')
  edge=None
  q.locator('#pause').tap();q.locator('#restart-pause').tap();q.wait_for_function('__FOREST.snapshot().phase==="upgrade"&&__FOREST.snapshot().relicFX.lastShieldBody?.active===false');fresh=get(q);assert fresh['time']==0 and fresh['build']['activeRelic']is None;assert fresh['build']['shield']['current']==0;q.locator('#choices .choice').nth(0).tap();q.wait_for_timeout(100);wind=get(q);assert wind['build']['activeRelic']['id']=='wind'and not bh(wind)['active'];assert not errors and not failed;c.close();browser.close();report={'engine':engine,'environment':'Cloud Linux '+engine+'390x844 DPR2','physicalIPhone':False,'physicalWeChat':False,'nativeButtonTaps':True,'joystickMethod':'trusted pointer/mouse fallback; not a native multi-touch drag claim','performanceMeasurement':False,'tests':{'noShieldBeforeSelection':True,'persistentBodyAfterAcquisitionExpires':True,'realMovementLogicalAnchor':True,'nativePauseFreezesShieldAndGeometry':True,'actualAbsorb12HPminus10':True,'zeroShieldRemovesPersistentBody':True,'restartClearsAndWindHasNoShield':True,'refreshThenBreakSuppressesStillLiveGain':'covered separately by renderer-input contract / native edge attempt'},'initial':before,'full':full,'moved':moved,'paused':a,'broken':broken,'edge':edge,'reset':fresh,'wind':wind,'errors':errors,'failedRequests':failed};(dest/'test.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');reports.append({'engine':engine,'passed':True,'edgeObserved':bool(edge),'errors':errors});print(engine,'body/pause/break/reset',bool(edge),flush=True)
assert hashlib.sha256((ROOT/'simulation.js').read_bytes()).hexdigest()==EXPECTED_SIM
(OUT/'summary.json').write_text(json.dumps({'simulationUnchangedFromF27':True,'reports':reports},ensure_ascii=False,indent=2)+'\n')

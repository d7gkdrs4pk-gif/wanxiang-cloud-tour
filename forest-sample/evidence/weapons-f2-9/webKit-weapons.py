"""Prepared WebKit QA. Opening a browser requires parent's explicit slot.

Run only after final source freeze, with WEAPONS_COMPAT_RUN=1 and a completed
WEAPONS_COMPAT_CONTRACT JSON. No HP/time/coordinates/enemy/loot injection.
An optional storage-state input must come from actual earned native gameplay;
its origin is labelled as an imported compatibility fixture, not fresh earning.
"""
from pathlib import Path
import hashlib,json,math,os,sys,re
QA=Path('/workspace/qa-forest/weapons-f2-9')
OUT=Path(os.environ.get('WEAPONS_COMPAT_OUT',str(QA/'webkit')))
CONTRACT=Path(os.environ.get('WEAPONS_COMPAT_CONTRACT',str(QA/'compat-plan/contract.json')))
OUT.mkdir(parents=True,exist_ok=True)
NEEDED_SELECTORS=['openEquipment','equipmentPanel','equipQingfeng','equipXuantie','closeEquipment','saveStatus','pause','restartPaused','resume','choiceWood']
NEEDED_PATHS=['owned','equippedNext','runWeapon','saveStatus','damage','interval']
class PendingIntegration(Exception):pass

def pending(reason):
 report={'status':'prepared-awaiting-final-contract-or-browser-slot','reason':reason,'physicalIPhone':False,'physicalWeChat':False,'browserOpened':False}
 (OUT/'prepared.json').write_text(json.dumps(report,indent=2)+'\n');print(report['status']+': '+reason);raise SystemExit(0)
if os.environ.get('WEAPONS_COMPAT_RUN')!='1':pending('Parent has not granted the exclusive browser slot.')
if not CONTRACT.exists():pending('Final selectors/snapshot paths are not available.')
cfg=json.loads(CONTRACT.read_text())
if not cfg.get('sourceCommit')or not cfg.get('url'):pending('Final source commit or URL missing.')
sel=cfg.get('selectors',{});paths=cfg.get('paths',{})
missing=['selectors.'+k for k in NEEDED_SELECTORS if not sel.get(k)]+['paths.'+k for k in NEEDED_PATHS if not paths.get(k)]
if missing:pending(', '.join(missing))
earned=cfg.get('earnedStorageState')
if not earned or not Path(earned).is_file():pending('Need real earned storage_state to exercise both-owned equipment flow; no ownership will be synthesized.')
from playwright.sync_api import sync_playwright

def read(q):return q.evaluate('__FOREST.snapshot()')
def field(s,key):
 value=s
 for part in paths[key].split('.'):
  if not isinstance(value,dict)or part not in value:raise PendingIntegration('Missing actual snapshot path '+paths[key])
  value=value[part]
 return value

def mechanics(s):return{key:s.get(key)for key in ['time','phase','player','enemies','effects','stats','build','weaponId']}
def wait_ready(q):q.wait_for_function('window.__FOREST?.snapshot().ready',timeout=60000);q.evaluate('document.fonts.ready')
def begin_run(q):
 s=read(q)
 if s['phase']=='upgrade':q.locator(sel['choiceWood']).tap();q.wait_for_function('__FOREST.snapshot().phase==="play"')
 return read(q)
def pause(q):
 if not read(q)['paused']:q.locator(sel['pause']).tap()
 assert read(q)['paused']
def equip(q,w):q.locator(sel['equipQingfeng'if w=='qingfeng'else'equipXuantie']).tap()
def record_errors(q,errors,failed):q.on('pageerror',lambda e:errors.append(str(e)));q.on('requestfailed',lambda r:failed.append([r.url,r.failure]))

report={'sourceCommit':cfg['sourceCommit'],'url':cfg['url'],'environment':'Cloud Linux Playwright WebKit390x844 DPR2,844x390 and568x320 layouts','physicalIPhone':False,'physicalWeChat':False,'performanceMeasurement':False,'nativeButtonTaps':True,'joystickMethod':'trusted mouse/pointer fallback; not native multi-touch drag','tests':[],'errors':[],'failedRequests':[],'importedEarnedStorageFixture':{'file':earned,'SHA256':hashlib.sha256(Path(earned).read_bytes()).hexdigest(),'sourceNativeReport':cfg.get('earnedStorageSourceReport'),'claim':'This is recorded earned ownership imported for compatibility, not a fresh native loot claim.'}}
try:
 with sync_playwright()as pw:
  browser=pw.webkit.launch(headless=True)
  # A separate fresh context checks the product's locked state without clearing
  # or altering any user's existing storage.
  c=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True);q=c.new_page();record_errors(q,report['errors'],report['failedRequests']);q.goto(cfg['url']);wait_ready(q);fresh=begin_run(q);owned=field(fresh,'owned');assert'qingfeng'in owned and'xuantie'not in owned;pause(q);q.locator(sel['openEquipment']).tap();q.wait_for_selector(sel['equipmentPanel']+':not([hidden])');locked=q.locator(sel['equipXuantie']);assert locked.count()==0 or not locked.is_enabled();q.screenshot(path=str(OUT/'fresh-locked.png'),scale='css');report['tests'].append({'name':'fresh_qingfeng_owned_xuantie_locked','passed':True,'snapshot':fresh});c.close()
  c=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True,storage_state=earned);q=c.new_page();record_errors(q,report['errors'],report['failedRequests']);q.goto(cfg['url']);wait_ready(q);start=begin_run(q);assert all(w in field(start,'owned')for w in ['qingfeng','xuantie']);pause(q);q.locator(sel['openEquipment']).tap();q.wait_for_selector(sel['equipmentPanel']+':not([hidden])');before=read(q);old=field(before,'runWeapon');other='qingfeng'if old=='xuantie'else'xuantie';equip(q,other);after=read(q);assert field(after,'equippedNext')==other;assert field(after,'runWeapon')==old;assert field(after,'damage')==field(before,'damage');assert field(after,'interval')==field(before,'interval');q.screenshot(path=str(OUT/'portrait-equipment.png'),scale='css');report['tests'].append({'name':'equip_only_changes_next_run','passed':True,'before':before,'after':after});q.locator(sel['closeEquipment']).tap();q.locator(sel['restartPaused']).tap();wait_ready(q);next_run=begin_run(q);assert field(next_run,'runWeapon')==other
  expected=cfg.get('expectedTrialStats',{}).get(other)
  if expected:
   assert abs(field(next_run,'damage')-expected['damage'])<1e-8
   assert abs(field(next_run,'interval')-expected['interval'])<1e-8
  report['tests'].append({'name':'official_restart_applies_equipped_weapon','passed':True,'snapshot':next_run});q.reload();wait_ready(q);reloaded=begin_run(q);assert field(reloaded,'equippedNext')==other and field(reloaded,'runWeapon')==other;assert all(w in field(reloaded,'owned')for w in ['qingfeng','xuantie']);report['tests'].append({'name':'reload_persists_real_local_equipment','passed':True,'snapshot':reloaded})
  q.wait_for_function('__FOREST.snapshot().time>=.75');active=read(q);assert active['build']['shield']['current']>0 and active['relicFX']['lastShieldBody']['active'];q.locator('#pulse').tap();q.wait_for_timeout(60);assert read(q)['player']['pulseCooldown']>0;pause(q);a=read(q);q.wait_for_timeout(150);z=read(q);assert mechanics(a)==mechanics(z);report['tests'].append({'name':'wood_pulse_and_pause_remain_usable','passed':True})
  layouts=[]
  for width,height in [(844,390),(568,320)]:
   q.set_viewport_size({'width':width,'height':height});q.locator(sel['openEquipment']).tap();panel=q.locator(sel['equipmentPanel']);box=panel.bounding_box();assert box and box['x']>=-1 and box['x']+box['width']<=width+1
   for key in ['equipQingfeng','equipXuantie','closeEquipment']:
    button=q.locator(sel[key]);button.scroll_into_view_if_needed();b=button.bounding_box();assert b and b['x']>=-1 and b['x']+b['width']<=width+1
   q.screenshot(path=str(OUT/f'equipment-{width}x{height}.png'),scale='css');q.locator(sel['closeEquipment']).tap();layouts.append({'viewport':[width,height],'controlsReachable':True})
  report['tests'].append({'name':'two_landscape_equipment_layouts','passed':True,'layouts':layouts});c.close()
  # Explicit browser fault injection, distinct from the earned normal route.
  c=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True);c.add_init_script("Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('QA storage-blocked fixture','SecurityError')}})");q=c.new_page();record_errors(q,report['errors'],report['failedRequests']);q.goto(cfg['url']);wait_ready(q);memory=begin_run(q);assert field(memory,'saveStatus')in cfg.get('memoryOnlyValues',['memory-only']);pause(q);q.locator(sel['openEquipment']).tap();status=q.locator(sel['saveStatus']);assert status.is_visible()and status.inner_text().strip();assert re.search(cfg.get('memoryStatusPattern','未.*保存|无法.*保存|仅.*(本次|页面)|临时|当前页面'),status.inner_text()),'Memory-only UI must explain that persistence is unavailable';q.screenshot(path=str(OUT/'storage-unavailable.png'),scale='css');report['tests'].append({'name':'storage_securityerror_is_labelled_memory_only_and_playable','passed':True,'syntheticBrowserFault':True,'snapshot':memory,'statusText':status.inner_text()});c.close();browser.close()
 report['passed']=not report['errors']and not report['failedRequests'];report['status']='passed'if report['passed']else'failed'
except PendingIntegration as e:report.update({'status':'pending-integration','passed':False,'pendingReason':str(e)})
except Exception as e:
 import traceback
 report.update({'status':'failed','passed':False,'failure':str(e),'stack':traceback.format_exc()})
(OUT/'test.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps({'status':report['status'],'checks':len(report['tests']),'errors':report['errors'],'failedRequests':report['failedRequests'],'failure':report.get('failure'),'pendingReason':report.get('pendingReason')},ensure_ascii=False))
if report['status']!='passed':raise SystemExit(1)

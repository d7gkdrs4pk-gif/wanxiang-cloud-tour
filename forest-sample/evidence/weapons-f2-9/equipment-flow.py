"""Real input only: earn weapon, select next-run equipment, restart and reopen.

No HP, coordinates, game clocks, inventory or localStorage writes are used by
this harness. Its Chromium profile starts new, is earned through real play,
and is reopened by a second browser process. The primary movie does not contain
the later process restart, because navigation destroys in-page audio capture.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import hashlib,json,math,os,sys,tempfile,time,traceback
from native_session import NativeSession
from native_pan import pan_modal
from controller import GuardianController,stag
from actual_audio import start_actual_audio,stop_actual_audio

QA=Path('/workspace/qa-forest/weapons-f2-9');OUT=Path(os.environ.get('WEAPON_OUT',str(QA/'local')));OUT.mkdir(parents=True,exist_ok=True)
URL=os.environ.get('WEAPON_URL','http://127.0.0.1:3000/forest-sample/?v=f2-9&mode=guardian&seed=15734582')
CONFIG=Path(os.environ.get('WEAPON_QA_CONFIG',str(QA/'integration.json')))
if os.environ.get('WEAPON_QA_RUN')!='1':
 (OUT/'prepared.json').write_text(json.dumps({'status':'prepared-awaiting-root-source-freeze-and-browser-slot','url':URL,'config':str(CONFIG),'browserOpened':False},indent=2)+'\n');print('prepared; browser not opened');sys.exit(0)
if not CONFIG.exists():raise RuntimeError('Missing root integration config; no browser opened')
cfg=json.loads(CONFIG.read_text());sel=cfg['selectors'];paths=cfg['snapshotPaths'];DURATION=float(os.environ.get('WEAPON_SECONDS','25'))
ROOT=Path('/workspace/wanxiang-cloud-tour/forest-sample');manifest=json.loads((ROOT/'runtime-manifest.json').read_text());assert manifest['version']=='F.2.9','Source not frozen at F2.9; no browser opened'
source_files=[x['path']for x in manifest['runtimeFiles']]
def hashes():return{f:hashlib.sha256((ROOT/f).read_bytes()).hexdigest()for f in source_files}
source_before=hashes()
def field(s,key):
 v=s
 for part in paths[key].split('.'):
  if not isinstance(v,dict)or part not in v:raise AssertionError('Missing actual snapshot field '+paths[key])
  v=v[part]
 return v

def expected_stats(s,weapon):
 assert s['weaponId']==weapon
 assert s['stats']['weaponDamage']==(2 if weapon=='qingfeng'else 3)
 assert abs(s['stats']['baseInterval']-(.9 if weapon=='qingfeng'else 1.15))<1e-7
 assert s['stats']['damage']==(4 if weapon=='qingfeng'else 5)
 assert abs(s['stats']['interval']-(.765 if weapon=='qingfeng'else .9775))<1e-7
 assert s['player']['level']==7 and s['stats']['pulseDamage']==5

def equipment_fields(s):return{'owned':field(s,'owned'),'equippedNext':field(s,'equippedNext'),'saveStatus':field(s,'saveStatus'),'runWeapon':s['weaponId'],'damage':s['stats']['damage'],'interval':s['stats']['interval']}

SAMPLER='''()=>{window.__WEAPON_ROWS=[];const tick=now=>{const s=__FOREST.snapshot();const b=s.enemies.find(e=>e.type==='stag'&&!e.dead);__WEAPON_ROWS.push({now,time:s.time,runId:s.runId,phase:s.phase,paused:s.paused,player:s.player,boss:b||null,weaponId:s.weaponId,weapon:s.weapon,stats:s.stats,equipment:s.equipment,loot:s.loot,effects:s.effects,weaponVisual:s.weaponVisual,camera:s.camera,zoom:s.zoom});if(__WEAPON_ROWS.length<16000)requestAnimationFrame(tick)};requestAnimationFrame(tick)}'''
profile_root=QA/'profiles';profile_root.mkdir(exist_ok=True);profile=Path(tempfile.mkdtemp(prefix='earned-'+OUT.name+'-',dir=profile_root))
report={'url':URL,'sourceCommit':os.environ.get('WEAPON_SOURCE_COMMIT'),'environment':'Cloud Linux Chromium software Canvas2D390x844 DPR1,native CDP touch,isolated persistent QA profile','physicalIPhone':False,'physicalWeChat':False,'nativeTouch':True,'noGameplayStateInjection':True,'noStorageOwnershipInjection':True,'profileInitiallyNew':True,'profilePath':str(profile),'reopenIsASecondRealBrowserProcess':True,'primaryClipDoesNotContainReopen':True,'sourceHashes':source_before,'checks':{},'events':[]}
n=None;raw=None
try:
 with sync_playwright()as pw:
  try:
   n=NativeSession(pw,URL,OUT,profile=profile);q=n.q;initial=n.s();report['initial']=initial
   assert initial['ready']and initial['mode']=='guardian-trial'and initial['phase']=='play';expected_stats(initial,'qingfeng');assert field(initial,'owned')==['qingfeng'];assert field(initial,'equippedNext')=='qingfeng';assert not initial['loot'];assert field(initial,'saveStatus')=='saved'
   n.neutral();controller=GuardianController(n);pre=[];began=time.monotonic()
   while True:
    s=n.s();wall=time.monotonic()-began
    if not pre or wall-pre[-1]['wall']>.35:pre.append({'wall':wall,'snapshot':s})
    assert s['phase']!='lost','Normal controller died before earning a weapon; not a successful route'
    boss=stag(s)
    if s['phase']=='won'or(boss and boss['hp']<=float(cfg.get('beginMovieAtBossHP',35))):break
    assert wall<90,'Normal guardian encounter did not reach the recording threshold'
    controller.step(s,wall);q.wait_for_timeout(42)
   report['preFightSamples']=pre;report['preMovie']=n.s();report['checks']['freshStarterAndLockedOwnership']=True
   n.move(0,0);audio=start_actual_audio(q);assert audio.get('available'),'Actual game audio stream unavailable';q.evaluate(SAMPLER)
   before=time.monotonic();movie_perf=q.evaluate('performance.now()');after=time.monotonic();take_began=(before+after)/2;clip_start=take_began-n.epoch
   won=False;equipped=False;restarted=False;rows=[];new_controller=GuardianController(n);samples=[]
   while time.monotonic()-take_began<DURATION:
    wall=time.monotonic()-take_began;s=n.s()
    if not samples or wall-samples[-1]['wall']>.25:samples.append({'wall':wall,'snapshot':s})
    if not won:
     assert s['phase']!='lost','Normal route lost before drop/equipment step'
     if s['phase']=='won':
      n.move(0,0);q.wait_for_function('p=>{const s=__FOREST.snapshot();return s.equipment.owned.includes("xuantie")}',arg=None,timeout=4000)
      s=n.s();report['actualVictory']=s;assert s['result']['loot']and s['loot'];loot=s['loot'][0];assert loot['id']=='xuantie'and loot['source']=='guardian'and loot['mode']=='guardian-trial';assert field(s,'equippedNext')=='qingfeng';assert field(s,'owned')==['qingfeng','xuantie'];assert field(s,'saveStatus')=='saved';q.screenshot(path=str(OUT/'earned-loot.png'));report['events'].append({'event':'actual-boss-kill-and-earned-drop','wall':wall,'time':s['time'],'loot':s['loot']});won=True
     else:controller.step(s,time.monotonic()-began);q.wait_for_timeout(42);continue
    if won and not equipped:
     n.tap(sel['openResult'],wall,'open-real-loot-comparison');q.wait_for_selector(sel['panel']+':not([hidden])');assert '青锋剑'in q.locator(sel['current']).inner_text();q.screenshot(path=str(OUT/'weapon-comparison.png'));old=n.s();n.tap(sel['equipXuantie'],wall,'select-next-run-xuantie');q.wait_for_function('()=>__FOREST.snapshot().equipment.equipped==="xuantie"');changed=n.s();expected_stats(changed,'qingfeng');assert field(changed,'equippedNext')=='xuantie'and field(changed,'saveStatus')=='saved';assert '青锋剑'in q.locator(sel['current']).inner_text()and'玄铁剑'in q.locator(sel['next']).inner_text();q.screenshot(path=str(OUT/'selected-for-next-run.png'));report['equippedNextButCurrentUnchanged']={'before':old,'after':changed};report['events'].append({'event':'equip-next-only','wall':time.monotonic()-take_began,'currentWeapon':changed['weaponId'],'equippedNext':field(changed,'equippedNext')});equipped=True
    if equipped and not restarted:
     box=q.locator(sel['start']).bounding_box();
     if box and(box['y']<0 or box['y']+box['height']>q.viewport_size['height']):report['events'].append(pan_modal(n,sel['panel'],time.monotonic()-take_began,'native-pan-to-next-run-button'))
     n.tap(sel['start'],time.monotonic()-take_began,'carry-selected-sword-into-next-run');q.wait_for_function('()=>{const s=__FOREST.snapshot();return s.ready&&s.phase==="play"&&s.weaponId==="xuantie"}');q.wait_for_timeout(80);fresh=n.s();expected_stats(fresh,'xuantie');assert fresh['runId']!=report['actualVictory']['runId'];report['newRun']=fresh;report['events'].append({'event':'new-run-xuantie','wall':time.monotonic()-take_began,'stats':fresh['stats']});new_controller=GuardianController(n);restarted=True
    if restarted:new_controller.step(n.s(),time.monotonic()-take_began)
    q.wait_for_timeout(42)
   n.move(0,0);report['takeEnd']=n.s();assert won and equipped and restarted,'Primary take did not complete all required stages';elapsed=time.monotonic()-take_began;window=min(DURATION,elapsed);rows=q.evaluate('a=>__WEAPON_ROWS.filter(r=>r.now>=a[0]&&r.now<a[1])',[movie_perf,movie_perf+window*1000]);audio=stop_actual_audio(q,OUT,audio,movie_perf)
   q.screenshot(path=str(OUT/'take-end.png'));n.c.storage_state(path=str(OUT/'earned-storage-state.json'));report['equipmentBeforeProcessClose']=equipment_fields(n.s());report['primaryActions']=n.actions;report['loadedRuntimeSources']=n.sources;report['errors']=n.errors;report['failedRequests']=n.failed;raw=n.close();n=None
   report['video']={'rawPath':raw,'gameplayStartOffset':clip_start,'gameplayEndOffset':clip_start+window,'dataWindowSeconds':window,'movieStartPerformanceNow':movie_perf,'clockMappingUncertaintySeconds':(after-before)/2,'originalSpeed':True,'noTimeScaleChanges':True,'audioTrack':False,'separateActualAudioAvailable':True,'processReopenIsSeparateTest':True};report['audio']=audio;report['rows']=rows;report['samples']=samples
   def perf(weapon=None):
    ds=[z['now']-a['now']for a,z in zip(rows,rows[1:])if a['phase']=='play'and z['phase']=='play'and not a['paused']and not z['paused']and a['runId']==z['runId']and z['time']>a['time']and(weapon is None or z['weaponId']==weapon)];ds.sort();return{'frames':len(ds),'fps':1000/(sum(ds)/len(ds))if ds else None,'p95Ms':ds[min(len(ds)-1,int(len(ds)*.95))]if ds else None,'maxMs':max(ds)if ds else None}
   report['performance']={'activeGameplay':perf(),'qingfeng':perf('qingfeng'),'xuantie':perf('xuantie')}
   # Actual new browser process reads exactly the same local profile, no import
   # or localStorage write is used to manufacture earned ownership.
   n=NativeSession(pw,URL,OUT/'process-reopen',profile=profile);reopened=n.s();expected_stats(reopened,'xuantie');assert field(reopened,'owned')==['qingfeng','xuantie'];assert field(reopened,'equippedNext')=='xuantie';assert field(reopened,'saveStatus')=='saved';n.neutral();n.move(1,0);n.q.wait_for_timeout(250);n.move(0,0);n.q.screenshot(path=str(OUT/'reopened-xuantie.png'));report['reopened']=n.s();report['reopenActions']=n.actions;report['reopenErrors']=n.errors;report['reopenFailedRequests']=n.failed;report['reopenRawVideo']=n.close();n=None
   report['checks'].update({'realGuardianDrop':True,'lootDoesNotAutoEquip':True,'selectionDoesNotChangeCurrentRun':True,'newRunUsesXuantieAndComposedStats':True,'newBrowserProcessRestoresOwnershipAndEquippedSword':True,'realAudioCaptured':True});assert not report['errors']and not report['failedRequests']and not report['reopenErrors']and not report['reopenFailedRequests'];report['status']='passed'
  except Exception:
   if n:
    try:
     report['failureSnapshot']=n.s();report['failureActions']=n.actions;report['failurePageErrors']=n.errors;report['failureRequestErrors']=n.failed;n.q.screenshot(path=str(OUT/'failure.png'));report['failureRawVideo']=n.close();n=None
    except Exception as closing:report['captureError']=str(closing)
   raise

except Exception as error:
 report['status']='failed';report['failure']=str(error);report['traceback']=traceback.format_exc()
 if n:
  try:report['failureSnapshot']=n.s();n.q.screenshot(path=str(OUT/'failure.png'));report['failureRawVideo']=n.close()
  except Exception as secondary:report['closeError']=str(secondary)
finally:
 report['sourceFrozenDuringRun']=hashes()==source_before
 (OUT/'test.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
 print(json.dumps({'status':report.get('status'),'checks':report['checks'],'performance':report.get('performance'),'failure':report.get('failure'),'sourceFrozenDuringRun':report['sourceFrozenDuringRun']},ensure_ascii=False),flush=True)
if report.get('status')!='passed'or not report['sourceFrozenDuringRun']:sys.exit(1)

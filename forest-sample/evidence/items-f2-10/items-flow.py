"""Independent native touch: real potion, armor loot, next run and disk reopen.
No HP/position/game clock/ownership assignments are used. The primary continuous
movie is distinct from the pre-fight pickup/invalid-use diagnostics and the later
second-browser-process localStorage test. Those windows are explicitly retained.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import hashlib,json,math,os,sys,tempfile,time,traceback
from native_session import NativeSession
from native_pan import pan_modal
from controller import GuardianController,stag
from actual_audio import start_actual_audio,stop_actual_audio
Q=Path('/workspace/qa-forest/items-f2-10');ROOT=Path('/workspace/wanxiang-cloud-tour/forest-sample')
OUT=Path(os.environ.get('ITEMS_OUT',str(Q/'local')));OUT.mkdir(parents=True,exist_ok=True)
URL=os.environ.get('ITEMS_URL','http://127.0.0.1:3000/forest-sample/?v=f2-10&mode=guardian&seed=15734582')
cfg=json.loads((Q/'integration.json').read_text());sel=cfg['selectors'];DURATION=float(os.environ.get('ITEMS_SECONDS',str(cfg['duration'])))
if os.environ.get('ITEMS_QA_RUN')!='1':
 (OUT/'prepared.json').write_text(json.dumps({'status':'prepared-awaiting-root-freeze-and-browser-slot','URL':URL,'browserOpened':False},indent=2)+'\n');print('prepared; browser not opened');sys.exit(0)
manifest=json.loads((ROOT/'runtime-manifest.json').read_text());assert manifest['version']=='F.2.10','Source not frozen; no browser opened'
files=[x['path']for x in manifest['runtimeFiles']]
def hashes():return{f:hashlib.sha256((ROOT/f).read_bytes()).hexdigest()for f in files}
source_before=hashes()
def mechanics(s):return{k:s[k]for k in ['runId','weaponId','armorId','loot','time','player','enemies','effects','stats','build','consumables']}
def expect(s,armor):
 assert s['weaponId']=='qingfeng'and s['armorId']==armor
 assert s['stats']['damage']==4 and abs(s['stats']['interval']-.765)<1e-7
 assert s['stats']['gearArmor']==(armor=='bamboo')and s['stats']['guardArmor']==1
 assert s['stats']['armor']==(2 if armor=='bamboo'else 1)
 assert s['player']['level']==7 and s['stats']['pulseDamage']==5
 assert s['consumables']['potionMax']==3 and s['consumables']['potionCooldownMax']==8

def see_and_tap(n,key,wall,reason):
 q=n.q;selector=sel.get(key,key)
 for _ in range(4):
  box=q.locator(selector).bounding_box();assert box,selector
  if box['y']>=4 and box['y']+box['height']<=840:break
  if box['y']<4:
   # Actual downward touch pan, never assigns scrollTop.
   modal='#'+q.locator(selector).evaluate("e=>e.closest('.modal').id");b=q.locator(modal).bounding_box();x=b['x']+b['width']*.5;ys=b['y']+b['height']*.28;ye=b['y']+b['height']*.72;n.touch('touchStart',[(4,x,ys)])
   for j in range(1,10):n.touch('touchMove',[(4,x,ys+(ye-ys)*j/9)]);q.wait_for_timeout(25)
   n.touch('touchEnd',[]);q.wait_for_timeout(160)
  else:pan_modal(n,'#'+q.locator(selector).evaluate("e=>e.closest('.modal').id"),wall,reason+'-native-pan')
 box=q.locator(selector).bounding_box();assert box['y']>=0 and box['y']+box['height']<=844,('Actual touch target offscreen',selector,box)
 n.tap(selector,wall,reason)

SAMPLER='''()=>{window.__ITEM_ROWS=[];const tick=now=>{const s=__FOREST.snapshot();__ITEM_ROWS.push({now,time:s.time,runId:s.runId,phase:s.phase,paused:s.paused,player:s.player,boss:s.enemies.find(e=>e.type==='stag'&&!e.dead)||null,weaponId:s.weaponId,armorId:s.armorId,stats:s.stats,consumables:s.consumables,equipment:s.equipment,loot:s.loot,drops:s.drops,effects:s.effects,weaponVisual:s.weaponVisual,gearVisual:s.gearVisual,camera:s.camera,zoom:s.zoom});if(__ITEM_ROWS.length<18000)requestAnimationFrame(tick)};requestAnimationFrame(tick)}'''
profiles=Q/'profiles';profiles.mkdir(exist_ok=True);profile=Path(tempfile.mkdtemp(prefix='earned-'+OUT.name+'-',dir=profiles))
r={'url':URL,'sourceCommit':os.environ.get('ITEMS_SOURCE_COMMIT'),'environment':'Cloud Linux Chromium software Canvas2D390x844 DPR1,native CDP touch,isolated persistent QA profile','physicalIPhone':False,'physicalWeChat':False,'nativeTouch':True,'noGameplayStateInjection':True,'noStorageOwnershipInjection':True,'profileInitiallyNew':True,'profilePath':str(profile),'processReopenIsSeparateTest':True,'sourceHashes':source_before,'checks':{},'events':[]}
n=None
try:
 with sync_playwright()as pw:
  try:
   n=NativeSession(pw,URL,OUT,profile=profile);q=n.q;s=n.s();r['initial']=s;expect(s,'cloth')
   assert s['equipment']['owned']==['qingfeng']and s['equipment']['ownedArmor']==['cloth'];assert s['equipment']['equippedArmor']=='cloth';assert s['consumables']['potionCount']==2;assert s['consumables']['potionsUsed']==0
   n.neutral();audio=start_actual_audio(q);assert audio.get('available');prelude_start=q.evaluate('performance.now()');prelude=[];before=n.s();n.tap(sel['potion'],0,'full-health-potion-is-not-consumed');q.wait_for_timeout(60);after=n.s();assert after['consumables']['potionCount']==2 and after['consumables']['potionsUsed']==0;assert after['consumables']['potionCooldown']==0;r['fullHealthAttempt']={'before':before,'after':after}
   drop=next(d for d in after['drops']if d['type']=='potion');r['startingSupply']=drop;began=time.monotonic()
   while n.s()['consumables']['potionCount']<3:
    s=n.s();assert time.monotonic()-began<8,'Native movement did not collect starting bottle';n.move(drop['x']-s['player']['x'],drop['y']-s['player']['y']);q.wait_for_timeout(40);prelude.append({'wall':time.monotonic()-began,'snapshot':n.s()})
   n.move(0,0);q.wait_for_timeout(50);s=n.s();assert s['consumables']['potionsPickedUp']==1 and s['consumables']['potionCount']==3;r['afterNativePickup']=s;q.screenshot(path=str(OUT/'picked-up-potion.png'));r['checks']['nativePickupTwoToThree']=True
   # Deliberately remain within a visible attack once. Damage is genuinely
   # produced by the normal guardian attack; no synthetic HP write is used.
   began=time.monotonic()
   while n.s()['player']['hp']>=n.s()['player']['maxHp']:
    s=n.s();b=stag(s);assert b and s['phase']=='play';assert time.monotonic()-began<16,'No natural guardian hit observed'
    dx,dy=b['x']-s['player']['x'],b['y']-s['player']['y'];dist=math.hypot(dx,dy)
    n.move(dx,dy)if dist>85 else n.move(0,0);q.wait_for_timeout(45);prelude.append({'wall':time.monotonic()-began,'snapshot':n.s()})
   n.move(0,0);s=n.s();r['naturallyHurt']=s;assert 0<s['player']['hp']<s['player']['maxHp'];n.tap(sel['pause'],0,'pause-before-potion-invalid-key-check');q.wait_for_function('__FOREST.snapshot().paused');paused=n.s();q.keyboard.press('e');q.wait_for_timeout(180);still=n.s();assert still['time']==paused['time'] and still['consumables']==paused['consumables'];r['pausePotionKeyAttempt']={'before':paused,'after':still};r['checks']['pauseFreezesAndPreventsPotion']=True
   # Native resume can be below the first viewport in compact menus.
   box=q.locator(sel['resume']).bounding_box()
   if box['y']+box['height']>844:pan_modal(n,'#pause-panel',0,'native-pan-to-resume')
   n.tap(sel['resume'],0,'resume-after-paused-item-check');q.wait_for_function('!__FOREST.snapshot().paused');r['preludeCapture']={'startPerformanceNow':prelude_start,'endPerformanceNow':q.evaluate('performance.now()'),'scope':'Same actual raw take/audio before the primary film. Actual native pickup and natural damage; full-health/pause refusals. Not spliced into main continuous film.'};r['preludeSamples']=prelude
   controller=GuardianController(n);pre=[];began=time.monotonic()
   while True:
    s=n.s();wall=time.monotonic()-began
    if not pre or wall-pre[-1]['wall']>.35:pre.append({'wall':wall,'snapshot':s})
    assert s['phase']!='lost','Natural controller lost before recording threshold'
    b=stag(s)
    if s['phase']=='won'or(b and b['hp']<=float(cfg['beginMovieAtBossHP'])):break
    assert wall<90;controller.step(s,wall);q.wait_for_timeout(42)
   r['preFightSamples']=pre;r['preMovie']=n.s();assert r['preMovie']['phase']=='play'and r['preMovie']['player']['hp']<118
   n.move(0,0);q.evaluate(SAMPLER);clock_before=time.monotonic();movie_perf=q.evaluate('performance.now()');clock_after=time.monotonic();take_began=(clock_before+clock_after)/2;clip_start=take_began-n.epoch
   # The first action in the main continuous film is an actual potion heal.
   before=n.s();n.tap(sel['potion'],0,'use-earned-bottle-after-real-damage');q.wait_for_timeout(60);used=n.s();actual=min(32,before['player']['maxHp']-before['player']['hp']);assert used['player']['hp']>=before['player']['hp']+actual-1e-6;assert used['consumables']['potionCount']==before['consumables']['potionCount']-1;assert used['consumables']['potionsUsed']==1;assert used['consumables']['potionCooldown']>7.5;r['actualPotionUse']={'before':before,'after':used,'healed':actual};q.screenshot(path=str(OUT/'actual-potion-heal.png'));n.tap(sel['potion'],.1,'cooldown-repress-does-not-consume');q.wait_for_timeout(30);cool=n.s();assert cool['consumables']['potionCount']==used['consumables']['potionCount']and cool['consumables']['potionsUsed']==1;r['cooldownAttempt']={'before':used,'after':cool};r['events'].append({'event':'actual-potion-use','wall':0,'healed':actual,'count':used['consumables']['potionCount'],'cooldown':used['consumables']['potionCooldown']})
   won=False;equipped=False;restarted=False;samples=[];new_controller=GuardianController(n)
   while time.monotonic()-take_began<DURATION:
    wall=time.monotonic()-take_began;s=n.s()
    if not samples or wall-samples[-1]['wall']>.25:samples.append({'wall':wall,'snapshot':s})
    if not won:
     assert s['phase']!='lost','Natural route lost before armor loot'
     if s['phase']=='won':
      n.move(0,0);q.wait_for_function('__FOREST.snapshot().equipment.ownedArmor.includes("bamboo")');s=n.s();r['actualVictory']=s;assert {x['id']for x in s['loot']}=={'xuantie','bamboo'};assert all(x['source']=='guardian'for x in s['loot']);assert s['equipment']['equippedArmor']=='cloth';assert s['equipment']['equipped']=='qingfeng';assert s['equipment']['saveStatus']=='saved';q.screenshot(path=str(OUT/'earned-armor.png'));r['events'].append({'event':'actual-boss-kill-and-dual-loot','wall':wall,'time':s['time'],'loot':s['loot']});won=True
     else:controller.step(s,time.monotonic()-began);q.wait_for_timeout(42);continue
    if won and not equipped:
     see_and_tap(n,'openResult',wall,'open-real-armor-library');q.wait_for_selector(sel['panel']+':not([hidden])');see_and_tap(n,'armorTab',wall,'switch-to-armor-comparison');q.screenshot(path=str(OUT/'armor-comparison.png'));old=n.s();see_and_tap(n,'equipBamboo',wall,'select-bamboo-for-next-run');q.wait_for_function('__FOREST.snapshot().equipment.equippedArmor==="bamboo"');changed=n.s();expect(changed,'cloth');assert mechanics(changed)==mechanics(old);assert changed['equipment']['saveStatus']=='saved';q.screenshot(path=str(OUT/'selected-next-armor.png'));r['selectedNextCurrentUnchanged']={'before':old,'after':changed};r['events'].append({'event':'equip-armor-next-only','wall':time.monotonic()-take_began,'currentArmor':changed['armorId'],'equippedNext':changed['equipment']['equippedArmor'],'stats':changed['stats']});equipped=True
    if equipped and not restarted:
     see_and_tap(n,'start',time.monotonic()-take_began,'carry-bamboo-into-next-run');q.wait_for_function('()=>{const s=__FOREST.snapshot();return s.phase==="play"&&s.armorId==="bamboo"}');q.wait_for_timeout(80);fresh=n.s();expect(fresh,'bamboo');assert fresh['runId']!=r['actualVictory']['runId'];assert fresh['consumables']['potionCount']==2 and fresh['consumables']['potionsUsed']==0 and fresh['consumables']['potionCooldown']==0;r['newRun']=fresh;r['events'].append({'event':'new-run-bamboo','wall':time.monotonic()-take_began,'stats':fresh['stats'],'consumables':fresh['consumables']});new_controller=GuardianController(n);restarted=True
    if restarted:new_controller.step(n.s(),time.monotonic()-take_began)
    q.wait_for_timeout(42)
   n.move(0,0);r['takeEnd']=n.s();assert won and equipped and restarted;window=min(DURATION,time.monotonic()-take_began);rows=q.evaluate('a=>__ITEM_ROWS.filter(x=>x.now>=a[0]&&x.now<a[1])',[movie_perf,movie_perf+window*1000]);audio=stop_actual_audio(q,OUT,audio,movie_perf);q.screenshot(path=str(OUT/'take-end.png'));n.c.storage_state(path=str(OUT/'earned-storage-state.json'));r['primaryActions']=n.actions;r['loadedRuntimeSources']=n.sources;r['errors']=n.errors;r['failedRequests']=n.failed;raw=n.close();n=None
   r['video']={'rawPath':raw,'gameplayStartOffset':clip_start,'gameplayEndOffset':clip_start+window,'dataWindowSeconds':window,'movieStartPerformanceNow':movie_perf,'clockMappingUncertaintySeconds':(clock_after-clock_before)/2,'originalSpeed':True,'noTimeScaleChanges':True,'separateActualAudioAvailable':True,'processReopenIsSeparateTest':True};r['audio']=audio;r['rows']=rows;r['samples']=samples
   def perf(armor=None):
    ds=sorted(z['now']-a['now']for a,z in zip(rows,rows[1:])if a['phase']=='play'and z['phase']=='play'and not a['paused']and not z['paused']and a['runId']==z['runId']and z['time']>a['time']and(armor is None or z['armorId']==armor));return{'frames':len(ds),'fps':1000/(sum(ds)/len(ds))if ds else None,'p95Ms':ds[min(len(ds)-1,int(len(ds)*.95))]if ds else None,'maxMs':max(ds)if ds else None}
   r['performance']={'activeGameplay':perf(),'cloth':perf('cloth'),'bamboo':perf('bamboo')}
   n=NativeSession(pw,URL,OUT/'process-reopen',profile=profile);reopened=n.s();expect(reopened,'bamboo');assert reopened['equipment']['ownedArmor']==['cloth','bamboo'];assert reopened['equipment']['equippedArmor']=='bamboo';assert reopened['equipment']['owned']==['qingfeng','xuantie'];assert reopened['consumables']['potionCount']==2;n.neutral();n.move(1,0);n.q.wait_for_timeout(200);n.move(0,0);n.q.screenshot(path=str(OUT/'reopened-bamboo.png'));r['reopened']=n.s();r['reopenActions']=n.actions;r['reopenErrors']=n.errors;r['reopenFailedRequests']=n.failed;r['reopenRawVideo']=n.close();n=None
   r['checks'].update({'freshClothAndTwoPotions':True,'fullHealthDoesNotConsume':True,'nativeRealDamageAndPotionHeal':True,'cooldownRepressDoesNotConsume':True,'realGuardianDualLoot':True,'lootDoesNotAutoEquip':True,'armorSelectionDoesNotMutateCurrentMechanics':True,'newRunUsesBambooAndResetConsumables':True,'realSecondBrowserProcessRestoresArmor':True,'actualGameAudioCaptured':True});assert not r['errors']and not r['failedRequests']and not r['reopenErrors']and not r['reopenFailedRequests'];r['status']='passed'
  except Exception:
   if n:
    try:r['failureSnapshot']=n.s();r['failureActions']=n.actions;r['failurePageErrors']=n.errors;r['failureRequests']=n.failed;n.q.screenshot(path=str(OUT/'failure.png'));r['failureRawVideo']=n.close();n=None
    except Exception as closing:r['closeError']=str(closing)
   raise
except Exception as e:r.update({'status':'failed','failure':str(e),'traceback':traceback.format_exc()})
finally:
 r['sourceFrozenDuringRun']=hashes()==source_before;(OUT/'test.json').write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n');print(json.dumps({k:r.get(k)for k in ['status','checks','performance','failure','sourceFrozenDuringRun']},ensure_ascii=False),flush=True)
if r['status']!='passed'or not r['sourceFrozenDuringRun']:sys.exit(1)

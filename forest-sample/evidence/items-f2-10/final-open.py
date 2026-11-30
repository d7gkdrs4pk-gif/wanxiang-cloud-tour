"""Direct public entry operation, fresh browser, real native touch; no game writes."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from native_session import NativeSession
from native_pan import pan_modal
import json,math
Q=Path('/workspace/qa-forest/items-f2-10');out=Q/'final-open';out.mkdir(exist_ok=True);URL='https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-10&mode=guardian'
def tap(n,sel,modal=None):
 b=n.q.locator(sel).bounding_box()
 if modal and b['y']+b['height']>840:pan_modal(n,modal,reason='native-pan-to-'+sel)
 n.tap(sel,0,'final-public-'+sel)
with sync_playwright()as pw:
 n=NativeSession(pw,URL,out,dpr=3);q=n.q;s=n.s();assert s['version']=='雾林试炼 F.2.10'and s['DPR']==2;assert s['armorId']=='cloth'and s['consumables']['potionCount']==2;assert s['gearVisual']['ready']and s['gearVisual']['poseCount']==28 and s['gearVisual']['fallbacks']==0
 tap(n,'#potion');q.wait_for_timeout(80);full=n.s();assert full['consumables']['potionCount']==2 and full['consumables']['potionsUsed']==0;assert '气血已满'in q.locator('#notice').inner_text()
 d=next(x for x in full['drops']if x['type']=='potion');n.move(d['x']-full['player']['x'],d['y']-full['player']['y']);q.wait_for_timeout(350);n.move(0,0);q.wait_for_function('__FOREST.snapshot().consumables.potionCount===3');picked=n.s()
 tap(n,'#pause');q.wait_for_function('__FOREST.snapshot().paused');p=n.s();q.keyboard.press('e');q.wait_for_timeout(160);assert n.s()['time']==p['time']and n.s()['consumables']==p['consumables'];tap(n,'#equipment-open-pause','#pause-panel');q.wait_for_selector('#equipment-panel:not([hidden])');tap(n,'#equipment-tab-armor');assert q.locator('button[data-equip-armor="bamboo"]').is_disabled();assert '护具减伤 0'in q.locator('#equipment-armor-current').inner_text();assert '已保存本机'in q.locator('#equipment-save').inner_text();tap(n,'#equipment-close-top');tap(n,'#resume','#pause-panel');q.wait_for_function('!__FOREST.snapshot().paused')
 before=n.s();n.move(1,0);q.wait_for_timeout(250);tap(n,'#pulse');q.wait_for_timeout(250);n.move(0,0);q.wait_for_timeout(120);after=n.s();assert after['cooldowns']['pulse']>0 and not after['joystick']['active']and not after['player']['moving'];assert after['gearVisual']['fallbacks']==0 and after['weaponVisual']['fallbacks']==0;distance=math.hypot(after['player']['x']-before['player']['x'],after['player']['y']-before['player']['y']);assert distance>30
 q.screenshot(path=str(out/'public-final-open.png'),scale='css');errors=n.errors.copy();failed=n.failed.copy();sources=n.sources.copy();raw=n.close();assert not errors and not failed
report={'URL':URL,'runtimeVersion':s['version'],'environment':'Cloud Linux Chromium390x844,requested DPR3/game capped2,native CDP touch','physicalIPhone':False,'physicalWeChat':False,'performanceMeasurement':False,'gameplayOrOwnershipInjection':False,'initialClothTwoPotions':True,'fullHPFeedbackAndNoConsumption':True,'nativePickupTwoToThree':True,'pausedTimeFrozenAndPotionKeyRejected':True,'nativeArmorTabUnownedLockedAndTopClose':True,'nativeMultiTouchFrostAndMove':True,'distanceMoved':distance,'releasedJoystickInactiveAndNotMoving':True,'initial':s,'fullHealthAttempt':full,'afterPickup':picked,'final':after,'errors':errors,'failedRequests':failed,'sources':sources,'rawVideo':raw}
(out/'public-final-open.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps({k:v for k,v in report.items()if isinstance(v,bool)or k=='distanceMoved'},ensure_ascii=False))

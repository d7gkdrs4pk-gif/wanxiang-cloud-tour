"""Directly reopen the user-facing public URL after deployed runtime validation.
Fresh browser defaults, native touch, no writes to gameplay/storage state.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from native_session import NativeSession
from native_pan import pan_modal
import json,math
Q=Path('/workspace/qa-forest/weapons-f2-9');out=Q/'final-open';out.mkdir(exist_ok=True)
url='https://wanxiang-cloud-tour.pages.dev/forest-sample/?v=f2-9&mode=guardian'
with sync_playwright()as pw:
 n=NativeSession(pw,url,out,dpr=3);q=n.q;s=n.s()
 assert s['version']=='雾林试炼 F.2.9' and s['DPR']==2
 assert s['equipment']['owned']==['qingfeng'] and s['weaponId']=='qingfeng'
 assert s['weaponVisual']['ready']and s['weaponVisual']['poseCount']==28 and s['weaponVisual']['fallbacks']==0
 n.tap('#pause',0,'pause-public-runtime');q.wait_for_function('__FOREST.snapshot().paused');paused=n.s();q.wait_for_timeout(180);assert n.s()['time']==paused['time']
 box=q.locator('#equipment-open-pause').bounding_box()
 if box['y']+box['height']>844:pan_modal(n,'#pause-panel',reason='native-pan-to-library')
 n.tap('#equipment-open-pause',0,'review-default-owned-and-locked-weapon');q.wait_for_selector('#equipment-panel:not([hidden])');assert q.locator('button[data-equip-weapon="xuantie"]').is_disabled();assert '已保存本机'in q.locator('#equipment-save').inner_text();assert '青锋剑'in q.locator('#equipment-current').inner_text()
 n.tap('#equipment-close-top',0,'close-library-without-scrolling');q.wait_for_selector('#pause-panel:not([hidden])');box=q.locator('#resume').bounding_box()
 if box['y']+box['height']>844:pan_modal(n,'#pause-panel',reason='native-pan-to-resume')
 n.tap('#resume',0,'resume-normal-touch-game');q.wait_for_function('!__FOREST.snapshot().paused');before=n.s();n.move(1,0);q.wait_for_timeout(350);n.tap('#pulse',.35,'actual-two-finger-move-and-frost');q.wait_for_timeout(250);n.move(0,0);q.wait_for_timeout(120);after=n.s();distance=math.hypot(after['player']['x']-before['player']['x'],after['player']['y']-before['player']['y']);assert distance>30;assert after['cooldowns']['pulse']>0;assert not after['joystick']['active'];assert after['weaponVisual']['fallbacks']==0
 q.screenshot(path=str(out/'public-final-open.png'),scale='css');sources=n.sources.copy();errors=n.errors.copy();failed=n.failed.copy();raw=n.close();assert not errors and not failed
report={'URL':url,'version':s['version'],'environment':'Cloud Linux Chromium 390x844,requested DPR3/game capped2,native CDP touch','physicalIPhone':False,'physicalWeChat':False,'noGameplayOrOwnershipInjection':True,'newPublicEntryReady':True,'freshQingfengAndLockedXuantie':True,'nativeMoveAndMultiTouchFrost':True,'distanceMoved':distance,'releasedJoystickInactive':True,'pauseFreezesTime':True,'libraryTopCloseWorks':True,'initial':s,'final':after,'sources':sources,'errors':errors,'failedRequests':failed,'rawVideo':raw,'performanceMeasurement':False}
(out/'public-final-open.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps({k:report[k]for k in ['newPublicEntryReady','freshQingfengAndLockedXuantie','nativeMoveAndMultiTouchFrost','distanceMoved','pauseFreezesTime','libraryTopCloseWorks']},ensure_ascii=False))

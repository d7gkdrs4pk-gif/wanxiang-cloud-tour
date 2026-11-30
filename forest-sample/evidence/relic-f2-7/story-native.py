"""Real-time F.2 touch play. Only observes state; all gameplay uses native input.

FOREST_URL/FOREST_OUT choose target/output; FOREST_MAX_SECONDS defaults 300 wall
seconds. CPU Canvas2D, DPR1. No time, HP, enemy, skill or position injection.
"""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json, time, math, os

OUT = Path(os.environ.get('FOREST_OUT', '/workspace/qa-forest/relic-f2-7/story-native'))
OUT.mkdir(parents=True, exist_ok=True)
URL = os.environ.get('FOREST_URL', 'http://127.0.0.1:3000/forest-sample/?v=f2-7&seed=15734582')
LIMIT = float(os.environ.get('FOREST_MAX_SECONDS', '300'))


def norm(dx, dy):
    d = math.hypot(dx, dy)
    return (dx / max(1, d), dy / max(1, d))


def stat_effect(before, after, item):
    """Checks an actual offered choice, not an artificial upgrade fixture."""
    p, q, s, t = before['p'], after['p'], before['stats'], after['stats']
    code = item['id']
    if item.get('category')=='relic': return after['build']['activeRelic']['id']==code
    if code == 'power': return t['damage'] == s['damage'] + 1 and t['pulseDamage'] == s['pulseDamage'] + 1
    if code == 'quick': return t['interval'] < s['interval']
    if code == 'guard': return t['armor'] == s['armor'] + 1
    if code == 'renew': return t['regen'] > s['regen']
    if code == 'vitality': return q['maxHp'] == p['maxHp'] + 18
    if code == 'flow': return t['magnet'] == s['magnet'] + 28
    return None


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', headless=True,
        args=['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--disable-accelerated-2d-canvas'])
    context = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1,
        is_mobile=True, has_touch=True, record_video_dir=str(OUT / 'raw'),
        record_video_size={'width': 390, 'height': 844})
    video_epoch = time.monotonic()
    page = context.new_page()
    errors, failed, actions, snapshots, menus, transitions, warnings, native_inputs, visibility_samples, warning_captures = [], [], [], [], [], [], [], [], [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('requestfailed', lambda r: failed.append({'url': r.url, 'failure': r.failure}))
    page.goto(URL, wait_until='domcontentloaded', timeout=60000)
    page.wait_for_function('window.__FOREST?.snapshot().ready || window.__FOREST?.snapshot().telemetry.errors.length', timeout=60000)
    assert page.evaluate('__FOREST.snapshot().ready')
    page.evaluate('document.fonts.ready')
    page.screenshot(path=str(OUT / 'first.png'))

    # Native UI pause/resume; effect/game timer must stay frozen for a real pause.
    page.locator('#pause').tap()
    pause_before = page.evaluate('__FOREST.snapshot()')
    page.wait_for_timeout(320)
    pause_after = page.evaluate('__FOREST.snapshot()')
    assert pause_before['paused'] and pause_after['paused']
    assert pause_before['time'] == pause_after['time']
    page.locator('#resume').tap()
    page.wait_for_timeout(80)
    assert not page.evaluate('__FOREST.snapshot().paused')
    pause_test = {'nativePauseAndResume': True, 'frozenTime': pause_after['time'], 'wallHoldSeconds': .32}

    cdp = context.new_cdp_session(page)
    rect = page.locator('#joystick').bounding_box()
    origin = (rect['x'] + rect['width'] / 2, rect['y'] + rect['height'] / 2)
    active, current = False, origin
    started = time.monotonic()
    clip_start = started - video_epoch
    frames_by_time = {}
    last_frames_at = -21
    obstacle_cache = page.evaluate('__FOREST.snapshot().obstacles')
    steer_side = 1
    seen_warning_ids, captured_major_warnings = set(), set()
    stage_key = None
    last_manual = -3
    result_offset = None
    maximum_enemies = 0
    minimum_hp = 100
    stage_counts = {}

    def compact():
        return page.evaluate('''()=>{const a=__FOREST,z=a.snapshot();return{
          version:z.version,seed:z.seed,phase:z.phase,time:z.time,kills:z.kills,p:z.player,stats:z.stats,upgradeSource:z.upgradeSource,
          chapter:z.chapter??null,build:z.build,
          enemies:z.enemies.map(e=>({id:e.id,type:e.type,name:e.name,elite:!!e.elite,x:e.x,y:e.y,
            hp:e.hp,maxHp:e.maxHp,mode:e.mode,r:e.r,attackT:e.attackT,attackRadius:e.attackRadius,
            attackCooldown:e.attackCooldown,spawnT:e.spawnT,dirX:e.dirX,dirY:e.dirY})),
          warnings:z.effects.filter(e=>e.type==='warning').map(e=>({...e})),
          drops:z.drops.map(e=>({type:e.type,id:e.id,x:e.x,y:e.y})),
          choices:z.levelChoices,chestOpened:z.chestOpened,bossSpawned:z.bossSpawned,
          eliteDefeated:z.eliteDefeated??z.chapter?.eliteDefeated,
          occlusionFrames:z.telemetry.occlusionFrames,solidOcclusionFrames:z.telemetry.solidOcclusionFrames??0,
          heroRevealFrames:z.telemetry.heroRevealFrames??0,
          fadedSolids:a.props.filter(p=>p.r>0&&!['pine','broadleaf'].includes(p.type)&&p.fade<.95).map(p=>({id:p.id,type:p.type,x:p.x,y:p.y,fade:p.fade})),
          joystick:z.joystick}}''')

    def collect_frames():
        for row in page.evaluate('__FOREST.frames()'):
            frames_by_time[row['time']] = row

    def touch(kind, points):
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [
            {'id': i, 'x': x, 'y': y, 'radiusX': 5, 'radiusY': 5, 'force': 1}
            for i, x, y in points]})
        native_inputs.append({'wall':time.monotonic()-started,'type':kind,'points':points})

    def move(dx, dy):
        global active, current
        if math.hypot(dx, dy) < .04:
            if active:
                touch('touchEnd', [])
                active = False
            return
        dx, dy = norm(dx, dy)
        if not active:
            touch('touchStart', [(1, *origin)])
            active = True
        current = (origin[0] + dx * 34, origin[1] + dy * 34)
        touch('touchMove', [(1, *current)])

    def tap_skill(selector, state):
        # Keep the real owner finger; the button is pressed by a second finger.
        r = page.locator(selector).bounding_box()
        tx, ty = r['x'] + r['width'] / 2, r['y'] + r['height'] / 2
        held = [(1, *current)] if active else []
        touch('touchStart', held + [(2, tx, ty)])
        touch('touchEnd', [(2, tx, ty)])
        actions.append({'wall': time.monotonic() - started, 'gameTime': state['time'],
                        'action': selector, 'joystickHeld': active})

    def legal(x, y, radius):
        if min(x - radius, y - radius, 1536 - x - radius, 1536 - y - radius) < 8:
            return False
        return not any((x-o['x'])**2 + (y-o['y'])**2 < (radius+o['r']+.2)**2 for o in obstacle_cache)

    def safe_vector(state, dx, dy):
        global steer_side
        length = math.hypot(dx, dy)
        if length < .001: return (0, 0)
        x, y, magnitude = dx / length, dy / length, min(1, length)
        p = state['p']
        angles = [0, .35*steer_side, -.35*steer_side, .7*steer_side, -.7*steer_side,
                  1.1*steer_side, -1.1*steer_side, 1.57*steer_side, -1.57*steer_side,
                  2.2*steer_side, -2.2*steer_side, math.pi]
        for a in angles:
            vx, vy = x*math.cos(a)-y*math.sin(a), x*math.sin(a)+y*math.cos(a)
            if all(legal(p['x']+vx*36*k/6, p['y']+vy*36*k/6, p['r']) for k in range(1, 7)):
                if a: steer_side = 1 if a > 0 else -1
                return (vx*magnitude, vy*magnitude)
        return (0, 0)

    def desired(state, wall):
        p = state['p']; x, y = p['x'], p['y']
        # The opening visibly crosses a foreground tree. After that, play normally.
        if state['time'] < 3.5:
            tx, ty = (950, 970) if state['time'] < 1.35 else (950, 1080) if state['time'] < 2.45 else (850, 1040)
            return norm(tx-x, ty-y)
        hazards = [e for e in state['warnings'] if math.hypot(e['x']-x, e['y']-y) < (e.get('r') or 155) + p['r'] + 28]
        if hazards:
            e = min(hazards, key=lambda e: e.get('duration', .9)-e.get('t', 0))
            dx, dy = x-e['x'], y-e['y']; d = math.hypot(dx, dy) or 1
            return (dx/d, dy/d)
        major = next((e for e in state['enemies'] if e['type']=='stag'), None)
        if major is None: major = next((e for e in state['enemies'] if e['elite']), None)
        if major:
            dx, dy = major['x']-x, major['y']-y; d = math.hypot(dx, dy) or 1
            if major['mode'] == 'windup':
                rr = major.get('attackRadius') or (118 if major['elite'] else 155)
                return (-dx/d, -dy/d) if d < rr+p['r']+28 else (0, 0)
            # Within attack range but outside ordinary contact bodies.
            target = min(108, state['stats']['range'] + major['r'] - 12)
            speed = max(-1, min(1, (d-target)/25))
            return (dx/d*speed, dy/d*speed)
        nearest = sorted(state['enemies'], key=lambda e: math.hypot(e['x']-x, e['y']-y))
        danger = [e for e in nearest if math.hypot(e['x']-x, e['y']-y) < e['r']+p['r']+22]
        if danger:
            dx = sum((x-e['x'])/max(10, math.hypot(x-e['x'], y-e['y'])) for e in danger)
            dy = sum((y-e['y'])/max(10, math.hypot(x-e['x'], y-e['y'])) for e in danger)
            return norm(dx, dy)
        health = sorted([d for d in state['drops'] if d['type']=='health'], key=lambda d: math.hypot(d['x']-x, d['y']-y))
        chest = next((d for d in state['drops'] if d['type']=='chest'), None)
        target = health[0] if health and p['hp'] < p['maxHp']*.75 else chest
        if target is None:
            xp = sorted([d for d in state['drops'] if d['type']=='xp'], key=lambda d: math.hypot(d['x']-x, d['y']-y))
            if xp: target = xp[0]
        if target:
            dx, dy = target['x']-x, target['y']-y
            threshold = 22 if target['type']=='chest' else 50
            return norm(dx, dy) if math.hypot(dx, dy) > threshold else (0, 0)
        if nearest:
            e = nearest[0]; dx, dy = e['x']-x, e['y']-y; d = math.hypot(dx, dy) or 1
            speed = max(-1, min(1, (d-98)/25))
            return (dx/d*speed, dy/d*speed)
        return (0, 0)

    while time.monotonic() - started < LIMIT:
        state = compact(); wall = time.monotonic()-started
        maximum_enemies = max(maximum_enemies, len(state['enemies']))
        minimum_hp = min(minimum_hp, state['p']['hp'])
        if wall-last_frames_at > 20:
            collect_frames(); last_frames_at = wall
        if not snapshots or wall-snapshots[-1]['wall'] > 5:
            previous_reveal = snapshots[-1].get('heroRevealFrames',0) if snapshots else 0
            snapshots.append({'wall': wall, **state})
            if state['fadedSolids'] or state['heroRevealFrames'] > previous_reveal:
                visibility_samples.append({'wall':wall,'gameTime':state['time'],'playerXY':[state['p']['x'],state['p']['y']],
                    'fadedSolids':state['fadedSolids'],'solidOcclusionFrames':state['solidOcclusionFrames'],
                    'heroRevealFrames':state['heroRevealFrames']})
            print(f"{wall:.1f}s / game{state['time']:.1f} {state['phase']} hp{state['p']['hp']:.0f} kills{state['kills']} L{state['p']['level']} stage{state['chapter']}", flush=True)
        chapter = state['chapter'] or {}
        key = chapter.get('stageId', str(chapter.get('stageIndex', 'unknown')))
        if key != stage_key:
            stage_key = key
            transitions.append({'wall': wall, 'gameTime': state['time'], 'chapter': chapter})
            if len(transitions) <= 10: page.screenshot(path=str(OUT/f"stage-{len(transitions)-1}.png"))
        for e in state['warnings']:
            if e['id'] not in seen_warning_ids:
                seen_warning_ids.add(e['id'])
                warnings.append({'wall': wall, 'gameTime': state['time'], 'warning': e,
                                 'playerXY': [state['p']['x'], state['p']['y']],
                                 'heroRevealFrames':state['heroRevealFrames'],'fadedSolids':state['fadedSolids']})
            major = next((n for n in state['enemies'] if n['id']==e.get('enemyId') and (n['elite'] or n['type']=='stag')), None)
            if major:
                label = 'elite' if major['elite'] else 'boss'
                if label not in captured_major_warnings:
                    page.screenshot(path=str(OUT/(label+'-windup.png')))
                    after_capture = compact()
                    warning_captures.append({'enemy':label,'gameTime':state['time'],
                        'heroRevealFramesBefore':state['heroRevealFrames'],
                        'heroRevealFramesAfter':after_capture['heroRevealFrames'],
                        'seeThroughActiveDuringCapture':after_capture['heroRevealFrames']>state['heroRevealFrames']})
                    captured_major_warnings.add(label)
        if state['phase'] in ('won', 'lost'):
            move(0, 0)
            page.wait_for_selector('#result-panel:not([hidden])', timeout=3000)
            page.screenshot(path=str(OUT/(state['phase']+'.png')))
            result_offset = time.monotonic()-video_epoch
            break
        if state['phase'] == 'upgrade':
            move(0, 0)
            page.wait_for_selector('#choice-panel:not([hidden])')
            page.screenshot(path=str(OUT/f'menu-{len(menus)}.png'))
            before = state
            priority = ['renew','vitality','guard','power','quick','flow'] if state['p']['hp'] < state['p']['maxHp']*.55 else ['power','quick','guard','renew','flow','vitality']
            item = next((a for a in state['choices']if a['id']=='frost'),state['choices'][0]) if state['choices'][0].get('category')=='relic' else min(state['choices'], key=lambda a: priority.index(a['id']))
            page.wait_for_timeout(400)
            page.locator('#choices .choice').nth(state['choices'].index(item)).tap()
            after = compact()
            applied = stat_effect(before, after, item)
            assert applied, (item, before, after)
            menus.append({'wall': wall, 'gameTime': state['time'], 'choices': state['choices'],
                          'selected': item, 'applied': applied, 'hpBefore': state['p']['hp'],
                          'hpAfter': after['p']['hp'], 'source': state['upgradeSource']})
            actions.append({'wall': time.monotonic()-started, 'gameTime': state['time'], 'action':'choose', 'id':item['id']})
            if item.get('category')=='relic':
                page.screenshot(path=str(OUT/'natural-chest-relic.png'));break
            continue
        dx, dy = safe_vector(state, *desired(state, wall))
        move(dx, dy)
        nearby = [e for e in state['enemies'] if math.hypot(e['x']-state['p']['x'], e['y']-state['p']['y']) <= state['stats']['pulseRadius']+e['r']]
        major_near = any(e['elite'] or e['type']=='stag' for e in nearby)
        if state['p']['pulseCooldown'] < .001 and nearby and (len(nearby)>=2 or major_near or state['p']['hp'] < state['p']['maxHp']*.65):
            tap_skill('#pulse', state)
        if wall-last_manual > 2 and nearby and state['p']['attackT'] < 0 and state['p']['attackCooldown'] < .03:
            tap_skill('#attack', state); last_manual = wall
        page.wait_for_timeout(100)

    move(0, 0)
    final = page.evaluate('__FOREST.snapshot()')
    collect_frames()
    page.screenshot(path=str(OUT/'end.png'))
    ending_offset = time.monotonic()-video_epoch
    restart_test = None
    if final['phase'] in ('won','lost') and os.environ.get('FOREST_RESTART_CHECK','1')=='1':
        page.locator('#restart').tap(); page.wait_for_timeout(120)
        fresh = page.evaluate('__FOREST.snapshot()')
        assert fresh['phase']=='play' and fresh['time']<1 and fresh['player']['maxHp']==100
        assert not fresh.get('bossSpawned')
        restart_test = {'nativeTap':True,'phase':fresh['phase'],'time':fresh['time'],'hp':fresh['player']['hp'],
                        'chapter':fresh.get('chapter'),'bossSpawned':fresh.get('bossSpawned')}
        page.screenshot(path=str(OUT/'restart.png'))
    video = page.video.path()
    context.close(); browser.close()

    frame_rows = [frames_by_time[k] for k in sorted(frames_by_time)]
    def stage_at(t):
        candidates = [x for x in transitions if x['gameTime']<=t]
        return (candidates[-1]['chapter'].get('stageId','unknown') if candidates else 'unknown')
    for row in frame_rows: row['observedStage'] = stage_at(row['runTime'])
    def perf(stage=None):
        deltas = [b['time']-a['time'] for a,b in zip(frame_rows,frame_rows[1:])
                  if a['phase']=='play' and b['phase']=='play' and b['runTime']>a['runTime']
                  and (stage is None or b['observedStage']==stage)]
        deltas.sort()
        return {'frames':len(deltas),'fps':1000/(sum(deltas)/len(deltas)) if deltas else 0,
                'medianMs':deltas[len(deltas)//2] if deltas else None,
                'p95Ms':deltas[min(len(deltas)-1,int(len(deltas)*.95))] if deltas else None}
    report = {'url':URL,'version':final['version'],'expectedSourceCommit':os.environ.get('FOREST_COMMIT'),
        'environment':'Cloud Linux Chromium / CPU Canvas2D,390x844 DPR1 native CDP touchscreen',
        'physicalIPhone':False,'wechatDevice':False,'nativeTouch':True,'noGameplayStateInjection':True,
        'frameSize':[390,844],'performance':{'allActive':perf(),'stages':{k:perf(k) for k in {r['observedStage'] for r in frame_rows}}},
        'state':final,'seed':final['seed'],'menus':menus,'actions':actions,'nativeInputs':native_inputs,'snapshots':snapshots,'stageTransitions':transitions,
        'warnings':warnings,'warningCaptures':warning_captures,'solidVisibilitySamples':visibility_samples,
        'heroRevealFrames':final['telemetry'].get('heroRevealFrames',0),
        'solidOcclusionFrames':final['telemetry'].get('solidOcclusionFrames',0),
        'maximumEnemiesObserved':maximum_enemies,'minimumHPObserved':minimum_hp,
        'openingPauseTest':pause_test,'resultRestartTest':restart_test,'frameTimes':frame_rows,
        'video':{'rawPath':str(video),'gameplayStartOffset':clip_start,'gameplayEndOffset':ending_offset,
                 'resultOffset':result_offset,'noTimeScaleChanges':True,'audioTrack':False},
        'errors':errors,'failedRequests':failed,
        'knownLimits':[], 'purpose':'Native first-level play until real elite chest relic selection; not a full browser level-completion claim'}
    (OUT/'test.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print('END',final['phase'],round(final['time'],3),'FPS',round(report['performance']['allActive']['fps'],3),
          'stages',len(transitions),'max enemies',maximum_enemies,'errors',errors,'failed',failed, flush=True)

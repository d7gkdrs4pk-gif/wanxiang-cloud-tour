"""F.2.6 WebKit compatibility; prepared without opening a browser.

Run only in the parent's exclusive browser slot. The official guardian trial
URL constructs its supported game mode; this script never constructs a run,
edits HP/coordinates/clocks, or synthesizes DOM TouchEvents. Playwright WebKit
provides native taps, but not touch-drag: joystick drag uses the game's trusted
mouse/pointer fallback and is explicitly distinguished from Chromium touch QA.
"""
from pathlib import Path
from urllib.parse import urlparse
import base64
import hashlib
import json
import math
import os
import sys
import traceback

from playwright.sync_api import sync_playwright


QA = Path("/workspace/qa-forest/guardian-f2-6")
OUT = Path(os.environ.get("GUARDIAN_OUT", str(QA / "webkit")))
URL = os.environ.get("GUARDIAN_URL", "http://127.0.0.1:3000/forest-sample/?v=guardian-qa&mode=guardian&seed=15734582")
SOURCE_COMMIT = os.environ.get("GUARDIAN_SOURCE_COMMIT")
BASELINE_MANIFEST = Path(os.environ.get("GUARDIAN_BASELINE_MANIFEST", str(QA / "baseline/code/runtime-manifest.json")))
TRIAL_MODE = "guardian-trial"
ENTER_SELECTOR = os.environ.get("GUARDIAN_ENTER_SELECTOR")
RESTART_SELECTOR = os.environ.get("GUARDIAN_RESTART_SELECTOR", "#restart-pause")
OUT.mkdir(parents=True, exist_ok=True)


class PendingIntegration(Exception):
    pass


def bind_sources(page):
    loaded, metadata = [], {}

    def capture(response):
        path = urlparse(response.url).path
        marker = "/forest-sample/"
        if marker not in path:
            return
        name = path.split(marker, 1)[1] or "index.html"
        if not name.endswith((".html", ".js", ".css", ".json", ".png", ".webp", ".avif", ".jpg", ".jpeg", ".woff2", ".woff")):
            return
        row = {"file": name, "url": response.url, "resourceType": response.request.resource_type, "status": response.status}
        try:
            body = response.body()
            row.update({"bytes": len(body), "SHA256": hashlib.sha256(body).hexdigest()})
            if name.endswith(".json"):
                metadata[name] = json.loads(body)
        except Exception as error:
            row["captureError"] = str(error)
        loaded.append(row)

    page.on("response", capture)
    return loaded, metadata


def boss(snapshot):
    return next((enemy for enemy in snapshot.get("enemies", []) if enemy.get("type") == "stag" and not enemy.get("dead")), None)


def require_trial(snapshot):
    if snapshot.get("mode") != TRIAL_MODE:
        raise PendingIntegration("待集成：正式URL未进入 snapshot.mode='guardian-trial'；未通过console创建或改造战斗。")
    if not isinstance(snapshot.get("trialConfig"), dict):
        raise PendingIntegration("待集成：正式试炼缺少只读 trialConfig，未推断/伪造固定修行配置。")
    enemy = boss(snapshot)
    if enemy is None:
        raise PendingIntegration("待集成：正式首领试炼没有真实存活的stag实体。")
    return enemy


def require_hero(snapshot):
    hero = snapshot.get("combat", {}).get("lastHero")
    fields = {"phase", "dir", "frameNames", "attackT", "attackId", "footX", "footY"}
    if not isinstance(hero, dict) or not fields.issubset(hero):
        raise PendingIntegration("待集成：缺少实际角色渲染 lastHero 字段，未构造替代姿势。")
    return hero


def mechanics(snapshot):
    # Audio/render counters may advance while paused. These simulation fields
    # must stay exactly fixed under the actual native pause menu.
    keys = ["mode", "trialConfig", "time", "phase", "kills", "player", "boss", "enemies", "drops", "effects", "numbers", "stats", "encounters", "stageHistory", "levelChoices", "rngState"]
    return {key: snapshot.get(key) for key in keys}


def body_bounds(snapshot, metadata, projected_foot):
    hero = require_hero(snapshot)
    if not hero["frameNames"]:
        raise AssertionError("Actual hero has no drawn frame")
    for path, meta in metadata.items():
        if not path.startswith("assets/hero/") or not isinstance(meta, dict):
            continue
        frames = meta.get("frames", [])
        if isinstance(frames, dict):
            frames = [{"name": key, **value} for key, value in frames.items()]
        frame = next((item for item in frames if item.get("name") == hero["frameNames"][0]), None)
        if frame is None:
            continue
        bounds, anchor = frame.get("alphaBounds"), frame.get("anchor")
        reference, height = meta.get("referenceHeight"), meta.get("recommendedBodyHeightCSS")
        if not (isinstance(bounds, list) and isinstance(anchor, list) and reference and height):
            raise PendingIntegration("待集成：实际载入的角色目录缺少 alphaBounds/anchor/referenceHeight/bodyHeight。")
        scale = height / reference * snapshot["zoom"]
        offsets = (hero.get("layerOffsets") or [[0, 0]])[0]
        return {"x": projected_foot[0] + (bounds[0] - anchor[0]) * scale + offsets[0] * snapshot["zoom"],
                "y": projected_foot[1] + (bounds[1] - anchor[1]) * scale + offsets[1] * snapshot["zoom"],
                "width": bounds[2] * scale, "height": bounds[3] * scale,
                "frame": frame["name"], "metadata": path, "sourceAlphaBounds": bounds, "sourceAnchor": anchor}
    raise PendingIntegration("待集成：未从实际网络角色目录找到当前显示帧。")


def overlaps(a, b):
    return bool(a and b and a["x"] < b["x"] + b["width"] and a["x"] + a["width"] > b["x"] and a["y"] < b["y"] + b["height"] and a["y"] + a["height"] > b["y"])


SAMPLER = r"""() => {
  window.__GUARDIAN_WK = {rows:[], charge:null, running:true};
  const tick = now => {
    const qa=window.__GUARDIAN_WK;
    if(!qa?.running)return;
    const s=window.__FOREST?.snapshot();
    if(s?.ready){
      const b=s.enemies.find(e=>e.type==='stag'&&!e.dead),h=s.combat?.lastHero;
      qa.rows.push({now,time:s.time,mode:s.mode,phase:s.phase,paused:s.paused,
        player:{x:s.player.x,y:s.player.y,hp:s.player.hp,attackId:s.player.attackId,attackT:s.player.attackT},
        boss:b??null,hero:h??null,guardian:s.guardian??null,
        warnings:s.effects.filter(e=>['guardian-warning','warning'].includes(e.type))});
      if(qa.rows.length>3600)qa.rows.shift();
      const warning=s.effects.find(e=>['guardian-warning','warning'].includes(e.type)&&e.shape==='capsule');
      const drawn=s.guardian?.lastWarning;
      if(!qa.charge&&warning&&drawn?.shape==='capsule'&&drawn.enemyId===warning.enemyId&&drawn.attackSerial===warning.attackSerial){
        qa.charge={snapshot:s,warning,drawn,canvasPNG:document.getElementById('scene').toDataURL('image/png')};
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}"""


report = {
    "sourceCommit": SOURCE_COMMIT, "url": URL,
    "environment": "Cloud Linux Playwright WebKit; 390x844 DPR2 plus 844x390 and 568x320",
    "physicalIPhone": False, "wechatDevice": False, "performanceMeasurement": False,
    "nativeTouchButtonTaps": True, "noGameplayStateInjection": True,
    "joystickInputMethod": "Native trusted mouse/pointer drag fallback; public WebKit Playwright API has no touch-drag. Native neutral touchscreen tap is also tested.",
    "limits": "Compatibility only. Chromium native-touch recordings validate full finger movement, dodge/counter hit and real audio separately. No console run construction, HP/time/position editing, 150-second story skip or FPS/device claim.",
    "tests": [], "nativeTaps": [], "pointerDrags": [], "errors": [], "failedRequests": [],
}
loaded, metadata = [], {}
browser = context = page = None
exit_code = 1
try:
    with sync_playwright() as pw:
        try:
            browser = pw.webkit.launch(headless=True)
            report["browserVersion"] = browser.version
            context = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
            page = context.new_page()
            loaded, metadata = bind_sources(page)
            page.on("pageerror", lambda error: report["errors"].append(str(error)))
            page.on("requestfailed", lambda request: report["failedRequests"].append({"url": request.url, "failure": request.failure}))
            response = page.goto(URL, wait_until="domcontentloaded", timeout=60000)
            if response and response.status >= 400:
                raise PendingIntegration("待集成：正式试炼URL尚不可用，HTTP " + str(response.status))
            page.wait_for_function("window.__FOREST?.snapshot().ready", timeout=60000)
            page.evaluate("document.fonts.ready")

            def snap():
                return page.evaluate("__FOREST.snapshot()")

            def tap(selector):
                rect = page.locator(selector).bounding_box()
                assert rect, "Missing native tap target: " + selector
                x, y = rect["x"] + rect["width"] / 2, rect["y"] + rect["height"] / 2
                page.touchscreen.tap(x, y)
                report["nativeTaps"].append({"selector": selector, "x": x, "y": y})

            if ENTER_SELECTOR:
                tap(ENTER_SELECTOR)
                page.wait_for_function("window.__FOREST?.snapshot().mode==='guardian-trial'", timeout=10000)
                report["officialEntry"] = {"method": "Native touchscreen tap on supported trial entry", "selector": ENTER_SELECTOR}
            else:
                report["officialEntry"] = {"method": "Direct normal navigation to the supported public trial URL; no console constructor or scene edits"}
            page.wait_for_timeout(80)
            initial = snap()
            initial_boss = require_trial(initial)
            require_hero(initial)
            if not isinstance(initial.get("guardian"), dict):
                raise PendingIntegration("待集成：snapshot.guardian 渲染诊断尚未接入，不能核对实际charge绘制。")
            assert initial["DPR"] == 2
            report.update({"version": initial["version"], "mode": initial["mode"], "trialConfig": initial["trialConfig"]})
            page.screenshot(path=str(OUT / "official-trial-dpr2.png"))
            page.evaluate(SAMPLER)

            # A native touch on the centre begins/ends a neutral gesture. Then
            # trusted pointer fallback drag exercises actual game movement.
            pad = page.locator("#joystick").bounding_box()
            assert pad
            jx, jy = pad["x"] + pad["width"] / 2, pad["y"] + pad["height"] / 2
            page.touchscreen.tap(jx, jy)
            report["nativeTaps"].append({"selector": "#joystick", "kind": "neutral-native-touch", "x": jx, "y": jy})
            assert not snap()["joystick"]["active"]
            before = snap()
            page.mouse.move(jx, jy)
            page.mouse.down()
            # Away from the real boss, using the actual viewport projection.
            p, e = before["player"], require_trial(before)
            dx, dy = p["x"] - e["x"], p["y"] - e["y"]
            length = math.hypot(dx, dy) or 1
            page.mouse.move(jx + dx / length * 34, jy + dy / length * 34)
            page.wait_for_timeout(250)
            moved = snap()
            page.mouse.up()
            page.wait_for_timeout(80)
            stopped = snap()
            page.wait_for_timeout(120)
            held = snap()
            distance = math.hypot(moved["player"]["x"] - before["player"]["x"], moved["player"]["y"] - before["player"]["y"])
            assert distance > 5, "Trusted pointer joystick input did not move the actual player"
            assert not held["joystick"]["active"]
            assert math.hypot(held["player"]["x"] - stopped["player"]["x"], held["player"]["y"] - stopped["player"]["y"]) < .2
            report["pointerDrags"].append({"backend": moved["joystick"].get("backend"), "distanceWorldPx": distance, "beforeXY": [before["player"]["x"], before["player"]["y"]], "afterXY": [moved["player"]["x"], moved["player"]["y"]], "stoppedWithoutDrift": True})
            report["tests"].append({"name": "official_trial_native_neutral_touch_and_trusted_pointer_move_stop", "passed": True, "fingerDragClaimed": False})

            # Maintain real distance until the boss actually chooses charge.
            # Only trusted pointer input is used; no boss phase is selected.
            for _ in range(180):
                if page.evaluate("!!window.__GUARDIAN_WK.charge"):
                    break
                state = snap()
                e = require_trial(state)
                if state["phase"] != "play":
                    raise AssertionError("Trial ended before charge compatibility capture")
                p = state["player"]
                dx, dy = p["x"] - e["x"], p["y"] - e["y"]
                if math.hypot(dx, dy) < 240:
                    pad = page.locator("#joystick").bounding_box()
                    jx, jy = pad["x"] + pad["width"] / 2, pad["y"] + pad["height"] / 2
                    n = math.hypot(dx, dy) or 1
                    page.mouse.move(jx, jy)
                    page.mouse.down()
                    page.mouse.move(jx + dx / n * 34, jy + dy / n * 34)
                    page.wait_for_timeout(60)
                    page.mouse.up()
                else:
                    page.wait_for_timeout(60)
            charge = page.evaluate("window.__GUARDIAN_WK.charge")
            if charge is None:
                raise PendingIntegration("未观察到正式boss的真实capsule预警及匹配renderer诊断；未注入boss模式补图。")
            png = charge.pop("canvasPNG")
            (OUT / "actual-charge-warning-canvas.png").write_bytes(base64.b64decode(png.split(",", 1)[1]))
            warning, drawn = charge["warning"], charge["drawn"]
            geometry_keys = ["shape", "enemyId", "attackSerial", "attackKind", "startX", "startY", "endX", "endY", "r"]
            if not all(key in warning and key in drawn for key in geometry_keys):
                raise PendingIntegration("待集成：实际charge effect/renderer缺少锁线起终点或r；没有套用猜测几何。")
            assert all(warning[key] == drawn[key] for key in geometry_keys), {"warning": warning, "drawn": drawn}
            pose = charge["snapshot"]["guardian"].get("lastPose")
            captured_boss = require_trial(charge["snapshot"])
            assert pose and pose["enemyId"] == captured_boss["id"]
            assert pose["footX"] == captured_boss["x"] and pose["footY"] == captured_boss["y"]
            report["tests"].append({"name": "actual_capsule_warning_matches_readonly_render_geometry", "passed": True, "capture": "actual-charge-warning-canvas.png", "charge": charge, "comparedActualFields": geometry_keys, "pixelCollisionBoundaryClaimed": False})

            tap("#pause")
            page.wait_for_function("__FOREST.snapshot().paused")
            page.wait_for_timeout(70)
            frozen = snap()
            page.wait_for_timeout(240)
            still = snap()
            assert mechanics(frozen) == mechanics(still)
            page.screenshot(path=str(OUT / "native-trial-pause.png"))
            tap("#resume")
            page.wait_for_function("t=>__FOREST.snapshot().time>t", arg=frozen["time"])
            report["tests"].append({"name": "native_pause_freezes_real_boss_and_warning_then_resumes", "passed": True, "frozenTime": frozen["time"], "frozenBossMode": require_trial(frozen)["mode"], "frozenWarnings": [item for item in frozen["effects"] if item["type"] in ("guardian-warning", "warning")]})

            def restart():
                if not snap()["paused"]:
                    tap("#pause")
                page.wait_for_function("__FOREST.snapshot().paused")
                tap(RESTART_SELECTOR)
                page.wait_for_function("()=>{const s=__FOREST.snapshot();return s.ready&&!s.paused&&s.mode==='guardian-trial'&&s.player.attackId===0}", timeout=5000)
                page.wait_for_timeout(60)
                z = snap()
                b = require_trial(z)
                assert b["hp"] == b["maxHp"] == initial_boss["maxHp"]
                assert z["player"]["hp"] == z["player"]["maxHp"]
                assert z["player"]["attackT"] < 0
                assert z["trialConfig"] == initial["trialConfig"]
                return z

            fresh = restart()
            report["tests"].append({"name": "native_restart_preserves_official_trial_and_resets_health", "passed": True, "snapshot": fresh})
            layouts = []
            for width, height in [(390, 844), (844, 390), (568, 320)]:
                page.set_viewport_size({"width": width, "height": height})
                restart()
                page.wait_for_function("__FOREST.snapshot().player.pulseCooldown<=0", polling="raf", timeout=12000)
                tap("#pulse")
                page.wait_for_function("()=>{const s=__FOREST.snapshot();return s.vfx?.atlasReady&&s.effects.some(e=>e.type==='pulse')&&s.vfx.draws.pulse>0}", polling="raf", timeout=5000)
                state = snap()
                foot = page.evaluate("()=>{const s=__FOREST.snapshot();return __FOREST.project(s.player.x,s.player.y)}")
                body = body_bounds(state, metadata, foot)
                hero = require_hero(state)
                assert hero["footX"] == state["player"]["x"] and hero["footY"] == state["player"]["y"]
                boxes = {selector: page.locator(selector).bounding_box() for selector in ["#notice", "#boss", "#objective"]}
                collision = {selector: overlaps(box, body) for selector, box in boxes.items()}
                assert not any(collision.values()), {"viewport": [width, height], "overlaps": collision, "boxes": boxes, "body": body}
                assert state["viewport"] == [width, height] and state["DPR"] == 2
                layouts.append({"viewport": [width, height], "DPR": 2, "heroAlphaBounds": body, "projectedFoot": foot, "boxes": boxes, "overlapsHero": collision, "mode": state["mode"], "sourcePaths": state["vfx"].get("sourcePaths")})
                page.screenshot(path=str(OUT / f"layout-{width}x{height}.png"))
            report["tests"].append({"name": "trial_labels_and_pulse_clear_in_portrait_and_two_landscapes", "passed": True, "layouts": layouts})

            if not BASELINE_MANIFEST.is_file():
                raise PendingIntegration("待固定基准：找不到F2.5 runtime manifest，未冒称pulse素材SHA已保留。")
            baseline = json.loads(BASELINE_MANIFEST.read_text())
            expected = {item["path"]: item["SHA256"] for item in baseline["runtimeFiles"]}
            end = snap()
            paths = end["vfx"].get("sourcePaths", {})
            assert end["vfx"].get("atlasReady") and paths
            matches = []
            for actual_url in paths.values():
                row = next((item for item in loaded if item["url"] == actual_url and item.get("SHA256") and 200 <= item["status"] < 300), None)
                assert row, "No actual loaded response SHA for " + actual_url
                assert row["file"] in expected and row["SHA256"] == expected[row["file"]]
                matches.append(row)
            report["tests"].append({"name": "approved_pulse_actual_network_assets_match_pinned_F25", "passed": True, "baselineManifest": str(BASELINE_MANIFEST), "actualResponses": matches})
            report["end"] = end
            report["frames"] = page.evaluate("window.__GUARDIAN_WK.rows")
            page.evaluate("window.__GUARDIAN_WK.running=false")
            assert not report["errors"] and not report["failedRequests"]
            report.update({"status": "passed", "passed": True})
            exit_code = 0
        finally:
            if context:
                context.close()
            if browser:
                browser.close()
except PendingIntegration as error:
    report.update({"status": "pending-integration", "passed": False, "reason": str(error)})
    exit_code = 2
except Exception as error:
    report.update({"status": "failed", "passed": False, "error": str(error), "traceback": traceback.format_exc()})

report["loadedRuntimeSources"] = loaded
report["networkEvidencePolicy"] = "Hash actual loaded response bodies, including new guardian resources; do not pin cache queries or resource count. Pulse hashes are compared with the fixed published baseline."
(OUT / "test.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
print(json.dumps({"status": report.get("status"), "passed": report.get("passed"), "tests": [{"name": item["name"], "passed": item["passed"]} for item in report["tests"]], "errors": report["errors"], "failedRequests": report["failedRequests"], "reason": report.get("reason"), "error": report.get("error"), "output": str(OUT / "test.json")}, ensure_ascii=False))
sys.exit(exit_code)

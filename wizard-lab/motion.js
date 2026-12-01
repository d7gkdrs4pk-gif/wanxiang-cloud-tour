// W.0.1 — authored, real-time joint animation for the odd wizard.
// The caller owns model.position/rotation/scale. No root motion is hidden here.
import * as THREE from '../fengming-v2-scene-a/vendor/three/three.module.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : 0));
const smooth = v => { const x = clamp(v); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a + (b - a) * k;
const fract = v => v - Math.floor(v);
const xyz = v => [v.x, v.y, v.z];
const NAMES = ['hips', 'spine', 'chest', 'head', 'hatTip', 'scarf',
  'upperArm_L', 'upperArm_R', 'foreArm_L', 'foreArm_R', 'hand_L', 'hand_R',
  'thigh_L', 'thigh_R', 'shin_L', 'shin_R', 'foot_L', 'foot_R'];
const CAST_DURATION = .84, RELEASE_AT = .31, RECOVER_AT = .43;
const STANCE = .58, STRIDE = .58;

function findNode(model, name) {
  return model.getObjectByName(name) || model.getObjectByName(name.replaceAll('_', '.'));
}

/**
 * model is the loaded GLTF.scene. Joints use global-aligned local axes in rest,
 * exported Y-up/+Z forward. wizardRoot's authored .93 scale must be preserved.
 * speed is normalized 0..1; actual caller-owned root displacement determines
 * planted-foot timing whenever the actor is translating.
 */
export function createWizardAnimator(model, { reducedMotion = false, maxGroundSpeed = 1.3 } = {}) {
  if (!model?.isObject3D) throw Error('小法师动作需要已加载的3D模型');
  const joints = {}, rest = {}, deltas = {}, missingNodes = [];
  for (const name of NAMES) {
    const n = findNode(model, name);
    if (!n) { missingNodes.push(name); continue; }
    joints[name] = n;
    rest[name] = { position: n.position.clone(), quaternion: n.quaternion.clone(), scale: n.scale.clone() };
    deltas[name] = [0, 0, 0];
  }
  if (missingNodes.length) throw Error('小法师动作关节缺失：' + missingNodes.join(', '));
  model.updateMatrixWorld(true);
  const bindRootQ = model.getWorldQuaternion(new THREE.Quaternion());
  const inverseBindRootQ = bindRootQ.clone().invert();
  const rootP = model.getWorldPosition(new THREE.Vector3());
  let previousRoot = rootP.clone();
  const legs = {};
  for (const side of ['L', 'R']) {
    const upper = joints['thigh_' + side], lower = joints['shin_' + side], foot = joints['foot_' + side];
    const wp = foot.getWorldPosition(new THREE.Vector3());
    legs[side] = {
      upper, lower, foot,
      axis1: lower.position.clone().normalize(), axis2: foot.position.clone().normalize(),
      localRestFoot: model.worldToLocal(wp.clone()),
      relativeFootQ: inverseBindRootQ.clone().multiply(foot.getWorldQuaternion(new THREE.Quaternion())),
      anchor: wp.clone(), from: wp.clone(), to: wp.clone(), target: wp.clone(), actual: wp.clone(),
      stance: true, wasStance: true, swing: 0, error: 0, settleFrom: wp.clone(),
      sole: wp.clone(), localActual: model.worldToLocal(wp.clone()), phaseOffset: 0,
      correcting: false, correctionT: 0, correctionFrom: wp.clone(), clipRecorded: false, requestedDistance: 0
    };
  }
  let time = 0, gaitPhase = 0, walkWeight = 0, movingBefore = false, settleT = 1;
  let mode = 'auto', castActive = false, castT = 0, castSerial = 0, releaseSerial = 0;
  let heading = 0, effectiveSpeed = 0, inPlace = false, teleportResets = 0;
  let lastUpdateDt = 0, walking = false, correctiveSteps = 0, swingReachClips = 0, maxSwingReachClip = 0;
  let previousFacing = 0, turnRate = 0;
  const pose = {};
  const scratchEuler = new THREE.Euler();
  const dq = new THREE.Quaternion(), q = new THREE.Quaternion(), parentQ = new THREE.Quaternion();
  const upperQ = new THREE.Quaternion(), lowerQ = new THREE.Quaternion();
  const h = new THREE.Vector3(), k = new THREE.Vector3(), a = new THREE.Vector3();
  const u = new THREE.Vector3(), bend = new THREE.Vector3(), axis = new THREE.Vector3();
  const restK = new THREE.Vector3(), restA = new THREE.Vector3();
  const forward = new THREE.Vector3(), right = new THREE.Vector3(), rootQ = new THREE.Quaternion();

  function baseFootWorld(leg) { return model.localToWorld(leg.localRestFoot.clone()); }
  function rotate(name, x = 0, y = 0, z = 0) {
    const n = joints[name]; if (!n) return;
    scratchEuler.set(x, y, z, 'XYZ'); dq.setFromEuler(scratchEuler);
    n.quaternion.copy(rest[name].quaternion).multiply(dq);
    deltas[name][0] = x; deltas[name][1] = y; deltas[name][2] = z;
  }
  function restoreJoints() {
    for (const name of NAMES) {
      const n = joints[name], r = rest[name];
      n.position.copy(r.position); n.quaternion.copy(r.quaternion); n.scale.copy(r.scale);
      deltas[name][0] = deltas[name][1] = deltas[name][2] = 0;
    }
  }
  function setWorldQuaternion(n, worldQ) {
    n.parent.getWorldQuaternion(parentQ).invert(); n.quaternion.copy(parentQ).multiply(worldQ);
    n.updateWorldMatrix(false, true);
  }
  function solveLeg(leg) {
    // Two-bone IK keeps the shoe's sole planted while the pelvis wriggles.
    // Use present scaled lengths rather than resetting the authored model scale.
    leg.upper.getWorldPosition(h); leg.lower.getWorldPosition(restK); leg.foot.getWorldPosition(restA);
    const l1 = Math.max(.001, h.distanceTo(restK)), l2 = Math.max(.001, restK.distanceTo(restA));
    a.copy(leg.target); u.copy(a).sub(h); const requestedD = u.length();
    if (requestedD < 1e-7) u.set(0, -1, 0); else u.divideScalar(requestedD);
    const d = clamp(requestedD, Math.abs(l1 - l2) + 1e-5, l1 + l2 - 1e-5);
    // Reach clipping only protects extraordinary external teleports; normal
    // authored strides are shorter than the leg's available bent-knee reach.
    a.copy(h).addScaledVector(u, d);
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const height = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    bend.copy(forward).addScaledVector(right, .03).addScaledVector(u, -forward.dot(u));
    // Remove the right-vector component along the leg as well.
    bend.addScaledVector(u, -bend.dot(u));
    if (bend.lengthSq() < 1e-7) bend.copy(right).addScaledVector(u, -right.dot(u));
    bend.normalize(); k.copy(h).addScaledVector(u, along).addScaledVector(bend, height);
    leg.upper.getWorldQuaternion(upperQ);
    axis.copy(leg.axis1).applyQuaternion(upperQ).normalize();
    q.setFromUnitVectors(axis, u.copy(k).sub(h).normalize()).multiply(upperQ);
    setWorldQuaternion(leg.upper, q);
    leg.lower.getWorldPosition(k); leg.lower.getWorldQuaternion(lowerQ);
    axis.copy(leg.axis2).applyQuaternion(lowerQ).normalize();
    q.setFromUnitVectors(axis, u.copy(a).sub(k).normalize()).multiply(lowerQ);
    setWorldQuaternion(leg.lower, q);
    // Keep the full shoe orientation level; the ankle solves independently.
    q.copy(rootQ).multiply(leg.relativeFootQ); setWorldQuaternion(leg.foot, q);
    leg.foot.getWorldPosition(leg.actual); leg.error = leg.actual.distanceTo(leg.target);
    leg.localActual.copy(model.worldToLocal(leg.actual.clone()));
    // Sole height is the rest ankle-to-root-ground distance under the present
    // uniform root scale. No visual root bob is written to model.position.
    const localGround = leg.localRestFoot.clone(); localGround.y = 0;
    const ground = model.localToWorld(localGround);
    const restAnkle = baseFootWorld(leg);
    leg.sole.copy(leg.actual); leg.sole.y -= restAnkle.y - ground.y;
  }
  function captureLegAngles() {
    for (const side of ['L', 'R']) for (const part of ['thigh_', 'shin_', 'foot_']) {
      const name = part + side, n = joints[name];
      dq.copy(rest[name].quaternion).invert().multiply(n.quaternion);
      scratchEuler.setFromQuaternion(dq, 'XYZ');
      deltas[name][0] = scratchEuler.x; deltas[name][1] = scratchEuler.y; deltas[name][2] = scratchEuler.z;
    }
  }
  function updateFeet(dt, rootDistance, actualSpeed) {
    const translational = rootDistance > 1e-5;
    inPlace = walking && !translational;
    const speed = translational ? actualSpeed : clamp(effectiveSpeed / maxGroundSpeed) * maxGroundSpeed;
    const frequency = clamp(speed / STRIDE, 1.15, 2.6);
    if (walking && !movingBefore) gaitPhase = .14;
    if (walking) gaitPhase += dt * frequency;
    if (movingBefore && !walking) {
      settleT = 0;
      for (const leg of Object.values(legs)) leg.settleFrom.copy(leg.actual);
    }
    if (walking && !movingBefore) {
      for (const leg of Object.values(legs)) {
        leg.anchor.copy(leg.actual); leg.from.copy(leg.actual); leg.to.copy(leg.actual);
        leg.wasStance = true; leg.phaseOffset = 0; leg.correcting = false;
      }
    }
    if (!walking) {
      settleT = Math.min(1, settleT + dt / .23);
      for (const leg of Object.values(legs)) {
        const home = baseFootWorld(leg);
        if (settleT < 1) {
          leg.target.copy(leg.settleFrom).lerp(home, smooth(settleT));
          leg.target.y += Math.sin(settleT * Math.PI) * .045;
          leg.stance = false;
        } else {
          // Idle anchors only change for explicit caller-owned model movement
          // (e.g. a view preset relocation), never for internal pelvis sway.
          if (rootDistance > .001 || !movingBefore && leg.anchor.distanceTo(home) > .08) leg.anchor.copy(home);
          if (movingBefore || leg.anchor.distanceTo(home) < .08 && settleT === 1) leg.anchor.copy(home);
          leg.target.copy(leg.anchor); leg.stance = true;
        }
        leg.wasStance = leg.stance; leg.swing = 0; leg.correcting = false;
      }
    } else {
      for (const side of ['L', 'R']) {
        const leg = legs[side], phase = fract(gaitPhase + (side === 'R' ? .5 : 0) + leg.phaseOffset);
        const stance = phase < STANCE;
        if (!stance && leg.wasStance) {
          leg.from.copy(leg.anchor);
          leg.to.copy(baseFootWorld(leg));
          if (translational) {
            const swingDuration = (1 - STANCE) / frequency, angle = turnRate * swingDuration;
            // Anticipate the caller's observed curved path; a straight-ahead
            // landing prediction overreaches the outside leg on tight turns.
            const advance = Math.abs(turnRate) > .001 ? speed * Math.sin(angle) / turnRate : speed * swingDuration;
            const lateral = Math.abs(turnRate) > .001 ? speed * (1 - Math.cos(angle)) / turnRate : 0;
            const offset = leg.to.clone().sub(rootP).applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
            leg.to.copy(rootP).add(offset).addScaledVector(forward, advance).addScaledVector(right, lateral);
            leg.to.addScaledVector(forward, Math.cos(angle) * STRIDE * .20).addScaledVector(right, Math.sin(angle) * STRIDE * .20);
          }
        }
        if (stance && !leg.wasStance) leg.anchor.copy(leg.to);
        leg.stance = stance;
        if (stance) { leg.target.copy(leg.anchor); leg.swing = 0; }
        else {
          const t = (phase - STANCE) / (1 - STANCE); leg.swing = t;
          leg.target.copy(leg.from).lerp(leg.to, smooth(t));
          leg.target.y += Math.sin(t * Math.PI) * (reducedMotion ? .085 : .13) * Math.min(1, walkWeight * 1.4);
          // A little inward crossing gives the gait its odd, springy character.
          leg.target.addScaledVector(right, (side === 'L' ? 1 : -1) * .025 * Math.sin(t * Math.PI));
        }
        leg.wasStance = stance;
      }
    }
    for (const [side, leg] of Object.entries(legs)) {
      if (walking) {
        const hip = leg.upper.getWorldPosition(new THREE.Vector3());
        const knee = leg.lower.getWorldPosition(new THREE.Vector3());
        const ankle = leg.foot.getWorldPosition(new THREE.Vector3());
        const reach = hip.distanceTo(knee) + knee.distanceTo(ankle) - .012;
        leg.requestedDistance = hip.distanceTo(leg.target);
        // Abrupt user turns need a real corrective step, rather than dragging
        // a planted shoe when the old world-space plant has become unreachable.
        if (!leg.correcting && leg.stance && leg.requestedDistance > reach) {
          leg.correcting = true; leg.correctionT = 0; leg.correctionFrom.copy(leg.actual);
          correctiveSteps++;
        }
        if (leg.correcting) {
          leg.correctionT = Math.min(1, leg.correctionT + dt / .20);
          const home = baseFootWorld(leg).addScaledVector(forward, Math.min(.11, speed * .08));
          leg.target.copy(leg.correctionFrom).lerp(home, smooth(leg.correctionT));
          leg.target.y += Math.sin(leg.correctionT * Math.PI) * .09;
          leg.stance = false; leg.swing = leg.correctionT;
          if (leg.correctionT >= 1) {
            leg.anchor.copy(home); leg.target.copy(home); leg.correcting = false;
            leg.stance = leg.wasStance = true; leg.swing = 0;
            leg.phaseOffset = .05 - fract(gaitPhase + (side === 'R' ? .5 : 0));
          }
        }
        const distance = hip.distanceTo(leg.target);
        if (!leg.stance && distance > reach) {
          // Swing feet are unconstrained by ground contact. Clip an exceptional
          // changing-direction air target into reachable space, never an idle
          // or stance anchor. This is reported, not hidden as planted contact.
          const clip = distance - reach; maxSwingReachClip = Math.max(maxSwingReachClip, clip);
          if (!leg.clipRecorded) { swingReachClips++; leg.clipRecorded = true; }
          leg.target.sub(hip).multiplyScalar(reach / distance).add(hip);
        }
        if (leg.stance) leg.clipRecorded = false;
      }
      solveLeg(leg);
    }
    captureLegAngles(); movingBefore = walking;
  }
  function castPose(t) {
    const wind = { hy: .24, cy: -.66, hz: -.065, cz: .11, hx: .035, cx: -.08,
      rx: .14, rz: -.10, fx: -.62, wx: .68, lx: -.12, lz: .18 };
    const release = { hy: -.16, cy: .58, hz: .055, cz: -.10, hx: -.02, cx: .12,
      rx: -1.02, rz: -.16, fx: -.18, wx: 1.72, lx: .26, lz: .30 };
    const result = {};
    if (t < RELEASE_AT) {
      const k = smooth(t / RELEASE_AT); for (const key in wind) result[key] = wind[key] * k;
    } else if (t < RECOVER_AT) {
      const k = smooth((t - RELEASE_AT) / .075); for (const key in wind) result[key] = mix(wind[key], release[key], k);
    } else {
      const k = clamp((t - RECOVER_AT) / (CAST_DURATION - RECOVER_AT));
      const gain = 1 - smooth(k), bounce = Math.sin(k * TAU) * Math.exp(-k * 5);
      for (const key in wind) result[key] = release[key] * gain;
      result.cy += bounce * .13; result.cz -= bounce * .04;
    }
    return result;
  }
  function getCastState() {
    const phase = !castActive ? 'none' : castT < RELEASE_AT ? 'anticipation' : castT < RECOVER_AT ? 'release' : 'recover';
    const phaseStart = phase === 'release' ? RELEASE_AT : phase === 'recover' ? RECOVER_AT : 0;
    return { active: castActive, time: castT, duration: CAST_DURATION, progress: clamp(castT / CAST_DURATION),
      phase, phaseTime: castActive ? castT - phaseStart : 0, serial: castSerial, releaseSerial };
  }
  function snapshot() {
    return { version: 'W.0.1', mode, time, walking, walkingInPlace: inPlace, effectiveSpeed,
      locomotionPhase: fract(gaitPhase), walkWeight, heading, reducedMotion, dt: lastUpdateDt,
      cast: getCastState(), joints: Object.fromEntries(Object.entries(deltas).map(([k, v]) => [k, [...v]])),
      feet: Object.fromEntries(Object.entries(legs).map(([k, l]) => [k, { stance: l.stance, swing: l.swing,
        target: xyz(l.target), actual: xyz(l.actual), sole: xyz(l.sole), local: xyz(l.localActual), error: l.error,
        correctiveStep: l.correcting, requestedDistance: l.requestedDistance }])),
      rootWorld: xyz(model.getWorldPosition(new THREE.Vector3())), rootLocal: xyz(model.position),
      missingNodes: [...missingNodes], teleportResets, correctiveSteps, swingReachClips, maxSwingReachClip,
      soleDefinition: 'nominal foot-ground control projected from ankle to authored root plane; actual shoe mesh has constant +0.01116m sole offset' };
  }
  function update(dt, input = {}) {
    dt = clamp(dt, 0, .10); lastUpdateDt = dt; time += dt;
    heading = Number.isFinite(input.heading) ? input.heading : heading;
    if (input.mode && input.mode !== mode) setMode(input.mode);
    model.updateMatrixWorld(true); model.getWorldPosition(rootP); model.getWorldQuaternion(rootQ);
    forward.set(0, 0, 1).applyQuaternion(rootQ); forward.y = 0; forward.normalize();
    right.set(1, 0, 0).applyQuaternion(rootQ); right.y = 0; right.normalize();
    const facing = Math.atan2(forward.x, forward.z);
    const facingDelta = Math.atan2(Math.sin(facing - previousFacing), Math.cos(facing - previousFacing));
    turnRate = dt > 0 ? clamp(facingDelta / dt, -5, 5) : 0; previousFacing = facing;
    const rootDistance = rootP.distanceTo(previousRoot), actualSpeed = dt > 0 ? rootDistance / dt : 0;
    const inputSpeed = clamp(input.speed == null ? input.moving ? 1 : 0 : input.speed);
    walking = mode === 'walk' || (mode !== 'idle' && mode !== 'cast' && input.moving === true && inputSpeed > .001);
    effectiveSpeed = walking ? rootDistance > 1e-5 ? actualSpeed : inputSpeed * maxGroundSpeed : 0;
    if (mode === 'walk' && effectiveSpeed < .01) effectiveSpeed = maxGroundSpeed * .72;
    if (rootDistance > .65) {
      teleportResets++; settleT = 1;
      for (const leg of Object.values(legs)) { leg.anchor.copy(baseFootWorld(leg)); leg.actual.copy(leg.anchor); leg.wasStance = true; }
    }
    walkWeight += ((walking ? 1 : 0) - walkWeight) * (1 - Math.exp(-dt * 12));
    if (castActive) {
      const old = castT; castT = Math.min(CAST_DURATION, castT + dt);
      if (old < RELEASE_AT && castT >= RELEASE_AT) releaseSerial++;
      if (castT >= CAST_DURATION) castActive = false;
    }
    restoreJoints();
    const am = reducedMotion ? .30 : 1, w = walkWeight, g = gaitPhase * TAU, wiggle = time * 2.5;
    const s = Math.sin(wiggle), step = Math.sin(g), sway = Math.sin(g * 2);
    pose.hy = am * (.14 * s * (1 - .40 * w) + .055 * step * w);
    pose.cy = am * (-.34 * s * (1 - .42 * w) - .115 * step * w);
    pose.hz = am * (.035 * s + .025 * step * w);
    pose.cz = am * (.055 * Math.sin(wiggle + .45) + .045 * step * w);
    pose.hx = 0; pose.cx = -.012 * w;
    pose.rx = am * (.045 * Math.sin(wiggle + .2) + .19 * step * w);
    pose.rz = am * (-.025 - .035 * Math.sin(wiggle + .4));
    pose.fx = am * (-.09 + .045 * Math.sin(wiggle - .3)); pose.wx = 0;
    pose.lx = am * (-.045 * Math.sin(wiggle + .65) - .23 * step * w);
    pose.lz = am * (.06 + .055 * Math.sin(wiggle - .15));
    if (castActive || castT === CAST_DURATION) {
      const c = castPose(castT), ca = reducedMotion ? .64 : 1;
      for (const key in c) pose[key] += c[key] * ca;
    }
    joints.hips.position.x += am * (.018 * s * (1 - .4 * w) + .012 * step * w);
    joints.hips.position.y += mix(-.018, -.075 + .008 * sway, w);
    joints.spine.position.x += am * .012 * Math.sin(wiggle + .45);
    rotate('hips', pose.hx, pose.hy, pose.hz);
    rotate('spine', -.012 * am * s, .09 * am * s, -.075 * am * Math.sin(wiggle + .22));
    rotate('chest', pose.cx, pose.cy, pose.cz);
    rotate('head', .035 * am * Math.sin(wiggle * .5), .12 * am * Math.sin(wiggle + .3), .045 * am * Math.sin(wiggle - .45));
    rotate('hatTip', .07 * am * Math.sin(wiggle - .7) + .045 * w * step,
      .035 * am * Math.sin(wiggle - 1), .14 * am * Math.sin(wiggle - .85) + .045 * w * Math.sin(g - .8));
    rotate('scarf', .045 * am * Math.sin(wiggle - 1.1), .05 * am * Math.sin(wiggle - .9), .12 * am * Math.sin(wiggle - 1.2) + .075 * am * w * Math.sin(g - .65));
    rotate('upperArm_R', pose.rx, .03 * am * Math.sin(wiggle - .4), pose.rz);
    rotate('foreArm_R', pose.fx, 0, .025 * am * Math.sin(wiggle - .8));
    rotate('hand_R', pose.wx, .025 * am * Math.sin(wiggle - .9), 0);
    rotate('upperArm_L', pose.lx, -.035 * am * Math.sin(wiggle + .25), pose.lz);
    rotate('foreArm_L', -.10 + .055 * am * Math.sin(wiggle - .5), .035 * am * s, .075 * am * Math.sin(wiggle - .9));
    rotate('hand_L', .06 * am * Math.sin(wiggle - .7), -.055 * am * Math.sin(wiggle - .85), .07 * am * Math.sin(wiggle - 1.15));
    model.updateMatrixWorld(true);
    updateFeet(dt, rootDistance, actualSpeed); previousRoot.copy(rootP);
    return snapshot();
  }
  function triggerCast() {
    if (castActive) return false;
    castActive = true; castT = 0; castSerial++; return true;
  }
  function setMode(value) {
    if (!['auto', 'idle', 'walk', 'cast'].includes(value)) throw Error('未知动作模式：' + value);
    mode = value; if (mode === 'cast') triggerCast(); return mode;
  }
  function reset() {
    restoreJoints(); time = gaitPhase = walkWeight = castT = castSerial = releaseSerial = 0;
    castActive = movingBefore = walking = inPlace = false; settleT = 1; effectiveSpeed = 0; teleportResets = correctiveSteps = swingReachClips = maxSwingReachClip = 0;
    model.updateMatrixWorld(true); model.getWorldPosition(previousRoot); model.getWorldQuaternion(rootQ);
    forward.set(0, 0, 1).applyQuaternion(rootQ); forward.y = 0; forward.normalize();
    right.set(1, 0, 0).applyQuaternion(rootQ); right.y = 0; right.normalize();
    previousFacing = Math.atan2(forward.x, forward.z); turnRate = 0;
    for (const leg of Object.values(legs)) {
      const home = baseFootWorld(leg); leg.anchor.copy(home); leg.from.copy(home); leg.to.copy(home);
      leg.target.copy(home); leg.actual.copy(home); leg.wasStance = leg.stance = true;
      leg.error = leg.swing = 0; leg.phaseOffset = 0; leg.correcting = false; leg.clipRecorded = false; leg.requestedDistance = 0; leg.sole.copy(home); leg.sole.y = model.localToWorld(new THREE.Vector3()).y;
    }
  }
  reset();
  return { update, triggerCast, setMode, setReducedMotion(value) { reducedMotion = value === true; }, snapshot, reset,
    duration: CAST_DURATION, releaseAt: RELEASE_AT };
}

import assert from 'node:assert/strict';
import { createGuardianRenderer } from '/workspace/wanxiang-cloud-tour/forest-sample/guardian-render.js';
const calls = [];
const handler = { get(target, key) {
  if (key === 'globalAlpha') return target[key] ?? 1;
  if (key === 'createRadialGradient') return () => ({ addColorStop() {} });
  if (!(key in target)) return (...args) => { for (const x of args) if (typeof x === 'number') assert(Number.isFinite(x), key + ' finite'); calls.push([key, ...args]); };
  return target[key];
}, set(target, key, value) { target[key] = value; return true; } };
const ctx = new Proxy({}, handler);
globalThis.document = { createElement(name) { assert.equal(name,'canvas'); return { getContext: () => ctx }; } };
const a = createGuardianRenderer(); a.prepare(); a.prepare();
const guardian = { id:13, hp:130, type:'stag', x:500,y:700,dirX:1,dirY:0,spawnT:0,animT:1,
  startX:400,startY:700,endX:640,endY:700,attackSerial:4,phaseDuration:.9,attackKind:'charge' };
for(const mode of ['chase','windup','charge','recover']) for(const k of [0,.1,.4,.72,.98]) {
  const e = { ...guardian, mode, attackT: k*(mode==='charge'?.55:.9), phaseDuration:mode==='charge'?.55:.9 };
  const before = structuredClone(e), pose = a.bossPose(e,2);
  assert.equal(pose.mode,mode); for(const k of ['rotate','scaleX','scaleY','offsetY']) assert(Number.isFinite(pose[k]));
  assert(pose.frameKey==='boss-idle'||pose.frameKey==='boss-attack');
  a.drawBossFloor(ctx,e,2); a.drawBossFront(ctx,e,2); assert.deepEqual(e,before,'render must not mutate simulation');
  assert.equal(a.snapshot().lastPose.footX,e.x); assert.equal(a.snapshot().lastPose.footY,e.y);
}
const warning = {id:80,type:'guardian-warning',enemyId:13,attackSerial:4,attackKind:'charge',shape:'capsule',
  x:400,y:700,warnX:400,warnY:700,startX:400,startY:700,endX:640,endY:700,r:34,duration:.9,t:.7};
const circle = { ...warning,id:81,attackSerial:5,attackKind:'stomp',shape:'circle',r:155,endX:400 };
for(const e of [warning,circle]) {
 const before=structuredClone(e); assert(a.drawEffect(ctx,e,{front:false,time:3})); assert(a.drawEffect(ctx,e,{front:true,time:3}));
 assert(a.drawWarningEdge(ctx,e)); assert.deepEqual(e,before); const q=a.snapshot().lastWarning;
 assert.equal(q.shape,e.shape); assert.equal(q.startX,e.startX); assert.equal(q.startY,e.startY); assert.equal(q.endX,e.endX);
 assert.equal(q.endY,e.endY); assert.equal(q.r,e.r); assert.equal(q.effectId,e.id);
}
for(const e of [warning,circle]) {
 const impact={...e,id:e.id+2,type:'guardian-impact',t:.14,x:e.endX,y:e.endY};
 assert(a.drawEffect(ctx,impact,{front:false})); assert(a.drawEffect(ctx,impact,{front:true}));
 const q=a.snapshot().lastImpact; assert.equal(q.impactX,impact.x); assert.equal(q.impactY,impact.y); assert.equal(q.startX,impact.startX);
}
assert(!a.drawEffect(ctx,{type:'pulse'},{front:true})); assert(!a.drawEffect(ctx,{type:'warning',elite:true},{front:false}));
assert(!a.drawWarningEdge(ctx,{type:'warning',elite:true})); assert.equal(a.bossPose({type:'seed'}),null);
const summary=a.snapshot(); assert.deepEqual(summary.warningCounts,{circle:1,capsule:1}); assert.deepEqual(summary.impactCounts,{stomp:1,charge:1});
assert.equal(summary.cachedCanvases,1); a.reset(); assert.equal(a.snapshot().lastWarning,null); assert.equal(a.snapshot().cachedCanvases,1);
console.log(JSON.stringify({passed:9,checks:['finite transforms','simulation not mutated','world foot unchanged','exact warning circle/capsule geometry',
 'charge impact endpoint distinct from warning centre','new event isolation','two original painted poses','single cached dust canvas','reset counters without rebuilding canvas'],
 operations:calls.length,stats:summary},null,2));

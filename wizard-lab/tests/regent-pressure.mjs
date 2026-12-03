import assert from 'node:assert/strict';
import test from 'node:test';
import {createWardPractice} from '../atelier/equipment-runs.js';
import {CorridorBossPractice} from '../atelier/corridor-boss-practice.js';
import {insideCorridorRay} from '../atelier/corridor-optics.js';

const dt=1/60;
function isolatedCourt(chapter) {
  const b=createWardPractice({chapter,obstacles:[]});
  b._spawnClock=b.packClock.nextAt=b._autoCooldown=b.nextRayAt=Infinity;
  b.chimeIndex=2;
  b.enemies=b.enemies.filter(e=>e.wardId);
  return b;
}

function summit(chapter) {
  const b=isolatedCourt(chapter);
  for(const court of b.exploration.seals)for(const g of court.guardians){
    g.wardActive=true;
    b._damageEnemy(g,g.hp,'sword',1,b.player);
  }
  b._checkLevel();
  while(b.phase==='upgrade')b.chooseUpgrade(b.progress.choices[0].id);
  const altar=b.exploration.altar;
  Object.assign(b.player,{x:altar.x,y:altar.y});
  assert.ok(b.summonBoss());
  const boss=b.enemies.find(e=>e.elite);
  b.enemies=[boss];
  return {b,boss};
}

test('garden roots threaten ranged casters, lock the forecast point, and answer with a second marked bloom below half health',()=>{
  for(const reverse of [false,true]){
    const {b,boss}=summit(1);
    Object.assign(boss,{x:-4,y:0,wardReady:b.time,hp:boss.maxHp*.48});
    Object.assign(b.player,{x:0,y:0});
    b.step(dt,{y:1});
    const first=boss.wardTell;
    assert.equal(first.pattern,'root-bloom');
    assert.ok(first.fromY>b.player.y+1.8 && Math.abs(first.fromX)<.01);
    const lock=first.fromY,hp=b.player.hp;
    const move={y:reverse?-1:1};
    for(let n=0;n<100 && first.phase==='warning';n++){
      b.step(dt,move);
      assert.equal(first.fromY,lock);
    }
    assert.equal(first.phase,'strike');
    assert.equal(b.player.hp<hp,!reverse);
    for(let n=0;n<65 && first===boss.wardTell;n++)b.step(dt);
    for(let n=0;n<30 && !boss.wardTell;n++)b.step(dt);
    assert.equal(boss.wardTell.pattern,'root-echo');
    assert.ok(boss.wardTell.duration>=.9);
  }
});

test('the queen’s reflected cut crosses continued orbit and straight escape, stays fixed, then leaves a recovery window',()=>{
  for(const reverse of [false,true]){
    const b=new CorridorBossPractice({obstacles:[]}),q=b.enemies[0];
    Object.assign(q,{x:-3.5,y:0,hp:q.maxHp*.55});
    Object.assign(b.player,{x:0,y:0});
    b._autoCooldown=Infinity;
    b.nextRayAt=b.time;
    b.step(dt,{y:1});
    const [first,second]=b.rays;
    assert.ok(second.duration-first.duration>.8);
    const straight={x:0,y:1.84*b.player.speed,r:b.player.r};
    const turn=1.84*b.player.speed/3.5;
    const arc={x:-3.5+3.5*Math.cos(turn),y:3.5*Math.sin(turn),r:b.player.r};
    assert.ok(insideCorridorRay(straight,second));
    assert.ok(insideCorridorRay(arc,second));
    const lock=[second.fromX,second.fromY,second.toX,second.toY];
    const hp=b.player.hp;
    for(let n=0;n<137;n++)b.step(dt,{y:reverse?-1:1});
    assert.deepEqual([second.fromX,second.fromY,second.toX,second.toY],lock);
    assert.equal(b.player.hp<hp,!reverse);
    assert.equal(b.rays.length,0);
    assert.ok(b.nextRayAt>b.time+1);
  }
});

test('the bell king moves his second eye, damages a stationary caster on his feet and telegraphs a third beat below half health',()=>{
  const {b,boss}=summit(3);
  Object.assign(boss,{x:0,y:0,nextChime:b.time,hp:boss.maxHp*.45});
  Object.assign(b.player,{x:0,y:0});
  b.step(dt);
  const [first,second,third]=b.rings;
  assert.deepEqual(b.rings.map(r=>r.beat),[1,2,3]);
  assert.ok(Math.hypot(first.x-second.x,first.y-second.y)>1.5);
  assert.ok(first.strikeAt<second.strikeAt && second.strikeAt<third.strikeAt);
  const hp=b.player.hp,lock={x:second.x,y:second.y};
  for(let n=0;n<190;n++)b.step(dt);
  assert.deepEqual({x:second.x,y:second.y},lock);
  assert.equal(b.player.hp,hp-second.damage);
  assert.equal(second.hit,true);
  assert.equal(first.hit,false);
  assert.equal(third.hit,false);
});

test('a ward elite answers ranged harass with a locked seed burst, and can no longer be farmed from outside its court after returning',()=>{
  const b=isolatedCourt(1),site=b.exploration.seals[1],g=site.guardians[0];
  Object.assign(b.player,{x:g.x+3.8,y:g.y});
  for(let n=0;n<120 && !g.wardTell;n++)b.step(dt);
  assert.equal(g.wardTell?.pattern,'seed-burst');
  const hp=b.player.hp;
  for(let n=0;n<90;n++)b.step(dt,{y:-1});
  assert.equal(b.player.hp,hp);
  // Lose aggro outside the court. HP is preserved when the player re-engages.
  Object.assign(b.player,{x:site.x+9,y:site.y});
  for(let n=0;n<900 && g.wardMode!=='idle';n++)b.step(dt);
  assert.equal(g.wardActive,false);
  assert.equal(b._damageEnemy(g,6,'sword',1,b.player).damage,0);
  Object.assign(b.player,{x:site.x+2,y:site.y});
  b.step(dt);
  assert.ok(g.wardActive);
  assert.ok(b._damageEnemy(g,6,'sword',1,b.player).damage>0);
});

test('wounded garden guardian answers a close sweep with a new, dodgeable root at the escape',()=>{
  for(const reverse of [false,true]) {
    const {b,boss}=summit(1);
    Object.assign(boss,{x:-1.8,y:0,wardReady:b.time,hp:boss.maxHp*.62});
    Object.assign(b.player,{x:0,y:0});
    const hp=b.player.hp;
    b.step(dt,{x:1});
    assert.ok(Number.isFinite(boss.wardTell.angle));
    for(let i=0;i<115 && boss.wardTell?.pattern!=='root-echo';i++)b.step(dt,{x:1});
    const echo=boss.wardTell;
    assert.equal(echo?.pattern,'root-echo');
    assert.ok(echo.fromX>b.player.x+1.5);
    assert.equal(b.player.hp,hp,'the original sweep was evaded');
    for(let i=0;i<65 && echo.phase==='warning';i++)b.step(dt,{x:reverse?-1:1});
    assert.equal(b.player.hp<hp,!reverse,'react again to the freshly marked root');
  }
});

test('the queen below forty percent acquires her second lane only on the first flash, with a full warning and another dodge',()=>{
  for(const change of ['continue','reverse','cover']) {
    const b=new CorridorBossPractice({obstacles:[]}),q=b.enemies[0];
    Object.assign(q,{x:-3.5,y:0,hp:q.maxHp*.35});
    Object.assign(b.player,{x:0,y:0});
    b._autoCooldown=Infinity;b.nextRayAt=b.time;
    const hp=b.player.hp;
    b.step(dt,{y:1});
    assert.equal(b.rays.length,1);
    const first=b.rays[0];
    for(let i=0;i<90 && first.phase==='warning';i++) {
      if(change==='cover' && first.remaining<dt*1.1) {
        b.obstacles.push({x:(q.x+b.player.x)/2,y:(q.y+b.player.y)/2,r:.65});
      }
      b.step(dt,{y:1});
    }
    assert.equal(first.phase,'flash');assert.equal(b.player.hp,hp);
    const retort=b.rays.find(ray=>ray.relocked);
    if(change==='cover'){assert.equal(retort,undefined);continue;}
    assert.ok(retort && retort.remaining>=1 && retort.phase==='warning');
    assert.ok(b.events.some(e=>e.type==='corridorRayWarn'&&e.relocked&&e.ownerId===q.id));
    const end={x:retort.toX,y:retort.toY};
    for(let i=0;i<75 && retort.phase==='warning';i++)b.step(dt,{y:change==='continue'?1:-1});
    assert.deepEqual({x:retort.toX,y:retort.toY},end);
    assert.equal(retort.phase,'flash');
    assert.equal(b.player.hp<hp,change==='continue');
  }
});

test('clock king reveals his final face on its own beat, placed from current movement, and never moves the painted ring',()=>{
  const landing=[];
  for(const y of [-1,1]) {
    const {b,boss}=summit(3);
    Object.assign(boss,{x:0,y:0,speed:0,hp:boss.maxHp*.52,nextChime:b.time});
    Object.assign(b.player,{x:4.4,y:0});
    b.step(dt);
    const third=b.rings.find(r=>r.beat===3);
    assert.ok(third && third.phase==='queued');
    assert.ok(!b.snapshot().chapterInfo.tower.rings.some(r=>r.beat===3));
    for(let i=0;i<135 && third.phase==='queued';i++)b.step(dt,{y});
    const at={x:third.x,y:third.y};
    assert.ok(third.relocked && third.phase==='warning' && third.strikeAt-b.time>1.07);
    assert.ok(b.events.some(e=>e.type==='bellWarning' && e.beat===3 && e.relocked && e.x===at.x && e.y===at.y));
    for(let i=0;i<70;i++)b.step(dt,{y:-y});
    assert.deepEqual({x:third.x,y:third.y},at);
    assert.equal(third.phase,'expanding');
    landing.push(at);
  }
  assert.ok(Math.abs(landing[1].y-landing[0].y)>4);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {createGrimoireBattle} from '../atelier/grimoire-battle.js';

const position = p => ({x:p.x,y:p.y});
const room = () => createGrimoireBattle({seed:2301,refinedIce:true});

test('the flask showcase places one reachable, expiring pickup without changing the book or creating free charges',()=>{
  const ordinary=room(), practice=room();
  ordinary.enableFlaskFeedback();
  assert.equal(ordinary.flask.drops.length,0);
  practice.enableFlaskFeedback({practice:true});
  practice.enableFlaskFeedback({practice:true});
  assert.equal(practice.flask.drops.length,1);
  const drop=practice.flask.drops[0];
  assert.ok(practice.terrainLegal(drop.x,drop.y));
  assert.equal(drop.x,practice.player.x+1.9);
  assert.equal(drop.y,practice.player.y+.9);
  assert.ok(Math.hypot(drop.x-practice.bookChest.x,drop.y-practice.bookChest.y)>2);
  assert.equal(drop.expires,18);
  assert.equal(practice.releaseFlask(),false);
  assert.equal(practice._id,ordinary._id);
  assert.equal(practice._eventId,ordinary._eventId);
  const start=position(practice.player);
  for(let frame=0;frame<90 && !practice.flask.charged;frame++) {
    const dx=drop.x-practice.player.x,dy=drop.y-practice.player.y,norm=Math.hypot(dx,dy);
    practice.step(1/60,{x:dx/norm,y:dy/norm});
  }
  assert.ok(Math.hypot(practice.player.x-start.x,practice.player.y-start.y)>1);
  assert.equal(practice.flask.picked,1);
  assert.equal(practice.flask.drops.length,0);
  assert.ok(practice.events.some(e=>e.type==='flaskCaught' && e.x===drop.x && e.y===drop.y));
  assert.deepEqual(practice.ownedSpells,ordinary.ownedSpells);
  assert.deepEqual(practice.bookRules,ordinary.bookRules);
  practice.phase='upgrade';
  assert.equal(practice.releaseFlask(),false);
  assert.equal(practice.flask.charged,true);
  practice.phase='play';
  assert.ok(practice.releaseFlask());
  assert.equal(practice.releaseFlask(),false);
  assert.deepEqual(practice.flask.lastBurst.clearedShots,[]);
  assert.deepEqual(practice.flask.lastBurst.repelled,[]);
  assert.equal(practice.events.at(-1).clearedCount,0);
  const next=practice.restart();
  assert.deepEqual(next.flask,ordinary.flask);
});

function crowdBurst(feedback,count=1) {
  const run=room(), p=run.player;
  if(feedback) run.enableFlaskFeedback();
  // This fixture controls positions at button press. The public touch
  // playthrough covers the regular shooter, its projectile and the ground pickup.
  const add=(x,y,properties)=>Object.assign(run._spawnMob({x,y},'sprout'),{spawnT:0},properties);
  const mobs=Array.from({length:count},(_,i)=>add(p.x+.8+.01*i,p.y,{hp:20}));
  const starts=mobs.map(position);
  const guard=add(p.x,p.y+1,{elite:true});
  const distant=add(p.x+4,p.y,{hp:20});
  const deadOnHit=add(p.x,p.y-1,{hp:.1});
  const safe=[guard,distant].map(e=>[e.x,e.y,e.hp]);
  const makeShot=(id,x,phase='flight')=>({id,phase,x,y:p.y,radius:.11,ownerId:guard.id});
  run.rangedShots=Array.from({length:count},(_,i)=>makeShot(i+1,p.x-.8-.01*i));
  const impacts=run.rangedShots.map(position).reverse();
  run.rangedShots.push(makeShot(201,p.x+4),makeShot(202,p.x,'aim'));
  run.flask.charged=true;
  assert.ok(run.releaseFlask());
  assert.deepEqual(run.rangedShots.map(s=>s.id),[201,202]);
  assert.deepEqual([guard,distant].map(e=>[e.x,e.y,e.hp]),safe);
  assert.ok(deadOnHit.dead);
  assert.equal(run.flask.cleared,count);
  assert.equal(run.flask.used,1);
  const snap=run.snapshot();
  if(feedback){
    const burst=snap.flask.lastBurst;
    assert.equal(snap.events.findLast(e=>e.type==='flaskBurst').clearedCount,count);
    assert.deepEqual(burst.clearedShots,impacts.slice(0,8));
    assert.deepEqual(burst.repelled,starts.slice(0,12).map((before,i)=>({
      ...before,toX:mobs[i].x,toY:mobs[i].y
    })));
    assert.ok(burst.repelled.every(r=>r.toX>r.x && Math.abs(r.y-r.toY)<.001));
    assert.throws(()=>burst.repelled.push({}));
    delete burst.repelled;
    delete burst.clearedShots;
    delete snap.events.findLast(e=>e.type==='flaskBurst').clearedCount;
  }
  return snap;
}

test('precise impact positions exclude untouched shots, aims, elites, distant and defeated creatures; gameplay matches the control',()=>{
  assert.deepEqual(crowdBurst(true),crowdBurst(false));
});
test('visual limits cap contact marks only; every in-range bolt and ordinary foe still receives the same result',()=>{
  assert.deepEqual(crowdBurst(true,20),crowdBurst(false,20));
});

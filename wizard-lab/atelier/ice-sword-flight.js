import * as THREE from 'three';

// One dynamic ink-and-enamel mesh for sword heads and the paths they actually flew.
// Sizes below are metres in the orthographic battle camera, independent of DPR.
const capacity = 56; // 48 live shots in combat, plus fading tips from the previous volley.
const history = 18, samplePeriod = 1/60, maxVertices = capacity*(history*12+96);
const upScreen = 12/Math.hypot(12,9.6), groundScreen = 9.6/Math.hypot(12,9.6);
const clamp = (v,lo=0,hi=1) => Math.max(lo,Math.min(hi,v));
const palette = Object.fromEntries(Object.entries({
  ink:'#19475d', steel:'#47889b', sea:'#39b6ce', glass:'#83deec', frost:'#e9ffff',
  white:'#fffced', shade:'#76514c', brass:'#dfac68', gilt:'#ffe5a0', grip:'#325469',
  wake:'#5fcfea', light:'#c2f4ff', shadow:'#297f9f',
}).map(([k,v])=>[k,new THREE.Color(v)]));

function createTrack() {
  return {id:null,cast:null,target:null,points:new Float32Array(history*3),times:new Float64Array(history),
    start:0,count:0,last:0,next:0,x:0,h:0,y:0,head:false,rank:1,focus:false,sign:1};
}

// This is the collision accent height used by the existing combat renderer.
// Both halves of the effect use it even when the target dies in this frame.
export function iceSwordContactHeight(enemy,elite=enemy?.elite) {
  if(elite)return 1.94;
  const scale=enemy?.packMember ? enemy.r/.22 : 1;
  return (enemy?.frozenT>0 ? .99 : .95)*scale;
}

export function createIceSwordFlight({scene,toWorld}) {
  const origin=toWorld(0,0,0), right=toWorld(1,0,0).sub(origin), down=toWorld(0,1,0).sub(origin);
  const geom=new THREE.BufferGeometry(), pos=new Float32Array(maxVertices*3), colour=new Float32Array(maxVertices*4);
  const pa=new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage);
  const ca=new THREE.BufferAttribute(colour,4).setUsage(THREE.DynamicDrawUsage);
  geom.setAttribute('position',pa);geom.setAttribute('color',ca);geom.setDrawRange(0,0);
  const mat=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false});
  const mesh=new THREE.Mesh(geom,mat);mesh.name='霜翎双剑 · 剑脊与回锋';mesh.visible=false;
  mesh.frustumCulled=false;mesh.renderOrder=9;mesh.matrixAutoUpdate=false;
  mesh.matrix.makeBasis(right,new THREE.Vector3(0,1,0),down).setPosition(origin);
  scene.add(mesh);
  const tracks=Array.from({length:capacity},createTrack), byId=new Map();
  const echoTip=new THREE.Vector3();
  let n=0,heads=0,segments=0,peak=0,drops=0,focusPairs=0,maxLateral=0;
  let lastFocus=null,lastTip=null;

  function vertex(x,h,y,c,a) {
    const i=n*3,j=n*4;
    pos[i]=x;pos[i+1]=h;pos[i+2]=y;colour[j]=c.r;colour[j+1]=c.g;colour[j+2]=c.b;colour[j+3]=a;n++;
  }
  function point(l,x,h,y,t) {
    const i=(l.start+l.count)%history;
    if(l.count===history)l.start=(l.start+1)%history;else l.count++;
    l.points[3*i]=x;l.points[3*i+1]=h;l.points[3*i+2]=y;l.times[i]=t;
  }
  function forget(l) {byId.delete(l.id);l.id=null;}

  function launch(p,now,playerTip,enemies,getMirrorStaffTip) {
    const id=p.projectileId??p.id;
    let l=byId.get(id);if(l)return l;
    l=tracks.find(t=>t.id===null);
    if(!l){drops++;return null;}
    const peer=tracks.find(t=>t.id!==null && t.cast===p.castId && t.head);
    const sx=p.fromX??p.x,sy=p.fromY??p.y;
    let dx=p.dirX,dy=p.dirY;
    if(!Number.isFinite(dx)||!Number.isFinite(dy)){dx=(p.targetX??sx+1)-sx;dy=(p.targetY??sy)-sy;}
    const len=Math.hypot(dx,dy)||1;
    const tip=p.mirrorEchoId==null ? playerTip :
      getMirrorStaffTip?.(p.mirrorEchoId,echoTip) ??
      toWorld(p.originX??sx,p.originY??sy,1.08,echoTip);
    const ix=tip?((tip.x-origin.x)*right.x+(tip.z-origin.z)*right.z):sx;
    const iy=tip?((tip.x-origin.x)*down.x+(tip.z-origin.z)*down.z):sy;
    const ih=tip?tip.y-origin.y:1.10;
    Object.assign(l,{id,cast:p.castId,target:p.targetId,rank:p.iceRank,sign:peer?1:-1,focus:false,
      pure:p.chain?.every(spell=>spell==='ice'),start:0,count:0,last:now,next:now+samplePeriod,
      sx,sy,ix,iy,ih,x:ix,h:ih,y:iy,dx:dx/len,dy:dy/len,head:true,seen:true,
      px:sx,py:sy,vx:dx/len,vh:0,vy:dy/len,travel:0,remaining:undefined,targetHeight:undefined});
    if(peer && peer.target===l.target && l.pure && l.rank>=2 &&
       enemies.some(e=>e.id===l.target && (e.elite || e.combatRank==='elite' || e.combatRank==='boss'))){
      l.focus=peer.focus=true;focusPairs++;
      lastFocus={castId:p.castId,targetId:l.target,shotIds:[peer.id,id]};
    }
    point(l,ix,ih,iy,now);byId.set(id,l);return l;
  }

  // Subsample each short piece of the real homing path by simulation time.
  // This also reconstructs a short-lived shot when release and hit share a video frame.
  function sample(l,px,py,travel,remaining,th,time,final=false) {
    const fraction=travel/Math.max(.001,travel+remaining), delta=time-l.last;
    const h=l.ih+(th-l.ih)*fraction;
    const x=px+(l.ix-l.sx)*(1-fraction), y=py+(l.iy-l.sy)*(1-fraction);
    // The two actual colliders can share a centreline. Fan their painted lanes
    // in the camera plane, closing them before the character or impact marker.
    const fl=Math.hypot(l.dx,l.dy*groundScreen)||1;
    const bx=l.dy*groundScreen/fl, by=l.dx/fl;
    const fan=l.focus ? .79 : l.rank>=2 ? .29 : .17;
    const spread=final?0:l.sign*Math.sin(Math.PI*fraction)*fan*Math.min(1,(travel+remaining)/2.4);
    maxLateral=Math.max(maxLateral,Math.abs(spread));
    const ex=x+bx*spread,eh=h+by*upScreen*spread,ey=y-by*groundScreen*spread;
    if(delta>0){
      // Retain the curved fan between known physical samples even on slow frames.
      const prevTravel=l.travel??0,prevRem=l.remaining??travel+remaining;
      const prevX=l.px??l.sx,prevY=l.py??l.sy;
      for(let t=Math.max(l.next,time-(history-1)*samplePeriod);t<=time;t+=samplePeriod){
        const f=clamp((t-l.last)/delta),d=prevTravel+(travel-prevTravel)*f,r=prevRem+(remaining-prevRem)*f;
        const u=d/Math.max(.001,d+r),off=l.sign*Math.sin(Math.PI*u)*fan*Math.min(1,(d+r)/2.4);
        point(l,prevX+(px-prevX)*f+(l.ix-l.sx)*(1-u)+bx*off,
          l.ih+(th-l.ih)*u+by*upScreen*off,
          prevY+(py-prevY)*f+(l.iy-l.sy)*(1-u)-by*groundScreen*off,t);
        l.next=t+samplePeriod;
      }
      l.vx=ex-l.x;l.vh=eh-l.h;l.vy=ey-l.y;
    }
    l.x=ex;l.h=eh;l.y=ey;l.last=time;l.px=px;l.py=py;l.travel=travel;l.remaining=remaining;
    if(final){point(l,ex,eh,ey,time);l.head=false;}
  }
  function finish(event,now,s) {
    const l=byId.get(event.projectileId);if(!l||!l.head)return;
    const x=event.impactX??event.x,y=event.impactY??event.y;
    if(!Number.isFinite(x)||!Number.isFinite(y))return;
    const target=s.enemies.find(e=>e.id===event.enemyId);
    const h=event.type==='spellBlocked' ? l.h : iceSwordContactHeight(target,event.elite);
    sample(l,x,y,Math.hypot(x-l.sx,y-l.sy),0,h,Math.min(now,event.time??now),true);
    lastTip={id:l.id,castId:l.cast,x,y,targetId:event.enemyId??null};
  }
  function drawWake(l,t) {
    const life=l.rank>=2 ? .23 : .145;
    function ageAlpha(stamp){return clamp(1-(t-stamp)/life);}
    // Only one horizon line and one coloured ridge per ribbon. Taper both the
    // width and opacity at its remote end to keep overlapping wakes legible.
    function edge(i,side,ox,oh,oy){
      const k=i*3,a=ageAlpha(l.times[i]),w=(l.rank>=2 ? .091 : .065)*a*a;
      const tint=side===0?palette.light:side<0?palette.shadow:palette.wake;
      vertex(l.points[k]+side*w*ox,l.points[k+1]+side*w*oh,l.points[k+2]+side*w*oy,tint,
        (side===0 ? .92 : side<0 ? .44 : .16)*a);
    }
    for(let j=1;j<l.count;j++){
      const i=(l.start+j-1)%history,k=(i+1)%history;
      if(ageAlpha(l.times[k])<=.01)continue;
      const a=i*3,b=k*3,dx=l.points[b]-l.points[a];
      const dv=(l.points[b+1]-l.points[a+1])*upScreen-(l.points[b+2]-l.points[a+2])*groundScreen;
      const length=Math.hypot(dx,dv);if(length<.001)continue;
      const ox=-dv/length,oh=dx/length*upScreen,oy=-dx/length*groundScreen;
      for(let s=-1;s<=0;s++){
        edge(i,s,ox,oh,oy);edge(k,s,ox,oh,oy);edge(k,s+1,ox,oh,oy);
        edge(i,s,ox,oh,oy);edge(k,s+1,ox,oh,oy);edge(i,s+1,ox,oh,oy);
      }
      segments++;
    }
  }

  function drawHead(l) {
    const vx=l.vx??l.dx,vy=l.vy??l.dy,vh=l.vh??0;
    const sx=vx,sv=vh*upScreen-vy*groundScreen,flat=Math.hypot(sx,sv);
    if(flat<.00001)return;
    const ax=sx/flat,av=sv/flat,bx=-av,bv=ax;
    const length=(l.rank>=2?1.22:.94)*(.66+.34*clamp((l.travel??0)/.68));
    // Facets are painted in the actual projected direction. The sword point
    // remains on its tracked trajectory even when the caster faces the camera.
    function v(d,w,c){
      const back=d*length;
      vertex(l.x-ax*back+bx*w,l.h+(-av*back+bv*w)*upScreen,
        l.y-(-av*back+bv*w)*groundScreen,c,1);
    }
    function tri(a,aw,b,bw,c,cw,color){v(a,aw,color);v(b,bw,color);v(c,cw,color);}
    const w=l.rank>=2 ? .139 : .106;
    tri(0,0,.49,-w,.72,-w*.40,palette.steel);
    tri(0,0,.72,-w*.40,.60,-w*.17,palette.sea);
    tri(0,0,.60,-w*.17,.65,w*.54,palette.frost);
    tri(0,0,.65,w*.54,.45,w*.88,palette.glass);
    tri(.45,w*.88,.65,w*.54,.66,w*.36,palette.sea);
    tri(.60,-w*.17,.72,-w*.4,.71,w*.35,palette.ink);
    // A bent double quillon, lacquered handle, star-cut pommel and one gold binding.
    const guard=w*1.45;
    tri(.71,0,.61,-guard,.75,-guard*.67,palette.brass);
    tri(.71,0,.59,guard,.73,guard*.70,palette.gilt);
    tri(.71,-.044,.71,.046,.92,.036,palette.grip);
    tri(.71,-.044,.92,.036,.92,-.036,palette.grip);
    tri(.82,-.038,.80,.040,.84,.040,palette.gilt);
    tri(.88,0,.94,-w*.40,1.01,0,palette.steel);
    tri(.88,0,1.01,0,.94,w*.40,palette.frost);
    heads++;
  }

  function update(s,events=[],tip=null,getMirrorStaffTip=null) {
    n=heads=segments=0;
    for(const l of byId.values())l.seen=false;
    const now=s.time;
    for(const e of events){
      if(e.type==='spellShot' && e.carrier==='ice' && e.iceRank>0){
        launch(e,e.time??(now-(e.age??0)),tip,s.enemies,getMirrorStaffTip);
      }else if((e.type==='spellHit'||e.type==='spellBlocked') && e.projectileId!=null){
        finish(e,now,s);
      }
    }
    for(const p of s.projectiles){
      if(p.kind!=='sword'||!(p.iceRank>0)||p.dead)continue;
      const l=launch(p,now-p.age,tip,s.enemies,getMirrorStaffTip);if(!l)continue;
      l.head=l.seen=true;
      const target=s.enemies.find(e=>e.id===p.targetId);
      const remaining=target?Math.max(.01,Math.hypot(target.x-p.x,target.y-p.y)-(target.r+p.r)):.5;
      const h=target ? iceSwordContactHeight(target) : l.targetHeight??.95;
      sample(l,p.x,p.y,Math.hypot(p.x-l.sx,p.y-l.sy),remaining,h,now);
      l.targetHeight=h;
    }
    for(const l of byId.values()){
      if(!l.seen)l.head=false;
      if(!l.head && now-l.last>.24){forget(l);continue;}
      drawWake(l,now);if(l.head)drawHead(l);
    }
    mesh.visible=n>0;geom.setDrawRange(0,n);peak=Math.max(peak,n);
    if(n){
      pa.clearUpdateRanges();pa.addUpdateRange(0,n*3);pa.needsUpdate=true;
      ca.clearUpdateRanges();ca.addUpdateRange(0,n*4);ca.needsUpdate=true;
    }
  }
  function reset(){
    for(const l of tracks){l.id=null;l.head=false;}
    byId.clear();n=heads=segments=peak=drops=focusPairs=maxLateral=0;lastFocus=lastTip=null;
    mesh.visible=false;geom.setDrawRange(0,0);
  }
  function snapshot(){return {heads,segments,vertices:n,peakVertices:peak,capacity,maxVertices,
    drawCalls:n?1:0,overflow:drops,focusPairs,peakLaneOffsetMetres:+maxLateral.toFixed(3),lastFocus,lastTip};}
  function dispose(){reset();mesh.removeFromParent();geom.dispose();mat.dispose();}
  return {update,reset,snapshot,dispose};
}

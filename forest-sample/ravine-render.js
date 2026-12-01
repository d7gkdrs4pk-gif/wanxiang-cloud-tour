// F.3.1 riverbank foes. Simulation owns foot positions, firing directions,
// projectile radii and the full circular two-beat damage region.
const TAU = Math.PI * 2;
const finite = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, finite(v)));
const smooth = v => { const k = clamp(v); return k * k * (3 - 2 * k); };
const supported = e => e?.type === 'reed' || (e?.type === 'stag' && e.variant === 'ravine');
const normFrame = f => ({ ...f, rect: Array.isArray(f.rect) ? [...f.rect] : [f.rect.x, f.rect.y, f.rect.w, f.rect.h], anchor: Array.isArray(f.anchor) ? [...f.anchor] : [f.anchor.x, f.anchor.y], alphaBounds: f.bounds ? [f.bounds.x, f.bounds.y, f.bounds.w, f.bounds.h] : f.alphaBounds });
function lineCapsule(g, x0, y0, x1, y1, r) {
  const len = Math.hypot(x1-x0, y1-y0), a = Math.atan2(y1-y0, x1-x0);
  g.save(); g.translate(x0,y0); g.rotate(a); g.beginPath();
  g.moveTo(0,-r); g.lineTo(len,-r); g.arc(len,0,r,-Math.PI/2,Math.PI/2);
  g.lineTo(0,r); g.arc(0,0,r,Math.PI/2,Math.PI*1.5); g.closePath(); g.restore();
}
function arrow(g,x,y,a,size) {
  g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(-size*.6,-size*.55);g.lineTo(size*.25,0);g.lineTo(-size*.6,size*.55);g.stroke();g.restore();
}
function warningGeometry(e) {
  const x = finite(e.warnX,finite(e.startX,finite(e.x))), y = finite(e.warnY,finite(e.startY,finite(e.y)));
  const fan = e.shape === 'fan' || e.attackKind === 'water-fan' || e.type === 'reed-warning';
  const q = { shape: fan ? 'fan' : 'circle', originX:x, originY:y,
    radius: Math.max(0,finite(e.r,finite(e.range,165))), range:Math.max(0,finite(e.maxTravel,finite(e.range,330))),
    innerRadius:0, angle:finite(e.angle,Math.atan2(finite(e.dirY,1),finite(e.dirX))),
    fanAngles:Array.isArray(e.fanAngles)?e.fanAngles.filter(Number.isFinite):[],
    projectileRadius:Math.max(0,finite(e.projectileRadius,e.boss?11:8)),
    launchOffset:Math.max(0,finite(e.launchOffset,e.boss?45:26)), lanes:[] };
  if (fan) for (const offset of q.fanAngles) { const a=q.angle+offset,ux=Math.cos(a),uy=Math.sin(a);q.lanes.push({offset,angle:a,startX:x+ux*q.launchOffset,startY:y+uy*q.launchOffset,endX:x+ux*q.range,endY:y+uy*q.range,r:q.projectileRadius}); }
  return q;
}
function pathBoundary(g,q) { g.beginPath();g.arc(q.originX,q.originY,q.radius,0,TAU); }
function copyGeometry(q) { return {...q,fanAngles:[...q.fanAngles],lanes:q.lanes.map(l=>({...l}))}; }

export function createRavineRenderer() {
  const atlasURL = new URL('./assets/ravine-foes-f3-1/atlas.json',import.meta.url).href;
  let image=null,meta=null,loaded=false,loadFailure=null;
  const frames=new Map(),cache=new Map(),seen=new Set(),seenOrder=[];
  const stats={version:'F.3.1',ready:false,assetReady:false,sourcePaths:{metadata:atlasURL,image:null},atlasDimensions:null,frameCount:0,cachedSpriteCanvases:0,cachedFlashCanvases:0,enemyDraws:0,byEnemy:{reed:0,ravineStag:0},phaseFrames:{},projectileDraws:0,warningDraws:0,warningEdgeDraws:0,warningCounts:{reed:0,fan:0,ring:0},releaseCount:0,impactCount:0,hitFrames:0,deathFrames:0,recoveryFrames:0,fallbacks:0,lastEnemyPose:null,lastWarning:null,lastProjectile:null,lastImpact:null,
    geometryPolicy:'Firing lanes use the exact locked origin/offset/directions/range/projectile radius. Tidal warning is a full unsquashed world circle with innerRadius0; no safe inner hole. Actual projectiles use actual foot position/radius. Source actor scale remains fixed.'};
  const ready=(async()=>{
    try {
      const response=await fetch(atlasURL);if(!response.ok)throw Error('山涧妖影 HTTP '+response.status);
      meta=await response.json();const url=new URL(meta.image||'atlas.webp',atlasURL).href;stats.sourcePaths.image=url;
      image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('山涧妖影读取失败'));img.src=url;});
      if(image.decode)await image.decode();
      if(!Array.isArray(meta.frames)||!meta.species?.reed||!meta.species?.boss)throw Error('山涧妖影图集不完整');
      for(const f of meta.frames)frames.set(f.name,normFrame(f));
      for(const n of ['reed-idle','reed-attack','boss-idle','boss-attack'])if(!frames.has(n))throw Error('山涧妖影缺少姿态 '+n);
      loaded=true;stats.assetReady=true;stats.frameCount=frames.size;stats.atlasDimensions=[image.width,image.height];
      return true;
    } catch(error) {loadFailure=error;throw error;}
  })();
  function prepare() {
    if(!loaded||loadFailure||typeof document==='undefined')return false;
    if(stats.ready)return true;
    for(const [name,f]of frames){
      const [x,y,w,h]=f.rect,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.drawImage(image,x,y,w,h,0,0,w,h);
      const flash=document.createElement('canvas');flash.width=w;flash.height=h;const fg=flash.getContext('2d');fg.drawImage(c,0,0);fg.globalCompositeOperation='source-in';fg.fillStyle='#fff2cd';fg.fillRect(0,0,w,h);cache.set(name,{body:c,flash});
    }
    stats.cachedSpriteCanvases=cache.size;stats.cachedFlashCanvases=cache.size;stats.ready=cache.size===4;return stats.ready;
  }
  function claim(e,kind=e.type) {const key=kind+':'+(e.id??'')+':'+(e.enemyId??'')+':'+(e.attackSerial??'')+':'+(e.beat??'');if(seen.has(key))return false;seen.add(key);seenOrder.push(key);if(seenOrder.length>256)seen.delete(seenOrder.shift());return true;}
  function select(e) {
    const boss=e.type==='stag',key=boss?'boss':'reed',sp=meta?.species?.[key];if(!sp)return null;
    const active=e.mode==='windup'||e.mode==='tidal'||e.mode==='attack'||(e.mode==='recover'&&finite(e.attackT)/Math.max(.001,finite(e.phaseDuration,1))<.66);
    const name=key+'-'+(active?'attack':'idle'),f=frames.get(name),c=cache.get(name);if(!f||!c)return null;
    const scale=finite(sp.recommendedCellDrawHeightCSS,boss?146:70)/f.rect[3]*Math.max(.1,finite(e.scale,1));return {boss,key,sp,name,f,c,s:scale};
  }
  function drawSprite(g,p,x,y,flip,alpha=1,flash=0) {
    const {f,c,s}=p;g.save();g.translate(x,y);if(flip)g.scale(-1,1);g.globalAlpha*=clamp(alpha);g.drawImage(c.body,-f.anchor[0]*s,-f.anchor[1]*s,f.rect[2]*s,f.rect[3]*s);
    if(flash>0){g.globalAlpha*=clamp(flash);g.drawImage(c.flash,-f.anchor[0]*s,-f.anchor[1]*s,f.rect[2]*s,f.rect[3]*s);}g.restore();
  }
  function drawEnemy(g,e,time=0,{markOcclusion=null}={}) {
    if(!supported(e))return false;if(e.hp<=0)return true;
    const p=select(e);if(!p){stats.fallbacks++;return false;}
    const mode=e.mode||'chase',k=clamp(finite(e.attackT)/Math.max(.001,finite(e.phaseDuration,1))),flip=finite(e.dirX)>0;
    const moving=e.moving===true,bob=moving?-Math.abs(Math.sin(finite(e.animT,time)*7))*(p.boss?1.0:.75):0;
    const weight=mode==='windup'?smooth(k):mode==='recover'?(1-smooth(k))*.5:0;
    const sx=1+weight*(p.boss?.018:.035),sy=1-weight*(p.boss?.045:.022),tilt=(flip?-1:1)*weight*.014;
    const alpha=clamp(1-finite(e.spawnT)/.65),flash=finite(e.hurtT)>0?clamp(finite(e.hurtT)/.16)*.64:0;
    if(p.boss&&typeof markOcclusion==='function')markOcclusion(p.f,e.x,e.y,p.s);
    g.save();g.translate(e.x,e.y);g.rotate(tilt);g.scale(sx,sy);drawSprite(g,p,0,bob,flip,alpha,flash);
    // A tiny local lamp pulse reinforces the held firing pose; it does not
    // create another projectile, a body-sized aura, or change the hurt shape.
    if(!p.boss&&mode==='windup'){g.globalAlpha*=alpha;g.fillStyle=`rgba(255,222,150,${.22+.25*k})`;g.beginPath();g.ellipse(flip?-1.2:1.2,-27+bob,2.4,2.1,0,0,TAU);g.fill();}
    g.restore();
    if(!p.boss&&e.hp<e.maxHp){const h=p.sp.recommendedVisibleHeightCSS*Math.max(.1,finite(e.scale,1));g.save();g.fillStyle='#173a34d9';g.fillRect(e.x-14,e.y-h-6,28,3);g.fillStyle='#b9d6b5';g.fillRect(e.x-13,e.y-h-5,26*clamp(e.hp/e.maxHp),1.5);g.restore();}
    stats.enemyDraws++;stats.byEnemy[p.boss?'ravineStag':'reed']++;stats.phaseFrames[mode]=(stats.phaseFrames[mode]||0)+1;if(flash>0)stats.hitFrames++;
    stats.lastEnemyPose={enemyId:e.id,type:e.type,variant:e.variant||null,frameName:p.name,phase:mode,attackKind:e.attackKind||null,attackSerial:e.attackSerial||0,progress:k,footX:e.x,footY:e.y,visibleHeightCSS:p.sp.recommendedVisibleHeightCSS*(e.scale||1),sourceRect:[...p.f.rect],anchor:[...p.f.anchor],alpha,flip,bob,scale:p.s,scaleX:sx,scaleY:sy,rotation:tilt};return true;
  }
  function drawDeath(g,e,time=0) {
    if(e.type!=='death'||e.enemyType!=='reed')return false;
    const p=select({type:'reed',mode:'idle',scale:e.scale||1});if(!p)return false;
    const k=clamp(finite(e.t)/Math.max(.001,finite(e.duration,.45)));g.save();g.translate(e.x,e.y);g.rotate((finite(e.facingX)>0?-1:1)*smooth(k)*.27);g.scale(1+smooth(k)*.08,1-smooth(k)*.2);drawSprite(g,p,0,3*smooth(k),finite(e.facingX)>0,1-k);g.restore();stats.deathFrames++;return true;
  }
  function drawProjectile(g,p,time=0) {
    if(p?.type!=='reed-bolt'&&p?.type!=='water-blade')return false;if(p.dead)return true;
    const r=Math.max(0,finite(p.r,p.type==='water-blade'?11:8)),a=Math.atan2(finite(p.dirY,p.vy),finite(p.dirX,p.vx)),boss=p.type==='water-blade';
    g.save();g.translate(p.x,p.y);g.rotate(a);
    // The filled bright body remains inside the actual collision disc; only
    // the fading wake trails behind it and is explicitly non-damaging art.
    const wake=g.createLinearGradient(-r*2.8,0,0,0);wake.addColorStop(0,'rgba(112,207,195,0)');wake.addColorStop(1,'rgba(186,238,219,.28)');g.fillStyle=wake;g.beginPath();g.moveTo(-r*2.8,0);g.lineTo(0,-r*.38);g.lineTo(0,r*.38);g.closePath();g.fill();
    g.fillStyle=boss?'#d3f4e7':'#d5e8b4';g.strokeStyle='#245f5d';g.lineWidth=1.5;g.beginPath();g.moveTo(r,0);g.quadraticCurveTo(r*.05,-r*.92,-r*.72,-r*.45);g.lineTo(-r*.47,0);g.lineTo(-r*.72,r*.45);g.quadraticCurveTo(r*.05,r*.92,r,0);g.closePath();g.fill();g.stroke();g.strokeStyle='#f4ffeb';g.lineWidth=1.05;g.beginPath();g.moveTo(-r*.28,-r*.3);g.quadraticCurveTo(r*.32,-r*.23,r*.68,0);g.stroke();g.restore();
    stats.projectileDraws++;stats.lastProjectile={id:p.id,enemyId:p.enemyId,attackSerial:p.attackSerial,type:p.type,x:p.x,y:p.y,radius:r,dirX:p.dirX,dirY:p.dirY,originX:p.originX,originY:p.originY,maxTravel:p.maxTravel,filledBodyInsideActualDisc:true};return true;
  }
  function recordWarning(e,q,k,front,time) {stats.lastWarning={effectId:e.id,enemyId:e.enemyId,attackSerial:e.attackSerial,attackKind:e.attackKind||'reed-fan',...copyGeometry(q),eventTime:e.t||0,duration:e.duration,windup:e.windup??e.duration,secondBeat:e.secondBeat??null,progress:k,frontEdge:front,observedAt:time};}
  function drawWarning(g,e,time) {
    const q=warningGeometry(e),k=clamp(finite(e.t)/Math.max(.001,finite(e.windup,finite(e.duration,.9)))),ordinary=e.type==='reed-warning';
    const rgb=ordinary?'228,184,113':'235,128,104';g.save();
    if(q.shape==='circle'){pathBoundary(g,q);g.fillStyle=`rgba(${rgb},${.045+.075*k})`;g.fill();g.strokeStyle='#273b30a6';g.lineWidth=3.8;g.stroke();g.strokeStyle=`rgba(${rgb},${.55+.32*k})`;g.lineWidth=1.6;g.stroke();
      // Open interior arcs indicate the planted two-beat strike. They are not
      // an inner boundary: the entire full circular interior remains tinted.
      g.strokeStyle=`rgba(237,216,177,${.15+.30*k})`;g.lineWidth=1.1;for(let i=0;i<4;i++){g.beginPath();g.arc(q.originX,q.originY,q.radius*(.35+.57*k),i*TAU/4+.1,i*TAU/4+.6);g.stroke();}
    } else for(const l of q.lanes){lineCapsule(g,l.startX,l.startY,l.endX,l.endY,l.r);g.fillStyle=`rgba(${rgb},${.035+.035*k})`;g.fill();g.strokeStyle=`rgba(${rgb},${.35+.28*k})`;g.lineWidth=1.1;g.stroke();g.strokeStyle=`rgba(250,221,170,${.5+.3*k})`;g.lineWidth=1.5;arrow(g,l.startX+(l.endX-l.startX)*(.3+.3*k),l.startY+(l.endY-l.startY)*(.3+.3*k),l.angle,8);}
    g.restore();stats.warningDraws++;if(claim(e,'warning'))stats.warningCounts[ordinary?'reed':q.shape==='circle'?'ring':'fan']++;recordWarning(e,q,k,false,time);
  }
  function drawWarningEdge(g,e,{time=0}={}) {
    if(e?.type!=='reed-warning'&&e?.type!=='ravine-warning')return false;
    const q=warningGeometry(e),k=clamp(finite(e.t)/Math.max(.001,finite(e.windup,finite(e.duration,.9))));g.save();g.strokeStyle='rgba(35,49,39,.72)';g.lineWidth=3.4;
    if(q.shape==='circle'){pathBoundary(g,q);g.stroke();g.strokeStyle='rgba(255,218,173,.94)';g.lineWidth=1.25;g.setLineDash([8,5]);g.lineDashOffset=-k*8;g.stroke();}
    else for(const l of q.lanes){lineCapsule(g,l.startX,l.startY,l.endX,l.endY,l.r);g.strokeStyle='rgba(35,49,39,.58)';g.lineWidth=2.7;g.stroke();g.strokeStyle='rgba(251,215,161,.86)';g.lineWidth=1.05;g.setLineDash([7,7]);g.lineDashOffset=-k*12;g.stroke();}
    g.restore();stats.warningEdgeDraws++;recordWarning(e,q,k,true,time);return true;
  }
  function drawEffect(g,e,{front=false,time=0,player=null}={}) {
    if(e?.type==='reed-warning'||e?.type==='ravine-warning'){if(!front)drawWarning(g,e,time);return true;}
    if(e?.type==='reed-release'||e?.type==='ravine-release'){
      if(!front)return true;const k=clamp(finite(e.t)/Math.max(.001,finite(e.duration,.3))),q=warningGeometry(e);g.save();g.globalAlpha*=1-k;g.strokeStyle='#d7f4dc';g.lineWidth=1.5;for(const l of q.lanes){const d=14+20*k;g.beginPath();g.moveTo(q.originX+Math.cos(l.angle)*8,q.originY+Math.sin(l.angle)*8-10);g.lineTo(q.originX+Math.cos(l.angle)*d,q.originY+Math.sin(l.angle)*d-10);g.stroke();}g.restore();if(claim(e))stats.releaseCount++;return true;
    }
    if(e?.type==='ravine-impact'){
      const q=warningGeometry(e),k=clamp(finite(e.t)/Math.max(.001,finite(e.duration,.45))),fade=(1-k)**1.5;g.save();
      if(!front){pathBoundary(g,q);g.fillStyle=`rgba(143,205,191,${fade*.10})`;g.fill();g.strokeStyle=`rgba(218,244,221,${fade*.8})`;g.lineWidth=1.6+3*(1-k);g.beginPath();g.arc(q.originX,q.originY,q.radius*(.68+.32*smooth(k/.7)),0,TAU);g.stroke();}
      else{g.strokeStyle=`rgba(218,244,221,${fade*.65})`;g.lineWidth=1.35;for(let i=0;i<8;i++){const a=i*TAU/8+(e.beat||0)*.2,d=24+k*42,x=q.originX+Math.cos(a)*d,y=q.originY+Math.sin(a)*d*.6;g.beginPath();g.moveTo(x-2,y);g.quadraticCurveTo(x,y-8*Math.sin(k*Math.PI),x+3,y+1);g.stroke();}}
      g.restore();if(claim(e))stats.impactCount++;stats.lastImpact={effectId:e.id,enemyId:e.enemyId,attackSerial:e.attackSerial,beat:e.beat,...copyGeometry(q),eventTime:e.t||0,front};return true;
    }
    if(e?.type==='water-hit'){
      if(!front)return true;const k=clamp(finite(e.t)/Math.max(.001,finite(e.duration,.22)));g.save();g.strokeStyle=`rgba(227,249,221,${(1-k)*.8})`;g.lineWidth=1.5;for(let i=0;i<4;i++){const a=i*TAU/4+.4,d=3+k*13;g.beginPath();g.moveTo(e.x+Math.cos(a)*d,e.y-9+Math.sin(a)*d*.6);g.lineTo(e.x+Math.cos(a)*(d+4),e.y-9+Math.sin(a)*(d+4)*.6);g.stroke();}g.restore();return true;
    }
    return false;
  }
  function drawBossFloor(g,e,time=0) {
    if(e?.type!=='stag'||e.variant!=='ravine'||e.hp<=0)return false;
    if(e.mode==='recover'){const k=clamp(finite(e.attackT)/Math.max(.001,finite(e.phaseDuration,1.15)));g.save();g.strokeStyle=`rgba(196,225,182,${Math.sin(k*Math.PI)*.65})`;g.lineWidth=1.25;for(let i=0;i<3;i++){g.beginPath();g.ellipse(e.x,e.y+2,27,8,0,i*TAU/3+.15,i*TAU/3+.88);g.stroke();}g.restore();stats.recoveryFrames++;}return true;
  }
  function drawBossFront(g,e,time=0){return e?.type==='stag'&&e.variant==='ravine';}
  function hud(e) {
    if(e?.type!=='stag'||e.variant!=='ravine')return null;
    if(finite(e.spawnT)>0)return{phase:'arrival',label:'山涧守关 · 涧角灵鹿现身',tone:'moss'};
    if(e.mode==='windup')return{phase:'windup',label:e.attackKind==='water-fan'?'水刃蓄势 · 横移避开发射线':'踏浪蓄势 · 退到圈外躲两拍',tone:'danger'};
    if(e.mode==='tidal')return{phase:'tidal',label:'第二拍将至 · 保持在圈外',tone:'danger'};
    if(e.mode==='recover')return{phase:'recover',label:'水息收势 · 贴近出剑',tone:'moss'};
    return{phase:'chase',label:'涧角灵鹿 · 留意水刃与两拍踏浪',tone:'neutral'};
  }
  function reset(){seen.clear();seenOrder.length=0;for(const k of ['enemyDraws','projectileDraws','warningDraws','warningEdgeDraws','releaseCount','impactCount','hitFrames','deathFrames','recoveryFrames','fallbacks'])stats[k]=0;stats.byEnemy={reed:0,ravineStag:0};stats.phaseFrames={};stats.warningCounts={reed:0,fan:0,ring:0};stats.lastEnemyPose=stats.lastWarning=stats.lastProjectile=stats.lastImpact=null;}
  function snapshot(){return{...stats,sourcePaths:{...stats.sourcePaths},atlasDimensions:stats.atlasDimensions?[...stats.atlasDimensions]:null,byEnemy:{...stats.byEnemy},phaseFrames:{...stats.phaseFrames},warningCounts:{...stats.warningCounts},lastEnemyPose:stats.lastEnemyPose?{...stats.lastEnemyPose,sourceRect:[...stats.lastEnemyPose.sourceRect],anchor:[...stats.lastEnemyPose.anchor]}:null,lastWarning:stats.lastWarning?{...stats.lastWarning,fanAngles:[...stats.lastWarning.fanAngles],lanes:stats.lastWarning.lanes.map(l=>({...l}))}:null,lastProjectile:stats.lastProjectile?{...stats.lastProjectile}:null,lastImpact:stats.lastImpact?{...stats.lastImpact,fanAngles:[...stats.lastImpact.fanAngles],lanes:stats.lastImpact.lanes.map(l=>({...l}))}:null};}
  return{ready,prepare,drawEnemy,drawDeath,drawProjectile,drawEffect,drawWarningEdge,drawBossFloor,drawBossFront,hud,snapshot,reset};
}

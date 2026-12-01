// F.3.2 riverbank foes. Rock-ogre art is a required six-pose atlas.
// Simulation owns every warning boundary, strike time, wave foot and weakpoint.
const TAU=Math.PI*2;
const finite=(v,fallback=0)=>Number.isFinite(v)?v:fallback;
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,finite(v)));
const smooth=v=>{const k=clamp(v);return k*k*(3-2*k);};
const isOgre=e=>e?.type==='stag'&&e.variant==='ravine-ogre'; // legacy guardian type, a different authored creature
const supported=e=>e?.type==='reed'||isOgre(e);
const OGRE_FRAMES=['ogre-idle','ogre-slam-windup','ogre-slam-impact','ogre-torrent','ogre-exposed','ogre-hurt'];
const normFrame=f=>({...f,rect:Array.isArray(f.rect)?[...f.rect]:[f.rect.x,f.rect.y,f.rect.w,f.rect.h],anchor:Array.isArray(f.anchor)?[...f.anchor]:[f.anchor.x,f.anchor.y],alphaBounds:f.bounds?[f.bounds.x,f.bounds.y,f.bounds.w,f.bounds.h]:[...f.alphaBounds]});
function lineCapsule(g,x0,y0,x1,y1,r){
 const len=Math.hypot(x1-x0,y1-y0),a=Math.atan2(y1-y0,x1-x0);g.save();g.translate(x0,y0);g.rotate(a);g.beginPath();g.moveTo(0,-r);g.lineTo(len,-r);g.arc(len,0,r,-Math.PI/2,Math.PI/2);g.lineTo(0,r);g.arc(0,0,r,Math.PI/2,Math.PI*1.5);g.closePath();g.restore();
}
function waveCorridor(g,q){
 // Minkowski sum of [start,end] x [-halfWidth,+halfWidth] with a radius-r disc.
 // A single wide longitudinal capsule would overstate both forward end caps.
 const len=Math.hypot(q.endX-q.startX,q.endY-q.startY),a=Math.atan2(q.endY-q.startY,q.endX-q.startX),h=q.waveHalfWidth,r=q.projectileRadius;
 g.save();g.translate(q.startX,q.startY);g.rotate(a);g.beginPath();g.moveTo(0,-h-r);g.lineTo(len,-h-r);g.arc(len,-h,r,-Math.PI/2,0);g.lineTo(len+r,h);g.arc(len,h,r,0,Math.PI/2);g.lineTo(0,h+r);g.arc(0,h,r,Math.PI/2,Math.PI);g.lineTo(-r,-h);g.arc(0,-h,r,Math.PI,Math.PI*1.5);g.closePath();g.restore();
}
function arrow(g,x,y,a,size){g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(-size*.6,-size*.55);g.lineTo(size*.25,0);g.lineTo(-size*.6,size*.55);g.stroke();g.restore();}
function warningGeometry(e){
 const x=finite(e.warnX,finite(e.startX,finite(e.x))),y=finite(e.warnY,finite(e.startY,finite(e.y))),shape=e.shape|| (e.type==='reed-warning'?'fan':'capsule');
 const q={shape,originX:x,originY:y,startX:finite(e.startX,x),startY:finite(e.startY,y),endX:finite(e.endX,x),endY:finite(e.endY,y),radius:Math.max(0,finite(e.attackRadius,finite(e.r,54))),angle:finite(e.angle,Math.atan2(finite(e.dirY,1),finite(e.dirX))),dirX:finite(e.dirX),dirY:finite(e.dirY,1),range:Math.max(0,finite(e.maxTravel,finite(e.range,310))),waveHalfWidth:Math.max(0,finite(e.waveHalfWidth,finite(e.halfWidth,64))),projectileRadius:Math.max(0,finite(e.projectileRadius,8)),launchOffset:Math.max(0,finite(e.launchOffset,26)),innerRadius:0,fanAngles:Array.isArray(e.fanAngles)?e.fanAngles.filter(Number.isFinite):[],lanes:[]};
 if(shape==='fan')for(const offset of q.fanAngles){const a=q.angle+offset,ux=Math.cos(a),uy=Math.sin(a);q.lanes.push({offset,angle:a,startX:x+ux*q.launchOffset,startY:y+uy*q.launchOffset,endX:x+ux*q.range,endY:y+uy*q.range,r:q.projectileRadius});}
 return q;
}
function boundary(g,q){if(q.shape==='wave-corridor')waveCorridor(g,q);else if(q.shape==='capsule')lineCapsule(g,q.startX,q.startY,q.endX,q.endY,q.radius);else if(q.shape==='circle'){g.beginPath();g.arc(q.originX,q.originY,q.radius,0,TAU);}}
const copyGeometry=q=>({...q,fanAngles:[...q.fanAngles],lanes:q.lanes.map(l=>({...l}))});
function loadImage(url){return new Promise((resolve,reject)=>{const img=new Image(),timer=setTimeout(()=>reject(Error('山涧妖影读取超时')),16000);img.onload=()=>{clearTimeout(timer);resolve(img);};img.onerror=()=>{clearTimeout(timer);reject(Error('山涧妖影读取失败'));};img.src=url;});}
export function createRavineRenderer(){
 const reedURL=new URL('./assets/ravine-foes-f3-1/atlas.json',import.meta.url).href,ogreURL=new URL('./assets/river-ogre-f3-2/atlas.json',import.meta.url).href;
 let loaded=false,loadFailure=null;const frames=new Map(),cache=new Map(),species={},seen=new Set(),seenOrder=[];
 const stats={version:'F.3.2',ready:false,assetReady:false,sourcePaths:{metadata:reedURL,image:null,ogreMetadata:ogreURL,ogreImage:null},atlasDimensions:null,ogreAtlasDimensions:null,frameCount:0,cachedSpriteCanvases:0,cachedFlashCanvases:0,enemyDraws:0,byEnemy:{reed:0,riverOgre:0},phaseFrames:{},poseFrames:{},projectileDraws:0,warningDraws:0,warningEdgeDraws:0,warningCounts:{reed:0,slam:0,surge:0},releaseCount:0,impactCount:0,breakCount:0,exposedFrames:0,hitFrames:0,deathFrames:0,recoveryFrames:0,fallbacks:0,lastEnemyPose:null,lastWarning:null,lastProjectile:null,lastImpact:null,geometryPolicy:'Ogre slam uses the exact locked capsule; moving river wave is a transverse capsule and its warning is the exact swept rounded rectangle. Reed lanes remain actual locked projectile paths. A new six-pose original ogre atlas is required; deer art is never selected for the second guardian.'};
 async function loadSheet(url,key,names){
  const response=await fetch(url);if(!response.ok)throw Error((key==='ogre'?'岩甲河妖':'苇灯妖')+'画卷 HTTP '+response.status);
  const meta=await response.json(),imageURL=new URL(meta.image||'atlas.webp',url).href,img=await loadImage(imageURL);if(img.decode)await img.decode();
  if(!Array.isArray(meta.frames)||!meta.species?.[key])throw Error('山涧妖影图集不完整 '+key);
  for(const name of names){const f=meta.frames.find(f=>f.name===name);if(!f)throw Error('山涧妖影缺少姿态 '+name);frames.set(name,{...normFrame(f),sourceImage:img});}
  species[key]=meta.species[key];stats.sourcePaths[key==='ogre'?'ogreImage':'image']=imageURL;stats[key==='ogre'?'ogreAtlasDimensions':'atlasDimensions']=[img.width,img.height];
 }
 const ready=Promise.all([loadSheet(reedURL,'reed',['reed-idle','reed-attack']),loadSheet(ogreURL,'ogre',OGRE_FRAMES)]).then(()=>{loaded=true;stats.assetReady=true;stats.frameCount=frames.size;return true;}).catch(error=>{loadFailure=error;throw error;});
 function prepare(){
  if(!loaded||loadFailure||typeof document==='undefined')return false;if(stats.ready)return true;
  for(const[name,f]of frames){const[x,y,w,h]=f.rect,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.drawImage(f.sourceImage,x,y,w,h,0,0,w,h);const flash=document.createElement('canvas');flash.width=w;flash.height=h;const fg=flash.getContext('2d');fg.drawImage(c,0,0);fg.globalCompositeOperation='source-in';fg.fillStyle='#fff2cd';fg.fillRect(0,0,w,h);cache.set(name,{body:c,flash});}
  stats.cachedSpriteCanvases=cache.size;stats.cachedFlashCanvases=cache.size;stats.ready=cache.size===8&&OGRE_FRAMES.every(n=>cache.has(n));return stats.ready;
 }
 function claim(e,kind=e.type){const key=kind+':'+(e.id??'')+':'+(e.enemyId??'')+':'+(e.attackSerial??'')+':'+(e.beat??'');if(seen.has(key))return false;seen.add(key);seenOrder.push(key);if(seenOrder.length>256)seen.delete(seenOrder.shift());return true;}
 function select(e){
  const boss=isOgre(e),key=boss?'ogre':'reed',sp=species[key];if(!sp)return null;let name;
  if(boss){
   if(e.mode==='slam')name='ogre-slam-impact';
   else if(e.weakpointOpen||e.armorState==='exposed')name='ogre-exposed';
   else if(e.mode==='windup')name=e.attackKind==='stone-slam'?'ogre-slam-windup':'ogre-torrent';
   else if(e.mode==='surge')name='ogre-torrent';
   else if(finite(e.hurtT)>0&&e.mode!=='recover')name='ogre-hurt';
   else name='ogre-idle';
  }else{name='reed-'+(e.mode==='windup'||e.mode==='attack'||(e.mode==='recover'&&finite(e.attackT)/Math.max(.001,finite(e.phaseDuration,1))<.66)?'attack':'idle');}
  const f=frames.get(name),c=cache.get(name);if(!f||!c)return null;return{boss,key,sp,name,f,c,s:finite(sp.recommendedCellDrawHeightCSS,boss?223:70)/f.rect[3]*Math.max(.1,finite(e.scale,1))};
 }
 function drawSprite(g,p,x,y,flip,alpha=1,flash=0){const{f,c,s}=p;g.save();g.translate(x,y);if(flip)g.scale(-1,1);g.globalAlpha*=clamp(alpha);g.drawImage(c.body,-f.anchor[0]*s,-f.anchor[1]*s,f.rect[2]*s,f.rect[3]*s);if(flash>0){g.globalAlpha*=clamp(flash);g.drawImage(c.flash,-f.anchor[0]*s,-f.anchor[1]*s,f.rect[2]*s,f.rect[3]*s);}g.restore();}
 function drawEnemy(g,e,time=0,{markOcclusion=null}={}){
  if(!supported(e))return false;if(e.hp<=0)return true;const p=select(e);if(!p){stats.fallbacks++;return isOgre(e);}
  const mode=e.mode||'chase',k=clamp(finite(e.attackT)/Math.max(.001,finite(e.phaseDuration,1))),flip=finite(e.dirX)>0,moving=e.moving===true,bob=moving?-Math.abs(Math.sin(finite(e.animT,time)*(p.boss?4:7)))*(p.boss?.65:.75):0;
  const weight=mode==='windup'?smooth(k):mode==='recover'?(1-smooth(k))*.5:0,sx=1+weight*(p.boss?.012:.035),sy=1-weight*(p.boss?.018:.022),tilt=(flip?-1:1)*weight*(p.boss?.008:.014),alpha=clamp(1-finite(e.spawnT)/.65),flash=finite(e.hurtT)>0?clamp(finite(e.hurtT)/.16)*.64:0;
  if(p.boss&&typeof markOcclusion==='function')markOcclusion(p.f,e.x,e.y,p.s);
  g.save();g.translate(e.x,e.y);g.rotate(tilt);g.scale(sx,sy);drawSprite(g,p,0,bob,flip,alpha,flash);
  if(p.boss&&(e.weakpointOpen||e.armorState==='exposed')&&mode!=='slam'){
   // Small chest-core highlight follows the authored frame core, not a new aura.
   const core=p.f.core||p.f.anchor,cx=(core[0]-p.f.anchor[0])*p.s*(flip?-1:1),cy=(core[1]-p.f.anchor[1])*p.s+bob,r=3.2+.45*Math.sin(time*9);g.globalAlpha*=alpha*(.55+.16*Math.sin(time*9));g.fillStyle='#ccf6e3';g.beginPath();g.moveTo(cx,cy-r);g.lineTo(cx+r*.7,cy);g.lineTo(cx,cy+r);g.lineTo(cx-r*.7,cy);g.closePath();g.fill();stats.exposedFrames++;
  }
  if(!p.boss&&mode==='windup'){g.globalAlpha*=alpha;g.fillStyle=`rgba(255,222,150,${.22+.25*k})`;g.beginPath();g.ellipse(flip?-1.2:1.2,-27+bob,2.4,2.1,0,0,TAU);g.fill();}g.restore();
  if(!p.boss&&e.hp<e.maxHp){const h=p.sp.recommendedVisibleHeightCSS*Math.max(.1,finite(e.scale,1));g.save();g.fillStyle='#173a34d9';g.fillRect(e.x-14,e.y-h-6,28,3);g.fillStyle='#b9d6b5';g.fillRect(e.x-13,e.y-h-5,26*clamp(e.hp/e.maxHp),1.5);g.restore();}
  stats.enemyDraws++;stats.byEnemy[p.boss?'riverOgre':'reed']++;stats.phaseFrames[mode]=(stats.phaseFrames[mode]||0)+1;stats.poseFrames[p.name]=(stats.poseFrames[p.name]||0)+1;if(flash>0)stats.hitFrames++;
  stats.lastEnemyPose={enemyId:e.id,type:e.type,variant:e.variant||null,frameName:p.name,phase:mode,attackKind:e.attackKind||null,attackSerial:e.attackSerial||0,progress:k,footX:e.x,footY:e.y,visibleHeightCSS:p.sp.recommendedVisibleHeightCSS*(e.scale||1),sourceRect:[...p.f.rect],anchor:[...p.f.anchor],alpha,flip,bob,scale:p.s,scaleX:sx,scaleY:sy,rotation:tilt,weakpointOpen:!!e.weakpointOpen,armorState:e.armorState||null};return true;
 }
 function drawDeath(g,e,time=0){if(e.type!=='death'||e.enemyType!=='reed')return false;const p=select({type:'reed',mode:'idle',scale:e.scale||1});if(!p)return false;const k=clamp(finite(e.t)/Math.max(.001,finite(e.duration,.45)));g.save();g.translate(e.x,e.y);g.rotate((finite(e.facingX)>0?-1:1)*smooth(k)*.27);g.scale(1+smooth(k)*.08,1-smooth(k)*.2);drawSprite(g,p,0,3*smooth(k),finite(e.facingX)>0,1-k);g.restore();stats.deathFrames++;return true;}
 function drawProjectile(g,p,time=0){
  if(p?.type!=='reed-bolt'&&p?.type!=='river-surge')return false;if(p.dead)return true;
  const r=Math.max(0,finite(p.r,p.type==='river-surge'?13:8)),a=Math.atan2(finite(p.dirY,p.vy),finite(p.dirX,p.vx)),boss=p.type==='river-surge';g.save();g.translate(p.x,p.y);g.rotate(a);
  if(boss){const h=Math.max(0,finite(p.halfWidth,64));lineCapsule(g,0,-h,0,h,r);g.fillStyle='rgba(115,189,191,.72)';g.fill();g.strokeStyle='rgba(217,244,225,.82)';g.lineWidth=1.6;g.stroke();g.strokeStyle='rgba(236,252,230,.92)';g.lineWidth=2;g.beginPath();for(let y=-h;y<=h;y+=5){const x=Math.sin(y*.09-time*10)*r*.25;y===-h?g.moveTo(x,y):g.lineTo(x,y);}g.stroke();g.strokeStyle='rgba(147,212,205,.32)';g.lineWidth=3;g.beginPath();g.moveTo(-r*.6,-h*.86);g.lineTo(-r*.6,h*.86);g.stroke();
   const dx=finite(p.dirX,Math.cos(a)),dy=finite(p.dirY,Math.sin(a));stats.lastProjectile={id:p.id,enemyId:p.enemyId,attackSerial:p.attackSerial,type:p.type,x:p.x,y:p.y,radius:r,halfWidth:h,dirX:dx,dirY:dy,startX:p.x-dy*h,startY:p.y+dx*h,endX:p.x+dy*h,endY:p.y-dx*h,originX:p.originX,originY:p.originY,maxTravel:p.maxTravel,filledBodyInsideActualCapsule:true};
  }else{const wake=g.createLinearGradient(-r*2.8,0,0,0);wake.addColorStop(0,'rgba(112,207,195,0)');wake.addColorStop(1,'rgba(186,238,219,.28)');g.fillStyle=wake;g.beginPath();g.moveTo(-r*2.8,0);g.lineTo(0,-r*.38);g.lineTo(0,r*.38);g.closePath();g.fill();g.fillStyle='#d5e8b4';g.strokeStyle='#245f5d';g.lineWidth=1.5;g.beginPath();g.moveTo(r,0);g.quadraticCurveTo(r*.05,-r*.92,-r*.72,-r*.45);g.lineTo(-r*.47,0);g.lineTo(-r*.72,r*.45);g.quadraticCurveTo(r*.05,r*.92,r,0);g.closePath();g.fill();g.stroke();g.strokeStyle='#f4ffeb';g.lineWidth=1.05;g.beginPath();g.moveTo(-r*.28,-r*.3);g.quadraticCurveTo(r*.32,-r*.23,r*.68,0);g.stroke();stats.lastProjectile={id:p.id,enemyId:p.enemyId,attackSerial:p.attackSerial,type:p.type,x:p.x,y:p.y,radius:r,dirX:p.dirX,dirY:p.dirY,originX:p.originX,originY:p.originY,maxTravel:p.maxTravel,filledBodyInsideActualDisc:true};}
  g.restore();stats.projectileDraws++;return true;
 }
 function recordWarning(e,q,k,front,time){stats.lastWarning={effectId:e.id,enemyId:e.enemyId,attackSerial:e.attackSerial,attackKind:e.attackKind||'reed-fan',...copyGeometry(q),eventTime:e.t||0,duration:e.duration,windup:e.windup??e.duration,progress:k,frontEdge:front,observedAt:time};}
 function drawWarning(g,e,time){
  const q=warningGeometry(e),k=clamp(finite(e.t)/Math.max(.001,finite(e.windup,finite(e.duration,.9)))),ordinary=e.type==='reed-warning',rgb=ordinary?'228,184,113':q.shape==='wave-corridor'?'130,206,207':'236,146,105';g.save();
  if(q.shape==='fan')for(const l of q.lanes){lineCapsule(g,l.startX,l.startY,l.endX,l.endY,l.r);g.fillStyle=`rgba(${rgb},${.035+.035*k})`;g.fill();g.strokeStyle=`rgba(${rgb},${.35+.28*k})`;g.lineWidth=1.1;g.stroke();g.strokeStyle=`rgba(250,221,170,${.5+.3*k})`;g.lineWidth=1.5;arrow(g,l.startX+(l.endX-l.startX)*(.3+.3*k),l.startY+(l.endY-l.startY)*(.3+.3*k),l.angle,8);}
  else{boundary(g,q);g.fillStyle=`rgba(${rgb},${.055+.09*k})`;g.fill();g.strokeStyle='#223b35a6';g.lineWidth=3.8;g.stroke();g.strokeStyle=`rgba(${rgb},${.60+.30*k})`;g.lineWidth=1.6;g.stroke();g.strokeStyle=`rgba(248,225,186,${.45+.35*k})`;g.lineWidth=1.3;const a=Math.atan2(q.endY-q.startY,q.endX-q.startX),d=.2+.45*k,cx=q.startX+(q.endX-q.startX)*d,cy=q.startY+(q.endY-q.startY)*d;if(q.shape==='wave-corridor')for(const o of[-.65,0,.65])arrow(g,cx-Math.sin(a)*q.waveHalfWidth*o,cy+Math.cos(a)*q.waveHalfWidth*o,a,10);else{arrow(g,cx,cy,a,12);g.beginPath();g.arc(q.endX,q.endY,9+9*k,0,TAU);g.stroke();}}
  g.restore();stats.warningDraws++;if(claim(e,'warning'))stats.warningCounts[ordinary?'reed':q.shape==='wave-corridor'?'surge':'slam']++;recordWarning(e,q,k,false,time);
 }
 function drawWarningEdge(g,e,{time=0}={}){
  if(e?.type!=='reed-warning'&&e?.type!=='ogre-warning')return false;const q=warningGeometry(e),k=clamp(finite(e.t)/Math.max(.001,finite(e.windup,finite(e.duration,.9))));g.save();
  if(q.shape==='fan')for(const l of q.lanes){lineCapsule(g,l.startX,l.startY,l.endX,l.endY,l.r);g.strokeStyle='rgba(35,49,39,.58)';g.lineWidth=2.7;g.stroke();g.strokeStyle='rgba(251,215,161,.86)';g.lineWidth=1.05;g.setLineDash([7,7]);g.lineDashOffset=-k*12;g.stroke();}
  else{boundary(g,q);g.strokeStyle='rgba(27,47,40,.74)';g.lineWidth=3.4;g.stroke();g.strokeStyle=q.shape==='wave-corridor'?'rgba(209,246,230,.93)':'rgba(255,218,173,.94)';g.lineWidth=1.2;g.setLineDash([8,5]);g.lineDashOffset=-k*8;g.stroke();}g.restore();stats.warningEdgeDraws++;recordWarning(e,q,k,true,time);return true;
 }
 function drawEffect(g,e,{front=false,time=0}={}){
  if(e?.type==='reed-warning'||e?.type==='ogre-warning'){if(!front)drawWarning(g,e,time);return true;}
  if(e?.type==='reed-release'||e?.type==='ogre-release'){
   if(!front)return true;const k=clamp(finite(e.t)/Math.max(.001,finite(e.duration,.3))),q=warningGeometry(e);g.save();g.globalAlpha*=1-k;g.strokeStyle='#d7f4dc';g.lineWidth=1.5;
   if(e.type==='reed-release')for(const l of q.lanes){const d=14+20*k;g.beginPath();g.moveTo(q.originX+Math.cos(l.angle)*8,q.originY+Math.sin(l.angle)*8-10);g.lineTo(q.originX+Math.cos(l.angle)*d,q.originY+Math.sin(l.angle)*d-10);g.stroke();}
   else{const px=-q.dirY,py=q.dirX,d=q.waveHalfWidth*.72;g.beginPath();g.moveTo(q.startX+px*d,q.startY+py*d-7);g.quadraticCurveTo(q.startX+q.dirX*10,q.startY+q.dirY*10-12,q.startX-px*d,q.startY-py*d-7);g.stroke();}g.restore();if(claim(e))stats.releaseCount++;return true;
  }
  if(e?.type==='ogre-slam'){
   const q=warningGeometry(e),k=clamp(finite(e.t)/Math.max(.001,finite(e.duration,.5))),fade=(1-k)**1.5;g.save();
   if(!front){boundary(g,q);g.fillStyle=`rgba(64,70,60,${fade*.24})`;g.fill();g.strokeStyle=`rgba(217,198,151,${fade*.76})`;g.lineWidth=1.8+2*(1-k);g.stroke();g.strokeStyle=`rgba(49,62,54,${fade*.85})`;g.lineWidth=1.7;const a=Math.atan2(q.endY-q.startY,q.endX-q.startX);for(let i=0;i<5;i++){const t=.28+i*.14,x=q.startX+(q.endX-q.startX)*t,y=q.startY+(q.endY-q.startY)*t;g.beginPath();g.moveTo(x,y);g.lineTo(x-Math.sin(a)*q.radius*.45,y+Math.cos(a)*q.radius*.45);g.lineTo(x-Math.sin(a)*q.radius*.62+Math.cos(a)*6,y+Math.cos(a)*q.radius*.62+Math.sin(a)*6);g.stroke();}}
   else{for(let i=0;i<9;i++){const a=i*2.399,d=8+(i%3)*9+18*k,x=q.endX+Math.cos(a)*d,y=q.endY+Math.sin(a)*d*.55-22*Math.sin(k*Math.PI)*(i%2+.5);g.fillStyle=`rgba(${i%2?'163,166,141':'87,106,92'},${fade*.85})`;g.beginPath();g.moveTo(x-3,y);g.lineTo(x+1,y-4);g.lineTo(x+4,y+1);g.lineTo(x-1,y+3);g.closePath();g.fill();}}g.restore();if(claim(e))stats.impactCount++;stats.lastImpact={effectId:e.id,enemyId:e.enemyId,attackSerial:e.attackSerial,...copyGeometry(q),eventTime:e.t||0,front};return true;
  }
  if(e?.type==='ogre-break'){
   if(!front)return true;const k=clamp(finite(e.t)/Math.max(.001,finite(e.duration,.4)));g.save();g.strokeStyle=`rgba(181,235,224,${(1-k)*.75})`;g.lineWidth=1.4;for(let i=0;i<4;i++){const a=i*TAU/4+.3,d=8+k*15;g.beginPath();g.moveTo(e.x+Math.cos(a)*d,e.y-57+Math.sin(a)*d*.6);g.lineTo(e.x+Math.cos(a)*(d+5),e.y-57+Math.sin(a)*(d+5)*.6);g.stroke();}g.restore();if(claim(e))stats.breakCount++;return true;
  }
  if(e?.type==='water-hit'){
   if(!front)return true;const k=clamp(finite(e.t)/Math.max(.001,finite(e.duration,.22)));g.save();g.strokeStyle=`rgba(227,249,221,${(1-k)*.8})`;g.lineWidth=1.5;for(let i=0;i<4;i++){const a=i*TAU/4+.4,d=3+k*13;g.beginPath();g.moveTo(e.x+Math.cos(a)*d,e.y-9+Math.sin(a)*d*.6);g.lineTo(e.x+Math.cos(a)*(d+4),e.y-9+Math.sin(a)*(d+4)*.6);g.stroke();}g.restore();return true;
  }return false;
 }
 function drawBossFloor(g,e,time=0){if(!isOgre(e)||e.hp<=0)return false;if(e.weakpointOpen){const k=clamp(finite(e.weakpointRemaining)/1.93);g.save();g.strokeStyle=`rgba(159,215,194,${.18+.18*k})`;g.lineWidth=1.1;for(let i=0;i<3;i++){g.beginPath();g.ellipse(e.x,e.y+2,29,8,0,i*TAU/3+.15,i*TAU/3+.85);g.stroke();}g.restore();stats.recoveryFrames++;}return true;}
 function drawBossFront(g,e){return isOgre(e);}
 function hud(e){
  if(!isOgre(e))return null;if(finite(e.spawnT)>0)return{phase:'arrival',label:'山涧守关 · 岩甲河妖现身',tone:'moss'};
  if(e.mode==='windup')return{phase:'windup',label:e.attackKind==='stone-slam'?'重臂蓄砸 · 横移避开，后半段清霜可破甲':'奔流蓄势 · 侧移离开发射走廊',tone:'danger'};
  if(e.mode==='slam')return{phase:'slam',label:'重臂落地 · 避开砸击区',tone:'danger'};
  if(e.weakpointOpen||e.armorState==='exposed')return{phase:'exposed',label:'胸核暴露 · 近身反击伤害×1.6',tone:'moss'};
  if(e.mode==='surge')return{phase:'surge',label:'奔流已出 · 侧移绕过横浪',tone:'danger'};
  if(e.mode==='recover')return{phase:'recover',label:'推浪收势 · 留意下一次抬臂',tone:'neutral'};
  return{phase:'chase',label:'岩甲护身×0.65 · 躲重砸后反击胸核',tone:'neutral'};
 }
 function reset(){seen.clear();seenOrder.length=0;for(const k of['enemyDraws','projectileDraws','warningDraws','warningEdgeDraws','releaseCount','impactCount','breakCount','exposedFrames','hitFrames','deathFrames','recoveryFrames','fallbacks'])stats[k]=0;stats.byEnemy={reed:0,riverOgre:0};stats.phaseFrames={};stats.poseFrames={};stats.warningCounts={reed:0,slam:0,surge:0};stats.lastEnemyPose=stats.lastWarning=stats.lastProjectile=stats.lastImpact=null;}
 function snapshot(){return{...stats,sourcePaths:{...stats.sourcePaths},atlasDimensions:stats.atlasDimensions?[...stats.atlasDimensions]:null,ogreAtlasDimensions:stats.ogreAtlasDimensions?[...stats.ogreAtlasDimensions]:null,byEnemy:{...stats.byEnemy},phaseFrames:{...stats.phaseFrames},poseFrames:{...stats.poseFrames},warningCounts:{...stats.warningCounts},lastEnemyPose:stats.lastEnemyPose?{...stats.lastEnemyPose,sourceRect:[...stats.lastEnemyPose.sourceRect],anchor:[...stats.lastEnemyPose.anchor]}:null,lastWarning:stats.lastWarning?copyGeometry(stats.lastWarning):null,lastProjectile:stats.lastProjectile?{...stats.lastProjectile}:null,lastImpact:stats.lastImpact?copyGeometry(stats.lastImpact):null};}
 return{ready,prepare,drawEnemy,drawDeath,drawProjectile,drawEffect,drawWarningEdge,drawBossFloor,drawBossFront,hud,snapshot,reset};
}

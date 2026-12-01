import { RAVINE_WORLD, RIVER_SECTIONS, RAVINE_BRIDGES, RAVINE_PROPS, riverEdges } from './ravine-map.js?v=f3-1';

// Original daylight stream/stone bridge painting. Geometry is shared with
// collision; the approved forest ground and prop atlas remain untouched.
const TAU=Math.PI*2;
function seeded(seed){let state=seed>>>0;return()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};}
function canvas(w,h){const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);return c;}
function path(g,points){g.beginPath();g.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)g.lineTo(points[i].x,points[i].y);g.closePath();}
function riverPoints(expand=0){return RIVER_SECTIONS.map(p=>({x:p.c-p.w-expand,y:p.y})).concat(RIVER_SECTIONS.slice().reverse().map(p=>({x:p.c+p.w+expand,y:p.y})));}
function ellipse(g,x,y,rx,ry,color,angle=0){g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,angle,0,TAU);g.fill();}
function bridgeAtY(y,pad=0){return RAVINE_BRIDGES.some(b=>y>b.y-pad&&y<b.y+b.h+pad);}
function hash(a,b=0){return((Math.sin(a*127.1+b*311.7)*43758.5453)%1+1)%1;}
const REEDS=Object.freeze([
 {id:'reeds-0',x:663,y:1115,h:49},{id:'reeds-1',x:915,y:1138,h:57},
 {id:'reeds-2',x:640,y:865,h:43},{id:'reeds-3',x:906,y:842,h:49},
 {id:'reeds-4',x:708,y:600,h:48},{id:'reeds-5',x:945,y:590,h:54},
 {id:'reeds-6',x:704,y:365,h:48},{id:'reeds-7',x:969,y:342,h:52},
 {id:'reeds-8',x:659,y:1390,h:53},{id:'reeds-9',x:920,y:1365,h:55}
]);
export function createRavineScene(){
 let floor=null,prepared=false,sourceGround=null,sourceAtlas=null,waterTexture=null,bridgeTexture=null,readyPromise=null;
 const layers=new Map(),items=[],foam=[];
 const stats={version:'F.3.1',ready:false,world:RAVINE_WORLD,staticFloorCanvases:0,smallOverlayCanvases:0,draws:0,overlayDraws:0,flowStrokes:0,lastTime:0,bridgeCount:RAVINE_BRIDGES.length,terrainShared:true,externalImages:2,textureReady:false,textureDimensions:{},textureBytes:138106,sourcePaths:['assets/ground/forest-ground.webp','assets/props/atlas.json','assets/props/atlas.webp','assets/ravine-f3-1/water-bed.webp','assets/ravine-f3-1/bridge-stone.webp']};
 function loadTexture(name){return new Promise((resolve,reject)=>{const image=new Image(),timer=setTimeout(()=>reject(Error('山涧纹理载入超时 '+name)),16000);image.onload=async()=>{try{if(image.decode)await image.decode();clearTimeout(timer);resolve(image);}catch(e){clearTimeout(timer);reject(e);}};image.onerror=()=>{clearTimeout(timer);reject(Error('山涧纹理读取失败 '+name));};image.src=new URL('./assets/ravine-f3-1/'+name,import.meta.url).href;});}
 function ready(){return readyPromise ||=Promise.all([loadTexture('water-bed.webp'),loadTexture('bridge-stone.webp')]).then(([water,bridge])=>{waterTexture=water;bridgeTexture=bridge;stats.textureReady=true;stats.textureDimensions={water:[water.width,water.height],bridge:[bridge.width,bridge.height]};return true;});}
 function rock(g,x,y,rx,ry,seed,wet=false){
  const f=sourceAtlas?.props?.frames?.get('rock');if(!f)return;const rnd=seeded(seed),h=ry*2.25,variant=seed%3;
  const crop=variant===1?[58,166,244,184]:variant===2?[211,287,128,74]:null;
  g.save();g.translate(x,y+ry*.4);g.rotate((rnd()-.5)*.67);if(rnd()>.5)g.scale(-1,1);g.globalAlpha=wet?.86:1;
  if(crop){const [cx,cy,cw,ch]=crop,scale=h/ch,w=cw*scale;g.beginPath();g.moveTo(-w*.47,-h*.55);g.lineTo(-w*.32,-h*.94);g.lineTo(w*.24,-h);g.lineTo(w*.48,-h*.62);g.lineTo(w*.49,-h*.12);g.lineTo(w*.16,1);g.lineTo(-w*.36,-h*.1);g.closePath();g.clip();g.drawImage(sourceAtlas.props.image,f.rect[0]+cx,f.rect[1]+cy,cw,ch,-w*.5,-h,w,h);}
  else{const scale=h/(f.alphaBounds?.[3]||f.rect[3]*.8);g.drawImage(sourceAtlas.props.image,...f.rect,-f.anchor[0]*scale,-f.anchor[1]*scale,f.rect[2]*scale,f.rect[3]*scale);}
  g.restore();
 }
 function paintWater(g){
  g.save();path(g,riverPoints());g.clip();
  // A genuinely painted creek bed replaces the original large vector pebbles.
  // Rotate the long atlas field to follow the stream, preserving its aspect.
  g.save();g.translate(1024,0);g.rotate(Math.PI/2);g.drawImage(waterTexture,0,0,1536,512);g.restore();
  const depth=g.createLinearGradient(620,0,970,0);depth.addColorStop(0,'rgba(18,54,50,.07)');depth.addColorStop(.3,'rgba(12,58,57,0)');depth.addColorStop(.64,'rgba(13,50,55,.14)');depth.addColorStop(1,'rgba(62,93,64,0)');g.fillStyle=depth;g.fillRect(520,0,520,RAVINE_WORLD);
  for(let y=0;y<RAVINE_WORLD;y+=5){const e=riverEdges(y);g.strokeStyle='rgba(10,42,39,.18)';g.lineWidth=13;g.beginPath();g.moveTo(e.left+4,y);g.lineTo(riverEdges(y+6).left+4,y+6);g.stroke();g.strokeStyle='rgba(183,212,171,.13)';g.lineWidth=1.2;g.beginPath();g.moveTo(e.right-1,y);g.lineTo(riverEdges(y+6).right-1,y+6);g.stroke();}
  g.restore();
 }
 function paintBanks(g){
  // Independent, uneven banks: two to four different fragments form a cluster,
  // then leave a real quiet stretch of wet moss/shore before the next group.
  // This avoids matching repeated rock beads down both sides of the creek.
  for(const side of [-1,1]){const rnd=seeded(side<0?0x8173:0x9A45);let y=-20+rnd()*70;while(y<RAVINE_WORLD){const count=2+Math.floor(rnd()*3);for(let j=0;j<count;j++){const yy=y+j*(12+rnd()*13);if(bridgeAtY(yy,19))continue;const e=riverEdges(yy),edge=side<0?e.left:e.right,ry=j===0?9+rnd()*7:5+rnd()*5;rock(g,edge+side*(5+rnd()*15),yy,ry*1.5,ry,Math.floor(rnd()*0xffffffff),true);}y+=81+rnd()*89;}}
  const rnd=seeded(0x7137);for(let i=0;i<108;i++){const y=rnd()*RAVINE_WORLD;if(bridgeAtY(y,32))continue;const e=riverEdges(y),side=i%2?-1:1,x=(side<0?e.left:e.right)+side*(10+rnd()*19);g.strokeStyle=i%3?'rgba(116,141,65,.32)':'rgba(180,186,97,.3)';g.lineWidth=.7;for(let k=0;k<3;k++){g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+side*(3+k),y-4-k*3,x+side*(6+k*2),y-7-k*4);g.stroke();}}
 }
 function paintBridge(g,b){
  const rnd=seeded(b.id==='lower-bridge'?0x980:0x470);
  g.save();ellipse(g,b.cx+6,b.y+b.h+12,b.w*.45,15,'rgba(13,42,38,.23)');
  // Front arch face uses the same rough painted stone as the walking surface.
  g.save();g.beginPath();g.moveTo(b.x,b.y+b.h-2);g.lineTo(b.x+b.w,b.y+b.h-2);g.lineTo(b.x+b.w-7,b.y+b.h+15);g.lineTo(b.x+4,b.y+b.h+15);g.closePath();g.clip();g.drawImage(bridgeTexture,0,170,1024,130,b.x,b.y+b.h-3,b.w,22);g.fillStyle='rgba(24,48,40,.44)';g.fillRect(b.x,b.y+b.h-3,b.w,24);g.restore();
  for(let i=0;i<3;i++){const x=b.x+50+i*(b.w-100)/2,y=b.y+b.h;g.save();g.beginPath();g.moveTo(x-22,y+14);g.lineTo(x-24,y+6);g.lineTo(x-17,y);g.lineTo(x-7,y-3);g.lineTo(x+7,y-4);g.lineTo(x+17,y);g.lineTo(x+23,y+7);g.lineTo(x+22,y+14);g.closePath();g.clip();g.save();g.translate(1024,0);g.rotate(Math.PI/2);g.drawImage(waterTexture,0,0,1536,512);g.restore();g.fillStyle='rgba(12,32,30,.29)';g.fillRect(x-26,y-7,53,23);g.restore();g.strokeStyle='rgba(37,55,42,.48)';g.lineWidth=1.4;g.beginPath();g.moveTo(x-24,y+5);g.lineTo(x-17,y-1);g.lineTo(x-7,y-4);g.lineTo(x+7,y-5);g.lineTo(x+18,y);g.lineTo(x+24,y+7);g.stroke();}
  // Texture exactly fills the walkable map rectangle, not a flat screen image.
  g.drawImage(bridgeTexture,0,0,bridgeTexture.width,bridgeTexture.height,b.x,b.y,b.w,b.h);
  const depth=g.createLinearGradient(0,b.y,0,b.y+b.h);depth.addColorStop(0,'rgba(24,49,37,.22)');depth.addColorStop(.22,'rgba(24,49,37,0)');depth.addColorStop(.68,'rgba(224,214,158,.02)');depth.addColorStop(1,'rgba(28,48,36,.14)');g.fillStyle=depth;g.fillRect(b.x,b.y,b.w,b.h);
  g.strokeStyle='rgba(203,205,163,.45)';g.lineWidth=1;g.beginPath();g.moveTo(b.x,b.y+b.h-1);g.lineTo(b.x+b.w,b.y+b.h-1);g.stroke();g.restore();
 }
 function paintApproach(g){
  const rnd=seeded(12640);for(const b of RAVINE_BRIDGES){for(const side of [-1,1])for(let i=0;i<4;i++){const x=(side<0?b.x:b.x+b.w)+side*(17+i*26),y=b.cy+Math.sin(i*.8)*7;rock(g,x,y,15+rnd()*7,9+rnd()*3,Math.floor(rnd()*0xffffffff));}}
 }
 function makeRail(b,front){
  const c=canvas(b.w+16,40),g=c.getContext('2d'),rnd=seeded(front?1271:675);g.translate(8,24);g.fillStyle='rgba(20,49,39,.18)';g.fillRect(1,3,b.w-2,6);
  for(let i=0;i<9;i++){const x=i*b.w/9+1,w=b.w/9-2,h=6+rnd()*2;g.save();g.beginPath();g.moveTo(x,-h);g.lineTo(x+w,-h-1);g.lineTo(x+w,4);g.lineTo(x,5);g.closePath();g.clip();g.drawImage(bridgeTexture,Math.floor(rnd()*700),Math.floor(rnd()*220),240,100,x,-h-2,w,15);g.fillStyle=front?'rgba(36,63,45,.22)':'rgba(31,54,42,.14)';g.fillRect(x,-h-2,w,20);g.restore();g.strokeStyle='rgba(188,193,150,.65)';g.lineWidth=1;g.beginPath();g.moveTo(x,-h-1);g.lineTo(x+w,-h-2);g.stroke();}
  // Worn low piers, textured rather than pale rectangular repeated UI blocks.
  for(const t of [0,.25,.51,.76,1]){const x=2+(b.w-8)*t;g.save();g.beginPath();g.moveTo(x-3,-16);g.lineTo(x+5,-17);g.lineTo(x+6,4);g.lineTo(x-4,4);g.closePath();g.clip();g.drawImage(bridgeTexture,80+Math.floor(rnd()*600),80,180,220,x-4,-18,12,24);g.fillStyle='rgba(35,64,44,.19)';g.fillRect(x+1,-18,7,23);g.restore();g.strokeStyle='#b6bc93';g.lineWidth=1.1;g.beginPath();g.moveTo(x-3,-16);g.lineTo(x+5,-17);g.stroke();ellipse(g,x+1,2,5,2,'rgba(95,121,57,.45)');}
  return{canvas:c,dx:-8,dy:-24};
 }
 function makeReeds(o){
  const c=canvas(100,o.h+23),g=c.getContext('2d'),rnd=seeded(450+o.x+o.y),baseX=50,baseY=o.h+10;
  ellipse(g,baseX+6,baseY+2,28,5,'rgba(16,46,32,.2)');
  for(let i=0;i<13;i++){const x=baseX+(rnd()-.5)*42,h=o.h*(.4+rnd()*.6),bend=(rnd()-.5)*20;g.strokeStyle=['#526b39','#6c8545','#829b51','#a4b766'][i%4];g.lineWidth=i%4===0?1.2:.8;g.beginPath();g.moveTo(x,baseY);g.quadraticCurveTo(x+bend*.7,baseY-h*.5,x+bend,baseY-h);g.stroke();
   g.fillStyle=i%3?'#90a250':'#b5bf7e';g.beginPath();g.moveTo(x+bend*.3,baseY-h*.25);g.quadraticCurveTo(x+bend-9,baseY-h*.62,x+bend-12,baseY-h*.68);g.quadraticCurveTo(x+bend-7,baseY-h*.38,x+bend*.3,baseY-h*.25);g.fill();
   if(i%3===0){g.strokeStyle='#a9b892';g.lineWidth=1.8;g.beginPath();g.moveTo(x+bend,baseY-h);g.lineTo(x+bend*.95,baseY-h+7);g.stroke();}}
  return{canvas:c,dx:-50,dy:-baseY};
 }
 function prepare({ground,atlas}={}){
  if(prepared&&ground===sourceGround&&atlas===sourceAtlas)return true;if(!ground?.width||!atlas?.props||!waterTexture||!bridgeTexture)return false;
  sourceGround=ground;sourceAtlas=atlas;floor=canvas(RAVINE_WORLD,RAVINE_WORLD);const g=floor.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(ground,0,0,RAVINE_WORLD,RAVINE_WORLD);
  // Cooler ground close to the river gives a second authored location without
  // recolouring the hero, the approved VFX, or the first chapter's source art.
  const moist=g.createLinearGradient(520,0,1050,0);moist.addColorStop(0,'rgba(54,87,67,0)');moist.addColorStop(.5,'rgba(41,91,80,.085)');moist.addColorStop(1,'rgba(54,87,67,0)');g.fillStyle=moist;g.fillRect(450,0,650,RAVINE_WORLD);
  paintWater(g);paintBanks(g);paintApproach(g);for(const bridge of RAVINE_BRIDGES)paintBridge(g,bridge);
  layers.clear();items.length=0;foam.length=0;
  for(const bridge of RAVINE_BRIDGES)for(const front of [false,true]){const id=bridge.id+(front?'-front':'-rear');layers.set(id,makeRail(bridge,front));items.push({id,x:bridge.x,y:front?bridge.y+bridge.h-5:bridge.y+9,kind:'rail',front,h:22,w:bridge.w});}
  for(const o of REEDS){layers.set(o.id,makeReeds(o));items.push({...o,kind:'reeds',w:80});}
  const rnd=seeded(1936);for(let i=0;i<52;i++){const y=rnd()*RAVINE_WORLD,e=riverEdges(y);if(bridgeAtY(y,15))continue;foam.push({x:e.left+13+rnd()*(e.right-e.left-26),y,width:4+rnd()*11,phase:rnd()*TAU,speed:3+rnd()*5,alpha:.10+rnd()*.07});}
  prepared=true;stats.ready=true;stats.staticFloorCanvases=1;stats.smallOverlayCanvases=layers.size;return true;
 }
 function drawGround(g,time=0){if(!prepared)return false;g.drawImage(floor,0,0);g.save();g.lineCap='round';g.lineWidth=.65;let strokes=0;
  for(const f of foam){const y=f.y+Math.sin(time*.27+f.phase)*7;if(bridgeAtY(y,6))continue;const e=riverEdges(y),x=Math.max(e.left+10,Math.min(e.right-10,f.x+Math.sin(time*.5+f.phase)*2));g.strokeStyle=`rgba(212,232,202,${f.alpha*(.55+.45*Math.sin(time*.8+f.phase)**2)})`;g.beginPath();g.moveTo(x-f.width*.5,y);g.quadraticCurveTo(x,y-1.4,x+f.width*.5,y+.1);g.stroke();strokes++;}g.restore();stats.draws++;stats.flowStrokes=strokes;stats.lastTime=time;return true;}
 function objects(){return items;}
 function drawObject(g,o,time=0){const l=layers.get(o.id);if(!l)return false;g.save();g.translate(o.x,o.y);if(o.kind==='reeds')g.transform(1,0,Math.sin(time*.7+o.x)*.008,1,0,0);g.drawImage(l.canvas,l.dx,l.dy);g.restore();stats.overlayDraws++;return true;}
 function markOcclusion(player,o){if(o.kind!=='reeds')return false;return player.y<o.y&&player.y>o.y-o.h&&Math.abs(player.x-o.x)<19;}
 return{get ready(){return ready();},prepare,drawGround,objects,drawObject,markOcclusion,snapshot:()=>({...stats,sourcePaths:[...stats.sourcePaths],bridgeRects:RAVINE_BRIDGES.map(b=>({...b})),overlayObjects:items.map(o=>({id:o.id,x:o.x,y:o.y,kind:o.kind})),newNetworkImages:2}),reset:()=>{stats.draws=stats.overlayDraws=stats.flowStrokes=0;}};
}

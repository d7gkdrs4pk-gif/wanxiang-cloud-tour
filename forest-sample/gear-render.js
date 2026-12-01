// F.3.1 original torso-bound armour, equipment icons and small potion feedback.
// Flowcoat reuses authored pose masks with a cropped cool-silver material cache.
// Simulation owns all inventory, health, timers and equipment selection.
const POSES={"idle-front":{"sheet":"hero","surface":"front","chest":[[202,112],[238,112],[243,151],[195,151]],"shoulders":[[[181,100],[201,104],[197,121],[171,131]],[[241,106],[257,112],[267,132],[245,125]]],"torsoCenter":[219.5,131.5]},"idle-back":{"sheet":"hero","surface":"back","chest":[[159,125],[202,123],[214,153],[153,153]],"shoulders":[[[137,105],[156,111],[154,128],[128,139]],[[211,108],[228,116],[234,139],[214,132]]],"torsoCenter":[182.0,138.5]},"idle-left":{"sheet":"hero","surface":"left","chest":[[170,107],[193,119],[193,151],[161,150]],"shoulders":[[[183,106],[207,116],[221,138],[192,129]]],"torsoCenter":[179.25,131.75]},"idle-right":{"sheet":"hero","surface":"right","chest":[[168,111],[191,107],[197,150],[167,151]],"shoulders":[[[144,108],[169,105],[168,129],[129,140]]],"torsoCenter":[180.75,129.75]},"walk-front":{"sheet":"hero","surface":"front","chest":[[202,110],[239,112],[243,150],[197,151]],"shoulders":[[[182,98],[202,103],[197,121],[170,131]],[[241,104],[263,116],[274,137],[245,128]]],"torsoCenter":[220.25,130.75]},"walk-back":{"sheet":"hero","surface":"back","chest":[[159,130],[208,126],[218,161],[153,162]],"shoulders":[[[135,114],[157,117],[154,138],[121,148]],[[211,112],[233,124],[241,146],[216,140]]],"torsoCenter":[184.5,144.75]},"walk-left":{"sheet":"hero","surface":"left","chest":[[165,112],[187,121],[184,152],[155,148]],"shoulders":[[[184,108],[209,123],[220,143],[187,135]]],"torsoCenter":[172.75,133.25]},"walk-right":{"sheet":"hero","surface":"right","chest":[[161,115],[182,112],[183,151],[153,153]],"shoulders":[[[136,111],[160,111],[159,136],[123,145]]],"torsoCenter":[169.75,132.75]},"attack-front":{"sheet":"hero","surface":"front","chest":[[218,119],[241,133],[250,161],[201,162]],"shoulders":[[[190,115],[217,122],[215,139],[184,137]],[[246,131],[266,143],[276,159],[251,151]]],"torsoCenter":[227.5,143.75]},"attack-back":{"sheet":"hero","surface":"back","chest":[[160,136],[199,128],[210,165],[153,166]],"shoulders":[[[132,124],[158,124],[156,145],[115,149]],[[205,121],[229,111],[242,124],[214,139]]],"torsoCenter":[180.5,148.75]},"attack-left":{"sheet":"hero","surface":"left","chest":[[170,124],[189,134],[192,165],[167,163]],"shoulders":[[[190,123],[224,139],[233,156],[197,146]]],"torsoCenter":[179.5,146.5]},"attack-right":{"sheet":"hero","surface":"right","chest":[[173,126],[194,120],[194,163],[163,164]],"shoulders":[[[150,125],[174,126],[167,145],[136,153]]],"torsoCenter":[181.0,143.25]},"walk-opposite-front":{"sheet":"heroExtra","surface":"front","chest":[[219,142],[265,143],[274,195],[209,196]],"shoulders":[[[193,128],[220,135],[213,158],[171,174]],[[270,136],[296,149],[312,174],[274,165]]],"torsoCenter":[241.75,169.0]},"walk-opposite-back":{"sheet":"heroExtra","surface":"back","chest":[[191,157],[247,149],[259,199],[182,198]],"shoulders":[[[160,135],[188,139],[186,166],[148,178]],[[255,133],[282,145],[292,173],[258,164]]],"torsoCenter":[219.75,175.75]},"walk-opposite-left":{"sheet":"heroExtra","surface":"left","chest":[[204,133],[227,146],[230,196],[192,193]],"shoulders":[[[225,131],[260,148],[280,173],[231,165]]],"torsoCenter":[213.25,167.0]},"walk-opposite-right":{"sheet":"heroExtra","surface":"right","chest":[[236,137],[263,132],[265,196],[226,195]],"shoulders":[[[196,137],[232,132],[225,164],[181,179]]],"torsoCenter":[247.5,165.0]},"windup-front":{"sheet":"heroExtra","surface":"front","chest":[[225,159],[269,166],[271,210],[207,211]],"shoulders":[[[190,144],[224,154],[216,176],[180,170]],[[272,165],[291,180],[305,197],[275,190]]],"torsoCenter":[243.0,186.5]},"windup-back":{"sheet":"heroExtra","surface":"back","chest":[[196,173],[251,156],[263,213],[182,210]],"shoulders":[[[168,161],[195,161],[192,189],[151,195]],[[256,148],[279,131],[290,148],[261,175]]],"torsoCenter":[223.0,188.0]},"windup-left":{"sheet":"heroExtra","surface":"back","chest":[[208,169],[259,178],[264,216],[188,213]],"shoulders":[[[183,151],[208,159],[204,186],[166,188]],[[263,162],[292,172],[312,195],[269,188]]],"torsoCenter":[229.75,194.0]},"windup-right":{"sheet":"heroExtra","surface":"right","chest":[[221,159],[251,168],[254,210],[213,209]],"shoulders":[[[185,149],[220,154],[214,181],[174,182]]],"torsoCenter":[234.75,186.5]},"release-front":{"sheet":"heroCombat","surface":"front","chest":[[220,151],[268,150],[273,203],[207,204]],"shoulders":[[[192,136],[219,143],[212,167],[174,167]],[[273,145],[292,160],[307,181],[276,173]]],"torsoCenter":[242.0,177.0]},"release-back":{"sheet":"heroCombat","surface":"back","chest":[[192,165],[248,151],[260,208],[181,207]],"shoulders":[[[163,148],[190,151],[187,178],[151,184]],[[254,140],[283,131],[298,150],[258,171]]],"torsoCenter":[220.25,182.75]},"release-left":{"sheet":"heroCombat","surface":"left","chest":[[215,145],[242,158],[247,200],[207,199]],"shoulders":[[[243,137],[278,153],[294,175],[248,171]]],"torsoCenter":[227.75,175.5]},"release-right":{"sheet":"heroCombat","surface":"right","chest":[[213,152],[241,146],[249,201],[207,201]],"shoulders":[[[181,145],[211,144],[209,173],[169,184]]],"torsoCenter":[227.5,175.0]},"followthrough-front":{"sheet":"heroCombat","surface":"front","chest":[[220,151],[267,155],[274,206],[209,207]],"shoulders":[[[192,139],[219,146],[212,172],[172,177]],[[273,149],[296,163],[309,185],[275,177]]],"torsoCenter":[242.5,179.75]},"followthrough-back":{"sheet":"heroCombat","surface":"back","chest":[[194,170],[249,166],[263,211],[184,213]],"shoulders":[[[164,151],[192,157],[189,183],[152,189]],[[256,151],[281,162],[293,187],[259,180]]],"torsoCenter":[222.5,190.0]},"followthrough-left":{"sheet":"heroCombat","surface":"left","chest":[[210,153],[236,164],[242,207],[205,204]],"shoulders":[[[240,151],[274,167],[290,188],[244,181]]],"torsoCenter":[223.25,182.0]},"followthrough-right":{"sheet":"heroCombat","surface":"right","chest":[[211,154],[241,147],[249,203],[207,204]],"shoulders":[[[182,146],[210,146],[207,176],[165,188]]],"torsoCenter":[227.0,177.0]}};
const TAU=Math.PI*2,CACHE_DPR=2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
function polygon(g,points){g.beginPath();g.moveTo(...points[0]);for(let i=1;i<points.length;i++)g.lineTo(...points[i]);g.closePath();}
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
function bounds(points){const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);return[Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)];}
function paintPlate(g,points,{back=false,shoulder=false,strokeScale=1}={}){
 const [x,y,w,h]=bounds(points),shade=g.createLinearGradient(x,y,x+w,y+h*.36);
 shade.addColorStop(0,back?'#769184':'#9cb6a0');shade.addColorStop(.27,back?'#4a7565':'#6f9d86');shade.addColorStop(.60,back?'#305745':'#3b735b');shade.addColorStop(1,'#1e3e35');
 g.save();polygon(g,points);g.fillStyle=shade;g.fill();g.clip();
 // Broad overlapping bamboo lamellae: each has a lit top lip and a shaded
 // lower bevel. A few clear facets survive normal 62px mobile viewing.
 const rows=shoulder?2:3;
 for(let i=1;i<rows;i++){
  const t=i/rows,l=mix(points[0],points[3],t),r=mix(points[1],points[2],t);
  g.strokeStyle='rgba(9,30,24,.65)';g.lineWidth=3.8*strokeScale;g.beginPath();g.moveTo(l[0],l[1]+1.7);g.quadraticCurveTo((l[0]+r[0])/2,(l[1]+r[1])/2+3,r[0],r[1]+1.7);g.stroke();
  g.strokeStyle='rgba(191,211,167,.68)';g.lineWidth=1.7*strokeScale;g.beginPath();g.moveTo(l[0],l[1]);g.quadraticCurveTo((l[0]+r[0])/2,(l[1]+r[1])/2+1.5,r[0],r[1]);g.stroke();
 }
 if(!shoulder){
  const top=mix(points[0],points[1],.48),bottom=mix(points[3],points[2],.48);
  g.strokeStyle='rgba(16,42,33,.42)';g.lineWidth=2*strokeScale;g.beginPath();g.moveTo(...top);g.lineTo(...bottom);g.stroke();
  const glint=g.createLinearGradient(x,y,x+w,y+h);glint.addColorStop(0,'rgba(231,234,187,.28)');glint.addColorStop(.45,'rgba(231,234,187,0)');g.fillStyle=glint;g.fillRect(x,y,w,h);
 }
 g.restore();g.strokeStyle='#2c3d2e';g.lineWidth=3.2*strokeScale;g.lineJoin='round';polygon(g,points);g.stroke();
 // Binding is deliberately muted gold, not a glowing shield outline.
 g.strokeStyle='#ad9c69';g.lineWidth=1.8*strokeScale;g.beginPath();g.moveTo(...points[0]);g.lineTo(...points[1]);g.lineTo(...points[2]);g.stroke();
 for(const t of [.16,.84]){const p=mix(points[0],points[1],t);g.fillStyle='#d8c58d';g.beginPath();g.arc(p[0],p[1]+3*strokeScale,1.7*strokeScale,0,TAU);g.fill();}
}
export function createGearRenderer(){
 const cache=new WeakMap(),flowCache=new WeakMap(),icons=new Map(),seenEvents=new Set(),eventOrder=[];
 const stats={version:'F.3.1',ready:false,poseCount:0,armorCanvases:0,flowcoatCanvases:0,flowcoatCachePixels:0,iconCanvases:0,armorLayers:0,clothLayers:0,fallbacks:0,byFrame:{},dropDraws:0,potionUses:0,effectRearFrames:0,effectFrontFrames:0,lastArmor:null,lastDrop:null,lastPotion:null,canonicalCacheDPR:CACHE_DPR};
 function buildArmor(a,f,m){
  let map=cache.get(a.image);if(!map){map=new Map();cache.set(a.image,map);}if(map.has(f.name))return map.get(f.name);
  const [sx,sy,w,h]=f.rect,source=document.createElement('canvas');source.width=w;source.height=h;const g=source.getContext('2d',{willReadFrequently:true});
  for(const p of m.shoulders)paintPlate(g,p,{back:m.surface==='back',shoulder:true});paintPlate(g,m.chest,{back:m.surface==='back'});
  const painted=g.getImageData(0,0,w,h),mask=document.createElement('canvas');mask.width=w;mask.height=h;const mg=mask.getContext('2d',{willReadFrequently:true});mg.drawImage(a.image,sx,sy,w,h,0,0,w,h);const original=mg.getImageData(0,0,w,h).data;
  for(let i=0;i<original.length;i+=4){
   if(original[i+3]<110)painted.data[i+3]=0;
   else if(painted.data[i+3]){
    // Preserve underlying garment's broad light/shadow variation, keeping
    // contact with the authored body instead of pasting an unlit green tile.
    const luminance=(original[i]*.2126+original[i+1]*.7152+original[i+2]*.0722)/255,light=.70+.40*luminance;
    for(let c=0;c<3;c++)painted.data[i+c]=Math.round(clamp(painted.data[i+c]*light,0,255));
    painted.data[i+3]=Math.round(painted.data[i+3]*original[i+3]/255);
   }
  }
  g.putImageData(painted,0,0);const s=62/a.meta.referenceHeight,c=document.createElement('canvas');c.width=Math.ceil(w*s*CACHE_DPR);c.height=Math.ceil(h*s*CACHE_DPR);const cg=c.getContext('2d');cg.imageSmoothingEnabled=true;cg.imageSmoothingQuality='high';cg.drawImage(source,0,0,c.width,c.height);
  const value={canvas:c,w,h};map.set(f.name,value);stats.poseCount++;stats.armorCanvases++;return value;
 }
 // Preserve the original bamboo path byte-for-byte. The new material uses
 // tightly cropped alpha bounds, adding only small torso-sized cache surfaces.
 function coolMaterial(g,w,h){
  const image=g.getImageData(0,0,w,h),p=image.data;
  for(let i=0;i<p.length;i+=4){if(!p[i+3])continue;const r=p[i],gr=p[i+1],b=p[i+2];
   if(r>gr*.98&&r>b*1.2){const l=r*.2126+gr*.7152+b*.0722;p[i]=Math.min(255,Math.round(l*1.04));p[i+1]=Math.min(255,Math.round(l*1.10));p[i+2]=Math.min(255,Math.round(l*1.14));}
   else{p[i]=Math.min(255,Math.round(r*.80+gr*.08));p[i+1]=Math.min(255,Math.round(gr*.75+b*.21));p[i+2]=Math.min(255,Math.round(gr*.86+b*.18));}
  }g.putImageData(image,0,0);
 }
 function buildFlowArmor(a,f,base,m){
  let map=flowCache.get(a.image);if(!map){map=new Map();flowCache.set(a.image,map);}if(map.has(f.name))return map.get(f.name);
  const b=base.canvas,bg=b.getContext('2d',{willReadFrequently:true}),pixels=bg.getImageData(0,0,b.width,b.height).data;
  let x0=b.width,y0=b.height,x1=-1,y1=-1;
  for(let y=0;y<b.height;y++)for(let x=0;x<b.width;x++)if(pixels[(y*b.width+x)*4+3]){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
  if(x1<x0||y1<y0)throw Error('Missing torso material mask: '+f.name);
  x0=Math.max(0,x0-1);y0=Math.max(0,y0-1);x1=Math.min(b.width-1,x1+1);y1=Math.min(b.height-1,y1+1);
  const w=x1-x0+1,h=y1-y0+1,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(b,x0,y0,w,h,0,0,w,h);coolMaterial(g,w,h);
  const sx=b.width/base.w,sy=b.height/base.h,cx=m.torsoCenter[0]*sx-x0,cy=m.torsoCenter[1]*sy-y0,unit=62/a.meta.referenceHeight*CACHE_DPR;
  g.save();g.globalCompositeOperation='source-atop';g.strokeStyle='rgba(215,239,241,.76)';g.lineWidth=.58*unit;g.lineCap='round';const span=m.surface==='left'||m.surface==='right'?1.9:3.0;
  for(let i=-1;i<=1;i++){const y=cy+i*1.7*unit;g.beginPath();g.moveTo(cx-span*unit,y);g.bezierCurveTo(cx-span*.4*unit,y-1.1*unit,cx+span*.4*unit,y+1.1*unit,cx+span*unit,y);g.stroke();}g.restore();
  const value={canvas:c,x:x0/sx,y:y0/sy,w:w/sx,h:h/sy};map.set(f.name,value);stats.armorCanvases++;stats.flowcoatCanvases++;stats.flowcoatCachePixels+=w*h;return value;
 }
 function icon(id){
  if(icons.has(id))return icons.get(id);if(!['cloth','bamboo','flowcoat','potion'].includes(id))return null;
  if(id==='flowcoat'){const base=icon('bamboo'),c=document.createElement('canvas');c.width=c.height=192;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(base,0,0);coolMaterial(g,192,192);g.save();g.scale(3,3);g.globalCompositeOperation='source-atop';g.fillStyle='#537d88';g.beginPath();g.moveTo(29,25);g.lineTo(35,25);g.lineTo(36,32);g.lineTo(32,35);g.lineTo(28,32);g.closePath();g.fill();g.strokeStyle='#d1edf0';g.lineWidth=.65;for(let i=0;i<3;i++){const y=27+i*2;g.beginPath();g.moveTo(29.6,y);g.bezierCurveTo(31,y-1,33,y+1,34.4,y);g.stroke();}g.restore();icons.set(id,c);stats.iconCanvases=icons.size;return c;}
  const c=document.createElement('canvas');c.width=c.height=192;const g=c.getContext('2d');g.scale(3,3);
  if(id==='potion'){
   g.fillStyle='rgba(7,24,18,.18)';g.beginPath();g.ellipse(32,56,16,4,0,0,TAU);g.fill();
   const body=g.createLinearGradient(16,25,47,45);body.addColorStop(0,'#f2e7bc');body.addColorStop(.20,'#d6d4b2');body.addColorStop(.55,'#a1b7a5');body.addColorStop(1,'#4d7363');
   g.fillStyle=body;g.strokeStyle='#2d4b3b';g.lineWidth=1.1;g.beginPath();g.moveTo(26,19);g.lineTo(26,24);g.bezierCurveTo(21,28,16,31,17,40);g.lineTo(18,49);g.quadraticCurveTo(21,55,32,56);g.quadraticCurveTo(44,55,46,49);g.lineTo(47,40);g.bezierCurveTo(48,31,43,28,38,24);g.lineTo(38,19);g.closePath();g.fill();g.stroke();
   const amber=g.createLinearGradient(25,32,40,48);amber.addColorStop(0,'#d7ad62');amber.addColorStop(.55,'#ac8140');amber.addColorStop(1,'#6f683c');g.fillStyle=amber;g.beginPath();g.moveTo(23,36);g.quadraticCurveTo(32,33,41,36);g.lineTo(41,47);g.quadraticCurveTo(32,52,23,47);g.closePath();g.fill();
   g.strokeStyle='rgba(254,250,219,.7)';g.lineWidth=2.1;g.lineCap='round';g.beginPath();g.moveTo(22,33);g.quadraticCurveTo(19,40,22,47);g.stroke();
   g.fillStyle='#758d70';g.strokeStyle='#365340';g.lineWidth=.8;g.beginPath();g.ellipse(32,19,6.3,2.1,0,0,TAU);g.fill();g.stroke();g.fillRect(26,16,12,3);g.fillStyle='#b0b48b';g.beginPath();g.ellipse(32,16,6.3,2.1,0,0,TAU);g.fill();g.stroke();
   g.strokeStyle='#8b4939';g.lineWidth=1.7;g.beginPath();g.moveTo(26,24);g.quadraticCurveTo(32,27,39,23);g.moveTo(35,25);g.bezierCurveTo(49,22,46,34,35,27);g.bezierCurveTo(29,20,24,28,35,27);g.moveTo(36,27);g.lineTo(42,35);g.moveTo(35,27);g.lineTo(33,34);g.stroke();
   g.fillStyle='#efe7c5';g.beginPath();g.moveTo(29,36);g.lineTo(36,36);g.lineTo(37,44);g.lineTo(29,45);g.closePath();g.fill();g.strokeStyle='#64825f';g.lineWidth=.8;g.beginPath();g.moveTo(33,38);g.lineTo(33,43);g.moveTo(30,40);g.lineTo(35,40);g.stroke();
  }else{
   g.fillStyle='rgba(7,24,18,.18)';g.beginPath();g.ellipse(32,56,20,4,0,0,TAU);g.fill();
   if(id==='cloth'){
    const fill=g.createLinearGradient(15,12,49,52);fill.addColorStop(0,'#e6ddbb');fill.addColorStop(.5,'#b9b69e');fill.addColorStop(1,'#6d8071');g.fillStyle=fill;g.strokeStyle='#536853';g.lineWidth=1.1;g.beginPath();g.moveTo(25,12);g.lineTo(16,16);g.lineTo(8,28);g.lineTo(19,35);g.lineTo(23,29);g.lineTo(22,53);g.quadraticCurveTo(32,57,43,52);g.lineTo(42,29);g.lineTo(47,35);g.lineTo(57,28);g.lineTo(48,16);g.lineTo(39,12);g.lineTo(32,23);g.closePath();g.fill();g.stroke();g.strokeStyle='#f0e9ce';g.lineWidth=2;g.beginPath();g.moveTo(25,12);g.lineTo(32,24);g.lineTo(39,12);g.stroke();g.strokeStyle='#826651';g.lineWidth=4;g.beginPath();g.moveTo(23,40);g.lineTo(42,40);g.stroke();g.lineWidth=1;g.strokeStyle='#e0c98c';g.beginPath();g.moveTo(24,39);g.lineTo(41,39);g.stroke();
   }else{
    paintPlate(g,[[22,17],[42,17],[45,51],[19,51]],{strokeScale:.35});paintPlate(g,[[13,14],[24,17],[22,29],[6,27]],{shoulder:true,strokeScale:.35});paintPlate(g,[[42,17],[51,14],[58,27],[44,29]],{shoulder:true,strokeScale:.35});
    g.strokeStyle='#405440';g.lineWidth=4;g.beginPath();g.moveTo(24,17);g.lineTo(27,10);g.moveTo(40,17);g.lineTo(37,10);g.stroke();g.strokeStyle='#baa879';g.lineWidth=1;g.stroke();
    g.fillStyle='#d5bf7b';g.beginPath();g.moveTo(29,25);g.lineTo(35,25);g.lineTo(36,32);g.lineTo(32,35);g.lineTo(28,32);g.closePath();g.fill();g.strokeStyle='#477457';g.lineWidth=1;g.beginPath();g.moveTo(32,27);g.lineTo(32,32);g.stroke();
   }
  }
  icons.set(id,c);stats.iconCanvases=icons.size;return c;
 }
 function prepare(atlas={}){
  for(const id of ['cloth','bamboo','flowcoat','potion'])icon(id);
  for(const[sheet,a]of Object.entries(atlas)){
   if(!a?.frames||!a.meta?.referenceHeight)continue;
   for(const f of a.frames.values()){const m=POSES[f.name];if(m&&m.sheet===sheet){const base=buildArmor(a,f,m);buildFlowArmor(a,f,base,m);}}
  }
  stats.ready=stats.poseCount===28&&stats.flowcoatCanvases===28;return stats.ready;
 }
 function drawArmorLocal(g,l,armorId='cloth',{track=true,footX=0,footY=0}={}){
  const f=l?.f,a=l?.a,m=f&&POSES[f.name],id=armorId==='flowcoat'?'flowcoat':armorId==='bamboo'?'bamboo':'cloth',active=id!=='cloth';
  if(!f||!a||!m){if(track)stats.fallbacks++;return false;}
  const s=l.s||62/a.meta.referenceHeight,cx=(m.torsoCenter[0]-f.anchor[0])*s,cy=(m.torsoCenter[1]-f.anchor[1])*s;
  if(active){const base=cache.get(a.image)?.get(f.name)||buildArmor(a,f,m);if(id==='flowcoat'){const c=buildFlowArmor(a,f,base,m);g.drawImage(c.canvas,(c.x-f.anchor[0])*s,(c.y-f.anchor[1])*s,c.w*s,c.h*s);}else g.drawImage(base.canvas,-f.anchor[0]*s,-f.anchor[1]*s,base.w*s,base.h*s);}
  if(track){
   stats[active?'armorLayers':'clothLayers']++;stats.byFrame[f.name]=(stats.byFrame[f.name]||0)+1;
   const cr=Math.cos(l.rotate||0),sr=Math.sin(l.rotate||0);stats.lastArmor={armorId:id,active,frameName:f.name,surface:m.surface,footX,footY,sourceTorsoCenter:[...m.torsoCenter],localTorsoCenter:[cx,cy],worldTorsoCenter:[footX+(l.x||0)+cx*cr-cy*sr,footY+(l.y||0)+cx*sr+cy*cr],layerX:l.x||0,layerY:l.y||0,alpha:l.alpha??1,bodyOverlayBeforeSword:true};
  }
  return true;
 }
 function drawIcon(g,id,{x=0,y=0,size=64}={}){const c=icon(id);if(!c)return false;g.drawImage(c,x,y,size,size);return true;}
 function drawDrop(g,d,time=0){
  if(d?.type!=='potion')return false;const bob=Math.sin(time*2.8+(d.id||0))*.9;
  g.save();g.translate(d.x,d.y);g.fillStyle='rgba(16,35,23,.26)';g.beginPath();g.ellipse(0,1.8,8,2.8,0,0,TAU);g.fill();
  // Ground attachment stays fixed; only the small bottle bobs above it.
  drawIcon(g,'potion',{x:-13,y:-24+bob,size:26});g.restore();stats.dropDraws++;stats.lastDrop={id:d.id,footX:d.x,footY:d.y,drawX:d.x,drawY:d.y+bob,shadowY:d.y+1.8};return true;
 }
 function drawEffect(g,e,{front=false,time=0,player=null}={}){
  if(e?.type!=='potion-use')return false;
  if(!seenEvents.has(e.id)){seenEvents.add(e.id);eventOrder.push(e.id);if(eventOrder.length>128)seenEvents.delete(eventOrder.shift());stats.potionUses++;}
  const k=clamp((e.t||0)/(e.duration||.7)),fade=Math.sin(Math.PI*k),p=player||e;g.save();g.translate(p.x,p.y);
  if(!front){stats.effectRearFrames++;g.strokeStyle=`rgba(169,216,158,${fade*.65})`;g.lineWidth=1.2;g.beginPath();g.ellipse(0,1,12+11*k,3.5+3*k,0,0,TAU);g.stroke();}
  else{
   stats.effectFrontFrames++;
   for(let i=0;i<3;i++){const a=i*2.1+k*.8,x=Math.cos(a)*(9+4*k),y=-13-19*k+Math.sin(a)*5;g.save();g.translate(x,y);g.rotate(a*.4);g.fillStyle=`rgba(198,226,156,${fade*.82})`;g.beginPath();g.moveTo(-2.4,0);g.quadraticCurveTo(0,-4,2.7,-.5);g.quadraticCurveTo(.4,3,-2.4,0);g.fill();g.restore();}
  }
  g.restore();stats.lastPotion={eventId:e.id,front,footX:p.x,footY:p.y,eventFootX:e.x,eventFootY:e.y,amount:e.healed??e.amount??e.heal??null,age:e.t??0};return true;
 }
 function reset(){stats.armorLayers=stats.clothLayers=stats.fallbacks=stats.dropDraws=stats.potionUses=stats.effectRearFrames=stats.effectFrontFrames=0;stats.byFrame={};stats.lastArmor=stats.lastDrop=stats.lastPotion=null;seenEvents.clear();eventOrder.length=0;}
 return{prepare,drawArmorLocal,drawIcon,drawDrop,drawEffect,reset,snapshot:()=>({...stats,byFrame:{...stats.byFrame},lastArmor:stats.lastArmor?{...stats.lastArmor,sourceTorsoCenter:[...stats.lastArmor.sourceTorsoCenter],localTorsoCenter:[...stats.lastArmor.localTorsoCenter],worldTorsoCenter:[...stats.lastArmor.worldTorsoCenter]}:null,lastDrop:stats.lastDrop?{...stats.lastDrop}:null,lastPotion:stats.lastPotion?{...stats.lastPotion}:null})};
}

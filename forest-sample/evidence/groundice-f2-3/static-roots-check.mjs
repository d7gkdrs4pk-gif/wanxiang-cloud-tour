// QA-only transform recorder. It records actual Canvas draw calls rather than
// reimplementing crystal layout equations. This is not a visual/pixel test.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const ROOT='/workspace/wanxiang-cloud-tour/forest-sample';
const OUT=process.env.ROOTS_OUT||'/workspace/qa-forest/groundice/static-roots-check.json';
const baselineRef='bf341d2'; // F.2.2 final docs/runtime baseline; never a moving HEAD.
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const VFX_FILE=process.env.ROOTS_VFX_FILE||ROOT+'/skill-vfx.js';
const source=fs.readFileSync(VFX_FILE,'utf8');
const simulation=fs.readFileSync(ROOT+'/simulation.js');
const baseSim=execFileSync('git',['show',`${baselineRef}:forest-sample/simulation.js`],{cwd:'/workspace/wanxiang-cloud-tour'});
const baseVfx=execFileSync('git',['show',`${baselineRef}:forest-sample/skill-vfx.js`],{cwd:'/workspace/wanxiang-cloud-tour'});
const report={scope:'QA-only static world-anchor contract, actual Canvas drawing transforms with a non-rasterizing stub; no browser, image generation, gameplay damage, or physical-device claims.',baselineF2_2Commit:baselineRef,finalSourceRequested:process.env.ROOTS_FINAL==='1',source:{vfxFile:VFX_FILE,vfxSHA256:sha(source),baselineVfxSHA256:sha(baseVfx),simulationSHA256:sha(simulation),baselineSimulationSHA256:sha(baseSim)},notes:[]};
if(process.env.ROOTS_FINAL!=='1'&&process.env.ROOTS_PROBE!=='1'){
 report.status='not-run-awaiting-source-freeze';fs.writeFileSync(OUT,JSON.stringify(report,null,2)+'\n');console.log(report.status);process.exit(0);
}
if(process.env.ROOTS_EXPECT_SHA&&process.env.ROOTS_EXPECT_SHA!==report.source.vfxSHA256)throw Error('Source SHA changed before frozen check');

let canvasId=0;
const multiply=(m,n)=>[m[0]*n[0]+m[2]*n[1],m[1]*n[0]+m[3]*n[1],m[0]*n[2]+m[2]*n[3],m[1]*n[2]+m[3]*n[3],m[0]*n[4]+m[2]*n[5]+m[4],m[1]*n[4]+m[3]*n[5]+m[5]];
const point=(m,x,y)=>({x:m[0]*x+m[2]*y+m[4],y:m[1]*x+m[3]*y+m[5]});
class Context {
 constructor(canvas,record=false){this.canvas=canvas;this.record=record;this.reset();}
 reset(){this.m=[1,0,0,1,0,0];this.stack=[];this.calls=[];this.path=[];this.globalAlpha=1;this.fillStyle='';this.strokeStyle='';this.unknown=new Set();}
 save(){this.stack.push({m:[...this.m],alpha:this.globalAlpha,fill:this.fillStyle,stroke:this.strokeStyle});}
 restore(){const z=this.stack.pop();if(!z)throw Error('unbalanced Canvas restore');this.m=z.m;this.globalAlpha=z.alpha;this.fillStyle=z.fill;this.strokeStyle=z.stroke;}
 translate(x,y){this.m=multiply(this.m,[1,0,0,1,x,y]);}
 scale(x,y){this.m=multiply(this.m,[x,0,0,y,0,0]);}
 rotate(a){this.m=multiply(this.m,[Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0]);}
 transform(a,b,c,d,e,f){this.m=multiply(this.m,[a,b,c,d,e,f]);}
 setTransform(a,b,c,d,e,f){this.m=typeof a==='object'?[a.a,a.b,a.c,a.d,a.e,a.f]:[a,b,c,d,e,f];}
 resetTransform(){this.m=[1,0,0,1,0,0];}
 beginPath(){this.path=[];}
 closePath(){}
 moveTo(x,y){this.path.push(point(this.m,x,y));}
 lineTo(x,y){this.path.push(point(this.m,x,y));}
 bezierCurveTo(x1,y1,x2,y2,x,y){this.path.push(point(this.m,x1,y1),point(this.m,x2,y2),point(this.m,x,y));}
 quadraticCurveTo(x1,y1,x,y){this.path.push(point(this.m,x1,y1),point(this.m,x,y));}
 rect(x,y,w,h){this.path.push(point(this.m,x,y),point(this.m,x+w,y),point(this.m,x+w,y+h),point(this.m,x,y+h));}
 roundRect(x,y,w,h){this.rect(x,y,w,h);}
 arc(x,y,r,a,b){if(this.record)this.calls.push({kind:'arc',center:point(this.m,x,y),radius:r,pass:this.pass});}
 ellipse(x,y,rx,ry){if(this.record)this.calls.push({kind:'ellipse',center:point(this.m,x,y),rx,ry,pass:this.pass});}
 fill(){if(this.record&&this.path.length)this.calls.push({kind:'fill',vertices:[...this.path],style:String(this.fillStyle),alpha:this.globalAlpha,pass:this.pass});}
 stroke(){if(this.record&&this.path.length)this.calls.push({kind:'stroke',vertices:[...this.path],style:String(this.strokeStyle),alpha:this.globalAlpha,pass:this.pass});}
 fillRect(x,y,w,h){this.beginPath();this.rect(x,y,w,h);this.fill();}
 strokeRect(x,y,w,h){this.beginPath();this.rect(x,y,w,h);this.stroke();}
 clearRect(){}
 clip(){} // Geometry recording intentionally ignores raster clip holes.
 setLineDash(){}
 createLinearGradient(){return{addColorStop(){}};}
 createRadialGradient(){return{addColorStop(){}};}
 drawImage(image,...args){
  let x,y,w,h;if(args.length===2){[x,y]=args;w=image.width;h=image.height;}else if(args.length===4)[x,y,w,h]=args;else if(args.length===8)[,,,,x,y,w,h]=args;else throw Error('Unsupported drawImage signature '+args.length);
  if(this.record)this.calls.push({kind:'image',imageId:image.id,sourceSize:[image.width,image.height],destination:{x,y,w,h},base:point(this.m,x+w*.5,y+h*Number(process.env.ROOTS_ANCHOR_V||1)),tip:point(this.m,x+w*.5,y+h*Number(process.env.ROOTS_TIP_V||0)),matrix:[...this.m],alpha:this.globalAlpha,pass:this.pass});
 }
}
class Canvas {constructor(){this.id=++canvasId;this.width=300;this.height=150;this.g=new Context(this);}getContext(){return this.g;}}
globalThis.document={createElement(tag){if(tag!=='canvas')throw Error('Unexpected DOM request '+tag);return new Canvas();}};
globalThis.OffscreenCanvas=class extends Canvas{constructor(w,h){super();this.width=w;this.height=h;}};
const {createSkillVFX}=await import(pathToFileURL(VFX_FILE).href+'?qa='+report.source.vfxSHA256);
const fx=createSkillVFX();const main=new Context(new Canvas(),true);
const e={id:947,type:'pulse',x:768,y:940,r:188,t:0,duration:1.35};const player={x:768,y:940};
const times=(process.env.ROOTS_TIMES||'.03,.08,.15,.3,.55,.8,1.1').split(',').map(Number);
const minWidth=Number(process.env.ROOTS_MIN_PRIMARY_WIDTH||20);
const signature=process.env.ROOTS_PRIMARY_SIGNATURE||'wide-destination';
const specified=(process.env.ROOTS_PRIMARY_IMAGE_IDS||'').split(',').filter(Boolean).map(Number);
const samples=[];let mutation=false;
for(const t of times){
 e.t=t;main.reset();const before=JSON.stringify({e,player});
 for(const front of [false,true]){main.pass=front?'front':'rear';fx.draw(main,e,{front,player,time:t});}
 mutation ||= before!==JSON.stringify({e,player});
 if(main.stack.length)throw Error('Canvas stack not restored');
 const imageCalls=main.calls.filter(c=>c.kind==='image');
 const candidates=imageCalls.filter(c=>(signature==='unit-affine'?Math.abs(c.destination.w-1)<1e-9&&Math.abs(c.destination.h-160/145)<1e-9:c.destination.w>=minWidth&&c.destination.h>3)&&(!specified.length||specified.includes(c.imageId)));
 const geometry=fx.snapshot().lastPulseGeometry;const geometryCopy=geometry?JSON.parse(JSON.stringify(geometry)):null;
 samples.push({time:t,geometry:geometryCopy,imageCalls:imageCalls.length,imageGroups:Object.values(imageCalls.reduce((a,c)=>{const k=c.imageId;const z=a[k]||={id:k,sourceSize:c.sourceSize,count:0,maxWidth:0,maxHeight:0};z.count++;z.maxWidth=Math.max(z.maxWidth,c.destination.w);z.maxHeight=Math.max(z.maxHeight,c.destination.h);return a;},{})),candidates:candidates.map(c=>({imageId:c.imageId,pass:c.pass,base:c.base,tip:c.tip,width:c.destination.w,height:c.destination.h,alpha:c.alpha})),vectorFills:main.calls.filter(c=>c.kind==='fill').length});
}
report.paintSnapshot=fx.snapshot();report.readonlyEventAndPlayer=!mutation;
report.simulationUnchanged=report.source.simulationSHA256===report.source.baselineSimulationSHA256;
report.sourceUnchangedDuringCheck=sha(fs.readFileSync(VFX_FILE))===report.source.vfxSHA256;
report.method={anchor:'Registered source-art base point mapped through actual drawImage destination and actual affine transforms; no root layout equations are copied. Raster clip holes are ignored.',anchorUV:[.5,Number(process.env.ROOTS_ANCHOR_V||1)],tipUV:[.5,Number(process.env.ROOTS_TIP_V||0)],primarySignature:signature,minimumPrimaryWidth:minWidth,selectedImageIds:specified.length?specified:'all candidates wider than threshold; inspect imageGroups before treating these as primary roots',probeTimes:times};
report.samples=samples;
// Do not infer pure-vector roots from arbitrary polygon corners. A frozen
// module that uses that representation needs explicit source review instead.
const expected=report.paintSnapshot.primaryIceChunks??report.paintSnapshot.groundIcePillars??null;
const reference=samples.reduce((a,b)=>b.candidates.length>a.candidates.length?b:a,samples[0]);
report.primaryCountMetadata=expected;report.reference={time:reference.time,count:reference.candidates.length};
const enough=reference.candidates.length>0&&expected!==null&&reference.candidates.length===expected;
const useful=samples.filter(s=>s.candidates.length>=Math.max(4,reference.candidates.length*.6));
if(!enough||useful.length<3){
 report.status='inconclusive';report.notes.push('Cannot reliably identify every primary-root draw across at least three times from current stamp/count contract. Review frozen pulse root definitions and actual call sites; do not substitute a mirrored formula test.');
}else{
 const tolerance=Number(process.env.ROOTS_TOLERANCE||.025);let maximumDisplacement=0;const deviations=[];
 for(const s of useful){const used=new Set();for(const c of s.candidates){let best=-1,bestD=Infinity;reference.candidates.forEach((r,i)=>{const d=Math.hypot(c.base.x-r.base.x,c.base.y-r.base.y);if(d<bestD){bestD=d;best=i;}});maximumDisplacement=Math.max(maximumDisplacement,bestD);if(bestD>tolerance||used.has(best))deviations.push({time:s.time,base:c.base,nearestReference:best,displacement:bestD,reusedReference:used.has(best)});used.add(best);}}
 const quadrants=[...new Set(reference.candidates.map(c=>(c.base.x>=e.x?'R':'L')+(c.base.y>=e.y?'D':'U')))];
 report.contract={tolerance,maximumDisplacement,quadrants,allFourQuadrants:quadrants.length===4,deviations,referenceRoots:reference.candidates.map(c=>({base:c.base,angle:Math.atan2(c.base.y-e.y,c.base.x-e.x),radius:Math.hypot(c.base.x-e.x,c.base.y-e.y)}))};
 const geometryComparisons=[];
 for(const s of useful)if(s.geometry?.roots){for(const c of s.candidates){let near=null,d=Infinity;for(const r of s.geometry.roots){const q=Math.hypot(c.base.x-r.rootX,c.base.y-r.rootY);if(q<d){near=r;d=q;}}geometryComparisons.push({time:s.time,index:near?.index,baseError:d,tipError:near?Math.hypot(c.tip.x-near.tipX,c.tip.y-near.tipY):null,paintRoot:c.base,paintTip:c.tip,paintLength:Math.hypot(c.tip.x-c.base.x,c.tip.y-c.base.y),geometryGrowth:near?.growth,geometryHeight:near?.height});}}
 report.actualPaintVsMetadata=geometryComparisons;
 report.paintMatchesMetadata=geometryComparisons.length?geometryComparisons.every(c=>c.baseError<tolerance&&c.tipError<tolerance):null;
 report.status=deviations.length||!report.readonlyEventAndPlayer||!report.sourceUnchangedDuringCheck||report.paintMatchesMetadata===false?'fail':'pass';
}
if(!report.simulationUnchanged)report.notes.push('Simulation differs from F2.2 baseline; parent must run the separate timing/damage contract checks before claiming visual-only change.');
if(!report.finalSourceRequested)report.status='probe-not-final:'+report.status;
fs.writeFileSync(OUT,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({status:report.status,source:report.source,primaryCountMetadata:expected,reference:report.reference,simulationUnchanged:report.simulationUnchanged,readonlyEventAndPlayer:report.readonlyEventAndPlayer,contract:report.contract?{maximumDisplacement:report.contract.maximumDisplacement,quadrants:report.contract.quadrants,deviations:report.contract.deviations.length}:null,notes:report.notes},null,2));
if(report.finalSourceRequested&&report.status==='fail')process.exitCode=1;

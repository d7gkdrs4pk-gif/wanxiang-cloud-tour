// F.3.1 authored ravine geometry. Coordinates are the same ground/foot space
// used by simulation and the painted scene. Bridges cut three water polygons;
// circle-vs-polygon collision is exact, rather than checking only a foot centre.
export const RAVINE_WORLD = 1536;
const freezePoint=p=>Object.freeze({...p});
export const RIVER_SECTIONS=Object.freeze([
 {y:-128,c:760,w:108},{y:0,c:760,w:108},{y:160,c:795,w:102},
 {y:320,c:820,w:98},{y:470,c:825,w:100},{y:650,c:775,w:104},
 {y:820,c:735,w:102},{y:980,c:770,w:100},{y:1160,c:815,w:105},
 {y:1340,c:785,w:112},{y:1536,c:745,w:118},{y:1664,c:745,w:118}
].map(freezePoint));
export const RAVINE_BRIDGES=Object.freeze([
 {id:'upper-ford',x:650,y:402,w:350,h:136,cx:825,cy:470,type:'stone'},
 {id:'lower-bridge',x:605,y:914,w:340,h:132,cx:775,cy:980,type:'stone'}
].map(freezePoint));
export const RAVINE_SPAWN=freezePoint({x:620,y:1060});
export const RAVINE_GUARDIAN=freezePoint({x:1010,y:890});
export function riverEdges(y){
 let i=0;while(i<RIVER_SECTIONS.length-2&&y>RIVER_SECTIONS[i+1].y)i++;
 const a=RIVER_SECTIONS[i],b=RIVER_SECTIONS[i+1],t=Math.max(0,Math.min(1,(y-a.y)/(b.y-a.y))),c=a.c+(b.c-a.c)*t,w=a.w+(b.w-a.w)*t;
 return{left:c-w,right:c+w,center:c,halfWidth:w};
}
function waterPoly(top,bottom){
 const ys=[top,...RIVER_SECTIONS.filter(s=>s.y>top&&s.y<bottom).map(s=>s.y),bottom];
 return Object.freeze(ys.map(y=>freezePoint({x:riverEdges(y).left,y})).concat(ys.slice().reverse().map(y=>freezePoint({x:riverEdges(y).right,y}))));
}
export const RAVINE_WATER_POLYGONS=Object.freeze([waterPoly(-128,402),waterPoly(538,914),waterPoly(1046,1664)]);
const rawProps=[
 ['pine',350,760,290],['broadleaf',460,510,300],['pine',270,1140,305],
 ['broadleaf',430,1310,320],['pine',340,310,290],['broadleaf',1100,660,310],
 ['pine',1315,970,325],['broadleaf',1280,1270,320],['pine',1150,1470,330],
 ['pine',1180,350,300],['broadleaf',1390,530,300],['stele',485,875,110],
 ['arch',1120,260,170],['roots',385,1050,104],['rock',535,1230,66],
 ['rock',1090,1180,64],['rock',1080,750,58],['rock',510,660,60],
 ['fern',580,1130,80],['fern',995,1110,80],['fern',1015,665,76],
 ['flowers',535,1040,62],['flowers',1045,1010,58],['fern',565,535,80],
 ['flowers',990,535,56],['rock',430,1470,67]
];
export const RAVINE_PROPS=Object.freeze(rawProps.map(([type,x,y,h],id)=>freezePoint({id:1000+id,type,x,y,h,fade:1,r:type==='pine'||type==='broadleaf'?23:type==='stele'?20:type==='rock'?17:type==='arch'?18:type==='roots'?21:0})));
export const RAVINE_MAP=Object.freeze({id:'ravine-2',world:RAVINE_WORLD,spawn:RAVINE_SPAWN,trialGuardian:RAVINE_GUARDIAN,bridges:RAVINE_BRIDGES,riverSections:RIVER_SECTIONS,waterPolygons:RAVINE_WATER_POLYGONS,props:RAVINE_PROPS});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function pointInside(x,y,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;}
function closestSegment(x,y,a,b){const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy,t=l?clamp(((x-a.x)*dx+(y-a.y)*dy)/l,0,1):0;return{x:a.x+t*dx,y:a.y+t*dy,t};}
function distanceSegment2(x,y,a,b){const q=closestSegment(x,y,a,b);return(x-q.x)**2+(y-q.y)**2;}
function safeRadius(r){return Number.isFinite(r)?Math.max(0,Math.min(180,r)):0;}
export function terrainLegal(x,y,r=0){
 r=safeRadius(r);if(!Number.isFinite(x)||!Number.isFinite(y)||x<r+8||y<r+8||x>RAVINE_WORLD-r-8||y>RAVINE_WORLD-r-8)return false;
 for(const poly of RAVINE_WATER_POLYGONS){if(pointInside(x,y,poly))return false;for(let i=0;i<poly.length;i++){if(distanceSegment2(x,y,poly[i],poly[(i+1)%poly.length])<r*r-1e-8)return false;}}
 return true;
}
export const isRavineWalkable=terrainLegal;
export function projectToLand(x,y,r=0){
 r=safeRadius(r);x=clamp(Number.isFinite(x)?x:RAVINE_SPAWN.x,r+8,RAVINE_WORLD-r-8);y=clamp(Number.isFinite(y)?y:RAVINE_SPAWN.y,r+8,RAVINE_WORLD-r-8);if(terrainLegal(x,y,r))return{x,y};
 const candidates=[],e=riverEdges(y),margin=r+.2;
 candidates.push({x:e.left-margin,y},{x:e.right+margin,y});
 for(const bridge of RAVINE_BRIDGES)candidates.push({x:clamp(x,bridge.x+margin,bridge.x+bridge.w-margin),y:clamp(y,bridge.y+margin,bridge.y+bridge.h-margin)});
 for(const poly of RAVINE_WATER_POLYGONS)for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],q=closestSegment(x,y,a,b),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
  // Polygons are clockwise, so their left normal is the dry side.
  candidates.push({x:q.x-dy/len*margin,y:q.y+dx/len*margin});
  for(let k=0;k<8;k++){const angle=k*Math.PI/4;candidates.push({x:q.x+Math.cos(angle)*margin,y:q.y+Math.sin(angle)*margin});}
 }
 let best=null,cost=Infinity;for(const q of candidates){if(terrainLegal(q.x,q.y,r)){const d=(q.x-x)**2+(q.y-y)**2;if(d<cost){best=q;cost=d;}}}
 if(best)return best;
 for(let radius=16;radius<=384;radius+=16)for(let k=0;k<24;k++){const angle=k*Math.PI/12,q={x:x+Math.cos(angle)*radius,y:y+Math.sin(angle)*radius};if(terrainLegal(q.x,q.y,r))return q;}
 return{x:480,y:980};
}
export const nearestRavineGround=projectToLand;
const orient=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function intersect(a,b,c,d){const u=orient(a,b,c),v=orient(a,b,d),w=orient(c,d,a),z=orient(c,d,b);return((u>0&&v<0)||(u<0&&v>0))&&((w>0&&z<0)||(w<0&&z>0));}
function segmentsDistance2(a,b,c,d){if(intersect(a,b,c,d))return 0;return Math.min(distanceSegment2(a.x,a.y,c,d),distanceSegment2(b.x,b.y,c,d),distanceSegment2(c.x,c.y,a,b),distanceSegment2(d.x,d.y,a,b));}
export function ravineLineLegal(a,b,r=0){
 r=safeRadius(r);if(!terrainLegal(a.x,a.y,r)||!terrainLegal(b.x,b.y,r))return false;
 for(const poly of RAVINE_WATER_POLYGONS)for(let i=0;i<poly.length;i++)if(segmentsDistance2(a,b,poly[i],poly[(i+1)%poly.length])<r*r-1e-8)return false;
 // With r0 also reject actual segment crossings, for diagnostics.
 if(r===0)for(const poly of RAVINE_WATER_POLYGONS)for(let i=0;i<poly.length;i++)if(intersect(a,b,poly[i],poly[(i+1)%poly.length]))return false;
 return true;
}
export function ravineWaypoint(from,to,r=from?.r||15){
 const a=projectToLand(from.x,from.y,r),b=projectToLand(to.x,to.y,r);if(ravineLineLegal(a,b,r))return{x:b.x,y:b.y};
 const side=p=>p.x<riverEdges(p.y).center?-1:1,as=side(a),bs=side(b);
 if(as===bs){
  const lane=as<0?500:1070,q={x:lane,y:b.y};if(ravineLineLegal(a,q,r))return q;return{x:lane,y:a.y};
 }
 const bridges=RAVINE_BRIDGES.map(bridge=>{const enter={x:as<0?bridge.x+32:bridge.x+bridge.w-32,y:bridge.cy},exit={x:as<0?bridge.x+bridge.w-32:bridge.x+32,y:bridge.cy};return{enter,exit,cost:Math.hypot(a.x-enter.x,a.y-enter.y)+bridge.w+Math.hypot(b.x-exit.x,b.y-exit.y)};}).sort((a,b)=>a.cost-b.cost);
 for(const route of bridges){if(ravineLineLegal(a,route.exit,r))return route.exit;if(ravineLineLegal(a,route.enter,r))return route.enter;}
 return{x:as<0?500:1070,y:bridges[0].enter.y};
}
export function routeDirection(from,to){const q=ravineWaypoint(from,to,from?.r||15),dx=q.x-from.x,dy=q.y-from.y,len=Math.hypot(dx,dy)||1;return{x:dx/len,y:dy/len,waypoint:q};}

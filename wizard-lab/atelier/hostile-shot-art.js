import * as THREE from 'three';

const ink=new THREE.Color('#592949'), rim=new THREE.Color('#f27863');
const light=new THREE.Color('#fff1ba'), hot=new THREE.Color('#ffad6e');

// The ground dashes mark a locked line. On release it disappears, leaving
// the moving dart and its small contact shadow to describe the real collider.
export function createHostileShotArt({scene,toWorld}) {
  const capacity=3072, xyz=new Float32Array(capacity*3), rgb=new Float32Array(capacity*3);
  const geometry=new THREE.BufferGeometry();
  const positions=new THREE.BufferAttribute(xyz,3).setUsage(THREE.DynamicDrawUsage);
  const colors=new THREE.BufferAttribute(rgb,3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position',positions);
  geometry.setAttribute('color',colors);
  const material=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:THREE.DoubleSide,
    transparent:true,forceSinglePass:true,depthWrite:false});
  const mesh=new THREE.Mesh(geometry,material);
  const origin=toWorld(0,0,0),side=toWorld(1,0,0).sub(origin),front=toWorld(0,1,0).sub(origin);
  mesh.position.copy(origin);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side,new THREE.Vector3(0,1,0),front));
  mesh.name='敌方射手 · 瞄线与飞矢';
  mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=12;scene.add(mesh);
  let count=0, aiming=0, flying=0, ax=0,ay=0,dx=0,dy=1;

  // Orient along the simulation trajectory. Each vertex is (along, across, up).
  function vertex(t,w,h,color) {
    positions.setXYZ(count,ax+dx*t-dy*w,h,ay+dy*t+dx*w);
    colors.setXYZ(count++,color.r,color.g,color.b);
  }
  function strip(from,to,half,height,color) {
    vertex(from,-half,height,color);vertex(from,half,height,color);vertex(to,half,height,color);
    vertex(from,-half,height,color);vertex(to,half,height,color);vertex(to,-half,height,color);
  }
  function lozenge(base,broad,tip,half,y,color) {
    vertex(base,0,y,color);vertex(broad,-half,y,color);vertex(tip,0,y,color);
    vertex(base,0,y,color);vertex(tip,0,y,color);vertex(broad,half,y,color);
  }
  function chevron(t,width,depth,band,h,color) {
    for(const s of [-1,1]){
      vertex(t,0,h,color);vertex(t-depth,s*width,h,color);vertex(t-depth-band,s*width,h,color);
      vertex(t,0,h,color);vertex(t-depth-band,s*width,h,color);vertex(t-band,0,h,color);
    }
  }
  function sight(length,progress) {
    // A dark lip keeps the narrow dashes readable on pale paving as well as grass.
    const start=Math.min(.40,length*.23),steps=Math.max(1,Math.min(10,Math.round((length-start)/.65)));
    const spacing=(length-start)/steps;
    for(let i=0;i<steps;i++){
      const t=start+spacing*i, end=t+spacing*.62;
      strip(t,end,.080,.062,ink);
      strip(t+.018,end-.018,.044,.065,progress>.70?light:hot);
    }
    const target=Math.max(start,length-.11);
    chevron(target,.23,.23,.10,.069,ink);
    chevron(target-.026,.19,.19,.052,.071,hot);
    const spread=.24*(1-progress)+.10;
    lozenge(.25,.35,.54,spread,.38,ink);
    lozenge(.27,.36,.50,spread*.63,.388,progress>.65?light:rim);
  }
  function dart(travel,radius) {
    const width=Math.max(.16,radius),tail=Math.min(travel+.15,.85);
    lozenge(-tail,-.18,.105,width*.90,.065,ink);
    for(const s of [-1,1]){
      vertex(-tail*.50,s*width*.30,.31,rim);
      vertex(-tail*.87,s*width*1.29,.32,rim);
      vertex(-tail*.72,s*width*.09,.32,rim);
    }
    lozenge(-tail,-.17,.14,width,.35,ink);
    lozenge(-tail*.84,-.15,.10,width*.71,.365,rim);
    lozenge(-tail*.47,-.11,.058,width*.34,.38,light);
  }
  function reset(){count=aiming=flying=0;geometry.setDrawRange(0,0);mesh.visible=false;}
  function update(s){
    reset();
    if(s.phase==='lost'||s.phase==='won'||s.phase==='retired')return;
    for(const shot of s.rangedShots||[]){
      // A single aim uses fewer than 182 vertices. Simulation caps
      // simultaneous shooters well below the buffer limit.
      if(count+182>capacity)break;
      dx=shot.dx;dy=shot.dy;
      if(shot.phase==='aim'){
        ax=shot.fromX;ay=shot.fromY;
        sight(Math.hypot(shot.toX-ax,shot.toY-ay),Math.max(0,Math.min(1,1-shot.remaining/shot.duration)));aiming++;
      }else if(shot.phase==='flight'){
        ax=shot.x;ay=shot.y;
        dart(Math.hypot(ax-shot.fromX,ay-shot.fromY),shot.radius);flying++;
      }
    }
    mesh.visible=count>0;
    geometry.setDrawRange(0,count);
    if(count)for(const a of [positions,colors]){
      a.clearUpdateRanges();a.addUpdateRange(0,count*3);a.needsUpdate=true;
    }
  }
  function dispose(){geometry.dispose();material.dispose();mesh.removeFromParent();}
  return {update,reset,dispose,snapshot:()=>({aiming,flying,drawCalls:Number(mesh.visible),triangles:count/3})};
}

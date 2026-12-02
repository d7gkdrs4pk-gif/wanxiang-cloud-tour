import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Original tiny volumetric companion. Vertex palette keeps the whole book at
// one draw call; its grumpy eye is geometry, not a character screenshot.
export function createHeroBook(){
  const parts=[];
  function add(g,color,x=0,y=0,z=0,sx=1,sy=1,sz=1,rz=0){
    const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),rz);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),q,new THREE.Vector3(sx,sy,sz)));
    const c=new THREE.Color(color),v=[];for(let i=0;i<g.attributes.position.count;i++)v.push(c.r,c.g,c.b);
    g.setAttribute('color',new THREE.Float32BufferAttribute(v,3));parts.push(g);
  }
  add(new THREE.BoxGeometry(.26,.32,.07),'#76467f');
  add(new THREE.BoxGeometry(.225,.278,.075),'#ead3a5',.008,0,.006);
  add(new THREE.BoxGeometry(.26,.32,.012),'#76467f',0,0,.049);
  add(new THREE.SphereGeometry(1,12,8),'#e6b457',.017,.012,.062,.048,.038,.014);
  add(new THREE.SphereGeometry(1,8,6),'#372039',.018,.006,.074,.01,.026,.004);
  add(new THREE.BoxGeometry(.095,.021,.012),'#76467f',.012,.036,.076,1,1,1,-.13);
  for(const x of[-.105,.105])for(const y of[-.13,.13])add(new THREE.SphereGeometry(.017,6,4),'#cb9d54',x,y,.063,1,.8,.5);
  const geometry=mergeGeometries(parts);for(const p of parts)p.dispose();
  const book=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({vertexColors:true}));
  book.rotation.set(.05,-.12,-.16);book.castShadow=true;book.receiveShadow=true;return book;
}

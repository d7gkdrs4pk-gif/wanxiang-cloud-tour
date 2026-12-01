import * as THREE from 'three';

export const RIGHT=new THREE.Vector3(.870824,0,-.491594).normalize();
export const DOWN=new THREE.Vector3(-RIGHT.z,0,RIGHT.x);
export const VIEW_HEIGHT=18.5;
export function toWorld(x,y,height=0,out=new THREE.Vector3()){
  return out.copy(RIGHT).multiplyScalar(x).addScaledVector(DOWN,y).setY(height);
}
export function createBattleCamera(){
  const camera=new THREE.OrthographicCamera(-4,4,9.25,-9.25,.1,100);
  const target=new THREE.Vector3(0,.8,0);
  camera.position.copy(DOWN).multiplyScalar(12);camera.position.y=10.4;
  camera.lookAt(target);camera.updateMatrixWorld();
  return {camera,target};
}

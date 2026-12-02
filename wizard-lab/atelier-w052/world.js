import * as THREE from 'three';
export const RIGHT=new THREE.Vector3(.870824,0,-.491594).normalize();
export const DOWN=new THREE.Vector3(-RIGHT.z,0,RIGHT.x);
export const VIEW_HEIGHT=31;
export const MIN_VIEW_WIDTH=14.5;
export function toWorld(x,y,height=0,out=new THREE.Vector3()){
 return out.copy(RIGHT).multiplyScalar(x).addScaledVector(DOWN,y).setY(height);
}
export function createBattleCamera(){
 const camera=new THREE.OrthographicCamera(-7.25,7.25,15.5,-15.5,.1,160),target=toWorld(0,1.1,.8);
 camera.position.copy(target).addScaledVector(DOWN,12);camera.position.y+=9.6;camera.lookAt(target);camera.updateMatrixWorld();return{camera,target};
}
export function followBattleCamera(camera,target,player,dt=0,snap=false){
 const desired=toWorld(player.x,player.y-1.2,.8),f=snap?1:1-Math.exp(-Math.max(0,dt)*8);
 target.lerp(desired,f);camera.position.copy(target).addScaledVector(DOWN,12);camera.position.y+=9.6;camera.lookAt(target);camera.updateMatrixWorld();
}

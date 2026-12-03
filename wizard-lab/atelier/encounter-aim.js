// Use the movement of the player's feet. Auto-casting turns the staff toward a
// target even when the joystick is taking the player in the opposite direction.
export function forecastFoot(battle,seconds) {
  const p=battle.player,dt=battle.strideSeconds;
  if(!(dt>0))return {x:p.x,y:p.y};
  const dx=p.x-battle.strideX,dy=p.y-battle.strideY,step=Math.hypot(dx,dy);
  if(step<1e-6 || step>p.speed*dt+.002)return {x:p.x,y:p.y};
  const distance=step*seconds/dt,count=Math.ceil(distance/.2);
  let x=p.x,y=p.y;
  for(let n=1;n<=count;n++){
    const at=distance*n/count;
    const px=p.x+dx*at/step,py=p.y+dy*at/step;
    if(!battle.terrainLegal(px,py,p.r))break;
    x=px;y=py;
  }
  return {x,y};
}

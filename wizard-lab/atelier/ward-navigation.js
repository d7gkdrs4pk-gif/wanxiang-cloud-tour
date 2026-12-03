// Guardians keep a small shoulder clearance while preserving the combat radius
// used by spells and contact damage. The regular player uses the same solid
// pedestal with the ordinary player radius.
export const guardianClearance = .58;
const circleSides = 16;
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);

function clearSegment(a,b,obstacles) {
  const dx=b.x-a.x, dy=b.y-a.y, length=dx*dx+dy*dy;
  if(length<1e-10)return true;
  for(const o of obstacles) {
    const t=Math.max(0, Math.min(1, ((o.x-a.x)*dx+(o.y-a.y)*dy)/length));
    const x=a.x+t*dx-o.x, y=a.y+t*dy-o.y;
    if(x*x+y*y<(o.r+guardianClearance-.0001)**2)return false;
  }
  return true;
}

export class WardNavigation {
  constructor(battle,seal) {
    this.battle=battle;
    // The leash keeps every possible route inside this part of the field.
    this.obstacles=battle.obstacles.filter(o=>distance(o,seal)<=11+o.r);
    this.nodes=[];
    this.links=[];
    this.routes=new WeakMap();
  }

  canTravel(from,to) {
    return clearSegment(from,to,this.obstacles);
  }

  // Construct the small local visibility graph only if an engaged guardian
  // actually needs a detour. Circumscribed edges clear the round footprints.
  build() {
    for(const o of this.obstacles) {
      const radius=(o.r+guardianClearance+.07)/Math.cos(Math.PI/circleSides);
      for(let i=0;i<circleSides;i++){
        const angle=i*2*Math.PI/circleSides;
        const node={x:o.x+radius*Math.cos(angle), y:o.y+radius*Math.sin(angle)};
        if(this.battle.terrainLegal(node.x,node.y,guardianClearance))this.nodes.push(node);
      }
    }
    this.links=this.nodes.map(()=>[]);
    for(let i=0;i<this.nodes.length;i++)for(let j=0;j<i;j++){
      if(this.canTravel(this.nodes[i],this.nodes[j])){
        this.links[i].push(j);this.links[j].push(i);
      }
    }
  }

  path(from,target) {
    if(!this.links.length)this.build();
    const nodes=this.nodes;
    const costs=nodes.map(n=>this.canTravel(from,n)?distance(from,n):Infinity);
    const visited=nodes.map(()=>false), previous=nodes.map(()=>-1);
    let last=-1, best=Infinity;
    for(let step=0;step<nodes.length;step++) {
      let i=-1, cost=Infinity;
      for(let n=0;n<nodes.length;n++){
        if(!visited[n] && costs[n]<cost){i=n;cost=costs[n];}
      }
      if(i<0||cost>=best)break;
      visited[i]=true;
      const final=cost+distance(nodes[i],target);
      if(final<best && this.canTravel(nodes[i],target)){last=i;best=final;}
      for(const j of this.links[i]) {
        const next=cost+distance(nodes[i],nodes[j]);
        if(next<costs[j]){costs[j]=next;previous[j]=i;}
      }
    }
    const route=[];
    while(last!==-1){route.push(nodes[last]);last=previous[last];}
    return route.reverse();
  }

  towards(guard,goal) {
    // Someone pressed against a foundation can still be approached from their
    // own side up to the guardian's legal contact position.
    const target=this.battle.terrainLegal(goal.x,goal.y,guardianClearance)?goal:
      this.battle._legalPoint(goal.x,goal.y,guardianClearance);
    if(this.canTravel(guard,target)) {
      this.routes.delete(guard);
      return target;
    }
    let route=this.routes.get(guard);
    if(!route || distance(target,route.target)>.6 || this.battle.time>route.refreshAt ||
       (route.points.length && !this.canTravel(guard,route.points[0]))) {
      route={target:{x:target.x,y:target.y},refreshAt:this.battle.time+.8,points:this.path(guard,target)};
      this.routes.set(guard,route);
    }
    // Separation from a neighbouring enemy can move us past a corner.
    while(route.points.length>1 && this.canTravel(guard,route.points[1]))route.points.shift();
    return route.points[0] ?? guard;
  }
}

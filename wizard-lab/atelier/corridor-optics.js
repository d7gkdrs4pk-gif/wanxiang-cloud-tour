import {forecastFoot} from './encounter-aim.js?v=w17';

// Length of a straight strip of light before it meets the edge or a solid prop.
// All positions are in the battle's ground plane, shared by drawing and damage.
function clearance(field, origin, dx, dy, radius, limit) {
  const bounds = field.bounds;
  let reach = limit;
  if (dx > 0) reach = Math.min(reach, (bounds.maxX - radius - origin.x) / dx);
  if (dx < 0) reach = Math.min(reach, (bounds.minX + radius - origin.x) / dx);
  if (dy > 0) reach = Math.min(reach, (bounds.maxY - radius - origin.y) / dy);
  if (dy < 0) reach = Math.min(reach, (bounds.minY + radius - origin.y) / dy);
  for (const obstacle of field.obstacles) {
    const ox = obstacle.x - origin.x, oy = obstacle.y - origin.y;
    const along = ox * dx + oy * dy, across = ox * dy - oy * dx;
    const square = (radius + obstacle.r) ** 2 - across ** 2;
    if (square <= 0) continue;
    const chord = Math.sqrt(square);
    if (along + chord >= 0) reach = Math.min(reach, along - chord);
  }
  return Math.max(0, reach);
}

function opticalPath(field, angle, back, ahead, radius, owner, origin = field.player) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const before = clearance(field, origin, -dx, -dy, radius, back);
  const after = clearance(field, origin, dx, dy, radius, ahead);
  // With cover between the queen and the locked position, she must reacquire.
  if ((owner && before + owner.r < back) || before + after < 1.4) return null;
  return { fromX: origin.x - dx * before, fromY: origin.y - dy * before,
    toX: origin.x + dx * after, toY: origin.y + dy * after, radius };
}

// A caster circling the queen follows an arc instead of the tangent given by
// velocity alone. Her folded wing marks that arc and the straight exit together.
function orbitMark(field, queen, straight) {
  const p=field.player, dx=p.x-queen.x,dy=p.y-queen.y, radius=Math.hypot(dx,dy);
  const vx=straight.x-p.x,vy=straight.y-p.y;
  const inward=(vx*dx+vy*dy)/radius, sideways=(vy*dx-vx*dy)/radius;
  if(Math.abs(sideways)<.65 || Math.abs(inward)>Math.abs(sideways)*.7)return straight;
  const angle=Math.atan2(dy,dx)+sideways/radius,reach=Math.max(.5,radius+inward);
  const mark={x:queen.x+Math.cos(angle)*reach,y:queen.y+Math.sin(angle)*reach};
  return field.terrainLegal(mark.x,mark.y,p.r) ? mark : straight;
}

export function corridorPaths(field, owner, crossing, alternate, counter = false, crossLead = 1.81) {
  const p = field.player;
  const distance = owner ? Math.hypot(p.x - owner.x, p.y - owner.y) : 5.4;
  if (owner && (distance > 7.6 || distance < 1.55)) return [];
  const heading = owner ? Math.atan2(p.y - owner.y, p.x - owner.x) : alternate ? .51 : -.44;
  let primary = opticalPath(field, heading, distance, owner ? 3.8 : 5.4, owner ? .235 : .19, owner);
  if (primary && counter && !crossing && alternate) {
    const mark = orbitMark(field, owner, forecastFoot(field, .98));
    const angle = Math.atan2(mark.y-owner.y, mark.x-owner.x);
    const back = Math.hypot(mark.x-owner.x, mark.y-owner.y);
    primary = opticalPath(field, angle, back, 3.8, .235, owner, mark) || primary;
  }
  if (!primary) return [];
  if (!crossing) return [primary];
  const straight = counter ? forecastFoot(field, crossLead) : p;
  const mark = counter ? orbitMark(field,owner,straight) : p;
  const vx=straight.x-p.x,vy=straight.y-p.y;
  let cross=heading+Math.PI/2;
  if(Math.hypot(mark.x-straight.x,mark.y-straight.y)>.4)cross=Math.atan2(straight.y-mark.y,straight.x-mark.x);
  else if(Math.hypot(vx,vy)>.45)cross=Math.atan2(vy,vx)+Math.PI/2;
  const refracted = opticalPath(field, cross, 4.9, 4.9, counter ? .27 : .20, null, mark);
  return refracted ? [primary, refracted] : [primary];
}

export function insideCorridorRay(point, ray) {
  const dx = ray.toX - ray.fromX, dy = ray.toY - ray.fromY;
  const along = ((point.x - ray.fromX) * dx + (point.y - ray.fromY) * dy) / (dx * dx + dy * dy);
  const at = Math.max(0, Math.min(1, along));
  return Math.hypot(point.x - ray.fromX - at * dx, point.y - ray.fromY - at * dy) <= point.r + ray.radius;
}

// A wide spell may brush the side of a prop. Its centre line cannot pass through it.
export function clearSpellPath(obstacles, from, target) {
  const dx = target.x - from.x, dy = target.y - from.y;
  const lengthSquared = dx * dx + dy * dy;
  return obstacles.every(rock => {
    const t = Math.max(0, Math.min(1, ((rock.x - from.x) * dx + (rock.y - from.y) * dy) / (lengthSquared || 1)));
    const ox = from.x + t * dx - rock.x, oy = from.y + t * dy - rock.y;
    return ox * ox + oy * oy >= rock.r * rock.r;
  });
}

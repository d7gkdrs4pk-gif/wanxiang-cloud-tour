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

function opticalPath(field, angle, back, ahead, radius, owner) {
  const origin = field.player;
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const before = clearance(field, origin, -dx, -dy, radius, back);
  const after = clearance(field, origin, dx, dy, radius, ahead);
  // With cover between the queen and the locked position, she must reacquire.
  if ((owner && before + owner.r < back) || before + after < 1.4) return null;
  return { fromX: origin.x - dx * before, fromY: origin.y - dy * before,
    toX: origin.x + dx * after, toY: origin.y + dy * after, radius };
}

export function corridorPaths(field, owner, crossing, alternate) {
  const p = field.player;
  const distance = owner ? Math.hypot(p.x - owner.x, p.y - owner.y) : 5.4;
  if (owner && (distance > 7.6 || distance < 1.55)) return [];
  const heading = owner ? Math.atan2(p.y - owner.y, p.x - owner.x) : alternate ? .51 : -.44;
  const primary = opticalPath(field, heading, distance, owner ? 3.8 : 5.4, owner ? .235 : .19, owner);
  if (!primary) return [];
  if (!crossing) return [primary];
  const refracted = opticalPath(field, heading + Math.PI / 2, 4.9, 4.9, .20, null);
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

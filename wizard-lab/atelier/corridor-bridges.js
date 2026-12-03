// Battle and scenery use the same copper crossings over the glazed water races.
export function channelX(y, side) {
  const center = .69 * Math.sin(y * .24 - .7) + .32 * Math.sin(y * .53);
  const span = 3.56 + .53 * Math.sin(y * .29 - .50);
  return center + side * span;
}

export const crossings = [];
for (const side of [-1, 1]) {
  for (let row = -27; row < 30; row += 6.25) {
    const y = row + .57 * side;
    crossings.push({x: channelX(y, side), y, side, row});
  }
}

// These four inspection crossings have raised stone end piers. Each matched
// pair leaves a 2.0m passage over the central grate and clear ground outside.
export const defendedCrossings = crossings.filter(c => c.row === 4.25 || c.row === -8.25);
export const bridgePiers = defendedCrossings.flatMap(c => [-1,1].map(end => ({
  id: 'copper-bridge-' + c.side + '-' + c.row + '-' + end,
  x: c.x, y: c.y + end * 1.46, r: .44,
})));

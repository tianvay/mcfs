// Clockwork city - the shape of a gate: a frame around an opening 2 wide and 3 high, standing along x or along z.
// Pure: no @minecraft/server, runs in Node and in the game. A gate is { x, y, z, axis }: the lower block of the
// opening with the smaller coordinate.

export const along = (axis) => (axis === "x" ? { x: 1, z: 0 } : { x: 0, z: 1 });

/** The ten blocks around the opening that must be frame stone (the corners do not matter). */
export function frameBlocks(g) {
  const d = along(g.axis), out = [];
  for (let w = 0; w < 2; w++) out.push({ x: g.x + d.x * w, y: g.y - 1, z: g.z + d.z * w }, { x: g.x + d.x * w, y: g.y + 3, z: g.z + d.z * w });
  for (let h = 0; h < 3; h++) out.push({ x: g.x - d.x, y: g.y + h, z: g.z - d.z }, { x: g.x + d.x * 2, y: g.y + h, z: g.z + d.z * 2 });
  return out;
}

/** The six blocks of the opening with the tile of the picture each one shows (0 top left .. 5 bottom right). */
export function opening(g) {
  const d = along(g.axis), out = [];
  for (let h = 0; h < 3; h++) for (let w = 0; w < 2; w++) out.push({ x: g.x + d.x * w, y: g.y + h, z: g.z + d.z * w, tile: (2 - h) * 2 + w });
  return out;
}

/** The gate whose opening contains the free block `at`, for one direction; null if the frame is not complete.
 *  isAir(x, y, z) and isFrame(x, y, z) tell what stands in the world. */
export function findGate(isAir, isFrame, at, axis) {
  const d = along(axis);
  let { x, y, z } = at;
  for (let i = 0; i < 3 && isAir(x, y - 1, z); i++) y--;
  for (let i = 0; i < 2 && isAir(x - d.x, y, z - d.z); i++) { x -= d.x; z -= d.z; }
  const g = { x, y, z, axis };
  if (!opening(g).every((o) => isAir(o.x, o.y, o.z))) return null;
  if (!frameBlocks(g).every((f) => isFrame(f.x, f.y, f.z))) return null;
  return g;
}

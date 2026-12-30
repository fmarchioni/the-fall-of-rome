// Builds src/data/mapGrid.ts from the 1029x697 map screenshot.
//   npx vite-node tools/build-map.ts "Screenshot 2026-10-18 100817.png"
//
// Calibration (measured on the Italia marker at text cell 16,8 and on the
// "THE YEAR IS" text at cell 12,18): one C64 pixel = 4x4 screenshot pixels,
// C64 pixel (X,Y) is centred at (-143.5 + 4X + 2, 16.5 + 4Y + 2).
// Steps: sample each C64 pixel -> land/sea; land regions separated by the
// 1-pixel border lines become provinces via the marker cells of L9020–9030;
// border-line pixels are then given back to the land.

import { writeFileSync } from 'node:fs';
import { PROVINCES } from '../src/data/provinces';
import { readPng } from './png';

const X0 = 40; // first visible C64 pixel column
const X1 = 287;
const Y0 = 0;
const Y1 = 138;
const W = X1 - X0 + 1;
const H = Y1 - Y0 + 1;

const img = readPng(process.argv[2] ?? 'Screenshot 2026-10-18 100817.png');
const rgb = (X: number, Y: number) => {
  const x = Math.round(-143.5 + 4 * X + 2);
  const y = Math.round(16.5 + 4 * Y + 2);
  const o = (y * img.width + x) * 4;
  return [img.data[o], img.data[o + 1], img.data[o + 2]];
};

// 1. Land / sea classification. Brown (marker / screen border) counts as land.
const SEA = -1;
const LAND = -2;
const grid: number[] = new Array(W * H);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const [r, g, b] = rgb(x + X0, y + Y0);
    const inMarker = PROVINCES.some((p) => x + X0 >= p.marker.col * 8 && x + X0 < p.marker.col * 8 + 8 && y + Y0 >= p.marker.row * 8 && y + Y0 < p.marker.row * 8 + 8);
    const isLand = g > 100 || (inMarker && r > 95 && b < 60);
    grid[y * W + x] = isLand ? LAND : SEA;
  }
}
const idx = (x: number, y: number) => y * W + x;
const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;

// 2. Connected land components (4-connectivity).
const comp: number[] = new Array(W * H).fill(-1);
const compSize: number[] = [];
for (let i = 0; i < W * H; i++) {
  if (grid[i] !== LAND || comp[i] >= 0) continue;
  const id = compSize.length;
  let size = 0;
  const stack = [i];
  comp[i] = id;
  while (stack.length) {
    const j = stack.pop()!;
    size++;
    const x = j % W;
    const y = (j / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inside(nx, ny)) continue;
      const k = idx(nx, ny);
      if (grid[k] === LAND && comp[k] < 0) {
        comp[k] = id;
        stack.push(k);
      }
    }
  }
  compSize.push(size);
}

// 3. Each marker cell claims the component covering most of its 8x8 cell.
const markerCentre = PROVINCES.map((p) => ({ x: p.marker.col * 8 + 4 - X0, y: p.marker.row * 8 + 4 - Y0 }));
const owners = new Map<number, number[]>();
const warnings: string[] = [];
PROVINCES.forEach((p, pid) => {
  const votes = new Map<number, number>();
  for (let dy = 0; dy < 8; dy++) {
    for (let dx = 0; dx < 8; dx++) {
      const x = p.marker.col * 8 + dx - X0;
      const y = p.marker.row * 8 + dy - Y0;
      if (!inside(x, y)) continue;
      const c = comp[idx(x, y)];
      if (c >= 0) votes.set(c, (votes.get(c) ?? 0) + 1);
    }
  }
  const best = [...votes].sort((a, b) => b[1] - a[1])[0];
  if (!best) {
    warnings.push(`${p.name}: marker cell has no land`);
    return;
  }
  owners.set(best[0], [...(owners.get(best[0]) ?? []), pid]);
});

const dist2 = (x: number, y: number, pid: number) => (x - markerCentre[pid].x) ** 2 + (y - markerCentre[pid].y) ** 2;
const nearestOf = (x: number, y: number, pids: number[]) =>
  pids.reduce((a, b) => (dist2(x, y, a) <= dist2(x, y, b) ? a : b));

// 4. Label pixels. Components with several markers are split by nearest marker;
// small orphan islands go to the nearest province; large orphans stay neutral.
const NEUTRAL = 99;
const label: number[] = new Array(W * H).fill(SEA);
const compCentroid = compSize.map(() => ({ x: 0, y: 0 }));
for (let i = 0; i < W * H; i++) {
  if (comp[i] < 0) continue;
  compCentroid[comp[i]].x += (i % W) / compSize[comp[i]];
  compCentroid[comp[i]].y += ((i / W) | 0) / compSize[comp[i]];
}
const allPids = PROVINCES.map((p) => p.id);
for (let i = 0; i < W * H; i++) {
  const c = comp[i];
  if (c < 0) continue;
  const x = i % W;
  const y = (i / W) | 0;
  const own = owners.get(c);
  if (own) label[i] = own.length === 1 ? own[0] : nearestOf(x, y, own);
  else if (compSize[c] < 120) label[i] = nearestOf(compCentroid[c].x, compCentroid[c].y, allPids);
  else label[i] = NEUTRAL;
}
for (const [c, pids] of owners) {
  if (pids.length > 1) warnings.push(`shared region split by distance: ${pids.map((p) => PROVINCES[p].name).join(', ')} (size ${compSize[c]})`);
}

// 5. Border lines: thin non-land runs (<= 2 px) between land, in either axis.
const isLandLabel = (v: number) => v >= 0;
const thin = (x: number, y: number, dx: number, dy: number) => {
  for (let a = 1; a <= 3; a++) {
    for (let b = 1; b <= 3 - a + 1 && a + b <= 4; b++) {
      const ax = x - dx * a;
      const ay = y - dy * a;
      const bx = x + dx * b;
      const by = y + dy * b;
      if (!inside(ax, ay) || !inside(bx, by)) continue;
      if (!isLandLabel(label[idx(ax, ay)]) || !isLandLabel(label[idx(bx, by)])) continue;
      let gap = true;
      for (let k = -a + 1; k < b; k++) if (isLandLabel(label[idx(x + dx * k, y + dy * k)])) gap = false;
      if (gap) return label[idx(ax, ay)];
    }
  }
  return undefined;
};
const fill: [number, number][] = [];
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    if (label[idx(x, y)] !== SEA) continue;
    const v = thin(x, y, 1, 0) ?? thin(x, y, 0, 1);
    if (v !== undefined) fill.push([idx(x, y), v]);
  }
}
for (const [i, v] of fill) label[i] = v;

// 6. Label anchors: the pixel farthest from the province edge (distance transform).
const anchors = PROVINCES.map(() => ({ x: 0, y: 0, d: -1 }));
const distance: number[] = new Array(W * H).fill(0);
const queue: number[] = [];
for (let i = 0; i < W * H; i++) {
  if (label[i] < 0 || label[i] === NEUTRAL) continue;
  const x = i % W;
  const y = (i / W) | 0;
  const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !inside(x + dx, y + dy) || label[idx(x + dx, y + dy)] !== label[i]);
  if (edge) {
    distance[i] = 1;
    queue.push(i);
  }
}
for (let q = 0; q < queue.length; q++) {
  const i = queue[q];
  const x = i % W;
  const y = (i / W) | 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx;
    const ny = y + dy;
    if (!inside(nx, ny)) continue;
    const k = idx(nx, ny);
    if (label[k] === label[i] && distance[k] === 0) {
      distance[k] = distance[i] + 1;
      queue.push(k);
    }
  }
}
for (let i = 0; i < W * H; i++) {
  const l = label[i];
  if (l < 0 || l === NEUTRAL) continue;
  // Prefer deep pixels, break ties towards the marker.
  const score = distance[i] * 100 - Math.sqrt(dist2(i % W, (i / W) | 0, l));
  if (score > anchors[l].d) anchors[l] = { x: i % W, y: (i / W) | 0, d: score };
}

// 7. Report land contacts vs game adjacency (sea links are expected).
const touching = new Set<string>();
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const a = label[idx(x, y)];
    if (a < 0 || a === NEUTRAL) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      if (!inside(x + dx, y + dy)) continue;
      const b = label[idx(x + dx, y + dy)];
      if (b >= 0 && b !== NEUTRAL && b !== a) touching.add([a, b].sort((m, n) => m - n).join('-'));
    }
  }
}
const name = (i: number) => PROVINCES[i].name;
const notInGame = [...touching].filter((k) => {
  const [a, b] = k.split('-').map(Number);
  return !PROVINCES[a].neighbours.includes(b);
});
const notOnMap: string[] = [];
for (const p of PROVINCES) for (const n of p.neighbours) if (p.id < n && !touching.has(`${p.id}-${n}`)) notOnMap.push(`${name(p.id)}-${name(n)}`);

// 8. Emit.
const CH = 'abcdefghijklmnopqrstuvwxyz';
const rows: string[] = [];
for (let y = 0; y < H; y++) {
  let s = '';
  for (let x = 0; x < W; x++) {
    const l = label[idx(x, y)];
    s += l === SEA ? '.' : l === NEUTRAL ? '#' : CH[l];
  }
  rows.push(s);
}
const out = `// GENERATED by tools/build-map.ts from the map screenshot — do not edit.
// One character per C64 pixel: '.' sea, '#' land outside the game, 'a'..'z' province 0..25.
// Derived from the original bitmap (EUROPA): verify rights before any public release.

export const MAP_WIDTH = ${W};
export const MAP_HEIGHT = ${H};
/** C64 pixel coordinates of the grid origin (marker cells are at col*8, row*8). */
export const MAP_ORIGIN = { x: ${X0}, y: ${Y0} };
/** Best label position per province, in grid coordinates. */
export const LABEL_ANCHORS: readonly { x: number; y: number }[] = ${JSON.stringify(anchors.map(({ x, y }) => ({ x, y })))};
export const MAP_ROWS: readonly string[] = [
${rows.map((r) => `  '${r}',`).join('\n')}
];
`;
writeFileSync('src/data/mapGrid.ts', out);

const area = PROVINCES.map((p) => [p.name, label.filter((l) => l === p.id).length]);
console.log('area (px):', area.map(([n, a]) => `${n} ${a}`).join(', '));
console.log('warnings:', warnings.length ? warnings : 'none');
console.log('touching on map but not adjacent in game:', notInGame.map((k) => k.split('-').map((n) => name(+n)).join('-')));
console.log('adjacent in game but not touching on map (sea links?):', notOnMap);

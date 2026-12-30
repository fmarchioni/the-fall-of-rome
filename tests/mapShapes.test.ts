// The painted map (tools/mappa.ts) against the provinces of the game.
import { describe, expect, it } from 'vitest';
import { ANCHORS, MAP_H, MAP_W, SEA_LINKS, SHAPES } from '../src/data/mapShapes';
import { PROVINCES } from '../src/data/provinces';

const rings = SHAPES.map((d) => d.split('Z').filter(Boolean).map((r) => r.slice(1).split('L').map((p) => p.split(' ').map(Number))));
const inside = (id: number, x: number, y: number) => {
  let odd = false;
  for (const r of rings[id]) r.forEach(([x1, y1], i) => {
    const [x2, y2] = r[(i + 1) % r.length];
    if (y1 > y !== y2 > y && x < x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)) odd = !odd;
  });
  return odd;
};

describe('painted map', () => {
  it('has the 26 provinces inside the board, each with its name on its own land', () => {
    expect(SHAPES).toHaveLength(PROVINCES.length);
    for (const p of PROVINCES) {
      for (const [x, y] of rings[p.id].flat()) expect(x >= 0 && x <= MAP_W && y >= 0 && y <= MAP_H, p.name).toBe(true);
      expect(PROVINCES.filter((q) => inside(q.id, ANCHORS[p.id].x, ANCHORS[p.id].y)).map((q) => q.name)).toEqual([p.name]);
    }
  });

  it('every border of the game is on land or marked as a sea route, and no route is invented', () => {
    const near = (a: number, b: number) => rings[a].flat().some(([x, y]) => rings[b].flat().some(([u, v]) => Math.hypot(x - u, y - v) < 1.2));
    const sea = new Set(SEA_LINKS.map(({ a, b }) => `${a}-${b}`));
    for (const { a, b } of SEA_LINKS) expect(PROVINCES[a].neighbours).toContain(b);
    for (const p of PROVINCES) for (const n of p.neighbours) if (p.id < n) expect(sea.has(`${p.id}-${n}`) || near(p.id, n), `${p.name} - ${PROVINCES[n].name}`).toBe(true);
  });

  it('the islands belong to the provinces of the painted map', () => {
    const at = (x: number, y: number) => PROVINCES.filter((p) => inside(p.id, (x * MAP_W) / 1600, (y * MAP_W) / 1600)).map((p) => p.name);
    expect(at(760, 640)).toEqual(['ITALIA']); // Sicily
    expect(at(590, 610)).toEqual(['ITALIA']); // Sardinia
    expect(at(1095, 592)).toEqual(['MACEDONIA']); // Crete
    expect(at(1318, 480)).toEqual(['ORIENTIS']); // Cyprus
  });
});

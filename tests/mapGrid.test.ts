// Integrity of the generated map grid (tools/build-map.ts).
import { describe, expect, it } from 'vitest';
import { LABEL_ANCHORS, MAP_HEIGHT, MAP_ORIGIN, MAP_ROWS, MAP_WIDTH } from '../src/data/mapGrid';
import { PROVINCES } from '../src/data/provinces';

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

describe('map grid', () => {
  it('has consistent dimensions and alphabet', () => {
    expect(MAP_ROWS).toHaveLength(MAP_HEIGHT);
    for (const row of MAP_ROWS) {
      expect(row).toHaveLength(MAP_WIDTH);
      expect(row).toMatch(/^[.#a-z]+$/);
    }
  });

  it('every province has an area and its label anchor lies inside it', () => {
    for (const p of PROVINCES) {
      const ch = LETTERS[p.id];
      const area = MAP_ROWS.reduce((n, r) => n + r.split(ch).length - 1, 0);
      expect(area, p.name).toBeGreaterThan(100);
      const a = LABEL_ANCHORS[p.id];
      expect(MAP_ROWS[a.y][a.x], p.name).toBe(ch);
    }
  });

  it('the original marker cell of each province mostly belongs to it', () => {
    for (const p of PROVINCES) {
      let own = 0;
      for (let dy = 0; dy < 8; dy++) {
        for (let dx = 0; dx < 8; dx++) {
          const x = p.marker.col * 8 + dx - MAP_ORIGIN.x;
          const y = p.marker.row * 8 + dy - MAP_ORIGIN.y;
          if (MAP_ROWS[y]?.[x] === LETTERS[p.id]) own++;
        }
      }
      expect(own, p.name).toBeGreaterThan(16);
    }
  });
});

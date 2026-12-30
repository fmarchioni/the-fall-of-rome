import { describe, expect, it } from 'vitest';
import { FOGLI } from '../src/battaglia/aoeManifest';
import { COMANDANTE, FAZIONI, messaggeroDi } from '../src/battaglia/dati';
import { DECORI, LUOGHI, SUOLI } from '../src/battaglia/luoghi';
import { PROVINCES } from '../src/data/provinces';

describe('luoghi di battaglia', () => {
  it('ogni provincia ha il suo campo, e nessun altro', () => {
    expect(Object.keys(LUOGHI).sort()).toEqual(PROVINCES.map((p) => p.name).sort());
  });
  it('non ci sono due province con lo stesso aspetto', () => {
    expect(new Set(Object.values(LUOGHI).map((l) => JSON.stringify(l))).size).toBe(PROVINCES.length);
  });
  it('terreni, piante ed edifici esistono negli atlanti', () => {
    for (const l of Object.values(LUOGHI)) {
      for (const s of [l.suolo, l.chiazze, l.strada]) expect(SUOLI[s], s).toBeDefined();
      for (const d of [...l.piante, ...l.bassi, ...l.edifici, l.pretorio]) {
        expect(DECORI[d], d).toBeDefined();
        expect(FOGLI[d]?.n, d).toBe(DECORI[d][1].length);
      }
    }
  });
  it('ogni fazione ha una terra, e un messaggero coi suoi fogli', () => {
    for (const f of FAZIONI) {
      expect(LUOGHI[f.luogo], f.id).toBeDefined();
      for (const a of ['walk', 'idle']) expect(FOGLI[`${messaggeroDi(f.id)}-${a}`], f.id).toBeDefined();
    }
    expect(FOGLI[`${COMANDANTE}-walk`]).toBeDefined();
  });
});

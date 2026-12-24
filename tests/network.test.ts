import { describe, expect, it } from 'vitest';
import { LINES, STATIONS, isTerminal, nextStation, planRoute, terminus, type LineId, type StationId } from '../src/data/network';
import { routeStations } from '../src/ui/map';

const ids = Object.keys(STATIONS) as StationId[];

describe('network', () => {
  it('lists every station on the lines it claims, and nowhere else', () => {
    for (const id of ids) for (const l of [1, 2] as LineId[]) expect(LINES[l].stations.includes(id)).toBe(STATIONS[id].lines.includes(l));
  });
  it('has exactly one interchange', () => expect(ids.filter((i) => STATIONS[i].lines.length > 1)).toEqual(['sovetov']));
  it('walks each line from end to end in both directions', () => {
    for (const l of [1, 2] as LineId[]) for (const d of [1, -1] as const) {
      let s: StationId | null = terminus(l, d === 1 ? -1 : 1), n = 1;
      for (let q = nextStation(l, s, d); q; q = nextStation(l, q, d)) { s = q; n++; }
      expect(s).toBe(terminus(l, d)); expect(n).toBe(LINES[l].stations.length); expect(isTerminal(l, s!, d)).toBe(true);
    }
  });
});

describe('routes', () => {
  it('connects every pair with at most one change, and the legs join up', () => {
    for (const a of ids) for (const b of ids) {
      const r = planRoute(a, b);
      if (a === b) { expect(r).toEqual([]); continue; }
      expect(r.length).toBeLessThanOrEqual(2); expect(r[0].from).toBe(a); expect(r.at(-1)!.to).toBe(b);
      for (const l of r) { expect(l.stops).toBeGreaterThan(0); let s: StationId | null = l.from; for (let i = 0; i < l.stops; i++) s = nextStation(l.line, s!, l.dir); expect(s).toBe(l.to); }
      if (r.length === 2) expect(r[0].to).toBe(r[1].from);
    }
  });
  it('names each stop once', () => { const s = routeStations('rechnoy', 'vlasikha'); expect(s).toEqual(['rechnoy', 'demidovskaya', 'sovetov', 'vokzal', 'malakhova', 'pavlovsky', 'vlasikha']); });
});

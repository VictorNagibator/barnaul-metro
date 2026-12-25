import { describe, expect, it } from 'vitest';
import { LINES, LINE_IDS, STATIONS, headsign, isTerminal, nextStation, planRoute, terminus, type StationId } from '../src/data/network';
import { routeStations, routeText } from '../src/ui/map';

const ids = Object.keys(STATIONS) as StationId[];

describe('network', () => {
  it('lists every station on the lines it claims, and nowhere else', () => {
    for (const id of ids) for (const l of LINE_IDS) expect(LINES[l].stations.includes(id)).toBe(STATIONS[id].lines.includes(l));
  });
  it('has four interchanges of two lines each', () => {
    const x = ids.filter((i) => STATIONS[i].lines.length > 1);
    expect(x.sort()).toEqual(['demidovskaya', 'malakhova', 'sovetov', 'transmash']); for (const i of x) expect(STATIONS[i].lines).toHaveLength(2);
  });
  it('walks each straight line from end to end in both directions', () => {
    for (const l of LINE_IDS.filter((q) => !LINES[q].ring)) for (const d of [1, -1] as const) {
      let s = terminus(l, d === 1 ? -1 : 1)!, n = 1;
      for (let q = nextStation(l, s, d); q; q = nextStation(l, q, d)) { s = q; n++; }
      expect(s).toBe(terminus(l, d)); expect(n).toBe(LINES[l].stations.length); expect(isTerminal(l, s, d)).toBe(true);
    }
  });
  it('goes round the ring and comes back, with no last stop', () => {
    const all = LINES[3].stations;
    for (const d of [1, -1] as const) {
      const seen = new Set<StationId>(); let s = all[0];
      for (let i = 0; i < all.length; i++) { expect(isTerminal(3, s, d)).toBe(false); seen.add(s); s = nextStation(3, s, d)!; }
      expect(s).toBe(all[0]); expect(seen.size).toBe(all.length); expect(terminus(3, d)).toBeNull();
    }
  });
  it('names directions by the last stop, or by the next interchange on the ring', () => {
    expect(headsign(1, 'sovetov', 1)).toBe('kosmonavtov'); expect(headsign(1, 'kosmonavtov', 1)).toBeNull();
    expect(headsign(3, 'potok', 1)).toBe('transmash'); expect(headsign(3, 'potok', -1)).toBe('malakhova'); expect(headsign(3, 'izumrudny', 1)).toBe('demidovskaya');
    for (const s of LINES[3].stations) expect(headsign(3, s, 1)).not.toBe(headsign(3, s, -1));
  });
});

describe('routes', () => {
  it('connects every pair with at most two changes, and the legs join up', () => {
    for (const a of ids) for (const b of ids) {
      const r = planRoute(a, b);
      if (a === b) { expect(r).toEqual([]); continue; }
      expect(r.length).toBeGreaterThan(0); expect(r.length).toBeLessThanOrEqual(3); expect(r[0].from).toBe(a); expect(r.at(-1)!.to).toBe(b);
      for (const l of r) { expect(l.stops).toBeGreaterThan(0); let s: StationId | null = l.from; for (let i = 0; i < l.stops; i++) s = nextStation(l.line, s!, l.dir); expect(s).toBe(l.to); }
      for (let i = 1; i < r.length; i++) { expect(r[i - 1].to).toBe(r[i].from); expect(r[i].line).not.toBe(r[i - 1].line); }
      expect(routeText(a, b)).toHaveLength(r.length);
    }
  });
  it('takes the shorter way round the ring', () => {
    expect(planRoute('demidovskaya', 'izumrudny')).toEqual([{ line: 3, dir: -1, from: 'demidovskaya', to: 'izumrudny', stops: 1 }]);
    expect(routeStations('potok', 'izumrudny')).toEqual(['potok', 'transmash', 'izumrudny']);
  });
  it('uses the ring only where it saves time', () => {
    expect(routeStations('rechnoy', 'vokzal')).toEqual(['rechnoy', 'demidovskaya', 'sovetov', 'vokzal']);
    expect(routeStations('demidovskaya', 'malakhova')).toEqual(['demidovskaya', 'pokrovskaya', 'kutuzovskaya', 'malakhova']);
    expect(routeStations('transmash', 'vlasikha').slice(-3)).toEqual(['malakhova', 'pavlovsky', 'vlasikha']);
  });
});

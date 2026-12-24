/** Interactive maps: the diagram and the real outline of the city, both as SVG. */
import { LINES, STATIONS, planRoute, terminus, type LineId, type StationId } from '../data/network';
import geo from '../data/geo.json';

const NS = 'http://www.w3.org/2000/svg';
function el(tag: string, a: Record<string, string | number>, ...kids: (Node | string)[]): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const k in a) e.setAttribute(k, String(a[k]));
  e.append(...kids);
  return e;
}
const IDS = Object.keys(STATIONS) as StationId[];
const path = (p: number[][]) => 'M' + p.map((q) => q.map((v) => +v.toFixed(2)).join(' ')).join('L');

export interface MapOpt { here: StationId | null; selected: StationId | null; route?: boolean; pick(id: StationId): void }

/** Stops passed on a route, in order. */
export function routeStations(from: StationId, to: StationId): StationId[] {
  const out: StationId[] = [from];
  for (const l of planRoute(from, to)) { const s = LINES[l.line].stations; let i = s.indexOf(l.from); while (s[i] !== l.to) { i += l.dir; out.push(s[i]); } }
  return out;
}

function station(id: StationId, x: number, y: number, k: number, o: MapOpt, label: SVGElement[], on: boolean): SVGElement {
  const s = STATIONS[id], big = s.lines.length > 1, g = el('g', { class: `st${id === o.here ? ' here' : ''}${id === o.selected ? ' sel' : ''}${on ? '' : ' off'}`, tabindex: 0, role: 'button', 'aria-label': `Станция ${s.name}` });
  g.append(el('circle', { cx: x, cy: y, r: 30 * k, class: 'hit' }), ...label, el('circle', { cx: x, cy: y, r: (big ? 17 : 12) * k, class: 'dot', stroke: big ? 'var(--ink)' : LINES[s.lines[0]].color, 'stroke-width': 6 * k }));
  if (id === o.here) g.append(el('circle', { cx: x, cy: y, r: 6.5 * k, class: 'me' }));
  if (id === o.selected) g.append(el('circle', { cx: x, cy: y, r: (big ? 27 : 22) * k, class: 'ring', 'stroke-width': 4 * k }));
  g.addEventListener('click', () => o.pick(id)); g.addEventListener('keydown', (e) => { const c = (e as KeyboardEvent).key; if (c === 'Enter' || c === ' ') { e.preventDefault(); o.pick(id); } });
  return g;
}

export function schemaMap(o: MapOpt): SVGElement {
  const svg = el('svg', { viewBox: '40 60 1040 610', class: 'map' }), on = new Set(o.route && o.here && o.selected && o.here !== o.selected ? routeStations(o.here, o.selected) : IDS);
  svg.append(el('path', { d: 'M960 680L960 330L760 130L760 40', class: 'river', 'stroke-width': 46 }), el('text', { x: 812, y: 116, class: 'water', 'font-size': 24 }, 'Обь'));
  const pts: Record<LineId, number[][]> = { 1: LINES[1].stations.map((i) => STATIONS[i].schema), 2: [STATIONS.sovetov.schema, [580, 440], [240, 440], STATIONS.vlasikha.schema] };
  for (const l of [2, 1] as const) svg.append(el('path', { d: path(pts[l]), class: 'line', stroke: LINES[l].color, 'stroke-width': 15 }));
  for (const [l, x, y] of [[1, 372, 74], [2, 84, 634]] as const) { const w = LINES[l].name.length * 12.4 + 48; svg.append(el('rect', { x: x - 18, y: y - 17, width: w, height: 34, rx: 17, fill: LINES[l].color }), el('text', { x: x + 2, y: y + 7, class: 'badge', 'font-size': 20 }, `${l}`), el('text', { x: x + 24, y: y + 7, class: 'badge', 'font-size': 20 }, LINES[l].name)); }
  for (const id of IDS) {
    const s = STATIONS[id], [x, y] = s.schema, t = s.label === 'r' ? [el('text', { x: x + 30, y: y + 8, 'font-size': 24 }, s.name)] : s.label === 't' ? [el('text', { x, y: y - 27, 'text-anchor': 'middle', 'font-size': 24 }, s.name)] : s.name.split(' ').map((p, i) => el('text', { x, y: y + 48 + i * 27, 'text-anchor': 'middle', 'font-size': 24 }, p));
    svg.append(station(id, x, y, 1, o, t, on.has(id)));
  }
  return svg;
}

export function cityMap(o: MapOpt): SVGElement {
  const svg = el('svg', { viewBox: '-11.7 -6.4 20 13.9', class: 'map city' }), g = geo as { ob: number[][][]; islands: number[][][]; barnaulka: number[][][]; roads: Record<string, number[][][]>; rail: number[][][] };
  for (const p of g.ob) svg.append(el('path', { d: path(p) + 'Z', class: 'water-a' })); for (const p of g.islands) svg.append(el('path', { d: path(p) + 'Z', class: 'land-a' }));
  for (const p of g.barnaulka) svg.append(el('path', { d: path(p), class: 'stream' }));
  for (const n in g.roads) for (const p of g.roads[n]) svg.append(el('path', { d: path(p), class: 'road' })); for (const p of g.rail) svg.append(el('path', { d: path(p), class: 'rail' }));
  svg.append(el('text', { x: 6.75, y: -2.6, class: 'water', 'font-size': 0.5, transform: 'rotate(78 6.75 -2.6)' }, 'Обь'));
  const on = new Set(o.route && o.here && o.selected && o.here !== o.selected ? routeStations(o.here, o.selected) : IDS);
  for (const l of [2, 1] as const) svg.append(el('path', { d: path(LINES[l].stations.map((i) => STATIONS[i].geo)), class: 'line', stroke: LINES[l].color, 'stroke-width': 0.2 }));
  const left = new Set<StationId>(['demidovskaya', 'vokzal']);
  for (const id of IDS) { const [x, y] = STATIONS[id].geo, b = id === 'malakhova' || id === 'pavlovsky' || id === 'vlasikha', L = left.has(id), dy = id === 'pavlovsky' ? -0.42 : b ? 0.82 : id === 'vokzal' ? -0.3 : id === 'rechnoy' ? 0.62 : 0.17; svg.append(station(id, x, y, 0.0135, o, [el('text', { x: b ? x : L ? x - 0.36 : id === 'rechnoy' ? x - 0.1 : x + 0.36, y: y + dy, 'text-anchor': b ? 'middle' : L ? 'end' : 'start', 'font-size': 0.5 }, STATIONS[id].name)], on.has(id))); }
  svg.append(el('path', { d: 'M-11.3 7.05h2', class: 'scale' }), el('text', { x: -9.1, y: 7.18, 'font-size': 0.42, class: 'note' }, '2 км'));
  return svg;
}

/** Route in words. Ride time is what the demo takes, not a real timetable. */
export function routeText(from: StationId, to: StationId): { line: LineId; text: string }[] {
  return planRoute(from, to).map((l) => ({ line: l.line, text: `${l.dir > 0 ? 'Путь 1' : 'Путь 2'}, поезд до станции «${STATIONS[terminus(l.line, l.dir)].name}». Выйти на «${STATIONS[l.to].name}» — ${l.stops} ${l.stops === 1 ? 'остановка' : l.stops < 5 ? 'остановки' : 'остановок'}` }));
}

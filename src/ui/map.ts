/** Interactive maps: the diagram and the real outline of the city, both as SVG. */
import { LINES, LINE_IDS, RING, STATIONS, nextStation, planRoute, terminus, type LineId, type StationId } from '../data/network';
import { RIVER, SCHEMA_PATHS, schemaLabel } from '../gfx/signs';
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
  for (const l of planRoute(from, to)) for (let s = l.from; s !== l.to; ) { s = nextStation(l.line, s, l.dir)!; out.push(s); }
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

/** Line names on the diagram: centre of the pill. */
const PILLS: [LineId, number, number][] = [[1, 690, 726], [2, 170, 666], [3, 580, 106]];

export function schemaMap(o: MapOpt): SVGElement {
  const svg = el('svg', { viewBox: '-16 74 1166 700', class: 'map' }), on = new Set(o.route && o.here && o.selected && o.here !== o.selected ? routeStations(o.here, o.selected) : IDS);
  svg.append(el('path', { d: path(RIVER), class: 'river', 'stroke-width': 46 }), el('text', { x: 972, y: 130, class: 'water', 'font-size': 24 }, 'Обь'));
  svg.append(el('circle', { cx: RING.x, cy: RING.y, r: RING.r, class: 'line', stroke: LINES[3].color, 'stroke-width': 15 }));
  for (const [l, p] of [...SCHEMA_PATHS].reverse()) svg.append(el('path', { d: path(p), class: 'line', stroke: LINES[l].color, 'stroke-width': 15 }));
  for (const [l, x, y] of PILLS) { const { name, color, ink } = LINES[l], w = name.length * 11.6 + 52; svg.append(el('rect', { x: x - w / 2, y: y - 18, width: w, height: 36, rx: 18, fill: color }), el('text', { x, y: y + 7, class: 'badge', 'text-anchor': 'middle', 'font-size': 20, style: `fill:${ink}` }, `${l}  ${name}`)); }
  for (const id of IDS) {
    const [x, y] = STATIONS[id].schema, anchor = { left: 'start', right: 'end', center: 'middle' };
    const t = schemaLabel(id).map((l) => el('text', { x: x + l.dx, y: y + l.dy + 8, 'text-anchor': anchor[l.a], 'font-size': 25 }, l.t));
    svg.append(station(id, x, y, 1, o, t, on.has(id)));
  }
  return svg;
}

/** Label offsets on the city map: x, y and text anchor. */
const CITY_LABEL: Record<StationId, [number, number, 'start' | 'middle' | 'end']> = {
  rechnoy: [0.1, 0.72, 'middle'], demidovskaya: [0.36, -0.12, 'start'], sovetov: [0.36, 0.17, 'start'], oktyabrya: [-0.36, 0.05, 'end'], transmash: [0.36, 0.17, 'start'], kosmonavtov: [0.36, 0.05, 'start'],
  vokzal: [-0.3, 0.62, 'middle'], malakhova: [0.1, 0.78, 'middle'], pavlovsky: [0, -0.42, 'middle'], vlasikha: [0.3, 0.86, 'middle'],
  pokrovskaya: [-0.34, 0.42, 'end'], kutuzovskaya: [0, 0.78, 'middle'], yubileyny: [-0.36, 0.17, 'end'], potok: [-0.36, 0.17, 'end'], izumrudny: [0.36, 0.1, 'start'],
};

export function cityMap(o: MapOpt): SVGElement {
  const svg = el('svg', { viewBox: '-10.9 -6.4 21.5 13.9', class: 'map city' }), g = geo as { ob: number[][][]; islands: number[][][]; barnaulka: number[][][]; roads: Record<string, number[][][]>; rail: number[][][] };
  for (const p of g.ob) svg.append(el('path', { d: path(p) + 'Z', class: 'water-a' })); for (const p of g.islands) svg.append(el('path', { d: path(p) + 'Z', class: 'land-a' }));
  for (const p of g.barnaulka) svg.append(el('path', { d: path(p), class: 'stream' }));
  for (const n in g.roads) for (const p of g.roads[n]) svg.append(el('path', { d: path(p), class: 'road' })); for (const p of g.rail) svg.append(el('path', { d: path(p), class: 'rail' }));
  svg.append(el('text', { x: 6.35, y: -3.65, class: 'water', 'font-size': 0.5, transform: 'rotate(78 6.35 -3.65)' }, 'Обь'));
  const on = new Set(o.route && o.here && o.selected && o.here !== o.selected ? routeStations(o.here, o.selected) : IDS);
  for (const l of [...LINE_IDS].reverse()) svg.append(el('path', { d: path(LINES[l].stations.map((i) => STATIONS[i].geo)) + (LINES[l].ring ? 'Z' : ''), class: 'line', stroke: LINES[l].color, 'stroke-width': 0.2 }));
  for (const id of IDS) { const [x, y] = STATIONS[id].geo, [dx, dy, anchor] = CITY_LABEL[id]; svg.append(station(id, x, y, 0.0135, o, [el('text', { x: x + dx, y: y + dy, 'text-anchor': anchor, 'font-size': 0.48 }, STATIONS[id].name)], on.has(id))); }
  svg.append(el('path', { d: 'M-10.5 7.05h2', class: 'scale' }), el('text', { x: -8.3, y: 7.18, 'font-size': 0.42, class: 'note' }, '2 км'));
  return svg;
}

/** Route in words. Ride time is what the demo takes, not a real timetable. */
export function routeText(from: StationId, to: StationId): { line: LineId; text: string }[] {
  return planRoute(from, to).map((l) => {
    const end = terminus(l.line, l.dir), next = STATIONS[nextStation(l.line, l.from, l.dir)!].name;
    return { line: l.line, text: `Путь ${l.dir > 0 ? 1 : 2}, ${end ? `поезд до станции «${STATIONS[end].name}»` : `по кольцу, следующая станция «${next}»`}. Выйти на «${STATIONS[l.to].name}», ${l.stops} ${l.stops === 1 ? 'остановка' : l.stops < 5 ? 'остановки' : 'остановок'}` };
  });
}

/** Metro network: lines, stations, transfers. Geo coordinates are km from the map centre (x east, y south). */

export type LineId = 1 | 2 | 3;
export type StationId =
  | 'rechnoy' | 'demidovskaya' | 'sovetov' | 'oktyabrya' | 'transmash' | 'kosmonavtov'
  | 'vokzal' | 'malakhova' | 'pavlovsky' | 'vlasikha'
  | 'pokrovskaya' | 'yubileyny' | 'potok' | 'izumrudny' | 'kutuzovskaya';

export interface Line {
  id: LineId;
  name: string;
  color: string;
  /** Text colour on the line colour. */
  ink: string;
  /** Trains run round and round: the last station is followed by the first. */
  ring?: boolean;
  /** Station order: trains running towards higher indices use track 1. */
  stations: StationId[];
}

export interface StationInfo {
  id: StationId;
  name: string;
  latin: string;
  lines: LineId[];
  geo: [number, number];
  /** Position on the schematic map. */
  schema: [number, number];
  /** Label side; rr and bl break the name into two lines. */
  label: 'l' | 'r' | 't' | 'b' | 'rr' | 'bl';
  theme: string;
  about: string;
  exits: [string, string];
}

export const LINES: Record<LineId, Line> = {
  1: {
    id: 1, name: 'Ленинская линия', color: '#e0352b', ink: '#fff',
    stations: ['rechnoy', 'demidovskaya', 'sovetov', 'oktyabrya', 'transmash', 'kosmonavtov'],
  },
  2: {
    id: 2, name: 'Павловская линия', color: '#1d6fd1', ink: '#fff',
    stations: ['sovetov', 'vokzal', 'malakhova', 'pavlovsky', 'vlasikha'],
  },
  3: {
    id: 3, name: 'Кольцевая линия', color: '#f2a51f', ink: '#10171f', ring: true,
    stations: ['demidovskaya', 'pokrovskaya', 'kutuzovskaya', 'malakhova', 'yubileyny', 'potok', 'transmash', 'izumrudny'],
  },
};
export const LINE_IDS: LineId[] = [1, 2, 3];
/** The ring on the diagram. */
export const RING = { x: 580, y: 400, r: 250 };

export const STATIONS: Record<StationId, StationInfo> = {
  rechnoy: {
    id: 'rechnoy', name: 'Речной вокзал', latin: 'Rechnoy Vokzal', lines: [1],
    geo: [5.34, 2.01], schema: [860, 680], label: 'b',
    theme: 'Волны Оби',
    about: 'Односводчатый зал с волной по потолку. На торце — мозаика с пароходом.',
    exits: ['Речной вокзал, набережная', 'Нагорный парк'],
  },
  demidovskaya: {
    id: 'demidovskaya', name: 'Демидовская площадь', latin: 'Demidovskaya Ploshchad', lines: [1, 3],
    geo: [4.26, 1.81], schema: [757, 577], label: 'r',
    theme: 'Горное дело',
    about: 'Пилоны из зелёной яшмы и бронзовые фонари. Станция о сереброплавильном заводе.',
    exits: ['Демидовский столп', 'Улица Ползунова'],
  },
  sovetov: {
    id: 'sovetov', name: 'Площадь Советов', latin: 'Ploshchad Sovetov', lines: [1, 2],
    geo: [3.89, -0.14], schema: [580, 400], label: 'rr',
    theme: 'Парадный зал',
    about: 'Белый мрамор, арки и люстры. Пересадка между двумя первыми линиями.',
    exits: ['Площадь Советов', 'Проспект Ленина'],
  },
  oktyabrya: {
    id: 'oktyabrya', name: 'Площадь Октября', latin: 'Ploshchad Oktyabrya', lines: [1],
    geo: [3.36, -1.07], schema: [500, 320], label: 'r',
    theme: 'Конструктивизм',
    about: 'Красные клинья, чёрные балки и косой свет. Наверху — дом под шпилем.',
    exits: ['Дом под шпилем', 'Проспект Калинина'],
  },
  transmash: {
    id: 'transmash', name: 'Трансмаш', latin: 'Transmash', lines: [1, 3],
    geo: [1.63, -3.85], schema: [403, 223], label: 'r',
    theme: 'Заводской цех',
    about: 'Стальные фермы на заклёпках, шестерни и тёплые цеховые лампы.',
    exits: ['Дом культуры', 'Проходная завода'],
  },
  kosmonavtov: {
    id: 'kosmonavtov', name: 'Проспект Космонавтов', latin: 'Prospekt Kosmonavtov', lines: [1],
    geo: [1.02, -4.72], schema: [320, 140], label: 'l',
    theme: 'Орбита',
    about: 'Тёмный свод со звёздами и кольца света над платформой.',
    exits: ['Проспект Космонавтов', 'Проспект Ленина'],
  },
  vokzal: {
    id: 'vokzal', name: 'Вокзал', latin: 'Vokzal', lines: [2],
    geo: [2.69, -0.55], schema: [455, 450], label: 'b',
    theme: 'Дебаркадер',
    about: 'Клёпаные арки, травертин и большие часы, как на старом вокзале.',
    exits: ['Железнодорожный вокзал', 'Площадь Победы'],
  },
  malakhova: {
    id: 'malakhova', name: 'Улица Малахова', latin: 'Ulitsa Malakhova', lines: [2, 3],
    geo: [-1.64, 0.26], schema: [335, 450], label: 'bl',
    theme: 'Восьмидесятые',
    about: 'Оранжевая керамика, белые кессоны и круглые светильники.',
    exits: ['Улица Малахова', 'Торговый центр'],
  },
  pavlovsky: {
    id: 'pavlovsky', name: 'Павловский тракт', latin: 'Pavlovsky Trakt', lines: [2],
    geo: [-3.23, 0.06], schema: [200, 450], label: 't',
    theme: 'Ночная трасса',
    about: 'Чёрный зал, по которому бегут линии света, как фары на тракте.',
    exits: ['Павловский тракт', 'Улица Попова'],
  },
  vlasikha: {
    id: 'vlasikha', name: 'Власиха', latin: 'Vlasikha', lines: [2],
    geo: [-9.32, 5.54], schema: [110, 540], label: 'b',
    theme: 'Ленточный бор',
    about: 'Деревянные колонны ветвятся под потолком, как сосны ленточного бора.',
    exits: ['Посёлок Власиха', 'Ленточный бор'],
  },
  pokrovskaya: {
    id: 'pokrovskaya', name: 'Покровская', latin: 'Pokrovskaya', lines: [3],
    geo: [3.54, 1.58], schema: [495, 635], label: 'b',
    theme: 'Старый город',
    about: 'Краснокирпичные своды с белыми узорами. Наверху — Покровский собор и тихие улицы старого Барнаула.',
    exits: ['Покровский собор', 'Улица Никитина'],
  },
  kutuzovskaya: {
    id: 'kutuzovskaya', name: 'Кутузовская', latin: 'Kutuzovskaya', lines: [3],
    geo: [2.17, 2.46], schema: [383, 554], label: 'l',
    theme: 'Год 1812-й',
    about: 'Белые колонны, золото и полковые знамёна. Наверху — улица Анатолия, трамвайное кольцо и депо № 1.',
    exits: ['Трамвайное депо № 1', 'Загородная улица'],
  },
  yubileyny: {
    id: 'yubileyny', name: 'Юбилейный парк', latin: 'Yubileyny Park', lines: [3],
    geo: [0.05, -2.1], schema: [334, 357], label: 'l',
    theme: 'Оранжерея',
    about: 'Стеклянный свод, зелёная керамика и живые деревья прямо на платформе.',
    exits: ['Парк «Юбилейный»', 'Улица Юрина'],
  },
  potok: {
    id: 'potok', name: 'Поток', latin: 'Potok', lines: [3],
    geo: [0.35, -3.87], schema: [359, 283], label: 'l',
    theme: 'Течение',
    about: 'Белая станция, где всё течёт: потолок, стены и свет.',
    exits: ['Микрорайон Поток', 'Улица Гущина'],
  },
  izumrudny: {
    id: 'izumrudny', name: 'Изумрудный парк', latin: 'Izumrudny Park', lines: [3],
    geo: [4.1, -1.56], schema: [796, 275], label: 'l',
    theme: 'Грани изумруда',
    about: 'Гранёные стены сверкают зелёным, свет идёт из кристаллов под потолком.',
    exits: ['Парк «Изумрудный»', 'Улица Северо-Западная'],
  },
};

export const FARE = 40;
export const CARD_PRICE = 100;

/** Direction: +1 towards the end of the line (track 1), -1 towards its start (track 2). */
export type Dir = 1 | -1;

export const lineIndex = (line: LineId, st: StationId): number => LINES[line].stations.indexOf(st);

export function nextStation(line: LineId, st: StationId, dir: Dir): StationId | null {
  const { stations: s, ring } = LINES[line], i = lineIndex(line, st) + dir;
  return s[ring ? (i + s.length) % s.length : i] ?? null;
}

/** Last stop in a direction; a ring has none. */
export function terminus(line: LineId, dir: Dir): StationId | null {
  const { stations: s, ring } = LINES[line];
  return ring ? null : dir > 0 ? s[s.length - 1] : s[0];
}

/** Trains in this direction terminate here. */
export const isTerminal = (line: LineId, st: StationId, dir: Dir): boolean => nextStation(line, st, dir) === null;

/** Station that names a direction on signs: the terminus, or the nearest interchange ahead on the ring. */
export function headsign(line: LineId, st: StationId, dir: Dir): StationId | null {
  const end = terminus(line, dir); if (end) return end === st ? null : end;
  let s = nextStation(line, st, dir)!;
  while (STATIONS[s].lines.length < 2) s = nextStation(line, s, dir)!;
  return s;
}

export interface RouteLeg {
  line: LineId;
  dir: Dir;
  from: StationId;
  to: StationId;
  stops: number;
}

/** A change costs as much as this many stops when routes are compared. */
const CHANGE = 2.5;

/** Quickest route: fewest stops, counting each change as extra time. */
export function planRoute(from: StationId, to: StationId): RouteLeg[] {
  if (from === to) return [];
  // Dijkstra over (station, line, direction): a turn-back on the same line is never useful.
  interface Node { st: StationId; line: LineId; dir: Dir; cost: number; prev: Node | null }
  const key = (n: Node) => `${n.st}${n.line}${n.dir}`, done = new Set<string>(), open: Node[] = [];
  for (const line of STATIONS[from].lines) for (const dir of [1, -1] as const) open.push({ st: from, line, dir, cost: 0, prev: null });
  while (open.length) {
    open.sort((a, b) => a.cost - b.cost);
    const n = open.shift()!; if (done.has(key(n))) continue; done.add(key(n));
    if (n.st === to) {
      const legs: RouteLeg[] = [];
      for (let q: Node | null = n; q?.prev; q = q.prev) {
        const p: Node = q.prev; if (p.st === q.st) continue;
        const l = legs[0];
        if (l && l.line === q.line && l.dir === q.dir && l.from === q.st) { l.from = p.st; l.stops++; } else legs.unshift({ line: q.line, dir: q.dir, from: p.st, to: q.st, stops: 1 });
      }
      return legs;
    }
    const nx = nextStation(n.line, n.st, n.dir); if (nx) open.push({ st: nx, line: n.line, dir: n.dir, cost: n.cost + 1, prev: n });
    for (const line of STATIONS[n.st].lines) if (line !== n.line) for (const dir of [1, -1] as const) open.push({ st: n.st, line, dir, cost: n.cost + CHANGE, prev: n });
  }
  return [];
}

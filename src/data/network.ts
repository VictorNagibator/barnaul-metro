/** Metro network: lines, stations, transfers. Geo coordinates are km from the map centre (x east, y south). */

export type LineId = 1 | 2;
export type StationId =
  | 'rechnoy' | 'demidovskaya' | 'sovetov' | 'oktyabrya' | 'transmash' | 'kosmonavtov'
  | 'vokzal' | 'malakhova' | 'pavlovsky' | 'vlasikha';

export interface Line {
  id: LineId;
  name: string;
  color: string;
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
  label: 'l' | 'r' | 't' | 'b';
  theme: string;
  about: string;
  exits: [string, string];
}

export const LINES: Record<LineId, Line> = {
  1: {
    id: 1, name: 'Ленинская линия', color: '#e0352b',
    stations: ['rechnoy', 'demidovskaya', 'sovetov', 'oktyabrya', 'transmash', 'kosmonavtov'],
  },
  2: {
    id: 2, name: 'Павловская линия', color: '#1d6fd1',
    stations: ['sovetov', 'vokzal', 'malakhova', 'pavlovsky', 'vlasikha'],
  },
};

export const STATIONS: Record<StationId, StationInfo> = {
  rechnoy: {
    id: 'rechnoy', name: 'Речной вокзал', latin: 'Rechnoy Vokzal', lines: [1],
    geo: [5.34, 2.01], schema: [860, 560], label: 'r',
    theme: 'Волны Оби',
    about: 'Односводчатый зал с волной по потолку. На торце — мозаика с пароходом.',
    exits: ['Речной вокзал, набережная', 'Нагорный парк'],
  },
  demidovskaya: {
    id: 'demidovskaya', name: 'Демидовская площадь', latin: 'Demidovskaya Ploshchad', lines: [1],
    geo: [4.26, 1.81], schema: [770, 470], label: 'r',
    theme: 'Горное дело',
    about: 'Пилоны из зелёной яшмы и бронзовые фонари. Станция о сереброплавильном заводе.',
    exits: ['Демидовский столп', 'Улица Ползунова'],
  },
  sovetov: {
    id: 'sovetov', name: 'Площадь Советов', latin: 'Ploshchad Sovetov', lines: [1, 2],
    geo: [3.89, -0.14], schema: [660, 360], label: 'r',
    theme: 'Парадный зал',
    about: 'Белый мрамор, арки и люстры. Единственная пересадка в сети.',
    exits: ['Площадь Советов', 'Проспект Ленина'],
  },
  oktyabrya: {
    id: 'oktyabrya', name: 'Площадь Октября', latin: 'Ploshchad Oktyabrya', lines: [1],
    geo: [3.36, -1.07], schema: [580, 280], label: 'r',
    theme: 'Конструктивизм',
    about: 'Красные клинья, чёрные балки и косой свет. Наверху — дом под шпилем.',
    exits: ['Дом под шпилем', 'Проспект Калинина'],
  },
  transmash: {
    id: 'transmash', name: 'Трансмаш', latin: 'Transmash', lines: [1],
    geo: [1.63, -3.85], schema: [500, 200], label: 'r',
    theme: 'Заводской цех',
    about: 'Стальные фермы на заклёпках, шестерни и тёплые цеховые лампы.',
    exits: ['Дом культуры', 'Проходная завода'],
  },
  kosmonavtov: {
    id: 'kosmonavtov', name: 'Проспект Космонавтов', latin: 'Prospekt Kosmonavtov', lines: [1],
    geo: [1.02, -4.72], schema: [420, 120], label: 'r',
    theme: 'Орбита',
    about: 'Тёмный свод со звёздами и кольца света над платформой.',
    exits: ['Проспект Космонавтов', 'Проспект Ленина'],
  },
  vokzal: {
    id: 'vokzal', name: 'Вокзал', latin: 'Vokzal', lines: [2],
    geo: [2.69, -0.55], schema: [540, 440], label: 'b',
    theme: 'Дебаркадер',
    about: 'Клёпаные арки, травертин и большие часы, как на старом вокзале.',
    exits: ['Железнодорожный вокзал', 'Площадь Победы'],
  },
  malakhova: {
    id: 'malakhova', name: 'Улица Малахова', latin: 'Ulitsa Malakhova', lines: [2],
    geo: [-1.64, 0.26], schema: [400, 440], label: 'b',
    theme: 'Восьмидесятые',
    about: 'Оранжевая керамика, белые кессоны и круглые светильники.',
    exits: ['Улица Малахова', 'Торговый центр'],
  },
  pavlovsky: {
    id: 'pavlovsky', name: 'Павловский тракт', latin: 'Pavlovsky Trakt', lines: [2],
    geo: [-3.23, 0.06], schema: [260, 440], label: 'b',
    theme: 'Ночная трасса',
    about: 'Чёрный зал, по которому бегут линии света, как фары на тракте.',
    exits: ['Павловский тракт', 'Улица Попова'],
  },
  vlasikha: {
    id: 'vlasikha', name: 'Власиха', latin: 'Vlasikha', lines: [2],
    geo: [-9.32, 5.54], schema: [140, 540], label: 'b',
    theme: 'Ленточный бор',
    about: 'Деревянные колонны ветвятся под потолком, как сосны ленточного бора.',
    exits: ['Посёлок Власиха', 'Ленточный бор'],
  },
};

export const FARE = 40;
export const CARD_PRICE = 100;

/** Direction: +1 towards the end of the line (track 1), -1 towards its start (track 2). */
export type Dir = 1 | -1;

export const lineIndex = (line: LineId, st: StationId): number => LINES[line].stations.indexOf(st);

export function nextStation(line: LineId, st: StationId, dir: Dir): StationId | null {
  return LINES[line].stations[lineIndex(line, st) + dir] ?? null;
}

export function terminus(line: LineId, dir: Dir): StationId {
  const s = LINES[line].stations;
  return dir > 0 ? s[s.length - 1] : s[0];
}

/** Trains in this direction terminate here. */
export const isTerminal = (line: LineId, st: StationId, dir: Dir): boolean => nextStation(line, st, dir) === null;

export interface RouteLeg {
  line: LineId;
  dir: Dir;
  from: StationId;
  to: StationId;
  stops: number;
}

/** Route between stations: at most one transfer, at Ploshchad Sovetov. */
export function planRoute(from: StationId, to: StationId): RouteLeg[] {
  if (from === to) return [];
  const leg = (line: LineId, a: StationId, b: StationId): RouteLeg => {
    const d = lineIndex(line, b) - lineIndex(line, a);
    return { line, dir: d > 0 ? 1 : -1, from: a, to: b, stops: Math.abs(d) };
  };
  const common = STATIONS[from].lines.find((l) => STATIONS[to].lines.includes(l));
  if (common) return [leg(common, from, to)];
  return [leg(STATIONS[from].lines[0], from, 'sovetov'), leg(STATIONS[to].lines[0], 'sovetov', to)];
}

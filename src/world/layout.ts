/** Floor plans of the ticket halls: plain numbers shared by the builder, the player and the passengers. */
import type { StationId } from '../data/network';

/** Height of the ticket hall floor above the platform. */
export const RISE = 11;
/** Street level. */
export const GROUND = 16.4;
/** Escalator knees: platform end and ticket hall end. */
export const ESC_Z0 = -50;
export const ESC_Z1 = -50 - RISE / Math.tan(Math.PI / 6);
export const BELT = 0.85;
/** Ticket hall depth and the underpass behind it. */
export const ROOM = { z0: -97, z1: -72.3 };
export const PASS = { z0: -103, z1: -97.3, x: 27, top: RISE + 3.1 };
/** Street stairs: x range on each side, bottom and top z. */
export const STAIR = { x0: 21, x1: 27, z0: -97, z1: -84.54, hole: -95.3 };

export const escalatorY = (z: number) => Math.max(0, Math.min(RISE, (ESC_Z0 - z) * Math.tan(Math.PI / 6)));

/** A place against a wall or in the room; ry is the direction it faces. */
export interface Spot { x: number; z: number; ry: number }
/** Belt speed along z: positive runs down to the trains. */
export interface Lane { x: number; belt: number }
export interface Layout {
  /** Half width and height of the room. */
  half: number; top: number;
  gateZ: number;
  /** Gates on each side of the attendant's booth. */
  gates: number;
  lanes: Lane[];
  /** Fixed stairs between the escalators. */
  stair?: [number, number];
  machines: Spot[];
  /** Ticket windows, at the glass. */
  windows: Spot[];
  /** Free-standing ticket office instead of a room behind the wall. */
  kiosk?: { x0: number; z0: number; x1: number; z1: number };
}

const E = Math.PI / 2, W = -Math.PI / 2, S = Math.PI, N = 0;
const three: Lane[] = [{ x: -1.65, belt: BELT }, { x: 0, belt: -BELT }, { x: 1.65, belt: -BELT }];
const four: Lane[] = [{ x: -2.55, belt: BELT }, { x: -0.85, belt: BELT }, { x: 0.85, belt: -BELT }, { x: 2.55, belt: -BELT }];
const pair: Lane[] = [{ x: -2.1, belt: BELT }, { x: 2.1, belt: -BELT }];
const row = (x: number, ry: number, zs: number[]): Spot[] => zs.map((z) => ({ x, z, ry }));

export const LAYOUTS: Record<StationId, Layout> = {
  rechnoy: { half: 12, top: 4.4, gateZ: -83, gates: 4, lanes: three, machines: row(-11.58, E, [-87.4, -89.6, -91.8]), windows: row(12, W, [-91.4, -88.2]) },
  demidovskaya: { half: 12, top: 4.7, gateZ: -82.4, gates: 4, lanes: three, machines: row(-11.66, E, [-86.6, -89.6, -92.6]), windows: row(12, W, [-92.4, -89.6, -86.8]) },
  sovetov: { half: 12, top: 4.9, gateZ: -81.6, gates: 5, lanes: four, machines: [...row(-11.66, E, [-85.2, -87.4, -92.4, -94.6])], windows: row(12, W, [-92.6, -89.9, -87.2]) },
  oktyabrya: { half: 12, top: 4.5, gateZ: -82, gates: 4, lanes: three, machines: [...row(-8.5, S, [-88.4]), { x: -9.8, z: -88.4, ry: S }, { x: -11.1, z: -88.4, ry: S }], windows: [{ x: 7.6, z: -90.7, ry: W }, { x: 9.3, z: -92.4, ry: S }], kiosk: { x0: 7.6, z0: -92.4, x1: 11, z1: -89 } },
  transmash: { half: 12, top: 4.8, gateZ: -83, gates: 4, lanes: three, machines: [{ x: -7.4, z: -96.6, ry: N }, { x: -8.8, z: -96.6, ry: N }, { x: -10.2, z: -96.6, ry: N }], windows: row(12, W, [-90.8, -87.4]) },
  kosmonavtov: { half: 11.4, top: 4.7, gateZ: -84, gates: 4, lanes: three, machines: row(-10.9, E, [-88.6, -90.6, -92.6]), windows: row(11.4, W, [-92, -89]) },
  vokzal: { half: 12, top: 4.9, gateZ: -81.6, gates: 5, lanes: pair, stair: [-1.2, 1.2], machines: row(-11.66, E, [-85, -87.2, -89.4]), windows: row(12, W, [-94, -91.4, -88.8, -86.2]) },
  malakhova: { half: 12, top: 4.05, gateZ: -84, gates: 4, lanes: three, machines: row(11.5, W, [-87.6, -89.8, -92]), windows: row(-12, E, [-91.2, -88.2]) },
  pavlovsky: { half: 12, top: 4.2, gateZ: -82, gates: 5, lanes: three, machines: [{ x: -7.6, z: -90, ry: S }, { x: -8.9, z: -90, ry: S }, { x: -10.2, z: -90, ry: S }], windows: [{ x: 7.8, z: -89.8, ry: W }, { x: 9.6, z: -91.6, ry: S }], kiosk: { x0: 7.8, z0: -91.6, x1: 11.2, z1: -88 } },
  vlasikha: { half: 10, top: 4.9, gateZ: -83, gates: 3, lanes: three, machines: row(-9.5, E, [-88.2, -90.6]), windows: row(10, W, [-89.4]) },
  pokrovskaya: { half: 11, top: 4.8, gateZ: -83, gates: 4, lanes: three, machines: row(-10.6, E, [-86.6, -89, -91.4]), windows: row(11, W, [-91.4, -88]) },
  yubileyny: { half: 12, top: 4.9, gateZ: -81.8, gates: 4, lanes: pair, stair: [-1.2, 1.2], machines: row(-11.3, E, [-86, -88, -90]), windows: [{ x: 7.2, z: -88.8, ry: W }, { x: 9, z: -90.6, ry: S }], kiosk: { x0: 7.2, z0: -90.6, x1: 10.8, z1: -87 } },
  potok: { half: 11.6, top: 4.5, gateZ: -84, gates: 4, lanes: three, machines: [{ x: 7.6, z: -96.5, ry: N }, { x: 8.9, z: -96.5, ry: N }, { x: 10.2, z: -96.5, ry: N }], windows: row(-11.6, E, [-92, -89]) },
  izumrudny: { half: 11.6, top: 4.8, gateZ: -82.6, gates: 4, lanes: three, machines: row(-11.1, E, [-86.4, -88.4, -90.4]), windows: row(11.6, W, [-91.6, -88.4]) },
};
/** Where a customer stands in front of a machine or a window. */
export const front = (s: Spot, d = 1): { x: number; z: number } => ({ x: s.x + Math.sin(s.ry) * d, z: s.z + Math.cos(s.ry) * d });
/** Seat of the clerk behind a window. */
export const clerk = (s: Spot): Spot => ({ x: s.x - Math.sin(s.ry) * 1.05, z: s.z - Math.cos(s.ry) * 1.05, ry: s.ry });

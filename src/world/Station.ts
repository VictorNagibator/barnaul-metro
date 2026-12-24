/** A complete station: platform halls, ticket hall, interchange and the street above. */
import * as THREE from 'three';
import { Builder, disposeGroup } from '../gfx/Builder';
import { M } from '../gfx/materials';
import { STATIONS, type StationId, type StationInfo } from '../data/network';
import { World, type Box } from '../core/Physics';
import { hashStr } from '../core/math';
import { buildHall, type Hall } from './Hall';
import { Escalators } from './Escalators';
import { Gates } from './Gates';
import { buildTransfer, buildVestibule } from './Vestibule';
import { Street, type DayTime } from '../street/Street';
import { EDGE, HALF } from './parts';
import { TRAIN_HALF } from '../train/Train';

/** X offset of the second platform hall at the interchange. */
export const HALL_B = 48;

export class Station {
  readonly info: StationInfo;
  readonly world = new World();
  readonly group = new THREE.Group();
  readonly vest = new THREE.Group();
  readonly transfer = new THREE.Group();
  halls: Hall[] = [];
  escalators!: Escalators;
  gates!: Gates;
  street!: Street;
  /** Keeps people off the track while no train stands there; keyed by line and direction. The ends beyond the train stay closed. */
  readonly guards = new Map<string, Box>();

  private constructor(id: StationId) { this.info = STATIONS[id]; }

  static async build(id: StationId, time: DayTime, breathe: () => Promise<void>): Promise<Station> {
    const s = new Station(id), { world, info } = s;
    info.lines.forEach((line, i) => {
      const ox = i * HALL_B;
      for (const dir of [1, -1] as const) { const x = ox - dir * EDGE; s.guards.set(`${line}${dir}`, world.box(x - 0.05, 0, -TRAIN_HALF, x + 0.05, 2.5, TRAIN_HALF)); for (const e of [-1, 1]) world.box(x - 0.05, 0, e * TRAIN_HALF, x + 0.05, 2.5, e * HALF); }
    });
    for (const [i, line] of info.lines.entries()) { s.halls.push(buildHall(id, line, i * HALL_B, { south: i === 0, north: info.lines.length > 1 }, world)); await breathe(); }
    const b = new Builder(), seed = hashStr(id) % 97, spec = s.halls[0].spec;
    s.escalators = new Escalators(s.vest, b, world, spec.end, M('wood', 0xa9774a, { rough: 0.42 }), seed);
    await breathe();
    buildVestibule(s.vest, b, world, info, spec, seed);
    s.gates = new Gates(s.vest, b, world);
    b.build(s.vest);
    await breathe();
    if (info.lines.length > 1) { const tb = new Builder(); buildTransfer(tb, s.transfer, world, HALL_B, spec.end, spec.frame); tb.build(s.transfer); await breathe(); }
    s.street = new Street(info, world);
    s.street.time = time;
    await s.street.build(breathe);
    s.group.add(...s.halls.map((h) => h.group), s.vest, s.transfer, s.street.group);
    for (const h of s.halls) for (const f of h.tick) f(0, 0);
    return s;
  }

  dispose() { this.street.dispose(); disposeGroup(this.group); }
}

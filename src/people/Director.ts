/** Behaviour of passengers: they come from the street, pay, wait, board, ride, leave and stroll. */
import type { Crowd, Person } from './Crowd';
import type { Station } from '../world/Station';
import { HALL_B } from '../world/Station';
import type { Track } from '../train/Dispatcher';
import type { Slot } from '../train/Train';
import { GATE_Z, type Gate } from '../world/Gates';
import { ESC_Z0, ESC_Z1, LANES, RISE } from '../world/Escalators';
import { CASH_Z, GROUND, STAIR } from '../world/Vestibule';
import { clamp, damp, pick, rng } from '../core/math';
import type { LineId, Dir } from '../data/network';

interface Way { x: number; z: number; gate?: Gate; /** Acceptable distance. */ r?: number }
type Mode = 'walk' | 'wait' | 'ride' | 'still' | 'stroll';
interface Agent {
  p: Person; mode: Mode; path: Way[]; speed: number; track: string | null; train: Track | null; slot: Slot | null;
  /** Called when the path ends. */
  done: (() => void) | null;
  stuck: number; ghost: number; last: number; pause: number; boarding: boolean; seat: { taken: boolean } | null; home: Way | null;
}

const key = (line: LineId, dir: Dir) => `${line}${dir}`;

export class Director {
  private agents = new Set<Agent>();
  private r = rng(20261225);
  private st!: Station;
  private spawnIn = 0;
  constructor(private crowd: Crowd) {}

  private make(x: number, y: number, z: number): Agent | null {
    const p = this.crowd.spawn(this.r); if (!p) return null;
    p.x = x; p.y = y; p.z = z; p.ry = this.r() * 6.28; p.shadow = true;
    const a: Agent = { p, mode: 'still', path: [], speed: 1.15 + this.r() * 0.45, track: null, train: null, slot: null, done: null, stuck: 0, ghost: 0, last: 0, pause: 0, boarding: false, seat: null, home: null };
    this.agents.add(a);
    return a;
  }
  private kill(a: Agent) { if (a.slot) a.slot.who = null; if (a.seat) a.seat.taken = false; this.crowd.remove(a.p); this.agents.delete(a); }

  /** Remove everyone except passengers of the train being ridden. */
  clear(keep: Track | null) { for (const a of [...this.agents]) if (!(keep && a.mode === 'ride' && a.train === keep)) this.kill(a); }

  enter(st: Station, tracks: Track[], ridden: Track | null) {
    this.st = st;
    // Passengers of the ridden train now belong to the new track object.
    if (ridden) for (const a of this.agents) if (a.train?.train === ridden.train) a.train = ridden;
    for (const t of tracks) { const no = t.train === ridden?.train ? 5 : 7; if (this.boards(t)) for (let i = 0; i < no; i++) this.placeWaiting(t); }
    for (let i = 0; i < 6; i++) this.inbound(tracks, true);
    this.staff();
    for (let i = 0; i < 13; i++) this.stroller();
  }
  private boards(t: Track) { const s = this.st.info.id; return !(t.dir > 0 ? this.last(t.line) === s : this.first(t.line) === s); }
  private last(l: LineId) { return l === 1 ? 'kosmonavtov' : 'vlasikha'; }
  private first(l: LineId) { return l === 1 ? 'rechnoy' : 'sovetov'; }
  private hallX(line: LineId) { return line === this.st.info.lines[0] ? 0 : HALL_B; }

  private staff() {
    const put = (x: number, y: number, z: number, ry: number, arm = 0) => { const a = this.make(x, y, z); if (a) { a.p.ry = ry; a.p.arm = arm; } };
    put(11.35, RISE, CASH_Z - 1.9, -Math.PI / 2); put(11.35, RISE, CASH_Z + 1.9, -Math.PI / 2, 1); put(0.2, RISE, GATE_Z + 0.1, Math.PI); put(2.4, RISE, -95.2, Math.PI * 0.9);
  }

  // ---------- paths
  private spot(t: Track): Way { const s = -t.dir; return { x: this.hallX(t.line) + s * (4.25 + this.r() * 0.65), z: (this.r() - 0.5) * 72 }; }
  /** From the ticket hall down to the platform of a line. */
  private descend(line: LineId): Way[] {
    const g = pick(this.r, this.st.gates.list.filter((q) => q.kind === 'in')), l = LANES[0].x + (this.r() - 0.5) * 0.3, w = [{ x: g.x, z: GATE_Z - 1.6 }, { x: g.x, z: GATE_Z - 0.7, gate: g, r: 0.2 }, { x: g.x, z: GATE_Z + 1.6 }, { x: l, z: ESC_Z1 - 2.2, r: 0.35 }, { x: l, z: ESC_Z0 + 2.6, r: 0.5 }, { x: l * 0.7, z: -43 }];
    return this.hallX(line) ? [...w, ...this.cross(1)] : w;
  }
  /** Interchange passage; way = 1 from the first hall to the second. */
  private cross(way: 1 | -1): Way[] {
    const a = way > 0 ? 0 : HALL_B, b = HALL_B - a, o = way > 0 ? -1.9 : 1.9;
    return [{ x: a + o, z: 30 }, { x: a + o, z: 44 }, { x: a + o, z: 58.6 }, { x: a + way * 3, z: 60.6 + o * 0.6 }, { x: b - way * 3, z: 60.6 + o * 0.6 }, { x: b + o, z: 58.6 }, { x: b + o, z: 44 }, { x: b + o, z: 38 }];
  }
  private ascend(line: LineId): Way[] {
    const g = pick(this.r, this.st.gates.list.filter((q) => q.kind === 'out')), l = LANES[this.r() < 0.5 ? 1 : 2].x + (this.r() - 0.5) * 0.3, side = this.r() < 0.5 ? 1 : -1, o = 1.5 + this.r() * 0.6;
    const w: Way[] = [{ x: l * 0.7, z: -40 }, { x: l, z: ESC_Z0 + 2.4, r: 0.35 }, { x: l, z: ESC_Z1 - 2.6, r: 0.5 }, { x: g.x, z: GATE_Z + 1.6 }, { x: g.x, z: GATE_Z + 0.7, gate: g, r: 0.2 }, { x: g.x, z: GATE_Z - 1.6 }, { x: 2, z: -96 }, { x: 2, z: -99 }, ...this.stairs(side, o, true)];
    return this.hallX(line) ? [...this.cross(-1), ...w] : w;
  }
  private stairs(side: number, o: number, up: boolean): Way[] {
    const x = side * 24 + (up ? 1 : -1) * o, w = [{ x: side * 21, z: -100.5 }, { x, z: STAIR.z0 - 0.8 }, { x, z: STAIR.z1 + 0.6 }, { x, z: STAIR.z1 + 4 }, { x: side * 18, z: -40 - this.r() * 30 }];
    return up ? w : w.reverse();
  }

  // ---------- population
  private placeWaiting(t: Track) {
    const s = this.spot(t), hall = this.st.halls.find((h) => h.line === t.line)!, a = this.make(s.x, 0, s.z); if (!a) return;
    a.track = key(t.line, t.dir); a.home = s;
    const free = hall.seats.filter((q) => !q.taken);
    if (free.length && this.r() < 0.3) { const q = pick(this.r, free); q.taken = true; a.seat = q; a.p.x = q.x; a.p.z = q.z; a.p.ry = q.ry; a.p.sit = 1; a.mode = 'wait'; a.p.arm = this.r() < 0.4 ? 1 : 0; } else this.wait(a, t);
  }
  private wait(a: Agent, t: Track) { a.mode = 'wait'; a.path = []; a.p.ry = -t.dir * Math.PI / 2 + (this.r() - 0.5) * 0.9; a.p.arm = this.r() < 0.35 ? 1 : 0; a.boarding = false; }

  private inbound(tracks: Track[], anywhere: boolean) {
    const open = tracks.filter((t) => this.boards(t) && this.count(key(t.line, t.dir)) < 9); if (!open.length) return;
    const t = pick(this.r, open), side = this.r() < 0.5 ? 1 : -1, path = [...this.stairs(side, 1.5 + this.r() * 0.6, false), { x: -2, z: -99 }, { x: -2, z: -96 }, ...this.descend(t.line)];
    let i = 0; if (anywhere) i = Math.floor(this.r() * (path.length - 4));
    const s = path[i], y = this.st.world.ground(s.x, s.z, i < 2 ? GROUND + 0.3 : i < 9 ? RISE + 0.4 : 0.4)?.y ?? 0, a = this.make(s.x, i < 3 ? GROUND : y, s.z); if (!a) return;
    a.track = key(t.line, t.dir); a.mode = 'walk'; const sp = this.spot(t); a.home = sp; a.path = [...path.slice(i + 1), sp]; a.done = () => this.wait(a, t);
  }
  private count(k: string) { let n = 0; for (const a of this.agents) if (a.track === k) n++; return n; }

  private stroller() {
    const w = this.st.street.walk, s = pick(this.r, w), a = this.make(s[0] + (this.r() - 0.5) * 2, GROUND, s[1] + (this.r() - 0.5) * 6); if (!a) return;
    a.mode = 'stroll'; this.nextStroll(a);
  }
  private nextStroll(a: Agent) {
    // Stay on the same side of the avenue.
    const w = this.st.street.walk.filter((q) => q[0] * a.p.x > 0), q = pick(this.r, w), to: Way = { x: q[0] + (this.r() - 0.5) * 2, z: q[1] + (this.r() - 0.5) * 4, r: 1 };
    a.path = this.around(a.p, to); a.done = () => { a.pause = this.r() < 0.4 ? 3 + this.r() * 8 : 0; a.p.arm = a.pause && this.r() < 0.5 ? 1 : 0; this.nextStroll(a); };
  }

  /** Walk around the entrance pavilion instead of falling down its stairs. */
  private around(p: { x: number; z: number }, to: Way): Way[] {
    const s = Math.sign(p.x) || 1, hits = (a: { x: number; z: number }, b: { x: number; z: number }) => { for (let i = 0; i <= 40; i++) { const x = (a.x + ((b.x - a.x) * i) / 40) * s, z = a.z + ((b.z - a.z) * i) / 40; if (x > 20 && x < 28 && z > -97 && z < -83.5) return true; } return false; };
    if (!hits(p, to)) return [to];
    const c: Way[] = [[19.2, -82], [28.8, -82], [19.2, -98], [28.8, -98]].map(([x, z]) => ({ x: x * s, z }));
    for (const q of c) if (!hits(p, q) && !hits(q, to)) return [q, to];
    for (const q of c) for (const k of c) if (q !== k && !hits(p, q) && !hits(q, k) && !hits(k, to)) return [q, k, to];
    return [];
  }

  /** Fill an arriving train. */
  populate(t: Track) {
    const n = t.dir > 0 === (this.first(t.line) === this.st.info.id) && !this.boards(t) ? 0 : this.fresh(t) ? 0 : 24;
    for (let i = 0; i < n; i++) this.seatOne(t);
  }
  /** A train that starts its route here comes in empty. */
  private fresh(t: Track) { return (t.dir > 0 ? this.first(t.line) : this.last(t.line)) === this.st.info.id; }
  private seatOne(t: Track) {
    const free = t.train.slots.filter((s) => !s.who && (s.sit || this.r() < 0.25)); if (!free.length) return;
    const s = pick(this.r, free), a = this.make(0, 0, 0); if (!a) return; this.settle(a, t, s);
  }
  private settle(a: Agent, t: Track, s: Slot) { a.mode = 'ride'; a.train = t; a.slot = s; s.who = a.p; a.track = null; a.path = []; a.boarding = false; a.p.arm = s.sit ? (this.r() < 0.45 ? 1 : 0) : Math.abs(s.x) > 0.35 && this.r() < 0.6 ? 2 : 0; a.p.walk = 0; this.pin(a); }
  private pin(a: Agent) { const t = a.train!.train, s = a.slot!, [x, z] = t.toWorld(s.x, s.z); a.p.x = x; a.p.y = t.oy; a.p.z = z; a.p.ry = s.ry + (t.dir > 0 ? 0 : Math.PI); a.p.sit = s.sit ? 1 : 0; a.p.shadow = !s.sit; }

  /** Doors opened: some get off, then those waiting get on. */
  opened(t: Track) {
    const riders = [...this.agents].filter((a) => a.mode === 'ride' && a.train === t), all = !this.boards(t), n = all ? riders.length : Math.min(riders.length, 4 + Math.floor(this.r() * 6));
    riders.sort(() => this.r() - 0.5).slice(0, n).forEach((a, i) => {
      a.pause = 1.4 + i * (all ? 0.25 : 0.4); a.mode = 'walk'; a.slot!.who = null; a.slot = null; a.p.sit = 0; a.p.arm = 0; a.p.shadow = true;
      const [, dz] = t.train.doorNear(a.p.z), out = -t.dir;
      a.path = [{ x: t.train.wx - out * 0.1, z: dz + (this.r() - 0.5) * 0.5, r: 0.3 }, { x: this.hallX(t.line) + out * 5.0, z: dz + (this.r() - 0.5) * 0.4, r: 0.35 }, { x: this.hallX(t.line) + out * 2, z: dz + (this.hallX(t.line) ? 4 : -4) }, ...this.ascend(t.line)]; a.train = null; a.done = () => this.kill(a);
    });
    if (!this.boards(t)) return;
    for (const a of this.agents) if (a.mode === 'wait' && a.track === key(t.line, t.dir)) { a.pause = 3 + this.r() * 3.5; a.boarding = true; }
  }
  private board(a: Agent, t: Track) {
    const [, dz] = t.train.doorNear(a.p.z), out = -t.dir, free = t.train.slots.filter((s) => !s.who).map((s) => ({ s, d: Math.abs(t.train.toWorld(s.x, s.z)[1] - dz) + (s.sit ? 0 : 2) + this.r() * 3 })).sort((p, q) => p.d - q.d);
    if (!free.length) { a.boarding = false; return; }
    const s = free[0].s; s.who = a.p; a.slot = s; if (a.seat) { a.seat.taken = false; a.seat = null; }
    const [sx, sz] = t.train.toWorld(s.x, s.z); a.p.sit = 0; a.p.arm = 0; a.mode = 'walk'; a.boarding = false; a.train = t;
    const o = (this.r() - 0.5) * 0.5; a.path = [{ x: this.hallX(t.line) + out * 5.2, z: dz + o, r: 0.3 }, { x: t.train.wx - out * 0.1, z: dz + o, r: 0.3 }, { x: t.train.wx + (sx - t.train.wx) * 0.2, z: sz, r: 0.3 }]; a.done = () => this.settle(a, t, s);
  }
  /** A passenger is crossing the door line. */
  inDoor(t: Track): boolean { for (const a of this.agents) if (a.mode === 'walk' && a.p.y < 1 && t.train.blocked(a.p.x, a.p.z)) return true; return false; }
  cleared(t: Track) { for (const a of [...this.agents]) if (a.train === t) this.kill(a); }

  update(dt: number, tracks: Track[], px: number, py: number, pz: number) {
    if (!this.st) return;
    this.spawnIn -= dt; if (this.spawnIn < 0) { this.spawnIn = 2.2 + this.r() * 2.5; this.inbound(tracks, false); }
    const list = [...this.agents];
    for (const a of list) {
      const p = a.p;
      if (a.mode === 'ride') { this.pin(a); continue; }
      if (a.mode === 'still') { p.phase += dt * 0.6; continue; }
      a.pause = Math.max(0, a.pause - dt);
      if (a.mode === 'wait') {
        if (a.boarding && a.pause <= 0) { const t = tracks.find((k) => key(k.line, k.dir) === a.track); if (t && t.state === 'open' && t.t < 14.5) this.board(a, t); else a.boarding = false; }
        p.walk = damp(p.walk, 0, 8, dt); continue;
      }
      // Standing inside a train that has already left: just take the slot.
      if (a.train && a.slot && a.train.state !== 'open' && a.train.state !== 'closing') { this.settle(a, a.train, a.slot); continue; }
      if (a.pause > 0 || !a.path.length) { p.walk = damp(p.walk, 0, 8, dt); if (!a.path.length && a.done) { const d = a.done; a.done = null; d(); } continue; }
      const w = a.path[0], dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz);
      const g = this.st.world.ground(p.x, p.z, p.y + 0.1), belt = g?.floor.belt ?? 0;
      if (belt) {
        // Stand to the right and let the escalator do the work.
        p.z += belt * dt; p.x = damp(p.x, w.x, 3, dt); p.walk = damp(p.walk, 0, 8, dt); p.ry = turn(p.ry, belt > 0 ? 0 : Math.PI, 6 * dt); p.y = damp(p.y, g!.y, 14, dt); continue;
      }
      if (w.gate && !w.gate.passable) { if (d < 0.45) { w.gate.admit(2.6); p.walk = damp(p.walk, 0, 8, dt); continue; } }
      else if (d < (w.r ?? 0.7)) { if (w.gate) w.gate.admit(1.8); a.path.shift(); a.stuck = 0; if (!a.path.length && a.done) { const f = a.done; a.done = null; f(); } continue; }
      let sp = a.speed, ux = dx / (d || 1), uz = dz / (d || 1);
      if (a.ghost <= 0) {
        // Steer around others, wait behind a queue.
        for (const o of list) if (o !== a && Math.abs(o.p.y - p.y) < 1 && o.mode !== 'ride') {
          const ox = o.p.x - p.x, oz = o.p.z - p.z, od = Math.hypot(ox, oz); if (od > 0.95 || od < 1e-3) continue;
          const f = (ox * ux + oz * uz) / od; if (f > 0.7) sp *= clamp((od - 0.42) / 0.5, 0, 1); const k = (0.95 - od) * 0.5; ux -= (ox / od) * k; uz -= (oz / od) * k;
        }
        const qx = px - p.x, qz = pz - p.z, qd = Math.hypot(qx, qz);
        if (qd < 1.1 && Math.abs(py - p.y) < 1) { const f = (qx * ux + qz * uz) / (qd || 1); if (f > 0.6) sp *= clamp((qd - 0.5) / 0.6, 0.05, 1); ux -= (qx / (qd || 1)) * 0.6; uz -= (qz / (qd || 1)) * 0.6; }
      }
      const ul = Math.hypot(ux, uz) || 1; p.x += (ux / ul) * sp * dt; p.z += (uz / ul) * sp * dt;
      if (a.ghost <= 0 && !w.gate && !a.train) this.st.world.resolve(p, 0.2);
      a.ghost = Math.max(0, a.ghost - dt); a.stuck += dt; if (a.stuck > 1.6) { if (Math.abs(a.last - d) < 0.35) { if (a.mode === 'stroll') this.nextStroll(a); else a.ghost = 2.4; } a.last = d; a.stuck = 0; }
      if (g) p.y = damp(p.y, g.y, 14, dt);
      p.walk = damp(p.walk, sp > 0.15 ? 1 : 0, 8, dt); p.phase += dt * sp * 4.3; p.ry = turn(p.ry, Math.atan2(ux, uz), 7 * dt);
    }
  }

  /** Soft push so the player does not walk through people. */
  push(b: { x: number; y: number; z: number }, dt: number) {
    for (const a of this.agents) { if (Math.abs(a.p.y - b.y) > 1 || (a.mode === 'ride' && a.p.sit)) continue; const dx = b.x - a.p.x, dz = b.z - a.p.z, d = Math.hypot(dx, dz); if (d < 0.5 && d > 1e-3) { const k = Math.min(0.5 - d, 4 * dt); b.x += (dx / d) * k; b.z += (dz / d) * k; } }
  }
  get size() { return this.agents.size; }
}

function turn(a: number, b: number, k: number) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + clamp(d, -k, k); }

/** Minimal collision world: axis-aligned boxes for walls, rectangles and ramps for floors. */
import type { Lane, Ramp } from '../world/ramp';

export interface Box { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; on: boolean }
export interface Floor {
  x0: number; z0: number; x1: number; z1: number;
  /** Heights at the start and end of the slope axis. */
  y0: number; y1: number; axis: 'x' | 'z';
  /** Belt speed along the axis, m/s (escalators and moving walkways). */
  belt: number;
  surface: Surface;
  /** The plan shows this slope k times shorter than it is: movement along it slows down by the same factor. */
  k: number;
  /** The escalator this floor belongs to, or the depth of its fixed steps. */
  lane?: Lane; ramp?: Ramp; tread?: number;
  /** Any other shape: height at a point for someone at height y, or null beside it. */
  shape?: (x: number, z: number, y: number) => number | null;
}
export type Surface = 'stone' | 'snow' | 'metal' | 'train';

/** Upright prism with any outline: buildings that stand at an angle. */
export interface Prism { p: [number, number][]; y0: number; y1: number; x0: number; z0: number; x1: number; z1: number }

export interface Body { x: number; y: number; z: number }

const STEP = 0.55;

export class World {
  boxes: Box[] = [];
  floors: Floor[] = [];
  prisms: Prism[] = [];
  /** Extra collider lists owned by moving things (trains, gates). */
  dynamic: Box[][] = [];

  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box {
    const b = { x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1), on: true };
    this.boxes.push(b);
    return b;
  }
  prism(p: [number, number][], y0: number, y1: number) {
    const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
    this.prisms.push({ p, y0, y1, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) });
  }
  floor(x0: number, z0: number, x1: number, z1: number, y0: number, o: Partial<Floor> = {}): Floor {
    const f: Floor = { x0, z0, x1, z1, y0, y1: y0, axis: 'z', belt: 0, surface: 'stone', k: 1, ...o };
    this.floors.push(f);
    return f;
  }

  heightOn(f: Floor, x: number, z: number): number {
    const t = f.axis === 'z' ? (z - f.z0) / (f.z1 - f.z0) : (x - f.x0) / (f.x1 - f.x0);
    return f.y0 + (f.y1 - f.y0) * Math.min(1, Math.max(0, t));
  }

  /** Highest floor under the feet that can be stepped onto from height y. */
  ground(x: number, z: number, y: number): { y: number; floor: Floor } | null {
    let best: Floor | null = null, by = -Infinity;
    for (const f of this.floors) {
      if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
      const h = f.shape ? f.shape(x, z, y) : this.heightOn(f, x, z); if (h === null) continue;
      if (h <= y + STEP && h > by) { by = h; best = f; }
    }
    return best ? { y: by, floor: best } : null;
  }

  /** Push a vertical cylinder out of every overlapping box. */
  resolve(p: Body, r: number, height = 1.75) {
    for (let it = 0; it < 3; it++) {
      let hit = false;
      for (const list of [this.boxes, ...this.dynamic]) for (const b of list) {
        if (!b.on || p.y + 0.35 > b.y1 || p.y + height < b.y0) continue;
        const cx = Math.min(b.x1, Math.max(b.x0, p.x)), cz = Math.min(b.z1, Math.max(b.z0, p.z));
        const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        hit = true;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2), k = (r - d) / d;
          p.x += dx * k; p.z += dz * k;
        } else {
          // Centre is inside the box: leave through the nearest side.
          const l = p.x - b.x0, q = b.x1 - p.x, n = p.z - b.z0, f = b.z1 - p.z, m = Math.min(l, q, n, f);
          if (m === l) p.x = b.x0 - r; else if (m === q) p.x = b.x1 + r; else if (m === n) p.z = b.z0 - r; else p.z = b.z1 + r;
        }
      }
      for (const q of this.prisms) {
        if (p.y + 0.35 > q.y1 || p.y + height < q.y0 || p.x < q.x0 - r || p.x > q.x1 + r || p.z < q.z0 - r || p.z > q.z1 + r) continue;
        // Nearest point of the outline, and whether the centre is inside.
        let best = Infinity, bx = 0, bz = 0, inside = false;
        for (let i = 0, j = q.p.length - 1; i < q.p.length; j = i++) {
          const [ax, az] = q.p[j], [cx, cz] = q.p[i], ex = cx - ax, ez = cz - az, t = Math.min(1, Math.max(0, ((p.x - ax) * ex + (p.z - az) * ez) / (ex * ex + ez * ez || 1))), nx = ax + ex * t, nz = az + ez * t, d = (p.x - nx) ** 2 + (p.z - nz) ** 2;
          if (d < best) { best = d; bx = nx; bz = nz; }
          if (az > p.z !== cz > p.z && p.x < ((cx - ax) * (p.z - az)) / (cz - az) + ax) inside = !inside;
        }
        const d = Math.sqrt(best); if (!inside && d >= r) continue;
        hit = true; if (d < 1e-5) { p.x += r; continue; }
        const k = inside ? (d + r) / d : (d - r) / d; p.x += (bx - p.x) * k; p.z += (bz - p.z) * k;
      }
      if (!hit) return;
    }
  }
}

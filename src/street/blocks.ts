/** Buildings raised from real outlines: walls with whole windows, roofs, balconies, shops, log houses. */
import * as THREE from 'three';
import type { P2 } from '../gfx/Builder';
import { M, lamp, darkSteel, glass } from '../gfx/materials';
import { textSign } from '../gfx/signs';
import { hashStr, pick, rng } from '../core/math';
import { GROUND as G } from '../world/layout';
import type { StreetCtx } from './Street';
import { CELL, facade, shopFront, type FacadeStyle } from './facades';
import { frame, inset, inside, type Block, type Frame } from './places';

export interface Look {
  style: FacadeStyle; color: string;
  roof?: 'hip' | 'low' | 'flat'; roofColor?: number;
  /** Storey height. */
  fh?: number;
  /** Words for the signs; no list, no shops. */
  shops?: string[];
  /** Shops only on walls that look at the avenue unless told otherwise. */
  shopsAround?: boolean;
  balconies?: 'iron' | 'box';
  base?: number; trim?: number;
}
const shades = [0x6d3a30, 0x4d5a5a, 0x5a4a44, 0x74685c];

/** Texture strip without windows, for walls too short to hold one. */
function wall(c: StreetCtx, mat: THREE.Material, a: P2, b: P2, y0: number, y1: number, floors: number, shift: number) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / CELL));
  if (l < 2.3) c.b.wall(mat, a, b, y0, y1, 0.02, Math.min(0.42, l * 0.2), 0, floors * CELL); else c.b.wall(mat, a, b, y0, y1, shift * CELL, (shift + n) * CELL, 0, floors * CELL);
}

/** near adds the parts one can walk up to: shops, balconies, doors. */
export function raise(c: StreetCtx, block: Block, look: Look, near: boolean) {
  const { b } = c, r = rng(hashStr(`${block.cx | 0}:${block.cz | 0}`)), { p } = block, fh = look.fh ?? (look.style === 'stalin' ? 3.4 : 3.0), mat = facade(look.style, look.color), n = p.length;
  const trim = M('plaster', look.trim ?? (look.style === 'stalin' || look.style === 'classic' ? 0xf1ebdd : 0xb9bdbd), { rough: 0.85, snow: 0.9 }), dark = M('stone', look.base ?? 0x5b5e60, { rough: 0.8 }), snow = M('snow', 0xf1f5fa, { rough: 0.9 });
  // Which walls carry shops.
  const edges = p.map((a, i) => { const q = p[(i + 1) % n], l = Math.hypot(q[0] - a[0], q[1] - a[1]); return { a, q, l, nx: -(q[1] - a[1]) / l, nz: (q[0] - a[0]) / l, mx: (a[0] + q[0]) / 2, mz: (a[1] + q[1]) / 2 }; });
  const front = (e: (typeof edges)[number]) => near && !!look.shops && block.floors > 1 && e.l > 7 && (look.shopsAround || Math.abs(e.mx) < 62 && e.nx * Math.sign(e.mx) < -0.8);
  const shop = edges.some(front), base = shop ? 4 : look.style === 'garage' || look.style === 'mall' ? 0.25 : 0.8, floors = Math.max(1, block.floors - (shop ? 1 : 0)), top = G + base + floors * fh;
  edges.forEach((e, i) => {
    b.wall(dark, e.a, e.q, G - 0.3, G + base, 0, e.l, 0, base + 0.3); wall(c, mat, e.a, e.q, G + base, top, floors, (i * 5 + (r() * 4 | 0)) % 4);
  });
  // Roof.
  const over = (d: number) => inset(p, -d) ?? p, style = look.roof ?? 'flat';
  if (style === 'flat') {
    b.poly(snow, p, top + 0.02); const rim = over(0.12), inn = inset(p, 0.25) ?? p;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.wall(trim, rim[i], rim[j], top - 0.25, top + 0.55, 0, edges[i].l, 0, 0.8); if (near) b.wall(trim, inn[j], inn[i], top, top + 0.55, 0, edges[i].l, 0, 0.55); b.quad(trim, [rim[i][0], top + 0.55, rim[i][1]], [rim[j][0], top + 0.55, rim[j][1]], [inn[j][0], top + 0.55, inn[j][1]], [inn[i][0], top + 0.55, inn[i][1]]); }
    if (block.area > 220 && block.floors > 3) { const f = frame(p), k = Math.max(1, Math.round(f.w / 26)); for (let i = 0; i < k; i++) { const u = ((i + 0.5) / k - 0.5) * f.w, x = f.x + Math.cos(f.ry) * u, z = f.z - Math.sin(f.ry) * u; if (inside(x, z, p)) b.box(dark, x, top + 1.1, z, 3, 2.1, 4, { ry: f.ry }); } }
  } else {
    const rc = M('metal', look.roofColor ?? shades[hashStr(look.color + (block.cx | 0)) % 4], { rough: 0.7, metal: 0.2, snow: 0.95 }), eave = over(style === 'hip' ? 0.75 : 0.45), tilt = style === 'hip' ? 0.52 : 0.3; let up: P2[] | null = null, d = 0;
    for (const q of [9, 7.5, 6.4, 5.4, 4.4, 3.4, 2.4, 1.4]) { up = inset(p, q); if (up) { d = q; break; } }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.wall(trim, eave[i], eave[j], top - 0.1, top + 0.32, 0, edges[i].l, 0, 0.4); b.quad(trim, [eave[j][0], top - 0.1, eave[j][1]], [eave[i][0], top - 0.1, eave[i][1]], [p[i][0], top - 0.1, p[i][1]], [p[j][0], top - 0.1, p[j][1]]); }
    if (up) { const h = top + 0.32 + d * tilt; for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.quad(rc, [eave[i][0], top + 0.32, eave[i][1]], [eave[j][0], top + 0.32, eave[j][1]], [up[j][0], h, up[j][1]], [up[i][0], h, up[i][1]]); } b.poly(rc, up, h); if (near && block.floors > 1) { const br = M('brick', 0x9a5a48, { snow: 0.9 }); for (let i = 0; i < Math.min(7, block.area / 160); i++) { const q = up[Math.floor(r() * n)], t = (0.35 + r() * 0.4) * 0.3, x = q[0] + (block.cx - q[0]) * t, z = q[1] + (block.cz - q[1]) * t, on = inside(x, z, up); b.box(br, on ? x : q[0], h + (on ? 0.5 : 0.3), on ? z : q[1], 0.6, on ? 1.7 : 2.1, 0.9); } } } else b.poly(rc, eave, top + 0.32);
  }
  if (near && (look.style === 'stalin' || look.style === 'classic')) edges.forEach((e) => { if (e.l > 3) for (const [y, h, d] of [[G + base + 0.1, 0.3, 0.16], [top - 0.35, 0.5, 0.3], ...(floors > 2 ? [[G + base + fh, 0.18, 0.1]] : [])]) b.box(trim, e.mx + (e.nx * d) / 2, y, e.mz + (e.nz * d) / 2, e.l + d, h, d, { ry: -Math.atan2(e.q[1] - e.a[1], e.q[0] - e.a[0]) }); });
  if (near) for (const e of edges) {
    const cells = Math.round(e.l / CELL), cw = e.l / Math.max(1, cells), ry = -Math.atan2(e.q[1] - e.a[1], e.q[0] - e.a[0]), at = (u: number, y: number, d: number, fn: () => void) => { const t = u / e.l; b.at(e.a[0] + (e.q[0] - e.a[0]) * t + e.nx * d, y, e.a[1] + (e.q[1] - e.a[1]) * t + e.nz * d, ry, fn); };
    if (front(e)) {
      const k = Math.max(1, Math.round(e.l / 12.8)), sf = shopFront(), off = 0.07;
      for (let i = 0; i < k; i++) { const pt = (t: number): [number, number] => [e.a[0] + (e.q[0] - e.a[0]) * t + e.nx * off, e.a[1] + (e.q[1] - e.a[1]) * t + e.nz * off], s = pt(i / k), t = pt((i + 1) / k); b.quad(sf, [s[0], G + 0.35, s[1]], [t[0], G + 0.35, t[1]], [t[0], G + 3.35, t[1]], [s[0], G + 3.35, s[1]], 'unit'); }
      at(e.l / 2, G + 3.86, 0.16, () => b.box(trim, 0, 0, 0, e.l + 0.3, 0.26, 0.4, { bevel: 0.04 }));
      for (let i = 0; i < k; i++) { const t = pick(r, look.shops!), u = (e.l * (i + 0.5)) / k, w = Math.min(4.8, e.l / k - 0.6), bd = M(null, ['#d9372c', '#1f8a4c', '#1d6fd1', '#e39a1f', '#7a3fa0', '#23282c'][hashStr(t) % 6], { rough: 0.5, glow: 0.35 }), sg = textSign(w - 0.2, 0.6, t, { bg: 'rgba(0,0,0,0)', fg: '#fff', glow: 1.7, align: 'center' }); (sg.material as THREE.Material).transparent = true; at(u, G + 3.5, 0.14, () => b.box(bd, 0, 0, 0, w, 0.64, 0.12, { bevel: 0.02 })); const tt = u / e.l; c.add(sg, e.a[0] + (e.q[0] - e.a[0]) * tt + e.nx * 0.215, G + 3.5, e.a[1] + (e.q[1] - e.a[1]) * tt + e.nz * 0.215, Math.atan2(e.nx, e.nz)); }
    } else if (cells >= 5 && block.kind !== 'mall' && block.kind !== 'plant' && block.kind !== 'shed') for (let i = 0; i < Math.max(1, Math.round(cells / 7)); i++) {
      // Entrance porch with a lamp.
      const u = (e.l * (i + 0.5)) / Math.max(1, Math.round(cells / 7)); at(u, G, 0, () => { b.box(dark, 0, 0.15, 0.75, 2.6, 0.3, 1.5); b.box(M(null, 0x3b2f29, { rough: 0.7 }), 0, 1.42, 0.03, 1.4, 2.24, 0.1); b.box(trim, 0, 2.9, 0.78, 2.8, 0.14, 1.6); b.box(c.lampMat, 0, 2.8, 0.4, 0.3, 0.05, 0.3); });
    }
    if (look.balconies && cells >= 4) for (let i = 1; i < cells - 1; i += look.balconies === 'iron' ? 4 : 3) for (let f = shop || base > 1 ? 0 : 1; f < floors; f++) {
      if (look.balconies === 'iron' && f % 2 === 0 && floors > 3) continue; const y = G + base + f * fh + (look.balconies === 'iron' ? 0.4 : 0.12);
      at((i + 0.5) * cw, y, 0, () => {
        if (look.balconies === 'iron') { b.box(trim, 0, 0, 0.5, 2.3, 0.16, 1.0, { bevel: 0.03 }); const m = darkSteel(); for (let k = 0; k < 9; k++) b.box(m, -1.08 + k * 0.27, 0.5, 0.95, 0.03, 0.85, 0.03); b.box(m, 0, 0.94, 0.95, 2.24, 0.05, 0.05); for (const s of [-1, 1]) { b.box(m, s * 1.1, 0.94, 0.5, 0.05, 0.05, 0.95); b.box(m, s * 1.1, 0.5, 0.7, 0.03, 0.85, 0.03); } }
        else { const glazed = r() < 0.62, col = pick(r, [0xe6e8e6, 0xb9c4c8, 0x9fb08c, 0xc9b28a, 0x7f98a8]); b.box(trim, 0, 0, 0.55, 2.7, 0.14, 1.1); b.box(M(null, col, { rough: 0.6, snow: 0.7 }), 0, 0.55, 1.06, 2.7, 1.0, 0.05); for (const s of [-1, 1]) b.box(M(null, col, { rough: 0.6, snow: 0.7 }), s * 1.33, 0.55, 0.55, 0.05, 1.0, 1.05); if (glazed) { b.box(glass(0x7f98a8, 0.55), 0, 1.72, 1.05, 2.66, 1.34, 0.03); for (const q of [-1.33, -0.44, 0.44, 1.33]) b.box(M(null, 0xf2f3f2, { rough: 0.5 }), q, 1.72, 1.066, 0.06, 1.33, 0.05); b.box(M(null, 0xf2f3f2, { rough: 0.5, snow: 0.9 }), 0, 2.42, 0.55, 2.8, 0.08, 1.2); } }
      });
    }
  }
  if (near) c.world.prism(p, G - 1, G + 30);
}

/** Log house with carved window frames; two floors make a merchant's town house. */
export function izba(c: StreetCtx, f: Frame, floors: number, r: () => number, o: { log?: number; trim?: number; roof?: number } = {}) {
  const { b } = c, w = Math.min(f.w, 16), d = Math.min(f.d, 11), fh = 2.75, h = fh * floors + 0.45, log = M(o.log && o.log > 0xffffff ? 'wood' : 'log', (o.log ?? pick(r, [0x7d5f45, 0x5f4a38, 0x8d6a48, 0x6b5a4c, 0x4f4238])) & 0xffffff, { rough: 0.9 }), rf = M('metal', o.roof ?? pick(r, [0x6d3a30, 0x3f5a4a, 0x4a5560, 0x6e6a64]), { rough: 0.7, snow: 1 }), wh = M(null, 0xf3f3ee, { rough: 0.6, snow: 0.5 }), tr = M(null, o.trim ?? pick(r, [0xf1f0e8, 0x3f7fb0, 0xf1f0e8, 0x2f8a78, 0x8fb4c8]), { rough: 0.6 }), pane = lamp(0xffc878, 0.9), base = M('brick', 0x9a7a6a, { rough: 0.9, snow: 0.8 }), low = floors > 1 && r() < 0.35;
  b.at(f.x, G, f.z, f.ry, () => {
    b.box(base, 0, 0.25, 0, w + 0.16, 0.7, d + 0.16); b.box(low ? M('plaster', 0xe9e2d2, { rough: 0.9 }) : log, 0, 0.5 + fh / 2, 0, w, fh, d); if (floors > 1) b.box(log, 0, 0.5 + fh + (h - fh) / 2, 0, w + 0.02, h - fh, d + 0.02); else b.box(log, 0, 0.5 + h / 2, 0, w - 0.02, h, d - 0.02);
    for (const s of [-1, 1]) for (const q of [-1, 1]) b.box(floors > 1 ? tr : log, (s * w) / 2, 0.5 + h / 2, (q * d) / 2, 0.3, h, 0.3);
    const e = 0.65, rh = Math.min(3.2, d * 0.32), y = 0.5 + h;
    if (floors > 1) { // hipped roof with a carved cornice
      const W = w / 2 + e, D = d / 2 + e, k = Math.max(0, W - D); b.quad(rf, [-W, y, D], [W, y, D], [k, y + rh, 0], [-k, y + rh, 0]); b.quad(rf, [W, y, -D], [-W, y, -D], [-k, y + rh, 0], [k, y + rh, 0]); b.quad(rf, [W, y, D], [W, y, -D], [k, y + rh, 0], [k, y + rh, 0]); b.quad(rf, [-W, y, -D], [-W, y, D], [-k, y + rh, 0], [-k, y + rh, 0]); b.box(tr, 0, y - 0.1, 0, W * 2, 0.16, D * 2);
      for (let q = -W + 0.2; q < W; q += 0.42) for (const s of [-1, 1]) b.box(tr, q, y - 0.32, s * D, 0.2, 0.32, 0.04, { rz: Math.PI / 4 }); for (let q = -D + 0.2; q < D; q += 0.42) for (const s of [-1, 1]) b.box(tr, s * W, y - 0.32, q, 0.04, 0.32, 0.2, { rx: Math.PI / 4 });
    } else {
      for (const s of [-1, 1]) { const a: [number, number, number] = [-w / 2 - e, y + rh, 0], q: [number, number, number] = [w / 2 + e, y + rh, 0], z = s * (d / 2 + e), lo = y - rh * (e / (d / 2)); if (s > 0) { b.quad(rf, [a[0], lo, z], [q[0], lo, z], q, a); b.quad(log, [q[0], lo - 0.03, z], [a[0], lo - 0.03, z], a, q); } else { b.quad(rf, [q[0], lo, z], [a[0], lo, z], a, q); b.quad(log, [a[0], lo - 0.03, z], [q[0], lo - 0.03, z], q, a); } b.box(tr, 0, lo + 0.02, z, w + e * 2, 0.16, 0.06); }
      for (const s of [-1, 1]) { b.quad(log, ...((s > 0 ? [[w / 2, y, d / 2], [w / 2, y, -d / 2], [w / 2, y + rh, 0], [w / 2, y + rh, 0]] : [[-w / 2, y, -d / 2], [-w / 2, y, d / 2], [-w / 2, y + rh, 0], [-w / 2, y + rh, 0]]) as [[number, number, number], [number, number, number], [number, number, number], [number, number, number]])); const l = Math.hypot(d / 2 + e, rh * (1 + e / (d / 2))); for (const q of [-1, 1]) b.box(tr, s * (w / 2 + e), y + rh - (rh * (1 + e / (d / 2))) / 2, (q * (d / 2 + e)) / 2, 0.05, 0.2, l, { rx: q * Math.atan2(rh, d / 2) }); }
    }
    const win = (px: number, py: number, pz: number, ry: number) => b.at(px, py, pz, ry, () => {
      b.box(tr, 0, 0, 0.04, 1.36, 1.72, 0.08); b.box(wh, 0, 0, 0.08, 1.02, 1.3, 0.06); b.box(pane, 0, 0, 0.105, 0.86, 1.14, 0.03); b.box(wh, 0, 0, 0.125, 0.05, 1.14, 0.03); b.box(wh, 0, 0.2, 0.125, 0.86, 0.05, 0.03);
      b.shape(tr, [[-0.8, 0], [0.8, 0], [0.62, 0.14], [0.3, 0.2], [0.14, 0.44], [0, 0.5], [-0.14, 0.44], [-0.3, 0.2], [-0.62, 0.14]], 0.08, 0, 0.86, 0.02); b.box(tr, 0, -0.95, 0.1, 1.44, 0.1, 0.2); if (floors < 2) for (const s of [-1, 1]) b.box(tr, s * 0.9, 0, 0.04, 0.4, 1.3, 0.05);
    });
    const step = floors > 1 ? 2.0 : 2.7; for (let k = 0; k < floors; k++) { const y1 = 0.5 + k * fh + 1.55, nx = Math.max(1, Math.floor((w - 1) / step)), nz = Math.max(1, Math.floor((d - 1) / step)); for (let i = 0; i < nx; i++) for (const s of [-1, 1]) win((i - (nx - 1) / 2) * step, y1, s * (d / 2 + 0.02), s > 0 ? 0 : Math.PI); for (let i = 0; i < nz; i++) for (const s of [-1, 1]) win(s * (w / 2 + 0.02), y1, (i - (nz - 1) / 2) * step, (s * Math.PI) / 2); }
    b.box(M('brick', 0xa55a44, { snow: 0.8 }), w * 0.18, y + rh, 0.6, 0.66, 1.9, 0.66);
  });
  const cs = Math.cos(f.ry), sn = Math.sin(f.ry), q = (u: number, v: number): P2 => [f.x + u * cs + v * sn, f.z - u * sn + v * cs]; c.world.prism([q(-w / 2, -d / 2), q(w / 2, -d / 2), q(w / 2, d / 2), q(-w / 2, d / 2)], G - 1, G + 9);
  if (r() < 0.4) { const s = q(w * 0.18, 0.6); c.smoke(s[0], G + h + 4.6, s[1], 1.4, 13); }
}

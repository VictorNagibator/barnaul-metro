/** Baked passengers: unpacks people.bin into geometry. tools/people makes that file from MakeHuman bodies. */
import * as THREE from 'three';
import binUrl from '../data/people/people.bin?url';
import skinsUrl from '../data/people/skins.webp?url';
import hairUrl from '../data/people/hair.webp?url';

export const BONES = 17;
/** Bone order of the file. */
export const enum Bone { Hips, Spine, Chest, Neck, Head, ArmL, ForeL, HandL, ArmR, ForeR, HandR, ThighL, ShinL, FootL, ThighR, ShinR, FootR }
export const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
/** Pieces that a person may or may not have on. */
export const enum Opt { Always, Hat, Scarf, Bag, Pack, Phone, Hood, HoodDown, Bare }

interface PartInfo { k: string; n: number; f: number; g: number; v: number; m: number; u: number; b: number; w: number; t: number; i: number; l: number; x?: number; y?: number }
interface FileInfo { name: string; male: number; age: number; stoop: number; staff: number; joints: number[]; hand: Record<'L' | 'R', [number[], number[], number]>; coat: number; parts: PartInfo[] }

export interface Model {
  name: string; male: boolean; age: number; stoop: number; staff: boolean;
  /** Pivots of the bones at rest, x y z each. */
  joints: Float32Array;
  /** Direction of the fingers, normal of the palm. */
  hand: { along: THREE.Vector3; palm: THREE.Vector3 }[];
  has: Set<Opt>;
  height: number;
  attributes: Record<string, THREE.BufferAttribute>;
  /** Triangles at three distances; tiny is for figures a few dozen pixels tall. */
  near: THREE.BufferAttribute; hair: THREE.BufferAttribute | null; far: THREE.BufferAttribute; tiny: THREE.BufferAttribute;
}

export interface Cast { models: Model[]; skins: THREE.Texture; hair: THREE.Texture }

async function bytes(url: string): Promise<Uint8Array<ArrayBuffer>> {
  // The single-file build carries the data inside the page; opening it from disk must not depend on fetch.
  if (url.startsWith('data:')) { const s = atob(url.slice(url.indexOf(',') + 1)), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  return new Uint8Array(await (await fetch(url)).arrayBuffer());
}
async function picture(url: string, color: boolean): Promise<THREE.Texture> {
  const t = await new THREE.TextureLoader().loadAsync(url);
  t.flipY = false; t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** Merge vertices of one piece that share a small cell and drop the triangles that vanish. */
function coarse(index: ArrayLike<number>, at: number, pos: Float32Array, cell: number, out: number[]) {
  const first = new Map<number, number>(), seen = new Set<string>(), q = (v: number) => Math.round(v / cell) + 64;
  const to = (i: number) => { const v = at + i, k = q(pos[v * 3]) + 256 * (q(pos[v * 3 + 1]) + 256 * q(pos[v * 3 + 2])), f = first.get(k); if (f !== undefined) return f; first.set(k, v); return v; };
  for (let i = 0; i < index.length; i += 3) {
    const a = to(index[i]), b = to(index[i + 1]), c = to(index[i + 2]); if (a === b || b === c || a === c) continue;
    const m = Math.min(a, b, c), k = a === m ? `${a},${b},${c}` : b === m ? `${b},${c},${a}` : `${c},${a},${b}`; if (!seen.has(k)) { seen.add(k); out.push(a, b, c); }
  }
}

export async function loadCast(): Promise<Cast> {
  const [packed, skins, hair] = await Promise.all([bytes(binUrl), picture(skinsUrl, true), picture(hairUrl, false)]);
  const raw = new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  const size = new DataView(raw.buffer).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + size))) as FileInfo[], data = raw.subarray(4 + size);
  // Arrays are stored as differences along the vertices, component by component; 16-bit ones as two byte planes.
  const i16 = (at: number, n: number, c: number, out: { [i: number]: number }, to: number, k: number, unsigned = false) => {
    const len = n * c;
    for (let j = 0; j < c; j++) { let v = 0; for (let i = 0; i < n; i++) { const q = at + j * n + i; v = (v + (data[q] | (data[q + len] << 8))) & 0xffff; out[(to + i) * c + j] = (unsigned || v < 0x8000 ? v : v - 0x10000) * k; } }
  };
  const i8 = (at: number, n: number, c: number, out: Uint8Array | Int8Array, to: number, stride = c) => { for (let j = 0; j < c; j++) { let v = 0; for (let i = 0; i < n; i++) { v = (v + data[at + j * n + i]) & 255; out[(to + i) * stride + j] = v; } } };

  const models = list.map((c): Model => {
    const n = c.parts.reduce((s, p) => s + p.n, 0), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Float32Array(n * 2), bone = new Uint8Array(n * 4), wt = new Uint8Array(n * 4), tag = new Uint8Array(n * 4), blink = new Int8Array(n * 4), talk = new Int8Array(n * 4);
    // Everything takes a multiple of four bytes: Direct3D has no three-byte formats, and repacking them costs time on every draw.
    const near: number[] = [], hairs: number[] = [], far: number[] = [], tiny: number[] = [], has = new Set<Opt>(); let at = 0;
    for (const p of c.parts) {
      i16(p.v, p.n, 3, pos, at, 1e-4); i8(p.m, p.n, 3, nor, at, 4); i16(p.u, p.n, 2, uv, at, 1 / 8000);
      i8(p.b, p.n, 4, bone, at); i8(p.w, p.n, 4, wt, at); i8(p.t, p.n, 3, tag, at, 4);
      if (p.x !== undefined) { i8(p.x, p.n, 3, blink, at, 4); i8(p.y!, p.n, 3, talk, at, 4); }
      has.add(tag[at * 4 + 2]);
      const ix = new Uint16Array(p.f * 3), lo = new Uint16Array(p.g * 3); i16(p.i, p.f, 3, ix, 0, 1, true); i16(p.l, p.g, 3, lo, 0, 1, true);
      const to = p.k.startsWith('hair') ? hairs : near; for (const i of ix) to.push(at + i); for (const i of lo) far.push(at + i); coarse(lo, at, pos, 0.055, tiny);
      at += p.n;
    }
    let height = 0; for (let i = 1; i < pos.length; i += 3) height = Math.max(height, pos[i]);
    const A = (a: Float32Array | Uint8Array | Int8Array, k: number, norm = false) => new THREE.BufferAttribute(a, k, norm), V = (q: number[]) => new THREE.Vector3(q[0], q[1], q[2]);
    return {
      name: c.name, male: !!c.male, age: c.age, stoop: c.stoop, staff: !!c.staff, joints: new Float32Array(c.joints), height, has,
      hand: (['L', 'R'] as const).map((s) => ({ along: V(c.hand[s][0]), palm: V(c.hand[s][1]) })),
      attributes: { position: A(pos, 3), normal: A(nor, 4, true), uv: A(uv, 2), aBone: A(bone, 4), aWeight: A(wt, 4, true), aTag: A(tag, 4), aBlink: A(blink, 4, true), aTalk: A(talk, 4, true) },
      near: new THREE.BufferAttribute(new Uint16Array(near), 1), hair: hairs.length ? new THREE.BufferAttribute(new Uint16Array(hairs), 1) : null, far: new THREE.BufferAttribute(new Uint16Array(far), 1), tiny: new THREE.BufferAttribute(new Uint16Array(tiny), 1),
    };
  });
  return { models, skins, hair };
}

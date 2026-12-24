/** Instanced low-poly people. Limbs are animated in the vertex shader, so the whole crowd is a few draw calls. */
import * as THREE from 'three';
import { glowTexture } from '../gfx/textures';
import { pick, type Rng } from '../core/math';

const CAP = 48;
type P2 = [number, number];

/** Body part ids understood by the shader. */
const enum Part { Torso, ThighL, ShinL, ThighR, ShinR, ArmL, ForeL, ArmR, ForeR, Skirt, Head }
/** Colour slots. */
const enum Slot { Skin, Coat, Pants, Dark, Hat, Accent, Hair }

class Body {
  pos: number[] = []; nor: number[] = []; tag: number[] = []; idx: number[] = [];
  add(g: THREE.BufferGeometry, part: Part, slot: Slot, m: THREE.Matrix4) {
    const base = this.pos.length / 3, p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(m); this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n as THREE.BufferAttribute, i).applyMatrix3(nm).normalize(); this.nor.push(v.x, v.y, v.z);
      this.tag.push(part, slot);
    }
    const ix = g.index!;
    for (let i = 0; i < ix.count; i++) this.idx.push(base + ix.getX(i));
    g.dispose();
  }
  lathe(pts: P2[], sx: number, sz: number, part: Part, slot: Slot, x = 0, y = 0, z = 0, seg = 14) {
    this.add(new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(q[0], q[1])), seg), part, slot, new THREE.Matrix4().makeScale(sx, 1, sz).setPosition(x, y, z));
  }
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, part: Part, slot: Slot, seg = 12) {
    this.add(new THREE.SphereGeometry(1, seg, Math.max(5, seg - 4)), part, slot, new THREE.Matrix4().makeScale(rx, ry, rz).setPosition(x, y, z));
  }
  limb(x: number, y0: number, y1: number, r0: number, r1: number, part: Part, slot: Slot, z = 0) {
    this.add(new THREE.CapsuleGeometry(1, 1, 3, 9), part, slot, new THREE.Matrix4().makeScale((r0 + r1) / 2, (y1 - y0) / 3 + r0 * 0.35, (r0 + r1) / 2).setPosition(x, (y0 + y1) / 2, z));
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aTag', new THREE.Float32BufferAttribute(this.tag, 2));
    g.setIndex(this.idx);
    return g;
  }
}

/** Quilted jacket silhouette: rings between y0 and y1 with radius given by f(t). */
const quilt = (y0: number, y1: number, rings: number, f: (t: number) => number, puff: number): P2[] => {
  const out: P2[] = [[0.02, y0]];
  const n = rings * 4;
  for (let i = 0; i <= n; i++) { const t = i / n; out.push([f(t) - puff + puff * Math.abs(Math.sin(t * rings * Math.PI)), y0 + (y1 - y0) * t]); }
  out.push([0.02, y1 + 0.01]);
  return out;
};

type Kind = 0 | 1 | 2 | 3;
function buildBody(kind: Kind): THREE.BufferGeometry {
  const b = new Body();
  const w = kind === 1 || kind === 3 ? 0.92 : 1;
  for (const s of [-1, 1] as const) {
    const th = s < 0 ? Part.ThighL : Part.ThighR, sh = s < 0 ? Part.ShinL : Part.ShinR, au = s < 0 ? Part.ArmL : Part.ArmR, af = s < 0 ? Part.ForeL : Part.ForeR;
    const x = s * 0.095 * w;
    b.limb(x, 0.46, 0.96, 0.088 * w, 0.078 * w, th, Slot.Pants);
    b.limb(x, 0.1, 0.53, 0.07 * w, 0.062 * w, sh, Slot.Pants);
    if (kind === 1) b.limb(x, 0.06, 0.4, 0.078, 0.072, sh, Slot.Dark);
    else b.limb(x, 0.06, 0.24, 0.074, 0.074, sh, Slot.Dark);
    b.ball(x, 0.055, 0.045, 0.062, 0.055, 0.135, sh, Slot.Dark);
    const ax = s * 0.245 * w;
    b.limb(ax, 1.1, 1.43, 0.072 * w, 0.064 * w, au, Slot.Coat);
    b.limb(ax, 0.84, 1.15, 0.062 * w, 0.056 * w, af, Slot.Coat);
    b.ball(ax, 0.8, 0.01, 0.042, 0.062, 0.046, af, kind === 1 ? Slot.Accent : Slot.Dark, 8);
    b.ball(s * 0.2 * w, 1.4, 0, 0.085, 0.08, 0.09, Part.Torso, Slot.Coat, 10);
  }
  // Coat
  if (kind === 1) {
    b.lathe(quilt(0.92, 1.47, 6, (t) => 0.175 + 0.025 * Math.sin(t * 3.1) - t * t * 0.045, 0.012), 1.08, 0.76, Part.Torso, Slot.Coat);
    b.lathe([[0.17, 0.95], [0.19, 0.8], [0.215, 0.55], [0.22, 0.48], [0.2, 0.48]], 1.05, 0.82, Part.Skirt, Slot.Coat);
    b.lathe([[0.17, 0.985], [0.186, 0.97], [0.186, 0.94], [0.17, 0.925]], 1.1, 0.8, Part.Torso, Slot.Dark);
  } else if (kind === 2) {
    b.lathe([[0.02, 0.86], [0.195, 0.86], [0.2, 1.0], [0.205, 1.2], [0.2, 1.36], [0.13, 1.47], [0.02, 1.48]], 1.12, 0.74, Part.Torso, Slot.Coat);
    b.lathe([[0.19, 0.9], [0.2, 0.75], [0.205, 0.62], [0.19, 0.62]], 1.12, 0.76, Part.Skirt, Slot.Coat);
  } else b.lathe(quilt(0.8, 1.47, 7, (t) => 0.2 + 0.02 * Math.sin(t * 3.1) - t * t * 0.05, 0.016), 1.12, 0.84, Part.Torso, Slot.Coat);
  // Scarf, neck, head
  b.ball(0, 1.49, 0.01, 0.105, 0.05, 0.1, Part.Torso, Slot.Accent, 12);
  if (kind !== 0) b.add(new THREE.BoxGeometry(0.085, 0.3, 0.035), Part.Torso, Slot.Accent, new THREE.Matrix4().makeRotationZ(0.06).setPosition(0.05, 1.32, 0.15));
  b.limb(0, 1.46, 1.56, 0.052, 0.052, Part.Head, Slot.Skin);
  b.ball(0, 1.63, 0.012, 0.086, 0.112, 0.096, Part.Head, Slot.Skin, 16);
  b.ball(0, 1.615, 0.108, 0.014, 0.022, 0.018, Part.Head, Slot.Skin, 7);
  for (const s of [-1, 1]) {
    b.ball(s * 0.033, 1.64, 0.096, 0.009, 0.011, 0.008, Part.Head, Slot.Dark, 6);
    b.ball(s * 0.087, 1.625, 0.005, 0.014, 0.026, 0.018, Part.Head, Slot.Skin, 7);
  }
  if (kind === 0) { // knitted hat
    b.lathe([[0.1, 1.645], [0.107, 1.66], [0.107, 1.7], [0.098, 1.71], [0.092, 1.75], [0.065, 1.79], [0.0, 1.805]], 0.94, 1.03, Part.Head, Slot.Hat);
    b.ball(0, 1.82, 0, 0.034, 0.034, 0.034, Part.Head, Slot.Accent, 8);
  } else if (kind === 1) { // hair and beret
    b.ball(0, 1.64, -0.022, 0.101, 0.118, 0.098, Part.Head, Slot.Hair, 14);
    b.ball(0, 1.52, -0.06, 0.085, 0.11, 0.05, Part.Head, Slot.Hair, 10);
    b.ball(0.012, 1.735, -0.012, 0.118, 0.045, 0.118, Part.Head, Slot.Hat, 14);
  } else if (kind === 2) { // ushanka
    b.lathe([[0.112, 1.66], [0.122, 1.68], [0.122, 1.73], [0.11, 1.75], [0.1, 1.79], [0.05, 1.81], [0, 1.812]], 0.95, 1.05, Part.Head, Slot.Hat);
    for (const s of [-1, 1]) b.ball(s * 0.095, 1.62, -0.005, 0.022, 0.065, 0.045, Part.Head, Slot.Hat, 8);
  } else { // hood and backpack
    b.ball(0, 1.645, -0.025, 0.118, 0.135, 0.108, Part.Head, Slot.Coat, 14);
    b.add(new THREE.CapsuleGeometry(0.12, 0.2, 4, 10), Part.Torso, Slot.Accent, new THREE.Matrix4().makeScale(1.1, 1, 0.7).setPosition(0, 1.18, -0.24));
    b.add(new THREE.BoxGeometry(0.2, 0.14, 0.05), Part.Torso, Slot.Dark, new THREE.Matrix4().setPosition(0, 1.1, -0.325));
  }
  if (kind === 1) { // handbag
    b.add(new THREE.BoxGeometry(0.07, 0.2, 0.26), Part.Torso, Slot.Accent, new THREE.Matrix4().setPosition(0.3, 0.84, 0));
  }
  return b.geometry();
}

const POSE = `
attribute vec2 aTag; attribute vec4 iPose; attribute vec3 iCoat, iPants, iHat, iAccent, iSkin; varying vec3 vPerson;
void rx(inout vec3 p, inout vec3 n, float y, float z, float a) {
  float c = cos(a), s = sin(a); vec2 q = p.yz - vec2(y, z);
  p.yz = vec2(q.x * c + q.y * s, -q.x * s + q.y * c) + vec2(y, z);
  n.yz = vec2(n.y * c + n.z * s, -n.y * s + n.z * c);
}
void personPose(inout vec3 p, inout vec3 n) {
  float ph = iPose.x, wk = iPose.y, st = iPose.z, ar = iPose.w, t = aTag.x;
  float side = (t < 2.5 || (t > 4.5 && t < 6.5)) ? 1.0 : -1.0;
  float sw = sin(ph) * side;
  if (t > 0.5 && t < 4.5) {
    float kn = wk * 0.85 * max(0.0, cos(ph) * side + 0.15) + st * 1.5;
    if (t == 2.0 || t == 4.0) rx(p, n, 0.5, 0.0, -kn);
    rx(p, n, 0.92, 0.0, wk * 0.5 * sw + wk * 0.08 + st * 1.5);
  } else if (t > 4.5 && t < 8.5) {
    bool act = ar > 0.5 && t > 6.5;
    float up = -wk * 0.5 * sw + st * 0.4, fo = 0.18 + wk * 0.35 + st * 0.85;
    if (act) { up = ar > 1.5 ? 2.75 : 0.55; fo = ar > 1.5 ? 0.35 : 1.75; }
    if (t == 6.0 || t == 8.0) rx(p, n, 1.12, 0.0, fo);
    rx(p, n, 1.4, 0.0, up);
  } else if (t == 9.0) {
    p.z += wk * 0.05 * sin(ph * 2.0) * (0.92 - p.y);
    rx(p, n, 0.92, 0.0, st * 1.38);
    p.y += st * max(0.0, p.z) * 0.06;
  } else if (t == 10.0) {
    if (ar > 0.5 && ar < 1.5) rx(p, n, 1.5, 0.0, 0.32);
  }
  p.y += -st * 0.42 + wk * 0.022 * (cos(ph * 2.0) - 1.0);
}`;

export interface Person {
  x: number; y: number; z: number; ry: number;
  phase: number; walk: number; sit: number;
  /** 0 arms free, 1 looks at a phone, 2 holds a strap. */
  arm: number;
  scale: number; shadow: boolean; alive: boolean;
  kind: Kind; slot: number;
}

const COATS = [0x1f2a38, 0x2f3b2f, 0x5a2a2c, 0x7d5a38, 0x22252a, 0x6b7681, 0xa07f45, 0x2f4d68, 0x6d3a4a, 0xc9c5bb, 0x3c5a57, 0x94523a, 0x33363c, 0x4a4f58, 0x1a1d24]; 
const PANTS = [0x1b1e24, 0x24324a, 0x3a3733, 0x15171b, 0x2f3d55];
const HATS = [0xb23a2e, 0xe0dccf, 0x2a4d7a, 0x24272c, 0xd3a23a, 0x4d6b50, 0x7d5236];
const ACCENTS = [0xc9402f, 0xe8e2d2, 0x3a6ea5, 0xd9a13b, 0x5b7f5a, 0x8a4b77];
const SKINS = [0xe8b896, 0xdca683, 0xf0c7a6, 0xcf9a78];

export class Crowd {
  readonly group = new THREE.Group();
  private meshes: THREE.InstancedMesh[] = [];
  private pose: THREE.InstancedBufferAttribute[] = [];
  private cols: THREE.InstancedBufferAttribute[][] = [];
  private free: number[][] = [];
  private shadows: THREE.InstancedMesh;
  readonly people = new Set<Person>();

  constructor() {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.88 });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + POSE)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
vec3 pPos = position; personPose(pPos, objectNormal);
float sl = aTag.y; vPerson = sl < 0.5 ? iSkin : sl < 1.5 ? iCoat : sl < 2.5 ? iPants : sl < 3.5 ? vec3(0.018) : sl < 4.5 ? iHat : sl < 5.5 ? iAccent : iSkin * vec3(0.16, 0.1, 0.07);`)
        .replace('#include <begin_vertex>', 'vec3 transformed = pPos;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPerson;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vPerson;');
    };
    for (let k = 0; k < 4; k++) {
      const g = buildBody(k as Kind), m = new THREE.InstancedMesh(g, mat, CAP);
      const pose = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
      pose.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iPose', pose);
      const cols = ['iCoat', 'iPants', 'iHat', 'iAccent', 'iSkin'].map((n) => {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3); g.setAttribute(n, a); return a;
      });
      m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.matrixAutoUpdate = false;
      this.meshes.push(m); this.pose.push(pose); this.cols.push(cols);
      this.free.push(Array.from({ length: CAP }, (_, i) => CAP - 1 - i));
      this.group.add(m);
    }
    const q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.shadows = new THREE.InstancedMesh(q, new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }), CAP * 4);
    this.shadows.frustumCulled = false; this.shadows.matrixAutoUpdate = false; this.shadows.renderOrder = 2; this.shadows.layers.set(1);
    this.group.add(this.shadows);
  }

  spawn(r: Rng): Person | null {
    const start = Math.floor(r() * 4);
    for (let i = 0; i < 4; i++) {
      const kind = ((start + i) % 4) as Kind, slot = this.free[kind].pop();
      if (slot === undefined) continue;
      const c = new THREE.Color();
      [COATS, PANTS, HATS, ACCENTS, SKINS].forEach((pal, j) => {
        c.setHex(pick(r, pal)); if (j < 4) c.offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.05);
        this.cols[kind][j].setXYZ(slot, c.r, c.g, c.b); this.cols[kind][j].needsUpdate = true;
      });
      const p: Person = { x: 0, y: 0, z: 0, ry: 0, phase: r() * 6, walk: 0, sit: 0, arm: 0, scale: (kind === 1 || kind === 3 ? 0.95 : 1.02) + (r() - 0.5) * 0.09, shadow: true, alive: true, kind, slot };
      this.people.add(p);
      return p;
    }
    return null;
  }
  remove(p: Person) {
    if (!p.alive) return;
    p.alive = false; this.people.delete(p); this.free[p.kind].push(p.slot);
  }

  private m = new THREE.Matrix4();
  /** Uploads transforms; people outside the vertical window around the camera are skipped. */
  update(camY: number) {
    const top = [0, 0, 0, 0]; let ns = 0;
    const m = this.m, e = m.elements;
    for (const k of [0, 1, 2, 3]) for (let i = 0; i < CAP; i++) this.meshes[k].instanceMatrix.array[i * 16 + 15] = 0;
    for (const p of this.people) {
      if (Math.abs(p.y - camY) > 24) continue;
      const c = Math.cos(p.ry) * p.scale, s = Math.sin(p.ry) * p.scale;
      e[0] = c; e[1] = 0; e[2] = -s; e[3] = 0; e[4] = 0; e[5] = p.scale; e[6] = 0; e[7] = 0; e[8] = s; e[9] = 0; e[10] = c; e[11] = 0; e[12] = p.x; e[13] = p.y; e[14] = p.z; e[15] = 1;
      this.meshes[p.kind].setMatrixAt(p.slot, m);
      this.pose[p.kind].setXYZW(p.slot, p.phase, p.walk, p.sit, p.arm);
      top[p.kind] = Math.max(top[p.kind], p.slot + 1);
      if (p.shadow && p.sit < 0.5) {
        e[0] = 0.95; e[2] = 0; e[5] = 1; e[8] = 0; e[10] = 0.95; e[13] = p.y + 0.012;
        this.shadows.setMatrixAt(ns++, m);
      }
    }
    // Unused slots keep w = 0, which collapses them to nothing.
    this.meshes.forEach((q, k) => {
      const a = q.instanceMatrix.array;
      for (let i = 0; i < top[k]; i++) if (a[i * 16 + 15] === 0) a.fill(0, i * 16, i * 16 + 16);
      q.count = top[k]; q.instanceMatrix.needsUpdate = true; this.pose[k].needsUpdate = true;
    });
    this.shadows.count = ns; this.shadows.instanceMatrix.needsUpdate = true;
  }
}

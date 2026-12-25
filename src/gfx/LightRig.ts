/** Fixed set of lights: only parameters change, so shaders never recompile. */
import * as THREE from 'three';
import { lerp } from '../core/math';

// The number of lights never changes, so most places have some that are switched off. Skip their work in the shader:
// area lights and shadow lookups cost a lot per pixel even at zero brightness.
const lit = (c: string) => `${c}.r + ${c}.g + ${c}.b > 0.0`, KEY = 'lights_fragment_begin';
if (!THREE.ShaderChunk[KEY].includes('LightRig')) THREE.ShaderChunk[KEY] = '// LightRig\n' + THREE.ShaderChunk[KEY]
  .replace(/getDirectionalLightInfo\( directionalLight, directLight \);/g, (s) => `${s}\n\t\tdirectLight.visible = ${lit('directLight.color')};`)
  .replace(/RE_Direct\( directLight,/g, 'if ( directLight.visible ) RE_Direct( directLight,')
  .replace(/RE_Direct_RectArea\( rectAreaLight,/g, `if ( ${lit('rectAreaLight.color')} ) RE_Direct_RectArea( rectAreaLight,`);

export interface RectSpec { x: number; y: number; z: number; w: number; l: number; color: number; k: number }
export interface PointSpec { x: number; y: number; z: number; color: number; k: number; dist: number }
export interface Rig {
  sky: number; ground: number; hemi: number;
  sun: number; sunColor: number; sunDir: [number, number, number];
  rects: [RectSpec, RectSpec];
  points: [PointSpec, PointSpec];
  fog: number; fogD: number;
  env: number; exposure: number; bloom: number; ao: number;
}

export const noRect = (): RectSpec => ({ x: 0, y: -50, z: 0, w: 1, l: 1, color: 0xffffff, k: 0 });
export const noPoint = (): PointSpec => ({ x: 0, y: -50, z: 0, color: 0xffffff, k: 0, dist: 10 });

const ca = new THREE.Color(), cb = new THREE.Color();
const mixHex = (out: THREE.Color, a: number, b: number, t: number) => out.copy(ca.setHex(a).lerp(cb.setHex(b), t));

export class LightRig {
  hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
  sun = new THREE.DirectionalLight(0xffffff, 0);
  rects = [new THREE.RectAreaLight(0xffffff, 0, 1, 1), new THREE.RectAreaLight(0xffffff, 0, 1, 1)];
  points = [new THREE.PointLight(0xffffff, 0, 10, 2), new THREE.PointLight(0xffffff, 0, 10, 2)];
  exposure = 1; bloom = 0.1; ao = 1;

  constructor(private scene: THREE.Scene, shadow: number) {
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(shadow, shadow);
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -48; c.right = c.top = 48; c.near = 1; c.far = 260;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.06;
    for (const r of this.rects) r.rotation.x = -Math.PI / 2;
    scene.fog = new THREE.FogExp2(0x000000, 0.001);
    scene.add(this.hemi, this.sun, this.sun.target, ...this.rects, ...this.points);
  }

  apply(a: Rig, b: Rig, t: number, focus: THREE.Vector3) {
    mixHex(this.hemi.color, a.sky, b.sky, t);
    mixHex(this.hemi.groundColor, a.ground, b.ground, t);
    this.hemi.intensity = lerp(a.hemi, b.hemi, t);
    mixHex(this.sun.color, a.sunColor, b.sunColor, t);
    this.sun.intensity = lerp(a.sun, b.sun, t);
    const d = t < 0.5 ? a.sunDir : b.sunDir;
    // Snap to a grid so shadows do not shimmer while walking.
    const fx = Math.round(focus.x / 2) * 2, fz = Math.round(focus.z / 2) * 2;
    this.sun.target.position.set(fx, focus.y, fz);
    this.sun.position.set(fx + d[0] * 120, focus.y + d[1] * 120, fz + d[2] * 120);
    this.sun.target.updateMatrixWorld();
    const near = t < 0.5 ? a : b, k = t < 0.5 ? 1 - t * 2 : t * 2 - 1;
    this.rects.forEach((r, i) => {
      const s = near.rects[i];
      r.position.set(s.x, s.y, s.z); r.width = s.w; r.height = s.l; r.color.setHex(s.color);
      r.intensity = s.k * k;
    });
    this.points.forEach((p, i) => {
      const s = near.points[i];
      p.position.set(s.x, s.y, s.z); p.color.setHex(s.color); p.distance = s.dist; p.intensity = s.k * k;
    });
    const f = this.scene.fog as THREE.FogExp2;
    mixHex(f.color, a.fog, b.fog, t);
    f.density = lerp(a.fogD, b.fogD, t);
    this.scene.environmentIntensity = lerp(a.env, b.env, t);
    this.exposure = lerp(a.exposure, b.exposure, t);
    this.bloom = lerp(a.bloom, b.bloom, t);
    this.ao = lerp(a.ao, b.ao, t);
  }
  /** Two lamps that move along with the camera on a slope. */
  follow(c: THREE.Vector3, k: number) {
    this.points.forEach((p, i) => { const e = i ? 1 : -1; p.position.set(0, c.y + 1.3 - e * 2.9, c.z + e * 5); p.color.setHex(0xfff0dc); p.distance = 17; p.intensity = lerp(p.intensity, 26, k); });
  }
}

/** Small room with light strips: the source of highlights on metal and glass. */
export function makeEnv(gl: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene();
  const add = (c: THREE.ColorRepresentation, k: number, x: number, y: number, z: number, a: number, b: number, d: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); s.add(m);
  };
  add(0x6d7175, 0.55, 0, 0, 0, 20, 9, 60);
  add(0x3a3835, 0.6, 0, -4.4, 0, 19, 0.1, 58);
  for (const x of [-4.5, 0, 4.5]) add(0xfff1dc, 7, x, 4.2, 0, 0.8, 0.1, 54);
  for (let z = -24; z <= 24; z += 8) { add(0x2b2c2e, 0.6, -9.5, 0, z, 0.5, 8, 2); add(0x2b2c2e, 0.6, 9.5, 0, z, 0.5, 8, 2); }
  const p = new THREE.PMREMGenerator(gl);
  const t = p.fromScene(s, 0.03).texture;
  p.dispose();
  return t;
}

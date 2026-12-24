/** Materials. Equal parameters return the same instance, which keeps draw calls low. */
import * as THREE from 'three';
import { getSurface, TILE, type SurfaceKind } from './textures';

export interface MatOpt {
  rough?: number; metal?: number; tile?: number; bump?: number;
  /** Planar reflection strength for polished floors. */
  mirror?: number;
  /** Self-illumination using the same texture (car interiors, washed walls). */
  glow?: number;
  env?: number; opacity?: number; double?: boolean;
  /** Snow settles on upward-facing parts, 0..1. */
  snow?: number;
}

/** Shared mirror uniforms: one horizontal plane is active per frame. */
export const mirrorUniforms = {
  uMirrorTex: { value: null as THREE.Texture | null },
  uMirrorMat: { value: new THREE.Matrix4() },
  uMirrorY: { value: -999 },
  uMirrorOn: { value: 0 },
};

const cache = new Map<string, THREE.Material>();

/**
 * Distant bumps average out in the mip chain; turning the lost detail into roughness keeps
 * highlights from sparkling as the camera moves.
 */
const calmBumps = (s: { fragmentShader: string }) => {
  s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef USE_NORMALMAP_TANGENTSPACE
{
  vec3 tn = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0; tn.xy *= normalScale;
  float ln = min(length(tn), 1.0), va = (1.0 - ln) / max(ln, 0.05);
  vec2 fw = fwidth(vNormalMapUv * 512.0); float far = smoothstep(1.0, 6.0, max(fw.x, fw.y));
  roughnessFactor = clamp(sqrt(roughnessFactor * roughnessFactor + va * 1.4 + far * 0.12 * dot(normalScale, normalScale)), 0.0, 1.0);
  normal = normalize(mix(normal, nonPerturbedNormal, far * 0.75));
}
#endif`);
};

export function M(kind: SurfaceKind | null, color: THREE.ColorRepresentation, o: MatOpt = {}): THREE.MeshStandardMaterial {
  const key = `${kind}|${new THREE.Color(color).getHexString()}|${JSON.stringify(o)}`;
  const hit = cache.get(key);
  if (hit) return hit as THREE.MeshStandardMaterial;
  const s = kind ? getSurface(kind) : null;
  const m = new THREE.MeshStandardMaterial({
    color, vertexColors: true,
    roughness: o.rough ?? 0.7, metalness: o.metal ?? 0,
    map: s?.map ?? null, normalMap: s?.normalMap ?? null, roughnessMap: s?.roughnessMap ?? null,
    envMapIntensity: o.env ?? 1,
    side: o.double ? THREE.DoubleSide : THREE.FrontSide,
  });
  if (s) { m.normalScale.setScalar(o.bump ?? 1); m.onBeforeCompile = calmBumps; m.customProgramCacheKey = () => 'calm'; }
  if (o.glow) { m.emissive.set(color); m.emissiveMap = s?.map ?? null; m.emissiveIntensity = o.glow; }
  if (o.opacity !== undefined) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = false; m.userData.order = 5; }
  m.userData.tile = o.tile ?? (kind ? TILE[kind] : 1);
  if (o.mirror) addMirror(m, o.mirror);
  if (o.snow) addSnow(m, o.snow);
  cache.set(key, m);
  return m;
}

/** Glowing surface. k > 1 goes into HDR range and blooms. */
export function lamp(color: THREE.ColorRepresentation, k = 3): THREE.MeshBasicMaterial {
  const key = `lamp|${new THREE.Color(color).getHexString()}|${k}`;
  const hit = cache.get(key);
  if (hit) return hit as THREE.MeshBasicMaterial;
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), vertexColors: true });
  cache.set(key, m);
  return m;
}

export const glass = (color: THREE.ColorRepresentation = 0xbfd4dc, opacity = 0.18, rough = 0.05) =>
  M(null, color, { rough, metal: 0, opacity, env: 1.6 });
export const steel = () => M('metal', 0xc3c8cc, { rough: 0.42, metal: 0.95, bump: 0.25 });
export const darkSteel = () => M('metal', 0x43484d, { rough: 0.5, metal: 0.9, bump: 0.25 });
export const bronze = () => M('metal', 0xb07a3c, { rough: 0.4, metal: 0.95, bump: 0.25 });
export const gold = () => M('metal', 0xd9a441, { rough: 0.32, metal: 1, bump: 0.25 });
export const blackMat = () => M(null, 0x0b0c0e, { rough: 0.8 });
export const rubber = () => M(null, 0x141517, { rough: 0.62 });

export function addSnow(m: THREE.MeshStandardMaterial, amount: number) {
  m.onBeforeCompile = (s) => {
    calmBumps(s);
    s.uniforms.uSnow = { value: amount };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp; varying vec3 vSnowP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
vec4 snN = vec4(objectNormal, 0.0); vec4 snP = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
snN = instanceMatrix * snN; snP = instanceMatrix * snP;
#endif
vUp = normalize((modelMatrix * snN).xyz).y; vSnowP = (modelMatrix * snP).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp; varying vec3 vSnowP; uniform float uSnow;')
      .replace('#include <color_fragment>', `#include <color_fragment>
float snW = sin(vSnowP.x * 3.1 + sin(vSnowP.z * 2.3)) * sin(vSnowP.z * 2.7 + vSnowP.y) * 0.12;
float snK = smoothstep(0.42, 0.72, vUp + snW) * uSnow;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.89, 0.96), snK);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.9, snK);');
  };
  m.customProgramCacheKey = () => 'snow';
}

function addMirror(m: THREE.MeshStandardMaterial, strength: number) {
  m.onBeforeCompile = (s) => {
    calmBumps(s);
    Object.assign(s.uniforms, mirrorUniforms, { uMirrorK: { value: strength } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
uniform mat4 uMirrorMat; varying vec4 vMir; varying float vMirY;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
vec4 mirW = modelMatrix * vec4(transformed, 1.0); vMir = uMirrorMat * mirW; vMirY = mirW.y;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uMirrorTex; uniform float uMirrorY, uMirrorOn, uMirrorK; varying vec4 vMir; varying float vMirY;`)
      .replace('#include <opaque_fragment>', `
if (uMirrorOn > 0.5 && abs(vMirY - uMirrorY) < 0.06) {
  vec2 mu = vMir.xy / vMir.w + (normal.xy - vNormal.xy) * 0.035;
  float gloss = 1.0 - roughnessFactor;
  float lod = 1.2 + roughnessFactor * 3.0;
  vec2 px = vec2(0.0022, 0.004) * (1.0 + roughnessFactor * 3.0);
  vec3 mc = textureLod(uMirrorTex, mu, lod).rgb * 0.36
    + textureLod(uMirrorTex, mu + vec2(px.x, px.y), lod).rgb * 0.16 + textureLod(uMirrorTex, mu + vec2(-px.x, px.y), lod).rgb * 0.16
    + textureLod(uMirrorTex, mu + vec2(px.x, -px.y), lod).rgb * 0.16 + textureLod(uMirrorTex, mu - vec2(px.x, px.y), lod).rgb * 0.16;
  float fr = pow(1.0 - saturate(dot(normalize(vViewPosition), normalize(vNormal))), 3.0);
  float mk = uMirrorK * (0.16 + 0.84 * fr) * mix(0.35, 1.0, gloss);
  outgoingLight = mix(outgoingLight, mc, clamp(mk, 0.0, 0.85));
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'mirror' + strength;
}

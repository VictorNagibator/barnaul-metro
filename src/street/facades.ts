/** Building facades: 4 x 4 window cells per texture, 3.2 m each, with lit windows in the emissive map. */
import * as THREE from 'three';
import type { Builder } from '../gfx/Builder';
import { canvas, canvasTexture } from '../gfx/textures';
import { hashStr, rng } from '../core/math';

export const CELL = 3.2;
const N = 192;
export type FacadeStyle = 'stalin' | 'brick' | 'panel' | 'office' | 'glass' | 'classic' | 'tower' | 'silicate' | 'mall' | 'plant' | 'izba' | 'garage';
type G = CanvasRenderingContext2D;

/** Four facade walls of a w x H x l block with its corner at the origin. */
export function facadeBox(b: Builder, mat: THREE.Material, w: number, H: number, l: number) {
  b.quad(mat, [0, 0, 0], [0, 0, l], [0, H, l], [0, H, 0]);
  b.quad(mat, [w, 0, l], [w, 0, 0], [w, H, 0], [w, H, l]);
  b.quad(mat, [0, 0, l], [w, 0, l], [w, H, l], [0, H, l]);
  b.quad(mat, [w, 0, 0], [0, 0, 0], [0, H, 0], [w, H, 0]);
}

export const facadeMats: THREE.MeshStandardMaterial[] = [];
/** Windows glow by the time of day. */
export function setWindowGlow(k: number) { for (const m of facadeMats) m.emissiveIntensity = k; }

const WARM = ['#ffd08a', '#ffc070', '#ffe2b0', '#fff0d6', '#ffb765', '#d9ecff'];

function draw(style: FacadeStyle, color: string, seed: number) {
  const S = N * 4, r = rng(seed), [ca, a] = canvas(S, S), [ce, e] = canvas(S, S), [ch, h] = canvas(S, S);
  a.fillStyle = color; a.fillRect(0, 0, S, S); e.fillStyle = '#000'; e.fillRect(0, 0, S, S); h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
  const both = (x: number, y: number, w: number, d: number, ca2: string, hh: number) => { a.fillStyle = ca2; a.fillRect(x, y, w, d); h.fillStyle = `rgb(${hh},${hh},${hh})`; h.fillRect(x, y, w, d); };
  const pane = (x: number, y: number, w: number, d: number, lit: number, frame = '#f2f2ee', mull = 2) => {
    both(x - 5, y - 5, w + 10, d + 10, frame, 150); both(x, y, w, d, '#1b242d', 40);
    const s = a.createLinearGradient(x, y, x + w, y + d); s.addColorStop(0, 'rgba(120,150,180,.35)'); s.addColorStop(0.5, 'rgba(20,28,38,0)'); a.fillStyle = s; a.fillRect(x, y, w, d);
    if (r() < lit) {
      const c = WARM[Math.floor(r() * WARM.length)], k = 0.45 + r() * 0.55;
      e.globalAlpha = k; const q = e.createLinearGradient(x, y, x, y + d); q.addColorStop(0, c); q.addColorStop(1, '#7a4a22'); e.fillStyle = q; e.fillRect(x, y, w, d);
      if (r() < 0.6) { e.fillStyle = 'rgba(60,30,14,.55)'; const cw = w * (0.12 + r() * 0.16); e.fillRect(x, y, cw, d); e.fillRect(x + w - cw, y, cw, d); }
      if (r() < 0.3) { e.fillStyle = 'rgba(20,14,10,.8)'; e.beginPath(); e.ellipse(x + w * (0.3 + r() * 0.4), y + d, w * 0.1, d * 0.34, 0, 0, 7); e.fill(); }
      e.globalAlpha = 1;
    }
    for (let i = 1; i < mull; i++) { both(x + (w * i) / mull - 2.5, y, 5, d, frame, 130); e.fillStyle = '#000'; e.fillRect(x + (w * i) / mull - 2.5, y, 5, d); }
  };
  // Weathering streaks.
  const dirt = (k: number) => { for (let i = 0; i < 60; i++) { a.fillStyle = `rgba(40,34,28,${r() * k})`; a.fillRect(r() * S, r() * S, 2 + r() * 14, 20 + r() * 150); } };
  if (style === 'panel') dirt(0.05);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const X = x * N, Y = y * N;
    if (style === 'stalin') {
      for (let k = 0; k < 4; k++) { h.fillStyle = '#6a6a6a'; h.fillRect(X, Y + k * 48, N, 3); }
      both(X + 48, Y + 28, 96, 136, '#f4efe2', 185); both(X + 40, Y + 16, 112, 14, '#fbf7ec', 215); both(X + 44, Y + 162, 104, 10, '#fbf7ec', 215);
      pane(X + 60, Y + 40, 72, 116, 0.5, '#efe9dc');
      a.fillStyle = 'rgba(0,0,0,.13)'; a.fillRect(X + 40, Y + 172, 112, 7); a.fillRect(X, Y + N - 5, N, 3);
    } else if (style === 'classic') {
      both(X + 50, Y + 20, 92, 146, '#fffdf4', 180); both(X + 38, Y + 12, 116, 12, '#fffdf4', 220); pane(X + 64, Y + 36, 64, 118, 0.55, '#f7f4ea');
      both(X, Y + 24, 20, N - 40, '#fffdf4', 200); both(X - 4, Y + 14, 28, 12, '#fffdf4', 215);
    } else if (style === 'brick') {
      for (let k = 0; k < 24; k++) for (let i = 0; i < 9; i++) { a.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,245,235'},${r() * 0.11})`; a.fillRect(X + ((i * 24 + (k % 2) * 12) % N), Y + k * 8, 22, 7); h.fillStyle = '#6e6e6e'; h.fillRect(X, Y + k * 8, N, 1.5); }
      pane(X + 40, Y + 46, 112, 96, 0.55, '#eceff0', 3); both(X + 34, Y + 146, 124, 7, '#c8c9c6', 200);
    } else if (style === 'panel') {
      a.fillStyle = `rgba(255,255,255,${r() * 0.07})`; a.fillRect(X, Y, N, N);
      if ((x + (seed % 2)) % 4 === 1) { // loggia
        both(X + 14, Y + 20, 164, 152, '#59616a', 60); pane(X + 22, Y + 28, 148, 76, 0.6, '#e9ecee', 4); both(X + 14, Y + 108, 164, 64, r() < 0.5 ? '#d8dcdd' : '#b9c6cf', 190);
      } else pane(X + 44, Y + 44, 104, 98, 0.55, '#f0f2f2', 2);
      both(X, Y, N, 4, '#5e5f5e', 90); both(X, Y, 4, N, '#5e5f5e', 90);
    } else if (style === 'office') {
      pane(X + 16, Y + 26, 74, 128, 0.42, '#c9cdd0', 1); pane(X + 102, Y + 26, 74, 128, 0.42, '#c9cdd0', 1); both(X, Y, 11, N, '#e8e6df', 235); both(X + 91, Y, 11, N, '#e8e6df', 235); both(X + 11, Y + 158, N - 11, 30, '#8c8f90', 120);
    } else if (style === 'glass') {
      both(X, Y, N, N, '#2c4a5e', 110); for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const px = X + i * 96 + 4, py = Y + j * 96 + 4; const g2 = a.createLinearGradient(px, py, px + 88, py + 88); g2.addColorStop(0, '#5f8ba6'); g2.addColorStop(1, '#223a4a'); a.fillStyle = g2; a.fillRect(px, py, 88, 88); if (r() < 0.5) { e.globalAlpha = 0.3 + r() * 0.5; e.fillStyle = WARM[Math.floor(r() * 6)]; e.fillRect(px, py, 88, 88); e.globalAlpha = 1; } }
    } else if (style === 'silicate') { // five-storey blocks of light brick
      for (let k = 0; k < 24; k++) for (let i = 0; i < 9; i++) { a.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.08})`; a.fillRect(X + ((i * 24 + (k % 2) * 12) % N), Y + k * 8, 22, 7); h.fillStyle = '#727272'; h.fillRect(X, Y + k * 8, N, 1.5); }
      pane(X + 42, Y + 44, 108, 94, 0.55, r() < 0.5 ? '#f3f4f2' : '#c9b79c', 2 + Math.floor(r() * 2)); both(X + 36, Y + 142, 120, 6, '#a9aba8', 190);
    } else if (style === 'mall') { // metal cassettes with a glazed band
      for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) { a.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.1})`; a.fillRect(X + i * 96, Y + k * 96, 96, 96); both(X + i * 96, Y + k * 96, 96, 3, '#6d7275', 90); both(X + i * 96, Y + k * 96, 3, 96, '#6d7275', 90); }
      if (y === 3 && x !== 2) pane(X + 10, Y + 20, 172, 150, 0.95, '#4a5056', 3); else if (y === 1 && x % 2 === 0) pane(X + 12, Y + 50, 168, 80, 0.7, '#4a5056', 3);
    } else if (style === 'plant') { // workshop: wide glazing with thin bars
      for (let k = 0; k < 24; k++) { h.fillStyle = '#6e6e6e'; h.fillRect(X, Y + k * 8, N, 1.5); a.fillStyle = `rgba(0,0,0,${r() * 0.07})`; a.fillRect(X, Y + k * 8, N, 7); }
      pane(X + 18, Y + 26, 156, 132, 0.45, '#5d6468', 6); for (let k = 1; k < 4; k++) both(X + 18, Y + 26 + k * 33, 156, 3, '#5d6468', 130); both(X, Y, 10, N, '#b9b2a4', 210);
    } else if (style === 'izba') { // log wall with carved window frames
      for (let k = 0; k < 10; k++) { const q = a.createLinearGradient(0, Y + k * 19.2, 0, Y + k * 19.2 + 19.2); q.addColorStop(0, 'rgba(0,0,0,.42)'); q.addColorStop(0.3, 'rgba(255,240,215,.14)'); q.addColorStop(1, 'rgba(0,0,0,.3)'); a.fillStyle = q; a.fillRect(X, Y + k * 19.2, N, 19.2); h.fillStyle = '#555'; h.fillRect(X, Y + k * 19.2, N, 3); }
      const trim = ['#f1f0e8', '#3f7fb0', '#f1f0e8', '#2f8a78'][(x + y + seed) % 4]; both(X + 34, Y + 44, 124, 100, trim, 215); both(X + 26, Y + 30, 140, 16, trim, 235); a.beginPath(); a.fillStyle = trim; a.moveTo(X + 40, Y + 31); a.lineTo(X + 96, Y + 10); a.lineTo(X + 152, Y + 31); a.fill(); both(X + 40, Y + 144, 112, 10, trim, 225);
      a.fillStyle = 'rgba(0,0,0,.18)'; for (const q of [44, 134]) for (let k = 0; k < 3; k++) { a.beginPath(); a.arc(X + q + 7, Y + 64 + k * 30, 5, 0, 7); a.fill(); } pane(X + 62, Y + 56, 68, 82, 0.6, '#f7f6f0', 2);
    } else if (style === 'garage') {
      both(X, Y, N, N, color, 128); for (let k = 0; k < 12; k++) { h.fillStyle = '#5c5c5c'; h.fillRect(X + k * 16, Y, 3, N); a.fillStyle = 'rgba(0,0,0,.12)'; a.fillRect(X + k * 16, Y, 3, N); } if (x % 2 === 0) { both(X + 24, Y + 40, 144, N - 40, r() < 0.5 ? '#5b6a72' : '#7a4a3a', 100); both(X + 94, Y + 40, 4, N - 40, '#2a2d30', 60); }
    } else { // tower: modern housing
      both(X, Y, N, N, (x + seed) % 3 === 0 ? '#e9e6df' : color, 128); if (x % 2) { both(X + 20, Y + 10, 152, 170, '#3b444c', 80); pane(X + 26, Y + 16, 140, 158, 0.6, '#4b545c', 4); } else pane(X + 36, Y + 24, 120, 130, 0.6, '#4b545c', 2); both(X, Y + N - 6, N, 6, '#8d9296', 150);
    }
  }
  if (style !== 'panel' && style !== 'glass') dirt(0.035);
  return { ca, ce, ch, S };
}

const cache = new Map<string, THREE.MeshStandardMaterial>();
export function facade(style: FacadeStyle, color: string): THREE.MeshStandardMaterial {
  const key = style + color, hit = cache.get(key);
  if (hit) return hit;
  const { ca, ce, ch, S } = draw(style, color, hashStr(key) % 100000);
  // Normals from the height canvas.
  const src = ch.getContext('2d')!.getImageData(0, 0, S, S).data, [cn, gn] = canvas(S, S), out = gn.createImageData(S, S), H = (x: number, y: number) => src[(((y + S) % S) * S + ((x + S) % S)) * 4];
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i += 4) { const dx = (H(x - 1, y) - H(x + 1, y)) / 90, dy = (H(x, y + 1) - H(x, y - 1)) / 90, l = 1 / Math.hypot(dx, dy, 1); out.data[i] = (dx * l * 0.5 + 0.5) * 255; out.data[i + 1] = (dy * l * 0.5 + 0.5) * 255; out.data[i + 2] = (l * 0.5 + 0.5) * 255; out.data[i + 3] = 255; }
  gn.putImageData(out, 0, 0);
  const nm = canvasTexture(cn, true); nm.colorSpace = THREE.NoColorSpace;
  const m = new THREE.MeshStandardMaterial({ map: canvasTexture(ca, true), emissiveMap: canvasTexture(ce, true), emissive: 0xffffff, emissiveIntensity: 1, normalMap: nm, roughness: style === 'glass' ? 0.2 : 0.82, metalness: style === 'glass' ? 0.4 : 0, vertexColors: true });
  m.userData.tile = CELL * 4;
  facadeMats.push(m); cache.set(key, m);
  return m;
}

/** Shop front strip: lit display windows and a door, 12.8 m per repeat. */
let shop: THREE.MeshStandardMaterial | null = null;
export function shopFront(): THREE.MeshStandardMaterial {
  if (shop) return shop;
  const W = 1024, H = 320, draw2 = (g: G, em: boolean) => {
    const r = rng(808); g.fillStyle = em ? '#000' : '#4a4d50'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) {
      const x = i * 256 + 18, w = 220; if (!em) { g.fillStyle = '#20262b'; g.fillRect(x - 6, 36, w + 12, 284); }
      const q = g.createLinearGradient(0, 40, 0, 320); const c = [['#ffe9c4', '#c98d4a'], ['#e8f3ff', '#7d9bb5'], ['#ffdca8', '#b5743a'], ['#fff2da', '#caa06a']][i]; q.addColorStop(0, c[0]); q.addColorStop(1, c[1]); g.fillStyle = q; g.fillRect(x, 42, w, 262);
      for (let k = 0; k < 16; k++) { g.fillStyle = `hsla(${r() * 360},45%,${25 + r() * 40}%,.85)`; const h = 16 + r() * 46; g.fillRect(x + 8 + r() * (w - 40), (k % 2 ? 196 : 296) - h, 10 + r() * 26, h); }
      g.fillStyle = em ? '#000' : '#20262b'; g.fillRect(x, 196, w, 6); g.fillRect(x + w / 2 - 3, 42, 6, 262); if (i === 1) { g.fillStyle = em ? '#111' : '#2b3238'; g.fillRect(x + 62, 60, 5, 250); g.fillRect(x + 152, 60, 5, 250); }
    }
  };
  const [a, ga] = canvas(W, H), [e, ge] = canvas(W, H); draw2(ga, false); draw2(ge, true);
  shop = new THREE.MeshStandardMaterial({ map: canvasTexture(a, true), emissiveMap: canvasTexture(e, true), emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.3, vertexColors: true });
  shop.userData.tile = 1; facadeMats.push(shop);
  return shop;
}

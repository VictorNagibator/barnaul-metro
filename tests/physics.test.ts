import { describe, expect, it } from 'vitest';
import { World } from '../src/core/Physics';
import { Player } from '../src/core/Player';
import { stairY, STAIR, GROUND } from '../src/world/Vestibule';
import { ESC_Z0, ESC_Z1, RISE, escalatorY } from '../src/world/Escalators';

const walk = (p: Player, w: World, sec: number, key = 'KeyW', fps = 30) => { p.keys.add(key); for (let i = 0; i < sec * fps; i++) p.update(1 / fps, w, null, false); p.keys.clear(); };

describe('physics', () => {
  it('stops a running player at a thin wall even at a low frame rate', () => {
    const w = new World(), p = new Player(); w.floor(-20, -20, 20, 20, 0); w.box(-5, 0, -3.05, 5, 2, -3); p.place(0, 0, 0, 0); p.keys.add('ShiftLeft'); walk(p, w, 3, 'KeyW', 10); expect(p.z).toBeGreaterThan(-3); expect(p.z).toBeLessThan(-2.6);
  });
  it('climbs a ramp but not a ledge', () => {
    const w = new World(), p = new Player(); w.floor(-2, -20, 2, 0, 0, { y0: 5, y1: 0 }); w.floor(-2, 0, 2, 5, 0); p.place(0, 0, 2, 0); walk(p, w, 9); expect(p.y).toBeGreaterThan(4);
    const w2 = new World(), q = new Player(); w2.floor(-2, 0, 2, 5, 0); w2.floor(-2, -9, 2, 0, 1); expect(w2.ground(0, -1, 0)).toBeNull(); q.place(0, 0, 2, 0); expect(w2.ground(0, 1, 0)!.y).toBe(0);
  });
  it('carries a standing player on a belt', () => { const w = new World(), p = new Player(); w.floor(-1, -20, 1, 20, 0, { belt: 0.85 }); p.place(0, 0, 0, 0); for (let i = 0; i < 60; i++) p.update(1 / 30, w, null, false); expect(p.z).toBeCloseTo(1.7, 1); });
});

describe('levels', () => {
  it('joins stairs and escalators to the floors they connect', () => {
    expect(escalatorY(ESC_Z0)).toBe(0); expect(escalatorY(ESC_Z1)).toBeCloseTo(RISE, 5); expect(stairY(STAIR.z0)).toBe(RISE); expect(stairY(STAIR.z1)).toBeCloseTo(GROUND, 2);
  });
});

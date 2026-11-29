// bodies.js — the parts bin: every spawnable piece in Topple Lab is built here, so the
// tools, the scenes and the renderer all agree on what a crate, a wheel or a flagpole is.
// Sizes are in world pixels; masses come from the material table in config.js.

import { Body } from './engine.js';
import { MATERIALS, FLOOR_Y } from './config.js';

export function makeCrate(x, y, material = MATERIALS.wood, size = 36) {
  return new Body({ shape: 'box', x, y, w: size, h: size, material, kind: 'crate' });
}

export function makeBigCrate(x, y, material = MATERIALS.wood) {
  return new Body({ shape: 'box', x, y, w: 56, h: 56, material, kind: 'crate' });
}

export function makePlank(x, y, angle = 0, material = MATERIALS.pine) {
  return new Body({ shape: 'box', x, y, w: 118, h: 15, angle, material, kind: 'plank' });
}

export function makeBeam(x, y, angle = 0, material = MATERIALS.wood) {
  return new Body({ shape: 'box', x, y, w: 176, h: 19, angle, material, kind: 'beam' });
}

export function makeBall(x, y, material = MATERIALS.rubber, r = 16) {
  return new Body({ shape: 'circle', x, y, r, material, kind: 'ball' });
}

export function makeBoulder(x, y, r = 27) {
  return new Body({ shape: 'circle', x, y, r, material: MATERIALS.stone, kind: 'boulder' });
}

export function makeWheel(x, y, r = 23) {
  return new Body({ shape: 'circle', x, y, r, material: MATERIALS.wood, kind: 'wheel' });
}

export function makeDomino(x, y, material = MATERIALS.glass) {
  return new Body({ shape: 'box', x, y, w: 13, h: 56, material, kind: 'domino' });
}

// A pole with a pennant on top, one rigid piece: the flag every good tower deserves.
export function makeFlagpole(x, y) {
  return new Body({ shape: 'box', x, y, w: 9, h: 104, material: MATERIALS.pine, kind: 'flagpole' });
}

// Static scenery: floor slabs, ramps and walls that never move.
export function makeGround(x, w) {
  return new Body({
    shape: 'box', x, y: FLOOR_Y + 18, w, h: 36,
    material: MATERIALS.stone, kind: 'ground', isStatic: true,
  });
}

export function makeRamp(x, y, w, angle, material = MATERIALS.steel) {
  return new Body({ shape: 'box', x, y, w, h: 14, angle, material, kind: 'ramp', isStatic: true });
}

export function makeWall(x, y, w, h) {
  return new Body({ shape: 'box', x, y, w, h, material: MATERIALS.stone, kind: 'wall', isStatic: true });
}

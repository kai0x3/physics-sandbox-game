// scenes.js — the one-click constructions. Each scene rebuilds the workshop from the
// parts bin: a castle tower waiting for a wrecking ball, a little car at the top of a
// launch ramp, a pyramid under a rain cloud of rubber balls, and a domino run. They are
// the game's proof that its sandbox can build things, and the screenshot setups reuse
// them so the pictures show real scenes, not staged fakes.

import { Rope } from './engine.js';
import { MATERIALS, FLOOR_Y } from './config.js';
import { makeRandom, between } from './random.js';
import {
  makeBall, makeBeam, makeBigCrate, makeBoulder, makeCrate, makeDomino, makeFlagpole,
  makeGround, makePlank, makeRamp, makeWall, makeWheel,
} from './bodies.js';

// Every scene stands on the same ground and side walls.
function addWorkshop(world) {
  world.add(makeGround(world.width / 2, world.width + 240));
  world.add(makeWall(4, FLOOR_Y - 200, 8, 400));
  world.add(makeWall(world.width - 4, FLOOR_Y - 200, 8, 400));
}

// A pyramid of crates, `rows` high, centred at cx on the floor.
function addPyramid(world, cx, rows, material) {
  const size = 36;
  for (let row = 0; row < rows; row++) {
    const count = rows - row;
    const y = FLOOR_Y - size / 2 - row * (size + 1);
    for (let i = 0; i < count; i++) {
      const x = cx + (i - (count - 1) / 2) * (size + 1);
      world.add(makeCrate(x, y, material));
    }
  }
}

// The castle: two crate towers joined by a beam bridge, a flagpole on top, and a wrecking
// ball hanging from a rope beside it, ready to swing.
export function buildTowerScene(world) {
  addWorkshop(world);
  const cx = world.width * 0.46;
  const size = 36;
  // The towers stand a beam's length apart so the bridge beam rests on both of them,
  // and each is two crates wide, the way a player would build one to last.
  const towerX = [cx - 84, cx + 84];
  for (const tx of towerX) {
    for (let level = 0; level < 6; level++) {
      const y = FLOOR_Y - size / 2 - level * (size + 1);
      // A hair of daylight between the pair: face-to-face neighbours at exactly one
      // width apart trade sideways bias pushes through their touching corners and
      // slowly splay the tower apart.
      world.add(makeCrate(tx - size / 2 - 1, y, MATERIALS.wood));
      world.add(makeCrate(tx + size / 2 + 1, y, MATERIALS.wood));
    }
  }
  const topY = FLOOR_Y - 6 * (size + 1);
  world.add(makeBeam(cx, topY - 10, 0, MATERIALS.wood));
  world.add(makeCrate(cx - 23, topY - 37, MATERIALS.pine));
  world.add(makeCrate(cx + 23, topY - 37, MATERIALS.pine));
  world.add(makeFlagpole(cx, topY - 70));
  addPyramid(world, cx, 2, MATERIALS.pine);
  // A stone step and a couple of loose balls in the yard.
  world.add(makeBigCrate(cx - 260, FLOOR_Y - 28, MATERIALS.stone));
  world.add(makeBall(cx - 320, FLOOR_Y - 90, MATERIALS.rubber, 15));
  world.add(makeBall(cx + 268, FLOOR_Y - 16, MATERIALS.rubber, 16));
  // The wrecking ball: a boulder on a rope from a crane beam at the right.
  const craneX = cx + 330;
  world.add(makeRamp(craneX, 150, 240, 0, MATERIALS.steel));
  const ball = world.add(makeBoulder(craneX - 60, 268, 26));
  world.ropes.push(new Rope(ball, null, { x: 0, y: -20 }, { x: craneX - 60, y: 158 }, 104));
  return { towerTopY: topY - 114, castleX: cx };
}

// The launch: a steel ramp, a plank car with two wheels and a crate of cargo, and a stack
// of glass dominoes at the landing to aim for. In the live game the car rolls when the
// player nudges it; the screenshot setup gives it a push.
// A scaffold pillar: a static wall that stands on the floor and holds a ramp up.
function addPillar(world, x, topY) {
  const height = FLOOR_Y - topY;
  world.add(makeWall(x, topY + height / 2, 18, height));
}

export function buildCarScene(world) {
  addWorkshop(world);
  const rampTopX = world.width * 0.30;
  const rampTopY = FLOOR_Y - 318;
  // The ramp is a scaffold bridge high above the yard, so a car that rolls down it
  // leaves the end in the air. Two pillars hold it up.
  world.add(makeRamp(rampTopX + 96, rampTopY + 58, 300, 0.42, MATERIALS.steel));
  addPillar(world, rampTopX - 30, rampTopY - 6);
  addPillar(world, rampTopX + 222, rampTopY + 112);
  // The car: chassis plank, a cabin crate, two wheels roped to the chassis as axles.
  // It spawns far enough down the slope that both wheels are over the ramp — a wheel
  // hanging past the top end pitches the car onto its belly and it sleds to a stop.
  const carX = rampTopX + 36;
  const carY = rampTopY - 78;
  const chassis = world.add(makePlank(carX, carY + 26, 0.1, MATERIALS.wood));
  const cabin = world.add(makeCrate(carX - 8, carY - 6, MATERIALS.glass, 34));
  const wheelF = world.add(makeWheel(carX + 42, carY + 52));
  const wheelB = world.add(makeWheel(carX - 42, carY + 52));
  world.ropes.push(new Rope(chassis, wheelF, { x: 42, y: 4 }, { x: 0, y: 0 }, 27));
  world.ropes.push(new Rope(chassis, wheelB, { x: -42, y: 4 }, { x: 0, y: 0 }, 27));
  world.ropes.push(new Rope(chassis, cabin, { x: -8, y: -6 }, { x: 0, y: 17 }, 11));
  // The landing field: dominoes and a small pyramid to crash into.
  const landX = world.width * 0.74;
  for (let i = 0; i < 5; i++) {
    world.add(makeDomino(landX + i * 30, FLOOR_Y - 28, MATERIALS.glass));
  }
  addPyramid(world, landX + 210, 3, MATERIALS.pine);
  world.add(makeBall(world.width * 0.55, FLOOR_Y - 16, MATERIALS.rubber, 16));
  return { car: [chassis, cabin, wheelF, wheelB], carX, carY };
}

// The rain: a stone pyramid and a castle step, with a row of rubber balls held above on a
// plank that the screenshot setup (and the player's bomb) can knock away.
export function buildRainScene(world, seed = 7) {
  addWorkshop(world);
  const rng = makeRandom(seed);
  const cx = world.width * 0.5;
  addPyramid(world, cx, 4, MATERIALS.stone);
  // A crate caps the pyramid instead of a flagpole: a 9-wide pole balanced on one
  // crate tips within seconds under solver noise, and the rain shot needs the
  // pyramid still standing when the balls land.
  world.add(makeCrate(cx, FLOOR_Y - 4 * 37 - 18, MATERIALS.pine));
  const plankY = 120;
  // The shelf is a static steel ramp slab, long enough for the whole row: the balls
  // rest on its top face, spaced so neighbours never quite touch and push each other
  // off the ends.
  const plank = world.add(makeRamp(cx, plankY, 400, 0, MATERIALS.steel));
  const balls = [];
  let ballX = cx - 176;
  for (let i = 0; i < 9; i++) {
    const r = betweenIntBall(rng);
    ballX += r;
    balls.push(world.add(makeBall(ballX, plankY - 7 - r + 1, MATERIALS.rubber, r)));
    ballX += r + 5 + between(rng, 0, 4);
  }
  world.add(makeBigCrate(cx - 300, FLOOR_Y - 28, MATERIALS.wood));
  world.add(makeBigCrate(cx + 300, FLOOR_Y - 28, MATERIALS.wood));
  world.add(makeCrate(cx + 300, FLOOR_Y - 84, MATERIALS.pine));
  return { balls, plank, cx };
}

function betweenIntBall(rng) {
  return 13 + Math.floor(rng() * 8);
}

// The domino run: a starter ball on a shelf, a curving line of glass dominoes and a crate
// tower at the end for the last domino to kiss.
export function buildDominoScene(world) {
  addWorkshop(world);
  const startX = world.width * 0.14;
  world.add(makeRamp(startX + 30, FLOOR_Y - 130, 130, 0.35, MATERIALS.steel));
  world.add(makeBall(startX - 6, FLOOR_Y - 176, MATERIALS.rubber, 15));
  for (let i = 0; i < 11; i++) {
    const x = startX + 130 + i * 42;
    const y = FLOOR_Y - 28 - Math.sin(i * 0.55) * 10;
    world.add(makeDomino(x, y, i % 2 ? MATERIALS.glass : MATERIALS.ice));
  }
  const endX = startX + 130 + 11 * 42 + 60;
  for (let level = 0; level < 3; level++) {
    world.add(makeCrate(endX, FLOOR_Y - 18 - level * 37, MATERIALS.wood));
  }
  world.add(makeFlagpole(endX, FLOOR_Y - 3 * 37 - 51));
  return { endX };
}

// A nearly empty yard for players who want to build from nothing.
export function buildBlankScene(world) {
  addWorkshop(world);
  const cx = world.width * 0.5;
  world.add(makeCrate(cx - 60, FLOOR_Y - 18));
  world.add(makeCrate(cx - 22, FLOOR_Y - 18));
  world.add(makeCrate(cx - 41, FLOOR_Y - 55, MATERIALS.pine));
  world.add(makeBall(cx + 90, FLOOR_Y - 16));
  return {};
}

export const SCENES = [
  { id: 'tower', label: 'Castle & Wrecking Ball', build: buildTowerScene },
  { id: 'car', label: 'Ramp Launch', build: buildCarScene },
  { id: 'rain', label: 'Ball Rain', build: buildRainScene },
  { id: 'domino', label: 'Domino Run', build: buildDominoScene },
  { id: 'blank', label: 'Empty Yard', build: buildBlankScene },
];

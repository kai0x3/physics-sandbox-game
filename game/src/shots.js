// shots.js — the screenshot setups. With ?shot=<name> in the address, the game builds one
// of its real scenes, runs the physics forward a fixed number of steps with a scripted
// nudge (a blast at the castle's foot, a push for the little car, the rain plank knocked
// away), and stops on a photogenic frame. Same seed, same steps, same picture, every
// time: the screenshots are honest renders of the game's own scenes in motion.

import { FIXED_STEP, FLOOR_Y } from './config.js';
import { makeBall } from './bodies.js';
import { MATERIALS } from './config.js';
import { buildCarScene, buildRainScene, buildTowerScene } from './scenes.js';

function run(world, steps, at = {}) {
  for (let i = 0; i < steps; i++) {
    if (at[i]) at[i]();
    world.step(FIXED_STEP);
  }
}

// The cover: the castle complete, its flag flying, and rubber balls bouncing in the yard
// while the wrecking ball swings. Toolbar scene, construction and motion in one frame.
function shotCover(world) {
  const info = buildTowerScene(world);
  const extras = [
    world.add(makeBall(world.width * 0.16, 120, MATERIALS.rubber, 17)),
    world.add(makeBall(world.width * 0.22, 60, MATERIALS.rubber, 13)),
    world.add(makeBall(world.width * 0.30, 150, MATERIALS.rubber, 15)),
  ];
  extras[0].vx = 120;
  extras[2].vx = 40;
  // The wrecking ball gets a shove so the cover catches it mid-swing.
  const wreck = world.bodies.find((b) => b.kind === 'boulder');
  if (wreck) { wreck.vx = -170; wreck.wake(); }
  run(world, 52);
  return { tool: 'crate', scene: 'tower', banner: 'Topple Lab — build it, then knock it down', info };
}

// The collapse: the same castle a moment after a blast at its right tower's foot —
// crates tumbling, the bridge beam tipping, dust in the air.
function shotCollapse(world) {
  const info = buildTowerScene(world);
  const blastX = info.castleX + 128;
  run(world, 38, {
    12: () => world.explode(blastX, FLOOR_Y - 24, 165, 560),
  });
  return { tool: 'bomb', scene: 'tower', banner: 'One bomb, one castle, no castle', info };
}

// The flight: the little plank car pushed off its steel ramp, caught mid-air with its
// wheels spinning and the glass dominoes waiting below.
function shotFlight(world) {
  const info = buildCarScene(world);
  for (const part of info.car) {
    part.vx = 560;
    part.vy = -30;
    part.wake();
  }
  // The car leaves the ramp end near step 22 and lands near step 40; step 31 catches
  // it mid-flight, nose tipping down toward the dominoes.
  run(world, 31);
  return { tool: 'grab', scene: 'car', banner: 'The Ramp Launch, mid-flight', info };
}

// The rain: the plank above the stone pyramid is knocked away and nine rubber balls pour
// down, bouncing off the pyramid in every direction.
function shotRain(world) {
  const info = buildRainScene(world, 7);
  run(world, 78, {
    8: () => world.remove(info.plank),
  });
  return { tool: 'ball', scene: 'rain', banner: 'Ball Rain over the pyramid', info };
}

export const SHOTS = {
  cover: shotCover,
  collapse: shotCollapse,
  flight: shotFlight,
  rain: shotRain,
};

export function runShot(world, name) {
  const shot = SHOTS[name] ?? SHOTS.cover;
  return shot(world);
}

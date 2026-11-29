// random.js — a tiny seeded random generator (mulberry32). The scenes and the screenshot
// setups draw from a seeded stream so a scene is the same every time it is built: the
// screenshots are reproducible renders of the game's own code, never lucky accidents.

export function makeRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A seeded pick between two numbers, inclusive at both ends.
export function between(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

// A seeded whole number in [lo, hi].
export function betweenInt(rng, lo, hi) {
  return Math.floor(between(rng, lo, hi + 1));
}

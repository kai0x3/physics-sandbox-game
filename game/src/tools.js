// tools.js — the build/spawn toolbar's catalogue. Each tool says what it is called, the
// key that selects it, and how to make the thing it spawns. The toolbar itself is DOM,
// built by main.js from this list, so what the screenshots show and what the player gets
// can never drift apart.

import { MATERIALS } from './config.js';
import { makeBall, makeBeam, makeBigCrate, makeCrate, makeDomino, makePlank, makeWheel, makeBoulder } from './bodies.js';

export const TOOLS = [
  { id: 'grab', icon: '✋', label: 'Grab', key: '1', hint: 'Drag any piece to move or throw it' },
  { id: 'crate', icon: '📦', label: 'Crate', key: '2', hint: 'Click to drop a wooden crate', spawn: (x, y) => makeCrate(x, y, MATERIALS.wood) },
  { id: 'bigcrate', icon: '🧰', label: 'Big Crate', key: '3', hint: 'Click to drop a heavy crate', spawn: (x, y) => makeBigCrate(x, y, MATERIALS.wood) },
  { id: 'plank', icon: '🪵', label: 'Plank', key: '4', hint: 'Click to lay a plank; Q/E rotate the next one', spawn: (x, y, angle) => makePlank(x, y, angle, MATERIALS.pine) },
  { id: 'beam', icon: '🪜', label: 'Beam', key: '5', hint: 'Click to lay a long beam; Q/E rotate the next one', spawn: (x, y, angle) => makeBeam(x, y, angle, MATERIALS.wood) },
  { id: 'ball', icon: '🔴', label: 'Ball', key: '6', hint: 'Click to drop a bouncy rubber ball', spawn: (x, y) => makeBall(x, y, MATERIALS.rubber, 16) },
  { id: 'wheel', icon: '🎡', label: 'Wheel', key: '7', hint: 'Click to drop a wheel', spawn: (x, y) => makeWheel(x, y) },
  { id: 'boulder', icon: '🪨', label: 'Boulder', key: '8', hint: 'Click to drop a stone boulder', spawn: (x, y) => makeBoulder(x, y) },
  { id: 'domino', icon: '🁢', label: 'Domino', key: '9', hint: 'Click to stand a glass domino', spawn: (x, y) => makeDomino(x, y, MATERIALS.glass) },
  { id: 'iceblock', icon: '🧊', label: 'Ice Block', key: '0', hint: 'Click to drop a slippery ice block', spawn: (x, y) => makeCrate(x, y, MATERIALS.ice) },
  { id: 'bomb', icon: '💣', label: 'Bomb', key: 'B', hint: 'Click anywhere to set off a blast' },
  { id: 'erase', icon: '🧽', label: 'Erase', key: 'X', hint: 'Click a piece to remove it' },
];

export function toolById(id) {
  return TOOLS.find((t) => t.id === id) ?? TOOLS[0];
}

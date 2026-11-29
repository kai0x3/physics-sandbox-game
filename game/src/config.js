// config.js — Topple Lab's shared constants: the workshop's size, its physics tuning and
// the palette every material is drawn with. Everything else reads from here so the whole
// game can be re-tuned from one place.

// The canvas is laid out by CSS; the world is measured in the canvas's own pixels, with
// the floor near the bottom. HEIGHT is fixed so screenshots always frame the same stage.
export const WORLD_HEIGHT = 720;
export const FLOOR_Y = 684;
export const WALL_PAD = 6;

// Physics tuning, in pixels and seconds. Gravity is a touch stronger than Earth's would
// be at this scale so towers fall with a satisfying weight instead of floating down.
export const GRAVITY = 1500;
export const FIXED_STEP = 1 / 60;
export const SOLVER_PASSES = 12;
export const MAX_BODIES = 260;

// The materials a body can be built from. Density feeds the mass, friction and restitution
// feed the contact solver, and the colours feed the renderer: base, edge and a highlight.
export const MATERIALS = {
  wood:   { label: 'Wood',   density: 1.0, friction: 0.62, restitution: 0.08, base: '#b57e46', edge: '#7d5327', hi: '#d9a05f' },
  pine:   { label: 'Pine',   density: 0.7, friction: 0.55, restitution: 0.12, base: '#dcb26a', edge: '#a87f3d', hi: '#f2cd8a' },
  steel:  { label: 'Steel',  density: 2.6, friction: 0.38, restitution: 0.32, base: '#9fb0bf', edge: '#5d6d7d', hi: '#cfdce8' },
  stone:  { label: 'Stone',  density: 2.2, friction: 0.85, restitution: 0.04, base: '#8f8f86', edge: '#5c5c55', hi: '#b5b5aa' },
  ice:    { label: 'Ice',    density: 0.9, friction: 0.05, restitution: 0.22, base: '#a9dcf5', edge: '#6aa8cc', hi: '#e2f5ff' },
  rubber: { label: 'Rubber', density: 1.1, friction: 0.92, restitution: 0.86, base: '#e2543e', edge: '#9c3121', hi: '#ff8a70' },
  glass:  { label: 'Glass',  density: 1.2, friction: 0.28, restitution: 0.18, base: '#9fe3d8', edge: '#57a89c', hi: '#dcfff7' },
};

// The workshop backdrop: a dusk gradient, a far skyline and a pegboard wall, so a plain
// scene still reads as a place. The renderer interpolates the sky between these stops.
export const SKY_TOP = '#2d3a5f';
export const SKY_MID = '#7a5a78';
export const SKY_LOW = '#e8975a';
export const FLOOR_COLOUR = '#4a3b2c';
export const FLOOR_EDGE = '#6d573d';

// main.js — Topple Lab's boot and heartbeat: it builds the toolbar from the tool
// catalogue, wires the scene and world controls, runs the fixed-step physics loop and
// paints every frame. With ?shot=<name> it instead stages one screenshot setup and
// paints a single frame (see shots.js).

import { FIXED_STEP, WORLD_HEIGHT } from './config.js';
import { World } from './engine.js';
import { Input } from './input.js';
import { clearTrails, drawWorld } from './render.js';
import { SCENES } from './scenes.js';
import { runShot } from './shots.js';
import { TOOLS, toolById } from './tools.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
canvas.width = canvas.clientWidth || 1056;
canvas.height = WORLD_HEIGHT;

const world = new World(canvas.width);

const state = {
  tool: 'grab',
  spawnAngle: 0,
  paused: false,
  sceneId: 'tower',
  banner: null,
  statsTimer: 0,
};

// ---- Sound: tiny synthesized pops, no audio files. Created lazily on the first click
// so the browser's autoplay rules are honoured.
let audio = null;
function ensureAudio() {
  if (audio) return;
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    audio = null;
  }
}
function pop(strength) {
  if (!audio || audio.state !== 'running') return;
  const t = audio.currentTime;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(140 + strength * 120, t);
  osc.frequency.exponentialRampToValueAtTime(55, t + 0.09);
  gain.gain.setValueAtTime(0.12 * strength, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + 0.11);
}
world.onHardHit = pop;

// ---- Toolbar and controls, built from the catalogues so UI and behaviour agree.

const toolBar = document.getElementById('tools');
for (const tool of TOOLS) {
  const btn = document.createElement('button');
  btn.className = 'tool';
  btn.dataset.tool = tool.id;
  btn.innerHTML = `<span class="icon">${tool.icon}</span><span>${tool.label}</span><kbd>${tool.key}</kbd>`;
  btn.title = tool.hint;
  btn.addEventListener('click', () => selectTool(tool.id));
  toolBar.appendChild(btn);
}

const sceneBar = document.getElementById('scenes');
for (const scene of SCENES) {
  const btn = document.createElement('button');
  btn.className = 'scene';
  btn.dataset.scene = scene.id;
  btn.textContent = scene.label;
  btn.addEventListener('click', () => loadScene(scene.id));
  sceneBar.appendChild(btn);
}

function selectTool(id) {
  state.tool = id;
  for (const el of toolBar.children) el.classList.toggle('active', el.dataset.tool === id);
  document.getElementById('hint').textContent = toolById(id).hint;
}

function loadScene(id) {
  const scene = SCENES.find((s) => s.id === id) ?? SCENES[0];
  state.sceneId = scene.id;
  world.clear();
  clearTrails();
  scene.build(world);
  for (const el of sceneBar.children) el.classList.toggle('active', el.dataset.scene === scene.id);
  showBanner(`Scene: ${scene.label}`);
  updateStats();
}

function showBanner(text) {
  state.banner = { text, ttl: 2.6, max: 2.6 };
}

// World controls.
const GRAVITIES = [
  { label: '🌍 Earth', scale: 1 },
  { label: '🌙 Moon', scale: 0.35 },
  { label: '🛰️ Zero-G', scale: 0 },
  { label: '🔄 Flipped', scale: -1 },
];
let gravityIdx = 0;
const gravityBtn = document.getElementById('gravity');
gravityBtn.addEventListener('click', () => {
  gravityIdx = (gravityIdx + 1) % GRAVITIES.length;
  world.gravityScale = GRAVITIES[gravityIdx].scale;
  gravityBtn.textContent = `Gravity: ${GRAVITIES[gravityIdx].label}`;
  for (const b of world.bodies) b.wake();
});

const WINDS = [
  { label: 'Calm', value: 0 },
  { label: '◀ Breeze', value: -160 },
  { label: '◀◀ Gale', value: -420 },
  { label: 'Breeze ▶', value: 160 },
  { label: 'Gale ▶▶', value: 420 },
];
let windIdx = 0;
const windBtn = document.getElementById('wind');
windBtn.addEventListener('click', () => {
  windIdx = (windIdx + 1) % WINDS.length;
  world.wind = WINDS[windIdx].value;
  windBtn.textContent = `Wind: ${WINDS[windIdx].label}`;
});

const pauseBtn = document.getElementById('pause');
function setPaused(p) {
  state.paused = p;
  pauseBtn.textContent = p ? '▶ Resume' : '⏸ Pause';
}
pauseBtn.addEventListener('click', () => setPaused(!state.paused));

document.getElementById('clear').addEventListener('click', () => {
  const keep = world.bodies.filter((b) => b.isStatic);
  world.clear();
  for (const b of keep) world.add(b);
  clearTrails();
  showBanner('Yard cleared — a blank canvas');
  updateStats();
});

document.getElementById('boom').addEventListener('click', () => {
  world.explode(world.width / 2, 420, 230, 700);
});

// ---- Stats: pieces in play and the tallest construction, mirrored in the header.
const statsEl = document.getElementById('stats');
function updateStats() {
  let pieces = 0;
  for (const b of world.bodies) if (!b.isStatic) pieces++;
  statsEl.textContent = `${pieces} pieces in play`;
}

// ---- Input.
const input = new Input(canvas, world, {
  toolId: () => state.tool,
  spawnAngle: () => state.spawnAngle,
  onSpawn: updateStats,
  onExplode: () => {},
});
canvas.addEventListener('pointerdown', ensureAudio);

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const key = e.key.toLowerCase();
  const tool = TOOLS.find((t) => t.key.toLowerCase() === key);
  if (tool) selectTool(tool.id);
  else if (key === ' ') { e.preventDefault(); setPaused(!state.paused); }
  else if (key === 'q') state.spawnAngle -= Math.PI / 12;
  else if (key === 'e') state.spawnAngle += Math.PI / 12;
  else if (key === 'g') gravityBtn.click();
  else if (key === 'r') loadScene(state.sceneId);
});

// ---- Boot: a screenshot setup, or the living game.
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  const staged = runShot(world, shotName);
  selectTool(staged.tool);
  state.sceneId = staged.scene;
  for (const el of sceneBar.children) el.classList.toggle('active', el.dataset.scene === staged.scene);
  state.banner = { text: staged.banner, ttl: 999, max: 999 };
  updateStats();
  drawWorld(ctx, world, state);
  document.body.dataset.shot = shotName;
} else {
  loadScene('tower');
  selectTool('grab');
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!state.paused) {
      acc += elapsed;
      while (acc >= FIXED_STEP) {
        input.stepHeld();
        world.step(FIXED_STEP);
        acc -= FIXED_STEP;
      }
    }
    if (state.banner) {
      state.banner.ttl -= elapsed;
      if (state.banner.ttl <= 0) state.banner = null;
    }
    state.statsTimer += elapsed;
    if (state.statsTimer > 0.25) {
      state.statsTimer = 0;
      updateStats();
    }
    drawWorld(ctx, world, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

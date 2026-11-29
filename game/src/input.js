// input.js — the player's hands: pointer and keyboard. Clicking with a spawn tool drops
// its piece, the grab tool takes hold of a piece and can throw it, the bomb tool sets off
// a blast, and the erase tool removes a piece. Q and E turn the next plank or beam.

import { MAX_BODIES } from './config.js';
import { toolById } from './tools.js';

export class Input {
  constructor(canvas, world, ui) {
    this.canvas = canvas;
    this.world = world;
    this.ui = ui; // { toolId(), spawnAngle(), onSpawn(), onExplode() }
    this.pointer = { x: 0, y: 0, down: false };
    this.held = null; // the grabbed Body
    this.heldLocal = { x: 0, y: 0 };
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', () => this.up());
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // Canvas pixels from a pointer event, in world coordinates (the canvas is not scaled:
  // its backing store matches its CSS size, so the two frames agree).
  point(e) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  // The topmost body under a point, or null. Static scenery is never picked up.
  pick(x, y, dynamicOnly = true) {
    const list = this.world.bodies;
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      if (dynamicOnly && b.isStatic) continue;
      if (pointHitsBody(x, y, b)) return b;
    }
    return null;
  }

  down(e) {
    const p = this.point(e);
    this.pointer = { ...p, down: true };
    const tool = toolById(this.ui.toolId());
    if (e.button === 2) {
      const hit = this.pick(p.x, p.y);
      if (hit) this.world.remove(hit);
      return;
    }
    if (tool.id === 'grab') {
      const hit = this.pick(p.x, p.y);
      if (hit) {
        this.held = hit;
        hit.grabbed = true;
        hit.wake();
        const cos = Math.cos(-hit.angle);
        const sin = Math.sin(-hit.angle);
        const dx = p.x - hit.x;
        const dy = p.y - hit.y;
        this.heldLocal = { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
      }
    } else if (tool.id === 'bomb') {
      this.world.explode(p.x, p.y, 175, 640);
      this.ui.onExplode();
    } else if (tool.id === 'erase') {
      const hit = this.pick(p.x, p.y);
      if (hit) this.world.remove(hit);
    } else if (tool.spawn) {
      if (this.world.bodies.length >= MAX_BODIES) return;
      const body = tool.spawn(p.x, p.y, this.ui.spawnAngle());
      body.wake();
      this.world.add(body);
      this.ui.onSpawn();
    }
  }

  move(e) {
    const p = this.point(e);
    this.pointer.x = p.x;
    this.pointer.y = p.y;
  }

  up() {
    this.pointer.down = false;
    if (this.held) {
      this.held.grabbed = false;
      this.held = null;
    }
  }

  // Called once per physics step: a held body is pulled toward the pointer by a stiff
  // spring, so a quick flick of the mouse throws it.
  stepHeld() {
    const b = this.held;
    if (!b) return;
    const anchor = b.localToWorld(this.heldLocal.x, this.heldLocal.y);
    const dx = this.pointer.x - anchor.x;
    const dy = this.pointer.y - anchor.y;
    const pull = 14;
    const wantVx = clamp(dx * pull, -1500, 1500);
    const wantVy = clamp(dy * pull, -1500, 1500);
    b.vx += (wantVx - b.vx) * 0.35;
    b.vy += (wantVy - b.vy) * 0.35;
    b.va *= 0.8;
    b.wake();
  }
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function pointHitsBody(x, y, b) {
  if (b.shape === 'circle') {
    return Math.hypot(x - b.x, y - b.y) <= b.r;
  }
  const cos = Math.cos(-b.angle);
  const sin = Math.sin(-b.angle);
  const dx = x - b.x;
  const dy = y - b.y;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  return Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2;
}

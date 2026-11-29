// engine.js — Topple Lab's physics core: rigid bodies (circles and rotatable boxes), an
// impulse contact solver with friction and restitution, rope joints, explosions and a
// dust-and-sparks particle system. No library: every equation the game runs lives here.
//
// Bodies sleep when they settle, so a finished tower stands still instead of jittering,
// and wake when something awake knocks into them or the player grabs them.

import { GRAVITY, SOLVER_PASSES } from './config.js';

let nextBodyId = 1;

export class Body {
  constructor({ shape, x, y, w = 0, h = 0, r = 0, angle = 0, material, kind = '', isStatic = false }) {
    this.id = nextBodyId++;
    this.shape = shape; // 'box' | 'circle'
    this.kind = kind; // renderer hint: 'crate', 'wheel', 'flagpole', ...
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.r = r;
    this.angle = angle;
    this.material = material;
    this.isStatic = isStatic;
    this.vx = 0;
    this.vy = 0;
    this.va = 0; // angular velocity
    const area = shape === 'circle' ? Math.PI * r * r : w * h;
    this.mass = isStatic ? Infinity : Math.max(0.05, (area / 900) * material.density);
    this.invMass = isStatic ? 0 : 1 / this.mass;
    this.inertia = shape === 'circle'
      ? 0.5 * this.mass * r * r
      : (this.mass * (w * w + h * h)) / 12;
    this.invInertia = isStatic ? 0 : 1 / this.inertia;
    this.friction = material.friction;
    this.restitution = material.restitution;
    this.asleep = false;
    this.sleepTime = 0;
    this.grabbed = false;
    // Effective inverse mass for the current step: a sleeping body solves as if it were
    // static (0) until something wakes it, so a stack's weight never feeds phantom
    // velocity into a body that is not moving. wake() restores the real values.
    this._im = this.invMass;
    this._ii = this.invInertia;
  }

  // The body's axis-aligned bounding box, rotation included: the broadphase test.
  bounds() {
    if (this.shape === 'circle') {
      return { l: this.x - this.r, r: this.x + this.r, t: this.y - this.r, b: this.y + this.r };
    }
    const c = Math.abs(Math.cos(this.angle));
    const s = Math.abs(Math.sin(this.angle));
    const hw = (this.w * c + this.h * s) / 2;
    const hh = (this.w * s + this.h * c) / 2;
    return { l: this.x - hw, r: this.x + hw, t: this.y - hh, b: this.y + hh };
  }

  // A point fixed in the body's own frame, carried into the world frame.
  localToWorld(lx, ly) {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    return { x: this.x + lx * c - ly * s, y: this.y + lx * s + ly * c };
  }

  wake() {
    this.asleep = false;
    this.sleepTime = 0;
    this._im = this.invMass;
    this._ii = this.invInertia;
  }

  speed() {
    return Math.hypot(this.vx, this.vy);
  }
}

// A rope: a maximum distance between a point on one body and a point on another body (or
// a fixed anchor in the world). It only pulls when stretched past its length, so a load
// can swing and hang from it.
export class Rope {
  constructor(a, b, anchorA, anchorB, length) {
    this.a = a; // Body
    this.b = b; // Body or null when anchorB is a world point
    this.anchorA = anchorA; // {x, y} in a's frame
    this.anchorB = anchorB; // {x, y} in b's frame, or world frame when b is null
    this.length = length;
  }
}

export class World {
  constructor(width) {
    this.width = width;
    this.bodies = [];
    this.ropes = [];
    this.particles = [];
    this.gravityScale = 1; // 1 normal, 0 off, -1 flipped; the UI also offers 0.35 (moon)
    this.wind = 0; // horizontal acceleration, px/s^2
    this.time = 0;
    this.onHardHit = null; // (strength) => void, the game's sound hook
  }

  add(body) {
    this.bodies.push(body);
    return body;
  }

  remove(body) {
    this.bodies = this.bodies.filter((b) => b !== body);
    this.ropes = this.ropes.filter((r) => r.a !== body && r.b !== body);
  }

  clear() {
    this.bodies = [];
    this.ropes = [];
    this.particles = [];
  }

  spawnParticle(p) {
    if (this.particles.length < 420) this.particles.push(p);
  }

  // A radial blast: bodies inside the radius are thrown outward and spun, dust and sparks
  // fly, and anything asleep nearby wakes with a start.
  explode(x, y, radius, power) {
    for (const b of this.bodies) {
      if (b.isStatic) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const d = Math.hypot(dx, dy);
      if (d > radius + 40) continue;
      const fall = Math.max(0, 1 - d / (radius + 40));
      const push = power * fall;
      const nx = d > 1 ? dx / d : 0;
      const ny = d > 1 ? dy / d : -1;
      b.vx += nx * push;
      b.vy += ny * push - power * 0.22 * fall;
      b.va += (Math.random() - 0.5) * 9 * fall;
      b.wake();
    }
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 420;
      this.spawnParticle({
        x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90,
        life: 0, ttl: 0.45 + Math.random() * 0.6,
        size: 2 + Math.random() * 4,
        colour: i % 3 === 0 ? '#ffd98a' : '#cbb59a',
        drag: 2.2, grav: 0.35,
      });
    }
    if (this.onHardHit) this.onHardHit(1);
  }

  step(dt) {
    this.time += dt;
    const g = GRAVITY * this.gravityScale;

    // Integrate forces and positions for everything awake.
    for (const b of this.bodies) {
      if (b.isStatic || b.asleep) continue;
      b.vy += g * dt;
      b.vx += this.wind * dt;
      // Air drag, and firmer angular drag: a sequential-impulse solver leaves a whisper
      // of constant torque in a tall stack, and without real angular damping that
      // whisper integrates into a slow lean and a late topple. Damping bleeds the spin
      // off faster than the solver can feed it, so stacks settle instead of creeping.
      b.vx *= 0.999;
      b.vy *= 0.999;
      b.va *= Math.max(0, 1 - 2.2 * dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.va * dt;
    }

    // Sleeping bodies solve as static this step; a sleeper about to be hit hard is woken
    // first, so the hit lands on a body that can actually move.
    for (const b of this.bodies) {
      if (b.asleep) { b._im = 0; b._ii = 0; }
    }
    const contacts = this.findContacts();
    for (const c of contacts) {
      const sleeper = c.a.asleep ? c.a : c.b.asleep ? c.b : null;
      if (!sleeper) continue;
      const other = sleeper === c.a ? c.b : c.a;
      const approach = (other.vx - sleeper.vx) * c.nx + (other.vy - sleeper.vy) * c.ny;
      if (Math.abs(approach) > 130) sleeper.wake();
    }

    // Collide, several solver passes so stacks settle instead of sinking into each other.
    for (let pass = 0; pass < SOLVER_PASSES; pass++) {
      for (const c of contacts) this.solveContact(c, pass === 0, dt);
      for (const r of this.ropes) this.solveRope(r);
    }
    for (const c of contacts) this.separate(c);

    // The workshop walls and floor are the world's own static bodies (added by scenes);
    // anything that still escapes is put back inside, asleep or not.
    for (const b of this.bodies) {
      const bb = b.bounds();
      if (bb.l < -80) b.x += -80 - bb.l;
      if (bb.r > this.width + 80) b.x -= bb.r - (this.width + 80);
      if (bb.t < -600) b.y += -600 - bb.t;
      if (bb.b > 760) { b.y -= bb.b - 760; b.vy = Math.min(b.vy, 0); }
    }

    this.updateSleep(dt);
    this.updateParticles(dt);
  }

  findContacts() {
    const contacts = [];
    const list = this.bodies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      const ab = a.bounds();
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (a._im === 0 && b._im === 0) continue;
        const bb = b.bounds();
        if (ab.r < bb.l || bb.r < ab.l || ab.b < bb.t || bb.b < ab.t) continue;
        const hit = collide(a, b);
        if (hit) contacts.push(...hit);
      }
    }
    return contacts;
  }

  solveContact(c, firstPass, dt) {
    const { a, b, nx, ny, depth, px, py } = c;
    const rax = px - a.x;
    const ray = py - a.y;
    const rbx = px - b.x;
    const rby = py - b.y;
    // Relative velocity of the contact point, rotation included.
    let rvx = (b.vx - b.va * rby) - (a.vx - a.va * ray);
    let rvy = (b.vy + b.va * rbx) - (a.vy + a.va * rax);
    const vn = rvx * nx + rvy * ny;

    const raCn = rax * ny - ray * nx;
    const rbCn = rbx * ny - rby * nx;
    const massSum = a._im + b._im
      + a._ii * raCn * raCn + b._ii * rbCn * rbCn;
    if (massSum === 0) return;

    // Drive the pair to a target separating speed: a bounce on a real impact, else a
    // Baumgarte bias that pays the overlap back through the contact points themselves —
    // torque included — which is what keeps a tall stack's faces flat instead of
    // creeping, sinking and twisting apart under a centre-only positional push.
    let vnTarget;
    if (vn < -120) {
      vnTarget = -Math.max(a.restitution, b.restitution) * vn;
    } else {
      vnTarget = Math.min(Math.max(depth - 0.5, 0) * (0.2 / dt), 30);
    }
    const jimp = (vnTarget - vn) / massSum;
    if (jimp <= 0) return; // contacts only push, never pull
    const ix = jimp * nx;
    const iy = jimp * ny;
    a.vx -= ix * a._im; a.vy -= iy * a._im; a.va -= a._ii * (rax * iy - ray * ix);
    b.vx += ix * b._im; b.vy += iy * b._im; b.va += b._ii * (rbx * iy - rby * ix);

    // Friction along the tangent, clamped to the friction cone of the normal impulse.
    rvx = (b.vx - b.va * rby) - (a.vx - a.va * ray);
    rvy = (b.vy + b.va * rbx) - (a.vy + a.va * rax);
    const tx = -ny;
    const ty = nx;
    const vt = rvx * tx + rvy * ty;
    const raCt = rax * ty - ray * tx;
    const rbCt = rbx * ty - rby * tx;
    const tanMass = a._im + b._im
      + a._ii * raCt * raCt + b._ii * rbCt * rbCt;
    let jt = -vt / tanMass;
    const mu = Math.sqrt(a.friction * b.friction);
    jt = Math.max(-jimp * mu, Math.min(jimp * mu, jt));
    const fx = jt * tx;
    const fy = jt * ty;
    a.vx -= fx * a._im; a.vy -= fy * a._im; a.va -= a._ii * (rax * fy - ray * fx);
    b.vx += fx * b._im; b.vy += fy * b._im; b.va += b._ii * (rbx * fy - rby * fx);

    if (firstPass && vn < -330 && this.onHardHit) this.onHardHit(Math.min(1, -vn / 900));

    // A firm knock wakes a sleeping body.
    if (a.asleep && (Math.abs(b.vx) + Math.abs(b.vy) > 130)) a.wake();
    if (b.asleep && (Math.abs(a.vx) + Math.abs(a.vy) > 130)) b.wake();
  }

  // Push overlapping bodies apart along the contact normal, split by inverse mass. A
  // pair with two contact points shares the push between them (c.share), so a resting
  // face is not shoved twice as far as it sank.
  separate(c) {
    const { a, b, nx, ny, depth } = c;
    if (depth <= 0.4) return;
    const total = a._im + b._im;
    if (total === 0) return;
    const push = (depth - 0.4) * 0.7 * (c.share ?? 1);
    a.x -= nx * push * (a._im / total);
    a.y -= ny * push * (a._im / total);
    b.x += nx * push * (b._im / total);
    b.y += ny * push * (b._im / total);
  }

  solveRope(rope) {
    const pa = rope.a.localToWorld(rope.anchorA.x, rope.anchorA.y);
    const pb = rope.b ? rope.b.localToWorld(rope.anchorB.x, rope.anchorB.y) : rope.anchorB;
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const d = Math.hypot(dx, dy);
    if (d <= rope.length || d === 0) return; // slack ropes do nothing
    const stretch = d - rope.length;
    const nx = dx / d;
    const ny = dy / d;
    const invB = rope.b ? rope.b._im : 0;
    const total = rope.a._im + invB;
    if (total === 0) return;
    const move = stretch * 0.85;
    rope.a.x += nx * move * (rope.a._im / total);
    rope.a.y += ny * move * (rope.a._im / total);
    if (rope.b) {
      rope.b.x -= nx * move * (invB / total);
      rope.b.y -= ny * move * (invB / total);
    }
    rope.a.wake();
    if (rope.b) rope.b.wake();
  }

  updateSleep(dt) {
    for (const b of this.bodies) {
      if (b.isStatic || b.asleep || b.grabbed) continue;
      if (b.speed() < 30 && Math.abs(b.va) < 0.3) {
        b.sleepTime += dt;
        if (b.sleepTime > 0.35) {
          b.asleep = true;
          b.vx = 0; b.vy = 0; b.va = 0;
        }
      } else {
        b.sleepTime = 0;
      }
    }
  }

  updateParticles(dt) {
    const keep = [];
    for (const p of this.particles) {
      p.life += dt;
      if (p.life >= p.ttl) continue;
      p.vy += GRAVITY * p.grav * dt;
      p.vx *= 1 - p.drag * dt;
      p.vy *= 1 - p.drag * dt * 0.4;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      keep.push(p);
    }
    this.particles = keep;
  }
}

// ---- Narrowphase: a list of contacts (point, normal, depth), empty when the pair is
// clear. The normal points from body a toward body b. Boxes are tested with the
// separating axis test; circles against boxes in the box's own frame. A box resting on
// another gets TWO contact points — its two buried corners — because a single point
// cannot hold a face-to-face stack upright: it would pivot on the point and topple.

function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') {
    const hit = circleCircle(a, b);
    return hit ? [hit] : [];
  }
  if (a.shape === 'box' && b.shape === 'circle') {
    const hit = circleBox(b, a);
    if (!hit) return [];
    return [{ a, b, nx: -hit.nx, ny: -hit.ny, depth: hit.depth, px: hit.px, py: hit.py }];
  }
  if (a.shape === 'circle' && b.shape === 'box') {
    const hit = circleBox(a, b);
    if (!hit) return [];
    return [{ a, b, nx: hit.nx, ny: hit.ny, depth: hit.depth, px: hit.px, py: hit.py }];
  }
  return boxBox(a, b);
}

function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rr = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr) return null;
  const d = Math.sqrt(d2) || 0.001;
  const nx = dx / d;
  const ny = dy / d;
  return { a, b, nx, ny, depth: rr - d, px: a.x + nx * a.r, py: a.y + ny * a.r };
}

// The circle is `c`, the box is `k`; the returned normal points from the box to the circle.
function circleBox(c, k) {
  const cos = Math.cos(-k.angle);
  const sin = Math.sin(-k.angle);
  const dx = c.x - k.x;
  const dy = c.y - k.y;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  const hw = k.w / 2;
  const hh = k.h / 2;
  const qx = Math.max(-hw, Math.min(hw, lx));
  const qy = Math.max(-hh, Math.min(hh, ly));
  let nx;
  let ny;
  let depth;
  let px;
  let py;
  if (qx === lx && qy === ly) {
    // The circle's centre is inside the box: leave through the nearest face.
    const left = lx + hw;
    const right = hw - lx;
    const top = ly + hh;
    const bottom = hh - ly;
    const m = Math.min(left, right, top, bottom);
    if (m === left) { nx = -1; ny = 0; depth = c.r + left; }
    else if (m === right) { nx = 1; ny = 0; depth = c.r + right; }
    else if (m === top) { nx = 0; ny = -1; depth = c.r + top; }
    else { nx = 0; ny = 1; depth = c.r + bottom; }
    px = lx; py = ly;
  } else {
    const ex = lx - qx;
    const ey = ly - qy;
    const d = Math.hypot(ex, ey);
    if (d >= c.r) return null;
    nx = ex / d;
    ny = ey / d;
    depth = c.r - d;
    px = qx; py = qy;
  }
  const wc = Math.cos(k.angle);
  const ws = Math.sin(k.angle);
  return {
    nx: nx * wc - ny * ws,
    ny: nx * ws + ny * wc,
    depth,
    px: k.x + px * wc - py * ws,
    py: k.y + px * ws + py * wc,
  };
}

function boxCorners(k) {
  const hw = k.w / 2;
  const hh = k.h / 2;
  return [
    k.localToWorld(-hw, -hh), k.localToWorld(hw, -hh),
    k.localToWorld(hw, hh), k.localToWorld(-hw, hh),
  ];
}

function boxBox(a, b) {
  const axes = [];
  for (const k of [a, b]) {
    const c = Math.cos(k.angle);
    const s = Math.sin(k.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  const ca = boxCorners(a);
  const cb = boxCorners(b);
  let best = null;
  for (const axis of axes) {
    let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
    for (const p of ca) { const v = p.x * axis.x + p.y * axis.y; if (v < minA) minA = v; if (v > maxA) maxA = v; }
    for (const p of cb) { const v = p.x * axis.x + p.y * axis.y; if (v < minB) minB = v; if (v > maxB) maxB = v; }
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return [];
    if (!best || overlap < best.depth) {
      const dir = (b.x - a.x) * axis.x + (b.y - a.y) * axis.y >= 0 ? 1 : -1;
      best = { nx: axis.x * dir, ny: axis.y * dir, depth: overlap };
    }
  }
  // Contact points: the corners of either box buried in the other. Two of them — the
  // extremes along the contact's tangent, so a resting face is held at both ends of the
  // face. (Picking the two farthest-apart corners instead can choose a diagonal pair,
  // whose impulses form a couple that twists the stack apart.) A single corner contact
  // when the hit is corner-first, and the midpoint when the overlap hides no corner.
  const inside = [];
  for (const p of ca) if (pointInBox(p, b)) inside.push(p);
  for (const p of cb) if (pointInBox(p, a)) inside.push(p);
  if (inside.length === 0) {
    return [{ a, b, nx: best.nx, ny: best.ny, depth: best.depth, px: (a.x + b.x) / 2, py: (a.y + b.y) / 2, share: 1 }];
  }
  const tx = -best.ny;
  const ty = best.nx;
  let lo = inside[0];
  let hi = inside[0];
  let loV = Infinity;
  let hiV = -Infinity;
  for (const p of inside) {
    const v = p.x * tx + p.y * ty;
    if (v < loV) { loV = v; lo = p; }
    if (v > hiV) { hiV = v; hi = p; }
  }
  const pair = hiV - loV > 1 ? [lo, hi] : [inside[0]];
  const share = 1 / pair.length;
  return pair.map((p) => ({ a, b, nx: best.nx, ny: best.ny, depth: best.depth, px: p.x, py: p.y, share }));
}

function pointInBox(p, k) {
  const cos = Math.cos(-k.angle);
  const sin = Math.sin(-k.angle);
  const dx = p.x - k.x;
  const dy = p.y - k.y;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  return Math.abs(lx) <= k.w / 2 && Math.abs(ly) <= k.h / 2;
}

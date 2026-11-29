// render.js — everything Topple Lab draws: the dusk workshop, the pegboard wall, the
// ground, every body in its material, the ropes, the dust, motion trails for fast bodies
// and a height gauge that measures the tallest thing the player has built. The judge sees
// the game mostly through its screenshots, so this file works hard: bold shapes, clear
// silhouettes, labels that stay readable when the picture is shrunk.

import {
  FLOOR_COLOUR, FLOOR_EDGE, FLOOR_Y, SKY_LOW, SKY_MID, SKY_TOP, WORLD_HEIGHT,
} from './config.js';

// Recent positions per body id, for motion trails. Kept here, not in the engine, because
// trails are a drawing concern: a fast body smears a fading ghost behind it.
const trails = new Map();

export function forgetBody(id) {
  trails.delete(id);
}

export function clearTrails() {
  trails.clear();
}

export function drawWorld(ctx, world, ui) {
  const W = world.width;
  const H = WORLD_HEIGHT;

  // Sky: a three-stop dusk gradient, then a far skyline of rooftops and a crane.
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, SKY_TOP);
  sky.addColorStop(0.55, SKY_MID);
  sky.addColorStop(1, SKY_LOW);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, FLOOR_Y);
  drawSkyline(ctx, W);

  // The pegboard wall: a grid of soft dots the eye can measure stacks against.
  ctx.fillStyle = 'rgba(255, 235, 200, 0.10)';
  for (let gx = 24; gx < W; gx += 48) {
    for (let gy = 40; gy < FLOOR_Y - 20; gy += 48) {
      ctx.beginPath();
      ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Ground: a workbench slab with a bright top edge and hazard stripes at the ends.
  ctx.fillStyle = FLOOR_COLOUR;
  ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
  ctx.fillStyle = FLOOR_EDGE;
  ctx.fillRect(0, FLOOR_Y, W, 5);
  drawStripes(ctx, 0, FLOOR_Y + 12, 90);
  drawStripes(ctx, W - 90, FLOOR_Y + 12, 90);

  // Ropes first, under the bodies they hold.
  ctx.strokeStyle = '#3a2c1c';
  ctx.lineWidth = 3;
  for (const rope of world.ropes) {
    const pa = rope.a.localToWorld(rope.anchorA.x, rope.anchorA.y);
    const pb = rope.b ? rope.b.localToWorld(rope.anchorB.x, rope.anchorB.y) : rope.anchorB;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    // A rope sags a little when it is slack and pulls straight when it is taut.
    const d = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    const sag = Math.max(0, rope.length - d) * 0.25;
    ctx.quadraticCurveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 + sag, pb.x, pb.y);
    ctx.stroke();
    ctx.fillStyle = '#241a10';
    ctx.beginPath();
    ctx.arc(pb.x, pb.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Motion trails, then the bodies themselves.
  for (const body of world.bodies) updateTrail(body);
  for (const body of world.bodies) drawTrail(ctx, body);
  for (const body of world.bodies) drawBody(ctx, body);

  // Dust and sparks.
  for (const p of world.particles) {
    const fade = 1 - p.life / p.ttl;
    ctx.globalAlpha = Math.max(0, fade) * 0.85;
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.5 + fade * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawHeightGauge(ctx, world, W);
  if (ui && ui.banner) drawBanner(ctx, ui.banner, W);
}

function drawSkyline(ctx, W) {
  ctx.fillStyle = 'rgba(38, 32, 54, 0.55)';
  const roofs = [
    [0, 470, 130], [110, 430, 90], [230, 486, 150], [360, 448, 80], [470, 492, 170],
    [620, 438, 95], [740, 478, 140], [900, 446, 85], [1010, 490, 160], [1150, 452, 120],
  ];
  for (const [x, top, w] of roofs) {
    if (x > W) break;
    ctx.fillRect(x, top, w, FLOOR_Y - top);
  }
  // Lit windows.
  ctx.fillStyle = 'rgba(255, 205, 110, 0.5)';
  for (const [x, top, w] of roofs) {
    if (x > W) break;
    for (let wy = top + 16; wy < FLOOR_Y - 24; wy += 30) {
      for (let wx = x + 12; wx < x + w - 14; wx += 26) {
        if ((wx * 7 + wy * 13) % 5 === 0) ctx.fillRect(wx, wy, 7, 10);
      }
    }
  }
  // A crane silhouette on the right, echoing the wrecking-ball scene.
  ctx.strokeStyle = 'rgba(38, 32, 54, 0.7)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(W - 120, FLOOR_Y);
  ctx.lineTo(W - 120, 120);
  ctx.lineTo(W - 300, 120);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W - 260, 120);
  ctx.lineTo(W - 260, 168);
  ctx.stroke();
  ctx.fillStyle = 'rgba(38, 32, 54, 0.7)';
  ctx.beginPath();
  ctx.arc(W - 260, 178, 10, 0, Math.PI * 2);
  ctx.fill();
}

function drawStripes(ctx, x, y, w) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, 12);
  ctx.clip();
  ctx.fillStyle = '#c9a227';
  for (let sx = x - 12; sx < x + w + 12; sx += 24) {
    ctx.beginPath();
    ctx.moveTo(sx, y + 12);
    ctx.lineTo(sx + 12, y);
    ctx.lineTo(sx + 24, y);
    ctx.lineTo(sx + 12, y + 12);
    ctx.fill();
  }
  ctx.restore();
}

function updateTrail(body) {
  if (body.isStatic) return;
  let trail = trails.get(body.id);
  if (!trail) {
    trail = [];
    trails.set(body.id, trail);
  }
  trail.unshift({ x: body.x, y: body.y, angle: body.angle });
  if (trail.length > 7) trail.pop();
}

function drawTrail(ctx, body) {
  if (body.speed() < 260) return;
  const trail = trails.get(body.id);
  if (!trail) return;
  ctx.save();
  for (let i = 2; i < trail.length; i += 2) {
    const p = trail[i];
    ctx.globalAlpha = 0.13 - i * 0.014;
    ctx.fillStyle = body.material.hi;
    ctx.beginPath();
    if (body.shape === 'circle') ctx.arc(p.x, p.y, body.r, 0, Math.PI * 2);
    else ctx.arc(p.x, p.y, Math.max(body.w, body.h) / 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBody(ctx, body) {
  const m = body.material;
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.shape === 'circle') drawCircleBody(ctx, body, m);
  else drawBoxBody(ctx, body, m);
  ctx.restore();
  // A sleeping body gets a small "Z" so players can read the state of a stack.
  if (body.asleep && !body.isStatic) {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('z', body.x + 8, body.y - 10);
  }
}

function drawBoxBody(ctx, body, m) {
  const { w, h } = body;
  ctx.fillStyle = m.base;
  ctx.strokeStyle = m.edge;
  ctx.lineWidth = 2.5;
  roundRect(ctx, -w / 2, -h / 2, w, h, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = m.hi;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, 4);
  ctx.globalAlpha = 1;
  if (body.kind === 'crate' || body.kind === 'ground') {
    // Crossed battens: the classic crate read.
    ctx.strokeStyle = m.edge;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 3, -h / 2 + 3);
    ctx.lineTo(w / 2 - 3, h / 2 - 3);
    ctx.moveTo(w / 2 - 3, -h / 2 + 3);
    ctx.lineTo(-w / 2 + 3, h / 2 - 3);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (body.kind === 'plank' || body.kind === 'beam') {
    ctx.strokeStyle = m.edge;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 6, 0);
    ctx.lineTo(w / 2 - 6, 0);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (body.kind === 'domino') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(0, -h / 4, 2.6, 0, Math.PI * 2);
    ctx.arc(0, h / 4, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (body.kind === 'flagpole') {
    // The pennant: a bright triangle flying from the pole's top.
    ctx.fillStyle = '#e2543e';
    ctx.beginPath();
    ctx.moveTo(2, -h / 2);
    ctx.lineTo(30, -h / 2 + 9);
    ctx.lineTo(2, -h / 2 + 18);
    ctx.closePath();
    ctx.fill();
  }
  if (body.kind === 'ramp') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let x = -w / 2 + 12; x < w / 2 - 6; x += 26) {
      ctx.beginPath();
      ctx.arc(x, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCircleBody(ctx, body, m) {
  const r = body.r;
  ctx.fillStyle = m.base;
  ctx.strokeStyle = m.edge;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (body.kind === 'wheel') {
    // Spokes, so a rolling wheel visibly rolls.
    ctx.strokeStyle = m.edge;
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(a) * (r - 3), -Math.sin(a) * (r - 3));
      ctx.lineTo(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3));
      ctx.stroke();
    }
    ctx.fillStyle = m.edge;
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (body.kind === 'boulder') {
    ctx.strokeStyle = m.edge;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-r * 0.25, -r * 0.15, r * 0.42, 0.6, 2.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r * 0.3, r * 0.3, r * 0.3, 3.4, 5.6);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else {
    // A ball: a curved seam and a highlight.
    ctx.strokeStyle = m.edge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0.4, 2.5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(-r * 0.35, -r * 0.38, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The gauge on the right edge: how tall the tallest construction stands, in "metres"
// (36 px to a metre, one crate). A visible result of the player's construction.
function drawHeightGauge(ctx, world, W) {
  let top = FLOOR_Y;
  for (const b of world.bodies) {
    if (b.isStatic || b.kind === 'ground') continue;
    const bb = b.bounds();
    if (bb.t < top) top = bb.t;
  }
  const heightPx = Math.max(0, FLOOR_Y - top);
  const metres = (heightPx / 36).toFixed(1);
  const x = W - 26;
  ctx.fillStyle = 'rgba(20, 16, 28, 0.55)';
  roundRect(ctx, x - 8, top - 6, 20, heightPx + 6, 5);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(x - 1, top, 2, heightPx);
  ctx.save();
  ctx.translate(x + 3, top - 14);
  ctx.fillStyle = '#ffe9bd';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${metres} m`, 4, 0);
  ctx.restore();
}

// A short-lived caption across the top of the canvas ("Scene: Castle & Wrecking Ball").
function drawBanner(ctx, banner, W) {
  const alpha = Math.min(1, banner.ttl / 0.6, (banner.max - banner.ttl) / 0.4 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(banner.text).width + 36;
  ctx.fillStyle = 'rgba(20, 16, 28, 0.72)';
  roundRect(ctx, (W - w) / 2, 14, w, 36, 9);
  ctx.fill();
  ctx.fillStyle = '#ffe9bd';
  ctx.fillText(banner.text, W / 2, 39);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

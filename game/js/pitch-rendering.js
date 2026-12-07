// pitch-rendering.js — the turf, the markings, both goals with nets, and the
// players themselves: readable kits with numbers, running legs, long shadows
// from the lantern light, and a ball that stays readable at full pace.

import { PITCH, TEAMS, clamp } from "./match-state.js";
import { BALL_RADIUS } from "./ball-physics.js";

export function drawPitch(ctx, state) {
  // Mown stripes, alternating like somebody cared.
  const stripes = 12, stripeW = PITCH.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? "#1d7a4c" : "#227f51";
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.height);
  }
  // Lantern light pools on the grass.
  for (const lx of [300, 640, 980]) {
    const pool = ctx.createRadialGradient(lx, PITCH.centreY, 40, lx, PITCH.centreY, 360);
    pool.addColorStop(0, "rgba(255,214,140,0.14)"); pool.addColorStop(1, "rgba(255,214,140,0)");
    ctx.fillStyle = pool;
    ctx.fillRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  }
  ctx.strokeStyle = "rgba(255,255,255,0.92)";
  ctx.lineWidth = 3.5;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.centreX, PITCH.top); ctx.lineTo(PITCH.centreX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(PITCH.centreX, PITCH.centreY, 74, 0, 6.29); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(PITCH.centreX, PITCH.centreY, 5, 0, 6.29); ctx.fill();
  // Boxes at both ends, penalty spots, corner arcs.
  for (const side of [0, 1]) {
    const edgeX = side === 0 ? PITCH.left : PITCH.right;
    const inward = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(edgeX, edgeX + inward * 128), PITCH.centreY - 132, 128, 264);
    ctx.strokeRect(Math.min(edgeX, edgeX + inward * 52), PITCH.centreY - 66, 52, 132);
    ctx.beginPath(); ctx.arc(edgeX + inward * 92, PITCH.centreY, 4.5, 0, 6.29); ctx.fill();
    ctx.beginPath();
    ctx.arc(edgeX + inward * 128, PITCH.centreY, 46,
      side === 0 ? -0.95 : Math.PI - 0.95, side === 0 ? 0.95 : Math.PI + 0.95);
    ctx.stroke();
  }
  // Corner arcs, quarter circles opening into the pitch.
  const corners = [
    [PITCH.left, PITCH.top, 0], [PITCH.right, PITCH.top, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI], [PITCH.left, PITCH.bottom, Math.PI * 1.5],
  ];
  for (const [cx, cy, start] of corners) {
    ctx.beginPath(); ctx.arc(cx, cy, 15, start, start + Math.PI / 2); ctx.stroke();
  }
}

export function drawGoal(ctx, state, side) {
  // side 0 = left goal, 1 = right goal. Net first, frame on top.
  const edgeX = side === 0 ? PITCH.left : PITCH.right;
  const outward = side === 0 ? -1 : 1;
  const backX = edgeX + outward * PITCH.goalDepth;
  const top = PITCH.goalTop, bottom = PITCH.goalBottom;
  ctx.fillStyle = "rgba(230,242,255,0.20)";
  ctx.beginPath();
  ctx.moveTo(edgeX, top); ctx.lineTo(backX, top + 14);
  ctx.lineTo(backX, bottom - 14); ctx.lineTo(edgeX, bottom);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const t = i / 6, y = top + (bottom - top) * t;
    ctx.beginPath(); ctx.moveTo(edgeX, y);
    ctx.lineTo(backX, top + 14 + (bottom - top - 28) * t); ctx.stroke();
  }
  for (let i = 1; i < 4; i++) {
    const x = edgeX + outward * PITCH.goalDepth * (i / 4);
    ctx.beginPath(); ctx.moveTo(x, top + 14 * (i / 4)); ctx.lineTo(x, bottom - 14 * (i / 4)); ctx.stroke();
  }
  // Frame: two posts and the bar, bright enough to aim at.
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(edgeX, top); ctx.lineTo(backX, top + 14); ctx.lineTo(backX, bottom - 14); ctx.lineTo(edgeX, bottom);
  ctx.stroke();
  ctx.fillStyle = "#ffd166";
  for (const py of [top, bottom]) { ctx.beginPath(); ctx.arc(edgeX, py, 6, 0, 6.29); ctx.fill(); }
}

// One footballer, drawn upright: shadow, running legs, kit with his number,
// arms pumping, head up. Keepers wear lantern-yellow so they read instantly.
export function drawPlayer(ctx, state, player) {
  const team = TEAMS[player.team];
  const keeper = player.role === "goalkeeper";
  const kit = keeper ? "#ffd166" : team.kit;
  const kitDark = keeper ? "#d9a62e" : team.kitDark;
  const celebrating = player.celebrateTimer > 0;
  const bounce = celebrating ? Math.abs(Math.sin(state.time * 9 + player.slot)) * 12 : 0;
  const x = player.x, groundY = player.y + 16;
  const lean = clamp(player.vx * 0.02, -5, 5);
  const diving = keeper && player.diveTimer > 0;

  ctx.fillStyle = "rgba(6,20,14,0.38)";
  ctx.beginPath(); ctx.ellipse(x + 7, groundY + 4, 19, 6.5, 0, 0, 6.29); ctx.fill();

  ctx.save();
  ctx.translate(x, groundY - bounce);
  if (diving) ctx.rotate(player.diveDirY * 1.15);
  else ctx.rotate(lean * 0.012);

  const stride = Math.sin(player.runPhase) * clamp((player.speedNow || 0) / 26, 0, 11);
  // Legs and boots.
  ctx.strokeStyle = player.skin; ctx.lineWidth = 6.5; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-5, -16); ctx.lineTo(-5 + stride, -2);
  ctx.moveTo(5, -16); ctx.lineTo(5 - stride, -2);
  ctx.stroke();
  ctx.fillStyle = "#14181f";
  ctx.beginPath(); ctx.ellipse(-5 + stride + player.faceX * 3, -1, 6, 3.4, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(5 - stride + player.faceX * 3, -1, 6, 3.4, 0, 0, 6.29); ctx.fill();
  // Socks flash the team colour.
  ctx.strokeStyle = keeper ? "#7a5a12" : team.socks; ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(-5 + stride * 0.55, -9); ctx.lineTo(-5 + stride, -3);
  ctx.moveTo(5 - stride * 0.55, -9); ctx.lineTo(5 - stride, -3);
  ctx.stroke();
  // Shorts, then the shirt with its trim stripe and number.
  ctx.fillStyle = keeper ? "#2b2b33" : team.shorts;
  ctx.beginPath(); ctx.roundRect(-11, -26, 22, 13, 4); ctx.fill();
  const shirt = ctx.createLinearGradient(0, -52, 0, -24);
  shirt.addColorStop(0, kit); shirt.addColorStop(1, kitDark);
  ctx.fillStyle = shirt;
  ctx.beginPath(); ctx.roundRect(-13, -52, 26, 29, 8); ctx.fill();
  ctx.fillStyle = keeper ? "#2b2b33" : team.trim;
  ctx.fillRect(-13, -34, 26, 4.5);
  ctx.fillStyle = keeper ? "#2b2b33" : "#ffffff";
  ctx.font = "800 15px system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(String(player.number), 0, -43);
  // Arms: pumping when running, thrown wide in a dive or a celebration.
  ctx.strokeStyle = kitDark; ctx.lineWidth = 6;
  ctx.beginPath();
  if (celebrating || diving) {
    ctx.moveTo(-11, -47); ctx.lineTo(-24, -64);
    ctx.moveTo(11, -47); ctx.lineTo(24, -64);
  } else {
    ctx.moveTo(-11, -47); ctx.lineTo(-16 - stride * 0.5, -30);
    ctx.moveTo(11, -47); ctx.lineTo(16 + stride * 0.5, -30);
  }
  ctx.stroke();
  if (keeper) { // gloves
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(celebrating || diving ? -24 : -16 - stride * 0.5, celebrating || diving ? -64 : -30, 5, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(celebrating || diving ? 24 : 16 + stride * 0.5, celebrating || diving ? -64 : -30, 5, 0, 6.29); ctx.fill();
  }
  // Head and hair.
  ctx.fillStyle = player.skin;
  ctx.beginPath(); ctx.arc(0, -61, 9.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = ["#241a12", "#3d2817", "#101010", "#5a3d22", "#2e2e2e"][player.slot];
  ctx.beginPath(); ctx.arc(0, -64, 9.5, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.restore();
}

export function drawBall(ctx, state) {
  const ball = state.ball;
  // Trail first, so pace reads even in a still frame.
  ball.trail.forEach((point, i) => {
    const t = i / Math.max(1, ball.trail.length);
    ctx.fillStyle = "rgba(255,255,255," + (t * 0.20).toFixed(3) + ")";
    ctx.beginPath(); ctx.arc(point.x, point.y - point.z * 0.55, BALL_RADIUS * (0.4 + t * 0.55), 0, 6.29); ctx.fill();
  });
  // Shadow stays on the turf while the ball rises: height you can judge.
  ctx.fillStyle = "rgba(6,20,14,0.40)";
  ctx.beginPath();
  ctx.ellipse(ball.x + ball.z * 0.22, ball.y + 9, BALL_RADIUS * (1 - Math.min(0.45, ball.z / 260)), 4.5, 0, 0, 6.29);
  ctx.fill();
  const drawY = ball.y - ball.z * 0.55;
  const radius = BALL_RADIUS * (1 + ball.z / 300);
  const body = ctx.createRadialGradient(ball.x - 3, drawY - 4, 2, ball.x, drawY, radius + 2);
  body.addColorStop(0, "#ffffff"); body.addColorStop(1, "#c9d4e2");
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(ball.x, drawY, radius, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "rgba(20,28,44,0.55)"; ctx.lineWidth = 1.4; ctx.stroke();
  // Panels, turning with the spin.
  ctx.fillStyle = "#1c2a44";
  for (let i = 0; i < 5; i++) {
    const angle = ball.spin + i * 1.257;
    const px = ball.x + Math.cos(angle) * radius * 0.58;
    const py = drawY + Math.sin(angle) * radius * 0.58;
    ctx.beginPath(); ctx.arc(px, py, radius * 0.30, 0, 6.29); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(ball.x, drawY, radius * 0.34, 0, 6.29); ctx.fill();
}

// The man you steer wears a ring; his stamina rides under his boots.
export function drawControlledMarker(ctx, state, player) {
  const pulse = 1 + Math.sin(state.time * 5) * 0.07;
  ctx.strokeStyle = "#ffe9a8"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(player.x, player.y + 19, 24 * pulse, 8.5 * pulse, 0, 0, 6.29); ctx.stroke();
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath();
  ctx.moveTo(player.x - 7, player.y - 86); ctx.lineTo(player.x + 7, player.y - 86);
  ctx.lineTo(player.x, player.y - 74); ctx.closePath(); ctx.fill();
  // Stamina bar.
  const w = 46, frac = clamp(player.stamina, 0, 1);
  ctx.fillStyle = "rgba(8,14,28,0.72)";
  ctx.beginPath(); ctx.roundRect(player.x - w / 2, player.y + 27, w, 7, 3.5); ctx.fill();
  ctx.fillStyle = frac > 0.35 ? "#3ddc97" : "#ffb347";
  ctx.beginPath(); ctx.roundRect(player.x - w / 2 + 1, player.y + 28, (w - 2) * frac, 5, 2.5); ctx.fill();
  if (state.charging) { // shot charge, filling toward the lanterns
    ctx.fillStyle = "rgba(8,14,28,0.72)";
    ctx.beginPath(); ctx.roundRect(player.x - w / 2, player.y + 37, w, 7, 3.5); ctx.fill();
    ctx.fillStyle = state.charge > 0.85 ? "#ff6b4a" : "#ffd166";
    ctx.beginPath(); ctx.roundRect(player.x - w / 2 + 1, player.y + 38, (w - 2) * state.charge, 5, 2.5); ctx.fill();
  }
}

// A fading dashed lane shows where the last pass was aimed.
export function drawPassLaneHint(ctx, state) {
  const hint = state.passLaneHint;
  if (!hint) return;
  ctx.save();
  ctx.globalAlpha = Math.min(0.85, hint.timer);
  ctx.strokeStyle = "#ffe9a8"; ctx.lineWidth = 3; ctx.setLineDash([9, 8]);
  ctx.beginPath(); ctx.moveTo(hint.fromX, hint.fromY); ctx.lineTo(hint.toX, hint.toY); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(hint.toX, hint.toY, 12, 0, 6.29); ctx.stroke();
  ctx.restore();
}

export function drawPlayersAndBall(ctx, state) {
  drawPassLaneHint(ctx, state);
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  let ballDrawn = false;
  for (const player of sorted) {
    if (!ballDrawn && state.ball.y < player.y) { drawBall(ctx, state); ballDrawn = true; }
    drawPlayer(ctx, state, player);
  }
  if (!ballDrawn) drawBall(ctx, state);
  const human = state.players[state.controlled];
  if (human && state.phase !== "title" && state.phase !== "fulltime") drawControlledMarker(ctx, state, human);
}

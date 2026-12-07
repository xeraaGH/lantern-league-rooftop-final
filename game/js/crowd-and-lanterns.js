// crowd-and-lanterns.js — the rooftop at night: a lit skyline behind the far
// touchline, paper lanterns strung overhead, and neighbours perched on the
// roof edge who bounce when something happens.

import { VIEW, PITCH } from "./match-state.js";

// Deterministic hash so the skyline is the same city every frame.
function hash(n) { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }

export function drawNightSkyline(ctx, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, 190);
  sky.addColorStop(0, "#0d1734"); sky.addColorStop(0.7, "#1b2a52"); sky.addColorStop(1, "#2a3a68");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Stars, faint above the city glow.
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  for (let i = 0; i < 70; i++) {
    const x = hash(i) * VIEW.width, y = hash(i + 90) * 110;
    ctx.globalAlpha = 0.25 + hash(i + 7) * 0.6;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Moon, top right, minding its own business.
  ctx.fillStyle = "#f6ead2";
  ctx.beginPath(); ctx.arc(1046, 46, 22, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#16234a";
  ctx.beginPath(); ctx.arc(1057, 38, 19, 0, 6.29); ctx.fill();
  // Towers with lit windows.
  for (let i = 0; i < 26; i++) {
    const w = 38 + hash(i + 3) * 46;
    const x = i * 52 - 12 + hash(i) * 10;
    const h = 62 + hash(i + 21) * 96;
    ctx.fillStyle = i % 3 ? "#131f42" : "#18264e";
    ctx.fillRect(x, 168 - h, w, h);
    for (let wy = 0; wy < h - 14; wy += 13) {
      for (let wx = 6; wx < w - 8; wx += 12) {
        if (hash(i * 31 + wy + wx) > 0.45) {
          ctx.fillStyle = hash(wx + wy + i) > 0.25 ? "rgba(255,209,120,0.9)" : "rgba(170,220,255,0.85)";
          ctx.fillRect(x + wx, 168 - h + 8 + wy, 5, 7);
        }
      }
    }
  }
}

const LANTERN_COLOURS = ["#ffb347", "#ff7a59", "#ffd166", "#7dd3fc", "#f9a8d4", "#a7f3d0"];

// Three sagging strings of lanterns over the pitch, swaying a touch.
export function drawLanternStrings(ctx, state) {
  const strings = [
    { y: 92, sag: 34, count: 13, phase: 0 },
    { y: 118, sag: 26, count: 15, phase: 2.1 },
  ];
  for (const s of strings) {
    ctx.strokeStyle = "rgba(10,14,30,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 30; x <= VIEW.width - 30; x += 24) {
      const t = (x - 30) / (VIEW.width - 60);
      const y = s.y + Math.sin(t * Math.PI) * s.sag;
      if (x === 30) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let i = 0; i < s.count; i++) {
      const t = (i + 0.5) / s.count;
      const x = 30 + t * (VIEW.width - 60);
      const sway = Math.sin(state.time * 1.3 + s.phase + i * 0.8) * 3;
      const y = s.y + Math.sin(t * Math.PI) * s.sag + 13;
      const colour = LANTERN_COLOURS[i % LANTERN_COLOURS.length];
      const glow = ctx.createRadialGradient(x + sway, y, 2, x + sway, y, 30);
      glow.addColorStop(0, colour + "cc"); glow.addColorStop(1, colour + "00");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x + sway, y, 30, 0, 6.29); ctx.fill();
      ctx.fillStyle = colour;
      ctx.beginPath(); ctx.ellipse(x + sway, y, 10, 13, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "rgba(120,50,20,0.55)"; ctx.lineWidth = 1;
      for (const rib of [-6, 0, 6]) {
        ctx.beginPath(); ctx.ellipse(x + sway, y, Math.max(2, 10 - Math.abs(rib)), 13, 0, 0, 6.29); ctx.stroke();
      }
      ctx.fillStyle = "#7a3b16";
      ctx.fillRect(x + sway - 4, y - 16, 8, 4);
      ctx.fillRect(x + sway - 1, y + 13, 2, 7);
    }
  }
}

// Silhouetted neighbours along both roof edges. Excitement makes them jump.
export function drawCrowdEdge(ctx, state, edgeY, flip) {
  const bounce = state.crowdExcitement;
  for (let i = 0; i < 64; i++) {
    const x = 26 + i * 19.6 + hash(i + (flip ? 500 : 0)) * 6;
    const jump = Math.max(0, Math.sin(state.time * (3 + bounce * 7) + i * 1.37)) * bounce * 9;
    const y = edgeY - jump * (flip ? -1 : 1);
    const tone = ["#0b1226", "#101a36", "#0e1730"][i % 3];
    ctx.fillStyle = tone;
    ctx.beginPath(); ctx.arc(x, y, 7.5, 0, 6.29); ctx.fill(); // head
    ctx.beginPath(); // shoulders
    ctx.ellipse(x, y + (flip ? -11 : 11), 10.5, 8, 0, 0, 6.29); ctx.fill();
    if (bounce > 0.55 && i % 3 === 0) { // arms up when it matters
      ctx.strokeStyle = tone; ctx.lineWidth = 4; ctx.lineCap = "round";
      const dirY = flip ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(x - 7, y + dirY * -6); ctx.lineTo(x - 14, y + dirY * 12);
      ctx.moveTo(x + 7, y + dirY * -6); ctx.lineTo(x + 14, y + dirY * 12);
      ctx.stroke();
    }
    // A few hold tiny lanterns of their own.
    if (i % 9 === 4) {
      ctx.fillStyle = LANTERN_COLOURS[i % LANTERN_COLOURS.length];
      ctx.beginPath(); ctx.ellipse(x + 13, y - 4, 4.5, 6, 0, 0, 6.29); ctx.fill();
    }
  }
}

export function drawConfetti(ctx, state) {
  for (const c of state.confetti || []) {
    ctx.save();
    ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.globalAlpha = Math.min(1, c.life);
    ctx.fillStyle = c.colour;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawRooftopSurround(ctx, state) {
  // Concrete apron around the turf, with a painted safety line at the edge.
  ctx.fillStyle = "#232c47";
  ctx.fillRect(0, 150, VIEW.width, VIEW.height - 150);
  ctx.fillStyle = "#2b3657";
  ctx.fillRect(0, 150, VIEW.width, 8);
  ctx.strokeStyle = "rgba(255,209,102,0.5)";
  ctx.lineWidth = 3; ctx.setLineDash([16, 12]);
  ctx.strokeRect(PITCH.left - 52, PITCH.top - 8, PITCH.width + 104, PITCH.height + 34);
  ctx.setLineDash([]);
}

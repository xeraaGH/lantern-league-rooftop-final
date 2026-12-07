// hud-scoreboard.js — everything written over the match: a scoreboard big
// enough to read at a glance, banners for goals and restarts, the title
// screen with difficulty, and the full-time card with the match stats.

import { VIEW, TEAMS, clockLabel, halfLabel, clamp } from "./match-state.js";
import { resultHeadline } from "./match-flow.js";
import { DIFFICULTY } from "./team-ai.js";

function pill(ctx, x, y, w, h, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}

// COMETS 2 – 1 FOXES, the clock, and which half — one glance, no squinting.
export function drawScoreboard(ctx, state) {
  const w = 560, x = (VIEW.width - w) / 2, y = 14, h = 58;
  pill(ctx, x, y, w, h, 14, "rgba(8,14,32,0.88)");
  ctx.strokeStyle = "rgba(255,209,102,0.65)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.stroke();
  // Kit chips either side of the names.
  ctx.fillStyle = TEAMS[0].kit;
  ctx.beginPath(); ctx.roundRect(x + 18, y + 16, 26, 26, 6); ctx.fill();
  ctx.fillStyle = TEAMS[1].kit;
  ctx.beginPath(); ctx.roundRect(x + w - 44, y + 16, 26, 26, 6); ctx.fill();
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#eafffb"; ctx.font = "800 27px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillText("COMETS", x + 54, y + h / 2 + 1);
  ctx.fillStyle = "#fff3ec"; ctx.textAlign = "right";
  ctx.fillText("FOXES", x + w - 54, y + h / 2 + 1);
  ctx.fillStyle = "#ffffff"; ctx.font = "900 40px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText(state.score[0] + " – " + state.score[1], VIEW.width / 2 - 52, y + h / 2 + 2);
  ctx.fillStyle = "#ffd166"; ctx.font = "900 30px system-ui, sans-serif";
  ctx.fillText(clockLabel(state), VIEW.width / 2 + 52, y + h / 2 - 8);
  ctx.fillStyle = "#9db4dd"; ctx.font = "700 13px system-ui, sans-serif";
  ctx.fillText(halfLabel(state), VIEW.width / 2 + 52, y + h / 2 + 17);
  // Attacking arrows tucked under each name, inside the pill.
  ctx.fillStyle = "rgba(255,233,168,0.85)"; ctx.font = "800 13px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(state.attackDir[0] === 1 ? "attacking →" : "← attacking", x + 56, y + h - 9);
  ctx.textAlign = "right";
  ctx.fillText(state.attackDir[1] === 1 ? "attacking →" : "← attacking", x + w - 56, y + h - 9);
}

export function drawControlsFooter(ctx, state) {
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(8,14,32,0.78)";
  ctx.beginPath(); ctx.roundRect(190, VIEW.height - 34, 900, 26, 13); ctx.fill();
  ctx.fillStyle = "#cfe0ff"; ctx.font = "600 15.5px system-ui, sans-serif";
  ctx.fillText("WASD move · J pass · K through-ball · hold L shoot · Shift sprint · Space switch / tackle · P pause · M mute",
    VIEW.width / 2, VIEW.height - 20);
  // Difficulty + mute state, top corners.
  ctx.textAlign = "left"; ctx.fillStyle = "#9db4dd"; ctx.font = "700 14px system-ui, sans-serif";
  ctx.fillText("LANTERN LEAGUE", 22, 30);
  ctx.fillStyle = "#ffd166";
  ctx.fillText(DIFFICULTY[state.difficulty].label + " · 5v5 ROOFTOP", 22, 52);
  ctx.textAlign = "right"; ctx.fillStyle = "#9db4dd";
  ctx.fillText(state.muted ? "SOUND OFF (M)" : "SOUND ON (M)", VIEW.width - 22, 30);
}

// Big centre banner for goals, restarts and the half-time whistle.
export function drawBanner(ctx, state) {
  if (state.bannerTimer <= 0 || state.phase === "fulltime" || state.phase === "title") return;
  const pop = 1 + Math.max(0, state.bannerTimer - 2.6) * 0.35;
  ctx.save();
  ctx.translate(VIEW.width / 2, 252);
  ctx.scale(pop, pop);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const isGoal = state.banner === "GOAL!";
  ctx.font = "900 " + (isGoal ? 92 : 58) + "px system-ui, sans-serif";
  ctx.lineWidth = 10; ctx.strokeStyle = "rgba(8,14,32,0.85)";
  ctx.strokeText(state.banner, 0, 0);
  ctx.fillStyle = isGoal ? "#ffd166" : "#ffffff";
  ctx.fillText(state.banner, 0, 0);
  if (state.bannerSub) {
    ctx.font = "700 23px system-ui, sans-serif";
    ctx.lineWidth = 6; ctx.strokeText(state.bannerSub, 0, isGoal ? 66 : 50);
    ctx.fillStyle = "#e8f1ff";
    ctx.fillText(state.bannerSub, 0, isGoal ? 66 : 50);
  }
  ctx.restore();
}

export function drawTitleScreen(ctx, state) {
  ctx.fillStyle = "rgba(6,10,26,0.55)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 760, x = (VIEW.width - w) / 2, y = 118, h = 452;
  pill(ctx, x, y, w, h, 22, "rgba(10,18,42,0.94)");
  ctx.strokeStyle = "rgba(255,209,102,0.8)"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 22); ctx.stroke();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffd166"; ctx.font = "800 21px system-ui, sans-serif";
  ctx.fillText("F I V E - A - S I D E   U N D E R   T H E   L A N T E R N S", VIEW.width / 2, y + 44);
  ctx.fillStyle = "#ffffff"; ctx.font = "900 74px system-ui, sans-serif";
  ctx.fillText("LANTERN LEAGUE", VIEW.width / 2, y + 104);
  ctx.fillStyle = "#7dd3fc"; ctx.font = "800 30px system-ui, sans-serif";
  ctx.fillText("— Rooftop Final —", VIEW.width / 2, y + 152);
  ctx.fillStyle = "#cfe0ff"; ctx.font = "500 20px system-ui, sans-serif";
  ctx.fillText("Comets in teal, Foxes in coral. Two short halves, golden goal if it is level.", VIEW.width / 2, y + 196);
  ctx.fillText("Shape the move: pass, sprint only when it pays, and mind your stamina.", VIEW.width / 2, y + 224);
  // Difficulty choices.
  const levels = ["street", "pro", "legend"];
  levels.forEach((level, i) => {
    const bx = VIEW.width / 2 - 252 + i * 176, by = y + 258;
    const chosen = state.difficulty === level;
    pill(ctx, bx, by, 160, 52, 12, chosen ? "#ffd166" : "rgba(255,255,255,0.10)");
    ctx.fillStyle = chosen ? "#231603" : "#cfe0ff";
    ctx.font = "900 22px system-ui, sans-serif";
    ctx.fillText(DIFFICULTY[level].label, bx + 80, by + 27);
    ctx.fillStyle = chosen ? "#6b4e0e" : "#7e93bd"; ctx.font = "700 13px system-ui, sans-serif";
    ctx.fillText("press " + (i + 1), bx + 80, by + 68);
  });
  ctx.fillStyle = "#ffffff"; ctx.font = "800 25px system-ui, sans-serif";
  const blink = Math.sin(state.time * 3.2) > -0.35;
  if (blink) ctx.fillText("Press ENTER to kick off", VIEW.width / 2, y + 372);
  ctx.fillStyle = "#9db4dd"; ctx.font = "600 16.5px system-ui, sans-serif";
  ctx.fillText("WASD move · J pass · K through-ball · hold L shoot · Shift sprint · Space switch / tackle", VIEW.width / 2, y + 414);
}

function statRow(ctx, label, left, right, y) {
  ctx.fillStyle = "#9db4dd"; ctx.font = "700 17px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText(label, VIEW.width / 2, y);
  ctx.fillStyle = "#eafffb"; ctx.font = "900 24px system-ui, sans-serif"; ctx.textAlign = "right";
  ctx.fillText(String(left), VIEW.width / 2 - 150, y);
  ctx.fillStyle = "#fff3ec"; ctx.textAlign = "left";
  ctx.fillText(String(right), VIEW.width / 2 + 150, y);
}

export function drawResultCard(ctx, state) {
  ctx.fillStyle = "rgba(6,10,26,0.48)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 700, x = (VIEW.width - w) / 2, y = 128, h = 440;
  pill(ctx, x, y, w, h, 22, "rgba(10,18,42,0.95)");
  ctx.strokeStyle = "rgba(255,209,102,0.85)"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 22); ctx.stroke();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffd166"; ctx.font = "800 20px system-ui, sans-serif";
  ctx.fillText("F U L L - T I M E   O N   T H E   R O O F", VIEW.width / 2, y + 42);
  ctx.fillStyle = "#ffffff"; ctx.font = "900 44px system-ui, sans-serif";
  ctx.fillText(resultHeadline(state), VIEW.width / 2, y + 88);
  ctx.font = "900 56px system-ui, sans-serif";
  ctx.fillStyle = TEAMS[0].kit; ctx.textAlign = "right";
  ctx.fillText("COMETS " + state.score[0], VIEW.width / 2 - 24, y + 158);
  ctx.fillStyle = "#9db4dd"; ctx.textAlign = "center"; ctx.font = "900 40px system-ui, sans-serif";
  ctx.fillText("–", VIEW.width / 2, y + 158);
  ctx.fillStyle = TEAMS[1].kit; ctx.textAlign = "left"; ctx.font = "900 56px system-ui, sans-serif";
  ctx.fillText(state.score[1] + " FOXES", VIEW.width / 2 + 24, y + 158);
  const poss = state.stats.possessionTicks;
  const possPct = poss[0] + poss[1] ? Math.round(100 * poss[0] / (poss[0] + poss[1])) : 50;
  statRow(ctx, "SHOTS", state.stats.shots[0], state.stats.shots[1], y + 222);
  statRow(ctx, "PASSES", state.stats.passes[0], state.stats.passes[1], y + 262);
  statRow(ctx, "POSSESSION", possPct + "%", (100 - possPct) + "%", y + 302);
  statRow(ctx, "TACKLES WON", state.stats.tackles[0], state.stats.tackles[1], y + 342);
  ctx.textAlign = "center"; ctx.fillStyle = "#ffffff"; ctx.font = "800 23px system-ui, sans-serif";
  ctx.fillText("Press ENTER for a rematch · 1/2/3 changes difficulty", VIEW.width / 2, y + 398);
}

export function drawPauseCard(ctx, state) {
  ctx.fillStyle = "rgba(6,10,26,0.55)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff"; ctx.font = "900 64px system-ui, sans-serif";
  ctx.fillText("PAUSED", VIEW.width / 2, 320);
  ctx.fillStyle = "#cfe0ff"; ctx.font = "600 21px system-ui, sans-serif";
  ctx.fillText("P to play on · R to restart the match · M for sound", VIEW.width / 2, 376);
}

export function drawStaminaHud(ctx, state) {
  const player = state.players[state.controlled];
  if (!player || state.phase === "title" || state.phase === "fulltime") return;
  const x = 22, y = VIEW.height - 66;
  ctx.fillStyle = "rgba(8,14,32,0.78)";
  ctx.beginPath(); ctx.roundRect(x, y, 212, 26, 13); ctx.fill();
  ctx.fillStyle = "#9db4dd"; ctx.font = "800 13px system-ui, sans-serif";
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText("No." + player.number + " STAMINA", x + 12, y + 14);
  const frac = clamp(player.stamina, 0, 1);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.roundRect(x + 108, y + 8, 92, 10, 5); ctx.fill();
  ctx.fillStyle = frac > 0.35 ? "#3ddc97" : "#ffb347";
  ctx.beginPath(); ctx.roundRect(x + 108, y + 8, 92 * frac, 10, 5); ctx.fill();
}

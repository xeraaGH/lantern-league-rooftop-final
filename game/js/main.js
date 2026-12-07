// main.js — boots Lantern League: wires input, audio and the frame loop,
// drains match events into sound, and stages deterministic ?shot= scenes so
// screenshots are real renders of this exact code.

import { createMatchState, PITCH } from "./match-state.js";
import { updateMatch, startMatch, startKickoff, ensureEventQueue, spawnConfetti } from "./match-flow.js";
import { drawNightSkyline, drawLanternStrings, drawCrowdEdge, drawConfetti, drawRooftopSurround } from "./crowd-and-lanterns.js";
import { drawPitch, drawGoal, drawPlayersAndBall } from "./pitch-rendering.js";
import { drawScoreboard, drawControlsFooter, drawBanner, drawTitleScreen, drawResultCard, drawPauseCard, drawStaminaHud } from "./hud-scoreboard.js";
import * as input from "./input.js";
import * as audio from "./synth-audio.js";

const canvas = document.getElementById("match-canvas");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const state = ensureEventQueue(createMatchState(params.get("difficulty") || "pro"));
state.seed = Number(params.get("seed") || 7);
state.muted = false;

function playerAt(team, slot, x, y, faceX = 1, faceY = 0) {
  const p = state.players[team * 5 + slot];
  p.x = x; p.y = y; p.intentX = x; p.intentY = y;
  p.faceX = faceX; p.faceY = faceY; p.speedNow = 150;
  return p;
}

// Deterministic scenes for screenshots: same code, frozen at a good moment.
function stageShotScene(name) {
  state.phase = "play"; state.time = 2.4; state.bannerTimer = 0;
  if (name === "cover") {
    state.score = [1, 1]; state.half = 1; state.clockSeconds = 57; // 34'
    playerAt(0, 0, 168, 397, 1); playerAt(0, 1, 420, 252, 1, 0.3);
    playerAt(0, 2, 452, 560, 1, -0.3); playerAt(0, 3, 688, 512, 1, -0.4);
    const striker = playerAt(0, 4, 842, 428, 1, -0.15);
    playerAt(1, 0, 1108, 392, -1); playerAt(1, 1, 918, 300, -1, 0.4);
    playerAt(1, 2, 948, 548, -1, -0.4); playerAt(1, 3, 756, 330, -1, 0.5);
    playerAt(1, 4, 586, 238, -1, 0.3);
    state.ball.owner = striker; state.ball.x = 864; state.ball.y = 434;
    state.ball.trail = [{ x: 806, y: 440, z: 0 }, { x: 828, y: 437, z: 0 }, { x: 848, y: 435, z: 0 }];
    state.controlled = 4; striker.stamina = 0.74;
    state.passLaneHint = { fromX: 688, fromY: 512, toX: 842, toY: 428, timer: 0.9 };
    state.crowdExcitement = 0.62;
  } else if (name === "pressing") {
    state.score = [1, 1]; state.half = 1; state.clockSeconds = 68; // 40'
    playerAt(0, 0, 168, 397, 1); playerAt(0, 1, 386, 238, 1, 0.3);
    playerAt(0, 2, 402, 572, 1, -0.3);
    const maker = playerAt(0, 3, 612, 408, 1, -0.2);
    playerAt(0, 4, 884, 300, 1, 0.2);
    playerAt(1, 0, 1110, 400, -1); playerAt(1, 1, 676, 352, -1, 0.5);
    playerAt(1, 2, 700, 486, -1, -0.5); playerAt(1, 3, 792, 408, -1, 0);
    playerAt(1, 4, 520, 226, -1, 0.4);
    state.ball.owner = maker; state.ball.x = 634; state.ball.y = 414;
    state.controlled = 3; maker.stamina = 0.27;
    state.passLaneHint = { fromX: 612, fromY: 408, toX: 884, toY: 300, timer: 0.9 };
    state.banner = "THE PRESS IS ON"; state.bannerSub = "Two Foxes close in — the lane to No.9 is open";
    state.bannerTimer = 1.4; state.crowdExcitement = 0.78;
  } else if (name === "goal") {
    state.score = [2, 1]; state.half = 1; state.clockSeconds = 63; // 37'
    state.phase = "goal"; state.phaseTimer = 2.2;
    playerAt(0, 0, 210, 397, 1); playerAt(0, 1, 428, 306, 1, 0.3);
    playerAt(0, 2, 556, 548, 1, -0.3); playerAt(0, 3, 812, 512, 1, -0.4);
    const scorer = playerAt(0, 4, 1036, 512, 0.4, 0.9);
    scorer.celebrateTimer = 2.4; state.lastScorer = scorer;
    playerAt(1, 0, 1096, 468, -1, -0.4); state.players[5].diveTimer = 0.5; state.players[5].diveDirY = 1;
    playerAt(1, 1, 936, 316, -1, 0.3); playerAt(1, 2, 962, 560, -1, -0.3);
    playerAt(1, 3, 760, 344, -1, 0.4); playerAt(1, 4, 512, 486, -1, 0.3);
    state.ball.owner = null; state.ball.x = 1196; state.ball.y = 408; state.ball.z = 16;
    state.ball.trail = [{ x: 1088, y: 446, z: 30 }, { x: 1136, y: 428, z: 24 }, { x: 1172, y: 416, z: 19 }];
    state.banner = "GOAL!";
    state.bannerSub = "Comets 2 – 1 Foxes · the lanterns are shaking";
    state.bannerTimer = 2.8; state.crowdExcitement = 1;
    state.controlled = 4;
    spawnConfetti(state, 1140, 400);
    for (const c of state.confetti) { c.x += (Math.sin(c.rot * 7) * 130); c.y -= Math.abs(Math.cos(c.rot * 5)) * 120; }
  } else if (name === "fulltime") {
    state.score = [3, 2]; state.half = 2; state.clockSeconds = 75;
    state.phase = "fulltime"; state.bannerTimer = 0; state.crowdExcitement = 0.95;
    state.stats = { shots: [9, 7], passes: [64, 51], possessionTicks: [560, 440], tackles: [8, 6] };
    playerAt(0, 0, 240, 397, 1); playerAt(0, 1, 470, 270, 1); playerAt(0, 2, 500, 540, 1);
    playerAt(0, 3, 650, 470, 1); const hero = playerAt(0, 4, 820, 420, 1);
    hero.celebrateTimer = 2;
    playerAt(1, 0, 1040, 397, -1); playerAt(1, 1, 880, 280, -1); playerAt(1, 2, 900, 530, -1);
    playerAt(1, 3, 730, 330, -1); playerAt(1, 4, 580, 250, -1);
    state.ball.owner = null; state.ball.x = PITCH.centreX; state.ball.y = PITCH.centreY;
    spawnConfetti(state, 640, 300);
    for (const c of state.confetti) { c.x += Math.sin(c.rot * 9) * 260; c.y -= Math.abs(Math.sin(c.rot * 4)) * 90; }
  } else if (name === "title") {
    state.phase = "title";
    startKickoff(state, 0); state.phase = "title"; state.bannerTimer = 0;
  }
}

function drainEventsIntoSound() {
  for (const event of state.events.splice(0)) {
    if (event === "whistle") audio.whistle(1);
    else if (event === "whistle3") audio.whistle(3);
    else if (event === "pass") audio.kickThump(0.35);
    else if (event === "shot") audio.kickThump(0.95);
    else if (event === "post") audio.postPing();
    else if (event === "tackle") audio.tackleThud();
    else if (event === "goal") { audio.goalRoar(); state.shake = 0.7; }
  }
  audio.setCrowdLevel(state.phase === "title" ? 0.18 : state.crowdExcitement);
}

function handleMenuKeys() {
  const levels = ["street", "pro", "legend"];
  levels.forEach((level, i) => {
    if (input.wasPressed(String(i + 1)) && (state.phase === "title" || state.phase === "fulltime")) {
      state.difficulty = level; audio.uiClick();
    }
  });
  if (input.wasPressed("m")) { state.muted = audio.toggleMute(); }
  if (input.wasPressed("p") && state.phase !== "title" && state.phase !== "fulltime") {
    state.paused = !state.paused; audio.uiClick();
  }
  if (input.wasPressed("r") && state.phase !== "title") { state.paused = false; startMatch(state); }
  if (input.wasPressed("enter") && (state.phase === "title" || state.phase === "fulltime")) {
    audio.wakeAudio(); startMatch(state);
  }
}

function render() {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 9, (Math.random() - 0.5) * state.shake * 7);
  }
  drawNightSkyline(ctx, state);
  drawRooftopSurround(ctx, state);
  drawCrowdEdge(ctx, state, 146, false);
  drawPitch(ctx, state);
  drawGoal(ctx, state, 0);
  drawGoal(ctx, state, 1);
  drawPlayersAndBall(ctx, state);
  drawCrowdEdge(ctx, state, 668, true);
  drawLanternStrings(ctx, state);
  drawConfetti(ctx, state);
  ctx.restore();
  drawScoreboard(ctx, state);
  drawBanner(ctx, state);
  drawStaminaHud(ctx, state);
  drawControlsFooter(ctx, state);
  if (state.phase === "title") drawTitleScreen(ctx, state);
  if (state.phase === "fulltime") drawResultCard(ctx, state);
  if (state.paused) drawPauseCard(ctx, state);
}

const shotName = params.get("shot");
if (shotName) stageShotScene(shotName);
else { startKickoff(state, 0); state.phase = "title"; state.bannerTimer = 0; }

input.listenForInput(canvas, () => audio.wakeAudio());

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;
  if (!shotName) {
    handleMenuKeys();
    if (!state.paused && state.phase !== "title") updateMatch(state, dt);
    else state.time += dt; // lanterns sway and the crowd breathes on menus
    drainEventsIntoSound();
  }
  render();
  input.clearPresses();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// match-flow.js — the shape of a match: kickoff, goals and celebrations,
// throw-ins, corners and goal kicks, half-time, golden goal, full-time.
// It also runs each frame of play: intentions first, legs second, ball last.

import { PITCH, HALF_SECONDS, homeSpot, clamp, distance } from "./match-state.js";
import { stepBall, tryGatherBall, keepPlayerOnRoof } from "./ball-physics.js";
import { DIFFICULTY, shapePassingLane, pressBallCarrier, decideCarrier, chaseLooseBall, attemptTackle, nearestToBall } from "./team-ai.js";
import { updateGoalkeeper } from "./goalkeeper-ai.js";
import { updateHumanPlayer, movePlayerTowardIntent, controlledPlayer, switchControlledPlayer } from "./player-control.js";

export function ensureEventQueue(state) {
  if (!state.events) state.events = [];
  if (!state.confetti) state.confetti = [];
  return state;
}

function placeAtHomes(state) {
  for (const p of state.players) {
    const home = homeSpot(state, p);
    p.x = home.x; p.y = home.y; p.vx = 0; p.vy = 0;
    p.intentX = home.x; p.intentY = home.y;
    p.faceX = state.attackDir[p.team]; p.faceY = 0;
    p.stamina = Math.min(1, p.stamina + 0.35);
  }
}

export function startKickoff(state, teamWithBall, bannerText) {
  ensureEventQueue(state);
  placeAtHomes(state);
  const striker = state.players.find((p) => p.team === teamWithBall && p.role === "striker");
  const partner = state.players.find((p) => p.team === teamWithBall && p.role === "playmaker");
  striker.x = PITCH.centreX - state.attackDir[teamWithBall] * 14;
  striker.y = PITCH.centreY;
  partner.x = PITCH.centreX - state.attackDir[teamWithBall] * 86;
  partner.y = PITCH.centreY + 54;
  state.ball.x = PITCH.centreX; state.ball.y = PITCH.centreY + 6;
  state.ball.z = 0; state.ball.vx = 0; state.ball.vy = 0; state.ball.vz = 0;
  state.ball.owner = striker; state.ball.lastTouchTeam = teamWithBall;
  state.ball.trail = [];
  state.phase = "kickoff"; state.phaseTimer = 1.15;
  state.banner = bannerText || "KICK OFF";
  state.bannerSub = teamWithBall === 0 ? "Comets to get us going" : "Foxes to get us going";
  state.bannerTimer = 1.15;
  if (teamWithBall === 0) state.controlled = state.players.indexOf(striker);
  else switchControlledPlayer(state);
  state.events.push("whistle");
}

export function startMatch(state) {
  state.score = [0, 0]; state.half = 1; state.clockSeconds = 0;
  state.goldenGoal = false; state.attackDir = [1, -1];
  state.stats = { shots: [0, 0], passes: [0, 0], possessionTicks: [0, 0], tackles: [0, 0] };
  for (const p of state.players) p.stamina = 1;
  startKickoff(state, 0, "ROOFTOP FINAL");
}

function celebrateGoal(state, scoringTeam) {
  state.score[scoringTeam]++;
  state.phase = "goal"; state.phaseTimer = 3.0;
  state.crowdExcitement = 1;
  const scorer = state.ball.lastKicker && state.ball.lastKicker.team === scoringTeam
    ? state.ball.lastKicker
    : nearestToBall(state, scoringTeam);
  state.lastScorer = scorer;
  if (scorer) scorer.celebrateTimer = 3.0;
  state.banner = "GOAL!";
  state.bannerSub = scoringTeam === 0
    ? "Comets " + state.score[0] + " – " + state.score[1] + " Foxes · the lanterns are shaking"
    : "Foxes " + state.score[1] + " – " + state.score[0] + " Comets · silence on the roof";
  state.bannerTimer = 3.0;
  spawnConfetti(state, state.ball.x, state.ball.y);
  state.events.push("goal");
}

export function spawnConfetti(state, x, y) {
  ensureEventQueue(state);
  const colours = ["#ffd166", "#12b5a5", "#ff6b4a", "#fff3ec", "#7dd3fc"];
  for (let i = 0; i < 90; i++) {
    const angle = Math.random() * Math.PI * 2, speed = 60 + Math.random() * 300;
    state.confetti.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 190,
      size: 4 + Math.random() * 6, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12,
      colour: colours[i % colours.length], life: 2.4 + Math.random(),
    });
  }
}

function awardRestart(state, kind, team, x, y) {
  state.phase = "restart"; state.phaseTimer = 1.35;
  state.restartKind = kind; state.restartTeam = team;
  state.ball.x = clamp(x, PITCH.left + 8, PITCH.right - 8);
  state.ball.y = clamp(y, PITCH.top + 8, PITCH.bottom - 8);
  state.ball.z = 0; state.ball.vx = 0; state.ball.vy = 0; state.ball.vz = 0;
  let taker;
  if (kind === "GOAL KICK") taker = state.players.find((p) => p.team === team && p.role === "goalkeeper");
  else taker = nearestToBall(state, team);
  taker.x = state.ball.x - state.attackDir[team] * 16;
  taker.y = state.ball.y;
  taker.faceX = state.attackDir[team]; taker.faceY = 0;
  state.ball.owner = taker; state.ball.lastTouchTeam = team;
  state.banner = kind;
  state.bannerSub = (team === 0 ? "Comets" : "Foxes") + " ball";
  state.bannerTimer = 1.35;
  if (team === 0 && taker.role !== "goalkeeper") state.controlled = state.players.indexOf(taker);
  state.events.push("whistle");
}

// The ball crossed a line: work out whose ball it is and what it is called.
function handleBallOut(state, event) {
  const ball = state.ball;
  if (event === "goal-left" || event === "goal-right") {
    const scoringTeam = state.attackDir[0] === (event === "goal-right" ? 1 : -1) ? 0 : 1;
    celebrateGoal(state, scoringTeam);
    return;
  }
  if (event === "post") { state.events.push("post"); state.crowdExcitement = Math.min(1, state.crowdExcitement + 0.4); return; }
  const lastTouch = ball.lastTouchTeam;
  if (event === "out-top" || event === "out-bottom") {
    awardRestart(state, "THROW-IN", 1 - lastTouch, ball.x, event === "out-top" ? PITCH.top + 10 : PITCH.bottom - 10);
    return;
  }
  // Behind a goal: corner if the defending side touched it last, else goal kick.
  const atRight = event === "out-right";
  const attackingTeam = state.attackDir[0] === (atRight ? 1 : -1) ? 0 : 1;
  const defendingTeam = 1 - attackingTeam;
  if (lastTouch === defendingTeam) {
    awardRestart(state, "CORNER", attackingTeam,
      atRight ? PITCH.right - 14 : PITCH.left + 14,
      ball.y < PITCH.centreY ? PITCH.top + 14 : PITCH.bottom - 14);
  } else {
    awardRestart(state, "GOAL KICK", defendingTeam,
      atRight ? PITCH.right - 92 : PITCH.left + 92, PITCH.centreY);
  }
}

function endOfHalf(state) {
  if (state.half === 1) {
    state.phase = "halftime"; state.phaseTimer = 4.2;
    state.banner = "HALF-TIME";
    state.bannerSub = "Comets " + state.score[0] + " – " + state.score[1] + " Foxes · ends swap, legs get a breather";
    state.bannerTimer = 4.2;
    state.events.push("whistle3");
  } else if (state.score[0] === state.score[1] && !state.goldenGoal) {
    state.goldenGoal = true; state.clockSeconds = 0;
    state.banner = "GOLDEN GOAL";
    state.bannerSub = "Next goal takes the rooftop";
    state.bannerTimer = 2.6;
    state.events.push("whistle");
    startKickoff(state, 1, "GOLDEN GOAL");
  } else finishMatch(state);
}

export function finishMatch(state) {
  state.phase = "fulltime"; state.phaseTimer = 0;
  state.banner = "FULL-TIME";
  state.bannerTimer = 999;
  state.crowdExcitement = 0.9;
  state.events.push("whistle3");
}

export function resultHeadline(state) {
  if (state.score[0] > state.score[1]) return "COMETS TAKE THE ROOFTOP";
  if (state.score[1] > state.score[0]) return "FOXES STEAL THE NIGHT";
  return "HONOURS EVEN UNDER THE LANTERNS";
}

// One frame of open play: read the game, set intentions, move, gather.
function updateOpenPlay(state, dt) {
  const carrier = state.ball.owner;
  if (carrier) state.stats.possessionTicks[carrier.team]++;

  // Intentions for everyone the human is not steering.
  if (!carrier) chaseLooseBall(state);
  else {
    for (const p of state.players) {
      if (p.role === "goalkeeper" || p === carrier) continue;
      if (p.team === carrier.team) shapePassingLane(state, p);
    }
    pressBallCarrier(state, 1 - carrier.team);
  }
  for (const p of state.players) if (p.role === "goalkeeper") updateGoalkeeper(state, p, dt);

  // The carrier decides for himself unless the human has him.
  const human = controlledPlayer(state);
  if (carrier && carrier !== human && carrier.role !== "goalkeeper") decideCarrier(state, carrier, dt);

  updateHumanPlayer(state, dt);
  for (const p of state.players) {
    if (p === human) continue;
    const sprinting = (p.intentPace || 0) > 1.04;
    if (p.team === 1) p.intentPace = (p.intentPace || 0.9) * DIFFICULTY[state.difficulty].foxPace;
    movePlayerTowardIntent(state, p, dt, sprinting);
    keepPlayerOnRoof(p);
    if (p.wantsTackle && carrier && carrier.team !== p.team) {
      if (distance(p.x, p.y, carrier.x, carrier.y) < 33) attemptTackle(state, p);
    }
  }
  keepPlayerOnRoof(human);

  // Gather a loose ball; a Comet gathering becomes the man you steer.
  if (!state.ball.owner) {
    const order = [...state.players].sort((a, b) =>
      distance(a.x, a.y, state.ball.x, state.ball.y) - distance(b.x, b.y, state.ball.x, state.ball.y));
    for (const p of order) {
      if (tryGatherBall(state, p)) {
        if (p.team === 0 && p.role !== "goalkeeper") state.controlled = state.players.indexOf(p);
        break;
      }
    }
  }
  const event = stepBall(state, dt);
  if (event) handleBallOut(state, event);
}

export function updateMatch(state, dt) {
  ensureEventQueue(state);
  state.time += dt;
  state.bannerTimer = Math.max(0, state.bannerTimer - dt);
  state.crowdExcitement = Math.max(0.22, state.crowdExcitement - dt * 0.16);
  state.shake = Math.max(0, state.shake - dt * 2.4);
  state.callPressTimer = Math.max(0, (state.callPressTimer || 0) - dt);
  if (state.passLaneHint) {
    state.passLaneHint.timer -= dt;
    if (state.passLaneHint.timer <= 0) state.passLaneHint = null;
  }
  for (const c of state.confetti) {
    c.life -= dt; c.x += c.vx * dt; c.y += c.vy * dt;
    c.vy += 340 * dt; c.vx *= Math.pow(0.4, dt); c.rot += c.vr * dt;
  }
  state.confetti = state.confetti.filter((c) => c.life > 0);
  for (const p of state.players) p.celebrateTimer = Math.max(0, p.celebrateTimer - dt);

  if (state.phase === "play") {
    state.clockSeconds += dt;
    updateOpenPlay(state, dt);
    const limit = state.goldenGoal ? 45 : HALF_SECONDS;
    if (state.phase === "play" && state.clockSeconds >= limit) endOfHalf(state);
  } else if (state.phase === "kickoff" || state.phase === "restart") {
    state.phaseTimer -= dt;
    stepBall(state, dt);
    if (state.phaseTimer <= 0) { state.phase = "play"; state.events.push("whistle"); }
  } else if (state.phase === "goal") {
    state.phaseTimer -= dt;
    stepBall(state, dt);
    // The scorer wheels away toward the crowd; everyone else jogs back.
    for (const p of state.players) {
      if (p === state.lastScorer) {
        p.intentX = p.x + state.attackDir[p.team] * 60;
        p.intentY = PITCH.bottom - 40; p.intentPace = 1.05;
      } else { const h = homeSpot(state, p); p.intentX = h.x; p.intentY = h.y; p.intentPace = 0.7; }
      movePlayerTowardIntent(state, p, dt, false);
    }
    if (state.phaseTimer <= 0) {
      if (state.goldenGoal) finishMatch(state);
      else startKickoff(state, state.lastScorer ? 1 - state.lastScorer.team : 0);
    }
  } else if (state.phase === "halftime") {
    state.phaseTimer -= dt;
    for (const p of state.players) p.stamina = Math.min(1, p.stamina + dt * 0.2);
    if (state.phaseTimer <= 0) {
      state.half = 2; state.clockSeconds = 0;
      state.attackDir = [-1, 1];
      startKickoff(state, 1, "SECOND HALF");
    }
  }
}

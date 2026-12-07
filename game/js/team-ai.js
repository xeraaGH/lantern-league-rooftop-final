// team-ai.js — how ten rooftop footballers think. Teammates shape passing
// lanes instead of ball-chasing, the nearest defender presses while a second
// closes the lane, and the Foxes mark, counter and shoot when it is on.
// Each player gets an intent point; player-control.js turns intent into legs.

import { PITCH, homeSpot, goalMouthX, ownGoalX, clamp, distance } from "./match-state.js";
import { kickBall } from "./ball-physics.js";

export const DIFFICULTY = {
  street: { foxPace: 0.86, foxThink: 0.55, press: 0.7, shotError: 46, label: "STREET" },
  pro:    { foxPace: 0.92, foxThink: 0.44, press: 0.92, shotError: 40, label: "PRO" },
  legend: { foxPace: 1.07, foxThink: 0.2,  press: 1.25, shotError: 17, label: "LEGEND" },
};

export function teammatesOf(state, player) {
  return state.players.filter((p) => p.team === player.team && p !== player);
}
export function opponentsOf(state, player) {
  return state.players.filter((p) => p.team !== player.team);
}
export function nearestToBall(state, team, skipKeeper = true) {
  let best = null, bestDist = 1e9;
  for (const p of state.players) {
    if (p.team !== team || (skipKeeper && p.role === "goalkeeper")) continue;
    const d = distance(p.x, p.y, state.ball.x, state.ball.y);
    if (d < bestDist) { bestDist = d; best = p; }
  }
  return best;
}

// A support run: drift into a lane the carrier can actually see, wide of the
// nearest marker, ahead of the ball when the move is on.
export function shapePassingLane(state, player) {
  const home = homeSpot(state, player);
  const ball = state.ball;
  const dir = state.attackDir[player.team];
  const weHaveIt = ball.owner && ball.owner.team === player.team;
  const shiftX = (ball.x - PITCH.centreX) * (weHaveIt ? 0.34 : 0.22);
  let tx = home.x + shiftX;
  let ty = home.y + (ball.y - PITCH.centreY) * 0.16;
  if (weHaveIt && player.role !== "goalkeeper") {
    tx += dir * (player.role === "striker" ? 74 : 38);
    // Peel away from the closest marker so the lane stays open.
    let marker = null, md = 1e9;
    for (const o of opponentsOf(state, player)) {
      const d = distance(player.x, player.y, o.x, o.y);
      if (d < md) { md = d; marker = o; }
    }
    if (marker && md < 120) ty += (player.y < marker.y ? -1 : 1) * 52;
  }
  player.intentX = clamp(tx, PITCH.left + 26, PITCH.right - 26);
  player.intentY = clamp(ty, PITCH.top + 24, PITCH.bottom - 24);
  player.intentPace = weHaveIt ? 0.92 : 0.8;
}

// Pressing: the closest defender goes to the carrier, the second defender
// stands in the passing lane to the carrier's best outlet. Everyone else
// drops goal-side of their man.
export function pressBallCarrier(state, team) {
  const carrier = state.ball.owner;
  if (!carrier || carrier.team === team) return;
  const diff = DIFFICULTY[state.difficulty];
  const pressBoost = team === 1 ? diff.press : 1;
  const sorted = state.players
    .filter((p) => p.team === team && p.role !== "goalkeeper")
    .sort((a, b) => distance(a.x, a.y, carrier.x, carrier.y) - distance(b.x, b.y, carrier.x, carrier.y));
  sorted.forEach((p, rank) => {
    if (rank === 0) {
      // Arrive on the carrier's front foot, not through his back.
      p.intentX = carrier.x + carrier.faceX * 16;
      p.intentY = carrier.y + carrier.faceY * 16;
      p.intentPace = 1.12 * pressBoost;
      p.wantsTackle = true;
    } else if (rank === 1) {
      const outlet = bestOutlet(state, carrier);
      p.intentX = carrier.x + (outlet.x - carrier.x) * 0.42;
      p.intentY = carrier.y + (outlet.y - carrier.y) * 0.42;
      p.intentPace = 1.02 * pressBoost;
      p.wantsTackle = false;
    } else {
      const home = homeSpot(state, p);
      const goalX = ownGoalX(state, team);
      p.intentX = home.x + (goalX - home.x) * 0.18 + (state.ball.x - PITCH.centreX) * 0.2;
      p.intentY = home.y + (state.ball.y - PITCH.centreY) * 0.14;
      p.intentPace = 0.85;
      p.wantsTackle = false;
    }
  });
}

function bestOutlet(state, carrier) {
  let best = carrier, bestScore = -1e9;
  for (const mate of teammatesOf(state, carrier)) {
    if (mate.role === "goalkeeper") continue;
    const score = (mate.x - carrier.x) * state.attackDir[carrier.team] - distance(carrier.x, carrier.y, mate.x, mate.y) * 0.3;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

// A tackle is a poke, not a demolition: win it clean or the carrier skips past.
export function attemptTackle(state, tackler) {
  const carrier = state.ball.owner;
  if (!carrier || carrier.team === tackler.team || tackler.tackleCooldown > 0) return false;
  const d = distance(tackler.x, tackler.y, carrier.x, carrier.y);
  if (d > 34) return false;
  tackler.tackleCooldown = 0.9;
  const front = (tackler.x - carrier.x) * carrier.faceX + (tackler.y - carrier.y) * carrier.faceY;
  const winChance = front > 4 ? 0.58 : 0.32;
  state.events.push("tackle");
  if (Math.random() < winChance) {
    state.ball.owner = tackler;
    state.ball.lastTouchTeam = tackler.team;
    carrier.kickCooldown = 0.45;
    state.stats.tackles[tackler.team]++;
    return true;
  }
  tackler.stumbleTimer = 0.45; // beaten: half a second of regret
  return false;
}

// The Fox carrier (and a Comet the human is not steering) decides: drive at
// goal, lay it off under pressure, or shoot when the angle opens.
export function decideCarrier(state, carrier, dt) {
  carrier.thinkTimer = (carrier.thinkTimer || 0) - dt;
  const dir = state.attackDir[carrier.team];
  const goalX = goalMouthX(state, carrier.team);
  const distToGoal = Math.abs(goalX - carrier.x);
  const diff = DIFFICULTY[state.difficulty];
  const pressure = Math.min(...opponentsOf(state, carrier).map((o) => distance(o.x, o.y, carrier.x, carrier.y)));

  // Dribble: toward goal, veering away from the nearest boot.
  let tx = goalX, ty = PITCH.centreY + Math.sin(state.time * 0.9 + carrier.slot) * 70;
  const nearest = opponentsOf(state, carrier).sort((a, b) =>
    distance(a.x, a.y, carrier.x, carrier.y) - distance(b.x, b.y, carrier.x, carrier.y))[0];
  if (nearest && pressure < 95) ty += carrier.y < nearest.y ? -110 : 110;
  carrier.intentX = tx; carrier.intentY = clamp(ty, PITCH.top + 30, PITCH.bottom - 30);
  carrier.intentPace = pressure < 70 ? 1.02 : 0.9;

  if (carrier.thinkTimer > 0) return;
  carrier.thinkTimer = carrier.team === 1 ? diff.foxThink : 0.4;

  const shootingRange = carrier.team === 1 ? 272 : 298;
  if (distToGoal < shootingRange && Math.abs(carrier.y - PITCH.centreY) < 190) {
    const aimY = PITCH.centreY + (Math.random() < 0.5 ? -1 : 1) * (26 + Math.random() * 22)
      + (Math.random() * 2 - 1) * (carrier.team === 1 ? diff.shotError : 26);
    const power = 560 + Math.random() * 150;
    kickBall(state, carrier, goalX + dir * 24 - carrier.x, aimY - carrier.y, power,
      90 + Math.random() * 105, (Math.random() * 2 - 1) * 130);
    state.stats.shots[carrier.team]++;
    state.events.push("shot");
    return;
  }
  if (pressure < 112 || Math.random() < 0.55) {
    const outlet = pickPassTarget(state, carrier, dir);
    if (outlet) {
      const lead = 0.32;
      kickBall(state, carrier,
        outlet.x + outlet.vx * lead - carrier.x,
        outlet.y + outlet.vy * lead - carrier.y,
        clamp(distance(carrier.x, carrier.y, outlet.x, outlet.y) * 2.5, 300, 560));
      state.stats.passes[carrier.team]++;
      state.events.push("pass");
    }
  }
}

export function pickPassTarget(state, carrier, aimDirX) {
  let best = null, bestScore = -1e9;
  for (const mate of teammatesOf(state, carrier)) {
    if (mate.role === "goalkeeper") continue;
    const dx = mate.x - carrier.x, dy = mate.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 55) continue;
    const forward = dx * state.attackDir[carrier.team];
    const alignment = aimDirX ? (dx / dist) * aimDirX.x + (dy / dist) * aimDirX.y : 0;
    let openness = 200;
    for (const o of opponentsOf(state, carrier))
      openness = Math.min(openness, distance(mate.x, mate.y, o.x, o.y));
    const score = forward * 0.55 + alignment * 260 + openness * 0.8 - dist * 0.22;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

// Loose ball: one man from each side hunts it, the rest keep their shape so
// the second ball has somewhere to go.
export function chaseLooseBall(state) {
  for (let team = 0; team < 2; team++) {
    const hunter = nearestToBall(state, team);
    for (const p of state.players) {
      if (p.team !== team || p.role === "goalkeeper") continue;
      if (p === hunter) {
        p.intentX = state.ball.x + state.ball.vx * 0.18;
        p.intentY = state.ball.y + state.ball.vy * 0.18;
        p.intentPace = 1.1;
      } else shapePassingLane(state, p);
    }
  }
}

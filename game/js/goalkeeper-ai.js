// goalkeeper-ai.js — the two keepers. They shuffle along their line tracking
// the ball, step out to narrow the angle, dive full-stretch at shots, and
// roll or launch the ball back into play once they have it.

import { PITCH, ownGoalX, clamp, distance } from "./match-state.js";
import { kickBall, ballSpeed } from "./ball-physics.js";

export function updateGoalkeeper(state, keeper, dt) {
  const goalX = ownGoalX(state, keeper.team);
  const inward = goalX === PITCH.left ? 1 : -1;
  const ball = state.ball;
  keeper.diveTimer = Math.max(0, keeper.diveTimer - dt);

  if (ball.owner === keeper) {
    keeper.holdTimer = (keeper.holdTimer || 0) + dt;
    keeper.intentX = goalX + inward * 46;
    keeper.intentY = PITCH.centreY;
    keeper.intentPace = 0.6;
    if (keeper.holdTimer > 1.1) distributeBall(state, keeper, inward);
    return;
  }
  keeper.holdTimer = 0;

  // Stand on the line between ball and goal centre, further out the closer
  // the ball gets. A carrier bearing down gets met, not watched.
  const ballDist = Math.abs(ball.x - goalX);
  const stepOut = clamp(120 - ballDist * 0.14, 14, 86);
  const trackY = PITCH.centreY + (ball.y - PITCH.centreY) * clamp(1 - ballDist / 900, 0.25, 0.92);
  keeper.intentX = goalX + inward * stepOut;
  keeper.intentY = clamp(trackY, PITCH.goalTop - 26, PITCH.goalBottom + 26);
  keeper.intentPace = 1.05;

  // Dive: a fast ball heading for this goal, close enough to reach.
  const headingHere = (goalX === PITCH.left && ball.vx < -260) || (goalX === PITCH.right && ball.vx > 260);
  if (!ball.owner && headingHere && ballSpeed(state) > 330 && ball.z < 58) {
    const timeToLine = Math.abs(ball.x - keeper.x) / Math.max(1, Math.abs(ball.vx));
    const predictedY = ball.y + ball.vy * timeToLine;
    if (timeToLine < 0.42 && Math.abs(predictedY - keeper.y) < 118 && keeper.diveTimer <= 0) {
      diveGoalkeeper(state, keeper, predictedY);
    }
  }
}

export function diveGoalkeeper(state, keeper, predictedY) {
  keeper.diveTimer = 0.62;
  keeper.diveDirY = predictedY >= keeper.y ? 1 : -1;
  keeper.intentY = clamp(predictedY, PITCH.goalTop - 34, PITCH.goalBottom + 34);
  keeper.intentPace = 2.1; // full stretch beats good positioning
  state.events.push("dive");
}

// Distribution: roll it short to a back when it is safe, launch it long when
// the striker is waving. The human's keeper throws toward the mouse side.
export function distributeBall(state, keeper, inward) {
  const mates = state.players.filter((p) => p.team === keeper.team && p.role !== "goalkeeper");
  const striker = mates.find((p) => p.role === "striker");
  const backs = mates.filter((p) => p.role.includes("back"));
  const goLong = Math.random() < 0.45;
  const target = goLong ? striker : backs[Math.floor(Math.random() * backs.length)];
  const lead = goLong ? 0.7 : 0.3;
  kickBall(state, keeper,
    target.x + target.vx * lead - keeper.x,
    target.y + target.vy * lead - keeper.y,
    goLong ? 640 : 430, goLong ? 260 : 40);
  state.stats.passes[keeper.team]++;
  state.events.push("pass");
  keeper.holdTimer = 0;
}

export function keeperReach(keeper) {
  return keeper.diveTimer > 0 ? 46 : 30;
}

export function keeperIsBeaten(state, keeper) {
  return distance(keeper.x, keeper.y, state.ball.x, state.ball.y) > keeperReach(keeper) + 26;
}

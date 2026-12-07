// player-control.js — the human's Comet. Movement with a stamina bar that
// punishes holding sprint, a pass to feet, a through-ball into space, and a
// charged shot that rises and curls. Shaping a move beats chasing the ball.

import { PITCH, clamp, distance } from "./match-state.js";
import { kickBall } from "./ball-physics.js";
import { pickPassTarget, attemptTackle, nearestToBall } from "./team-ai.js";
import * as input from "./input.js";

export const BASE_PACE = 238; // px/s at a jog, before pace and stamina

// Move one player toward his intent point with acceleration and stamina.
export function movePlayerTowardIntent(state, player, dt, sprinting) {
  player.stumbleTimer = Math.max(0, (player.stumbleTimer || 0) - dt);
  player.kickCooldown = Math.max(0, player.kickCooldown - dt);
  player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  const dx = player.intentX - player.x, dy = player.intentY - player.y;
  const dist = Math.hypot(dx, dy);
  const tired = 0.68 + player.stamina * 0.32;
  let topSpeed = BASE_PACE * player.pace * (player.intentPace || 0.9) * tired;
  if (sprinting && player.stamina > 0.04) {
    topSpeed *= 1.42;
    player.stamina = Math.max(0, player.stamina - dt * 0.30);
  } else {
    player.stamina = Math.min(1, player.stamina + dt * (dist < 14 ? 0.16 : 0.075));
  }
  if (player.stumbleTimer > 0) topSpeed *= 0.35;
  const wantX = dist > 6 ? (dx / dist) * Math.min(topSpeed, dist * 4.2) : 0;
  const wantY = dist > 6 ? (dy / dist) * Math.min(topSpeed, dist * 4.2) : 0;
  const grip = 1 - Math.pow(0.0001, dt); // snappy but not teleporting
  player.vx += (wantX - player.vx) * grip;
  player.vy += (wantY - player.vy) * grip;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 24) {
    player.faceX = player.vx / speed;
    player.faceY = player.vy / speed;
    player.runPhase += dt * speed * 0.055;
  }
  player.speedNow = speed;
}

export function controlledPlayer(state) {
  return state.players[state.controlled];
}

// Switch to the Comet best placed to matter: nearest the ball, keeper aside.
export function switchControlledPlayer(state) {
  const carrier = state.ball.owner;
  if (carrier && carrier.team === 0 && carrier.role !== "goalkeeper") {
    state.controlled = state.players.indexOf(carrier);
    return;
  }
  const nearest = nearestToBall(state, 0);
  if (nearest) state.controlled = state.players.indexOf(nearest);
}

function aimDirection(state, player) {
  const axis = input.moveAxis();
  if (axis.x || axis.y) return axis;
  if (input.mouse.seen) {
    const dx = input.mouse.x - player.x, dy = input.mouse.y - player.y;
    const len = Math.hypot(dx, dy);
    if (len > 30) return { x: dx / len, y: dy / len };
  }
  return { x: player.faceX, y: player.faceY };
}

// Pass to feet: firm, along the ground, led a stride ahead of the receiver.
export function passToFeet(state, player) {
  const aim = aimDirection(state, player);
  const target = pickPassTarget(state, player, aim);
  if (!target) return false;
  const lead = 0.30;
  const dist = distance(player.x, player.y, target.x, target.y);
  kickBall(state, player,
    target.x + target.vx * lead - player.x,
    target.y + target.vy * lead - player.y,
    clamp(dist * 2.6, 320, 600));
  state.stats.passes[0]++;
  state.events.push("pass");
  state.passLaneHint = { fromX: player.x, fromY: player.y, toX: target.x, toY: target.y, timer: 0.7 };
  state.controlled = state.players.indexOf(target); // follow your pass
  return true;
}

// Through-ball: weighted into the space ahead of the runner, not at his feet.
export function playThroughBall(state, player) {
  const aim = aimDirection(state, player);
  const target = pickPassTarget(state, player, aim);
  if (!target) return false;
  const dir = state.attackDir[0];
  const spaceX = clamp(target.x + dir * 130, PITCH.left + 30, PITCH.right - 30);
  const spaceY = clamp(target.y + (target.y - PITCH.centreY) * 0.25, PITCH.top + 30, PITCH.bottom - 30);
  const dist = distance(player.x, player.y, spaceX, spaceY);
  kickBall(state, player, spaceX - player.x, spaceY - player.y, clamp(dist * 2.1, 340, 620), 30);
  state.stats.passes[0]++;
  state.events.push("pass");
  state.passLaneHint = { fromX: player.x, fromY: player.y, toX: spaceX, toY: spaceY, timer: 0.9 };
  state.controlled = state.players.indexOf(target);
  return true;
}

// Charged shot: hold L to wind up. More charge means more pace and lift;
// too much and it sails toward the lanterns. Aim bends it with curl.
export function releaseChargedShot(state, player) {
  const aim = aimDirection(state, player);
  const charge = clamp(state.charge, 0.12, 1);
  const goalX = state.attackDir[0] === 1 ? PITCH.right : PITCH.left;
  const toGoalY = PITCH.centreY - player.y;
  const aimY = aim.y * 0.65 + (toGoalY / Math.max(120, Math.abs(goalX - player.x))) * 0.35;
  const power = 520 + charge * 520;
  const lift = 60 + charge * charge * 330;
  const curl = aim.y * charge * 210;
  kickBall(state, player, state.attackDir[0], aimY, power, lift, curl);
  state.stats.shots[0]++;
  state.events.push("shot");
  state.charge = 0; state.charging = false;
}

// The human's frame: steer, sprint, and spend the ball wisely.
export function updateHumanPlayer(state, dt) {
  const player = controlledPlayer(state);
  const axis = input.moveAxis();
  const sprinting = input.sprintHeld() && (axis.x || axis.y);
  player.intentX = player.x + axis.x * 120;
  player.intentY = player.y + axis.y * 120;
  player.intentPace = sprinting ? 1.0 : 0.94;
  if (!axis.x && !axis.y) { player.intentX = player.x; player.intentY = player.y; }
  movePlayerTowardIntent(state, player, dt, sprinting);

  const hasBall = state.ball.owner === player;
  if (hasBall) {
    if (input.wasPressed("j")) passToFeet(state, player);
    else if (input.wasPressed("k")) playThroughBall(state, player);
    if (input.isHeld("l")) {
      state.charging = true;
      state.charge = Math.min(1, state.charge + dt * 1.15);
    } else if (state.charging) releaseChargedShot(state, player);
  } else {
    state.charge = 0; state.charging = false;
    if (input.wasPressed(" ")) {
      if (!attemptTackle(state, player)) switchControlledPlayer(state);
      else state.controlled = state.players.indexOf(player);
    }
    // J also calls a teammate to press when you are defending.
    if (input.wasPressed("j")) state.callPressTimer = 1.6;
  }
}

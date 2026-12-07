// ball-physics.js — how the ball travels: rolling friction, a shot that
// rises and curls, posts that ping, and the moment it crosses a line.

import { PITCH, clamp } from "./match-state.js";

const ROLL_FRICTION = 0.62;   // per-second velocity kept on the turf
const AIR_FRICTION = 0.88;
const GRAVITY = 900;          // px/s^2 pulling a risen shot back down
export const BALL_RADIUS = 11.5;

export function kickBall(state, kicker, dirX, dirY, power, lift = 0, curl = 0) {
  const ball = state.ball;
  const len = Math.hypot(dirX, dirY) || 1;
  ball.owner = null;
  ball.lastTouchTeam = kicker.team;
  ball.lastKicker = kicker;
  ball.vx = (dirX / len) * power;
  ball.vy = (dirY / len) * power;
  ball.vz = lift;
  ball.curl = curl;
  kicker.kickCooldown = 0.35;
}

// One physics step. Returns an event string when something the match flow
// cares about happens: "goal-left", "goal-right", "out-top", "out-bottom",
// "post", or null while the ball is simply travelling.
export function stepBall(state, dt) {
  const ball = state.ball;
  if (ball.owner) {
    // Dribbling: the ball sits a boot-length ahead of its owner.
    const o = ball.owner;
    ball.x = o.x + o.faceX * 20;
    ball.y = o.y + o.faceY * 20 + 6;
    ball.z = 0; ball.vx = o.vx; ball.vy = o.vy; ball.vz = 0;
    pushTrail(ball);
    return null;
  }

  if (ball.curl) { // a struck ball bends sideways while it flies
    const speed = Math.hypot(ball.vx, ball.vy) || 1;
    ball.vx += (-ball.vy / speed) * ball.curl * dt;
    ball.vy += (ball.vx / speed) * ball.curl * dt;
    ball.curl *= Math.pow(0.25, dt);
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= GRAVITY * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = Math.abs(ball.vz) > 130 ? -ball.vz * 0.42 : 0; }
  }
  const friction = ball.z > 2 ? AIR_FRICTION : ROLL_FRICTION;
  const keep = Math.pow(friction, dt);
  ball.vx *= keep; ball.vy *= keep;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.05;
  pushTrail(ball);

  const inMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;
  // Posts: a rising ball can still clatter the frame.
  for (const postY of [PITCH.goalTop, PITCH.goalBottom]) {
    for (const postX of [PITCH.left, PITCH.right]) {
      const dx = ball.x - postX, dy = ball.y - postY;
      if (dx * dx + dy * dy < 15 * 15 && ball.z < 46) {
        ball.vx = -ball.vx * 0.62 + (dx > 0 ? 60 : -60);
        ball.vy = -ball.vy * 0.62 + (dy > 0 ? 90 : -90);
        ball.x += dx > 0 ? 6 : -6;
        return "post";
      }
    }
  }
  if (inMouth && ball.z < 52) {
    if (ball.x < PITCH.left - 14) return "goal-left";
    if (ball.x > PITCH.right + 14) return "goal-right";
    // Netting catches it once it is properly inside.
    if (ball.x < PITCH.left - 2 || ball.x > PITCH.right + 2) { ball.vx *= 0.82; ball.vy *= 0.82; }
  }
  if (!inMouth || ball.z >= 52) {
    if (ball.x < PITCH.left - 6) return "out-left";
    if (ball.x > PITCH.right + 6) return "out-right";
  }
  if (ball.y < PITCH.top - 6) return "out-top";
  if (ball.y > PITCH.bottom + 6) return "out-bottom";
  return null;
}

function pushTrail(ball) {
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();
}

// A loose ball can be gathered. Keepers gather with both hands and hold it;
// outfielders take it into their stride if it is not fizzing past them.
export function tryGatherBall(state, player) {
  const ball = state.ball;
  if (ball.owner || player.kickCooldown > 0) return false;
  const speed = Math.hypot(ball.vx, ball.vy);
  const reach = player.role === "goalkeeper" ? (player.diveTimer > 0 ? 52 : 34) : 24;
  const dx = ball.x - player.x, dy = ball.y - player.y;
  if (dx * dx + dy * dy > reach * reach) return false;
  if (ball.z > (player.role === "goalkeeper" ? 54 : 40)) return false;
  const controlLimit = player.role === "goalkeeper" ? 760 : 430;
  if (speed > controlLimit) { // too hot to hold: it squirts away off a shin
    ball.vx = ball.vx * 0.35 + dx * 6;
    ball.vy = ball.vy * 0.35 + dy * 6;
    ball.lastTouchTeam = player.team;
    player.kickCooldown = 0.3;
    return false;
  }
  ball.owner = player;
  ball.lastTouchTeam = player.team;
  ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
  if (Math.abs(dx) + Math.abs(dy) > 4) {
    const len = Math.hypot(dx, dy);
    player.faceX = dx / len; player.faceY = dy / len;
  }
  return true;
}

export function ballSpeed(state) {
  return Math.hypot(state.ball.vx, state.ball.vy);
}

export function keepPlayerOnRoof(player) {
  player.x = clamp(player.x, PITCH.left - 30, PITCH.right + 30);
  player.y = clamp(player.y, PITCH.top - 26, PITCH.bottom + 26);
}

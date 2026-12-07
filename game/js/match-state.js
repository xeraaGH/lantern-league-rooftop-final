// match-state.js — every fact about the match in one place: pitch geometry,
// the two squads, the ball, the clock, the score and the running stats.
// Nothing here draws or listens; the other files read and move this state.

export const VIEW = { width: 1280, height: 720 };

// The rooftop pitch. Goals sit in the middle of each short side.
export const PITCH = {
  left: 118, right: 1162, top: 158, bottom: 636,
  get width() { return this.right - this.left; },
  get height() { return this.bottom - this.top; },
  get centreX() { return (this.left + this.right) / 2; },
  get centreY() { return (this.top + this.bottom) / 2; },
  goalTop: 344, goalBottom: 450, goalDepth: 40,
};

export const TEAMS = [
  { id: 0, name: "COMETS", short: "COM", kit: "#12b5a5", kitDark: "#0a7d72", trim: "#eafffb", shorts: "#0d2b3a", socks: "#12b5a5", skin: ["#f2c49b", "#c98a5e", "#8a5a3b", "#f7d7b5", "#6e452a"] },
  { id: 1, name: "FOXES", short: "FOX", kit: "#ff6b4a", kitDark: "#d94a2b", trim: "#fff3ec", shorts: "#3a1522", socks: "#ffb199", skin: ["#e8b088", "#a96f47", "#f2c49b", "#7a4c2e", "#d99a6c"] },
];

// 5v5: keeper, two at the back, one link player, one finisher.
// Homes are fractions of the pitch from the team's own goal.
const FORMATION = [
  { role: "goalkeeper", number: 1, homeX: 0.035, homeY: 0.50, pace: 0.82 },
  { role: "left-back", number: 4, homeX: 0.24, homeY: 0.24, pace: 0.96 },
  { role: "right-back", number: 5, homeX: 0.24, homeY: 0.76, pace: 0.96 },
  { role: "playmaker", number: 8, homeX: 0.46, homeY: 0.50, pace: 1.0 },
  { role: "striker", number: 9, homeX: 0.68, homeY: 0.44, pace: 1.05 },
];

export const HALF_SECONDS = 75; // real seconds per half; the clock shows match minutes

export function makePlayer(teamId, slot) {
  const shape = FORMATION[slot];
  return {
    team: teamId, slot, role: shape.role, number: shape.number,
    homeX: shape.homeX, homeY: shape.homeY, pace: shape.pace,
    x: 0, y: 0, vx: 0, vy: 0, faceX: teamId === 0 ? 1 : -1, faceY: 0,
    stamina: 1, runPhase: slot * 1.7, kickCooldown: 0, tackleCooldown: 0,
    diveTimer: 0, diveDirY: 0, celebrateTimer: 0, intentX: 0, intentY: 0,
    skin: TEAMS[teamId].skin[slot],
  };
}

export function createMatchState(difficulty = "pro") {
  const players = [];
  for (let team = 0; team < 2; team++)
    for (let slot = 0; slot < 5; slot++) players.push(makePlayer(team, slot));
  return {
    phase: "title", // title | kickoff | play | goal | restart | halftime | fulltime
    paused: false, difficulty,
    half: 1, clockSeconds: 0, goldenGoal: false,
    attackDir: [1, -1], // Comets shoot right in the first half
    score: [0, 0],
    players,
    ball: { x: PITCH.centreX, y: PITCH.centreY, z: 0, vx: 0, vy: 0, vz: 0,
            owner: null, lastTouchTeam: 0, lastKicker: null, spin: 0, trail: [] },
    controlled: 3, // the Comets playmaker, until the ball says otherwise
    charge: 0, charging: false,
    banner: "", bannerSub: "", bannerTimer: 0,
    phaseTimer: 0, restartKind: "", restartTeam: 0,
    crowdExcitement: 0.25, shake: 0, time: 0,
    stats: { shots: [0, 0], passes: [0, 0], possessionTicks: [0, 0], tackles: [0, 0] },
    lastScorer: null, passLaneHint: null, seed: 7,
  };
}

// Where a player's home spot is right now, mirrored when ends swap.
export function homeSpot(state, player) {
  const dir = state.attackDir[player.team];
  const fx = dir === 1 ? player.homeX : 1 - player.homeX;
  return {
    x: PITCH.left + fx * PITCH.width,
    y: PITCH.top + player.homeY * PITCH.height,
  };
}

export function goalMouthX(state, teamAttacking) {
  return state.attackDir[teamAttacking] === 1 ? PITCH.right : PITCH.left;
}

export function ownGoalX(state, team) {
  return state.attackDir[team] === 1 ? PITCH.left : PITCH.right;
}

// Match minutes for the scoreboard: 0-45, then 45-90, then golden-goal time.
export function clockLabel(state) {
  const frac = Math.min(1, state.clockSeconds / HALF_SECONDS);
  if (state.goldenGoal) return "90+" + Math.max(1, Math.ceil(state.clockSeconds / 6)) + "'";
  const minute = Math.floor((state.half - 1) * 45 + frac * 45);
  return String(minute).padStart(2, "0") + "'";
}

export function halfLabel(state) {
  if (state.goldenGoal) return "GOLDEN GOAL";
  return state.half === 1 ? "1ST HALF" : "2ND HALF";
}

export function clamp(value, low, high) { return Math.max(low, Math.min(high, value)); }
export function distance(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
export function lerp(a, b, t) { return a + (b - a) * t; }

// Small seeded random so staged screenshots render the same every time.
export function seededRandom(state) {
  state.seed = (state.seed * 16807) % 2147483647;
  return (state.seed - 1) / 2147483646;
}

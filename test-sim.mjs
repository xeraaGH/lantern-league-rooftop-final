// test-sim.mjs — headless checks: a goal registers, the ball going out
// restarts play, and a whole match runs to full-time with no NaNs.
import { createMatchState, PITCH } from "./game/js/match-state.js";
import { updateMatch, startMatch, ensureEventQueue } from "./game/js/match-flow.js";

let failures = 0;
function check(name, ok, detail = "") {
  console.log((ok ? "PASS" : "FAIL") + " " + name + (detail ? " — " + detail : ""));
  if (!ok) failures++;
}
const dt = 1 / 30;
function run(state, seconds) {
  for (let i = 0; i < seconds / dt; i++) { updateMatch(state, dt); state.events.length = 0; }
}

// 1. A shot into the right goal scores for the Comets in the first half.
{
  const s = ensureEventQueue(createMatchState("pro"));
  startMatch(s); run(s, 2);
  s.phase = "play";
  s.ball.owner = null; s.ball.x = PITCH.right - 60; s.ball.y = PITCH.centreY;
  s.ball.vx = 920; s.ball.vy = 0; s.ball.z = 10;
  s.ball.lastKicker = s.players[4]; s.ball.lastTouchTeam = 0;
  run(s, 1);
  check("goal registers", s.score[0] === 1 && (s.phase === "goal" || s.phase === "kickoff"),
    "score " + s.score.join("-") + " phase " + s.phase);
}

// 2. Ball over the touchline becomes a throw-in to the other side.
{
  const s = ensureEventQueue(createMatchState("pro"));
  startMatch(s); run(s, 2);
  s.phase = "play";
  s.ball.owner = null; s.ball.x = 640; s.ball.y = PITCH.top + 4;
  s.ball.vx = 0; s.ball.vy = -500; s.ball.lastTouchTeam = 1;
  run(s, 0.5);
  check("throw-in awarded", s.phase === "restart" && s.restartKind === "THROW-IN" && s.restartTeam === 0,
    s.restartKind + " to team " + s.restartTeam);
}

// 3. A full match: halves, golden goal if level, full-time, finite numbers.
{
  const s = ensureEventQueue(createMatchState("pro"));
  startMatch(s);
  s.controlled = 9; // idle "human" sits on a Fox so both sides play AI vs AI
  let sawHalftime = false, finite = true, ticks = 0;
  while (s.phase !== "fulltime" && ticks < 30000) {
    s.controlled = 9; updateMatch(s, dt); s.events.length = 0; ticks++;
    if (s.phase === "halftime") sawHalftime = true;
    for (const p of s.players) if (!Number.isFinite(p.x + p.y + p.stamina)) finite = false;
    if (!Number.isFinite(s.ball.x + s.ball.y + s.ball.z)) finite = false;
  }
  check("match reaches full-time", s.phase === "fulltime",
    "score " + s.score.join("-") + " after " + (ticks * dt).toFixed(0) + "s sim");
  check("half-time happened", sawHalftime);
  check("no NaN positions", finite);
  check("stats recorded", s.stats.passes[0] + s.stats.passes[1] > 5,
    "passes " + s.stats.passes.join("/") + " shots " + s.stats.shots.join("/"));
}

process.exit(failures ? 1 : 0);

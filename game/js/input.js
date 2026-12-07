// input.js — keyboard and mouse, translated into plain intentions.
// WASD/arrows move, J passes, K plays it through, hold L to charge a shot,
// Shift sprints, Space switches man or tackles, P pauses, M mutes.

const held = new Set();
const pressed = new Set();
export const mouse = { x: 640, y: 400, down: false, seen: false };

const GAME_KEYS = ["arrowup", "arrowdown", "arrowleft", "arrowright", " "];

export function listenForInput(canvas, onAnyKey) {
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (GAME_KEYS.includes(key)) event.preventDefault();
    if (!held.has(key)) pressed.add(key);
    held.add(key);
    if (onAnyKey) onAnyKey(key);
  });
  window.addEventListener("keyup", (event) => held.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => held.clear());
  canvas.addEventListener("mousemove", (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
    mouse.seen = true;
  });
  canvas.addEventListener("mousedown", () => { mouse.down = true; if (onAnyKey) onAnyKey("mouse"); });
  window.addEventListener("mouseup", () => { mouse.down = false; });
}

export function moveAxis() {
  let x = 0, y = 0;
  if (held.has("a") || held.has("arrowleft")) x -= 1;
  if (held.has("d") || held.has("arrowright")) x += 1;
  if (held.has("w") || held.has("arrowup")) y -= 1;
  if (held.has("s") || held.has("arrowdown")) y += 1;
  const len = Math.hypot(x, y);
  return len ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}

export function isHeld(key) { return held.has(key); }
export function sprintHeld() { return held.has("shift"); }

// True once per physical press; the frame loop clears the slate afterwards.
export function wasPressed(key) { return pressed.has(key); }
export function clearPresses() { pressed.clear(); }

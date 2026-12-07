// synth-audio.js — every sound is cooked live with WebAudio: the whistle,
// a boot thump, the post's ping, and a crowd that swells when a goal goes in.
// No audio files, nothing to download.

let ctx = null;
let crowdGain = null;
let muted = false;

export function wakeAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    // A soft loop of filtered noise stands in for the rooftop crowd.
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) { last = last * 0.96 + (Math.random() * 2 - 1) * 0.04; data[i] = last * 3; }
    const source = ctx.createBufferSource();
    source.buffer = buffer; source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass"; filter.frequency.value = 700; filter.Q.value = 0.6;
    crowdGain = ctx.createGain(); crowdGain.gain.value = 0.015;
    source.connect(filter).connect(crowdGain).connect(ctx.destination);
    source.start();
  } catch (err) { ctx = null; }
}

export function setCrowdLevel(level) {
  if (!ctx || !crowdGain) return;
  const target = muted ? 0 : 0.012 + Math.min(1, level) * 0.11;
  crowdGain.gain.setTargetAtTime(target, ctx.currentTime, 0.35);
}

export function toggleMute() {
  muted = !muted;
  if (crowdGain && ctx) crowdGain.gain.setTargetAtTime(muted ? 0 : 0.03, ctx.currentTime, 0.1);
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime + dur);
}

function noiseBurst(dur, gain, filterFreq) {
  if (!ctx || muted) return;
  const length = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource(); source.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = filterFreq;
  const g = ctx.createGain(); g.gain.value = gain;
  source.connect(filter).connect(g).connect(ctx.destination);
  source.start();
}

export function whistle(times = 1) {
  for (let i = 0; i < times; i++) setTimeout(() => tone(2350, 0.22, "square", 0.035, 2100), i * 300);
}
export function kickThump(power = 0.5) { noiseBurst(0.09, 0.10 + power * 0.16, 500); tone(95, 0.1, "sine", 0.12, 55); }
export function postPing() { tone(1560, 0.5, "triangle", 0.09, 1490); tone(2340, 0.3, "sine", 0.04); }
export function tackleThud() { noiseBurst(0.12, 0.14, 320); }
export function goalRoar() {
  if (!ctx || muted) return;
  setCrowdLevel(1);
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.34, "triangle", 0.07), i * 110));
  noiseBurst(0.7, 0.12, 2400);
}
export function uiClick() { tone(660, 0.07, "triangle", 0.05, 880); }

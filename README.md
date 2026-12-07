# Lantern League: Rooftop Final

![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)
![rank](https://make.fun/badge/best-soccer-game-20261207-1600/xeraaGH/lantern-league-rooftop-final/rank.svg)
![reward](https://make.fun/badge/best-soccer-game-20261207-1600/xeraaGH/lantern-league-rooftop-final/reward.svg)

Bounty: https://make.fun/bounty/best-soccer-game-20261207-1600

Five-a-side on a rooftop, after dark. Paper lanterns sway over the pitch, the
neighbours are perched along both roof edges, and the Comets in teal are
trying to take the night off the Foxes in coral. Two short halves, ends swap
at half-time, and if it is level at the end the next goal takes everything.

## How to play

Open `game/index.html` in a desktop browser, or run `node serve.ts` and visit
the printed address. Pick a difficulty on the title screen (1 Street, 2 Pro,
3 Legend), then press Enter.

| Key | What it does |
| --- | --- |
| WASD / arrows | Move the Comet with the ring under his boots |
| J | Pass to feet — control follows your pass |
| K | Through-ball into the space ahead of a runner |
| Hold L | Charge a shot; release to strike. More charge, more lift and curl |
| Shift | Sprint. It drains stamina, and a tired player is a slow one |
| Space | Switch to the nearest Comet, or tackle when you are close |
| P / R / M | Pause / restart the match / mute |

The mouse aims passes and shots when you are not holding a direction.

## What is in the match

- A full match that can end: kickoff, two halves with a running clock,
  half-time, golden goal, and a full-time card with shots, passes,
  possession and tackles.
- Teammates who shape passing lanes and peel off markers instead of chasing
  the ball; a press where one Fox hunts the carrier and a second cuts the
  outlet; keepers who track the ball, step out, dive, and distribute.
- Throw-ins, corners, goal kicks, posts that ping, a ball that rises with
  its shadow left on the turf, and celebrations under confetti while the
  roof-edge crowd bounces.
- Every sound is synthesised live with WebAudio — whistle, boot thump, post,
  crowd swell. No audio files, no fonts, no libraries, no network.

## Source layout

One job per file under `game/js/`:

- `match-state.js` — pitch geometry, squads, clock, score, stats
- `ball-physics.js` — rolling, rising, curling, posts, gathering
- `team-ai.js` — passing lanes, pressing, tackling, carrier decisions
- `goalkeeper-ai.js` — positioning, diving, distribution
- `player-control.js` — the human's Comet: stamina, pass, through-ball, shot
- `match-flow.js` — kickoff, goals, restarts, half-time, full-time, frame loop
- `pitch-rendering.js` — turf, markings, goals, players, ball
- `crowd-and-lanterns.js` — skyline, lantern strings, roof-edge crowd
- `hud-scoreboard.js` — scoreboard, banners, title and result cards
- `synth-audio.js` — WebAudio whistle, kicks and crowd
- `input.js` — keyboard and mouse intentions
- `main.js` — boot, event-to-sound wiring, `?shot=` screenshot staging

`main.ts` hands the game in (copies `game/` and `screenshots/`, writes
`dossier.json`); `serve.ts` is a dependency-free local server; `test-sim.mjs`
runs headless match simulations to check goals, restarts and full-time.

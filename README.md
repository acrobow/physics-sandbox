# Tumbleworks — Physics Sandbox Builder

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/acrobow/physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/acrobow/physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A physics sandbox builder for the Make.fun competition [`best-physics-sandbox-game-20261129-0300`](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300). Build contraptions from beams, wheels, ropes and barrels, pin them together, and watch Matter.js physics play out — bridges sag, towers topple, barrels blow, carts roll.

## Play

Serve `game/` with any static server, then open it in a desktop browser:

```
node serve.ts
```

Then open http://localhost:8080. No network requests; keyboard + mouse.

## Parts (toolbar, keys 1–0)

- **1 Wood Beam** — light, grippy · **2 Steel Beam** — heavy, slick, strong
- **3 Wheel** — rolls · **4 Ball** — bouncy · **5 Crate** — stackable
- **6 Bouncy Pad** — restitution 0.95 · **7 Rope** — hangs a chain of links
- **8 Pin / Anchor** — static anchor · **9 Boom Barrel** — explodes on a hard hit
- **0 Funnel** — guides balls

## Controls

- **Mouse**: click to place (grid-snapped, ghost preview), click toolbar slots and the mode tabs (Free Play / Bridge / Tower / Demolition).
- **1–0** select a part · **V** grab/drag · **J** joint tool (click two parts to pin them) · **X** delete · **R** rotate ghost 15° · **Space** pause · **C** clear · **G** low/normal gravity · **Z** undo · **M** mute.
- **T** roll the bridge test ball · **F** fire a cannonball (Demolition).
- Middle-drag / arrow keys pan, mouse wheel zooms (camera centred on pointer).

## Challenges

- **Bridge** — span the gap in the ground, then roll the test ball across (T). Win when the ball reaches the far bank; lose if it falls in the gap.
- **Tower** — build above the gold line and hold it still for 3 seconds. Live height readout.
- **Demolition** — a 12-block red target tower; 3 cannonballs (F). Win when 70% of the blocks are knocked down or tipped.
- Wins pay 400–500 points; placements, joints and popped barrels pay 5 / 15 / 40. Best score persists in localStorage.

## Feel

Joints snap under excess force with a snap sound and a particle burst; joints near breaking flare red; barrels explode with a radial blast and a synth boom. All sound is synthesized WebAudio — no audio files. Materials are canvas-textured (wood grain, brushed steel, rope links) with soft shadows, dust puffs and a built sky/hills/ground scene.

## Structure

`game/src/` is split into files with one clear job each: `config`, `random`, `audio`, `input`, `physics`, `parts`, `joints`, `challenges`, `world`, `render`, `shots`, `main`. Physics runs on Matter.js 0.20.0, vendored as `game/vendor/matter.min.js`. See [BUILD.md](BUILD.md) for the full build notes and verification evidence.

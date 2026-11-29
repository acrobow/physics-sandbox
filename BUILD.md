# Tumbleworks — Build Notes

An original physics sandbox builder for the Make.fun competition
`best-physics-sandbox-game-20261129-0300` ($100 pot, deadline 2026-11-30T03:00:00Z).
Play it with `node serve.ts` → http://localhost:8080.

## The game

Build contraptions from parts, pin them together, and watch Matter.js
physics play out — bridges sag, towers topple, barrels blow, carts roll.
Free Play plus three scored challenges, all in one yard.

## Parts (toolbar, keys 1–0)

| Key | Part | Feel |
| --- | --- | --- |
| 1 | Wood Beam | light, grippy, cheap |
| 2 | Steel Beam | heavy, slick, strong |
| 3 | Wheel | rolls, high friction |
| 4 | Ball | bouncy |
| 5 | Crate | stackable, mid-weight |
| 6 | Bouncy Pad | restitution 0.95 |
| 7 | Rope | hangs a chain of links between two parts |
| 8 | Pin / Anchor | static anchor, never collides |
| 9 | Boom Barrel | explodes on a hard hit (blast radius 190) |
| 0 | Funnel | guides balls |

## Controls

- **Mouse**: click to place (grid-snapped, ghost preview), click toolbar slots
  and the mode tabs (Free Play / Bridge / Tower / Demolition) across the top.
- **1–0** select a part · **V** grab/drag · **J** joint tool (click two parts to
  pin them) · **X** delete · **R** rotate ghost 15° · **Space** pause ·
  **C** clear · **G** low/normal gravity · **Z** undo · **M** mute.
- **T** roll the bridge test ball · **F** fire a cannonball (Demolition).
- Middle-drag / arrow keys pan, mouse wheel zooms (camera centred on pointer).

## Challenges

- **Bridge** — span the gap in the ground, then roll the test ball across
  (T). Win when the ball reaches the far bank; lose if it falls in the gap.
- **Tower** — build above the gold line and hold it still for 3 seconds.
  Live height readout; progress bar fills as the tower rises.
- **Demolition** — a 12-block red target tower; 3 cannonballs (F). Win when
  70% of the blocks are knocked down or tipped.
- Wins pay 400–500 points; placements, joints and popped barrels pay
  5 / 15 / 40. Best score persists in localStorage.

## Feel

- Joints snap under excess force (anchor separation measured between the
  constraint's anchor points, not body centres — a pin's centres are far
  apart even at rest), with a snap sound and a particle burst.
- Joints near breaking flare red at the joint; stressed bridges sag visibly.
- Barrels explode with a radial blast, fire/smoke particles and a synth boom.
- All sound is synthesized WebAudio (thuds, snaps, booms, pops, win chime) —
  no audio files. Materials are canvas-textured (wood grain, brushed steel,
  rope links) with soft shadows, dust puffs and a built sky/hills/ground scene.

## Structure (`game/src/`, one job per file)

- `config.js` — tuning, part catalogue, challenge definitions, palette
- `random.js` — seeded RNG (mulberry32) for repeatable scenes
- `audio.js` — WebAudio synth sounds, no files
- `input.js` — keyboard, mouse, camera, click detection, tap queue
- `physics.js` — Matter engine, ground/walls, joint snapping, explosions, particles
- `parts.js` — part factory (shape, weight, bounce per material)
- `joints.js` — pin joints and rope chains
- `challenges.js` — Bridge / Tower / Demolition setup, progress, win/lose
- `world.js` — the player's build: place, delete, joint, undo stack, score
- `render.js` — canvas drawing: scene, textured parts, toolbar, HUD, screens
- `shots.js` — the 4 deterministic `?shot=` scenes
- `main.js` — boot, fixed-step loop, screens, click handling

`game/vendor/matter.min.js` is the official Matter.js 0.20.0 minified build
(npm `matter-js`, header comment stripped so `game/` holds zero URLs).
`vendor/makefun-game.ts` is byte-identical to the kit
(sha256 `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`).
`main.ts` keeps the starter's dossier/caps logic; only its header comment was
rewritten to describe Tumbleworks.

## Screenshots (`shots.json`)

Staged by `shots.js`, each painting twice and setting `window.__shotReady`:

1. `1-build.jpg` — `?shot=build&seed=1`: half-built bridge + wheel cart, toolbar visible
2. `2-collapse.jpg` — `?shot=collapse&seed=1`: crate tower mid-topple after a barrel blast
3. `3-goal.jpg` — `?shot=goal&seed=1`: finished bridge sagging, test ball crossing mid-span
4. `4-vehicle.jpg` — `?shot=vehicle&seed=1`: wheeled cart rolling, joints visible

`screenshots/` is left empty for the coordinator's final capture pass.

## Verification (2026-11-29, headless Chrome for Testing + Playwright)

- `node --check` (as ESM): all 12 `game/src/*.js` files parse.
- Play-test script `~/workspace/makefun/screenshot-capture/playwright/tumble-test.mjs`
  against `node serve.ts --port 8080` — **PLAYTEST PASS**, 0 page errors,
  0 console errors:
  - all 4 `?shot=` scenes reach `__shotReady` with 6–13 live bodies each;
  - live game: title → click starts play; key `4` + click places a ball,
    which falls 281 → 563 px in 1.2 s; score +5 per placement;
  - Bridge tab switches mode to `bridge`; Demolition tab + `F` fires a
    cannonball (13 bodies: 12 target blocks + ball);
  - joint probe: goal bridge holds 5/5 pin joints (stress 0.03–0.38).
- Visual check of all 4 shot renders plus the title screen: toolbar, mode
  tabs, HUD, textured parts and particles all render as designed.
- Bugs found and fixed during verification: canvas resize dropped the
  width/height assignment (blank render); sub-frame clicks and key taps were
  missed by frame polling (now event-driven clicks + a tap queue); pin
  joints snapped instantly because stretch was measured between body
  centres and overlapping placements shoved parts apart (now anchor-point
  stretch, end-to-end beam staging, non-colliding pins); stress glow drew
  huge rings around whole bodies (now a small flare at the joint only).
- Static checks: `game/` is 14 files, 158,982 bytes, 0 symlinks,
  `index.html` 925 bytes, zero `http://`/`https://` references anywhere in
  `game/` (the Matter header comment URL was stripped).
- Build determinism: with 4 real renders copied into `screenshots/` in a
  scratch copy of the entry, two clean `MAKEFUN_OUTPUT_DIR=out node main.ts`
  runs produced byte-identical `dossier.json` and identical trees.
  Dossier: 13 source files (75,588 bytes), 1 vendored file, text 76,533
  bytes — everything fits, nothing truncated. In the entry itself
  `main.ts` refuses only because `screenshots/` is intentionally empty
  (dossier: screenshots/ holds no image) — expected until final capture.

## Known issues / gaps

- The live `main.ts` run in the entry cannot write `dossier.json` until the
  final screenshots land in `screenshots/` (by design — coordinator step).
- `world.clearAll` (C) also clears the Demolition target; `challenge.resetTarget`
  rebuilds it right after, so the net effect is correct, but undo after a
  clear in Demolition mode can resurrect stale target bodies.
- The vehicle shot shows the cart rolling on the ground rather than airborne;
  it reads as a rolling vehicle with visible joints, which the brief allows.

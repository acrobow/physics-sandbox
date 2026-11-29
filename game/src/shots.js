// The screenshot scenes behind ?shot=build|collapse|goal|vehicle. Each one
// builds a real structure with the same part factory the player uses, steps
// the real physics forward a fixed number of steps, and leaves the world
// mid-motion — so the frame is what a short game really looks like and the
// same seed always gives the same frame.
import { STEP } from './config.js';
import { createPartBody, partById } from './parts.js';
import { createPinJoint } from './joints.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SHOT_STEPS = 1 / STEP;

/** Place a part straight into the physics world and the world's part list. */
function stagePart(game, partId, x, y, angle = 0) {
  const part = partById(partId);
  const body = createPartBody(part, x, y, angle);
  game.physics.addBody(body);
  game.world.placed.push({ body, partId });
  return body;
}

function stepFor(game, seconds) {
  const steps = Math.round(seconds * SHOT_STEPS);
  for (let i = 0; i < steps; i += 1) game.physics.step(STEP);
}

/** Scene 1 — build: a half-finished bridge, a wheel cart waiting on the bank, toolbar visible. */
function stageBuild(game) {
  game.challenge.setMode('bridge', game.world);
  stagePart(game, 'wood', 480, 600, 0);
  stagePart(game, 'wood', 580, 596, 0.08);
  stagePart(game, 'wood', 660, 588, -0.06);
  stagePart(game, 'steel', 430, 570, 0.2);
  const crate = stagePart(game, 'crate', 300, 560, 0);
  const wheelA = stagePart(game, 'wheel', 268, 615, 0);
  const wheelB = stagePart(game, 'wheel', 332, 615, 0);
  createPinJoint(game.physics, crate, wheelA, { x: 268, y: 587 });
  createPinJoint(game.physics, crate, wheelB, { x: 332, y: 587 });
  stagePart(game, 'ball', 200, 500, 0);
  stagePart(game, 'rope', 760, 420, 0.4);
  stepFor(game, 0.6);
  return { screen: SCREEN_PLAY, best: 0 };
}

/** Scene 2 — collapse: a narrow crate tower with a barrel at its foot, blown mid-fall. */
function stageCollapse(game) {
  game.challenge.setMode('sandbox', game.world);
  for (let row = 0; row < 5; row += 1) {
    const count = row < 2 ? 2 : 1;
    for (let i = 0; i < count; i += 1) {
      const x = 640 + (i - (count - 1) / 2) * 54;
      stagePart(game, 'crate', x, 620 - 27 - row * 54, row % 2 === 0 ? 0.02 : -0.02);
    }
  }
  stagePart(game, 'wood', 640, 620 - 27 - 5 * 54, 0.06);
  const barrel = stagePart(game, 'barrel', 556, 597, 0);
  stagePart(game, 'ball', 420, 480, 0);
  stagePart(game, 'wheel', 860, 560, 0);
  stagePart(game, 'steel', 820, 600, -0.2);
  stepFor(game, 0.35);
  game.physics.explodeBarrel(barrel);
  stepFor(game, 0.55);
  return { screen: SCREEN_PLAY, best: 0 };
}

/** Scene 3 — goal: a finished bridge, the test ball crossing mid-span. */
function stageGoal(game) {
  game.challenge.setMode('bridge', game.world);
  // Beams meet end to end (no overlap, so collisions never shove them apart).
  const beams = [];
  for (let i = 0; i < 4; i += 1) {
    beams.push(stagePart(game, 'wood', 470 + i * 120, 600, 0));
  }
  for (let i = 0; i < beams.length - 1; i += 1) {
    createPinJoint(game.physics, beams[i], beams[i + 1], { x: 530 + i * 120, y: 600 });
  }
  const pinA = stagePart(game, 'pin', 430, 600, 0);
  const pinB = stagePart(game, 'pin', 890, 600, 0);
  createPinJoint(game.physics, pinA, beams[0], { x: 450, y: 600 });
  createPinJoint(game.physics, pinB, beams[beams.length - 1], { x: 870, y: 600 });
  stagePart(game, 'ball', 300, 500, 0);
  game.challenge.rollTestBall();
  stepFor(game, 1.1);
  return { screen: SCREEN_PLAY, best: 500 };
}

/** Scene 4 — vehicle: a wheeled cart launched off a bouncy pad, mid-flight. */
function stageVehicle(game) {
  game.challenge.setMode('sandbox', game.world);
  stagePart(game, 'pad', 420, 606, 0);
  const crate = stagePart(game, 'crate', 380, 520, 0.1);
  // Wheels sit just under the crate (touching, not overlapping) so the pin
  // joints hold the cart together instead of fighting collisions.
  const wheelA = stagePart(game, 'wheel', 352, 576, 0);
  const wheelB = stagePart(game, 'wheel', 408, 576, 0);
  createPinJoint(game.physics, crate, wheelA, { x: 352, y: 548 });
  createPinJoint(game.physics, crate, wheelB, { x: 408, y: 548 });
  const { Body } = window.Matter;
  Body.setVelocity(crate, { x: 8, y: -6 });
  Body.setVelocity(wheelA, { x: 8, y: -6 });
  Body.setVelocity(wheelB, { x: 8, y: -6 });
  stagePart(game, 'ball', 700, 420, 0);
  stagePart(game, 'wood', 900, 600, -0.15);
  stagePart(game, 'barrel', 1000, 590, 0);
  stepFor(game, 0.55);
  return { screen: SCREEN_PLAY, best: 120 };
}

/**
 * Set the game to the named scene (build, collapse, goal or vehicle; any other
 * name is build) and return the screen to draw over it and the best score.
 */
export function stageShot(name, game) {
  if (name === 'collapse') return stageCollapse(game);
  if (name === 'goal') return stageGoal(game);
  if (name === 'vehicle') return stageVehicle(game);
  if (name === 'title') {
    game.challenge.setMode('sandbox', game.world);
    stagePart(game, 'wood', 500, 600, 0.1);
    stagePart(game, 'crate', 640, 580, 0);
    stagePart(game, 'wheel', 760, 590, 0);
    stepFor(game, 0.5);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  return stageBuild(game);
}

// Tumbleworks — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The game moves between five
// screens: title, play, paused, challenge complete and challenge failed.
//
// ?seed=N fixes the random pattern. ?shot=build|collapse|goal|vehicle (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, CHALLENGES, FIELD, PARTS, SCORE_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  ACTION_CLEAR, ACTION_CONFIRM, ACTION_GRAVITY, ACTION_MUTE, ACTION_PAUSE,
  ACTION_ROTATE, ACTION_TEST, ACTION_UNDO, TOOL_DELETE, TOOL_GRAB,
  TOOL_JOINT, TOOL_PLACE, createInput,
} from './input.js';
import { createPhysics } from './physics.js';
import { createWorld } from './world.js';
import { createChallenges } from './challenges.js';
import { createRenderer, SCREEN_LOST, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const random = createRandom(seed);
void random;

const physics = createPhysics(audio, (event) => {
  if (event.type === 'barrel') {
    world.addScore(40, '+40 barrel popped');
  }
});
const world = createWorld(physics, audio, (value, why) => { statusLine = why; });
const challenge = createChallenges(physics);
const input = createInput(canvas);
const renderer = createRenderer(canvas);
world.attachMouse(canvas);
world.setGrabEnabled(false);

let statusLine = 'Pick a part (1-0) and click to place it.';
let best = readBest();
let screen = SCREEN_TITLE;
let paused = false;
let winAwarded = false;

const game = {
  world, physics, challenge, input,
  get score() { return world.score; },
  get best() { return best; },
  get paused() { return paused; },
  get statusLine() { return statusLine; },
};

/** Read-only probe for automated play-testing: live body positions and score. */
window.__tumbleworks = {
  bodies: () => physics.dynamicBodies().map((b) => ({ x: Math.round(b.position.x), y: Math.round(b.position.y), label: b.label })),
  joints: () => physics.joints.map((j) => ({ kind: j.plugin?.kind, stress: +(j.plugin?.stress || 0).toFixed(2) })),
  score: () => world.score,
  mode: () => challenge.mode,
  state: () => challenge.state,
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
    window.localStorage.setItem(SCORE_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function announce(message) {
  status.textContent = message;
  statusLine = message;
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();

  input.onClick((x, y) => handleClick(x, y));

  function startGame() {
    screen = SCREEN_PLAY;
    paused = false;
    winAwarded = false;
    announce('Building. Pick a part and click to place it.');
  }

  function switchMode(mode) {
    challenge.setMode(mode, world);
    screen = SCREEN_PLAY;
    paused = false;
    winAwarded = false;
    announce(`${CHALLENGES[mode].name}: ${CHALLENGES[mode].blurb}`);
    input.resetCamera();
  }

  function handleTappedKeys() {
    // Part and tool keys, from taps (a quick tap still lands between frames).
    // Also drained at the start of a click, so a key pressed just before the
    // click has already taken effect when the click places a part.
    for (const key of input.takeTapped()) {
      const part = PARTS.find((p) => p.key === key);
      if (part) {
        world.selectPart(part);
        world.setGrabEnabled(false);
        announce(`${part.name} selected — click in the yard to place it.`);
      } else if (key === 'v') {
        world.selectTool(TOOL_GRAB);
        world.setGrabEnabled(true);
        announce('Grab tool — drag any part to move it.');
      } else if (key === 'j') {
        world.selectTool(TOOL_JOINT);
        world.setGrabEnabled(false);
        announce('Joint tool — click two parts to pin them together.');
      } else if (key === 'x') {
        world.selectTool(TOOL_DELETE);
        world.setGrabEnabled(false);
        announce('Delete tool — click a part to remove it.');
      } else if (key === 'f' && challenge.mode === 'demolition') {
        challenge.fireCannon();
      }
    }
  }

  function handleClick(screenX, screenY) {
    audio.unlock();
    handleTappedKeys();
    const logical = renderer.screenToLogical(screenX, screenY);
    if (!logical) return;
    // Mode tabs across the top.
    if (logical.y >= 10 && logical.y <= 40 && logical.x >= 600 && logical.x < 600 + 4 * 118) {
      const index = Math.floor((logical.x - 600) / 118);
      switchMode(['sandbox', 'bridge', 'tower', 'demolition'][index]);
      return;
    }
    // Toolbar slots along the bottom.
    if (logical.y >= FIELD.toolbarY + 8 && logical.y <= FIELD.toolbarY + 64) {
      const slot = Math.floor((logical.x - 8) / 108);
      if (slot >= 0 && slot < PARTS.length) {
        world.selectPart(PARTS[slot]);
        world.setGrabEnabled(false);
        announce(`${PARTS[slot].name} selected — click in the yard to place it.`);
      }
      return;
    }
    if (screen === SCREEN_TITLE) { startGame(); return; }
    if (screen === SCREEN_WON || screen === SCREEN_LOST) { switchMode(challenge.mode); return; }
    if (paused) { paused = false; return; }
    const w = input.toWorld(screenX, screenY);
    if (world.tool === TOOL_PLACE) {
      if (world.selectedPart.id === 'rope') {
        announce(world.ropeClick(w.x, w.y));
      } else {
        world.placeAt(w.x, w.y);
      }
    } else if (world.tool === TOOL_JOINT) {
      announce(world.jointClick(w.x, w.y));
    } else if (world.tool === TOOL_DELETE) {
      if (!world.deleteAt(w.x, w.y)) announce('Nothing there to delete.');
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        paused = !paused;
        announce(paused ? 'Paused.' : 'Playing.');
      }
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_WON || screen === SCREEN_LOST) switchMode(challenge.mode);
      else if (paused) paused = false;
    }
    if (actions & ACTION_ROTATE) world.rotateGhost();
    if (actions & ACTION_UNDO) {
      if (world.undo()) announce('Undone.');
      else announce('Nothing to undo.');
    }
    if (actions & ACTION_CLEAR) {
      world.clearAll();
      challenge.resetTarget();
      announce('Yard cleared.');
    }
    if (actions & ACTION_GRAVITY) {
      const low = physics.toggleGravity();
      announce(low ? 'Low gravity — everything floats a little.' : 'Normal gravity.');
    }
    if (actions & ACTION_TEST) {
      if (challenge.mode === 'bridge') challenge.rollTestBall();
      else if (challenge.mode === 'demolition') challenge.fireCannon();
    }
    handleTappedKeys();
  }

  function step() {
    challenge.update(STEP);
    if (challenge.state === 'won' && !winAwarded && screen === SCREEN_PLAY) {
      winAwarded = true;
      world.addScore(CHALLENGES[challenge.mode].winPoints, `+${CHALLENGES[challenge.mode].winPoints} challenge complete`);
      audio.win();
      if (world.score > best) { best = world.score; saveBest(best); }
      screen = SCREEN_WON;
      announce(`Challenge complete! Score ${world.score}.`);
    } else if (challenge.state === 'lost' && screen === SCREEN_PLAY) {
      audio.fail();
      screen = SCREEN_LOST;
      announce(`Challenge failed. Score ${world.score}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (!paused && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        physics.step(STEP);
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    if (screen === SCREEN_TITLE) renderer.draw({ ...game, challenge }, SCREEN_TITLE);
    else if (screen === SCREEN_WON) renderer.draw(game, SCREEN_WON);
    else if (screen === SCREEN_LOST) renderer.draw(game, SCREEN_LOST);
    else renderer.draw(game, SCREEN_PLAY);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      paused = true;
      announce('Paused.');
    }
  });

  announce('Tumbleworks. Click or press Enter to start building.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

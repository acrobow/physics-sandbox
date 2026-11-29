// The three challenges and free play: what each mode sets up, how progress is
// measured live, and when it is won or lost. The world owns the bodies; this
// module only reads them and decides.
import { BRIDGE_GAP, CHALLENGES, DEMO_TARGET, TOWER_LINE_Y } from './config.js';
import { createPartBody, markTarget, partById } from './parts.js';

const { Bodies, Body } = window.Matter;

export function createChallenges(physics) {
  let mode = 'sandbox';
  let state = 'idle'; // idle | running | won | lost
  let message = CHALLENGES.sandbox.blurb;
  let progress = 0;
  let holdTime = 0;
  let ballsLeft = 0;
  let testBall = null;
  let testStarted = false;
  let targetHome = [];

  function setMode(next, world) {
    mode = next;
    state = 'idle';
    message = CHALLENGES[next].blurb;
    progress = 0;
    holdTime = 0;
    testBall = null;
    testStarted = false;
    targetHome = [];
    physics.setGapMode(next === 'bridge');
    physics.clearDynamic();
    if (world && world.resetBuild) world.resetBuild();
    if (next === 'demolition') buildDemolitionTarget(world);
    if (next === 'bridge') ballsLeft = 3;
    if (next === 'demolition') ballsLeft = 3;
  }

  function buildDemolitionTarget(world) {
    const red = { density: 0.0016, friction: 0.7, restitution: 0.05, label: 'crate' };
    const baseX = 980;
    const groundY = 620;
    const rows = [4, 3, 3, 2];
    let y = groundY - 27;
    let placed = 0;
    for (let r = 0; r < rows.length; r += 1) {
      const count = rows[r];
      const rowWidth = count * 54;
      for (let i = 0; i < count; i += 1) {
        const x = baseX - rowWidth / 2 + 27 + i * 54;
        const block = Bodies.rectangle(x, y, 54, 54, red);
        block.plugin = { partId: 'crate' };
        markTarget(block);
        physics.addBody(block);
        targetHome.push(block);
        placed += 1;
      }
      y -= 54;
    }
    void placed;
    void world;
  }

  /** Fire one cannonball from the left toward the demolition tower. */
  function fireCannon() {
    if (mode !== 'demolition' || ballsLeft <= 0) return false;
    ballsLeft -= 1;
    const ball = Bodies.circle(120, 480, 26, {
      density: 0.01, friction: 0.3, restitution: 0.2, label: 'cannonball',
    });
    ball.plugin = { partId: 'ball' };
    physics.addBody(ball);
    Body.setVelocity(ball, { x: 34, y: -6 });
    state = 'running';
    message = ballsLeft > 0 ? `${ballsLeft} cannonball${ballsLeft === 1 ? '' : 's'} left.` : 'Last ball away — watch the tower!';
    return true;
  }

  /** Release the bridge test ball on the left bank. */
  function rollTestBall() {
    if (mode !== 'bridge') return false;
    if (testBall) physics.removeBody(testBall);
    const ball = Bodies.circle(430, 480, 22, {
      density: 0.001, friction: 0.4, restitution: 0.3, label: 'ball',
    });
    ball.plugin = { partId: 'ball', testBall: true };
    physics.addBody(ball);
    Body.setVelocity(ball, { x: 12, y: 0 });
    testBall = ball;
    testStarted = true;
    state = 'running';
    message = 'Test ball rolling…';
    return true;
  }

  /** Tower height right now: how far the highest dynamic body rises above the ground. */
  function towerTopY(physics) {
    let top = 620;
    for (const body of physics.dynamicBodies()) {
      if (body.plugin?.testBall) continue;
      top = Math.min(top, body.bounds.min.y);
    }
    return top;
  }

  function update(dt) {
    if (mode === 'bridge') {
      if (testBall && testStarted) {
        if (testBall.position.x > BRIDGE_GAP.x1 + 60 && testBall.position.y > 560) {
          state = 'won';
          progress = 1;
          message = 'The ball crossed! Bridge holds — challenge complete.';
        } else if (testBall.position.y > 700 || testBall.position.x < 100) {
          state = 'lost';
          message = 'The ball fell into the gap. Reinforce the bridge and roll again.';
          testStarted = false;
        } else {
          progress = Math.min(1, Math.max(0, (testBall.position.x - 430) / (BRIDGE_GAP.x1 + 60 - 430)));
        }
      }
      return;
    }
    if (mode === 'tower') {
      const top = towerTopY(physics);
      progress = Math.min(1, Math.max(0, (620 - top) / (620 - TOWER_LINE_Y)));
      const aboveLine = top < TOWER_LINE_Y;
      const still = physics.dynamicBodies().every((b) => Math.abs(b.velocity.x) < 0.6 && Math.abs(b.velocity.y) < 0.6);
      if (aboveLine && still) {
        holdTime += dt;
        if (holdTime > 3) {
          state = 'won';
          message = `Tower held above the gold line for 3 seconds — ${Math.round(620 - top)} px tall!`;
        } else {
          state = 'running';
          message = `Holding… ${Math.max(0, 3 - holdTime).toFixed(1)}s to go.`;
        }
      } else {
        holdTime = 0;
        if (state !== 'won') {
          state = aboveLine ? 'running' : 'idle';
          message = aboveLine ? 'Above the line — now hold it still!' : CHALLENGES.tower.blurb;
        }
      }
      return;
    }
    if (mode === 'demolition') {
      let down = 0;
      for (const block of targetHome) {
        const moved = Math.hypot(block.position.x - block.plugin.homeX, block.position.y - block.plugin.homeY);
        const tipped = Math.abs(block.angle) > 0.5;
        if (moved > 60 || tipped || block.position.y > 640) down += 1;
      }
      progress = targetHome.length ? down / targetHome.length : 0;
      if (progress >= 0.7) {
        state = 'won';
        message = `Tower flattened — ${down} of ${targetHome.length} blocks down!`;
      } else if (ballsLeft === 0 && state === 'running') {
        const calm = physics.dynamicBodies().every((b) => Math.abs(b.velocity.x) < 0.5 && Math.abs(b.velocity.y) < 0.5);
        if (calm) {
          state = 'lost';
          message = `Out of cannonballs — only ${down} of ${targetHome.length} blocks down. Rebuild the target and try again.`;
        }
      }
      return;
    }
    state = 'idle';
  }

  function resetTarget() {
    if (mode === 'demolition') setMode('demolition');
    if (mode === 'bridge') { testStarted = false; if (testBall) { physics.removeBody(testBall); testBall = null; } state = 'idle'; message = CHALLENGES.bridge.blurb; }
  }

  return {
    setMode, update, fireCannon, rollTestBall, resetTarget, towerTopY,
    get mode() { return mode; },
    get state() { return state; },
    get message() { return message; },
    get progress() { return progress; },
    get ballsLeft() { return ballsLeft; },
    get targetCount() { return targetHome.length; },
    get testBall() { return testBall; },
  };
}

export function challengeInfo(mode) {
  return CHALLENGES[mode] || CHALLENGES.sandbox;
}

export function partForChallenge(partId) {
  return partById(partId);
}

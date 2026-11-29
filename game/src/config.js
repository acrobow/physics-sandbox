// Tumbleworks — every tuning number, colour and part definition in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. Matter.js does the physics;
// these numbers decide how each material feels.
export const FIELD = { width: 1280, height: 720, groundY: 620, toolbarY: 648 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Gravity strength (Matter y-scale) and the low-gravity toggle value. */
export const GRAVITY = { normal: 1, low: 0.35 };

export const CAMERA = { minZoom: 0.55, maxZoom: 1.8, defaultZoom: 1 };

/** Part catalogue, in toolbar order. Keys 1-0 select them. */
export const PARTS = [
  { id: 'wood', key: '1', name: 'Wood Beam', w: 120, h: 18, density: 0.0012, friction: 0.6, restitution: 0.05, color: '#b07a3e', dark: '#8a5c28', cost: 10 },
  { id: 'steel', key: '2', name: 'Steel Beam', w: 120, h: 14, density: 0.004, friction: 0.35, restitution: 0.05, color: '#9aa7b5', dark: '#6d7a88', cost: 25 },
  { id: 'wheel', key: '3', name: 'Wheel', w: 56, h: 56, density: 0.0015, friction: 0.9, restitution: 0.1, color: '#3d4450', dark: '#23272e', cost: 20 },
  { id: 'ball', key: '4', name: 'Ball', w: 44, h: 44, density: 0.001, friction: 0.4, restitution: 0.55, color: '#e2574c', dark: '#a83a32', cost: 10 },
  { id: 'crate', key: '5', name: 'Crate', w: 54, h: 54, density: 0.0016, friction: 0.7, restitution: 0.05, color: '#c99a4b', dark: '#9c7430', cost: 15 },
  { id: 'pad', key: '6', name: 'Bouncy Pad', w: 90, h: 16, density: 0.0006, friction: 0.2, restitution: 0.95, color: '#4fc3f7', dark: '#2b7ea6', cost: 20 },
  { id: 'rope', key: '7', name: 'Rope', w: 120, h: 10, density: 0.0004, friction: 0.5, restitution: 0, color: '#d8c49a', dark: '#a8946c', cost: 15 },
  { id: 'pin', key: '8', name: 'Pin / Anchor', w: 22, h: 22, density: 0, friction: 0.9, restitution: 0, color: '#f2c94c', dark: '#b8932a', cost: 5 },
  { id: 'barrel', key: '9', name: 'Boom Barrel', w: 46, h: 46, density: 0.0018, friction: 0.5, restitution: 0.1, color: '#7a4a2b', dark: '#542f1a', cost: 30 },
  { id: 'funnel', key: '0', name: 'Funnel', w: 90, h: 40, density: 0.001, friction: 0.4, restitution: 0.2, color: '#8e6fc0', dark: '#644a92', cost: 20 },
];

/** A joint snaps when its ends are stretched this far past its rest length. */
export const JOINT = { breakStretch: 1.45, maxJoints: 120, ropeLinks: 7 };

/** A barrel blows up when it is hit harder than this impact speed. */
export const BARREL = { impactSpeed: 9, blastRadius: 190, blastForce: 0.12 };

/** Challenge definitions: what counts as a win, and what it pays. */
export const CHALLENGES = {
  sandbox: { id: 'sandbox', name: 'Free Play', blurb: 'Build anything. No timer, no fail state — just tumble.' },
  bridge: { id: 'bridge', name: 'Bridge', blurb: 'Span the gap, then roll the test ball across.', goal: 'Get the ball to the far bank.', winPoints: 500 },
  tower: { id: 'tower', name: 'Tower', blurb: 'Build the tallest tower that stands still for 3 seconds.', goal: 'Top above the gold line and hold it.', winPoints: 400 },
  demolition: { id: 'demolition', name: 'Demolition', blurb: 'Three cannonballs. Knock the red tower flat.', goal: 'Knock down 70% of the red blocks.', winPoints: 450 },
};

/** Bridge gap (world x range with no ground) and the tower win height line. */
export const BRIDGE_GAP = { x0: 540, x1: 760 };
export const TOWER_LINE_Y = 210;
export const DEMO_TARGET = { x0: 880, x1: 1180, blocks: 12 };

export const PALETTE = {
  skyTop: '#7ec8f2', skyMid: '#bfe6f7', skyLow: '#f6e8c8',
  hillFar: '#8fbf7a', hillNear: '#6aa85e',
  ground: '#7d5a38', groundTop: '#9c7448', groundDark: '#5d4126',
  gap: '#4a6b8a',
  panel: 'rgba(20,28,40,0.88)', panelEdge: '#3a4a5e',
  text: '#f2f5f8', muted: '#aeb9c6', gold: '#f2c94c',
  stress: '#ff3b30', ok: '#58d68d', danger: '#e2574c',
  title: '#22303f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where best scores are kept between visits (this browser only). */
export const BEST_KEY = 'tumbleworks.best.v1';
export const SCORE_KEY = 'tumbleworks.score.v1';

/** Points paid per placed part, per snapped joint, per barrel popped. */
export const SCORE = { place: 5, joint: 15, barrel: 40, winBonus: 0 };

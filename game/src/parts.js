// Part factory: turns a catalogue entry (config.js) into a Matter body with
// the right shape, weight and bounce, and remembers what kind of part it is
// so the renderer can texture it and the challenges can count it.
import { PARTS } from './config.js';

const { Bodies, Body } = window.Matter;

export function partById(id) {
  return PARTS.find((p) => p.id === id) || PARTS[0];
}

/** Snap a placement point to the 10 px grid so structures line up cleanly. */
export function snapToGrid(value) {
  return Math.round(value / 10) * 10;
}

/** Build the Matter body for a part at (x, y) with the given angle (radians). */
export function createPartBody(part, x, y, angle) {
  const opts = {
    density: part.density, friction: part.friction, restitution: part.restitution,
    angle, label: part.id,
  };
  let body;
  if (part.id === 'wheel' || part.id === 'ball') {
    body = Bodies.circle(x, y, part.w / 2, opts);
  } else if (part.id === 'funnel') {
    // A funnel is a shallow open tray: two angled walls joined as one body.
    const left = Bodies.rectangle(x - 28, y - 6, 62, 10, { angle: 0.5 });
    const right = Bodies.rectangle(x + 28, y - 6, 62, 10, { angle: -0.5 });
    const base = Bodies.rectangle(x, y + 14, 34, 10, {});
    body = Body.create({ parts: [left, right, base], ...opts });
  } else if (part.id === 'pin') {
    // An anchor never collides — it only holds joints, so it must never shove a beam.
    body = Bodies.circle(x, y, 11, { ...opts, isStatic: true, collisionFilter: { group: 0, category: 0x0, mask: 0x0 } });
  } else if (part.id === 'rope') {
    body = Bodies.rectangle(x, y, part.w, part.h, opts);
  } else {
    body = Bodies.rectangle(x, y, part.w, part.h, opts);
  }
  body.plugin = body.plugin || {};
  body.plugin.partId = part.id;
  body.plugin.bornAt = 0;
  return body;
}

/** A short human label for a body, used by the status line and the ghost preview. */
export function describeBody(body) {
  const part = partById(body.plugin?.partId || body.label);
  return part.name;
}

/** True when the body is one of the demolition target blocks. */
export function isTargetBlock(body) {
  return body.plugin?.target === true;
}

/** Mark a body as a demolition target (painted red, counted by the challenge). */
export function markTarget(body) {
  body.plugin = body.plugin || {};
  body.plugin.target = true;
  body.plugin.homeX = body.position.x;
  body.plugin.homeY = body.position.y;
}

// Joints: pin constraints between two parts, and ropes made of a chain of
// small linked bodies. A pin holds two parts together at a point; a rope hangs
// loose and can swing a load. Both snap in physics.js when overstretched.
import { JOINT } from './config.js';

const { Bodies, Body, Composite, Constraint } = window.Matter;

/** A stiff pin joint between bodyA and bodyB at their shared anchor point. */
export function createPinJoint(physics, bodyA, bodyB, point) {
  const constraint = Constraint.create({
    bodyA, bodyB,
    pointA: { x: point.x - bodyA.position.x, y: point.y - bodyA.position.y },
    pointB: { x: point.x - bodyB.position.x, y: point.y - bodyB.position.y },
    length: 0, stiffness: 1, damping: 0.05,
  });
  constraint.plugin = { kind: 'pin' };
  return physics.addJoint(constraint);
}

/** A rope from `anchorBody` (or a fixed point) to `body`, built as a chain. */
export function createRope(physics, fromBody, fromPoint, toBody, segments = JOINT.ropeLinks) {
  const group = Body.nextGroup(true);
  const links = [];
  const dx = (toBody.position.x - fromPoint.x) / segments;
  const dy = (toBody.position.y - fromPoint.y) / segments;
  let previous = fromBody;
  let previousPoint = fromPoint;
  for (let i = 1; i <= segments; i += 1) {
    const link = Bodies.circle(fromPoint.x + dx * i, fromPoint.y + dy * i, 5, {
      collisionFilter: { group }, density: 0.0004, friction: 0.4, label: 'rope-link',
    });
    link.plugin = { partId: 'rope' };
    physics.addBody(link);
    links.push(link);
    const constraint = Constraint.create({
      bodyA: previous, bodyB: link,
      pointA: previous === fromBody ? { x: previousPoint.x - previous.position.x, y: previousPoint.y - previous.position.y } : { x: 0, y: 0 },
      pointB: { x: 0, y: 0 },
      length: Math.hypot(dx, dy), stiffness: 1, damping: 0.02,
    });
    constraint.plugin = { kind: 'rope' };
    physics.addJoint(constraint);
    previous = link;
  }
  const end = Constraint.create({
    bodyA: previous, bodyB: toBody,
    pointA: { x: 0, y: 0 },
    pointB: { x: toBody.position.x - previous.position.x, y: toBody.position.y - previous.position.y },
    length: 6, stiffness: 1, damping: 0.02,
  });
  end.plugin = { kind: 'rope' };
  physics.addJoint(end);
  return links;
}

/** The nearest body to a point within `radius`, or null. */
export function bodyAtPoint(bodies, x, y, radius = 40) {
  let best = null;
  let bestDist = radius;
  for (const body of bodies) {
    const dist = Math.hypot(body.position.x - x, body.position.y - y);
    if (dist < bestDist) { bestDist = dist; best = body; }
  }
  return best;
}

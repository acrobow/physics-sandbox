// The physics engine wrapper: owns the Matter engine, the static ground and
// walls, joint snapping under excess force, barrel explosions, impact sounds
// and the dust/impact particles the renderer draws. Everything the game
// simulates lives here; parts.js only describes what a part is made of.
import { BARREL, FIELD, GRAVITY, JOINT } from './config.js';

const { Engine, Bodies, Body, Composite, Constraint, Events, Vector } = window.Matter;

export function createPhysics(audio, onEvent) {
  const engine = Engine.create({ enableSleeping: false });
  engine.gravity.y = GRAVITY.normal;
  const world = engine.world;
  const particles = [];
  const joints = [];
  let gravityLow = false;
  let time = 0;

  const groundLeft = Bodies.rectangle(270, FIELD.groundY + 30, 540, 60, { isStatic: true, friction: 0.9, label: 'ground' });
  const groundRight = Bodies.rectangle(1010, FIELD.groundY + 30, 540, 60, { isStatic: true, friction: 0.9, label: 'ground' });
  const wallLeft = Bodies.rectangle(-30, 360, 60, 900, { isStatic: true, label: 'wall' });
  const wallRight = Bodies.rectangle(1310, 360, 60, 900, { isStatic: true, label: 'wall' });
  const ceiling = Bodies.rectangle(640, -40, 1400, 60, { isStatic: true, label: 'wall' });
  // The bridge challenge removes the middle ground; sandbox keeps a full floor.
  const groundMiddle = Bodies.rectangle(650, FIELD.groundY + 30, 220, 60, { isStatic: true, friction: 0.9, label: 'ground' });
  Composite.add(world, [groundLeft, groundRight, wallLeft, wallRight, ceiling, groundMiddle]);
  const staticBodies = [groundLeft, groundRight, wallLeft, wallRight, ceiling, groundMiddle];

  function setGapMode(hasGap) {
    groundMiddle.isSensor = hasGap;
    // A sensor ground is invisible to collisions but stays in the world so the
    // mode can flip back without rebuilding the engine.
    groundMiddle.collisionFilter.mask = hasGap ? 0 : 0xffffffff;
  }

  function toggleGravity() {
    gravityLow = !gravityLow;
    engine.gravity.y = gravityLow ? GRAVITY.low : GRAVITY.normal;
    return gravityLow;
  }

  function addBody(body) {
    Composite.add(world, body);
    return body;
  }

  function removeBody(body) {
    Composite.remove(world, body);
    for (let i = joints.length - 1; i >= 0; i -= 1) {
      if (joints[i].bodyA === body || joints[i].bodyB === body) removeJoint(joints[i]);
    }
  }

  function addJoint(constraint) {
    if (joints.length >= JOINT.maxJoints) return null;
    Composite.add(world, constraint);
    joints.push(constraint);
    return constraint;
  }

  function removeJoint(constraint) {
    Composite.remove(world, constraint);
    const index = joints.indexOf(constraint);
    if (index !== -1) joints.splice(index, 1);
  }

  /** World position of a constraint's anchor point on a body. */
  function anchorPoint(body, point) {
    const p = point || { x: 0, y: 0 };
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    return { x: body.position.x + p.x * c - p.y * s, y: body.position.y + p.x * s + p.y * c };
  }

  /** How stretched a joint is right now (1 = at rest, above 1 = pulled apart).
   * Measured between the constraint's anchor points, not the body centres —
   * a pin joint holds two parts at one shared point, so its centres are far
   * apart even at rest. Pins break when their anchors pull apart; ropes and
   * links break when they stretch past their rest length. */
  function jointStretch(constraint) {
    if (!constraint.bodyA || !constraint.bodyB) return 1;
    const a = anchorPoint(constraint.bodyA, constraint.pointA);
    const b = anchorPoint(constraint.bodyB, constraint.pointB);
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const rest = constraint.length || 0;
    if (rest <= 0) return 1 + dist / 60;
    return dist / Math.max(1, rest);
  }

  function burst(x, y, count, color, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const v = (0.3 + Math.random() * 0.7) * speed;
      particles.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - speed * 0.25,
        life: 0.5 + Math.random() * 0.5, maxLife: 1, size: 2 + Math.random() * 4, color,
      });
    }
  }

  function explodeBarrel(body) {
    const { x, y } = body.position;
    burst(x, y, 42, '#ff7a2a', 9);
    burst(x, y, 26, '#3a3a3a', 6);
    burst(x, y, 14, '#f2c94c', 11);
    audio.boom();
    onEvent({ type: 'barrel', x, y });
    const bodies = Composite.allBodies(world);
    for (const other of bodies) {
      if (other === body || other.isStatic) continue;
      const dx = other.position.x - x;
      const dy = other.position.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist < BARREL.blastRadius && dist > 1) {
        const force = BARREL.blastForce * (1 - dist / BARREL.blastRadius);
        Body.applyForce(other, other.position, { x: (dx / dist) * force, y: (dy / dist) * force - force * 0.5 });
      }
    }
    removeBody(body);
  }

  // Collisions: hard hits thud and puff dust; barrels hit hard enough explode.
  Events.on(engine, 'collisionStart', (event) => {
    for (const pair of event.pairs) {
      const speed = Math.hypot(pair.collision.depth * 2, 0) + Math.abs(pair.bodyA.velocity.x - pair.bodyB.velocity.x) + Math.abs(pair.bodyA.velocity.y - pair.bodyB.velocity.y);
      const impact = Math.abs(pair.bodyA.velocity.y - pair.bodyB.velocity.y) + Math.abs(pair.bodyA.velocity.x - pair.bodyB.velocity.x);
      if (impact > 3) {
        const point = pair.collision.supports[0] || pair.bodyA.position;
        burst(point.x, point.y, Math.min(10, Math.floor(impact)), '#c9b18a', 2.5);
        audio.thud(Math.min(1, impact / 14));
      }
      for (const body of [pair.bodyA, pair.bodyB]) {
        if (body.label === 'barrel' && impact > BARREL.impactSpeed) explodeBarrel(body);
      }
    }
  });

  /** Advance the simulation one fixed step, snap overstretched joints, age particles. */
  function step(dt) {
    time += dt;
    Engine.update(engine, dt * 1000);
    for (let i = joints.length - 1; i >= 0; i -= 1) {
      const joint = joints[i];
      const stretch = jointStretch(joint);
      joint.plugin = joint.plugin || {};
      joint.plugin.stress = Math.max(0, Math.min(1, (stretch - 1) / (JOINT.breakStretch - 1)));
      if (stretch > JOINT.breakStretch) {
        const mid = {
          x: (joint.bodyA.position.x + joint.bodyB.position.x) / 2,
          y: (joint.bodyA.position.y + joint.bodyB.position.y) / 2,
        };
        burst(mid.x, mid.y, 8, '#f2c94c', 3);
        audio.snap();
        onEvent({ type: 'jointSnap', x: mid.x, y: mid.y });
        removeJoint(joint);
      }
    }
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function dynamicBodies() {
    return Composite.allBodies(world).filter((b) => !b.isStatic && !b.isSensor);
  }

  function clearDynamic() {
    for (const body of dynamicBodies()) Composite.remove(world, body);
    for (let i = joints.length - 1; i >= 0; i -= 1) removeJoint(joints[i]);
    particles.length = 0;
  }

  return {
    engine, world, particles, joints, staticBodies,
    setGapMode, toggleGravity, addBody, removeBody, addJoint, removeJoint,
    jointStretch, explodeBarrel, burst, step, dynamicBodies, clearDynamic,
    isGravityLow: () => gravityLow,
    time: () => time,
  };
}

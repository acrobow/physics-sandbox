// The world: the player's build. Owns the list of placed parts and joints,
// the undo stack, the score, and the pointer verbs — place, grab, joint,
// delete — that the main loop calls. Physics only simulates; this decides
// what the player is allowed to build.
import { PARTS, SCORE } from './config.js';
import { createPartBody, partById, snapToGrid } from './parts.js';
import { bodyAtPoint, createPinJoint, createRope } from './joints.js';
import { TOOL_DELETE, TOOL_GRAB, TOOL_JOINT, TOOL_PLACE } from './input.js';

const { Body, Composite, MouseConstraint, Mouse } = window.Matter;

export function createWorld(physics, audio, onScore) {
  const placed = []; // { body, partId }
  const undoStack = [];
  let score = 0;
  let selectedPart = PARTS[0];
  let tool = TOOL_PLACE;
  let ghostAngle = 0;
  let jointFirst = null;
  let mouseConstraint = null;

  function snapshot() {
    return placed.map((p) => ({
      partId: p.partId, x: p.body.position.x, y: p.body.position.y, angle: p.body.angle,
      target: !!p.body.plugin?.target,
    }));
  }

  function pushUndo() {
    undoStack.push(snapshot());
    if (undoStack.length > 40) undoStack.shift();
  }

  function restore(list) {
    for (const p of [...placed]) physics.removeBody(p.body);
    placed.length = 0;
    for (const item of list) {
      const part = partById(item.partId);
      const body = createPartBody(part, item.x, item.y, item.angle);
      if (item.target) { body.plugin.target = true; body.plugin.homeX = item.x; body.plugin.homeY = item.y; }
      physics.addBody(body);
      placed.push({ body, partId: item.partId });
    }
  }

  function undo() {
    const previous = undoStack.pop();
    if (!previous) return false;
    restore(previous);
    return true;
  }

  function clearAll() {
    pushUndo();
    physics.clearDynamic();
    placed.length = 0;
    jointFirst = null;
  }

  /** Place the selected part at a world point (grid-snapped, ghost angle). */
  function placeAt(x, y) {
    pushUndo();
    const part = selectedPart;
    const body = createPartBody(part, snapToGrid(x), snapToGrid(y), ghostAngle);
    physics.addBody(body);
    placed.push({ body, partId: part.id });
    score += SCORE.place;
    onScore(score, `+${SCORE.place} ${part.name}`);
    audio.pop();
    physics.burst(body.position.x, body.position.y, 6, '#ffffff', 2);
    return body;
  }

  function deleteAt(x, y) {
    const body = bodyAtPoint(physics.dynamicBodies(), x, y, 60);
    if (!body) return false;
    pushUndo();
    physics.removeBody(body);
    const index = placed.findIndex((p) => p.body === body);
    if (index !== -1) placed.splice(index, 1);
    audio.pop();
    return true;
  }

  /** Joint tool: first click picks a part, second click pins it to the first. */
  function jointClick(x, y) {
    const body = bodyAtPoint(physics.dynamicBodies(), x, y, 70);
    if (!body) { jointFirst = null; return 'click a part to start a joint'; }
    if (!jointFirst) {
      jointFirst = body;
      return 'first part picked — now click the part to join it to';
    }
    if (jointFirst === body) { jointFirst = null; return 'a part cannot joint to itself'; }
    const mid = { x: (jointFirst.position.x + body.position.x) / 2, y: (jointFirst.position.y + body.position.y) / 2 };
    const joint = createPinJoint(physics, jointFirst, body, mid);
    jointFirst = null;
    if (!joint) return 'too many joints — delete some first';
    score += SCORE.joint;
    onScore(score, `+${SCORE.joint} joint`);
    audio.pop();
    return 'joint pinned — pull it hard and it will snap';
  }

  /** Rope tool (part 7): click a part to hang a rope from it to the next click. */
  function ropeClick(x, y) {
    const body = bodyAtPoint(physics.dynamicBodies(), x, y, 70);
    if (!body) return 'click a part to hang a rope from it';
    if (!jointFirst) { jointFirst = body; return 'rope start picked — click the part to hang'; }
    createRope(physics, jointFirst, { x: jointFirst.position.x, y: jointFirst.position.y }, body);
    jointFirst = null;
    score += SCORE.joint;
    onScore(score, `+${SCORE.joint} rope`);
    audio.pop();
    return 'rope hung';
  }

  function selectPart(part) {
    selectedPart = part;
    tool = TOOL_PLACE;
    jointFirst = null;
  }

  function selectTool(next) {
    tool = next;
    jointFirst = null;
  }

  function rotateGhost() {
    ghostAngle += Math.PI / 12;
    if (ghostAngle >= Math.PI) ghostAngle -= Math.PI;
  }

  /** Attach a Matter mouse constraint so the grab tool can drag bodies. */
  function attachMouse(canvas) {
    const mouse = Mouse.create(canvas);
    mouseConstraint = MouseConstraint.create(physics.engine, {
      mouse, constraint: { stiffness: 0.2, render: { visible: false } },
    });
  }

  let grabAttached = false;
  /** Only the grab tool drags bodies; otherwise the mouse places and joints. */
  function setGrabEnabled(enabled) {
    if (enabled === grabAttached || !mouseConstraint) return;
    grabAttached = enabled;
    if (enabled) Composite.add(physics.world, mouseConstraint);
    else Composite.remove(physics.world, mouseConstraint);
  }

  /** Forget the current build (used when switching challenge mode). */
  function resetBuild() {
    placed.length = 0;
    undoStack.length = 0;
    jointFirst = null;
  }

  function bodyUnder(x, y) {
    return bodyAtPoint(physics.dynamicBodies(), x, y, 70);
  }

  return {
    placed, undoStack,
    placeAt, deleteAt, jointClick, ropeClick, undo, clearAll, restore, snapshot,
    selectPart, selectTool, rotateGhost, attachMouse, setGrabEnabled, resetBuild, bodyUnder,
    addScore: (points, why) => { score += points; onScore(score, why); },
    get score() { return score; },
    set score(value) { score = value; },
    get selectedPart() { return selectedPart; },
    get tool() { return tool; },
    get ghostAngle() { return ghostAngle; },
    get jointFirst() { return jointFirst; },
    get mouseConstraint() { return mouseConstraint; },
  };
}

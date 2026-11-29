// Keyboard + mouse input, the camera, and the ghost preview.
// The canvas owns every pointer event; keys 1-0 pick a part, V/J/X pick a tool,
// R rotates the ghost, Space pauses, C clears, G toggles gravity, Z undoes,
// M mutes, Esc returns to the title. The camera pans with the middle mouse
// button or arrow keys and zooms with the wheel, centred on the pointer.
import { CAMERA, FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CLEAR = 4;
export const ACTION_UNDO = 8;
export const ACTION_GRAVITY = 16;
export const ACTION_ROTATE = 32;
export const ACTION_MUTE = 64;
export const ACTION_TEST = 128;

export const TOOL_PLACE = 'place';
export const TOOL_GRAB = 'grab';
export const TOOL_JOINT = 'joint';
export const TOOL_DELETE = 'delete';

export function createInput(canvas) {
  let actions = 0;
  const keys = new Set();
  const tapped = new Set();
  const mouse = { x: 0, y: 0, down: false, button: 0, moved: false };
  const drag = { active: false, startX: 0, startY: 0, panning: false, moved: false };
  const camera = { x: 0, y: 0, zoom: CAMERA.defaultZoom };
  let clickHandler = null;
  /** Register a handler called on a real click (press + release close together). */
  function onClick(handler) {
    clickHandler = handler;
  }

  function canvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  /** Convert a screen point to world coordinates through the camera. */
  function toWorld(sx, sy) {
    const rect = canvas.getBoundingClientRect();
    const cx = FIELD.width / 2;
    const cy = FIELD.height / 2;
    return {
      x: (sx - rect.width / 2) / camera.zoom + cx + camera.x,
      y: (sy - rect.height / 2) / camera.zoom + cy + camera.y,
    };
  }

  function toScreen(wx, wy) {
    const rect = canvas.getBoundingClientRect();
    const cx = FIELD.width / 2;
    const cy = FIELD.height / 2;
    return {
      x: (wx - cx - camera.x) * camera.zoom + rect.width / 2,
      y: (wy - cy - camera.y) * camera.zoom + rect.height / 2,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const p = canvasPoint(event.clientX, event.clientY);
    mouse.x = p.x; mouse.y = p.y; mouse.down = true; mouse.button = event.button; mouse.moved = false;
    drag.active = true; drag.startX = p.x; drag.startY = p.y;
    drag.panning = event.button === 1 || event.button === 2;
    drag.moved = false;
    canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
  });

  canvas.addEventListener('pointermove', (event) => {
    const p = canvasPoint(event.clientX, event.clientY);
    if (Math.abs(p.x - mouse.x) > 1 || Math.abs(p.y - mouse.y) > 1) mouse.moved = true;
    mouse.x = p.x; mouse.y = p.y;
    if (drag.active && drag.panning) {
      camera.x -= (p.x - drag.startX) / camera.zoom;
      camera.y -= (p.y - drag.startY) / camera.zoom;
      drag.startX = p.x; drag.startY = p.y; drag.moved = true;
    }
  });

  canvas.addEventListener('pointerup', (event) => {
    const p = canvasPoint(event.clientX, event.clientY);
    mouse.x = p.x; mouse.y = p.y; mouse.down = false;
    const wasClick = !drag.panning && Math.hypot(p.x - drag.startX, p.y - drag.startY) < 8;
    drag.active = false; drag.panning = false;
    event.preventDefault();
    if (wasClick && clickHandler) clickHandler(p.x, p.y);
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    wheelDelta += event.deltaY;
    const before = toWorld(mouse.x, mouse.y);
    const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
    camera.zoom = Math.min(CAMERA.maxZoom, Math.max(CAMERA.minZoom, camera.zoom * factor));
    const after = toWorld(mouse.x, mouse.y);
    camera.x += before.x - after.x;
    camera.y += before.y - after.y;
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    tapped.add(event.key.toLowerCase());
    if (event.code === 'Space') { actions |= ACTION_PAUSE; event.preventDefault(); }
    if (event.key === 'Enter') actions |= ACTION_CONFIRM;
    if (event.key.toLowerCase() === 'c') actions |= ACTION_CLEAR;
    if (event.key.toLowerCase() === 'z') actions |= ACTION_UNDO;
    if (event.key.toLowerCase() === 'g') actions |= ACTION_GRAVITY;
    if (event.key.toLowerCase() === 'r') actions |= ACTION_ROTATE;
    if (event.key.toLowerCase() === 'm') actions |= ACTION_MUTE;
    if (event.key.toLowerCase() === 't') actions |= ACTION_TEST;
    if (event.key === 'ArrowLeft') camera.x -= 40;
    if (event.key === 'ArrowRight') camera.x += 40;
    if (event.key === 'ArrowUp') camera.y -= 40;
    if (event.key === 'ArrowDown') camera.y += 40;
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

  /** One-shot actions since the last call (Space, Enter, C, Z, G, R, M, T). */
  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  function takeWheel() {
    const taken = wheelDelta;
    wheelDelta = 0;
    return taken;
  }

  /** Keys tapped since the last call — quick taps survive between frames. */
  function takeTapped() {
    const taken = [...tapped];
    tapped.clear();
    return taken;
  }

  function resetCamera() {
    camera.x = 0; camera.y = 0; camera.zoom = CAMERA.defaultZoom;
  }

  return {
    mouse, drag, camera, keys,
    toWorld, toScreen, takeActions, takeWheel, resetCamera, onClick, takeTapped,
    worldMouse: () => toWorld(mouse.x, mouse.y),
  };
}

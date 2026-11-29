// The renderer: draws the whole scene on one canvas — sky, hills, ground,
// textured parts, stress glow on strained joints, particles, the build
// toolbar, the HUD and the title / pause / win / lose screens. Nothing here
// simulates; it only paints what the world and physics already hold.
import { BRIDGE_GAP, CHALLENGES, FIELD, PALETTE, PARTS, TOWER_LINE_Y } from './config.js';
import { challengeInfo } from './challenges.js';
import { TOOL_DELETE, TOOL_GRAB, TOOL_JOINT, TOOL_PLACE } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';

const MODES = ['sandbox', 'bridge', 'tower', 'demolition'];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w === width && h === height && canvas.width > 0) return;
    width = w;
    height = h;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scale = Math.min(width / FIELD.width, height / FIELD.height);
    offsetX = (width - FIELD.width * scale) / 2;
    offsetY = (height - FIELD.height * scale) / 2;
  }

  window.addEventListener('resize', resize);
  resize();

  function drawSky() {
    const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.55, PALETTE.skyMid);
    gradient.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [cx, cy, s] of [[220, 110, 1], [640, 70, 1.3], [1020, 140, 0.9], [420, 180, 0.7]]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 40 * s, cy + 8, 46 * s, 16 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.quadraticCurveTo(320, 470, 640, 545);
    ctx.quadraticCurveTo(960, 620, 1280, 520);
    ctx.lineTo(1280, 720); ctx.lineTo(0, 720);
    ctx.fill();
  }

  function drawGround(gapMode) {
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let x = 20; x < FIELD.width; x += 90) {
      ctx.fillRect(x, FIELD.groundY + 26, 46, 5);
      ctx.fillRect(x + 30, FIELD.groundY + 52, 30, 5);
    }
    if (gapMode) {
      ctx.fillStyle = PALETTE.gap;
      ctx.fillRect(BRIDGE_GAP.x0, FIELD.groundY, BRIDGE_GAP.x1 - BRIDGE_GAP.x0, FIELD.height - FIELD.groundY);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      for (let y = FIELD.groundY + 14; y < FIELD.height; y += 22) {
        ctx.fillRect(BRIDGE_GAP.x0 + 20, y, 26, 3);
        ctx.fillRect(BRIDGE_GAP.x1 - 46, y + 10, 26, 3);
      }
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 15px ' + 'system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('THE GAP', (BRIDGE_GAP.x0 + BRIDGE_GAP.x1) / 2, FIELD.groundY + 60);
    }
  }

  function drawWoodGrain(x, y, w, h, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = 'rgba(90,55,20,0.55)';
    ctx.lineWidth = 1.5;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 6, (i * h) / 3);
      ctx.bezierCurveTo(-w / 6, (i * h) / 3 + 3, w / 6, (i * h) / 3 - 3, w / 2 - 6, (i * h) / 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBody(body) {
    const partId = body.plugin?.partId || body.label;
    const part = PARTS.find((p) => p.id === partId);
    const color = body.plugin?.target ? '#d94f3d' : (part ? part.color : '#888888');
    const dark = body.plugin?.target ? '#a83a2c' : (part ? part.dark : '#555555');
    const { x, y } = body.position;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(body.angle);
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    if (partId === 'wheel' || partId === 'ball' || partId === 'pin') {
      const r = body.circleRadius || 22;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = dark; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r - 2, 0, Math.PI * 2); ctx.stroke();
      if (partId === 'wheel') {
        ctx.strokeStyle = '#e8ecf0'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 4; i += 1) {
          const a = (i * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45);
          ctx.lineTo(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3));
          ctx.stroke();
        }
      } else if (partId === 'ball') {
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.35, r * 0.22, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#f2c94c';
        ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (partId === 'funnel') {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-45, -18); ctx.lineTo(45, -18); ctx.lineTo(16, 16); ctx.lineTo(-16, 16); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
    } else if (partId === 'rope-link') {
      ctx.fillStyle = '#d8c49a';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    } else {
      const w = part ? part.w : 60;
      const h = part ? part.h : 20;
      ctx.fillStyle = color;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = dark; ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      if (partId === 'wood' || partId === 'crate') drawWoodGrain(0, 0, w, h, 0);
      if (partId === 'steel') {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
        for (let i = -2; i <= 2; i += 1) {
          ctx.beginPath(); ctx.moveTo(-w / 2 + 4, (i * h) / 5); ctx.lineTo(w / 2 - 4, (i * h) / 5); ctx.stroke();
        }
      }
      if (partId === 'pad') {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(-w / 2 + 6, -h / 2 + 3, w - 12, 4);
      }
      if (partId === 'barrel') {
        ctx.fillStyle = '#f2c94c';
        ctx.font = 'bold 20px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('!', 0, 1);
      }
      if (body.plugin?.target) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('TARGET', 0, 0);
      }
    }
    ctx.restore();
  }

  function drawJoints(joints, jointStretch) {
    for (const joint of joints) {
      if (!joint.bodyA || !joint.bodyB) continue;
      const a = joint.bodyA.position;
      const b = joint.bodyB.position;
      const stretch = jointStretch(joint);
      const stress = joint.plugin?.stress || 0;
      ctx.save();
      ctx.strokeStyle = joint.plugin?.kind === 'rope' ? '#c9b184' : (stress > 0.5 ? PALETTE.stress : '#f2c94c');
      ctx.lineWidth = joint.plugin?.kind === 'rope' ? 2 : 3;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.fillStyle = '#f2c94c';
      ctx.beginPath(); ctx.arc(a.x, a.y, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill();
      // Stress glow: only a joint near breaking flares, at the joint itself.
      if (stress > 0.5) {
        ctx.save();
        ctx.globalAlpha = (stress - 0.5) * 1.4;
        ctx.strokeStyle = PALETTE.stress;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc((a.x + b.x) / 2, (a.y + b.y) / 2, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      void stretch;
      ctx.restore();
    }
  }

  function drawParticles(particles) {
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawGhost(world, mouseWorld, paused) {
    if (world.tool !== TOOL_PLACE || paused) return;
    const part = world.selectedPart;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(Math.round(mouseWorld.x / 10) * 10, Math.round(mouseWorld.y / 10) * 10);
    ctx.rotate(world.ghostAngle);
    ctx.fillStyle = part.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    if (part.id === 'wheel' || part.id === 'ball') {
      ctx.beginPath(); ctx.arc(0, 0, part.w / 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillRect(-part.w / 2, -part.h / 2, part.w, part.h);
      ctx.strokeRect(-part.w / 2, -part.h / 2, part.w, part.h);
    }
    ctx.restore();
    if (world.jointFirst) {
      ctx.save();
      ctx.strokeStyle = '#f2c94c'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(world.jointFirst.position.x, world.jointFirst.position.y);
      ctx.lineTo(mouseWorld.x, mouseWorld.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawToolbar(world, mode) {
    const barY = FIELD.toolbarY;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, barY, FIELD.width, FIELD.height - barY);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, barY, FIELD.width, 2);
    const slotW = 108;
    for (let i = 0; i < PARTS.length; i += 1) {
      const part = PARTS[i];
      const x = 8 + i * slotW;
      const selected = world.tool === TOOL_PLACE && world.selectedPart.id === part.id;
      ctx.fillStyle = selected ? '#3d5a78' : '#2a3546';
      roundedRect(x, barY + 8, slotW - 8, 56, 8);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.gold : PALETTE.panelEdge;
      ctx.lineWidth = selected ? 2.5 : 1;
      ctx.stroke();
      ctx.fillStyle = part.color;
      if (part.id === 'wheel' || part.id === 'ball') {
        ctx.beginPath(); ctx.arc(x + 20, barY + 36, 11, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillRect(x + 8, barY + 28, 26, 14);
      }
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(part.key, x + 8, barY + 22);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(part.name, x + 40, barY + 32);
      ctx.fillText(`$${part.cost}`, x + 40, barY + 48);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`Tool: ${world.tool}`, 1096, barY + 22);
    ctx.fillText('V grab · J joint · X del', 1096, barY + 42);
    ctx.fillText('R rotate · Space pause', 1096, barY + 58);
    void mode;
  }

  function drawHud(game) {
    const info = challengeInfo(game.challenge.mode);
    ctx.fillStyle = PALETTE.panel;
    roundedRect(10, 10, 560, 44, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('TUMBLEWORKS', 24, 38);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(info.name.toUpperCase(), 210, 38);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`Score ${game.score}   Best ${game.best}`, FIELD.width - 16, 28);
    ctx.textAlign = 'left';
    // Challenge message on its own dark pill under the title bar, so it never
    // collides with the score or the mode tabs.
    ctx.fillStyle = PALETTE.panel;
    ctx.font = '13px system-ui, sans-serif';
    const msgWidth = Math.min(760, ctx.measureText(game.challenge.message).width + 28);
    roundedRect(10, 60, msgWidth, 26, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(game.challenge.message, 22, 78);
    if (game.challenge.mode === 'tower') {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(0, TOWER_LINE_Y); ctx.lineTo(FIELD.width, TOWER_LINE_Y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText('GOLD LINE — build above it and hold 3s', 16, TOWER_LINE_Y - 8);
      const top = game.challenge.towerTopY(game.physics);
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(`Tower height: ${Math.max(0, Math.round(620 - top))} px`, 16, TOWER_LINE_Y + 22);
    }
    if (game.challenge.mode === 'bridge' || game.challenge.mode === 'demolition') {
      ctx.fillStyle = PALETTE.panel;
      roundedRect(FIELD.width - 260, 60, 244, 30, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 13px system-ui, sans-serif';
      const label = game.challenge.mode === 'bridge' ? 'Press T to roll the test ball' : `${game.challenge.ballsLeft} cannonball${game.challenge.ballsLeft === 1 ? '' : 's'} — press F to fire`;
      ctx.fillText(label, FIELD.width - 248, 80);
    }
    if (game.challenge.progress > 0 && game.challenge.mode !== 'sandbox') {
      ctx.fillStyle = 'rgba(20,28,40,0.7)';
      roundedRect(10, 92, 240, 16, 8);
      ctx.fill();
      ctx.fillStyle = game.challenge.state === 'won' ? PALETTE.ok : PALETTE.gold;
      roundedRect(12, 94, 236 * game.challenge.progress, 12, 6);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(game.statusLine, 16, FIELD.toolbarY - 8);
    if (game.paused) {
      ctx.fillStyle = 'rgba(10,16,24,0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', FIELD.width / 2, 320);
      ctx.font = '17px system-ui, sans-serif';
      ctx.fillText('Space or click to keep building', FIELD.width / 2, 356);
      ctx.textAlign = 'left';
    }
  }

  function drawModeTabs(activeMode) {
    for (let i = 0; i < MODES.length; i += 1) {
      const info = CHALLENGES[MODES[i]];
      const x = 600 + i * 118;
      const active = MODES[i] === activeMode;
      ctx.fillStyle = active ? PALETTE.gold : PALETTE.panel;
      roundedRect(x, 10, 110, 30, 8);
      ctx.fill();
      ctx.fillStyle = active ? '#22303f' : PALETTE.text;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(info.name, x + 55, 30);
      ctx.textAlign = 'left';
    }
  }

  function drawTitle(best) {
    ctx.fillStyle = 'rgba(20,32,48,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TUMBLEWORKS', FIELD.width / 2, 240);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Build it. Break it. Build it better.', FIELD.width / 2, 282);
    ctx.fillStyle = '#ffffff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('A physics sandbox: beams, wheels, ropes, joints and boom barrels.', FIELD.width / 2, 320);
    ctx.fillText('Pick a challenge above, or just build in Free Play.', FIELD.width / 2, 346);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('Click or press Enter to start building', FIELD.width / 2, 400);
    ctx.fillStyle = '#ffffff';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('1-0 pick a part · click to place · V grab · J joint · R rotate · Space pause · C clear · G gravity · Z undo', FIELD.width / 2, 440);
    if (best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText(`Best score: ${best}`, FIELD.width / 2, 472);
    }
    ctx.textAlign = 'left';
  }

  function drawEndScreen(won, challenge, score) {
    ctx.fillStyle = won ? 'rgba(20,60,30,0.55)' : 'rgba(60,20,20,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(won ? 'CHALLENGE COMPLETE!' : 'SO CLOSE!', FIELD.width / 2, 300);
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText(challenge.message, FIELD.width / 2, 344);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`Score ${score}`, FIELD.width / 2, 384);
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Enter — build again · C — clear and retry', FIELD.width / 2, 424);
    ctx.textAlign = 'left';
  }

  /** Convert a screen point (px relative to the canvas) to logical field coords. */
  function screenToLogical(sx, sy) {
    if (scale === 0) return null;
    return { x: (sx - offsetX) / scale, y: (sy - offsetY) / scale };
  }

  /** Paint one frame. `game` carries world, physics, challenge, score, screen. */
  function draw(game, screen) {
    resize();
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    // Camera transform (world space).
    const cam = game.input.camera;
    ctx.translate(FIELD.width / 2, FIELD.height / 2);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-FIELD.width / 2 - cam.x, -FIELD.height / 2 - cam.y);
    drawSky();
    drawGround(game.challenge.mode === 'bridge');
    for (const body of game.physics.dynamicBodies()) {
      drawBody(body);
    }
    drawJoints(game.physics.joints, game.physics.jointStretch);
    drawParticles(game.physics.particles);
    drawGhost(game.world, game.input.worldMouse(), game.paused);
    ctx.restore();
    // HUD and toolbar are screen-fixed (not camera-transformed).
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    drawHud(game);
    drawModeTabs(game.challenge.mode);
    drawToolbar(game.world, game.challenge.mode);
    if (screen === SCREEN_TITLE) drawTitle(game.best);
    if (screen === SCREEN_WON) drawEndScreen(true, game.challenge, game.score);
    if (screen === SCREEN_LOST) drawEndScreen(false, game.challenge, game.score);
    ctx.restore();
  }

  return { draw, resize, screenToLogical };
}

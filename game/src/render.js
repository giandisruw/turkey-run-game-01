// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. Everything is drawn with canvas
// shapes: the turkey, the farmer, the farm, the barn, the kitchen, the oven, the knives,
// the HUD and the panels. No image files.

import { ESCAPE_METRES, FARMER, FIELD, LIVES, PALETTE, PX_PER_METRE, STAGES, TURKEY } from './config.js';
import { KIND_BALE, KIND_CRATE, KIND_FENCE, KIND_FORK, KIND_OVEN, KIND_PIN, KIND_VENT, PICK_CORN, PICK_FEATHER, PICK_PIE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const START_X = 200;
const GATE_X = START_X + ESCAPE_METRES * PX_PER_METRE;
const PANEL = { width: 720, line: 34 };
const LIFE_SIZE = 22;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    const key = `${size}|${baseline || 'alphabetic'}`;
    if (!fonts.has(key)) fonts.set(key, `bold ${size}px ${'system-ui, -apple-system, "Segoe UI", sans-serif'}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function cameraX(state) {
    return clamp(state.turkey.x - 560, 0, GATE_X + 900 - FIELD.width);
  }

  function drawSky(state) {
    const g = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.55, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = g;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Sun.
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(1060, 110, 52, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 243, 196, 0.35)';
    context.beginPath();
    context.arc(1060, 110, 74, 0, Math.PI * 2);
    context.fill();
  }

  function drawClouds(camX, time) {
    context.fillStyle = PALETTE.cloud;
    for (let i = 0; i < 6; i += 1) {
      const base = i * 340 + ((time * 6 + i * 137) % 340);
      const x = ((base - camX * 0.15) % 1500 + 1500) % 1500 - 120;
      const y = 60 + (i % 3) * 55;
      context.beginPath();
      context.ellipse(x, y, 62, 20, 0, 0, Math.PI * 2);
      context.ellipse(x + 40, y + 6, 44, 16, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawFarmyard(camX) {
    // Rolling hills and a distant red barn.
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      context.lineTo(x, FIELD.groundY - 90 - Math.sin((x + camX * 0.5) * 0.004) * 46);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    // Red barn silhouette on the horizon.
    const bx = 900 - ((camX * 0.5) % 1600);
    context.fillStyle = '#8a3b22';
    context.fillRect(bx, FIELD.groundY - 150, 150, 90);
    context.beginPath();
    context.moveTo(bx - 12, FIELD.groundY - 150);
    context.lineTo(bx + 75, FIELD.groundY - 205);
    context.lineTo(bx + 162, FIELD.groundY - 150);
    context.closePath();
    context.fill();
    context.fillStyle = '#5a2413';
    context.fillRect(bx + 58, FIELD.groundY - 84, 34, 84);
    // Near hill.
    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      context.lineTo(x, FIELD.groundY - 34 - Math.sin((x + camX * 0.7) * 0.006 + 2) * 18);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    // Pumpkins dotted along the field.
    context.fillStyle = '#d2691e';
    for (let i = 0; i < 8; i += 1) {
      const wx = Math.floor(camX / 260) * 260 + i * 260 + 90;
      const x = wx - camX;
      if (x < -40 || x > FIELD.width + 40) continue;
      context.beginPath();
      context.ellipse(x, FIELD.groundY - 12, 22, 15, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#7fb069';
      context.fillRect(x - 2, FIELD.groundY - 32, 5, 12);
      context.fillStyle = '#d2691e';
    }
  }

  function drawBarn(camX) {
    context.fillStyle = PALETTE.barnWall;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    context.fillStyle = PALETTE.barnPlank;
    for (let x = -((camX * 0.6) % 90); x < FIELD.width; x += 90) context.fillRect(x, 0, 4, FIELD.groundY);
    context.fillStyle = PALETTE.barnBeam;
    context.fillRect(0, 0, FIELD.width, 26);
    context.fillRect(0, 300, FIELD.width, 22);
    for (let x = 80; x < FIELD.width; x += 320) context.fillRect(x, 0, 26, FIELD.groundY);
    // A window with warm evening light.
    context.fillStyle = '#f7c65c';
    context.fillRect(180, 90, 170, 130);
    context.fillStyle = PALETTE.barnBeam;
    context.fillRect(258, 90, 14, 130);
    context.fillRect(180, 148, 170, 14);
    // Hay piles along the wall.
    context.fillStyle = PALETTE.hay;
    for (let i = 0; i < 5; i += 1) {
      const wx = Math.floor(camX / 420) * 420 + i * 420 + 40;
      const x = wx - camX;
      if (x < -160 || x > FIELD.width + 160) continue;
      context.beginPath();
      context.ellipse(x, FIELD.groundY - 8, 110, 42, 0, Math.PI, 0);
      context.fill();
    }
  }

  function drawKitchen(camX) {
    context.fillStyle = PALETTE.kitchenWall;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    context.fillStyle = PALETTE.kitchenTile;
    for (let y = 0; y < 420; y += 52) {
      for (let x = -((camX * 0.4) % 104); x < FIELD.width; x += 104) {
        context.fillRect(x + ((y / 52) % 2) * 52, y, 100, 48);
      }
    }
    // Window over the sink, night outside.
    context.fillStyle = '#2a2f45';
    context.fillRect(880, 60, 220, 150);
    context.fillStyle = '#f7c65c';
    context.beginPath();
    context.arc(1060, 110, 22, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.counter;
    context.fillRect(880, 210, 220, 12);
    // Counter along the back wall with a big oven drawn into it.
    context.fillStyle = PALETTE.counter;
    context.fillRect(0, 470, FIELD.width, 30);
    context.fillStyle = '#5a3a22';
    context.fillRect(0, 500, FIELD.width, 8);
    // Hanging pots.
    context.fillStyle = '#3d3a38';
    for (let i = 0; i < 4; i += 1) {
      const x = 120 + i * 150;
      context.fillRect(x, 40, 4, 40);
      context.beginPath();
      context.arc(x + 30, 110, 30, 0, Math.PI, 0);
      context.fill();
    }
  }

  function drawGround(state) {
    const stage = state.stageIndex;
    if (stage === 0) {
      context.fillStyle = PALETTE.ground;
      context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
      context.fillStyle = PALETTE.groundTop;
      context.fillRect(0, FIELD.groundY, FIELD.width, 10);
      context.fillStyle = PALETTE.grass;
      const camX = cameraX(state);
      for (let x = -((camX) % 46); x < FIELD.width; x += 46) {
        context.beginPath();
        context.moveTo(x, FIELD.groundY);
        context.lineTo(x + 6, FIELD.groundY - 12);
        context.lineTo(x + 12, FIELD.groundY);
        context.closePath();
        context.fill();
      }
    } else if (stage === 1) {
      context.fillStyle = '#5a3a1c';
      context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
      context.fillStyle = '#6e4a26';
      for (let y = FIELD.groundY + 8; y < FIELD.height; y += 26) context.fillRect(0, y, FIELD.width, 3);
    } else {
      context.fillStyle = PALETTE.kitchenFloor;
      context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
      context.fillStyle = '#a9713f';
      const camX = cameraX(state);
      for (let x = -((camX) % 96); x < FIELD.width; x += 96) context.fillRect(x, FIELD.groundY, 3, FIELD.height - FIELD.groundY);
      for (let y = FIELD.groundY + 26; y < FIELD.height; y += 26) context.fillRect(0, y, FIELD.width, 3);
    }
  }

  function drawGate(camX) {
    const x = GATE_X - camX;
    if (x < -220 || x > FIELD.width + 220) return;
    // The forest gate: two posts, a leafy arch, and a FREEDOM sign.
    context.fillStyle = '#4e2c12';
    context.fillRect(x - 8, FIELD.groundY - 260, 22, 260);
    context.fillRect(x + 130, FIELD.groundY - 260, 22, 260);
    context.fillStyle = '#2f6b2f';
    context.beginPath();
    context.ellipse(x + 66, FIELD.groundY - 252, 120, 46, 0, Math.PI, 0);
    context.fill();
    context.fillStyle = '#3f8a3f';
    context.beginPath();
    context.arc(x - 6, FIELD.groundY - 240, 34, 0, Math.PI * 2);
    context.arc(x + 138, FIELD.groundY - 240, 34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e8c95c';
    context.fillRect(x - 30, FIELD.groundY - 330, 190, 44);
    context.fillStyle = '#4e2c12';
    text('FREEDOM →', x + 65, FIELD.groundY - 300, 26, '#4e2c12', 'center');
    // Woods beyond the gate.
    context.fillStyle = '#2f6b2f';
    for (let i = 0; i < 5; i += 1) {
      const tx = x + 190 + i * 46;
      context.beginPath();
      context.moveTo(tx, FIELD.groundY);
      context.lineTo(tx + 22, FIELD.groundY - 170 - (i % 2) * 30);
      context.lineTo(tx + 44, FIELD.groundY);
      context.closePath();
      context.fill();
    }
  }

  function drawCorn(p) {
    const bob = Math.sin(p.bob) * 3;
    const cx = p.x + p.width / 2;
    const cy = p.y + p.height / 2 + bob;
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.moveTo(cx - 12, cy + 4);
    context.lineTo(cx - 20, cy + 16);
    context.lineTo(cx - 6, cy + 12);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.corn;
    context.beginPath();
    context.ellipse(cx, cy, 11, 15, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#d9a92c';
    for (let i = -1; i <= 1; i += 1) context.fillRect(cx + i * 6 - 1, cy - 10, 2, 20);
  }

  function drawPie(p) {
    const bob = Math.sin(p.bob) * 3;
    const cx = p.x + p.width / 2;
    const cy = p.y + p.height / 2 + bob;
    context.fillStyle = '#f7e3b0';
    context.beginPath();
    context.moveTo(cx - 16, cy + 8);
    context.lineTo(cx + 16, cy + 8);
    context.lineTo(cx + 10, cy - 12);
    context.lineTo(cx - 10, cy - 12);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.pie;
    context.beginPath();
    context.moveTo(cx - 13, cy + 8);
    context.lineTo(cx + 13, cy + 8);
    context.lineTo(cx + 8, cy - 8);
    context.lineTo(cx - 8, cy - 8);
    context.closePath();
    context.fill();
    context.fillStyle = '#8a3b22';
    context.fillRect(cx - 8, cy - 4, 16, 3);
  }

  function drawFeather(p) {
    const bob = Math.sin(p.bob) * 4;
    const cx = p.x + p.width / 2;
    const cy = p.y + p.height / 2 + bob;
    context.fillStyle = 'rgba(255, 243, 196, 0.35)';
    context.beginPath();
    context.arc(cx, cy, 24, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.feather;
    context.beginPath();
    context.ellipse(cx, cy, 7, 16, 0.5, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#d9b98a';
    context.beginPath();
    context.moveTo(cx - 4, cy + 12);
    context.lineTo(cx + 5, cy - 14);
    context.stroke();
  }

  function drawFence(o) {
    context.fillStyle = '#8a5a30';
    context.fillRect(o.x, o.y + 14, o.width + 26, 8);
    context.fillRect(o.x, o.y + 32, o.width + 26, 8);
    context.fillStyle = '#a9713f';
    for (let i = 0; i < 3; i += 1) {
      const x = o.x - 4 + i * 22;
      context.beginPath();
      context.moveTo(x, o.y + o.height);
      context.lineTo(x, o.y + 8);
      context.lineTo(x + 7, o.y);
      context.lineTo(x + 14, o.y + 8);
      context.lineTo(x + 14, o.y + o.height);
      context.closePath();
      context.fill();
    }
  }

  function drawBale(o) {
    context.fillStyle = PALETTE.hayDark;
    context.beginPath();
    context.ellipse(o.x + o.width / 2, o.y + o.height / 2, o.width / 2, o.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.ellipse(o.x + o.width / 2, o.y + o.height / 2, o.width / 2 - 8, o.height / 2 - 8, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(o.x + o.width / 2, o.y + o.height / 2, o.width / 2 - 20, o.height / 2 - 18, 0, 0, Math.PI * 2);
    context.stroke();
    context.lineWidth = 1;
    // A little "HIDE" hint on the bale.
    text('HIDE', o.x + o.width / 2, o.y - 10, 15, PALETTE.text, 'center');
  }

  function drawCrate(o) {
    context.fillStyle = '#8a5a30';
    context.fillRect(o.x, o.y, o.width, o.height);
    context.strokeStyle = '#5a3a22';
    context.lineWidth = 3;
    context.strokeRect(o.x + 2, o.y + 2, o.width - 4, o.height - 4);
    context.beginPath();
    context.moveTo(o.x, o.y);
    context.lineTo(o.x + o.width, o.y + o.height);
    context.moveTo(o.x + o.width, o.y);
    context.lineTo(o.x, o.y + o.height);
    context.stroke();
    context.lineWidth = 1;
  }

  function drawOven(o) {
    const open = (o.phase % 4.2) < 1.8;
    context.fillStyle = PALETTE.ovenBody;
    context.fillRect(o.x, o.y, o.width, o.height);
    context.fillStyle = '#55504c';
    context.fillRect(o.x + 8, o.y + 8, o.width - 16, 18);
    // Door: glowing hot when open, dark when closed.
    context.fillStyle = open ? PALETTE.ovenGlow : '#221f1e';
    context.fillRect(o.x + 14, o.y + 36, o.width - 28, o.height - 52);
    if (open) {
      context.fillStyle = PALETTE.ovenHot;
      context.beginPath();
      context.arc(o.x + o.width / 2, o.y + o.height / 2 + 8, 16, 0, Math.PI * 2);
      context.fill();
      // Heat blast in front of the door.
      const flick = Math.sin(o.phase * 18) * 8;
      context.fillStyle = 'rgba(255, 122, 26, 0.55)';
      context.beginPath();
      context.moveTo(o.x + o.width, o.y + 44);
      context.lineTo(o.x + o.width + 128 + flick, o.y + 58);
      context.lineTo(o.x + o.width + 128 + flick, o.y + o.height - 8);
      context.lineTo(o.x + o.width, o.y + o.height - 8);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(255, 210, 62, 0.7)';
      context.beginPath();
      context.moveTo(o.x + o.width, o.y + 58);
      context.lineTo(o.x + o.width + 84 + flick, o.y + 66);
      context.lineTo(o.x + o.width + 84 + flick, o.y + o.height - 14);
      context.lineTo(o.x + o.width, o.y + o.height - 14);
      context.closePath();
      context.fill();
    }
    context.fillStyle = '#c9ced6';
    context.fillRect(o.x + o.width / 2 - 22, o.y + 30, 44, 6);
    text('OVEN', o.x + o.width / 2, o.y - 10, 15, PALETTE.danger, 'center');
  }

  function drawVent(o) {
    context.fillStyle = '#3d3a38';
    context.fillRect(o.x, o.y, o.width, o.height);
    context.fillStyle = '#55504c';
    for (let i = 0; i < 5; i += 1) context.fillRect(o.x + 6 + i * 13, o.y + 4, 7, o.height - 8);
    const cycle = o.phase % 3.4;
    if (cycle < 1.2) {
      // A column of steam.
      for (let i = 0; i < 5; i += 1) {
        const t = (cycle / 1.2 + i * 0.2) % 1;
        const r = 12 + t * 26;
        context.fillStyle = `rgba(255, 255, 255, ${0.55 * (1 - t)})`;
        context.beginPath();
        context.arc(o.x + o.width / 2 + Math.sin((o.phase + i) * 3) * 10, o.y - t * 120, r, 0, Math.PI * 2);
        context.fill();
      }
      text('HOT!', o.x + o.width / 2, o.y - 140, 16, PALETTE.danger, 'center');
    }
  }

  function drawPin(o) {
    context.save();
    context.translate(o.x + o.width / 2, o.y + o.height / 2);
    context.rotate(o.phase * 6);
    context.fillStyle = '#c9a06a';
    context.fillRect(-o.width / 2, -7, o.width, 14);
    context.fillStyle = '#8a5a30';
    context.fillRect(-o.width / 2 - 8, -4, 8, 8);
    context.fillRect(o.width / 2, -4, 8, 8);
    context.restore();
  }

  function drawFork(o) {
    context.strokeStyle = '#c9ced6';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(o.x + o.width / 2, o.y + o.height);
    context.lineTo(o.x + o.width / 2, o.y + 14);
    context.stroke();
    context.lineWidth = 3;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.moveTo(o.x + o.width / 2 + i * 8, o.y + 16);
      context.lineTo(o.x + o.width / 2 + i * 8, o.y);
      context.stroke();
    }
    context.lineWidth = 1;
    context.fillStyle = '#7a4a26';
    context.fillRect(o.x + o.width / 2 - 8, o.y + o.height - 18, 16, 18);
  }

  function drawKnife(k) {
    context.save();
    context.translate(k.x + k.width / 2, k.y + k.height / 2);
    const angle = k.stuck > 0 ? 0.12 : Math.atan2(k.vy, k.vx) + Math.PI / 2;
    context.rotate(angle);
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(-4, -17, 8, 12);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-6, -5);
    context.lineTo(6, -5);
    context.lineTo(0, 17);
    context.closePath();
    context.fill();
    context.restore();
  }

  /** The turkey: a plump brown body, a fan of tail feathers, a small head and a red wattle. */
  function drawTurkey(t) {
    const cx = t.x + t.width / 2;
    const base = t.y + t.height;
    const run = t.onGround && Math.abs(t.vx) > 10;
    const bob = run ? Math.abs(Math.sin(t.runPhase)) * 4 : 0;
    const crouch = t.hidden;
    const blink = t.invulnerable > 0 && Math.floor(t.invulnerable * 10) % 2 === 0;
    if (blink) return;
    context.save();
    context.translate(cx, base - bob);
    if (t.facing < 0) context.scale(-1, 1);
    // Tail fan.
    for (let i = 0; i < 4; i += 1) {
      const spread = (i - 1.5) * 0.42;
      const wag = run ? Math.sin(t.runPhase + i) * 0.06 : 0;
      context.fillStyle = PALETTE.turkeyTail[i];
      context.save();
      context.rotate(-spread - wag - 0.5);
      context.beginPath();
      context.ellipse(-26, -16, 12, 26, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    // Body.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(0, -22, 26, 22, 0, 0, Math.PI * 2);
    context.fill();
    // Wing.
    context.fillStyle = PALETTE.turkeyWing;
    context.beginPath();
    context.ellipse(-4, -20, 14, 10, run ? -0.5 + Math.sin(t.runPhase) * 0.3 : -0.3, 0, Math.PI * 2);
    context.fill();
    // Legs.
    context.strokeStyle = PALETTE.turkeyLeg;
    context.lineWidth = 4;
    if (crouch) {
      context.beginPath();
      context.moveTo(-8, -4);
      context.lineTo(-10, 0);
      context.moveTo(8, -4);
      context.lineTo(10, 0);
      context.stroke();
    } else if (run) {
      const s = Math.sin(t.runPhase);
      context.beginPath();
      context.moveTo(-6, -4);
      context.lineTo(-6 + s * 12, 0);
      context.moveTo(8, -4);
      context.lineTo(8 - s * 12, 0);
      context.stroke();
    } else {
      context.beginPath();
      context.moveTo(-6, -4);
      context.lineTo(-6, 0);
      context.moveTo(8, -4);
      context.lineTo(8, 0);
      context.stroke();
    }
    // Head, beak and wattle.
    const headY = crouch ? -30 : -46;
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(16, headY, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(24, headY - 2);
    context.lineTo(36, headY + 2);
    context.lineTo(24, headY + 6);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.turkeyWattle;
    context.beginPath();
    context.ellipse(24, headY + 10, 4, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1d120b';
    context.beginPath();
    context.arc(19, headY - 3, 2, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  /** The farmer: straw hat, red shirt, blue overalls, and a very determined walk. */
  function drawFarmer(f) {
    const cx = f.x + f.width / 2;
    const base = f.y + f.height;
    const s = Math.sin(f.stepPhase);
    context.save();
    context.translate(cx, base);
    // Legs.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 9;
    context.beginPath();
    context.moveTo(-8, -44);
    context.lineTo(-8 + s * 14, 0);
    context.moveTo(8, -44);
    context.lineTo(8 - s * 14, 0);
    context.stroke();
    // Overalls body.
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(-20, -78, 40, 38);
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(-20, -78, 40, 14);
    context.fillRect(-24, -72, 8, 30);
    context.fillRect(16, -72, 8, 30);
    // Arms: one pumping, one waving a carving knife when he is about to throw.
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(-20, -70);
    context.lineTo(-30, -48 - s * 10);
    context.moveTo(20, -70);
    context.lineTo(32, -58 + s * 8);
    context.stroke();
    if (f.throwTimer < 0.6 && f.mode === 'chase') {
      context.save();
      context.translate(34, -62 + s * 8);
      context.rotate(-0.6);
      context.fillStyle = PALETTE.knifeHandle;
      context.fillRect(-3, -12, 6, 10);
      context.fillStyle = PALETTE.knifeBlade;
      context.beginPath();
      context.moveTo(-5, -2);
      context.lineTo(5, -2);
      context.lineTo(0, 16);
      context.closePath();
      context.fill();
      context.restore();
    }
    // Head and straw hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(0, -88, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(0, -98, 24, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(-13, -112, 26, 15);
    context.fillStyle = PALETTE.farmerHatBand;
    context.fillRect(-13, -100, 26, 4);
    // Angry eyebrows and a moustache.
    context.strokeStyle = '#1d120b';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-8, -92);
    context.lineTo(-2, -89);
    context.moveTo(8, -92);
    context.lineTo(2, -89);
    context.stroke();
    context.fillStyle = '#7a4a26';
    context.fillRect(-7, -82, 14, 4);
    // Searching: a big "?" over his head.
    if (f.mode === 'search') {
      text('?', 0, -128, 34, PALETTE.text, 'center');
    }
    context.restore();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;
  }

  function drawHud(state, muted) {
    context.textBaseline = 'top';
    // Top bar.
    context.fillStyle = 'rgba(29, 18, 11, 0.72)';
    context.fillRect(0, 0, FIELD.width, 64);
    text(`SCORE ${state.score}`, 22, 18, 26, PALETTE.text, 'left', 'top');
    text(`${state.metres}m / ${ESCAPE_METRES}m`, FIELD.width / 2, 18, 26, PALETTE.text, 'center', 'top');
    text(STAGES[state.stageIndex].name, FIELD.width / 2, 44, 15, PALETTE.muted, 'center', 'top');
    // Lives as feathers.
    const firstLife = FIELD.width - 24 - LIVES * 34;
    text('LIVES', firstLife - 14, 20, 18, PALETTE.text, 'right', 'top');
    for (let i = 0; i < LIVES; i += 1) {
      const x = firstLife + i * 34;
      context.fillStyle = i < state.lives ? PALETTE.feather : 'rgba(255, 243, 196, 0.25)';
      context.beginPath();
      context.ellipse(x + 10, 34, 7, 13, 0.4, 0, Math.PI * 2);
      context.fill();
    }
    // Farmer proximity: a track with the turkey ahead and the farmer behind.
    const trackX = 22;
    const trackY = 78;
    const trackW = 300;
    context.fillStyle = 'rgba(29, 18, 11, 0.72)';
    context.fillRect(trackX - 8, trackY - 8, trackW + 16, 34);
    text('FARMER', trackX, trackY + 2, 14, PALETTE.danger, 'left', 'top');
    const gap = state.turkey.x - state.farmer.x;
    const frac = clamp(gap / 800, 0, 1);
    const farmerX = trackX + 66 + (1 - frac) * (trackW - 96);
    const turkeyX = trackX + 66 + trackW - 96;
    context.fillStyle = PALETTE.danger;
    context.fillRect(trackX + 66, trackY + 12, trackW - 96, 4);
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.arc(farmerX, trackY + 14, 8, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.arc(turkeyX, trackY + 14, 8, 0, Math.PI * 2);
    context.fill();
    if (gap < FARMER.spotGap) {
      text('HE IS CLOSE!', trackX + trackW + 14, trackY + 2, 15, PALETTE.danger, 'left', 'top');
    }
    // Dash cooldown pip.
    const dashFrac = state.turkey.dashCooldown <= 0 ? 1 : 1 - state.turkey.dashCooldown / 2.5;
    context.fillStyle = 'rgba(29, 18, 11, 0.72)';
    context.fillRect(trackX - 8, trackY + 34, 130, 24);
    text('DASH', trackX, trackY + 38, 13, dashFrac >= 1 ? PALETTE.safe : PALETTE.muted, 'left', 'top');
    context.fillStyle = dashFrac >= 1 ? PALETTE.safe : PALETTE.muted;
    context.fillRect(trackX + 52, trackY + 42, 66 * dashFrac, 8);
    if (muted) text('MUTED (M)', FIELD.width - 22, 78, 14, PALETTE.muted, 'right', 'top');
    // Alerts.
    if (state.alert === 'spotted' && state.alertTimer > 0) {
      const pulse = 1 + Math.sin(state.time * 14) * 0.08;
      context.save();
      context.translate(FIELD.width / 2, 150);
      context.scale(pulse, pulse);
      text('SPOTTED!', 0, 0, 52, PALETTE.danger, 'center', 'middle');
      context.restore();
      text('Run! He can see you!', FIELD.width / 2, 186, 20, PALETTE.text, 'center', 'top');
    } else if (state.alert === 'hidden' && state.alertTimer > 0) {
      text('HIDDEN!', FIELD.width / 2, 130, 44, PALETTE.safe, 'center', 'top');
      text('He lost your trail…', FIELD.width / 2, 180, 20, PALETTE.text, 'center', 'top');
    }
    // Stage banner.
    if (state.stageBanner > 0) {
      const a = clamp(state.stageBanner, 0, 1);
      context.globalAlpha = a;
      text(`STAGE ${state.stageIndex + 1} — ${STAGES[state.stageIndex].name}`, FIELD.width / 2, 230, 46, PALETTE.text, 'center', 'top');
      text(`+${STAGES[state.stageIndex].bonus} bonus — the chase gets harder!`, FIELD.width / 2, 284, 20, PALETTE.corn, 'center', 'top');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = 150 + lines.length * 34 + 66;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(29, 18, 11, 0.82)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.lineWidth = 1;
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 74, 46, accent || PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 128 + i * 34, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 21, PALETTE.corn, 'center');
  }

  /** Paint one frame: the world, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const camX = cameraX(state);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // Screen space: the backdrop, the stage scenery and the ground never scroll with
    // the camera (they parallax with camX instead).
    if (state.stageIndex === 0) {
      drawSky(state);
      drawClouds(camX, state.time);
      drawFarmyard(camX);
    } else if (state.stageIndex === 1) {
      drawBarn(camX);
    } else {
      drawKitchen(camX);
    }
    drawGround(state);
    // World space, translated by the camera: everything the turkey runs past.
    context.save();
    context.translate(-camX, 0);
    drawGate(camX);
    for (const p of state.pickups) {
      if (!p.active) continue;
      if (p.kind === PICK_CORN) drawCorn(p);
      else if (p.kind === PICK_PIE) drawPie(p);
      else drawFeather(p);
    }
    for (const o of state.obstacles) {
      if (!o.active) continue;
      if (o.kind === KIND_FENCE) drawFence(o);
      else if (o.kind === KIND_BALE) drawBale(o);
      else if (o.kind === KIND_CRATE) drawCrate(o);
      else if (o.kind === KIND_OVEN) drawOven(o);
      else if (o.kind === KIND_VENT) drawVent(o);
      else if (o.kind === KIND_PIN) drawPin(o);
      else if (o.kind === KIND_FORK) drawFork(o);
    }
    for (const k of state.knives) if (k.active) drawKnife(k);
    drawFarmer(state.farmer);
    drawTurkey(state.turkey);
    drawParticles(state);
    context.restore();

    if (screen === SCREEN_TITLE) {
      const lines = [
        'Thanksgiving is coming — and YOU are the main course.',
        'Outrun Farmer Gus: farmyard, barn, kitchen.',
        'Dodge his carving knives, leap the fences, hide in the hay,',
        'duck the oven — and reach the forest gate 1000m away.',
        '← → / A D run · SPACE jump · SHIFT dash · S hide · P pause · M mute',
        best > 0 ? `Best score: ${best}` : '',
      ];
      drawPanel('GOBBLE DASH', lines, 'Press Space or click to start', PALETTE.corn);
      return;
    }
    drawHud(state, muted);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The farmer waits for no turkey.', ''], 'Press P to keep running', PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      if (state.overReason === 'escaped') {
        const lines = [
          `You ran ${state.metres}m and slipped into the woods — free at last!`,
          `Score ${state.score}    Best ${best}`,
          'The farmer is still looking in the haystacks.',
        ];
        drawPanel('ESCAPED!', lines, 'Press Space or click to run again', PALETTE.safe);
      } else {
        const lines = [
          `Caught after ${state.metres}m — dinner is served, and it is you.`,
          `Score ${state.score}    Best ${best}`,
          'Tip: hide in the hay (S) when he closes in, and dash (SHIFT) to break away.',
        ];
        drawPanel('CAUGHT FOR DINNER!', lines, 'Press Space or click to try again', PALETTE.danger);
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}

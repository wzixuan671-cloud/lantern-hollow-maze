// The painter: everything the eye sees — the maze in the lantern light, the breathing
// exit portal, the minimap that fills as you explore, the HUD, and every screen.
// The canvas is a fixed 1280x720 logical area, scaled to the window.

import { FIELD, TILE, PALETTES, SHARED, FONT, PLAYER } from './config.js';
import { FLOOR } from './maze.js';
import { lightRadius } from './player.js';
import { flamePos, shadowPos } from './hazards.js';
import { levelTitle } from './levels.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_CARD = 'card';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_LEVEL = 'level';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** How close the camera sits: the maze is drawn larger than life so its walls read at a glance. */
export const WORLD_ZOOM = 1.5;

/** Tool buttons in the HUD bar (logical coordinates), for mouse clicks. */
export const TOOL_BUTTONS = [
  { kind: 'reveal', x: 24, y: 672, w: 150, h: 36 },
  { kind: 'dash', x: 186, y: 672, w: 150, h: 36 },
  { kind: 'freeze', x: 348, y: 672, w: 150, h: 36 },
  { kind: 'key', x: 510, y: 672, w: 150, h: 36 },
];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const renderer = { canvas, ctx, scale: 1, offsetX: 0, offsetY: 0 };
  resize(renderer);
  return renderer;
}

export function resize(renderer) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.canvas.width = Math.floor(w * dpr);
  renderer.canvas.height = Math.floor(h * dpr);
  renderer.canvas.style.width = `${w}px`;
  renderer.canvas.style.height = `${h}px`;
  const s = Math.min(w / FIELD.width, h / FIELD.height);
  renderer.scale = s * dpr;
  renderer.offsetX = (w - FIELD.width * s) / 2 * dpr;
  renderer.offsetY = (h - FIELD.height * s) / 2 * dpr;
}

/** Convert a client pixel to logical game coordinates (and which HUD button it hit). */
export function toWorld(renderer, clientX, clientY) {
  const rect = renderer.canvas.getBoundingClientRect();
  const x = (clientX - rect.left) * (renderer.canvas.width / rect.width);
  const y = (clientY - rect.top) * (renderer.canvas.height / rect.height);
  const lx = (x - renderer.offsetX) / renderer.scale;
  const ly = (y - renderer.offsetY) / renderer.scale;
  const button = TOOL_BUTTONS.find((b) => lx >= b.x && lx <= b.x + b.w && ly >= b.y && ly <= b.y + b.h);
  // Through the camera: a logical point becomes a maze tile.
  const cam = renderer.cam || { x: 0, y: 0, top: 64, zoom: 1 };
  const wx = cam.x + lx / cam.zoom;
  const wy = cam.y + (ly - cam.top) / cam.zoom;
  const tile = { x: Math.floor(wx / TILE), y: Math.floor(wy / TILE) };
  return { x: lx, y: ly, tile, button: button ? button.kind : null };
}

/** Deterministic shade variation per cell (a hash, so it never changes). */
function cellShade(x, y) {
  const h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  return ((h ^ (h >> 13)) >>> 0) % 3;
}

function drawDiamond(ctx, x, y, r, color, core) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.7, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.7, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.45);
  ctx.lineTo(x + r * 0.32, y);
  ctx.lineTo(x, y + r * 0.45);
  ctx.lineTo(x - r * 0.32, y);
  ctx.closePath();
  ctx.fillStyle = core;
  ctx.fill();
}

function drawStar(ctx, x, y, r, color, core, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rr = i % 2 === 0 ? r : r * 0.45;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = core;
  ctx.fill();
  ctx.restore();
}

function drawKey(ctx, x, y, s, color) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x - 4, y - 4, 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 10, y + 10);
  ctx.moveTo(x + 6, y + 6);
  ctx.lineTo(x + 10, y + 2);
  ctx.moveTo(x + 9, y + 9);
  ctx.lineTo(x + 13, y + 5);
  ctx.stroke();
  void s;
}

function drawBolt(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + 2, y - 11);
  ctx.lineTo(x - 6, y + 2);
  ctx.lineTo(x - 1, y + 2);
  ctx.lineTo(x - 3, y + 11);
  ctx.lineTo(x + 6, y - 2);
  ctx.lineTo(x + 1, y - 2);
  ctx.closePath();
  ctx.fill();
  void s;
}

function drawSnow(ctx, x, y, s, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * 10, y - Math.sin(a) * 10);
    ctx.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10);
    ctx.stroke();
  }
  void s;
}

function drawEye(ctx, x, y, s, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(x, y, 11, 6.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  void s;
}

function toolIcon(ctx, kind, x, y, color) {
  if (kind === 'reveal') drawEye(ctx, x, y, 1, color);
  if (kind === 'dash') drawBolt(ctx, x, y, 1, color);
  if (kind === 'freeze') drawSnow(ctx, x, y, 1, color);
  if (kind === 'key') drawKey(ctx, x, y, 1, color);
}

/** The whole frame: world, light, HUD, minimap, and the current screen on top. */
export function draw(renderer, state) {
  const { ctx } = renderer;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#05060a';
  ctx.fillRect(0, 0, renderer.canvas.width, renderer.canvas.height);
  ctx.setTransform(renderer.scale, 0, 0, renderer.scale, renderer.offsetX, renderer.offsetY);
  const pal = state.level ? PALETTES[state.level.def.palette] : PALETTES.moss;
  const now = state.time;
  ctx.fillStyle = pal.backdrop;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  if (state.screen === SCREEN_TITLE) {
    drawTitle(ctx, state, pal);
    return;
  }
  const cam = cameraFor(state);
  renderer.cam = cam;
  drawWorld(ctx, state, pal, now, cam);
  drawDarkness(ctx, state, pal, now, cam);
  drawExitPortal(ctx, state, pal, now, cam);
  // The victory and game-over screens stand alone; the HUD would only confuse them.
  if (state.screen !== SCREEN_WIN && state.screen !== SCREEN_OVER) {
    drawHud(ctx, state, pal);
    drawMinimap(ctx, state, pal);
  }
  if (state.screen === SCREEN_CARD) drawCard(ctx, state, pal);
  if (state.screen === SCREEN_PAUSED) drawCenter(ctx, 'Paused', 'Press P or Esc to keep going — your lamp stays lit.', pal);
  if (state.screen === SCREEN_LEVEL) drawLevelComplete(ctx, state, pal);
  if (state.screen === SCREEN_OVER) drawGameOver(ctx, state, pal);
  if (state.screen === SCREEN_WIN) drawVictory(ctx, state, pal);
}

function cameraFor(state) {
  const px = state.player.x;
  const py = state.player.y;
  const mazeW = state.level.cols * TILE;
  const mazeH = state.level.rows * TILE;
  const topBar = 64;
  const bottomBar = 56;
  const zoom = WORLD_ZOOM;
  // The visible rectangle, in maze pixels, centred on the player.
  const viewW = FIELD.width / zoom;
  const viewH = (FIELD.height - topBar - bottomBar) / zoom;
  let cx = px - viewW / 2;
  let cy = py - viewH / 2;
  // Clamp inside the maze; when the maze is smaller than the view, centre it.
  cx = mazeW <= viewW ? (mazeW - viewW) / 2 : Math.max(0, Math.min(mazeW - viewW, cx));
  cy = mazeH <= viewH ? (mazeH - viewH) / 2 : Math.max(0, Math.min(mazeH - viewH, cy));
  return { x: cx, y: cy, top: topBar, zoom, viewW, viewH };
}

function drawWorld(ctx, state, pal, now, cam) {
  const level = state.level;
  const player = state.player;
  ctx.save();
  // The world is drawn through the camera: scaled up, centred on the player.
  ctx.translate(0, cam.top);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  // Floor and walls, only the cells near the camera.
  const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
  const x1 = Math.min(level.cols - 1, Math.ceil((cam.x + cam.viewW) / TILE) + 1);
  const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
  const y1 = Math.min(level.rows - 1, Math.ceil((cam.y + cam.viewH) / TILE) + 1);
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const px = x * TILE;
      const py = y * TILE;
      const secret = level.secrets.find((s) => s.x === x && s.y === y);
      const door = level.doors.find((d) => d.x === x && d.y === y);
      if (level.grid[y][x] === FLOOR || (door && door.open) || (secret && secret.open)) {
        ctx.fillStyle = cellShade(x, y) === 0 ? pal.floor : pal.floorAlt;
        ctx.fillRect(px, py, TILE, TILE);
        if (cellShade(x, y) === 1) {
          ctx.fillStyle = 'rgba(255,255,255,0.03)';
          ctx.fillRect(px + 6, py + 6, 5, 5);
          ctx.fillRect(px + 24, py + 26, 4, 4);
        }
      } else if (secret) {
        // A hidden passage: a wall that shimmers, waiting for more light.
        const pulse = 0.5 + 0.3 * Math.sin(now * 2.4 + x + y);
        ctx.fillStyle = pal.wall;
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = `rgba(254, 240, 138, ${0.25 * pulse})`;
        ctx.fillRect(px + 4, py + 4, TILE - 8, TILE - 8);
        ctx.fillStyle = 'rgba(254,240,138,0.5)';
        ctx.font = `bold 15px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', px + TILE / 2, py + TILE / 2 + 1);
      } else if (door) {
        ctx.fillStyle = pal.wall;
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = SHARED.door;
        ctx.fillRect(px + 5, py + 4, TILE - 10, TILE - 8);
        ctx.fillStyle = SHARED.doorCore;
        ctx.beginPath();
        ctx.arc(px + TILE / 2, py + TILE / 2 - 2, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(px + TILE / 2 - 1.5, py + TILE / 2, 3, 8);
      } else {
        ctx.fillStyle = pal.wall;
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = pal.wallTop;
        ctx.fillRect(px, py, TILE, 6);
        ctx.fillStyle = pal.wallEdge;
        ctx.fillRect(px, py + TILE - 3, TILE, 3);
      }
    }
  }
  // Portals.
  for (const p of level.portals) {
    const px = (p.x + 0.5) * TILE;
    const py = (p.y + 0.5) * TILE;
    const pulse = 0.6 + 0.4 * Math.sin(now * 3 + p.pair * 2);
    ctx.strokeStyle = SHARED.portal;
    ctx.globalAlpha = 0.35 + 0.35 * pulse;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, 13 + 2 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = SHARED.portalCore;
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pickups.
  for (const c of level.crystals) {
    if (c.got) continue;
    const bob = Math.sin(now * 2.2 + c.x * 1.3 + c.y) * 3;
    drawDiamond(ctx, (c.x + 0.5) * TILE, (c.y + 0.5) * TILE + bob, 10, SHARED.crystal, SHARED.crystalCore);
  }
  for (const s of level.stars) {
    if (s.got) continue;
    drawStar(ctx, (s.x + 0.5) * TILE, (s.y + 0.5) * TILE, 11, SHARED.star, SHARED.starCore, now * 0.8 + s.x);
  }
  for (const s of level.shards) {
    if (s.got) continue;
    const bob = Math.sin(now * 3 + s.x + s.y * 2) * 2;
    drawDiamond(ctx, (s.x + 0.5) * TILE, (s.y + 0.5) * TILE + bob, 7, SHARED.shard, SHARED.shardCore);
  }
  for (const t of level.tools) {
    if (t.got) continue;
    ctx.fillStyle = 'rgba(20,24,36,0.85)';
    ctx.beginPath();
    ctx.arc((t.x + 0.5) * TILE, (t.y + 0.5) * TILE, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = SHARED.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
    toolIcon(ctx, t.kind, (t.x + 0.5) * TILE, (t.y + 0.5) * TILE, SHARED.gold);
  }
  // Hazards.
  for (const f of level.flames) {
    const pos = flamePos(f);
    const flick = 1 + 0.15 * Math.sin(now * 9 + f.x);
    const g = ctx.createRadialGradient(pos.x, pos.y, 2, pos.x, pos.y, 26 * flick);
    g.addColorStop(0, SHARED.flameCore);
    g.addColorStop(0.5, SHARED.flame);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 26 * flick, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = SHARED.flame;
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y - 12 * flick);
    ctx.quadraticCurveTo(pos.x + 9, pos.y + 2, pos.x, pos.y + 10);
    ctx.quadraticCurveTo(pos.x - 9, pos.y + 2, pos.x, pos.y - 12 * flick);
    ctx.fill();
  }
  for (const s of level.shadows) {
    const pos = shadowPos(s);
    const g = ctx.createRadialGradient(pos.x, pos.y, 2, pos.x, pos.y, 24);
    g.addColorStop(0, SHARED.shadowCore);
    g.addColorStop(0.4, SHARED.shadow);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f3e8ff';
    ctx.beginPath();
    ctx.arc(pos.x - 5, pos.y - 2, 2.5, 0, Math.PI * 2);
    ctx.arc(pos.x + 5, pos.y - 2, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Luma, the firefly: a glowing body, flapping wings, and her lamp's halo.
  const halo = ctx.createRadialGradient(player.x, player.y, 6, player.x, player.y, 64);
  halo.addColorStop(0, 'rgba(255,209,102,0.65)');
  halo.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 64, 0, Math.PI * 2);
  ctx.fill();
  const flap = Math.sin(now * 18) * 0.5;
  ctx.fillStyle = 'rgba(255,247,214,0.85)';
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.faceX >= 0 ? flap * 0.4 : -flap * 0.4);
  ctx.beginPath();
  ctx.ellipse(-9, -8, 8, 4.5, -0.6, 0, Math.PI * 2);
  ctx.ellipse(9, -8, 8, 4.5, 0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = SHARED.player;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = SHARED.playerCore;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 5, 0, Math.PI * 2);
  ctx.fill();
  // Dash trail.
  if (player.dashTime > 0) {
    ctx.strokeStyle = 'rgba(255,209,102,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(player.x - player.faceX * 26, player.y - player.faceY * 26);
    ctx.lineTo(player.x, player.y);
    ctx.stroke();
  }
  // Standing on a mirror ring: offer the step through.
  if (state.onPortal) {
    ctx.fillStyle = 'rgba(10,12,20,0.85)';
    ctx.beginPath();
    ctx.roundRect(player.x - 92, player.y - 52, 184, 24, 12);
    ctx.fill();
    ctx.strokeStyle = SHARED.portal;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#f3e8ff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('E — step through the portal', player.x, player.y - 40);
  }
  ctx.restore();
}


/** The exit portal, painted after the darkness so its light shines through the night. */
function drawExitPortal(ctx, state, pal, now, cam) {
  const level = state.level;
  const exitOpen = state.crystalsGot >= state.crystalsTotal;
  const ex = (level.exit.x + 0.5) * TILE;
  const ey = (level.exit.y + 0.5) * TILE;
  const sx = (ex - cam.x) * cam.zoom;
  const sy = cam.top + (ey - cam.y) * cam.zoom;
  const breathe = 1 + 0.08 * Math.sin(now * 2);
  const glowR = (exitOpen ? 95 : 70) * breathe * cam.zoom;
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, glowR);
  glow.addColorStop(0, exitOpen ? pal.exitCore : 'rgba(148,163,184,0.6)');
  glow.addColorStop(0.45, exitOpen ? pal.exit : 'rgba(100,116,139,0.4)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = exitOpen ? pal.exitBeacon : '#64748b';
  ctx.lineWidth = exitOpen ? 5 : 4;
  ctx.beginPath();
  ctx.arc(sx, sy, 22 * breathe * cam.zoom, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = exitOpen ? pal.exitCore : '#475569';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, 13 * breathe * cam.zoom, now, now + Math.PI * 1.5);
  ctx.stroke();
  if (!exitOpen) {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `bold ${16 * cam.zoom}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('\u{1F512}', sx, sy - 1);
  }
  if (exitOpen) {
    for (let i = 0; i < 10; i += 1) {
      const a = now * 0.7 + (i / 10) * Math.PI * 2;
      const r = (26 + 8 * Math.sin(now * 1.4 + i * 2.1)) * cam.zoom;
      ctx.fillStyle = `rgba(234,255,241,${0.5 + 0.4 * Math.sin(now * 2 + i)})`;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * r, sy + Math.sin(a) * r, 2.2 * cam.zoom, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The darkness: everything outside the lamp is night, except the exit's beacon. */
function drawDarkness(ctx, state, pal, now, cam) {
  if (state.player.revealTime > 0) return;
  const px = (state.player.x - cam.x) * cam.zoom;
  const py = cam.top + (state.player.y - cam.y) * cam.zoom;
  const radius = lightRadius(state.player) * cam.zoom;
  ctx.save();
  // Night, but not pitch black: the maze stays faintly readable outside the lamp,
  // and the lamp's pool is clearly brighter. The exit beacon still shines through.
  ctx.fillStyle = 'rgba(4,5,10,0.70)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.globalCompositeOperation = 'destination-out';
  const light = ctx.createRadialGradient(px, py, radius * 0.25, px, py, radius);
  light.addColorStop(0, 'rgba(0,0,0,1)');
  light.addColorStop(0.75, 'rgba(0,0,0,0.85)');
  light.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(px, py, radius, 0, Math.PI * 2);
  ctx.fill();
  // The exit beacon shines through the dark so the way out stays findable.
  const ex = (state.level.exit.x + 0.5) * TILE;
  const ey = (state.level.exit.y + 0.5) * TILE;
  const bx = (ex - cam.x) * cam.zoom;
  const by = cam.top + (ey - cam.y) * cam.zoom;
  const beaconR = PLAYER.beacon * 0.4 * cam.zoom;
  const beacon = ctx.createRadialGradient(bx, by, 4, bx, by, beaconR);
  beacon.addColorStop(0, 'rgba(0,0,0,0.5)');
  beacon.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = beacon;
  ctx.beginPath();
  ctx.arc(bx, by, beaconR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  void pal;
  void now;
}

function drawHud(ctx, state, pal) {
  const player = state.player;
  ctx.fillStyle = 'rgba(10,12,20,0.82)';
  ctx.fillRect(0, 0, FIELD.width, 56);
  ctx.fillStyle = pal.panelEdge;
  ctx.fillRect(0, 56, FIELD.width, 2);
  ctx.fillStyle = SHARED.text;
  ctx.font = `bold 19px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(levelTitle(state.levelIndex), 20, 21);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = SHARED.muted;
  ctx.fillText(state.level.def.cn, 20, 43);
  const mm = Math.floor(state.time / 60);
  const ss = Math.floor(state.time % 60);
  const timeText = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  ctx.fillStyle = SHARED.text;
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`⏱ ${timeText}`, 620, 29);
  ctx.font = `16px ${FONT}`;
  ctx.fillText(`👣 ${state.steps} steps`, 770, 29);
  ctx.textAlign = 'right';
  ctx.fillStyle = SHARED.crystal;
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText(`◆ ${state.crystalsGot}/${state.crystalsTotal}`, 1010, 29);
  ctx.fillStyle = SHARED.star;
  ctx.fillText(`★ ${state.starsGot}/${state.starsTotal}`, 1120, 29);
  ctx.fillStyle = state.level.def.par > 0 ? SHARED.gold : SHARED.muted;
  ctx.font = `15px ${FONT}`;
  if (state.level.def.par > 0) ctx.fillText(`par ${Math.floor(state.level.def.par / 60)}:${String(state.level.def.par % 60).padStart(2, '0')}`, 1240, 29);
  // The Heart's countdown: the maze closes when it hits zero.
  if (state.level.def.limit > 0) {
    const left = Math.max(0, state.level.def.limit - state.levelTime);
    const lm = Math.floor(left / 60);
    const ls = Math.floor(left % 60);
    ctx.fillStyle = left < 60 ? SHARED.danger : SHARED.gold;
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`⏳ ${String(lm).padStart(2, '0')}:${String(ls).padStart(2, '0')} left`, 905, 29);
  }
  // Tool bar along the bottom.
  ctx.fillStyle = 'rgba(10,12,20,0.82)';
  ctx.fillRect(0, FIELD.height - 56, FIELD.width, 56);
  ctx.fillStyle = pal.panelEdge;
  ctx.fillRect(0, FIELD.height - 56, FIELD.width, 2);
  const labels = { reveal: 'Reveal', dash: 'Dash', freeze: 'Freeze', key: 'Key' };
  const keys = { reveal: 'R', dash: 'Shift', freeze: 'F', key: 'auto' };
  for (const b of TOOL_BUTTONS) {
    const count = b.kind === 'key' ? player.keys : player.tools[b.kind];
    const usable = count > 0;
    ctx.fillStyle = usable ? pal.panel : 'rgba(20,24,36,0.6)';
    ctx.strokeStyle = usable ? pal.accent : '#3a4152';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.stroke();
    toolIcon(ctx, b.kind, b.x + 24, b.y + 18, usable ? SHARED.gold : '#5b6478');
    ctx.fillStyle = usable ? SHARED.text : '#5b6478';
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(labels[b.kind], b.x + 42, b.y + 14);
    ctx.fillStyle = SHARED.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText(`${keys[b.kind]} · ×${count}`, b.x + 42, b.y + 29);
  }
  ctx.fillStyle = SHARED.muted;
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`Light ${Math.round(lightRadius(player))} · P pause · M ${state.muted ? 'unmute' : 'mute'}`, FIELD.width - 20, FIELD.height - 28);
  // Freeze banner.
  if (player.freezeTime > 0) {
    ctx.fillStyle = 'rgba(125,211,252,0.9)';
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`❄ Frozen — traps held for ${player.freezeTime.toFixed(1)}s`, FIELD.width / 2, 84);
  }
  // Reveal banner.
  if (player.revealTime > 0) {
    ctx.fillStyle = 'rgba(253,230,138,0.95)';
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('👁 The maze is revealed — follow the light to the exit', FIELD.width / 2, 84);
  }
}

/** The minimap, top right: explored cells only, the exit once seen, Luma as a dot. */
function drawMinimap(ctx, state, pal) {
  const level = state.level;
  const size = 168;
  const ox = FIELD.width - size - 16;
  const oy = 72;
  const cell = size / Math.max(level.cols, level.rows);
  ctx.fillStyle = 'rgba(10,12,20,0.85)';
  ctx.beginPath();
  ctx.roundRect(ox - 6, oy - 6, size + 12, size + 12, 10);
  ctx.fill();
  ctx.strokeStyle = pal.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let y = 0; y < level.rows; y += 1) {
    for (let x = 0; x < level.cols; x += 1) {
      if (!state.visited.has(`${x},${y}`)) continue;
      ctx.fillStyle = level.grid[y][x] === FLOOR ? pal.floor : pal.wall;
      ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
    }
  }
  // Exit, once Luma has seen it.
  if (state.seenExit) {
    ctx.fillStyle = pal.exitBeacon;
    ctx.beginPath();
    ctx.arc(ox + (level.exit.x + 0.5) * cell, oy + (level.exit.y + 0.5) * cell, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.exitCore;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // Crystals seen, as tiny dots.
  for (const c of level.crystals) {
    if (c.got || !state.visited.has(`${c.x},${c.y}`)) continue;
    ctx.fillStyle = SHARED.crystal;
    ctx.fillRect(ox + c.x * cell + 1, oy + c.y * cell + 1, 3, 3);
  }
  const pc = { x: state.player.x / TILE, y: state.player.y / TILE };
  ctx.fillStyle = SHARED.player;
  ctx.beginPath();
  ctx.arc(ox + pc.x * cell, oy + pc.y * cell, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff7d6';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = SHARED.muted;
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('MAP — fills as you explore', ox - 2, oy + size + 20);
}

function drawTitle(ctx, state, pal) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, '#0b0f1a');
  g.addColorStop(1, pal.backdrop);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // A little maze motif behind the title.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 10;
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.arc(640, 360, 60 + i * 46, i * 0.7, i * 0.7 + Math.PI * 1.3);
    ctx.stroke();
  }
  const glow = ctx.createRadialGradient(640, 300, 10, 640, 300, 180);
  glow.addColorStop(0, 'rgba(255,209,102,0.35)');
  glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(640, 300, 180, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = SHARED.player;
  ctx.beginPath();
  ctx.arc(640, 300, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = SHARED.playerCore;
  ctx.beginPath();
  ctx.arc(640, 300, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = SHARED.text;
  ctx.font = `bold 64px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Lantern Hollow', 640, 240);
  ctx.fillStyle = pal.accent;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('提灯迷宫 · Luma the firefly', 640, 278);
  ctx.fillStyle = '#d7dce8';
  ctx.font = `20px ${FONT}`;
  ctx.fillText('Luma must carry her light through the Living Maze and wake the sleeping exit.', 640, 380);
  ctx.fillStyle = SHARED.muted;
  ctx.font = `17px ${FONT}`;
  ctx.fillText('WASD / arrows to move · click a tile to walk there · Shift dash · R reveal · F freeze · E step through a portal · P pause · M mute', 640, 430);
  ctx.fillText('Gather every crystal to open the exit. Stars are optional — collect them all for a perfect run.', 640, 460);
  const pulse = 0.6 + 0.4 * Math.sin(state.time * 3);
  ctx.fillStyle = `rgba(244,241,230,${pulse})`;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('Press Enter to begin', 640, 540);
  if (state.best) {
    ctx.fillStyle = SHARED.gold;
    ctx.font = `17px ${FONT}`;
    ctx.fillText(`Best run: ${state.best.text}`, 640, 590);
  }
  void pal;
}

function drawCard(ctx, state, pal) {
  ctx.fillStyle = 'rgba(4,5,10,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = SHARED.text;
  ctx.font = `bold 52px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(levelTitle(state.levelIndex), 640, 320);
  ctx.fillStyle = pal.accent;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(state.level.def.cn, 640, 368);
  ctx.fillStyle = '#d7dce8';
  ctx.font = `20px ${FONT}`;
  ctx.fillText(state.level.def.hint, 640, 420);
  ctx.fillStyle = SHARED.muted;
  ctx.font = `16px ${FONT}`;
  ctx.fillText(`Crystals ${state.crystalsTotal} · Stars ${state.starsTotal} · ${state.level.def.par ? `Par ${Math.floor(state.level.def.par / 60)}:${String(state.level.def.par % 60).padStart(2, '0')}` : 'No time limit'}`, 640, 460);
}

function drawCenter(ctx, title, sub, pal) {
  ctx.fillStyle = 'rgba(4,5,10,0.66)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = SHARED.text;
  ctx.font = `bold 48px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(title, 640, 330);
  ctx.fillStyle = '#d7dce8';
  ctx.font = `20px ${FONT}`;
  ctx.fillText(sub, 640, 380);
  void pal;
}

function drawLevelComplete(ctx, state, pal) {
  const s = state.levelStats;
  ctx.fillStyle = 'rgba(4,5,10,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = pal.exit;
  ctx.font = `bold 52px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${levelTitle(state.levelIndex)} — clear!`, 640, 300);
  ctx.fillStyle = SHARED.text;
  ctx.font = `21px ${FONT}`;
  ctx.fillText(`Time ${s.time} · Steps ${s.steps} · Crystals ${s.crystals}/${s.crystalsTotal} · Stars ${s.stars}/${s.starsTotal}`, 640, 360);
  ctx.fillText(`Score ${s.score}  —  press Enter for the next level`, 640, 400);
  void pal;
}

function drawGameOver(ctx, state, pal) {
  ctx.fillStyle = 'rgba(10,4,4,0.78)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = SHARED.danger;
  ctx.font = `bold 52px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('The light went out…', 640, 310);
  ctx.fillStyle = SHARED.text;
  ctx.font = `21px ${FONT}`;
  ctx.fillText(state.overReason, 640, 360);
  ctx.fillText(`You reached Level ${state.levelIndex + 1} · Score ${state.score}`, 640, 400);
  ctx.fillStyle = SHARED.muted;
  ctx.font = `18px ${FONT}`;
  ctx.fillText('Press Enter to try again', 640, 460);
  void pal;
}

function drawVictory(ctx, state, pal) {
  ctx.fillStyle = 'rgba(6,10,6,0.8)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = pal.exit;
  ctx.font = `bold 56px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('The exit is awake!', 640, 270);
  ctx.fillStyle = SHARED.text;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('Luma lit every portal. The Living Maze rests.', 640, 320);
  ctx.font = `21px ${FONT}`;
  const mm = Math.floor(state.time / 60);
  const ss = Math.floor(state.time % 60);
  ctx.fillText(`Time ${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')} · Steps ${state.steps} · Crystals ${state.runCrystalsGot}/${state.runCrystalsTotal}`, 640, 380);
  ctx.fillText(`Stars ${state.runStarsGot}/${state.runStarsTotal}${state.perfect ? ' · ★ PERFECT RUN ★' : ''} · Score ${state.score}`, 640, 416);
  if (state.best) {
    ctx.fillStyle = SHARED.gold;
    ctx.fillText(`Best run: ${state.best.text}`, 640, 456);
  }
  ctx.fillStyle = SHARED.muted;
  ctx.font = `18px ${FONT}`;
  ctx.fillText('Press Enter to play again', 640, 520);
  void pal;
}

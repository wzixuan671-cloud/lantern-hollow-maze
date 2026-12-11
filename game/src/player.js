// The firefly: where she is, how she moves, and what her lamp can do.
// Movement is smooth pixels with circle-vs-grid collision; ice makes the floor slick.
// Tools are charges picked up in the maze: dash, reveal, freeze. Keys open locked doors.

import { PLAYER, TILE, TOOLS } from './config.js';
import { FLOOR } from './maze.js';

/** Make the player at the level start, facing right. */
export function createPlayer(start) {
  return {
    x: (start.x + 0.5) * TILE,
    y: (start.y + 0.5) * TILE,
    vx: 0,
    vy: 0,
    faceX: 1,
    faceY: 0,
    moving: false,
    dashTime: 0,
    dashCooldown: 0,
    stun: 0,
    invuln: 0,
    portalCooldown: 0,
    // Tool charges, carried between levels; keys are their own count.
    tools: { reveal: 0, dash: 1, freeze: 0 },
    keys: 0,
    lightBonus: 0,
    revealTime: 0,
    freezeTime: 0,
    // Path the player is walking after a mouse click (cells), or null.
    path: null,
  };
}

/** Current light radius: the lamp grows as light shards are gathered. */
export function lightRadius(player) {
  return Math.min(PLAYER.lightBase + player.lightBonus, PLAYER.lightMax);
}

/** True while a reveal is lit: the whole map shows and secret passages open. */
export function isRevealing(player) {
  return player.revealTime > 0;
}

/** True while a freeze is holding the moving traps still. */
export function isFreezing(player) {
  return player.freezeTime > 0;
}

/** Use a tool. Returns true when a charge was spent. */
export function useTool(player, kind) {
  if (kind === 'key') return false;
  if (player.tools[kind] <= 0) return false;
  player.tools[kind] -= 1;
  if (kind === 'reveal') player.revealTime = TOOLS.reveal.duration;
  if (kind === 'freeze') player.freezeTime = TOOLS.freeze.duration;
  if (kind === 'dash') {
    player.dashTime = TOOLS.dash.duration;
    player.dashCooldown = 1.0;
  }
  return true;
}

/** Pick up a tool lying in the maze. */
export function giveTool(player, kind) {
  if (kind === 'key') {
    player.keys += 1;
    return;
  }
  player.tools[kind] = Math.min(9, player.tools[kind] + TOOLS[kind].charges);
}

/** The cell the player stands in. */
export function playerCell(player) {
  return { x: Math.floor(player.x / TILE), y: Math.floor(player.y / TILE) };
}

/** Whether a grid cell is open floor for the player right now. */
export function cellOpenFor(level, player, x, y) {
  if (x < 0 || y < 0 || x >= level.cols || y >= level.rows) return false;
  if (level.grid[y][x] === FLOOR) return true;
  if (level.doors.some((d) => d.x === x && d.y === y && d.open)) return true;
  const secret = level.secrets.find((s) => s.x === x && s.y === y);
  if (secret && (secret.open || isRevealing(player))) return true;
  return false;
}

/** A secret passage opens once enough light shards were gathered in this level. */
export function updateSecrets(level, shardsGot) {
  for (const s of level.secrets) {
    if (!s.open && shardsGot >= level.secretShards) s.open = true;
  }
}

function collide(player, level, nx, ny) {
  const r = PLAYER.radius;
  // Check the four corners of the player's circle against the grid.
  const points = [
    [nx - r, ny - r], [nx + r, ny - r],
    [nx - r, ny + r], [nx + r, ny + r],
  ];
  for (const [px, py] of points) {
    const cx = Math.floor(px / TILE);
    const cy = Math.floor(py / TILE);
    if (!cellOpenFor(level, player, cx, cy)) return true;
  }
  return false;
}

/**
 * Advance the player one fixed step. `move` is {x, y} in [-1, 1] from keys or from the
 * click-to-move path. `ice` slides: velocity keeps going when the keys let go.
 */
export function stepPlayer(player, level, move, dt, ice) {
  if (player.stun > 0) player.stun -= dt;
  if (player.dashCooldown > 0) player.dashCooldown -= dt;
  if (player.revealTime > 0) player.revealTime -= dt;
  if (player.freezeTime > 0) player.freezeTime -= dt;
  const stunned = player.stun > 0;

  const speed = player.dashTime > 0 ? PLAYER.dashSpeed : PLAYER.speed;
  if (player.dashTime > 0) player.dashTime -= dt;
  const grip = ice ? PLAYER.gripIce : PLAYER.gripNormal;
  const tx = stunned ? 0 : move.x * speed;
  const ty = stunned ? 0 : move.y * speed;
  const k = 1 - Math.exp(-grip * dt);
  player.vx += (tx - player.vx) * k;
  player.vy += (ty - player.vy) * k;

  const nx = player.x + player.vx * dt;
  const ny = player.y + player.vy * dt;
  // Slide along walls: try the full move, then each axis alone.
  if (!collide(player, level, nx, ny)) {
    player.x = nx;
    player.y = ny;
  } else if (!collide(player, level, nx, player.y)) {
    player.x = nx;
    player.vx = 0;
  } else if (!collide(player, level, player.x, ny)) {
    player.y = ny;
    player.vy = 0;
  } else {
    player.vx = 0;
    player.vy = 0;
  }
  player.moving = Math.abs(player.vx) > 12 || Math.abs(player.vy) > 12;
  if (player.moving) {
    const len = Math.hypot(player.vx, player.vy) || 1;
    player.faceX = player.vx / len;
    player.faceY = player.vy / len;
  }
}

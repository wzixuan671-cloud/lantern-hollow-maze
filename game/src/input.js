// Input: keyboard and mouse, both first-class.
// Keys move, dash, reveal, freeze, step through a portal and pause. Clicking a tile
// walks there (shortest path); clicking a tool button in the HUD uses that tool.
// Every action also wakes the audio.

import { findPath } from './maze.js';
import { cellOpenFor, playerCell } from './player.js';

/** Action names the world reads each frame. */
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_REVEAL = 'reveal';
export const ACTION_DASH = 'dash';
export const ACTION_FREEZE = 'freeze';
export const ACTION_PORTAL = 'portal';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_CONFIRM,
  Escape: ACTION_PAUSE,
  p: ACTION_PAUSE,
  P: ACTION_PAUSE,
  r: ACTION_REVEAL,
  R: ACTION_REVEAL,
  f: ACTION_FREEZE,
  F: ACTION_FREEZE,
  e: ACTION_PORTAL,
  E: ACTION_PORTAL,
  m: ACTION_MUTE,
  M: ACTION_MUTE,
};

const KEY_MOVES = {
  ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
  ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
  ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
  ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
};

/**
 * Wire up the canvas and the window. `onAction` gets one-shot actions; the returned
 * object is read every frame for the held movement vector and for mouse clicks.
 * `toWorld(x, y)` converts client pixels to logical game coordinates.
 */
export function createInput(canvas, onAction, toWorld) {
  const input = {
    keys: new Set(),
    click: null,
    clickTile: null,
    button: null,
  };
  const isDashKey = (e) => e.key === 'Shift' || e.key === ' ';

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === ' ') {
      e.preventDefault();
    }
    if (e.repeat) return;
    input.keys.add(e.key);
    if (isDashKey(e)) onAction(ACTION_DASH);
    const action = KEY_ACTIONS[e.key];
    if (action) onAction(action);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  canvas.addEventListener('pointerdown', (e) => {
    const world = toWorld(e.clientX, e.clientY);
    input.click = world;
    input.clickTile = world.tile;
    input.button = world.button;
    onAction('pointer', world);
  });
  return input;
}

/** The held movement vector from the keys, normalised. */
export function moveVector(input) {
  let x = 0;
  let y = 0;
  for (const key of input.keys) {
    const move = KEY_MOVES[key];
    if (move) {
      x += move[0];
      y += move[1];
    }
  }
  if (x !== 0 && y !== 0) {
    const len = Math.hypot(x, y);
    x /= len;
    y /= len;
  }
  return { x, y };
}

/** Whether any movement key is held. */
export function hasMoveKey(input) {
  return moveVector(input).x !== 0 || moveVector(input).y !== 0;
}

/**
 * Turn a click on a maze tile into a walk path (BFS, shortest route). Returns the path
 * (cells, start excluded) or null when the tile is not reachable.
 */
export function clickPath(level, player, tile) {
  if (!tile) return null;
  const start = playerCell(player);
  if (tile.x === start.x && tile.y === start.y) return [];
  const passable = (x, y) => cellOpenFor(level, player, x, y);
  const path = findPath(level.grid, start, tile, passable);
  if (!path) return null;
  return path.slice(1);
}

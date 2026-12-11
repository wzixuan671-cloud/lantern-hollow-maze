// Screenshot staging: ?shot=play|reveal|exit|win (with &seed=N) paints one scene instead
// of running the loop, and sets window.__shotReady once it has painted twice.
// Every shot is deterministic for its seed, so the screenshots are reproducible.

import { createState, startRun, startLevel, stepWorld, handleAction } from './world.js';
import { SCREEN_PLAY, SCREEN_WIN } from './render.js';
import { findPath } from './maze.js';
import { playerCell } from './player.js';
import { TILE, STEP } from './config.js';

/**
 * Drive the player along a BFS path toward `target` for up to `maxSteps` fixed steps.
 * Returns how many steps were actually taken.
 */
function autoWalk(state, target, maxSteps) {
  let taken = 0;
  for (let i = 0; i < maxSteps; i += 1) {
    const cell = playerCell(state.player);
    if (cell.x === target.x && cell.y === target.y) break;
    const path = findPath(state.level.grid, cell, target, (x, y) => {
      const c = state.level.grid[y] && state.level.grid[y][x];
      return c === 1;
    });
    if (!path || path.length < 2) break;
    const next = path[1];
    const tx = (next.x + 0.5) * TILE;
    const ty = (next.y + 0.5) * TILE;
    const dx = tx - state.player.x;
    const dy = ty - state.player.y;
    const dist = Math.hypot(dx, dy) || 1;
    stepWorld(state, { x: dx / dist, y: dy / dist }, STEP);
    taken += 1;
    if (state.screen !== SCREEN_PLAY) break;
  }
  return taken;
}

/** Build the state for a named shot. */
export function stageShot(name, state) {
  if (name === 'win') {
    startRun(state);
    state.screen = SCREEN_WIN;
    state.time = 412;
    state.steps = 1234;
    state.score = 2840;
    state.runCrystalsGot = 37;
    state.runCrystalsTotal = 37;
    state.runStarsGot = 15;
    state.runStarsTotal = 17;
    state.perfect = false;
    state.best = { score: 2840, text: 'Score 2840 · 06:52 · 1234 steps' };
    return state;
  }
  if (name === 'exit') {
    // Ember Hall, level 3: every crystal gathered, Luma standing by the open exit.
    state.levelIndex = 2;
    startLevel(state);
    state.screen = SCREEN_PLAY;
    for (const c of state.level.crystals) {
      c.got = true;
      state.crystalsGot += 1;
    }
    state.score += state.crystalsGot * 50;
    const exit = state.level.exit;
    const near = { x: exit.x, y: exit.y - 1 };
    if (state.level.grid[near.y] && state.level.grid[near.y][near.x] === 1) {
      state.player.x = (near.x + 0.5) * TILE;
      state.player.y = (near.y + 0.5) * TILE;
    } else {
      state.player.x = (exit.x + 0.5) * TILE;
      state.player.y = (exit.y - 0.5) * TILE;
    }
    // Mark the neighbourhood visited so the minimap shows the exit area.
    for (let y = 0; y < state.level.rows; y += 1) {
      for (let x = 0; x < state.level.cols; x += 1) {
        if (Math.abs(x - exit.x) + Math.abs(y - exit.y) <= 5) state.visited.add(`${x},${y}`);
      }
    }
    state.seenExit = true;
    state.time = 96;
    state.steps = 342;
    return state;
  }
  // Default: play — a mid-run moment on level 3 (Ember Hall) with the map half explored.
  // Ember Hall has flames, a secret passage and a 15x15 maze, so the cover shows the
  // game at its most alive: maze, player, crystals, the exit's beacon, a filling minimap.
  state.levelIndex = 2;
  startLevel(state);
  state.screen = SCREEN_PLAY;
  const level = state.level;
  if (level.crystals[0]) autoWalk(state, level.crystals[0], 60 * 12);
  if (level.crystals[1]) autoWalk(state, level.crystals[1], 60 * 10);
  if (name === 'reveal') {
    // Spend a reveal so the whole map lights up for the shot.
    state.player.tools.reveal = 1;
    handleAction(state, 'reveal');
    stepWorld(state, { x: 0, y: 0 }, STEP);
  }
  return state;
}

export { createState };

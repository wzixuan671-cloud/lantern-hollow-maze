// The world: the state machine — title, level card, play, level clear, game over, victory.
// It owns the clock, the steps, the score, the crystal gate on the exit, and every
// collision that matters: pickups, doors, portals, flames and shadows.

import { BEST_KEY, CRYSTAL, STAR, LEVEL_BONUS, PERFECT_BONUS, STEP, TILE, SHARD, TOOLS } from './config.js';
import { createLevel, levelCount, levelPar } from './levels.js';
import { createRandom } from './random.js';
import { FLOOR, findPath } from './maze.js';
import { createPlayer, stepPlayer, lightRadius, isRevealing, isFreezing, useTool, giveTool, playerCell, cellOpenFor, updateSecrets } from './player.js';
import { stepFlames, stepShadows, touchesFlame, touchesShadow } from './hazards.js';
import { portalAt, usePortal } from './portals.js';
import { createAudio, ensureAudio, toggleMute, sfx } from './audio.js';
import { SCREEN_TITLE, SCREEN_CARD, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_LEVEL, SCREEN_OVER, SCREEN_WIN } from './render.js';

export function createState(seed) {
  const random = createRandom(seed);
  return {
    seed,
    random,
    screen: SCREEN_TITLE,
    levelIndex: 0,
    level: null,
    player: null,
    time: 0,
    levelTime: 0,
    steps: 0,
    score: 0,
    crystalsGot: 0,
    crystalsTotal: 0,
    starsGot: 0,
    starsTotal: 0,
    shardsGot: 0,
    // Run-wide totals, for the victory screen and the perfect bonus.
    runCrystalsGot: 0,
    runCrystalsTotal: 0,
    runStarsGot: 0,
    runStarsTotal: 0,
    visited: new Set(),
    seenExit: false,
    best: readBest(),
    muted: false,
    audio: createAudio(),
    overReason: '',
    levelStats: null,
    perfect: false,
    cardTime: 0,
    lastCell: null,
    toast: '',
    toastTime: 0,
    // The mirror ring the player stands on, if any (for the "E — step through" prompt).
    onPortal: null,
    levelStartScore: 0,
    // Particles are just for the eye: drifting motes around the lamp.
    motes: [],
  };
}

function readBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveBest(state) {
  const mm = Math.floor(state.time / 60);
  const ss = Math.floor(state.time % 60);
  const best = {
    score: state.score,
    time: state.time,
    steps: state.steps,
    text: `Score ${state.score} · ${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')} · ${state.steps} steps`,
  };
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // Storage can be off: the best then lasts this visit only.
  }
  state.best = best;
}

/** Start a fresh run from level 1. */
export function startRun(state) {
  state.levelIndex = 0;
  state.time = 0;
  state.steps = 0;
  state.score = 0;
  state.starsGot = 0;
  state.starsTotal = 0;
  state.crystalsGot = 0;
  state.crystalsTotal = 0;
  state.runCrystalsGot = 0;
  state.runCrystalsTotal = 0;
  state.runStarsGot = 0;
  state.runStarsTotal = 0;
  state.perfect = false;
  state.levelStartScore = 0;
  startLevel(state);
}

/** Build the current level and show its name card. */
export function startLevel(state) {
  state.level = createLevel(state.levelIndex, state.random);
  state.player = createPlayer(state.level.start);
  state.levelTime = 0;
  state.crystalsTotal = state.level.crystals.length;
  state.starsTotal = state.level.stars.length;
  state.crystalsGot = 0;
  state.starsGot = 0;
  state.shardsGot = 0;
  state.visited = new Set();
  state.seenExit = false;
  state.lastCell = null;
  state.toast = '';
  state.toastTime = 0;
  state.screen = SCREEN_CARD;
  state.cardTime = 2.2;
  state.motes = [];
  markVisited(state);
}

function markVisited(state) {
  const level = state.level;
  const player = state.player;
  const radius = lightRadius(player);
  const r2 = radius * radius;
  const cx = player.x;
  const cy = player.y;
  const x0 = Math.max(0, Math.floor((cx - radius) / TILE));
  const x1 = Math.min(level.cols - 1, Math.floor((cx + radius) / TILE));
  const y0 = Math.max(0, Math.floor((cy - radius) / TILE));
  const y1 = Math.min(level.rows - 1, Math.floor((cy + radius) / TILE));
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const dx = (x + 0.5) * TILE - cx;
      const dy = (y + 0.5) * TILE - cy;
      if (dx * dx + dy * dy <= r2) state.visited.add(`${x},${y}`);
    }
  }
  const ex = (level.exit.x + 0.5) * TILE;
  const ey = (level.exit.y + 0.5) * TILE;
  if (Math.hypot(ex - cx, ey - cy) <= radius || isRevealing(player)) state.seenExit = true;
}

function fmtTime(t) {
  const mm = Math.floor(t / 60);
  const ss = Math.floor(t % 60);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

/** One fixed step of the world. `move` is the held movement vector; `clickPath` is a BFS path. */
export function stepWorld(state, move, dt) {
  if (state.screen === SCREEN_CARD) {
    state.cardTime -= dt;
    if (state.cardTime <= 0) state.screen = SCREEN_PLAY;
    return;
  }
  if (state.screen !== SCREEN_PLAY) return;
  const level = state.level;
  const player = state.player;
  if (player.portalCooldown > 0) player.portalCooldown -= dt;
  if (player.invuln > 0) player.invuln -= dt;

  // Click-to-move: follow the path, one cell at a time.
  let m = move;
  if (player.path && player.path.length > 0 && move.x === 0 && move.y === 0) {
    const next = player.path[0];
    const tx = (next.x + 0.5) * TILE;
    const ty = (next.y + 0.5) * TILE;
    const dx = tx - player.x;
    const dy = ty - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 6) {
      player.path.shift();
      m = { x: 0, y: 0 };
    } else {
      m = { x: dx / dist, y: dy / dist };
    }
  } else if (move.x !== 0 || move.y !== 0) {
    player.path = null;
  }

  const ice = level.def.ice;
  stepPlayer(player, level, m, dt, ice);
  stepFlames(level, dt, isFreezing(player), 1 + state.levelIndex * 0.08);
  stepShadows(level, dt, isFreezing(player));
  updateSecrets(level, state.shardsGot);
  markVisited(state);

  // Steps: one per new cell entered.
  const cell = playerCell(player);
  if (!state.lastCell || state.lastCell.x !== cell.x || state.lastCell.y !== cell.y) {
    state.lastCell = cell;
    state.steps += 1;
    if (state.steps % 6 === 0) sfx.step(state.audio);
  }

  state.time += dt;
  state.levelTime += dt;
  if (state.toastTime > 0) state.toastTime -= dt;

  // The Heart's clock: run out of time and the maze closes.
  const limit = state.level.def.limit || 0;
  if (limit > 0 && state.levelTime > limit) {
    endRun(state, 'The Heart of the Maze closed — the exit sealed itself.');
    return;
  }

  // Pickups.
  for (const c of level.crystals) {
    if (!c.got && c.x === cell.x && c.y === cell.y) {
      c.got = true;
      state.crystalsGot += 1;
      state.score += CRYSTAL.points;
      sfx.crystal(state.audio);
      if (state.crystalsGot >= state.crystalsTotal) {
        sfx.exitOpen(state.audio);
        state.toast = 'The exit is awake — go!';
        state.toastTime = 2.5;
      }
    }
  }
  for (const s of level.stars) {
    if (!s.got && s.x === cell.x && s.y === cell.y) {
      s.got = true;
      state.starsGot += 1;
      state.score += STAR.points;
      sfx.star(state.audio);
    }
  }
  for (const s of level.shards) {
    if (!s.got && s.x === cell.x && s.y === cell.y) {
      s.got = true;
      state.shardsGot += 1;
      player.lightBonus += SHARD.light;
      sfx.shard(state.audio);
      state.toast = 'Light shard! Your lamp burns brighter.';
      state.toastTime = 2;
    }
  }
  for (const t of level.tools) {
    if (!t.got && t.x === cell.x && t.y === cell.y) {
      t.got = true;
      giveTool(player, t.kind);
      sfx.tool(state.audio);
      state.toast = t.kind === 'key' ? 'Key! It opens a locked door.' : `${t.kind} +${TOOLS[t.kind].charges} — press ${TOOLS[t.kind].key} to use it.`;
      state.toastTime = 2.5;
    }
  }

  // Locked doors open when you walk up with a key.
  for (const d of level.doors) {
    if (d.open) continue;
    const dx = (d.x + 0.5) * TILE - player.x;
    const dy = (d.y + 0.5) * TILE - player.y;
    if (Math.hypot(dx, dy) < TILE && player.keys > 0) {
      d.open = true;
      player.keys -= 1;
      state.score += 25;
      sfx.door(state.audio);
      state.toast = 'A shortcut opens!';
      state.toastTime = 2;
    }
  }

  // Portals: standing on one only shows the prompt — teleporting is the player's choice (E).
  state.onPortal = portalAt(level, cell.x, cell.y);

  // Flames burn; shadows catch.
  if (player.invuln <= 0) {
    const flame = touchesFlame(level, player.x, player.y);
    if (flame) {
      state.time += 5;
      state.levelTime += 5;
      player.stun = 0.7;
      player.invuln = 1.4;
      player.vx = -player.faceX * 260;
      player.vy = -player.faceY * 260;
      sfx.flame(state.audio);
      state.toast = 'Burned! +5 seconds on the clock.';
      state.toastTime = 2;
    }
    const shadow = touchesShadow(level, player.x, player.y);
    if (shadow) {
      state.time += 8;
      state.levelTime += 8;
      // A shadow does not throw you all the way back: it shoves you six cells back
      // along the road you came on, so the setback stings without ending the run.
      const back = findPath(level.grid, cell, level.start, (x, y) => level.grid[y][x] === FLOOR);
      const retreat = back && back.length > 6 ? back[6] : level.start;
      player.x = (retreat.x + 0.5) * TILE;
      player.y = (retreat.y + 0.5) * TILE;
      player.vx = 0;
      player.vy = 0;
      player.path = null;
      player.stun = 0.7;
      player.invuln = 1.6;
      sfx.shadow(state.audio);
      state.toast = 'Caught by a shadow — shoved back! +8 seconds.';
      state.toastTime = 2.5;
    }
  }

  // The exit: sealed until every crystal is gathered.
  if (cell.x === level.exit.x && cell.y === level.exit.y) {
    if (state.crystalsGot >= state.crystalsTotal) {
      completeLevel(state);
    } else if (state.toastTime <= 0) {
      state.toast = `The exit is sealed — ${state.crystalsTotal - state.crystalsGot} more crystal${state.crystalsTotal - state.crystalsGot === 1 ? '' : 's'} to wake it.`;
      state.toastTime = 2;
    }
  }
}

function completeLevel(state) {
  const par = levelPar(state.levelIndex);
  let bonus = LEVEL_BONUS.base;
  let parBonus = 0;
  if (par > 0 && state.levelTime <= par) parBonus = 300;
  state.score += bonus + parBonus;
  state.runCrystalsGot += state.crystalsGot;
  state.runCrystalsTotal += state.crystalsTotal;
  state.runStarsGot += state.starsGot;
  state.runStarsTotal += state.starsTotal;
  state.levelStats = {
    time: fmtTime(state.levelTime),
    steps: state.steps,
    crystals: state.crystalsGot,
    crystalsTotal: state.crystalsTotal,
    stars: state.starsGot,
    starsTotal: state.starsTotal,
    score: state.score,
    parBonus,
  };
  sfx.level(state.audio);
  if (state.levelIndex + 1 >= levelCount()) {
    winRun(state);
  } else {
    state.screen = SCREEN_LEVEL;
  }
}

function winRun(state) {
  // Perfect means every star in every level of the run.
  state.perfect = state.runStarsTotal > 0 && state.runStarsGot >= state.runStarsTotal;
  if (state.perfect) state.score += PERFECT_BONUS;
  state.screen = SCREEN_WIN;
  sfx.win(state.audio);
  if (!state.best || state.score > state.best.score) saveBest(state);
}

function endRun(state, reason) {
  state.overReason = reason;
  state.screen = SCREEN_OVER;
  sfx.over(state.audio);
}

/** One-shot actions from keys and buttons. */
export function handleAction(state, action, input) {
  ensureAudio(state.audio);
  if (action === 'pointer') return;
  if (action === 'mute') {
    state.muted = toggleMute(state.audio);
    return;
  }
  // Space doubles as "confirm" on the screens and "step through a portal" while playing.
  if (action === 'portal' && state.screen !== SCREEN_PLAY) action = 'confirm';
  if (state.screen === SCREEN_TITLE) {
    if (action === 'confirm') startRun(state);
    return;
  }
  if (state.screen === SCREEN_CARD) {
    if (action === 'confirm') state.screen = SCREEN_PLAY;
    return;
  }
  if (state.screen === SCREEN_LEVEL) {
    if (action === 'confirm') {
      state.levelIndex += 1;
      startLevel(state);
    }
    return;
  }
  if (state.screen === SCREEN_OVER || state.screen === SCREEN_WIN) {
    if (action === 'confirm') startRun(state);
    return;
  }
  if (state.screen === SCREEN_PAUSED) {
    if (action === 'pause' || action === 'confirm') state.screen = SCREEN_PLAY;
    return;
  }
  if (state.screen !== SCREEN_PLAY) return;
  if (action === 'pause') {
    state.screen = SCREEN_PAUSED;
    return;
  }
  if (action === 'portal') {
    const cell = playerCell(state.player);
    const twin = usePortal(state.level, state.player, cell);
    if (twin) {
      sfx.portal(state.audio);
      state.visited.add(`${twin.x},${twin.y}`);
      state.onPortal = null;
    }
    return;
  }
  if (action === 'reveal') {
    if (useTool(state.player, 'reveal')) sfx.reveal(state.audio);
    return;
  }
  if (action === 'dash') {
    if (useTool(state.player, 'dash')) sfx.dash(state.audio);
    return;
  }
  if (action === 'freeze') {
    if (useTool(state.player, 'freeze')) sfx.freeze(state.audio);
    return;
  }
  if (action === 'restart') startRun(state);
}

/** Click-to-move: set the player's path from a clicked tile. */
export function handleClick(state, tile) {
  if (state.screen !== SCREEN_PLAY) return;
  const level = state.level;
  const player = state.player;
  if (!tile) return;
  if (!cellOpenFor(level, player, tile.x, tile.y)) return;
  const start = playerCell(player);
  const path = findPath(level.grid, start, tile, (x, y) => cellOpenFor(level, player, x, y));
  if (path && path.length > 1) player.path = path.slice(1);
}

/** The run's total stars, for the victory screen. */
export function totalStars(state) {
  return state.starsTotal;
}

export { STEP };

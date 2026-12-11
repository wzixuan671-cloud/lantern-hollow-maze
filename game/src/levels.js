// Levels: turn one LEVELS entry into a playable level, and name what the player sees.
// The theme of a level is its palette plus its mechanic, not its size.

import { LEVELS, PALETTES, FINAL_LEVEL } from './config.js';
import { buildLevel } from './maze.js';

/** The palette object for a level index. */
export function paletteFor(levelIndex) {
  return PALETTES[LEVELS[levelIndex].palette];
}

/** "Level 2 — Ice Cavern" and its hint line, for the name card and the HUD. */
export function levelTitle(levelIndex) {
  const def = LEVELS[levelIndex];
  return `Level ${levelIndex + 1} — ${def.name}`;
}

export function levelHint(levelIndex) {
  return LEVELS[levelIndex].hint;
}

/** The Chinese name, for the level card. */
export function levelNameCn(levelIndex) {
  return LEVELS[levelIndex].cn;
}

/** Build level `levelIndex` (0-based) with the given random source. */
export function createLevel(levelIndex, random) {
  return buildLevel(LEVELS[levelIndex], random);
}

/** How many levels the run has. */
export function levelCount() {
  return FINAL_LEVEL;
}

/** Par time in seconds for a level (0 means no par). */
export function levelPar(levelIndex) {
  return LEVELS[levelIndex].par || 0;
}

/** Whether this level's floor is ice. */
export function levelIsIce(levelIndex) {
  return LEVELS[levelIndex].ice;
}

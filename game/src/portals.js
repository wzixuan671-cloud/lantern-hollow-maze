// Mirror portals: stand on one and press E (or Space) to come out of its twin, far away.
// Portals always come in pairs; each knows the cell of its twin.
// Teleporting is a choice, never automatic — a ring never blocks the corridor it stands in.

import { TILE } from './config.js';

/** The portal in `level` at cell (x, y), or null. */
export function portalAt(level, x, y) {
  return level.portals.find((p) => p.x === x && p.y === y) ?? null;
}

/**
 * Teleport the player to the twin of the portal they stand on.
 * Returns the twin cell, or null when there is no portal here or the cooldown is running.
 * A short cooldown stops instant bouncing back and forth.
 */
export function usePortal(level, player, cell) {
  if (player.portalCooldown > 0) return null;
  const portal = portalAt(level, cell.x, cell.y);
  if (!portal) return null;
  const twin = portal.other;
  player.x = (twin.x + 0.5) * TILE;
  player.y = (twin.y + 0.5) * TILE;
  player.vx = 0;
  player.vy = 0;
  player.portalCooldown = 1.0;
  player.path = null;
  return twin;
}

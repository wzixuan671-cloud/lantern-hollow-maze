// The moving dangers: wandering flames and patrolling shadows.
// A flame touch costs seconds on the clock; a shadow touch shoves you back down the road.
// Freeze holds them both still for a few seconds.

import { FLAME, SHADOW, TILE } from './config.js';
import { FLOOR } from './maze.js';

/** A flame drifts along corridors, turning at random at each junction. */
export function stepFlames(level, dt, frozen, speedScale) {
  for (const f of level.flames) {
    if (frozen) continue;
    f.pause -= dt;
    if (f.pause > 0) continue;
    const speed = FLAME.speed * speedScale;
    const cx = (f.x + 0.5) * TILE;
    const cy = (f.y + 0.5) * TILE;
    // Move in tile steps: walk toward the centre of the next cell in `dir`.
    if (f.px === undefined) { f.px = cx; f.py = cy; }
    const tx = cx + f.dir[0] * TILE;
    const ty = cy + f.dir[1] * TILE;
    const nx = f.px + f.dir[0] * speed * dt;
    const ny = f.py + f.dir[1] * speed * dt;
    const reached = f.dir[0] !== 0
      ? (f.dir[0] > 0 ? nx >= tx : nx <= tx)
      : (f.dir[1] > 0 ? ny >= ty : ny <= ty);
    if (reached) {
      f.px = tx;
      f.py = ty;
      f.x += f.dir[0];
      f.y += f.dir[1];
      // At the new cell, pick a fresh direction (never straight back unless forced).
      const options = [];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx2 = f.x + dx;
        const ny2 = f.y + dy;
        if (nx2 < 0 || ny2 < 0 || nx2 >= level.cols || ny2 >= level.rows) continue;
        if (level.grid[ny2][nx2] !== FLOOR) continue;
        if (dx === -f.dir[0] && dy === -f.dir[1]) continue;
        options.push([dx, dy]);
      }
      if (options.length === 0) {
        f.dir = [-f.dir[0], -f.dir[1]];
      } else {
        f.dir = options[Math.floor(Math.random() * options.length)];
      }
      f.pause = 0.05;
    } else {
      f.px = nx;
      f.py = ny;
    }
  }
}

/** Pixel position of a flame (it glides between cells). */
export function flamePos(f) {
  return { x: f.px ?? (f.x + 0.5) * TILE, y: f.py ?? (f.y + 0.5) * TILE };
}

/** A shadow walks a fixed patrol route and back, forever. */
export function stepShadows(level, dt, frozen) {
  for (const s of level.shadows) {
    if (frozen) continue;
    s.wait -= dt;
    if (s.wait > 0) continue;
    const route = s.route;
    const speed = SHADOW.speed * dt / TILE;
    s.progress = (s.progress ?? 0) + speed * s.dir;
    if (s.progress >= route.length - 1) {
      s.progress = route.length - 1;
      s.dir = -1;
      s.wait = 0.4;
    } else if (s.progress <= 0) {
      s.progress = 0;
      s.dir = 1;
      s.wait = 0.4;
    }
  }
}

/** Pixel position of a shadow, interpolated along its route. */
export function shadowPos(s) {
  const route = s.route;
  const p = s.progress ?? 0;
  const i = Math.floor(p);
  const frac = p - i;
  const a = route[i];
  const b = route[Math.min(i + 1, route.length - 1)];
  return {
    x: ((a.x + (b.x - a.x) * frac) + 0.5) * TILE,
    y: ((a.y + (b.y - a.y) * frac) + 0.5) * TILE,
  };
}

/** True when the player is close enough to a flame to be burned. */
export function touchesFlame(level, px, py) {
  for (const f of level.flames) {
    const pos = flamePos(f);
    if (Math.hypot(pos.x - px, pos.y - py) < TILE * 0.62) return f;
  }
  return null;
}

/** True when the player is close enough to a shadow to be caught. */
export function touchesShadow(level, px, py) {
  for (const s of level.shadows) {
    const pos = shadowPos(s);
    if (Math.hypot(pos.x - px, pos.y - py) < TILE * 0.62) return s;
  }
  return null;
}

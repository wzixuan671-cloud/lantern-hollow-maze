// The maze itself: generation by recursive backtracker, placement of everything in it,
// and the pathfinding the player, the click-to-move and the patrols all share.
// A level is solvable without ever opening a locked door or a secret passage: those are
// shortcuts only, never the one road to the exit or a crystal.

import { int, pick, shuffle } from './random.js';
import { SECRET_SHARDS } from './config.js';

/** Cell kinds in the grid. */
export const WALL = 0;
export const FLOOR = 1;

/** Directions: east, south, west, north (two cells at a time while carving). */
const DIRS = [[2, 0], [0, 2], [-2, 0], [0, -2]];

/** Carve a perfect maze (every floor cell reachable, exactly one path between any two). */
export function generateMaze(cols, rows, random) {
  const grid = [];
  for (let y = 0; y < rows; y += 1) grid.push(new Array(cols).fill(WALL));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = FLOOR;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of DIRS) {
      const nx = cell.x + dx;
      const ny = cell.y + dy;
      if (nx > 0 && nx < cols - 1 && ny > 0 && ny < rows - 1 && grid[ny][nx] === WALL) {
        options.push({ x: nx, y: ny, wx: cell.x + dx / 2, wy: cell.y + dy / 2 });
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = pick(random, options);
    grid[next.wy][next.wx] = FLOOR;
    grid[next.y][next.x] = FLOOR;
    stack.push({ x: next.x, y: next.y });
  }
  // A few loops, so the maze is not one thin tree: knock out some extra walls.
  const loops = Math.floor((cols * rows) / 14);
  for (let i = 0; i < loops; i += 1) {
    const x = int(random, 1, cols - 1);
    const y = int(random, 1, rows - 1);
    const horizontal = grid[y][x - 1] === FLOOR && grid[y][x + 1] === FLOOR;
    const vertical = grid[y - 1] && grid[y + 1] && grid[y - 1][x] === FLOOR && grid[y + 1][x] === FLOOR;
    if (grid[y][x] === WALL && (horizontal || vertical)) grid[y][x] = FLOOR;
  }
  return grid;
}

/** Every floor cell, as {x, y}. */
export function floorCells(grid) {
  const out = [];
  for (let y = 0; y < grid.length; y += 1) {
    for (let x = 0; x < grid[y].length; x += 1) {
      if (grid[y][x] === FLOOR) out.push({ x, y });
    }
  }
  return out;
}

/** Wall cells that sit between two floor cells — the only places a door or a secret can go. */
export function wallBetweenFloors(grid) {
  const out = [];
  const rows = grid.length;
  const cols = grid[0].length;
  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      if (grid[y][x] !== WALL) continue;
      const h = grid[y][x - 1] === FLOOR && grid[y][x + 1] === FLOOR;
      const v = grid[y - 1][x] === FLOOR && grid[y + 1][x] === FLOOR;
      if (h || v) out.push({ x, y });
    }
  }
  return out;
}

/**
 * Breadth-first shortest path. `passable(x, y)` decides what counts as open; the default
 * is floor only. Returns the list of cells from start to goal (inclusive), or null.
 */
export function findPath(grid, start, goal, passable) {
  const rows = grid.length;
  const cols = grid[0].length;
  const open = (x, y) => (passable ? passable(x, y) : grid[y] && grid[y][x] === FLOOR);
  if (!open(start.x, start.y) || !open(goal.x, goal.y)) return null;
  const prev = new Map();
  const key = (x, y) => `${x},${y}`;
  const queue = [start];
  prev.set(key(start.x, start.y), null);
  while (queue.length > 0) {
    const cell = queue.shift();
    if (cell.x === goal.x && cell.y === goal.y) {
      const path = [];
      let at = cell;
      while (at) {
        path.unshift(at);
        at = prev.get(key(at.x, at.y));
      }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cell.x + dx;
      const ny = cell.y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!open(nx, ny)) continue;
      if (prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), cell);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/** Manhattan distance between two cells. */
export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/**
 * Pick `count` floor cells, each at least `minDist` from the start and from every other
 * picked cell, spread by distance from the start. Returns the picked cells.
 */
export function scatter(grid, random, count, start, minDist, taken) {
  const cells = shuffle(random, floorCells(grid)).filter((c) => {
    if (manhattan(c, start) < minDist) return false;
    for (const t of taken) if (manhattan(c, t) < 3) return false;
    return true;
  });
  // Prefer the farthest cells first, so pickups sit deep in the maze.
  cells.sort((a, b) => manhattan(b, start) - manhattan(a, start));
  const out = [];
  for (const cell of cells) {
    if (out.length >= count) break;
    if (out.some((o) => manhattan(o, cell) < 4)) continue;
    out.push(cell);
    taken.push(cell);
  }
  return out;
}

/**
 * Build one level: the maze, the exit, and everything placed in it.
 * `def` is one entry of LEVELS. Returns the level object the world plays.
 */
export function buildLevel(def, random) {
  const { cols, rows } = def;
  const grid = generateMaze(cols, rows, random);
  const start = { x: 1, y: 1 };
  const exit = { x: cols - 2, y: rows - 2 };
  const taken = [start, exit];
  const passable = (x, y) => grid[y] && grid[y][x] === FLOOR;

  // Crystals first: the exit stays sealed until every one is gathered.
  const crystals = scatter(grid, random, def.crystals, start, 4, taken).map((c) => ({ ...c, got: false }));
  const stars = scatter(grid, random, def.stars, start, 5, taken).map((c) => ({ ...c, got: false }));
  const shards = scatter(grid, random, def.shards, start, 3, taken).map((c) => ({ ...c, got: false }));

  // Tools: one of each kind the level calls for, placed where you must go looking.
  const tools = [];
  const toolKinds = ['reveal', 'dash', 'freeze', 'key'];
  const toolCells = scatter(grid, random, toolKinds.length, start, 3, taken);
  toolKinds.forEach((kind, i) => {
    if (toolCells[i]) tools.push({ ...toolCells[i], kind, got: false });
  });

  // Locked doors and secret passages: wall cells between two floors, i.e. shortcuts.
  const between = shuffle(random, wallBetweenFloors(grid));
  const doors = between.slice(0, def.doors).map((c) => ({ ...c, open: false }));
  const secrets = between.slice(def.doors, def.doors + def.secrets).map((c) => ({ ...c, open: false }));
  const secretSet = new Set(secrets.map((s) => `${s.x},${s.y}`));
  const doorSet = new Set(doors.map((d) => `${d.x},${d.y}`));

  // Portals come in pairs, far apart, so each is a shortcut across the maze.
  const portals = [];
  const portalCells = scatter(grid, random, def.portals * 2, start, 6, taken);
  for (let i = 0; i + 1 < portalCells.length; i += 2) {
    const a = portalCells[i];
    const b = portalCells[i + 1];
    portals.push({ ...a, pair: i / 2, other: b });
    portals.push({ ...b, pair: i / 2, other: a });
  }

  // Flames wander; shadows patrol a fixed route between two far cells.
  // A shadow patrols a real stretch (never a tiny loop), and its route never ENDS on a
  // pickup: a crystal, a star, a tool or the exit itself must be collectable without a
  // shadow pausing on it. It may pass through one on its round — the player times that,
  // and a touch only shoves them back, it never ends the run.
  const critical = new Set();
  for (const c of [exit, ...crystals, ...stars, ...shards, ...tools]) critical.add(`${c.x},${c.y}`);
  const flameCells = scatter(grid, random, def.flames, start, 6, taken);
  const flames = flameCells.map((c) => ({ x: c.x, y: c.y, dir: pick(random, [[1, 0], [-1, 0], [0, 1], [0, -1]]), pause: 0 }));
  const shadows = [];
  for (let i = 0; i < def.shadows; i += 1) {
    const far = floorCells(grid).filter((c) => manhattan(c, start) > Math.floor((cols + rows) / 2));
    if (far.length === 0) break;
    let placed = false;
    for (let attempt = 0; attempt < 8 && !placed; attempt += 1) {
      const a = pick(random, far);
      const b = pick(random, far);
      const route = findPath(grid, a, b, passable);
      const endsOnPickup = route && (critical.has(`${route[0].x},${route[0].y}`) || critical.has(`${route[route.length - 1].x},${route[route.length - 1].y}`));
      if (route && route.length > 12 && !endsOnPickup) {
        shadows.push({ route, index: int(random, 0, route.length), dir: 1, wait: 0 });
        placed = true;
      }
    }
  }

  // The level must be solvable with doors and secrets treated as walls.
  const mustReach = [exit, ...crystals, ...stars, ...shards, ...tools, ...portals];
  for (const target of mustReach) {
    if (!findPath(grid, start, target, passable)) return buildLevel(def, random);
  }
  // Secret passages and doors must actually shorten a route, or they are decoration.
  const keptSecrets = secrets.filter((s) => {
    const withSecret = (x, y) => grid[y][x] === FLOOR || secretSet.has(`${x},${y}`);
    const direct = findPath(grid, start, exit, passable);
    const via = findPath(grid, start, exit, withSecret);
    return via && direct && via.length < direct.length;
  });
  const keptDoors = doors.filter((d) => {
    const withDoor = (x, y) => grid[y][x] === FLOOR || doorSet.has(`${x},${y}`);
    const direct = findPath(grid, start, exit, passable);
    const via = findPath(grid, start, exit, withDoor);
    return via && direct && via.length < direct.length;
  });

  return {
    def, grid, cols, rows, start, exit,
    crystals, stars, shards, tools,
    doors: keptDoors, secrets: keptSecrets, portals, flames, shadows,
    secretShards: SECRET_SHARDS,
  };
}

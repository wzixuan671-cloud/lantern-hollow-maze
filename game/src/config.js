// Lantern Hollow — every tuning number, colour and level in one place.
// You are Luma, a little firefly spirit carrying a lamp through the Living Maze.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Pixels per maze tile. */
export const TILE = 40;

export const PLAYER = {
  radius: 13,
  speed: 235,
  dashSpeed: 440,
  dashTime: 0.34,
  /** Ice makes the floor slick: lower grip means more slide. */
  gripNormal: 14,
  gripIce: 3.2,
  /** Light radius in pixels; light shards grow it. */
  lightBase: 280,
  lightPerShard: 20,
  lightMax: 420,
  /** The exit beacon's glow reaches through the dark. */
  beacon: 430,
};

/** A flame touch costs seconds on the clock and knocks the lamp. */
export const FLAME = {
  speed: 82,
  speedPerLevel: 8,
  timePenalty: 5,
  stun: 0.7,
  oilLoss: 0,
};

/** A shadow touch sends you back to the level start and costs time. */
export const SHADOW = {
  speed: 96,
  timePenalty: 8,
};

/** Tools are pickups in the maze; using one consumes a charge. */
export const TOOLS = {
  reveal: { charges: 1, duration: 2.4, key: 'R', name: 'Reveal', verb: '显形' },
  dash: { charges: 2, duration: 0.34, key: 'Shift', name: 'Dash', verb: '疾行' },
  freeze: { charges: 1, duration: 4.0, key: 'F', name: 'Freeze', verb: '冻结' },
  key: { charges: 1, duration: 0, key: 'auto', name: 'Key', verb: '钥匙' },
};

export const CRYSTAL = { points: 50 };
export const STAR = { points: 100 };
export const SHARD = { light: 20 };
export const LEVEL_BONUS = { base: 200 };
export const PERFECT_BONUS = 500;

/** How many light shards in the current level open the secret passages. */
export const SECRET_SHARDS = 2;

/** Six themed zones. Each has its own palette, a new mechanic and a hint line.
 *  Sizes grow, but the theme — not the size — is what makes a level new. */
export const LEVELS = [
  {
    name: 'Moss Ruins', cn: '苔藓遗迹', hint: 'Learn the dark: gather every crystal to wake the exit.',
    cols: 11, rows: 11, flames: 0, shadows: 0, portals: 0, doors: 0, secrets: 0,
    crystals: 4, stars: 2, shards: 2, ice: false, par: 0,
    palette: 'moss',
  },
  {
    name: 'Ice Cavern', cn: '寒冰洞窟', hint: 'The floor is ice — you slide. Brake early, turn gently.',
    cols: 13, rows: 13, flames: 0, shadows: 0, portals: 0, doors: 0, secrets: 1,
    crystals: 5, stars: 3, shards: 2, ice: true, par: 0,
    palette: 'ice',
  },
  {
    name: 'Ember Hall', cn: '余烬大厅', hint: 'Flames wander the halls. One touch costs 5 seconds.',
    cols: 15, rows: 15, flames: 3, shadows: 0, portals: 0, doors: 1, secrets: 1,
    crystals: 6, stars: 3, shards: 3, ice: false, par: 0,
    palette: 'ember',
  },
  {
    name: 'Mirror Hall', cn: '镜厅', hint: 'Two rings, one shortcut — stand on a ring and press E to step through.',
    cols: 15, rows: 15, flames: 0, shadows: 0, portals: 2, doors: 1, secrets: 1,
    crystals: 6, stars: 3, shards: 3, ice: false, par: 0,
    palette: 'mirror',
  },
  {
    name: 'Thorn Corridor', cn: '荆棘回廊', hint: 'Shadows patrol fixed routes. One touch shoves you back down the corridor.',
    cols: 17, rows: 17, flames: 0, shadows: 3, portals: 0, doors: 1, secrets: 2,
    crystals: 7, stars: 3, shards: 3, ice: false, par: 0,
    palette: 'thorn',
  },
  {
    name: 'Heart of the Maze', cn: '迷宫之心', hint: 'Everything at once, against the clock. Beat 180 seconds for a bonus.',
    cols: 19, rows: 19, flames: 3, shadows: 2, portals: 2, doors: 2, secrets: 2,
    crystals: 8, stars: 3, shards: 3, ice: true, par: 180, limit: 420,
    palette: 'heart',
  },
];

/** The last level; finishing it wins the run. */
export const FINAL_LEVEL = LEVELS.length;

/** One palette per zone, so each level reads differently at a glance. */
export const PALETTES = {
  moss: {
    backdrop: '#0b0f0c', fog: '#04050a', floor: '#2a3324', floorAlt: '#242c20',
    wall: '#4a5d3a', wallTop: '#6b8a52', wallEdge: '#141a10',
    exit: '#a7f3d0', exitCore: '#ecfdf5', exitBeacon: '#34d399',
    accent: '#a3e635', accentSoft: '#4d7c0f',
  },
  ice: {
    backdrop: '#0a0f16', fog: '#04060a', floor: '#1d2b3d', floorAlt: '#182534',
    wall: '#3d5a7a', wallTop: '#5b84ad', wallEdge: '#0e1622',
    exit: '#a5f3fc', exitCore: '#ecfeff', exitBeacon: '#22d3ee',
    accent: '#7dd3fc', accentSoft: '#0369a1',
  },
  ember: {
    backdrop: '#120a08', fog: '#0a0403', floor: '#33241d', floorAlt: '#2b1f19',
    wall: '#6b3a28', wallTop: '#96522f', wallEdge: '#1c0f08',
    exit: '#fde68a', exitCore: '#fffbeb', exitBeacon: '#f59e0b',
    accent: '#fb923c', accentSoft: '#9a3412',
  },
  mirror: {
    backdrop: '#0e0a16', fog: '#05030a', floor: '#2a2340', floorAlt: '#241d38',
    wall: '#4c3a78', wallTop: '#6d54a8', wallEdge: '#140e24',
    exit: '#ddd6fe', exitCore: '#faf5ff', exitBeacon: '#a78bfa',
    accent: '#c4b5fd', accentSoft: '#6d28d9',
  },
  thorn: {
    backdrop: '#0d0a12', fog: '#050309', floor: '#241d2e', floorAlt: '#1f1828',
    wall: '#453a5c', wallTop: '#5f4f80', wallEdge: '#120d1c',
    exit: '#bef264', exitCore: '#f7fee7', exitBeacon: '#84cc16',
    accent: '#a3e635', accentSoft: '#3f6212',
  },
  heart: {
    backdrop: '#140808', fog: '#0a0303', floor: '#331d1d', floorAlt: '#2b1919',
    wall: '#6e2b2b', wallTop: '#964040', wallEdge: '#1e0a0a',
    exit: '#fde68a', exitCore: '#fffbeb', exitBeacon: '#fbbf24',
    accent: '#f87171', accentSoft: '#991b1b',
  },
};

/** Shared colours that do not change per zone. */
export const SHARED = {
  crystal: '#7dd3fc', crystalCore: '#e0f2fe',
  star: '#fde047', starCore: '#fefce8',
  shard: '#fef08a', shardCore: '#fefce8',
  key: '#fbbf24', keyCore: '#fef3c7',
  door: '#a78bfa', doorCore: '#ede9fe',
  flame: '#fb923c', flameCore: '#ffedd5',
  shadow: '#8b5cf6', shadowCore: '#ede9fe',
  portal: '#e879f9', portalCore: '#fae8ff',
  player: '#ffd166', playerCore: '#fff7d6',
  light: '#ffe9a8',
  text: '#f4f1e6', muted: '#9aa3b8',
  panel: '#141824', panelEdge: '#2a3044',
  gold: '#fbbf24', danger: '#f87171',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'lantern-hollow.best';

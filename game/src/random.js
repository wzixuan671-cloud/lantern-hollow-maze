// A small seeded random source (mulberry32) so a maze is the same for a seed, and a
// screenshot staged with ?seed=N always shows the same maze.

/** Make a random function from a 32-bit seed. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random integer in [min, max). */
export function int(random, min, max) {
  return min + Math.floor(random() * (max - min));
}

/** Pick one item from an array. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}

/** A new array with its items shuffled (Fisher-Yates). */
export function shuffle(random, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

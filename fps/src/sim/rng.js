// Seeded dice (mulberry32). The state lives in the match, so a match replays
// exactly from its seed and its commands.

export function makeRng(seed) {
  return { s: seed >>> 0 };
}

export function next(rng) {
  rng.s = (rng.s + 0x6d2b79f5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function range(rng, a, b) {
  return a + (b - a) * next(rng);
}

export function pick(rng, list) {
  return list[Math.floor(next(rng) * list.length) % list.length];
}

/** A whole-number seed from text, so "?seed=colony" works. */
export function seedFrom(text) {
  let h = 2166136261;
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Deterministic PRNG, 15-bit modular arithmetic, and numeric helpers for the 100B population model.

export const TOTAL = 100_000_000_000;
export const TOTAL_BIG = BigInt(TOTAL);
export const MOD_B = 32768;
export const MOD_B2 = 1073741824;
export const CHIANG_ID = 88202537867;

export function mulAddMod(a, b, off) {
  const b2 = Math.floor(b / MOD_B2);
  const rem = b - b2 * MOD_B2;
  const b1 = rem >>> 15;
  const b0 = rem & 32767;
  let t = (a * b2) % TOTAL;
  t = (t * MOD_B + a * b1) % TOTAL;
  return (t * MOD_B + a * b0 + off) % TOTAL;
}

export const number = n => n.toLocaleString('zh-CN');
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const randomFor = (id, salt = 0) => {
  const mix = seed => {
    let x = Math.imul(seed ^ (seed >>> 16), 0x21f0aaad);
    x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
    return x ^ (x >>> 15);
  };
  const high = Math.floor(id / 4294967296);
  let a = mix((id | 0) ^ salt);
  let b = mix(high ^ salt ^ 0x85ebca6b);
  let c = mix((id | 0) ^ 0x9e3779b9);
  let d = mix(high ^ 0x6d2b79f5);
  return () => {
    const value = (a + b + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (((c << 21) | (c >>> 11)) + value) | 0;
    return (value >>> 0) / 4294967296;
  };
};

export const pick = (items, rng) => items[Math.floor(rng() * items.length)];

export function weighted(items, rng) {
  let value = rng() * items.reduce((sum, item) => sum + item[0], 0);
  for (const [weight, item] of items) {
    if ((value -= weight) < 0) return item;
  }
  return items.at(-1)[1];
}

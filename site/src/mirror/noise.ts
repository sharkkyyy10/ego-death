/** Must match NOISE in worker/index.js. */
export const NOISE = 15;

/** A whole number from -NOISE to NOISE, every one equally likely. */
function draw(): number {
  const sides = 2 * NOISE + 1;
  const fair = 256 - (256 % sides);
  const byte = new Uint8Array(1);
  do crypto.getRandomValues(byte);
  while (byte[0] >= fair);
  return (byte[0] % sides) - NOISE;
}

/**
 * Blurs scores before they leave the browser. The errors cancel out in an average, but a single answer stays
 * deniable, even towards an owner who invents all the others. Values may leave 0..100: cutting them off
 * would pull the averages towards the middle.
 */
export const blur = (ratings: readonly number[]): number[] => ratings.map((v) => v + draw());

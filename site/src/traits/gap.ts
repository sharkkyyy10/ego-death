export interface Gap {
  /** Data minus self, per trait: positive when the data shows more of the trait than claimed. */
  deltas: number[];
  /** Index of the trait with the widest gap; the first one wins a tie. */
  widest: number;
  /** Mean absolute gap, 0 to 100. */
  index: number;
}

export function gapBetween(self: readonly number[], data: readonly number[]): Gap {
  const deltas = data.map((v, i) => v - self[i]);
  let widest = 0;
  for (let i = 1; i < deltas.length; i++) {
    if (Math.abs(deltas[i]) > Math.abs(deltas[widest])) widest = i;
  }
  const total = deltas.reduce((sum, d) => sum + Math.abs(d), 0);
  return { deltas, widest, index: Math.round(total / deltas.length) };
}

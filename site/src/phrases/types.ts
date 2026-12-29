export interface TraitLines {
  /** Claimed more than the data shows. */
  over: readonly [string, string];
  /** The data shows more than was claimed. */
  under: readonly [string, string];
  match: string;
}

export interface Library {
  lines: readonly TraitLines[];
  /** Overclaimed, yet the data is still on the high side. */
  stillHigh: readonly [string, string];
  /** Underclaimed, yet the data is still on the low side. */
  stillLow: readonly [string, string];
  verdicts: {
    prefix: string;
    high: readonly string[];
    low: readonly string[];
    accurate: string;
  };
}

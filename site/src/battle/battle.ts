export interface Duel {
  /** -1 when the first card takes the trait, 1 when the second does, 0 for a tie. */
  winners: (-1 | 0 | 1)[];
  score: [number, number];
  /** Trait with the widest difference; the first one wins a tie. */
  widest: number;
  outcome: "twins" | "draw" | "close" | "win" | "sweep";
}

const DIGITS = /^\d{8}$/;

/** Reads eight levels from a string of digits, or returns null. */
export function parseDigits(text: string | null): number[] | null {
  return text && DIGITS.test(text) ? [...text].map(Number) : null;
}

/** Reads "#a=12345678&b=12345678". Either side may be missing. */
export function parseFragment(hash: string): { a: number[] | null; b: number[] | null } {
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  return { a: parseDigits(q.get("a")), b: parseDigits(q.get("b")) };
}

export const battlePath = (a: readonly number[], b?: readonly number[]): string =>
  `/vs#a=${a.join("")}${b ? `&b=${b.join("")}` : ""}`;

/** Finds a rival in whatever was pasted: a battle link, or bare digits with or without separators. */
export function parseRival(text: string): number[] | null {
  const at = text.indexOf("#");
  if (at >= 0) return parseFragment(text.slice(at)).a;
  return parseDigits(text.replace(/[\s-]/g, ""));
}

export function duel(a: readonly number[], b: readonly number[]): Duel {
  const winners = a.map((v, i) => Math.sign(b[i] - v) as -1 | 0 | 1);
  const score: [number, number] = [winners.filter((w) => w < 0).length, winners.filter((w) => w > 0).length];
  let widest = 0;
  let distance = 0;
  a.forEach((v, i) => {
    const d = Math.abs(v - b[i]);
    distance += d;
    if (d > Math.abs(a[widest] - b[widest])) widest = i;
  });
  const lead = Math.abs(score[0] - score[1]);
  const outcome =
    distance <= 6
      ? "twins"
      : lead === 0
        ? "draw"
        : lead === 1
          ? "close"
          : Math.max(...score) >= 7
            ? "sweep"
            : "win";
  return { winners, score, widest, outcome };
}

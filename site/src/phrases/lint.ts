/**
 * Real medical and psychiatric vocabulary has no place in a joke about playlists. These stems are searched in
 * every user-facing string, in both languages.
 */
const CLINICAL =
  /disorder|syndrom|symptom|patient|patholog|depressi|dépressi|anxi|bipol|schizo|psycho|psychiat|narciss|autis|adhd|\btdah\b|\bocd\b|\btoc\b|insomni|addict|dépendan|neuros|névros|compuls|mania\b|manie\b|maniaque|manic\b|obsess|trauma|therap|thérap|clinic|cliniq|disease|maladi|illness|medic|médic|treatment|traitement|suicid|paranoi|paranoï|delusion|dement|démen|phobi/i;
const LABEL = /diagnos/i;
const LABEL_START = /^(Diagnosis: |Diagnostic : )/;

/** Returns what is wrong with a string, or null when it is fine. */
export function lint(text: string): string | null {
  const hit = CLINICAL.exec(text);
  if (hit) return hit[0];
  if (LABEL.test(text.replace(LABEL_START, ""))) return "diagnosis outside a parody label";
  return null;
}

/** Every string in a nested structure; functions are skipped because their output is linted by callers. */
export function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

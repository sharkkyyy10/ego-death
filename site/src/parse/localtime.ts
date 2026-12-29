const DAY = 86_400_000;

/**
 * Returns a function that gives the local time of a UTC instant, as milliseconds since the epoch on a local
 * wall clock. Asking Intl about every play is slow, so the offset is looked up at both ends of each UTC day
 * and only days on which the clocks change are resolved play by play.
 */
export function localClock(timeZone: string): (utc: number) => number {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  });
  const exact = (utc: number): number => {
    const whole = Math.floor(utc / 1000) * 1000;
    const p: Record<string, number> = {};
    for (const { type, value } of format.formatToParts(whole)) p[type] = Number(value);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - whole;
  };
  const edge = new Map<number, number>();
  const at = (day: number): number => {
    let v = edge.get(day);
    if (v === undefined) {
      v = exact(day * DAY);
      edge.set(day, v);
    }
    return v;
  };
  return (utc) => {
    const day = Math.floor(utc / DAY);
    const a = at(day);
    return utc + (a === at(day + 1) ? a : exact(utc));
  };
}

export function browserZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function allZones(): string[] {
  const zones = new Set(Intl.supportedValuesOf("timeZone"));
  zones.add("UTC");
  zones.add(browserZone());
  return [...zones].sort();
}

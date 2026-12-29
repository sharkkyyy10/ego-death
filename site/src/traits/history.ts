/**
 * A listening history stored as columns, so that a decade of plays costs a few typed arrays instead of
 * hundreds of thousands of objects. Rows are sorted by end time.
 */
export interface History {
  n: number;
  /** End of the play, in milliseconds since the epoch (UTC). */
  end: Float64Array;
  ms: Uint32Array;
  artist: Uint32Array;
  track: Uint32Array;
  /** 1 = skipped, 0 = not skipped, -1 = the export does not say. */
  skipped: Int8Array;
  artists: string[];
  tracks: string[];
}

function grow<T extends Float64Array | Uint32Array | Int8Array>(old: T, next: T): T {
  next.set(old as never);
  return next;
}

export class HistoryBuilder {
  private n = 0;
  private cap = 4096;
  private end = new Float64Array(this.cap);
  private ms = new Uint32Array(this.cap);
  private artist = new Uint32Array(this.cap);
  private track = new Uint32Array(this.cap);
  private skipped = new Int8Array(this.cap);
  private artistIds = new Map<string, number>();
  private trackIds = new Map<string, number>();
  private artists: string[] = [];
  private tracks: string[] = [];

  get size(): number {
    return this.n;
  }

  add(end: number, ms: number, artistName: string, trackName: string, skipped: -1 | 0 | 1): void {
    const a = this.artistId(artistName);
    this.push(end, ms, a, this.trackId(a, trackName), skipped);
  }

  artistId(name: string): number {
    let a = this.artistIds.get(name);
    if (a === undefined) {
      a = this.artists.push(name) - 1;
      this.artistIds.set(name, a);
    }
    return a;
  }

  trackId(artist: number, name: string): number {
    const key = `${artist}\u0000${name}`;
    let t = this.trackIds.get(key);
    if (t === undefined) {
      t = this.tracks.push(name) - 1;
      this.trackIds.set(key, t);
    }
    return t;
  }

  /** Adds a play whose artist and track are already known by id. */
  push(end: number, ms: number, a: number, t: number, skipped: -1 | 0 | 1): void {
    if (this.n === this.cap) {
      this.cap *= 2;
      this.end = grow(this.end, new Float64Array(this.cap));
      this.ms = grow(this.ms, new Uint32Array(this.cap));
      this.artist = grow(this.artist, new Uint32Array(this.cap));
      this.track = grow(this.track, new Uint32Array(this.cap));
      this.skipped = grow(this.skipped, new Int8Array(this.cap));
    }
    const i = this.n++;
    this.end[i] = end;
    this.ms[i] = ms;
    this.artist[i] = a;
    this.track[i] = t;
    this.skipped[i] = skipped;
  }

  /** Sorts by time and drops exact repeats, which appear when two exports overlap. */
  finish(): History {
    const { end, ms, track, n } = this;
    const compare = (a: number, b: number) => end[a] - end[b] || track[a] - track[b] || ms[a] - ms[b];
    const order = new Uint32Array(n);
    let sorted = true;
    for (let i = 0; i < n; i++) {
      order[i] = i;
      if (sorted && i > 0 && compare(i - 1, i) > 0) sorted = false;
    }
    if (!sorted) order.sort(compare);
    let kept = 0;
    for (let i = 0; i < n; i++) {
      if (kept > 0 && compare(order[kept - 1], order[i]) === 0) continue;
      order[kept++] = order[i];
    }
    const h: History = {
      n: kept,
      end: new Float64Array(kept),
      ms: new Uint32Array(kept),
      artist: new Uint32Array(kept),
      track: new Uint32Array(kept),
      skipped: new Int8Array(kept),
      artists: this.artists,
      tracks: this.tracks,
    };
    for (let i = 0; i < kept; i++) {
      const j = order[i];
      h.end[i] = end[j];
      h.ms[i] = ms[j];
      h.artist[i] = this.artist[j];
      h.track[i] = track[j];
      h.skipped[i] = this.skipped[j];
    }
    return h;
  }
}

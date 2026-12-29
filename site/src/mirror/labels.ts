/** The three views of one trait, each 0 to 100. */
export interface Views {
  self: number;
  friends: number;
  data: number;
}

/**
 * Who stands apart:
 * - consensus: all three lie within NEAR points of each other
 * - blindSpot: friends and data are closest together, so you are the one who sees it differently
 * - mask: you and your data are closest together, so your friends see something else
 * - myth: you and your friends are closest together, and the data contradicts you both
 */
export type Label = "consensus" | "blindSpot" | "mask" | "myth";

export const NEAR = 15;

export const spread = (v: Views): number =>
  Math.max(v.self, v.friends, v.data) - Math.min(v.self, v.friends, v.data);

/** Equal distances are settled in the order blind spot, mask, myth. */
export function labelOf(v: Views): Label {
  if (spread(v) <= NEAR) return "consensus";
  const friendsData = Math.abs(v.friends - v.data);
  const selfData = Math.abs(v.self - v.data);
  const selfFriends = Math.abs(v.self - v.friends);
  if (friendsData <= selfData && friendsData <= selfFriends) return "blindSpot";
  return selfData <= selfFriends ? "mask" : "myth";
}

export interface Mirror {
  views: Views[];
  labels: Label[];
  /** Trait on which the three disagree the most; the first one wins a tie. */
  widest: number;
}

export function compare(
  self: readonly number[],
  friends: readonly number[],
  data: readonly number[],
): Mirror {
  const views = self.map((s, i) => ({ self: s, friends: friends[i], data: data[i] }));
  let widest = 0;
  for (let i = 1; i < views.length; i++) if (spread(views[i]) > spread(views[widest])) widest = i;
  return { views, labels: views.map(labelOf), widest };
}

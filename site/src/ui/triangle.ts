import { s } from "../lib/dom.ts";
import type { Label, Views } from "../mirror/labels.ts";

const SIZE = 58;
const CORNERS: readonly [keyof Views, number][] = [
  ["self", -90],
  ["data", 30],
  ["friends", 150],
];
const ODD: Record<Label, keyof Views | null> = {
  consensus: null,
  blindSpot: "self",
  mask: "friends",
  myth: "data",
};

function point(angle: number, value: number): [number, number] {
  const r = SIZE * (0.12 + (0.88 * value) / 100);
  const a = (angle * Math.PI) / 180;
  return [r * Math.cos(a), r * Math.sin(a)];
}
const path = (values: Views) =>
  `M${CORNERS.map(([k, a]) =>
    point(a, values[k])
      .map((x) => x.toFixed(2))
      .join(" "),
  ).join("L")}Z`;

/**
 * One trait as a triangle: a corner per point of view, further out for higher scores. An even triangle is
 * agreement; the corner that stands apart is highlighted.
 */
export function triangle(v: Views, label: Label, names: Record<keyof Views, string>, text: string) {
  const even = (n: number): Views => ({ self: n, friends: n, data: n });
  return s(
    "svg",
    { viewBox: "-96 -84 192 140", class: "triangle", role: "img", "aria-label": text },
    s("path", { class: "tri-grid", d: path(even(100)) }),
    s("path", { class: "tri-grid", d: path(even(50)) }),
    s("path", { class: `tri-shape is-${label}`, d: path(v) }),
    ...CORNERS.map(([k, a]) => {
      const [x, y] = point(a, v[k]);
      return s("circle", { class: ODD[label] === k ? "tri-dot is-odd" : "tri-dot", cx: x, cy: y, r: 4 });
    }),
    ...CORNERS.map(([k, a]) => {
      const [x, y] = point(a, 100);
      return s(
        "text",
        {
          class: "tri-label",
          x: k === "self" ? 0 : x * 1.05,
          y: k === "self" ? y - 10 : y + 18,
          "text-anchor": "middle",
        },
        `${names[k]} ${v[k]}`,
      );
    }),
  );
}

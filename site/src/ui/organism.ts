import { s } from "../lib/dom.ts";

/** Radius of a trait value (0..100) as a fraction of the full figure. Shared with the card shader. */
export const R_MIN = 0.3;

/**
 * Outline radius at an angle, in turns from the top. Trait k sits at k/8 of a turn, and neighbours are joined
 * with a smoothstep, so the outline passes through every value exactly and never overshoots.
 */
export function radiusAt(values: readonly number[], turn: number): number {
  const x = (turn - Math.floor(turn)) * 8;
  const k = Math.floor(x) % 8;
  const f = x - Math.floor(x);
  const w = f * f * (3 - 2 * f);
  const v = values[k] * (1 - w) + values[(k + 1) % 8] * w;
  return R_MIN + ((1 - R_MIN) * v) / 100;
}

export function outline(values: readonly number[], size: number, scale = 1, steps = 192): string {
  let d = "";
  for (let i = 0; i < steps; i++) {
    const turn = i / steps;
    const r = radiusAt(values, turn) * size * scale;
    const a = (turn - 0.25) * 2 * Math.PI;
    d += `${i === 0 ? "M" : "L"}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}

export interface OrganismView {
  svg: SVGSVGElement;
  update(self: readonly number[], data: readonly number[] | null, label: string): void;
}

/**
 * Two outlines, one per version of you. The coloured region is their symmetric difference (even-odd fill of
 * both paths), so its area is the gap itself.
 */
export function organism(traitLabels: readonly string[]): OrganismView {
  const size = 150;
  const id = `foil-${Math.random().toString(36).slice(2)}`;
  const gap = s("path", { "fill-rule": "evenodd", fill: `url(#${id})`, class: "org-gap" });
  const rings = [0.25, 0.5, 0.75].map((k) => ({ k, path: s("path", { class: "org-ring" }) }));
  const self = s("path", { class: "org-self" });
  const data = s("path", { class: "org-data" });
  const stops = ["#7DE2FF", "#B79CFF", "#FF9AD5", "#FFD48A", "#B8F35A"];
  const svg = s(
    "svg",
    { viewBox: "-282 -190 564 380", class: "organism", role: "img" },
    s(
      "defs",
      {},
      s(
        "linearGradient",
        { id, x1: "0", y1: "0", x2: "1", y2: "1" },
        ...stops.map((c, i) => s("stop", { offset: i / (stops.length - 1), "stop-color": c })),
      ),
    ),
    ...traitLabels.map((_, k) => {
      const a = (k / 8 - 0.25) * 2 * Math.PI;
      return s("line", {
        class: "org-axis",
        x1: size * R_MIN * Math.cos(a),
        y1: size * R_MIN * Math.sin(a),
        x2: size * Math.cos(a),
        y2: size * Math.sin(a),
      });
    }),
    gap,
    ...rings.map((r) => r.path),
    self,
    data,
    ...traitLabels.map((label, k) => {
      const a = (k / 8 - 0.25) * 2 * Math.PI;
      const x = Math.cos(a);
      // Labels on the horizontal axis have the least room, so theirs may take two lines.
      const cut = Math.abs(x) > 0.9 ? label.lastIndexOf(" ") : -1;
      const lines = cut > 0 ? [label.slice(0, cut), label.slice(cut + 1)] : [label];
      return s(
        "text",
        {
          class: "org-label",
          y: (size + 16) * Math.sin(a) + 4 - (lines.length - 1) * 8,
          "text-anchor": Math.abs(x) < 0.1 ? "middle" : x > 0 ? "start" : "end",
        },
        ...lines.map((line, i) => s("tspan", { x: (size + 12) * x, dy: i * 16 }, line)),
      );
    }),
  );
  return {
    svg,
    update(selfValues, dataValues, label) {
      const a = outline(selfValues, size);
      self.setAttribute("d", a);
      const b = dataValues ? outline(dataValues, size) : "";
      data.setAttribute("d", b);
      gap.setAttribute("d", dataValues ? `${a}${b}` : "");
      for (const { k, path } of rings) path.setAttribute("d", outline(dataValues ?? selfValues, size, k));
      svg.setAttribute("aria-label", label);
    },
  };
}

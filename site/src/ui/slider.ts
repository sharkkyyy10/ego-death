import { h } from "../lib/dom.ts";

let serial = 0;

export interface SliderOptions {
  label: string;
  value: number;
  low?: string;
  high?: string;
  onInput: (value: number) => void;
}

/** A labelled 0-100 range input that shows its value. */
export function slider(o: SliderOptions): HTMLElement {
  const id = `slider-${++serial}`;
  const out = h("output", { for: id, class: "slider-value" }, String(o.value));
  const input = h("input", { type: "range", id, min: 0, max: 100, step: 1, value: o.value });
  const paint = () => input.style.setProperty("--fill", `${input.value}%`);
  input.addEventListener("input", () => {
    out.textContent = input.value;
    paint();
    o.onInput(Number(input.value));
  });
  paint();
  return h(
    "div",
    { class: "slider" },
    h("label", { for: id }, o.label),
    out,
    input,
    o.low && o.high ? h("div", { class: "slider-ends" }, h("span", {}, o.low), h("span", {}, o.high)) : null,
  );
}

import { locale, tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import { allZones, browserZone } from "../parse/localtime.ts";
import type { WorkerReply, WorkerRequest } from "../parse/messages.ts";
import { CATEGORIES, readScreenTime } from "../parse/screen.ts";
import { go, type Page } from "../router.ts";
import { patch, state } from "../state.ts";
import { friendsPanel } from "./mirror.ts";

const EXPORT_HELP = "https://support.spotify.com/article/understanding-your-data/";
const PRIVACY_PAGE = "https://www.spotify.com/account/privacy/";
const SAMPLE = "/samples/streaming-history-demo.json";

function screenForm(): HTMLElement {
  const t = tr().evidence;
  const saved = state().screen;
  const hours = h("input", { type: "text", inputmode: "decimal", id: "hours", value: saved.hours ?? "" });
  const pickups = h("input", {
    type: "text",
    inputmode: "numeric",
    id: "pickups",
    value: saved.pickups ?? "",
  });
  const picks = [0, 1, 2].map((i) =>
    h(
      "select",
      { id: `category-${i}`, "aria-label": t.category(i + 1) },
      h("option", { value: "" }, t.none),
      ...CATEGORIES.map((c) =>
        h("option", { value: c, selected: saved.categories[i] === c }, t.categories[c]),
      ),
    ),
  );
  const save = () =>
    patch({
      screen: readScreenTime(
        hours.value,
        pickups.value,
        picks.map((p) => p.value),
      ),
    });
  return h(
    "form",
    { class: "screen-form", onchange: save, oninput: save, onsubmit: (e) => e.preventDefault() },
    h("div", { class: "field" }, h("label", { for: "hours" }, t.hours), hours),
    h("div", { class: "field" }, h("label", { for: "pickups" }, t.pickups), pickups),
    h("fieldset", {}, h("legend", {}, t.topThree), ...picks),
  );
}

export const evidence: Page = (root) => {
  // The self-assessment only means something if it comes before the data.
  if (!state().self) return go("/self", true);
  const t = tr().evidence;
  const status = h("div", { class: "status", role: "status" });
  const next = h("a", { class: "button", href: "/report" }, t.next);
  let worker: Worker | null = null;
  let chosen: File[] = [];

  const show = () => {
    const r = state().reading;
    next.hidden = !r;
    if (!r) return;
    const date = (ms: number) =>
      new Date(ms).toLocaleDateString(locale(), { dateStyle: "medium", timeZone: r.zone });
    status.replaceChildren(
      h("p", {}, h("strong", {}, t.found(r.plays.toLocaleString(locale()), date(r.from), date(r.to)))),
      ...r.reports
        .filter((f) => f.problem)
        .map((f) => h("p", { class: "problem" }, `${f.name}: ${t.problems[f.problem ?? "not-json"]}`)),
    );
  };

  const run = (request: WorkerRequest) => {
    worker?.terminate();
    worker = new Worker(new URL("../parse/worker.ts", import.meta.url), { type: "module" });
    status.replaceChildren(h("p", {}, t.reading));
    next.hidden = true;
    worker.onmessage = (e: MessageEvent<WorkerReply>) => {
      if (e.data.ok) {
        patch({ reading: e.data.reading });
        show();
        return;
      }
      patch({ reading: null });
      status.replaceChildren(
        h("p", { class: "problem" }, t.nothing),
        ...e.data.reports.map((f) =>
          h("p", { class: "problem" }, `${f.name}: ${t.problems[f.problem ?? "no-music"]}`),
        ),
      );
    };
    worker.onerror = () => status.replaceChildren(h("p", { class: "problem" }, t.crashed));
    worker.postMessage(request);
  };

  const zone = h(
    "select",
    {
      id: "zone",
      onchange: () => {
        patch({ zone: zone.value });
        read(chosen);
      },
    },
    ...allZones().map((z) => h("option", { value: z, selected: z === (state().zone ?? browserZone()) }, z)),
  );
  const read = (files: Iterable<File> | null | undefined) => {
    chosen = [...(files ?? chosen)];
    if (chosen.length) run({ kind: "files", files: chosen, zone: zone.value, demo: false });
  };
  const input = h("input", {
    type: "file",
    id: "export",
    multiple: true,
    accept: ".zip,.json,application/zip,application/json",
    onchange: () => read(input.files),
  });
  const drop = h(
    "div",
    {
      class: "drop",
      ondragover: (e) => {
        e.preventDefault();
        drop.dataset.over = "";
      },
      ondragleave: () => delete drop.dataset.over,
      ondrop: (e) => {
        e.preventDefault();
        delete drop.dataset.over;
        read((e as DragEvent).dataTransfer?.files);
      },
    },
    h("label", { for: "export" }, t.choose),
    input,
    h("p", { class: "note" }, t.accepted),
  );

  root.append(
    h("h1", {}, t.h1),
    h("p", { class: "lead" }, t.lead),
    h(
      "div",
      { class: "columns" },
      h(
        "section",
        {},
        h("h2", {}, t.uploadTitle),
        h("div", { class: "field" }, h("label", { for: "zone" }, t.zone), zone),
        drop,
        h("p", {}, t.noExport),
        h(
          "div",
          { class: "row" },
          h(
            "button",
            {
              type: "button",
              class: "plain-button",
              onclick: async () => {
                chosen = [];
                try {
                  const res = await fetch(SAMPLE);
                  if (!res.ok) throw new Error(String(res.status));
                  const file = new File([await res.blob()], "streaming-history-demo.json");
                  run({ kind: "files", files: [file], zone: "UTC", demo: true });
                } catch {
                  status.replaceChildren(h("p", { class: "problem" }, tr().card.failures.offline));
                }
              },
            },
            t.demo,
          ),
          h(
            "button",
            {
              type: "button",
              class: "plain-button",
              onclick: () => {
                chosen = [];
                run({ kind: "demo-two-years" });
              },
            },
            t.demoTwo,
          ),
        ),
        status,
        next,
      ),
      h(
        "section",
        {},
        h("h2", {}, t.screenTitle),
        h("p", {}, t.screenLead),
        screenForm(),
        h("h2", {}, t.howTitle),
        h("ol", { class: "steps" }, ...t.how.map((step) => h("li", {}, step))),
        h(
          "p",
          {},
          h("a", { href: PRIVACY_PAGE, rel: "noopener" }, t.privacyLink),
          " · ",
          h("a", { href: EXPORT_HELP, rel: "noopener" }, t.helpLink),
        ),
      ),
    ),
  );
  // Exports take days to arrive, and friends can answer in the meantime.
  const friends = friendsPanel(() => {});
  root.append(friends.element);
  show();
  return () => {
    worker?.terminate();
    friends.stop();
  };
};

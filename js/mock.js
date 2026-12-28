// Draws a sample screen from a pattern's ui data. Rendered twice: once as a wireframe, once finished.
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) { const s = document.createElement("span"); s.className = "t"; s.textContent = text; n.append(s); }
  return n;
}
const box = (cls, ...kids) => { const n = el("div", cls); n.append(...kids.filter(Boolean)); return n; };

const MODULES = {
  slots: ({ days, times, pick }) => box("m-slots",
    box("days", ...days.map((d, i) => el("div", i === 1 ? "chip on" : "chip", d))),
    box("times", ...times.map((t, i) => el("div", i === pick ? "slot on" : i % 5 === 2 ? "slot off" : "slot", t)))),
  tiles: (items) => box("m-tiles", ...items.map(([name, meta], i) => {
    const art = el("div", "art"); art.style.setProperty("--i", i);
    return box("tile", art, el("div", "name", name), el("div", "meta", meta));
  })),
  table: ({ cols, rows }) => box("m-table",
    box("tr th", ...cols.map((c) => el("div", "", c))),
    ...rows.map((r) => box("tr", ...r.map((c, i) => i === r.length - 1
      ? el("div", "pill " + (/wait|low|check/i.test(c) ? "warn" : "good"), c) : el("div", "", c))))),
  chat: (msgs) => box("m-chat", ...msgs.map(([who, text, src]) => {
    const b = el("div", "msg " + who, text);
    if (src) b.append(el("div", "src", src));
    return b;
  }), box("compose", el("div", "", "Type a question"), el("i", "send"))),
  bars: ({ title, rows }) => box("m-bars", el("div", "mt", title),
    box("plot", ...rows.map(([l, v], i) => {
      const bar = el("i", v === Math.max(...rows.map((r) => r[1])) ? "bar on" : "bar");
      bar.style.setProperty("--v", v / 100); bar.style.setProperty("--i", i);
      return box("col", bar, el("div", "lab", l));
    }))),
  map: (stops) => box("m-map", el("i", "road r1"), el("i", "road r2"), el("i", "road r3"), el("i", "block b1"), el("i", "block b2"), el("i", "block b3"),
    ...stops.map((s, i) => el("div", "pin p" + i, s))),
  list: ({ title, rows }) => box("m-list", el("div", "mt", title), ...rows.map(([a, b]) => box("row", el("div", "", a), el("div", "meta", b)))),
  steps: ({ title, rows }) => box("m-steps", el("div", "mt", title), ...rows.map(([a, done]) => box("row" + (done ? " done" : ""), el("i", "tick"), el("div", "", a)))),
  fields: ({ title, rows, btn }) => box("m-fields", el("div", "mt", title), ...rows.map(([a, b]) => box("row", el("div", "meta", a), el("div", "", b))), el("div", "go", btn)),
};

function screen(ui, brand, hue, kind) {
  const s = box("screen " + kind,
    box("bar", el("div", "brand", brand), box("links", ...ui.nav.map((n, i) => el("div", i ? "" : "on", n))), el("div", "cta", ui.cta)),
    box("body",
      box("main", el("div", "h", ui.head), el("div", "sub", ui.sub), MODULES[ui.main[0]](ui.main[1])),
      box("side", MODULES[ui.side[0]](ui.side[1]))));
  s.style.setProperty("--h", hue);
  return s;
}

/** Replace the mock's content and play the wireframe-to-finished reveal. */
export function drawMock(root, pattern, brand) {
  root.replaceChildren(
    screen(pattern.ui, brand, pattern.hue, "wire"),
    screen(pattern.ui, brand, pattern.hue, "done"),
    el("i", "seam"));
}

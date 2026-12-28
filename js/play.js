// Small interactive pieces: letters that widen in the wind, routes, the boarding pass, and the service toys.
import { calm, whenSeen, autoSlide } from "./motion.js?v=3";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const make = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || "", textContent: text ?? "" });
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

/* ---------- Letters in the wind: the typeface's width follows the pointer ---------- */
export function wind(node, { from = 100, to = 125, light = 700, heavy = 800, reach = 170 } = {}) {
  node.setAttribute("aria-label", node.textContent.replace(/\s+/g, " ").trim());
  if (node.tagName === "P" || node.tagName === "SPAN") node.setAttribute("role", "img");
  const letters = [];
  node.querySelectorAll("br").forEach((b) => b.remove());
  for (const t of [...node.childNodes]) {
    if (t.nodeType !== 3) continue;
    const line = make("span", "wind-line"); line.ariaHidden = "true";
    for (const ch of t.textContent.trim()) {
      const s = make("span", "", ch);
      line.append(s); letters.push({ s, v: 0, to: 0 });
    }
    t.replaceWith(line);
  }
  if (calm.matches) return;
  let raf = 0, src = null;
  const measure = () => letters.forEach((l) => { const r = l.s.getBoundingClientRect(); l.x = r.left + r.width / 2 + scrollX; l.y = r.top + r.height / 2 + scrollY; });
  const paint = () => {
    let busy = false;
    for (const l of letters) {
      l.to = src ? Math.max(0, 1 - Math.hypot(l.x - src.x, (l.y - src.y) * 1.2) / reach) : 0;
      l.v += (l.to - l.v) * 0.16;
      if (Math.abs(l.to - l.v) > 0.004) busy = true;
      l.s.style.fontVariationSettings = `"wdth" ${(from + (to - from) * l.v).toFixed(1)}, "wght" ${Math.round(light + (heavy - light) * l.v)}`;
    }
    raf = busy || src?.gust ? requestAnimationFrame(paint) : 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(paint); };
  const gust = () => {
    const xs = letters.map((l) => l.x), ys = letters.map((l) => l.y), a = Math.min(...xs) - reach, b = Math.max(...xs) + reach, t0 = performance.now();
    src = { x: a, y: (Math.min(...ys) + Math.max(...ys)) / 2, gust: true };
    const run = (now) => {
      if (!src?.gust) return;
      const p = (now - t0) / 1500; src.x = a + (b - a) * p;
      if (p < 1) requestAnimationFrame(run); else src = null;
    };
    requestAnimationFrame(run); kick();
  };
  paint(); measure();
  document.fonts.ready.then(measure);
  addEventListener("resize", () => { if (!raf) measure(); });
  const zone = node.closest("section, footer");
  zone.addEventListener("pointermove", (e) => { if (!raf) measure(); src = { x: e.pageX, y: e.pageY }; kick(); });
  for (const ev of ["pointerleave", "pointerup", "pointercancel"]) zone.addEventListener(ev, (e) => { if (ev === "pointerleave" || e.pointerType === "touch") { src = null; kick(); } });
  // A tap anywhere in the section, or a scroll, sends a gust through the letters.
  let last = 0;
  const puff = () => { const now = performance.now(); if (now - last < 1700) return; last = now; if (!raf) measure(); gust(); };
  zone.addEventListener("click", puff);
  addEventListener("scroll", () => { const r = node.getBoundingClientRect(); if (r.bottom > 80 && r.top < innerHeight) puff(); }, { passive: true });
  let seen = false;
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !seen) { seen = true; document.fonts.ready.then(() => { measure(); gust(); }); } }, { threshold: 0.5 }).observe(node);
}

/* ---------- Routes: a curve through a row of dots ---------- */
const NS = "http://www.w3.org/2000/svg";
export function route(box, dots, onDraw) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "route-line"); svg.setAttribute("aria-hidden", "true");
  box.prepend(svg);
  const api = { segs: [], draw };
  function draw() {
    const o = box.getBoundingClientRect();
    if (!o.width) return;
    svg.setAttribute("viewBox", `0 0 ${o.width} ${o.height}`);
    const pts = dots().map((d) => { const r = d.getBoundingClientRect(); return [r.left + r.width / 2 - o.left, r.top + r.height / 2 - o.top]; });
    const kept = api.segs.map((s) => s.getAttribute("class"));
    api.segs = pts.slice(1).map((p, i) => {
      const a = pts[i], dx = p[0] - a[0], dy = p[1] - a[1], flat = Math.abs(dx) > Math.abs(dy);
      const el = document.createElementNS(NS, "path");
      el.setAttribute("d", flat ? `M${a} C${a[0] + dx / 2} ${a[1]} ${a[0] + dx / 2} ${p[1]} ${p}` : `M${a} C${a[0]} ${a[1] + dy * 0.55} ${p[0]} ${a[1] + dy * 0.45} ${p}`);
      if (kept[i]) el.setAttribute("class", kept[i]);
      return el;
    });
    api.pts = pts;
    svg.replaceChildren(...api.segs);
    onDraw?.(api, svg);
  }
  new ResizeObserver(draw).observe(box);
  document.fonts.ready.then(draw);
  draw();
  return api;
}

/** Fly a node along one path. Resolves when it lands. */
export function fly(node, path, ms) {
  const len = path.getTotalLength();
  const put = (p) => {
    const a = path.getPointAtLength(len * p), b = path.getPointAtLength(Math.min(len, len * p + 2)), c = path.getPointAtLength(Math.max(0, len * p - 2));
    node.style.transform = `translate(${a.x}px, ${a.y}px) rotate(${Math.atan2(b.y - c.y, b.x - c.x)}rad)`;
  };
  if (calm.matches || document.hidden) { put(1); return Promise.resolve(); }
  return new Promise((done) => {
    const t0 = performance.now();
    const tick = (now) => {
      const p = clamp((now - t0) / ms, 0, 1);
      put(p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
      p < 1 ? requestAnimationFrame(tick) : done();
    };
    requestAnimationFrame(tick);
  });
}

/* ---------- Steps: a bird flies the route as you scroll ---------- */
export function stepsRoute() {
  const box = $("[data-steps]"), items = $$("li", box), bird = $("[data-steps-bird]");
  let len = 0, was = 0, full, marks = [];
  const r = route(box, () => $$(".dot", box), (api, svg) => {
    const d = api.segs.map((s, i) => (i ? s.getAttribute("d").replace(/^M\S+ /, "") : s.getAttribute("d"))).join(" ");
    const base = document.createElementNS(NS, "path"); full = document.createElementNS(NS, "path");
    base.setAttribute("d", d); full.setAttribute("d", d); full.setAttribute("class", "ok");
    let sum = 0; marks = [0, ...api.segs.map((s) => (sum += s.getTotalLength()))]; len = sum;
    svg.replaceChildren(base, full);
    full.style.strokeDasharray = `${len} ${len}`;
    move();
  });
  function move() {
    if (!full) return;
    const b = box.getBoundingClientRect(), p = calm.matches ? 1 : clamp((innerHeight * 0.62 - b.top) / (b.height * 0.86), 0, 1), at = len * p;
    full.style.strokeDashoffset = len - at;
    const pt = full.getPointAtLength(at), q = full.getPointAtLength(Math.min(len, at + 4));
    bird.style.transform = `translate(${pt.x}px, ${pt.y}px) scaleX(${q.x < pt.x ? -1 : 1})`;
    bird.classList.toggle("flap", Math.abs(at - was) > 0.5); was = at;
    items.forEach((li, i) => li.classList.toggle("ok", at >= marks[i] - 6));
  }
  addEventListener("scroll", () => requestAnimationFrame(move), { passive: true });
  return r;
}

/* ---------- The number 1 and the birds sitting on it ---------- */
export function perch() {
  const one = $("[data-one]");
  let t;
  const off = () => { if (one.classList.contains("fly")) return; one.classList.add("fly"); clearTimeout(t); t = setTimeout(() => one.classList.remove("fly"), 2600); };
  one.addEventListener("pointerenter", off);
  one.addEventListener("click", off);
  if (!calm.matches) whenSeen(one, () => setTimeout(off, 500), 0.4);
}

/* ---------- Boarding pass ---------- */
export function pass(onBook) {
  const box = $("[data-pass]"), name = $("#pass-name"), code = $("[data-pass-code]"), note = $("[data-pass-note]");
  const bars = () => {
    const text = (name.value.trim() || "skyvellia").padEnd(9, "sky").slice(0, 18);
    code.replaceChildren(...[...text].flatMap((ch) => { const n = ch.codePointAt(0); return [1 + (n % 4), 1 + ((n >> 2) % 3)].map((w) => { const i = make("i"); i.style.width = w * 1.5 + "px"; return i; }); }));
  };
  bars();
  name.addEventListener("input", bars);
  box.addEventListener("pointermove", (e) => {
    if (calm.matches) return;
    const r = box.getBoundingClientRect();
    box.style.setProperty("--ry", ((e.clientX - r.left) / r.width - 0.5) * 9 + "deg");
    box.style.setProperty("--rx", (0.5 - (e.clientY - r.top) / r.height) * 9 + "deg");
  });
  box.addEventListener("pointerleave", () => { box.style.setProperty("--ry", "0deg"); box.style.setProperty("--rx", "0deg"); });
  box.addEventListener("submit", (e) => {
    e.preventDefault();
    if (box.classList.contains("torn")) return;
    if (!name.value.trim()) { note.textContent = "Write your name on the pass first."; name.focus(); return; }
    note.textContent = "Pass torn. Taking you to the form…";
    box.classList.add("torn");
    setTimeout(() => { onBook(name.value.trim()); }, calm.matches ? 0 : 950);
    setTimeout(() => { box.classList.remove("torn"); note.textContent = ""; }, 3200);
  });
}

/* ---------- Questions: the bird sits on the one you opened ---------- */
export function faqBird() {
  const list = $("[data-faq]"), bird = $("[data-faq-bird]");
  const sit = () => {
    const d = $("details[open]", list) || $("details", list);
    bird.style.transform = `translate(0, ${d.offsetTop}px)`;
  };
  $$("details", list).forEach((d) => d.addEventListener("toggle", () => { sit(); bird.classList.add("flap"); setTimeout(() => bird.classList.remove("flap"), 700); }));
  new ResizeObserver(sit).observe(list);
}

/* ---------- Services: six wings, each with a toy ---------- */
export function wings() {
  const all = $$(".wing");
  const show = (w) => all.forEach((x) => { const on = x === w; x.classList.toggle("on", on); $("h3 button", x).setAttribute("aria-expanded", on); $(".wing-body", x).inert = !on; });
  // Each toy plays itself once when its wing is first open and on screen, then it is the visitor's.
  const demos = [], played = new Set();
  const demo = (w) => { const i = all.indexOf(w); if (calm.matches || played.has(i)) return; played.add(i); setTimeout(() => w.classList.contains("on") ? demos[i]?.() : played.delete(i), 900); };
  const touched = (w) => played.add(all.indexOf(w));
  all.forEach((w) => { $(".toy", w).addEventListener("pointerdown", () => touched(w)); $(".toy", w).addEventListener("keydown", () => touched(w)); $$("input", w).forEach((i) => { for (const ev of ["pointerdown", "keydown"]) i.addEventListener(ev, () => (i.dataset.used = 1)); }); });
  all.forEach((w) => $(".wing-tab", w).addEventListener("click", () => { show(w); demo(w); }));
  whenSeen($(".toy", all[0]), () => { const w = $(".wing.on"); demo(w); }, 0.4);
  show(all[0]);

  // 1. Design: change the look of a card, or let the button do it.
  const card = $("[data-card]"), round = $("#t-round"), air = $("#t-air"), hues = $$("[data-hue]");
  const style = () => { card.style.setProperty("--r", round.value + "px"); card.style.setProperty("--a", air.value / 10 + "rem"); };
  const hue = (b) => { hues.forEach((x) => x.setAttribute("aria-pressed", x === b)); card.style.setProperty("--ch", b.dataset.hue); card.classList.remove("raw"); };
  [round, air].forEach((i) => i.addEventListener("input", () => { style(); card.classList.remove("raw"); }));
  hues.forEach((b) => b.addEventListener("click", () => hue(b)));
  const fix = $("[data-fix]");
  fix.addEventListener("click", () => {
    if (card.classList.contains("raw") || fix.dataset.sad) { delete fix.dataset.sad; round.value = 16; air.value = 14; style(); hue(hues[Math.floor(Math.random() * 4)]); fix.textContent = "Make it sad again"; }
    else { round.value = 0; air.value = 4; style(); hues.forEach((x) => x.setAttribute("aria-pressed", false)); card.classList.add("raw"); fix.textContent = "Fix it for me"; }
  });
  style();
  demos[0] = () => fix.click();

  // 2. Apps: one screen, any width.
  const device = $("[data-device]"), wide = $("#t-wide"), wideOut = $("[data-wide]");
  const size = () => { device.style.setProperty("--w", wide.value / 100); wideOut.textContent = wide.value < 34 ? "Phone" : wide.value < 72 ? "Tablet" : "Laptop"; };
  wide.addEventListener("input", size); size();
  demos[1] = () => autoSlide(wide, [100, 45, 85]);

  // 3. AI: which line of the file answers the question.
  const lines = $$("[data-line]"), reply = $("[data-reply]");
  let typing = 0;
  $$("[data-about]").forEach((b) => b.addEventListener("click", async () => {
    const run = ++typing, text = b.dataset.reply;
    $$("[data-about]").forEach((x) => x.setAttribute("aria-pressed", x === b));
    lines.forEach((l) => l.classList.toggle("lit", l.dataset.line === b.dataset.about));
    if (calm.matches) { reply.textContent = text; return; }
    for (let i = 1; i <= text.length; i++) { if (run !== typing) return; reply.textContent = text.slice(0, i); await new Promise((r) => setTimeout(r, 16)); }
  }));

  demos[2] = () => $("[data-about]").click();

  // 4. Automation: a messy desk that sorts itself.
  const desk = $("[data-desk]"), tidy = $("[data-tidy]"), KINDS = ["Bills", "Orders", "Leave"];
  const sheets = Array.from({ length: 15 }, (_, i) => { const s = make("i", "sheet k" + (i % 3)); desk.append(s); return s; });
  KINDS.forEach((k, i) => { const l = make("span", "desk-label", k); l.style.left = 18 + i * 32 + "%"; desk.append(l); });
  let neat = false;
  const lay = () => {
    sheets.forEach((s, i) => {
      const x = neat ? 18 + (i % 3) * 32 : 12 + Math.random() * 76, y = neat ? 62 - Math.floor(i / 3) * 5 : 18 + Math.random() * 62;
      s.style.left = x + "%"; s.style.top = y + "%"; s.style.rotate = neat ? "0deg" : Math.random() * 100 - 50 + "deg";
      s.style.transitionDelay = i * 28 + "ms"; s.style.zIndex = neat ? Math.floor(i / 3) + 1 : 1;
    });
    desk.classList.toggle("neat", neat);
    tidy.textContent = neat ? "Make a mess again" : "Tidy the desk";
  };
  tidy.addEventListener("click", () => { neat = !neat; lay(); });
  lay();
  demos[3] = () => { if (!neat) tidy.click(); };

  // 5. Cloud: servers come and go with the visitors.
  const crowd = $("#t-crowd"), rack = $("[data-rack]"), crowdOut = $("[data-crowd]"), rackOut = $("[data-rack-note]");
  const boxes = Array.from({ length: 10 }, () => { const s = make("i", "server"); s.append(make("b")); rack.append(s); return s; });
  const scale = () => {
    const v = Number(crowd.value), need = Math.ceil(v / 1000), load = v / (need * 1000);
    crowdOut.textContent = v.toLocaleString("en-IN");
    rackOut.textContent = `${need} of 10 servers running, ${10 - need} switched off to save money.`;
    boxes.forEach((b, i) => { b.classList.toggle("up", i < need); b.style.setProperty("--load", i < need ? load : 0); });
  };
  crowd.addEventListener("input", scale); scale();
  demos[4] = () => autoSlide(crowd, [9600, 3200], 1500);

  // 6. Data: the same records, arranged by what you ask.
  const field = $("[data-field]"), says = $("[data-field-note]"), asks = $$("[data-query]");
  const items = Array.from({ length: 36 }, (_, i) => { const n = make("i", "rec w" + ((i * 7) % 3) + ((i * 5) % 6 === 0 ? " low" : "")); n.dataset.w = (i * 7) % 3; field.append(n); return n; });
  const NOTES = { all: "36 sample records.", low: "6 records need a refill.", where: "Grouped into 3 warehouses." };
  const query = (q) => {
    asks.forEach((b) => b.setAttribute("aria-pressed", b.dataset.query === q));
    says.textContent = NOTES[q];
    const seen = [0, 0, 0]; let low = 0;
    items.forEach((n, i) => {
      let x, y, o = 1, s = 1;
      if (q === "where") { const w = Number(n.dataset.w), k = seen[w]++; x = 12 + w * 33 + (k % 4) * 5.6; y = 26 + Math.floor(k / 4) * 20; }
      else if (q === "low" && n.classList.contains("low")) { x = 15 + low++ * 14; y = 50; s = 1.9; }
      else { x = 7.5 + (i % 12) * 7.7; y = 26 + Math.floor(i / 12) * 24; if (q === "low") { o = 0.16; s = 0.6; } }
      n.style.left = x + "%"; n.style.top = y + "%"; n.style.opacity = o; n.style.scale = s; n.style.transitionDelay = i * 9 + "ms";
    });
  };
  asks.forEach((b) => b.addEventListener("click", () => query(b.dataset.query)));
  query("all");
  demos[5] = () => { query("where"); };
}

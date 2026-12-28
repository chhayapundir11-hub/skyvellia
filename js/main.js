import { CONTACT } from "./config.js";
import { PATTERNS, CUSTOM, EXTRAS, EXAMPLES, PASSAGES } from "./data.js";
import { load, matchIdea, searchPassages } from "./ai.js";
import { drawMock } from "./mock.js";
import { calm, motionSwitch, whenSeen, takeOff, hop } from "./motion.js?v=3";
import { Flock, outline, wordPoints } from "./flock.js?v=3";
import { wind, route, fly, stepsRoute, perch, pass, faqBird, wings } from "./play.js?v=3";

const $ = (s, r = document) => r.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const scrollTo = (n) => n.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "start" });

/* ---------- Sky and sketch stage ---------- */
const hero = $("[data-hero]"), mock = $("[data-mock]"), reveal = $("[data-reveal]"), caption = $("[data-caption]");
const small = matchMedia("(max-width: 60rem)");
let shown = "", raf = 0;

// On narrow screens the flock starts beside the headline and flies down to the sun with the visitor.
const stage = $("[data-stage]"), title = $("[data-hero] h1");
const sunUp = () => stage.getBoundingClientRect().top < innerHeight * 0.92;
// On wide screens it circles the gap between the headline and the sketch, and the sky above the sketch.
const flockCanvas = $("[data-flock]");
const flock = new Flock(flockCanvas, {
  count: small.matches ? 34 : 76,
  colors: ["#fff", "oklch(0.87 0.085 8)", "oklch(0.87 0.15 85)", "#fff"],
  listen: hero, spread: small.matches ? [0.75, 0.3] : [1.5, 0.7],
  home: (t, w, h) => small.matches
    ? sunUp() ? [w * (0.5 + 0.22 * Math.sin(t * 0.4)), stage.offsetTop - 62 + 10 * Math.sin(t * 0.7)]
      : [w * (0.8 + 0.05 * Math.sin(t * 0.5)), title.offsetTop + title.offsetHeight * 0.82 + 8 * Math.sin(t * 0.9)]
    : [w * (0.6 + 0.2 * Math.sin(t * 0.33)), h * (0.17 + 0.05 * Math.sin(t * 0.8))],
});

function setReveal(v) { hero.style.setProperty("--reveal", v / 100); reveal.value = v; }

/** The flock lands on the lines of the wireframe, then the sun comes up and the screen is finished. */
function playReveal() {
  cancelAnimationFrame(raf);
  if (calm.matches) return setReveal(100);
  setReveal(0);
  // Wait in the night until the sketch can be seen, so nobody misses the sunrise.
  const mine = ++showing;
  whenSeen(mock, () => mine === showing && sunrise(), small.matches ? 0.35 : 0.25);
}
let showing = 0;

function sunrise() {
  const boxes = [mock, ...mock.querySelectorAll(".wire :is(.cta, .chip, .slot, .art, .msg, .go, .side, .m-map, .bar i)")].map((n) => n.getBoundingClientRect()).filter((r) => r.width > 24);
  flockCanvas.classList.add("front");
  flock.gather(outline(boxes, flockCanvas.getBoundingClientRect(), small.matches ? 26 : 34));
  const start = performance.now(), hold = 1250, run = 1500;
  let away = false;
  const tick = (now) => {
    const p = Math.min(Math.max((now - start - hold) / run, 0), 1);
    if (p > 0 && !away) { away = true; flock.release(420); setTimeout(() => flockCanvas.classList.remove("front"), 900); }
    setReveal(100 * (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2));
    if (p < 1) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}
const stopReveal = () => { showing++; cancelAnimationFrame(raf); if (flock.gathered) flock.release(300); flockCanvas.classList.remove("front"); };

function sketch(pattern, brand, isExample) {
  const key = pattern.id + brand;
  if (key !== shown) { shown = key; drawMock(mock, pattern, brand); playReveal(); }
  const title = /^AI /.test(pattern.title) ? pattern.title : pattern.title[0].toLowerCase() + pattern.title.slice(1);
  caption.textContent = (isExample ? "Example sketch: " : "First sketch: ") + title.replace(/^hR/, "HR").replace(/^saaS/i, "SaaS") + ". Names and numbers are sample content.";
}

reveal.addEventListener("input", () => { stopReveal(); setReveal(Number(reveal.value)); });
$("[data-sun]").addEventListener("click", playReveal);

// Drag across the sketch to compare. A tap without dragging uses the sketched screen itself.
let grab = null;
mock.addEventListener("pointerdown", (e) => { grab = { x: e.clientX, node: e.target }; mock.setPointerCapture(e.pointerId); });
mock.addEventListener("pointermove", (e) => {
  if (!grab || (!grab.moved && Math.abs(e.clientX - grab.x) < 6)) return;
  if (!grab.moved) { grab.moved = true; stopReveal(); }
  const r = mock.getBoundingClientRect();
  setReveal(Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1) * 100);
});
mock.addEventListener("pointerup", () => { if (grab && !grab.moved) tap(grab.node); grab = null; });
mock.addEventListener("pointercancel", () => (grab = null));

function tap(node) {
  const hit = node.closest(".done :is(.slot, .chip, .tile, .go, .cta, .msg, .tr, .pin)");
  if (!hit || hit.classList.contains("off")) return;
  hit.classList.remove("tap"); void hit.offsetWidth; hit.classList.add("tap");
  if (hit.matches(".slot, .chip")) {
    hit.parentElement.querySelector(".on")?.classList.remove("on"); hit.classList.add("on");
    const when = [...mock.querySelectorAll(".done .m-fields .row")].find((r) => r.firstChild.textContent === "When");
    const day = mock.querySelector(".done .chip.on"), time = mock.querySelector(".done .slot.on");
    if (when && day && time) when.querySelector(":scope > :last-child .t").textContent = day.textContent + ", " + time.textContent;
  }
  if (hit.matches(".go")) hit.querySelector(".t").textContent = "Done, it works";
}

hero.addEventListener("pointermove", (e) => {
  if (calm.matches) return;
  mock.style.setProperty("--ry", (e.clientX / innerWidth - 0.5) * 7 + "deg");
  mock.style.setProperty("--rx", (0.5 - e.clientY / innerHeight) * 5 + "deg");
});
hero.addEventListener("pointerleave", () => { mock.style.setProperty("--ry", "0deg"); mock.style.setProperty("--rx", "0deg"); });

const top = $("[data-top]");
const onScroll = () => top.classList.toggle("stuck", scrollY > 24);
const guide = $("[data-guide]");
let guideStill;
const follow = () => {
  const p = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
  guide.style.transform = `translateX(${p * (innerWidth - 40)}px)`;
  guide.classList.add("flap"); clearTimeout(guideStill); guideStill = setTimeout(() => guide.classList.remove("flap"), 160);
};
if (!calm.matches) addEventListener("scroll", follow, { passive: true });
for (const ev of ["scroll", "load", "pageshow"]) addEventListener(ev, onScroll, { passive: true });
onScroll();

/* ---------- Planner ---------- */
const idea = $("#idea"), status = $("[data-planner-status]"), planBox = $("#plan"), closest = $("[data-closest]");
let plan = null;

const PLACES = "clinic|shop|store|bakery|salon|gym|school|restaurant|cafe|hotel|factory|firm|agency|academy|hospital|studio|pharmacy|institute|kitchen|boutique|warehouse|club|company|business|brand";
function brandFrom(text, pattern) {
  const called = text.match(/\b(?:called|named)\s+["']?([\p{L}\d][\p{L}\d&' -]{1,20})/iu);
  if (called) return called[1].split(/\s+(?:to|that|with|where|for|and|which|so|in)\s/i)[0].trim();
  const mine = text.match(new RegExp(`\\b(?:my|our)\\s+((?:[a-z]+\\s+)?(?:${PLACES}))\\b`, "i"));
  if (mine) return ("Your " + mine[1].toLowerCase()).slice(0, 22);
  return pattern.name;
}

function makePlan(text, match) {
  const p = match.pattern;
  const extras = EXTRAS.filter(([re]) => re.test(text)).map(([, label]) => label);
  return { ...match, text, brand: brandFrom(text, p), title: p.title, first: [...p.first, ...extras.slice(0, 3)], later: p.later, build: p.build, ask: p.ask };
}

const fill = (sel, items) => $(sel).replaceChildren(...items.map((t) => Object.assign(document.createElement("li"), { textContent: t })));

function showPlan(next) {
  plan = next;
  const how = { model: "Matched by a small AI model running in your browser.", keywords: "Matched by keywords, because the AI model could not load here.", you: "You picked this one." }[plan.by];
  $("[data-plan-title]").textContent = plan.title + ", first plan";
  $("[data-plan-idea]").textContent = "“" + plan.text + "”";
  $("[data-plan-by]").textContent = plan.sure ? how + " Your words have not been sent to us." : "We could not match this closely, so here is how we start any new product. Tell us more on the call.";
  fill("[data-plan-first]", plan.first); fill("[data-plan-later]", plan.later);
  fill("[data-plan-build]", plan.build); fill("[data-plan-ask]", plan.ask);
  closest.value = plan.pattern.id;
  sketch(plan.pattern, plan.brand, false);
  planBox.hidden = false;
  $('[data-form-slot="plan"]').append(lead);
  $("[data-form-moved]").hidden = false;
  $("[data-lead-title]").textContent = "Send us this plan";
  const tag = $("[data-lead-attached]");
  tag.hidden = false; tag.textContent = "Attached: " + plan.title + ", first plan";
}

closest.append(...[...PATTERNS, CUSTOM].map((p) => new Option(p.title, p.id)));
closest.addEventListener("change", () => {
  const pattern = [...PATTERNS, CUSTOM].find((p) => p.id === closest.value);
  showPlan(makePlan(plan.text, { pattern, sure: true, by: "you" }));
});

async function runPlanner(text) {
  text = text.trim();
  if (text.length < 4) { status.textContent = "Add a few more words so we have something to work with."; idea.focus(); return; }
  const btn = $("[data-planner] button");
  btn.disabled = true;
  status.textContent = "Reading your idea…";
  // The model is about 8 MB. On a slow connection we stop waiting and use keywords.
  await Promise.race([load().catch(() => {}), wait(6000)]);
  showPlan(makePlan(text, matchIdea(text)));
  btn.disabled = false;
  status.textContent = "Your plan is ready below.";
  // On phones the sketch sits below the form: show it, with the plan right under it.
  if (matchMedia("(max-width: 60rem)").matches) { scrollTo($("[data-stage]")); return; }
  // On wide screens the sketch is already in view. Let it finish, then move to the plan.
  await wait(calm.matches ? 0 : 3100);
  if (scrollY < innerHeight * 0.9) { scrollTo(planBox); planBox.focus({ preventScroll: true }); }
}

$("[data-planner]").addEventListener("submit", (e) => { e.preventDefault(); runPlanner(idea.value); });
idea.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); } });
idea.addEventListener("focus", () => { if (!navigator.connection?.saveData) load().catch(() => {}); }, { once: true });
let typing;
idea.addEventListener("input", () => {
  status.textContent = "";
  clearTimeout(typing);
  typing = setTimeout(() => {
    if (idea.value.trim().length < 10) return;
    const m = matchIdea(idea.value);
    if (m.sure) sketch(m.pattern, brandFrom(idea.value, m.pattern), false);
  }, 500);
});

function chips(root, items, onPick) {
  root.append(...items.map((t) => {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: t });
    b.addEventListener("click", () => onPick(t));
    return b;
  }));
}
const useIdea = (t) => { idea.value = t; scrollTo($("#top")); runPlanner(t); };
chips($("[data-chips]"), EXAMPLES, useIdea);
document.querySelectorAll("[data-plan-this]").forEach((b) => b.addEventListener("click", () => {
  idea.value = b.dataset.planThis;
  // Coming from further down the page: go to the sketch first, then the plan follows.
  scrollTo($("#top"));
  runPlanner(idea.value);
}));
$("[data-to-planner]").addEventListener("click", (e) => { e.preventDefault(); scrollTo($("#top")); idea.focus({ preventScroll: true }); });

/* ---------- Enquiry form ---------- */
const lead = $("[data-lead]"), send = $("[data-lead-send]"), leadStatus = $("[data-lead-status]");
const phone = CONTACT.whatsapp.replace(/\D/g, "");
const open = Boolean(phone || CONTACT.email);

if (!open) {
  send.disabled = true;
  send.textContent = "Enquiries open soon";
  leadStatus.textContent = "We are not taking enquiries yet. Your plan can be copied and kept.";
} else {
  send.textContent = phone ? "Send on WhatsApp" : "Send by email";
}

const planText = () => plan && [
  plan.title + ", first plan", "Idea: " + plan.text, "",
  "First release:", ...plan.first.map((x) => "- " + x), "",
  "Later:", ...plan.later.map((x) => "- " + x), "",
  "Skills: " + plan.build.join(", "),
].join("\n");

function check(input, bad, message) {
  const err = $("#" + input.getAttribute("aria-describedby"));
  err.textContent = bad ? message : "";
  input.setAttribute("aria-invalid", bad);
  return !bad;
}
const goodReach = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || (/^[+\d\s()-]+$/.test(v) && v.replace(/\D/g, "").length >= 10);

lead.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!open) return;
  const { name, reach, note } = lead.elements;
  const okName = check(name, !name.value.trim(), "Please add your name.");
  const okReach = check(reach, !goodReach(reach.value.trim()), "Enter a full phone number or an email address, so we can reply.");
  if (!okName || !okReach) { (okName ? reach : name).focus(); return; }
  const body = [`Hello Skyvellia, I am ${name.value.trim()}. I would like the free 30-minute call.`, "Reach me at: " + reach.value.trim(), note.value.trim() && "Note: " + note.value.trim(), "", planText()].filter((x) => x || x === "").join("\n").trim();
  const url = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(body)}`
    : `mailto:${CONTACT.email}?subject=${encodeURIComponent("New enquiry: " + (plan?.title ?? "free call"))}&body=${encodeURIComponent(body)}`;
  if (phone) window.open(url, "_blank", "noopener"); else location.href = url;
  leadStatus.textContent = phone ? "WhatsApp is opening with your message filled in. Press send there and it reaches us." : "Your email app is opening with the message filled in. Press send there and it reaches us.";
});

$("[data-copy]").addEventListener("click", async (e) => {
  try { await navigator.clipboard.writeText(planText()); e.target.textContent = "Plan copied"; }
  catch { e.target.textContent = "Copy failed. Select the text instead."; }
  setTimeout(() => (e.target.textContent = "Copy this plan"), 2500);
});
document.querySelectorAll("[data-to-form]").forEach((a) => a.addEventListener("click", (e) => {
  e.preventDefault();
  scrollTo(plan ? lead : $("#contact"));
  lead.elements.name.focus({ preventScroll: true });
}));

/* ---------- Demo 1: the invoice that flies ---------- */
const amount = $("#amount"), stepsBox = $("[data-flow-steps]"), result = $("[data-flow-result]"), flowForm = $("[data-flow-form]");
const plane = $("[data-plane]"), routeBox = $("[data-route]");
const rupees = (n) => "₹" + Number(n).toLocaleString("en-IN");
const FLOW = ["Email arrives with a PDF bill", "Bill is read: supplier, amount, tax", "Matched to purchase order", "Rule checks the amount", "Entered in accounts", "Supplier is told the payment date"];
stepsBox.append(...FLOW.map((t) => {
  const li = document.createElement("li");
  li.append(Object.assign(document.createElement("i"), { className: "stop-dot", ariaHidden: "true" }), Object.assign(document.createElement("div"), { textContent: t }));
  return li;
}));
amount.addEventListener("input", () => ($("[data-amount]").textContent = rupees(amount.value)));
const line = route(routeBox, () => [...stepsBox.querySelectorAll(".stop-dot")]);
const SHEET = "polygon(0 0, 50% 0, 100% 0, 100% 100%, 0 100%, 0 50%)", DART = "polygon(0 5%, 50% 27%, 100% 50%, 100% 50%, 0 95%, 22% 50%)";

/** The paper lifts off the form, folds into a plane and lands on the first stop. */
async function fold() {
  const [x, y] = line.pts[0], o = routeBox.getBoundingClientRect(), f = flowForm.getBoundingClientRect();
  plane.className = "plane out";
  plane.style.transform = `translate(${x}px, ${y}px)`;
  if (calm.matches || document.hidden) return;
  const from = `translate(${f.left + f.width / 2 - o.left}px, ${f.top + f.height / 2 - o.top}px)`;
  await plane.animate([
    { transform: from + ` rotate(2deg) scale(${f.width / 51}, ${f.height / 42})`, clipPath: SHEET },
    { transform: from + " rotate(-14deg) scale(2.6)", clipPath: DART, offset: 0.4 },
    { transform: `translate(${x}px, ${y}px) rotate(0deg) scale(1)`, clipPath: DART },
  ], { duration: 1150, easing: "cubic-bezier(0.45, 0, 0.2, 1)" }).finished.catch(() => {});
}

let flowRun = 0;
// The first invoice sends itself, so visitors see what the button does.
if (!calm.matches) whenSeen(routeBox, () => { if (!flowRun) { auto = true; flowForm.requestSubmit(); } }, 0.5);
let auto = false;
flowForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const run = ++flowRun, value = Number(amount.value), items = [...stepsBox.children], say = (i, t) => (items[i].lastChild.textContent = t);
  items.forEach((li, i) => { li.className = ""; say(i, FLOW[i]); });
  line.segs.forEach((s) => s.setAttribute("class", ""));
  result.textContent = "In the air…";
  // On phones the route is below the form, so follow the plane.
  if (small.matches && !auto) scrollTo(routeBox);
  auto = false;
  await fold();
  for (let i = 0; i < items.length; i++) {
    if (run !== flowRun) return;
    if (i) { await fly(plane, line.segs[i - 1], 620); if (run !== flowRun) return; line.segs[i - 1].setAttribute("class", "ok"); }
    items[i].className = "now";
    await wait(calm.matches ? 0 : 260);
    if (run !== flowRun) return;
    if (i === 3) {
      if (value <= 50000) say(i, `${rupees(value)} is within the limit, approved by rule`);
      else {
        say(i, `${rupees(value)} is above ₹50,000, a manager must decide`);
        result.textContent = "Waiting for you. You are the manager now.";
        const yes = await decision(items[i].lastChild);
        if (run !== flowRun) return;
        if (!yes) {
          items[i].className = "stop"; plane.classList.add("down");
          say(i, `${rupees(value)} rejected by manager`);
          result.textContent = "Stopped. The supplier gets a polite note and the reason is saved.";
          return;
        }
        say(i, `${rupees(value)} approved by manager`);
        result.textContent = "In the air…";
      }
    }
    items[i].className = "ok";
  }
  result.textContent = value <= 50000 ? "Landed. Nobody had to touch it." : "Landed. One tap from a manager, the rest was automatic.";
});
function decision(node) {
  return new Promise((done) => {
    const row = document.createElement("div");
    row.className = "decide";
    for (const [label, val] of [["Approve", true], ["Reject", false]]) {
      const b = Object.assign(document.createElement("button"), { type: "button", textContent: label });
      b.addEventListener("click", () => done(val));
      row.append(b);
    }
    node.append(row);
  });
}

/* ---------- Demo 2: ask the stars ---------- */
const answer = $("[data-answer]"), question = $("#question"), heaven = $("[data-heaven]");
const SPOTS = [[13, 13], [38, 9], [64, 12], [88, 17], [16, 40], [84, 45], [12, 68], [33, 87], [58, 89], [85, 74], [35, 29]];
const lines = document.createElementNS("http://www.w3.org/2000/svg", "svg");
lines.setAttribute("aria-hidden", "true");
const you = Object.assign(document.createElement("span"), { className: "you", textContent: "You" });
const stars = new Map(PASSAGES.map(([title, text], i) => {
  const b = Object.assign(document.createElement("button"), { type: "button", className: "star" });
  b.append(Object.assign(document.createElement("span"), { textContent: title }));
  b.style.left = SPOTS[i][0] + "%"; b.style.top = SPOTS[i][1] + "%";
  b.addEventListener("click", () => {
    join([{ title, s: 0.7 }]);
    answer.replaceChildren(para("ans-text", text), para("ans-src", "Star: " + title));
  });
  return [title, { b, at: SPOTS[i] }];
}));
heaven.append(lines, ...[...stars.values()].map((x) => x.b), you);

/** Light the closest stars and draw a line to each. Thicker line, closer match. */
function join(top) {
  heaven.classList.add("asked");
  stars.forEach(({ b }, title) => { b.classList.remove("hot"); b.style.setProperty("--s", 0.25); b.firstChild.textContent = title; });
  lines.replaceChildren(...top.map(({ title, s, pct }, i) => {
    const { b, at } = stars.get(title), l = document.createElementNS("http://www.w3.org/2000/svg", "line");
    b.classList.add("hot"); b.style.setProperty("--s", Math.max(0.3, Math.min(s, 1)));
    if (pct) b.firstChild.textContent = `${title} ${pct}`;
    for (const [k, v] of [["x1", "50%"], ["y1", "50%"], ["x2", at[0] + "%"], ["y2", at[1] + "%"], ["pathLength", "1"]]) l.setAttribute(k, v);
    l.style.setProperty("--s", s); l.style.setProperty("--d", i * 0.14 + "s");
    return l;
  }));
}

async function ask(q) {
  q = q.trim();
  if (!q) return;
  question.value = q;
  answer.replaceChildren(para("ans-wait", "Searching the sky…"));
  await Promise.race([load().catch(() => {}), wait(6000)]);
  const { ranked, found, by } = searchPassages(q);
  join(ranked.slice(0, 3).map((r) => ({ ...r, s: Math.max(0.05, r.s) * (found ? 1 : 0.4), pct: Math.round(Math.max(0, r.s) * 100) + "%" })));
  answer.replaceChildren(
    para("ans-text", found ? ranked[0].text : "Nothing here answers that, so I will not guess."),
    para("ans-src", (found ? "Source: " : "Closest star: ") + ranked[0].title + ", " + Math.round(Math.max(0, ranked[0].s) * 100) + "% match"),
    para("ans-by", by === "model" ? "Searched by the AI model in your browser." : "The AI model could not load here, so this was a keyword search."));
}
const para = (cls, text) => Object.assign(document.createElement("p"), { className: cls, textContent: text });
$("[data-ask-form]").addEventListener("submit", (e) => { e.preventDefault(); ask(question.value); });
question.addEventListener("focus", () => { if (!navigator.connection?.saveData) load().catch(() => {}); }, { once: true });
chips($("[data-ask-chips]"), ["Are you AWS certified?", "How much does an app cost?", "Can you automate our Excel work?", "What is the best biryani recipe?"], ask);

/* ---------- First view ---------- */
sketch(PATTERNS[0], "Your clinic", true);
// Each piece starts on its own, so a problem in one can never switch off the others.
const start = (f) => { try { f(); } catch (e) { console.error(e); } };
document.querySelectorAll("[data-wind]").forEach((n) => start(() => wind(n, n.closest("footer") ? { reach: innerWidth * 0.15 } : { reach: Math.min(170, innerWidth * 0.2) })));
[perch, faqBird, wings, stepsRoute, takeOff].forEach(start);
document.querySelectorAll("main h2:not([data-plan-title])").forEach((n) => start(() => hop(n)));
start(() => motionSwitch($("[data-motion]")));
start(() => pass((name) => {
  lead.elements.name.value = name;
  scrollTo(plan ? lead : $("#contact"));
  lead.elements.reach.focus({ preventScroll: true });
}));

/* ---------- The flock says hello ---------- */
const helloCanvas = $("[data-hello]");
const hello = new Flock(helloCanvas, {
  count: small.matches ? 190 : 300, size: small.matches ? [3.6, 4.4] : [5.6, 6.8],
  colors: ["#fff", "oklch(0.87 0.085 8)", "#fff", "oklch(0.87 0.15 85)"],
  follow: false, home: (t, w, h) => [w * 0.5, h * 0.5],
});
hello.push = true;
const spell = () => hello.gather(wordPoints("hello", hello.w, hello.h, hello.birds.length));
hello.onresize = () => hello.gathered && spell();
document.fonts.load('800 80px "Anek Latin"').catch(() => {}).then(() => {
  new IntersectionObserver(([e]) => { if (e.isIntersecting) spell(); }, { threshold: 0.35 }).observe(helloCanvas);
});

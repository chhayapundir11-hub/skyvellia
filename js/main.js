import { CONTACT } from "./config.js";
import { PATTERNS, CUSTOM, EXTRAS, EXAMPLES } from "./data.js";
import { load, matchIdea, searchPassages } from "./ai.js";
import { drawMock } from "./mock.js";

const $ = (s, r = document) => r.querySelector(s);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const scrollTo = (n) => n.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "start" });

/* ---------- Sketch stage ---------- */
const mock = $("[data-mock]"), reveal = $("[data-reveal]"), caption = $("[data-caption]");
let shown = "", raf = 0;

function setReveal(v) { mock.style.setProperty("--reveal", v / 100); reveal.value = v; }

function playReveal() {
  cancelAnimationFrame(raf);
  if (calm.matches || document.hidden) return setReveal(100);
  const start = performance.now(), hold = 450, run = 1300;
  setReveal(0);
  const tick = (now) => {
    const p = Math.min(Math.max((now - start - hold) / run, 0), 1);
    setReveal(100 * (1 - Math.pow(1 - p, 4)));
    if (p < 1) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

function sketch(pattern, brand, isExample) {
  const key = pattern.id + brand;
  if (key !== shown) { shown = key; drawMock(mock, pattern, brand); playReveal(); }
  const title = /^AI /.test(pattern.title) ? pattern.title : pattern.title[0].toLowerCase() + pattern.title.slice(1);
  caption.textContent = (isExample ? "Example sketch: " : "First sketch: ") + title.replace(/^hR/, "HR").replace(/^saaS/i, "SaaS") + ". Names and numbers are sample content.";
}

reveal.addEventListener("input", () => { cancelAnimationFrame(raf); setReveal(Number(reveal.value)); });
mock.addEventListener("pointerdown", (e) => { cancelAnimationFrame(raf); mock.setPointerCapture(e.pointerId); drag(e); });
mock.addEventListener("pointermove", (e) => { if (mock.hasPointerCapture(e.pointerId)) drag(e); });
function drag(e) {
  const r = mock.getBoundingClientRect();
  setReveal(Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1) * 100);
}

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
  await wait(calm.matches ? 0 : 1700);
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

/* ---------- Demo 1: approval flow ---------- */
const amount = $("#amount"), stepsBox = $("[data-flow-steps]"), result = $("[data-flow-result]"), flowForm = $("[data-flow-form]");
const rupees = (n) => "₹" + Number(n).toLocaleString("en-IN");
const FLOW = ["Email arrives with a PDF bill", "Bill is read: supplier, amount, tax", "Matched to purchase order", "Rule checks the amount", "Entered in accounts", "Supplier is told the payment date"];
stepsBox.append(...FLOW.map((t) => Object.assign(document.createElement("li"), { textContent: t })));
amount.addEventListener("input", () => ($("[data-amount]").textContent = rupees(amount.value)));

let flowRun = 0;
flowForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const run = ++flowRun, value = Number(amount.value), items = [...stepsBox.children];
  items.forEach((li, i) => { li.className = ""; li.textContent = FLOW[i]; });
  result.textContent = "Running…";
  const pace = calm.matches ? 0 : 520;
  for (let i = 0; i < items.length; i++) {
    items[i].className = "now";
    await wait(pace);
    if (run !== flowRun) return;
    if (i === 3) {
      if (value <= 50000) items[i].textContent = `${rupees(value)} is within the limit, approved by rule`;
      else {
        items[i].textContent = `${rupees(value)} is above ₹50,000, a manager must decide`;
        result.textContent = "Waiting for you. You are the manager now.";
        const yes = await decision(items[i]);
        if (run !== flowRun) return;
        if (!yes) {
          items[i].className = "stop";
          items[i].textContent = `${rupees(value)} rejected by manager`;
          result.textContent = "Stopped. The supplier gets a polite note and the reason is saved.";
          return;
        }
        items[i].textContent = `${rupees(value)} approved by manager`;
        result.textContent = "Running…";
      }
    }
    items[i].className = "ok";
  }
  result.textContent = value <= 50000 ? "Done. Nobody had to touch it." : "Done. One tap from a manager, the rest was automatic.";
});
function decision(li) {
  return new Promise((done) => {
    const row = document.createElement("div");
    row.className = "decide";
    for (const [label, val] of [["Approve", true], ["Reject", false]]) {
      const b = Object.assign(document.createElement("button"), { type: "button", textContent: label });
      b.addEventListener("click", () => done(val));
      row.append(b);
    }
    li.append(row);
  });
}

/* ---------- Demo 2: ask this page ---------- */
const answer = $("[data-answer]"), question = $("#question");
async function ask(q) {
  q = q.trim();
  if (!q) return;
  question.value = q;
  answer.replaceChildren(para("ans-wait", "Searching…"));
  await Promise.race([load().catch(() => {}), wait(6000)]);
  const { ranked, found, by } = searchPassages(q);
  const kids = found
    ? [para("ans-text", ranked[0].text), para("ans-src", "Source: " + ranked[0].title)]
    : [para("ans-text", "Nothing on this page answers that, so I will not guess."), para("ans-src", "Closest passage: " + ranked[0].title)];
  const list = document.createElement("ul");
  list.className = "ans-scores";
  list.setAttribute("aria-label", "Closest passages");
  for (const r of ranked.slice(0, 3)) {
    const li = document.createElement("li");
    li.style.setProperty("--s", Math.max(0, Math.min(r.s, 1)));
    li.append(Object.assign(document.createElement("span"), { textContent: r.title }), Object.assign(document.createElement("span"), { textContent: Math.round(Math.max(0, r.s) * 100) + "% match" }));
    list.append(li);
  }
  kids.push(list, para("ans-by", by === "model" ? "Searched by the AI model in your browser." : "The AI model could not load here, so this was a keyword search."));
  answer.replaceChildren(...kids);
}
const para = (cls, text) => Object.assign(document.createElement("p"), { className: cls, textContent: text });
$("[data-ask-form]").addEventListener("submit", (e) => { e.preventDefault(); ask(question.value); });
question.addEventListener("focus", () => { if (!navigator.connection?.saveData) load().catch(() => {}); }, { once: true });
chips($("[data-ask-chips]"), ["Are you AWS certified?", "How much does an app cost?", "Can you automate our Excel work?", "What is the best biryani recipe?"], ask);

/* ---------- First view ---------- */
sketch(PATTERNS[0], "Your clinic", true);

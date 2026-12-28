// Skyvellia page behaviour. Plain scripts, so the page also works when opened straight from a folder.
(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)"), narrow = matchMedia("(max-width: 60rem)");
const wait = (ms) => new Promise((r) => setTimeout(r, calm.matches ? 0 : ms));
const goTo = (n) => n.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "start" });
const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const icon = (id) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), u = document.createElementNS("http://www.w3.org/2000/svg", "use"); s.setAttribute("class", "i"); s.setAttribute("aria-hidden", "true"); u.setAttribute("href", "#i-" + id); s.append(u); return s; };
/** Run once, the first time enough of a node is on screen. */
const whenSeen = (node, run, threshold = 0.4) => { const io = new IntersectionObserver((es) => { if (es.at(-1).isIntersecting) { io.disconnect(); run(); } }, { threshold }); io.observe(node); };
/** One broken part must never switch off the others. */
const part = (f) => { try { f(); } catch (e) { console.error(e); } };

/* ---------- Header ---------- */
part(() => {
  const top = $("[data-top]"), menu = $("#menu"), on = () => top.classList.toggle("stuck", scrollY > 8);
  addEventListener("scroll", on, { passive: true }); on();
  menu.addEventListener("click", (e) => e.target.closest("a") && menu.hidePopover());
  // Dropdowns open on hover with a mouse, and on click or Enter for everyone else.
  const drops = $$("[data-drop]"), set = (d, yes) => { d.classList.toggle("open", yes); $("button", d).setAttribute("aria-expanded", yes); };
  drops.forEach((d) => {
    let away;
    d.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { clearTimeout(away); drops.forEach((x) => set(x, x === d)); } });
    d.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") away = setTimeout(() => set(d, false), 180); });
    $("button", d).addEventListener("click", (e) => { const yes = e.detail && matchMedia("(hover: hover)").matches ? true : !d.classList.contains("open"); drops.forEach((x) => set(x, x === d && yes)); });
    d.addEventListener("click", (e) => e.target.closest("a") && set(d, false));
    d.addEventListener("focusout", (e) => { if (e.relatedTarget && !d.contains(e.relatedTarget)) set(d, false); });
    d.addEventListener("keydown", (e) => { if (e.key === "Escape") { set(d, false); $("button", d).focus(); } });
  });
  addEventListener("scroll", () => drops.forEach((d) => d.classList.contains("open") && !d.matches(":hover") && set(d, false)), { passive: true });
  document.addEventListener("pointerdown", (e) => drops.forEach((d) => d.contains(e.target) || set(d, false)));
});

/* ---------- Concept designs: hero switcher and full view ---------- */
const WORK = {
  hotel: { name: "Riverside Hotel", kind: "Hotel website", page: "img/hotel.jpg", phone: "img/hotel-phone.jpg", phones: ["img/hotel-phones.jpg"] },
  khuraak: { name: "Khuraak", kind: "Medicine app and website", page: "img/khuraak.jpg", phone: "img/app-today.jpg", phones: ["scan", "today", "remind", "refill", "family"].map((x) => `img/app-${x}.jpg`) },
  watch: { name: "Watch Store", kind: "Online shop", page: "img/watch.jpg", phone: "img/watch-phone.jpg", phones: ["img/watch-phones.jpg"] },
  bakery: { name: "Sweet Treat", kind: "Bakery website", page: "img/bakery.jpg", phone: "img/bakery-phone.jpg", phones: ["img/bakery-phones.jpg"] },
  food: { name: "Restaurantly", kind: "Food ordering website", page: "img/food.jpg", phone: "img/food-phone.jpg", phones: ["img/food-phones.jpg"] },
};

const viewer = $("[data-viewer]"), sheet = $("[data-viewer-sheet]");
let viewing;
function fillViewer(mode) {
  const w = WORK[viewing];
  $$("[data-mode]", viewer).forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === mode));
  sheet.className = "viewer-sheet " + mode + (w.phones.length > 1 ? " many" : "");
  sheet.replaceChildren(...(mode === "page" ? [w.page] : w.phones).map((src) => Object.assign(make("img"), { src, alt: `${w.name}, ${w.kind.toLowerCase()}, ${mode === "page" ? "full page" : "phone screens"}` })));
  sheet.scrollTop = 0;
}
function openWork(id) {
  viewing = id;
  $("[data-viewer-name]").textContent = WORK[id].name; $("[data-viewer-kind]").textContent = WORK[id].kind + ", concept design";
  fillViewer("page"); viewer.showModal(); sheet.focus();
}
part(() => {
  $$("[data-open]").forEach((b) => b.addEventListener("click", () => openWork(b.dataset.open)));
  $$("[data-mode]", viewer).forEach((b) => b.addEventListener("click", () => fillViewer(b.dataset.mode)));
  $("[data-viewer-close]").addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", (e) => e.target === viewer && viewer.close());
  // The page inside a frame scrolls by itself while the pointer is on it. The time depends on its length.
  $$(".frame-view").forEach((v) => {
    const len = () => { const img = $("img", v); if (img?.naturalWidth) v.style.setProperty("--far", Math.min(0, v.clientHeight - v.clientWidth * img.naturalHeight / img.naturalWidth) + "px"); };
    v.closest("[data-hover]").addEventListener("pointerenter", len);
  });
});

/* ---------- Industries: one panel open at a time ---------- */
part(() => {
  const panels = $$(".ind"), open = (i) => panels.forEach((p, k) => { p.classList.toggle("on", k === i); $("h3 button", p).setAttribute("aria-expanded", k === i); });
  panels.forEach((p, i) => {
    $("h3 button", p).addEventListener("click", () => open(i));
    let timer;
    p.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && !narrow.matches) timer = setTimeout(() => open(i), 140); });
    p.addEventListener("pointerleave", () => clearTimeout(timer));
  });
  $$("[data-ind]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); open(Number(a.dataset.ind)); goTo($("#industries")); }));
});

/* ---------- Planner ---------- */
const mock = $("[data-mock]"), reveal = $("[data-reveal]"), stage = $("[data-stage]"), caption = $("[data-caption]");
let shown = "", raf = 0, turn = 0;
const setReveal = (v) => { stage.style.setProperty("--reveal", v / 100); reveal.value = v; stage.classList.toggle("whole", v >= 100); };
function playReveal() {
  cancelAnimationFrame(raf);
  if (calm.matches) return setReveal(100);
  setReveal(0);
  const mine = ++turn;
  whenSeen(mock, () => {
    if (mine !== turn) return;
    const t0 = performance.now();
    const tick = (now) => { const p = Math.min(Math.max((now - t0 - 700) / 1500, 0), 1); setReveal(100 * (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  });
}
const stopReveal = () => { turn++; cancelAnimationFrame(raf); };
function sketch(pattern, brand, isExample) {
  const key = pattern.id + brand;
  if (key !== shown) { shown = key; drawMock(mock, pattern, brand); playReveal(); }
  const title = /^AI /.test(pattern.title) ? pattern.title : pattern.title[0].toLowerCase() + pattern.title.slice(1);
  caption.textContent = (isExample ? "Example: " : "First sketch: ") + title.replace(/^hR/, "HR").replace(/^saaS/i, "SaaS") + ". Names and numbers are sample content.";
}
part(() => {
  reveal.addEventListener("input", () => { stopReveal(); setReveal(Number(reveal.value)); });
  let grab = null;
  mock.addEventListener("pointerdown", (e) => { grab = { x: e.clientX, node: e.target }; try { mock.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } });
  mock.addEventListener("pointermove", (e) => {
    if (!grab || (!grab.moved && Math.abs(e.clientX - grab.x) < 6)) return;
    if (!grab.moved) { grab.moved = true; stopReveal(); }
    const r = mock.getBoundingClientRect();
    setReveal(Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1) * 100);
  });
  mock.addEventListener("pointerup", () => { if (grab && !grab.moved) tap(grab.node); grab = null; });
  mock.addEventListener("pointercancel", () => (grab = null));
});
function tap(node) {
  const hit = node.closest(".done :is(.slot, .chip, .go)");
  if (!hit || hit.classList.contains("off")) return;
  if (hit.matches(".slot, .chip")) {
    hit.parentElement.querySelector(".on")?.classList.remove("on"); hit.classList.add("on");
    const when = $$(".done .m-fields .row", mock).find((r) => r.firstChild.textContent === "When");
    const day = $(".done .chip.on", mock), time = $(".done .slot.on", mock);
    if (when && day && time) $(":scope > :last-child .t", when).textContent = day.textContent + ", " + time.textContent;
  }
  if (hit.matches(".go")) $(".t", hit).textContent = "Done";
}

const idea = $("#idea"), status = $("[data-planner-status]"), planBox = $("#plan"), closest = $("[data-closest]");
const lead = $("[data-lead]"), send = $("[data-lead-send]"), leadStatus = $("[data-lead-status]");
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
const fill = (sel, items, id) => $(sel).replaceChildren(...items.map((t) => { const li = make("li"); if (id) li.append(icon(id)); li.append(make("span", "", t)); return li; }));

function showPlan(next) {
  plan = next;
  const how = { model: "Matched by a small AI model running in your browser.", keywords: "Matched by keywords, because the AI model could not load here.", you: "You picked this one." }[plan.by];
  $("[data-plan-title]").textContent = plan.title + ", first outline";
  $("[data-plan-idea]").textContent = "“" + plan.text + "”";
  $("[data-plan-by]").textContent = plan.sure ? how + " Your words have not been sent to us." : "We could not match this closely, so here is how we start any new product. Tell us more on the call.";
  fill("[data-plan-first]", plan.first, "check"); fill("[data-plan-later]", plan.later);
  fill("[data-plan-build]", plan.build); fill("[data-plan-ask]", plan.ask);
  closest.value = plan.pattern.id;
  sketch(plan.pattern, plan.brand, false);
  planBox.hidden = false;
  $('[data-form-slot="plan"]').append(lead);
  $("[data-form-moved]").hidden = false;
  $("[data-lead-title]").textContent = "Send us this outline";
  const tag = $("[data-lead-attached]");
  tag.hidden = false; tag.textContent = "Attached: " + plan.title + ", first outline";
}
closest.append(...[...PATTERNS, CUSTOM].map((p) => new Option(p.title, p.id)));
closest.addEventListener("change", () => showPlan(makePlan(plan.text, { pattern: [...PATTERNS, CUSTOM].find((p) => p.id === closest.value), sure: true, by: "you" })));

async function runPlanner(text) {
  text = text.trim();
  if (text.length < 4) { status.textContent = "Add a few more words so we have something to work with."; idea.focus(); return; }
  const btn = $("[data-planner] .btn");
  btn.disabled = true; status.textContent = "Reading your idea…";
  // The model is about 8 MB. On a slow connection we stop waiting and use keywords.
  await Promise.race([load().catch(() => {}), new Promise((r) => setTimeout(r, 6000))]);
  showPlan(makePlan(text, matchIdea(text)));
  btn.disabled = false; status.textContent = "Your outline is ready below.";
  // Show the sketch being finished first, then move on to the plan.
  if (narrow.matches) return goTo(stage);
  await wait(2600);
  const r = planBox.getBoundingClientRect();
  if (r.top > innerHeight * 0.4 && r.top < innerHeight * 2) { goTo(planBox); planBox.focus({ preventScroll: true }); }
}
const useIdea = (t) => { idea.value = t; goTo($("#planner")); runPlanner(t); };
const warm = (n) => n.addEventListener("focus", () => { if (!navigator.connection?.saveData) load().catch(() => {}); }, { once: true });
const chips = (root, items, onPick) => root.append(...items.map((t) => { const b = Object.assign(make("button", "", t), { type: "button" }); b.addEventListener("click", () => onPick(t)); return b; }));
part(() => {
  $("[data-planner]").addEventListener("submit", (e) => { e.preventDefault(); runPlanner(idea.value); });
  idea.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); } });
  warm(idea);
  let typing;
  idea.addEventListener("input", () => {
    status.textContent = ""; clearTimeout(typing);
    typing = setTimeout(() => { if (idea.value.trim().length < 10) return; const m = matchIdea(idea.value); if (m.sure) sketch(m.pattern, brandFrom(idea.value, m.pattern), false); }, 500);
  });
  chips($("[data-chips]"), EXAMPLES, useIdea);
  $$("[data-plan-this]").forEach((b) => b.addEventListener("click", () => useIdea(b.dataset.planThis)));
  sketch(PATTERNS.find((p) => p.id === "dashboard"), "Your product", true);
});

/* ---------- Enquiry form ---------- */
const phoneNo = CONTACT.whatsapp.replace(/\D/g, ""), isOpen = Boolean(phoneNo || CONTACT.email);
if (!isOpen) { send.disabled = true; send.textContent = "Enquiries open soon"; leadStatus.textContent = "We are not taking enquiries yet. You can copy your outline and keep it."; }
else {
  send.textContent = phoneNo ? "Send on WhatsApp" : "Send by email";
  // Some computers have no email app set up, so the address is always shown too.
  if (CONTACT.email) { const p = make("p", "lead-direct", "Or write to us at "), a = make("a", "", CONTACT.email); a.href = "mailto:" + CONTACT.email; p.append(a); lead.append(p); }
}

const planText = () => plan && [plan.title + ", first outline", "Idea: " + plan.text, "", "First release:", ...plan.first.map((x) => "- " + x), "", "Later:", ...plan.later.map((x) => "- " + x), "", "Skills: " + plan.build.join(", ")].join("\n");
function check(input, bad, message) { $("#" + input.getAttribute("aria-describedby")).textContent = bad ? message : ""; input.setAttribute("aria-invalid", bad); return !bad; }
const goodReach = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || (/^[+\d\s()-]+$/.test(v) && v.replace(/\D/g, "").length >= 10);

lead.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!isOpen) return;
  const { name, reach, note } = lead.elements;
  const okName = check(name, !name.value.trim(), "Please add your name.");
  const okReach = check(reach, !goodReach(reach.value.trim()), "Enter a full phone number or an email address, so we can reply.");
  if (!okName || !okReach) { (okName ? reach : name).focus(); return; }
  const body = [`Hello Skyvellia, I am ${name.value.trim()}. I would like the free 30-minute consultation.`, "Reach me at: " + reach.value.trim(), note.value.trim() && "Note: " + note.value.trim(), "", planText()].filter((x) => x || x === "").join("\n").trim();
  if (phoneNo) window.open(`https://wa.me/${phoneNo}?text=${encodeURIComponent(body)}`, "_blank", "noopener");
  else location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent("New enquiry: " + (plan?.title ?? "free call"))}&body=${encodeURIComponent(body)}`;
  leadStatus.textContent = (phoneNo ? "WhatsApp" : "Your email app") + " is opening with your message filled in. Press send there and it reaches us.";
});
$("[data-copy]").addEventListener("click", async () => {
  const label = $("[data-copy] span");
  try { await navigator.clipboard.writeText(planText()); label.textContent = "Outline copied"; } catch { label.textContent = "Copy failed. Select the text instead."; }
  setTimeout(() => (label.textContent = "Copy this outline"), 2500);
});
$$("[data-to-form]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); goTo(plan ? lead : $("#contact")); lead.elements.name.focus({ preventScroll: true }); }));

/* ---------- Demo: question answering ---------- */
part(() => {
  const log = $("[data-log]"), sources = $("[data-sources]"), question = $("#question");
  let run = 0;
  const say = (cls, text) => { const m = make("p", "bubble " + cls, text); log.append(m); log.scrollTop = log.scrollHeight; return m; };
  async function ask(q) {
    q = q.trim(); if (!q) return;
    const mine = ++run; question.value = "";
    log.replaceChildren(); say("me", q);
    const reply = say("ai busy", "Searching…");
    await Promise.all([Promise.race([load().catch(() => {}), new Promise((r) => setTimeout(r, 6000))]), wait(500)]);
    if (mine !== run) return;
    const { ranked, found, by } = searchPassages(q);
    reply.className = "bubble ai";
    reply.textContent = found ? ranked[0].text : "I could not find that in our pages, so I will not guess.";
    sources.replaceChildren(...ranked.slice(0, 3).map(({ title, s }, i) => {
      const li = make("li", found && !i ? "best" : ""), pct = Math.round(Math.min(1, Math.max(0, s)) * 100), bar = make("i");
      bar.style.setProperty("--w", pct / 100); li.append(icon("file-text"), make("span", "", title), bar, make("b", "", pct + "%")); return li;
    }));
    $("[data-ask-by]").textContent = by === "model" ? "Searched by an AI model running in your browser." : "The AI model could not load here, so this was a keyword search.";
  }
  $("[data-ask-form]").addEventListener("submit", (e) => { e.preventDefault(); ask(question.value); });
  warm(question);
  chips($("[data-ask-chips]"), ["Are you AWS certified?", "How much does an app cost?", "Can you automate our Excel work?", "What is the best biryani recipe?"], ask);
});

/* ---------- Demo: invoice approval ---------- */
part(() => {
  const amount = $("#amount"), list = $("[data-flow-steps]"), result = $("[data-flow-result]"), form = $("[data-flow-form]");
  const rupees = (n) => "₹" + Number(n).toLocaleString("en-IN");
  const FLOW = [["mail", "Bill arrives by email"], ["scan-text", "Supplier, amount and tax are read"], ["list-checks", "Matched to the purchase order"], ["user-check", "Approval rule is checked"], ["book-check", "Entered in accounts"], ["send", "Supplier gets the payment date"]];
  list.append(...FLOW.map(([ic, t]) => { const li = make("li"), dot = make("i", "node"); dot.append(icon(ic)); li.append(dot, make("div", "", t)); return li; }));
  amount.addEventListener("input", () => ($("[data-amount]").textContent = rupees(amount.value)));
  let run = 0;
  whenSeen(list, () => { if (!run && !calm.matches) form.requestSubmit(); }, 0.6);
  const decide = (node) => new Promise((done) => {
    const row = make("div", "decide");
    for (const [label, val] of [["Approve", true], ["Reject", false]]) { const b = Object.assign(make("button", val ? "btn small" : "btn small line", label), { type: "button" }); b.addEventListener("click", () => done(val)); row.append(b); }
    node.append(row);
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const mine = ++run, value = Number(amount.value), items = [...list.children], say = (i, t) => (items[i].lastChild.textContent = t);
    items.forEach((li, i) => { li.className = ""; say(i, FLOW[i][1]); });
    result.textContent = "Running…";
    for (let i = 0; i < items.length; i++) {
      items[i].className = "now"; await wait(620);
      if (mine !== run) return;
      if (i === 3) {
        if (value <= 50000) say(i, `${rupees(value)} is within the limit, approved by rule`);
        else {
          say(i, `${rupees(value)} is above ₹50,000, a manager decides`); result.textContent = "Waiting for you. You are the manager here.";
          const yes = await decide(items[i].lastChild);
          if (mine !== run) return;
          say(i, `${rupees(value)} ${yes ? "approved" : "rejected"} by manager`);
          if (!yes) { items[i].className = "stop"; result.textContent = "Stopped. The supplier is told why and the reason is saved."; return; }
          result.textContent = "Running…";
        }
      }
      items[i].className = "ok";
    }
    result.textContent = value <= 50000 ? "Finished. Nobody had to touch it." : "Finished. One tap from a manager, the rest was automatic.";
  });
});
})();

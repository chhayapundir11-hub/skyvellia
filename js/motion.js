// One place that decides whether things move, plus helpers shared by the interactive pieces.
const mq = matchMedia("(prefers-reduced-motion: reduce)");
let choice = null;
try { choice = localStorage.getItem("motion"); } catch { /* storage blocked: follow the device */ }
/** True when the visitor's device asks for less motion, unless they turned it on for this site. */
export const calm = { get matches() { return choice ? choice === "off" : mq.matches; } };
document.documentElement.classList.toggle("moving", !calm.matches);
document.documentElement.classList.toggle("calm", calm.matches);

export function motionSwitch(button) {
  button.hidden = false;
  button.textContent = calm.matches ? "Animations are off. Turn them on" : "Turn animations off";
  button.addEventListener("click", () => { try { localStorage.setItem("motion", calm.matches ? "on" : "off"); } catch { return; } location.reload(); });
}

/** Run once, the first time enough of a node is on screen (and the tab is visible). */
export function whenSeen(node, run, threshold = 0.5) {
  const io = new IntersectionObserver((es) => {
    if (!es.at(-1).isIntersecting) return;
    io.disconnect();
    if (!document.hidden) return run();
    document.addEventListener("visibilitychange", run, { once: true });
  }, { threshold });
  io.observe(node);
}

/** Slide a range input by itself through some values. Stops the moment the visitor touches it. */
export async function autoSlide(input, stops, ms = 900) {
  if (calm.matches || input.dataset.used) return;
  for (const to of stops) {
    const from = Number(input.value), t0 = performance.now();
    await new Promise((done) => {
      const tick = (now) => {
        if (input.dataset.used) return done();
        const p = Math.min((now - t0) / ms, 1), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        input.value = from + (to - from) * e; input.dispatchEvent(new Event("input"));
        p < 1 ? requestAnimationFrame(tick) : done();
      };
      requestAnimationFrame(tick);
    });
  }
}

/** A few small birds take off from wherever a button was pressed. */
const COLORS = ["#ffb3c0", "#fcc84e", "#1746b8", "#ffffff"];
export function takeOff() {
  if (calm.matches) return;
  document.addEventListener("click", (e) => {
    const b = e.target.closest?.(".btn, .toy-btn, .chips button, .picks button, .hues button, .wing-tab, .star, summary");
    if (!b) return;
    const r = b.getBoundingClientRect(), x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
    for (let i = 0; i < 7; i++) {
      const n = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      n.setAttribute("viewBox", "-14 -14 28 28"); n.setAttribute("class", "spark flap"); n.setAttribute("aria-hidden", "true");
      n.innerHTML = '<path d="M-10-6C-4-9 0-3 0 3 0-3 4-9 10-6"/>';
      n.style.cssText = `left:${x}px;top:${y}px;stroke:${COLORS[i % 4]}`;
      document.body.append(n);
      const dx = (i - 3) * 26 + (Math.random() - 0.5) * 40, up = 110 + Math.random() * 90;
      n.animate([
        { transform: "translate(-50%, -50%) scale(0.4)", opacity: 1 },
        { transform: `translate(calc(-50% + ${dx * 0.6}px), calc(-50% - ${up * 0.55}px)) scale(1)`, opacity: 1, offset: 0.45 },
        { transform: `translate(calc(-50% + ${dx * 1.7}px), calc(-50% - ${up}px)) scale(0.8)`, opacity: 0 },
      ], { duration: 950 + i * 60, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" }).finished.finally(() => n.remove());
    }
  });
}

/** Heading letters hop in a wave when they come into view, and lift under a pointer or a finger. */
export function hop(node) {
  const letters = [];
  node.setAttribute("aria-label", node.textContent.replace(/\s+/g, " ").trim());
  for (const t of [...node.childNodes]) {
    if (t.nodeType !== 3) continue;
    const words = t.textContent.split(/(\s+)/).map((w) => {
      if (!w.trim()) return document.createTextNode(w ? " " : "");
      const s = document.createElement("span"); s.className = "hop"; s.ariaHidden = "true";
      for (const ch of w) { const l = document.createElement("span"); l.textContent = ch; s.append(l); letters.push(l); }
      return s;
    });
    t.replaceWith(...words);
  }
  if (calm.matches) return;
  const jump = (l, h, delay = 0) => { if (l.busy) return; l.busy = true; l.animate([{ transform: "none" }, { transform: `translateY(${-h}em) rotate(${(Math.random() - 0.5) * 14}deg)`, easing: "cubic-bezier(0.3, 0, 0.4, 1)" }, { transform: "none" }], { duration: 520, delay, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" }).finished.finally(() => (l.busy = false)); };
  const wave = () => letters.forEach((l, i) => jump(l, 0.26, i * 22));
  whenSeen(node, wave, 0.7);
  node.addEventListener("pointermove", (e) => { const l = document.elementFromPoint(e.clientX, e.clientY); if (letters.includes(l)) jump(l, 0.2); });
  node.addEventListener("click", wave);
}

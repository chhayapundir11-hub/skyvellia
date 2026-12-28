// A flock of small V-shaped birds on a canvas. They follow the pointer, scatter on a tap,
// and can gather on a list of points: the outline of a sketch, or a word.
import { calm } from "./motion.js?v=3";
const rand = (a, b) => a + Math.random() * (b - a);

export class Flock {
  /** home: function (time, width, height) returning the point the flock circles. */
  constructor(canvas, { count, size = [6, 11], colors, home, listen = canvas.parentElement, follow = true, spread = [1.5, 0.7] }) {
    Object.assign(this, { canvas, home, colors, follow, spread, pointer: null, gathered: false, on: false, last: 0 });
    this.ctx = canvas.getContext("2d");
    this.birds = Array.from({ length: count }, (_, i) => ({
      x: 0, y: 0, vx: 0, vy: 0, s: rand(...size), c: colors[i % colors.length],
      ph: rand(0, 6.3), sp: rand(0.85, 1.2), a: rand(0, 6.3), r: rand(20, 130), t: null,
    }));
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    this.birds.forEach((b) => { b.x = rand(0, this.w); b.y = rand(this.h * 0.55, this.h * 1.1); });
    new IntersectionObserver(([e]) => { this.on = e.isIntersecting; if (this.on) this.start(); }).observe(canvas);
    const at = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, at: performance.now() }; };
    // A finger leads the flock too. After it lifts, the birds stay with that spot for a moment.
    listen.addEventListener("pointermove", (e) => (this.pointer = at(e)));
    listen.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch") this.pointer = null; });
    // Scrolling makes wind: the flock is pushed the other way.
    let sy = scrollY;
    addEventListener("scroll", () => { const d = Math.max(-60, Math.min(60, scrollY - sy)); sy = scrollY; if (this.on && !this.gathered) this.birds.forEach((b) => (b.vy += d * rand(0.6, 2.2))); }, { passive: true });
    listen.addEventListener("pointerdown", (e) => { const p = at(e); this.pointer = p; this.scatter(p.x, p.y); });
  }
  resize() {
    const r = this.canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    if (!r.width || (this.w === r.width && this.h === r.height)) return;
    this.w = r.width; this.h = r.height;
    this.canvas.width = r.width * d; this.canvas.height = r.height * d;
    this.ctx.setTransform(d, 0, 0, d, 0, 0);
    this.onresize?.();
    if (calm.matches) this.still();
  }
  /** Reduced motion: one quiet frame instead of an animation. */
  still() {
    const c = this.home(0, this.w, this.h);
    this.birds.forEach((b) => { if (b.t) { b.x = b.t[0]; b.y = b.t[1]; } else { b.x = c[0] + Math.cos(b.a) * b.r * 1.6; b.y = c[1] + Math.sin(b.a) * b.r * 0.6; } b.ph = 0.9; });
    this.draw();
  }
  gather(points) {
    if (!points.length) return;
    this.gathered = true;
    // Spread the birds evenly over the points, nearest side first, so paths cross less.
    const pick = this.birds.map((_, i) => points[Math.floor((i * points.length) / this.birds.length)]).sort((a, b) => a[0] - b[0]);
    [...this.birds].sort((a, b) => a.x - b.x).forEach((b, i) => (b.t = pick[i]));
    if (calm.matches) this.still();
  }
  release(kick = 0) {
    this.gathered = false;
    this.birds.forEach((b) => { b.t = null; b.vx += rand(-1, 1) * kick; b.vy -= rand(0.2, 1) * kick; });
  }
  scatter(x, y) {
    this.birds.forEach((b) => {
      const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1, f = 900 * Math.max(0, 1 - d / 320);
      b.vx += (dx / d) * f; b.vy += (dy / d) * f - f * 0.25;
    });
  }
  start() {
    if (calm.matches) return this.still();
    if (this.running) return;
    this.running = true; this.last = performance.now();
    const loop = (now) => {
      if (!this.on) { this.running = false; return; }
      this.step(Math.min((now - this.last) / 1000, 0.04), now); this.last = now;
      this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  step(dt, now) {
    const t = now / 1000, p = this.pointer;
    const chase = this.follow && p && now - p.at < 2600;
    const [hx, hy] = chase ? [p.x, p.y - 30] : this.home(t, this.w, this.h);
    for (const b of this.birds) {
      if (b.t) {
        // Land: a damped spring. The pointer pushes landed birds aside.
        let ax = (b.t[0] - b.x) * 42 - b.vx * 11, ay = (b.t[1] - b.y) * 42 - b.vy * 11;
        if (p && this.push) {
          const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1;
          if (d < 85) { ax += (dx / d) * (85 - d) * 95; ay += (dy / d) * (85 - d) * 95; }
        }
        b.vx += ax * dt; b.vy += ay * dt;
      } else {
        b.a += dt * 0.9 * b.sp;
        const gx = hx + Math.cos(b.a) * b.r * this.spread[0], gy = hy + Math.sin(b.a * 1.3) * b.r * this.spread[1];
        b.vx += ((gx - b.x) * 2.1 - b.vx * 1.5) * dt * b.sp;
        b.vy += ((gy - b.y) * 2.1 - b.vy * 1.5) * dt * b.sp;
        for (const o of this.birds) {
          if (o === b) continue;
          const dx = b.x - o.x, dy = b.y - o.y, d2 = dx * dx + dy * dy;
          if (d2 < 560 && d2 > 0.01) { const f = (560 - d2) * 0.55 * dt; const d = Math.sqrt(d2); b.vx += (dx / d) * f; b.vy += (dy / d) * f; }
        }
      }
      const sp = Math.hypot(b.vx, b.vy), max = 900;
      if (sp > max) { b.vx *= max / sp; b.vy *= max / sp; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      const landed = b.t && sp < 26;
      b.ph += dt * (landed ? 1.6 : 7 + Math.min(sp, 420) / 45) * b.sp;
    }
  }
  draw() {
    const c = this.ctx;
    c.clearRect(0, 0, this.w, this.h);
    c.lineCap = c.lineJoin = "round";
    for (const b of this.birds) {
      const s = b.s, lift = Math.sin(b.ph) * 0.45 + 0.3, wy = -s * lift, tilt = Math.max(-0.5, Math.min(0.5, b.vx / 900));
      c.save(); c.translate(b.x, b.y); c.rotate(tilt);
      c.strokeStyle = b.c; c.lineWidth = Math.max(1.6, s * 0.27);
      c.beginPath(); c.moveTo(-s, wy);
      c.quadraticCurveTo(-s * 0.4, wy - s * 0.3, 0, s * 0.28);
      c.quadraticCurveTo(s * 0.4, wy - s * 0.3, s, wy);
      c.stroke(); c.restore();
    }
  }
}

/** Evenly spaced points along the outlines of some boxes, relative to a root box. */
export function outline(rects, root, gap) {
  const out = [];
  for (const r of rects) {
    const x = r.left - root.left, y = r.top - root.top, w = r.width, h = r.height;
    const nx = Math.max(1, Math.round(w / gap)), ny = Math.max(1, Math.round(h / gap));
    for (let i = 0; i < nx; i++) out.push([x + (w * i) / nx, y], [x + w - (w * i) / nx, y + h]);
    for (let i = 0; i < ny; i++) out.push([x + w, y + (h * i) / ny], [x, y + h - (h * i) / ny]);
  }
  return out;
}

/** Points that fill the letters of a word, fitted to a box. */
export function wordPoints(word, w, h, count) {
  const c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true });
  c.width = Math.round(w); c.height = Math.round(h);
  let px = h * 0.95;
  const font = () => (x.font = `800 ${px}px "Anek Latin", sans-serif`);
  font();
  px *= Math.min(1, (w * 0.94) / x.measureText(word).width); font();
  x.textBaseline = "alphabetic";
  const m = x.measureText(word);
  x.fillText(word, 6, (h + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  const inside = [];
  const area = d.reduce((n, v, i) => n + (i % 4 === 3 && v > 128 ? 1 : 0), 0);
  // Birds are wide and flat, so the grid is wider than it is tall.
  const k = Math.max(3, Math.sqrt(area / count)), sx = k * 1.36, sy = k * 0.735;
  for (let gy = sy / 2, row = 0; gy < c.height; gy += sy, row++)
    for (let gx = row % 2 ? sx : sx / 2; gx < c.width; gx += sx)
      if (d[(Math.floor(gy) * c.width + Math.floor(gx)) * 4 + 3] > 128) inside.push([gx, gy]);
  return inside;
}

// A small language model (potion-base-2M, MIT licence, by Minish) that runs in the browser.
// It turns a sentence into 64 numbers; sentences with similar meaning get similar numbers.
// No server, no key, no cost. If it cannot load, the page falls back to keyword matching.
import { PATTERNS, CUSTOM, PASSAGES } from "./data.js";

const BASE = "https://huggingface.co/minishlab/potion-base-2M/resolve/main/";
const STOP = new Set("a an the and or of for to in on at my our your we i is are be with that this it from by as so can you do does want need would like how what app make build system".split(" "));

let vocab, table, dim, loading, patternVecs, passageVecs;

export const ready = () => Boolean(patternVecs);

export function load() {
  loading ??= (async () => {
    const [tok, buf] = await Promise.all([
      fetch(BASE + "tokenizer.json").then(ok).then((r) => r.json()),
      fetch(BASE + "model.safetensors").then(ok).then((r) => r.arrayBuffer()),
    ]);
    vocab = tok.model.vocab;
    const headLen = Number(new DataView(buf).getBigUint64(0, true));
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, headLen)));
    const t = head.embeddings;
    dim = t.shape[1];
    // slice() copies, so the numbers are aligned in memory whatever the header length is
    table = new Float32Array(buf.slice(8 + headLen + t.data_offsets[0], 8 + headLen + t.data_offsets[1]));
    passageVecs = PASSAGES.map(([title, text, asks]) => [title + ". " + text, ...asks].map(embed));
    patternVecs = PATTERNS.map((p) => p.say.map(embed));
    return true;
  })().catch((e) => { loading = undefined; throw e; });
  return loading;
}

function ok(r) { if (!r.ok) throw new Error("Model download failed: " + r.status); return r; }

function words(text) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z0-9]+|[^\sa-z0-9]/g) ?? [];
}

function tokenIds(text) {
  const ids = [];
  for (const w of words(text)) {
    const parts = [];
    let at = 0;
    while (at < w.length) {
      let end = w.length, id;
      while (end > at && (id = vocab[(at ? "##" : "") + w.slice(at, end)]) === undefined) end--;
      if (id === undefined) { parts.length = 0; break; }
      parts.push(id);
      at = end;
    }
    ids.push(...parts);
  }
  return ids;
}

function embed(text) {
  const v = new Float32Array(dim);
  for (const id of tokenIds(text)) for (let d = 0; d < dim; d++) v[d] += table[id * dim + d];
  const len = Math.hypot(...v) || 1;
  return v.map((x) => x / len);
}

const cos = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

// Best example counts most; the runner-up steadies it.
function score(v, vecs) {
  const s = vecs.map((x) => cos(v, x)).sort((a, b) => b - a);
  return 0.75 * s[0] + 0.25 * (s[1] ?? s[0]);
}

function keywordHits(text, kw) {
  const t = " " + words(text).join(" ") + " ";
  return kw.filter((k) => t.includes(" " + k.replace("-", " - ") + " ")).length;
}

/** Match an idea to a project pattern. Uses the model when loaded, keywords otherwise. */
export function matchIdea(text) {
  const useModel = ready();
  const v = useModel && embed(text);
  const ranked = PATTERNS.map((p, i) => {
    const hits = Math.min(keywordHits(text, p.kw), 3);
    return { p, s: useModel ? score(v, patternVecs[i]) + 0.1 * hits : hits };
  }).sort((a, b) => b.s - a.s);
  const sure = ranked[0].s >= (useModel ? 0.45 : 1);
  return { pattern: sure ? ranked[0].p : CUSTOM, sure, by: useModel ? "model" : "keywords", score: ranked[0].s };
}

/** Find the passage that best answers a question. */
export function searchPassages(question) {
  const useModel = ready();
  const v = useModel && embed(question);
  const asked = words(question).filter((w) => w.length > 2 && !STOP.has(w));
  const ranked = PASSAGES.map(([title, text, asks], i) => {
    const body = words(title + " " + text + " " + asks.join(" "));
    const hits = asked.filter((w) => body.includes(w)).length;
    return { title, text, s: useModel ? score(v, passageVecs[i]) : hits / Math.max(asked.length, 1) };
  }).sort((a, b) => b.s - a.s);
  return { ranked, found: ranked[0].s >= (useModel ? 0.5 : 0.5), by: useModel ? "model" : "keywords" };
}

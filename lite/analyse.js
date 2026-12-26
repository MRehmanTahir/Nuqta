/* What the auto effects need to know about a recording, measured from its own picture (no AI, nothing leaves the computer):
   for every click, how long the button was already standing there, how round its corners are, and whether the click
   opened a new page. Also makes the typing sound from the times of the keys. */
"use strict";
const fs = require("fs"), path = require("path"), { spawn, execFile } = require("child_process");
const med = (a) => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0, lim = (v, a, b) => Math.min(b, Math.max(a, v));
const probe = (args) => new Promise((ok, no) => execFile("ffprobe", ["-v", "error", ...args], { windowsHide: true, maxBuffer: 1 << 28 }, (e, out) => e ? no(e) : ok(out)));

/** Frames as plain brightness, one after another: on(buffer) must finish with the buffer before it returns. */
function frames(args, size, on) {
  return new Promise((ok, no) => {
    const p = spawn("ffmpeg", ["-v", "error", "-nostdin", ...args, "-an", "-fps_mode", "passthrough", "-f", "rawvideo", "-"], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }); let err = "", buf = Buffer.allocUnsafe(size), n = 0;
    p.stderr.on("data", (d) => { err = (err + d).slice(-400); }); p.on("error", no);
    p.stdout.on("data", (d) => { let i = 0; while (i < d.length) { const k = Math.min(size - n, d.length - i); d.copy(buf, n, i, i + k); n += k; i += k; if (n === size) { buf = on(buf) || Buffer.allocUnsafe(size); n = 0; } } });
    p.on("close", (code) => code ? no(new Error(err.trim() || "couldn't read the video")) : ok());
  });
}
class Look {
  constructor(w, h, clicks, keep = 9) { Object.assign(this, { w, h, clicks, keep, ring: [], open: [] }); for (const c of clicks) Object.assign(c, { since: null, radius: null, opened: null, change: null }); this.next = 0; }
  /** Does the box look the same in both frames? A button that only changes colour under the mouse still counts. */
  same(a, b, [x, y, w, h]) {
    const x0 = lim(Math.round(x - 5), 0, this.w - 1), y0 = lim(Math.round(y - 5), 0, this.h - 1), x1 = lim(Math.round(x + w + 5), x0 + 1, this.w), y1 = lim(Math.round(y + h + 5), y0 + 1, this.h), dx = Math.max(1, (x1 - x0) / 64 | 0), dy = Math.max(1, (y1 - y0) / 28 | 0);
    let n = 0, d = 0, sa = 0, sb = 0, aa = 0, bb = 0, ab = 0; for (let j = y0; j < y1; j += dy) for (let i = x0, o = j * this.w; i < x1; i += dx) { const p = a[o + i], q = b[o + i]; n++; d += Math.abs(p - q); sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q; }
    const va = aa / n - (sa / n) ** 2, vb = bb / n - (sb / n) ** 2, cov = ab / n - sa / n * sb / n; return d / n < 5 || (va > 20 && vb > 20 && Math.abs(cov / Math.sqrt(va * vb)) > .72);
  }
  /** Corner roundness: from each corner go in along the diagonal until the button starts. */
  radius(f, [x, y, w, h]) {
    const at = (i, j) => f[lim(Math.round(j), 0, this.h - 1) * this.w + lim(Math.round(i), 0, this.w - 1)], found = [], most = Math.min(w, h) / 2; if (most < 6) return null;
    for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w - 1, y, -1, 1], [x, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]]) {
      const out = at(cx - 3 * sx, cy - 3 * sy); let edge = 0; for (let k = -1; k <= 3; k++) edge = Math.max(edge, Math.abs(at(x + w / 2, cy + k * sy) - at(x + w / 2, cy - 4 * sy))); if (edge < 9) continue;
      for (let i = -1; i <= most * .32 + 2; i++) if (Math.abs(at(cx + i * sx, cy + i * sy) - out) > edge * .5) { found.push(Math.max(0, i) / .293); break; }
    }
    return found.length >= 2 ? Math.min(most, med(found)) : null;
  }
  /** Every fourth pixel, grouped in tiles of 8 x 8, so two moments can be compared tile by tile. */
  grid(f) { const tw = this.w >> 5, th = this.h >> 5, g = new Uint8Array(tw * th * 64); let k = 0; for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) for (let j = 0; j < 8; j++) { const o = (ty * 32 + j * 4 + 2) * this.w + tx * 32 + 2; for (let i = 0; i < 8; i++) g[k++] = f[o + i * 4]; } return g; }
  /** What the click changed: a new page when most of what can be read on the screen is something else now, or the part where a menu or window opened. A page that only gets darker or lighter is the same page. */
  other(a, b) {
    const tw = this.w >> 5; let full = 0, diff = 0, x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; for (let o = 0; o < a.length; o += 64) { let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0; for (let i = o; i < o + 64; i++) { const p = a[i], q = b[i]; sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q; } const va = aa / 64 - (sa / 64) ** 2, vb = bb / 64 - (sb / 64) ** 2; if (Math.max(va, vb) < 40) continue; full++; if (va < 9 || vb < 9 || (ab / 64 - sa * sb / 4096) / Math.sqrt(va * vb) < .7) { diff++; const n = o >> 6, x = n % tw * 32, y = (n / tw | 0) * 32; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 32); y1 = Math.max(y1, y + 32); } }
    const part = diff * 64 / a.length; return part > .035 && diff / full > .62 ? "page" : part > .012 ? [x0, y0, x1 - x0, y1 - y0] : null;
  }
  settle(until) {
    while (this.next < this.clicks.length && this.clicks[this.next].t < until - .004) { const c = this.clicks[this.next++], ref = this.ring[this.ring.length - 1]; if (!ref || c.t - ref.t > 1.3) continue; c.ref = this.grid(ref.f); this.open.push(c);
      if (c.box) { let i = this.ring.length - 1; while (i > 0 && this.same(ref.f, this.ring[i - 1].f, c.box)) i--; c.since = i === 0 && this.ring.length >= this.keep ? 99 : c.t - this.ring[i].t; c.radius = this.radius(ref.f, c.box); } }
  }
  push(t, f) {
    this.settle(t); if (this.open.length) { const g = this.grid(f); this.open = this.open.filter((c) => { if (t <= c.t) return true; if (t > c.t + 2.2) return false; const d = this.other(c.ref, g); if (d === "page") { c.opened = Math.max(0, t - c.t); c.change = null; return false; } if (d) c.change = d; return true; }); }
    this.ring.push({ t, f }); return this.ring.length > this.keep ? this.ring.shift().f : null;
  }
  done() { this.settle(1e9); return this.clicks.map(({ t, since, radius, opened, change }) => ({ t, since: since == null ? null : +since.toFixed(3), radius: radius == null ? null : +radius.toFixed(1), opened: opened == null ? null : +opened.toFixed(3), change })); }
}
const cache = new Map();
async function scan(file, list) {
  const clicks = (Array.isArray(list) ? list : []).slice(0, 3000).map((c) => ({ t: +c.t, box: Array.isArray(c.box) && c.box.length === 4 && c.box.every(Number.isFinite) && c.box[2] > 2 && c.box[3] > 2 ? c.box.map(Number) : null })).filter((c) => Number.isFinite(c.t)).sort((a, b) => a.t - b.t); if (!clicks.length) return [];
  const st = fs.statSync(file), key = JSON.stringify([file, st.size, st.mtimeMs, clicks]); if (cache.has(key)) return cache.get(key);
  const [w, h] = (await probe(["-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", file])).trim().split(",").map(Number); if (!w || !h) throw new Error("no picture in this file");
  const keys = (await probe(["-select_streams", "v:0", "-show_entries", "packet=pts_time,flags", "-of", "csv=p=0", file])).split("\n").filter((l) => l.split(",")[1]?.includes("K")).map((l) => +l.split(",")[0]).filter(Number.isFinite).sort((a, b) => a - b), gap = med(keys.slice(1).map((t, i) => t - keys[i])); let out;
  if (keys.length > 2 && gap <= 1.1) {   // our own recordings have a full picture every half second: reading only those is quick
    const L = new Look(w, h, clicks); let i = 0; await frames(["-skip_frame", "nokey", "-i", file, "-map", "0:v:0", "-vf", "extractplanes=y"], w * h, (f) => L.push(keys[i++] ?? 1e8 + i, f)); out = L.done();
  } else {   // any other video: a short look around every click
    out = new Array(clicks.length); let k = 0; const one = async () => { while (k < clicks.length) { const n = k++, c = clicks[n], from = Math.max(0, c.t - 2.4), L = new Look(w, h, [{ ...c }], 13); let i = 0; await frames(["-ss", from.toFixed(3), "-t", (c.t - from + 1.7).toFixed(3), "-i", file, "-map", "0:v:0", "-vf", "fps=5:round=down,extractplanes=y"], w * h, (f) => L.push(from + i++ / 5, f)); out[n] = L.done()[0]; } }; await Promise.all([one(), one(), one()]);
  }
  cache.set(key, out); if (cache.size > 40) cache.delete(cache.keys().next().value); return out;
}

/* ── typing sound ── */
const RATE = 48000; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;
/** One soft key: a short dull tap, and the key coming back up. */
function key(body, bright, back, level) {
  const n = Math.round(RATE * (back + .05)), a = new Float32Array(n); let lo = 0, hi = 0; const tap = (at, amp, tau, cut) => { lo = hi = 0; for (let i = 0; i < RATE * .03 && at + i < n; i++) { const t = i / RATE, x = rnd() * Math.exp(-t / tau) * Math.min(1, t / .0006); lo += (x - lo) * cut; hi += (lo - hi) * .06; a[at + i] += (lo - hi) * amp; } };
  tap(0, 1.5 * bright, .0045, .32); tap(Math.round(back * RATE), .4 * bright, .0028, .4); for (let i = 0; i < RATE * .06 && i < n; i++) { const t = i / RATE; a[i] += (Math.sin(2 * Math.PI * body * t) * Math.exp(-t / .013) * .5 + Math.sin(2 * Math.PI * body * 2.63 * t) * Math.exp(-t / .006) * .2) * Math.min(1, t / .0008); }
  let top = 0; for (const v of a) top = Math.max(top, Math.abs(v)); for (let i = 0; i < n; i++) a[i] *= level / top; return a;
}
/** The whole recording's typing as one sound, silent where nothing was typed. A paste is Ctrl and V: two deeper taps. */
async function typing(events, dur, out) {
  seed = 7; const kinds = Array.from({ length: 7 }, (_, i) => key(165 + i * 9, .8 + (i * 37 % 5) / 12, .055 + (i * 29 % 7) / 300, .4)), ctrl = key(96, .5, .16, .5), vee = key(128, .7, .07, .5), hits = []; let last = -1, n = 0;
  for (const e of events) { if (e.type === "paste") { hits.push([Math.max(0, e.t - .085), ctrl, 1], [e.t, vee, 1]); last = e.t; } else if (e.type === "key" && e.t - last > .045) { const k = kinds[(n * 5 + (n >> 2) * 3) % 7]; n++; hits.push([e.t, k, .78 + .22 * Math.abs(Math.sin(n * 2.4))]); last = e.t; } }
  hits.sort((a, b) => a[0] - b[0]); const p = spawn("ffmpeg", ["-v", "error", "-y", "-f", "s16le", "-ar", String(RATE), "-ac", "1", "-i", "pipe:0", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-f", "mp4", out + ".part"], { windowsHide: true, stdio: ["pipe", "ignore", "pipe"] }); let err = ""; p.stderr.on("data", (d) => { err += d; }); p.stdin.on("error", () => { });
  const end = new Promise((ok, no) => { p.on("error", no); p.on("close", (c) => c ? no(new Error(err.trim() || "couldn't make the typing sound")) : ok()); }); const total = Math.ceil((dur + .4) * RATE); let i0 = 0;
  for (let at = 0; at < total; at += RATE) { const len = Math.min(RATE, total - at), mix = new Float32Array(len); while (i0 < hits.length && (hits[i0][0] + .4) * RATE < at) i0++; for (let k = i0; k < hits.length && hits[k][0] * RATE < at + len; k++) { const [t, a, v] = hits[k], s = Math.round(t * RATE) - at; for (let i = Math.max(0, -s); i < a.length && s + i < len; i++) mix[s + i] += a[i] * v; } const b = Buffer.alloc(len * 2); for (let i = 0; i < len; i++) b.writeInt16LE(Math.round(lim(mix[i], -1, 1) * 32767), i * 2); if (!p.stdin.write(b)) await Promise.race([new Promise((r) => p.stdin.once("drain", r)), end]); }
  p.stdin.end(); await end; fs.renameSync(out + ".part", out);
}
/** One exact source frame as a picture next to the video (freeze). Made once. */
async function still(file, t) {
  t = Math.max(0, +t || 0); const name = path.basename(file).replace(/\.[^.]+$/, "") + ` freeze ${t.toFixed(3)}.png`, out = path.join(path.dirname(file), name);
  if (!fs.existsSync(out)) await new Promise((ok, no) => execFile("ffmpeg", ["-v", "error", "-y", "-ss", t.toFixed(4), "-i", file, "-frames:v", "1", out], { windowsHide: true, timeout: 20000 }, (e) => e || !fs.existsSync(out) ? no(e || new Error("no frame there")) : ok()));
  return { file: out, name };
}
/** The typing sound file of one recording (from its .mouse.json), made again only when the mouse file is newer. null = nothing was typed. */
async function typingOf(f) {
  const out = f.replace(/\.mouse\.json$/, " typing.m4a"); if (fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(f).mtimeMs) return out;
  const d = JSON.parse(fs.readFileSync(f, "utf8")), ev = (d.events || []).filter((e) => (e.type === "key" || e.type === "paste") && Number.isFinite(e.t) && e.t >= 0); if (!ev.length) return null;
  await typing(ev, Math.max(+d.duration || 0, ev[ev.length - 1].t), out); return out;
}
module.exports = { scan, typing, typingOf, still };

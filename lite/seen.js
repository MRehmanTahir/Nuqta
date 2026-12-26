/* A recording made with any other program has no list of clicks. This looks for them in the picture alone (no AI, nothing leaves
   the computer): it follows the small thing that moves (the mouse), notes where it stops, and takes a stop as a click when the
   page changes right then. The result has the shape of our own .mouse.json, marked "guess", so the auto effects can use it. */
"use strict";
const fs = require("fs"), path = require("path"), { spawn, execFile } = require("child_process");
const WIDE = 1280, FPS = 12, T = 8, lim = (v, a, b) => Math.min(b, Math.max(a, v)), med = (a) => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0;
const probe = (f) => new Promise((ok, no) => execFile("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,start_time:format=duration", "-of", "json", f], { windowsHide: true }, (e, o) => { if (e) return no(e); const j = JSON.parse(o); ok({ w: j.streams[0].width, h: j.streams[0].height, dur: +j.format.duration, start: Math.max(0, +j.streams[0].start_time || 0) }); }));
function pipe(args, size, on, job) {
  return new Promise((ok, no) => { const p = spawn("ffmpeg", ["-v", "error", "-nostdin", ...args, "-an", "-f", "rawvideo", "-pix_fmt", "gray", "-"], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }); if (job) job.p = p; let err = "", buf = Buffer.allocUnsafe(size), n = 0; p.stderr.on("data", (d) => { err = (err + d).slice(-400); }); p.on("error", no);
    p.stdout.on("data", (d) => { let i = 0; while (i < d.length) { const k = Math.min(size - n, d.length - i); d.copy(buf, n, i, i + k); n += k; i += k; if (n === size) { buf = on(buf) || Buffer.allocUnsafe(size); n = 0; } } }); p.on("close", (c) => c ? no(new Error(err.trim() || "couldn't read the video")) : ok()); });
}
const hit = (a, b, m = 0) => a.x0 - m <= b.x1 && b.x0 - m <= a.x1 && a.y0 - m <= b.y1 && b.y0 - m <= a.y1, cap = (a, b) => ({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) }), cx = (b) => (b.x0 + b.x1) / 2, cy = (b) => (b.y0 + b.y1) / 2, wd = (b) => b.x1 - b.x0 + 1, ht = (b) => b.y1 - b.y0 + 1;

/** What changed between two pictures: separate spots with their exact borders. */
function spots(a, b, W, H, mark) {
  const tw = W / T | 0, th = H / T | 0; mark.fill(0); let n = 0; for (let y = 0; y < th * T; y++) { const o = y * W, r = (y / T | 0) * tw; for (let x = 0; x < tw * T; x++) { const d = a[o + x] - b[o + x]; if (d > 20 || d < -20) mark[r + (x >> 3)]++; } }
  for (let i = 0; i < tw * th; i++) if (mark[i] >= 2) n++; else mark[i] = 0; const share = n / (tw * th), out = []; if (share > .5) return { share, out: [{ x0: 0, y0: 0, x1: W - 1, y1: H - 1, n }] };
  const st = []; for (let i = 0; i < tw * th; i++) { if (!mark[i]) continue; let k = 0, c = { x0: 1e9, y0: 1e9, x1: -1, y1: -1, n: 0 }; st.push(i); mark[i] = 0; const mine = []; while (st.length) { const q = st.pop(); mine.push(q); const x = q % tw, y = q / tw | 0; for (let v = Math.max(0, y - 1); v <= Math.min(th - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(tw - 1, x + 1); u++) { const z = v * tw + u; if (mark[z]) { mark[z] = 0; st.push(z); } } }
    if (mine.length < 60) for (const q of mine) { const X = q % tw * T, Y = (q / tw | 0) * T; for (let y = Y; y < Y + T; y++) for (let x = X, o = y * W; x < X + T; x++) if (Math.abs(a[o + x] - b[o + x]) > 20) { if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y; k++; } } else for (const q of mine) { const X = q % tw * T, Y = (q / tw | 0) * T; c.x0 = Math.min(c.x0, X); c.y0 = Math.min(c.y0, Y); c.x1 = Math.max(c.x1, X + T - 1); c.y1 = Math.max(c.y1, Y + T - 1); k += 20; } c.n = k; c.t = mine.length; if (out.length < 400) out.push(c); }
  return { share, out };
}
/** Did the page only move up or down? */
function rolled(a, b, W, H) { const cost = (d) => { let s = 0, n = 0; for (let y = Math.max(0, -d) + (H * .15 | 0); y < H * .9 && y + d < H; y += 5) for (let x = W * .12 | 0; x < W * .9; x += 13) { s += Math.abs(b[y * W + x] - a[(y + d) * W + x]); n++; } return n > 300 ? s / n : 1e9; }, z = cost(0); if (z < 1.2) return false; let best = z; for (let d = -260; d <= 260; d += 2) { if (Math.abs(d) < 3) continue; const c = cost(d); if (c < best) best = c; } return best < z * .6; }

async function look(file, { from = 0, to = 1e9, job, on } = {}) {
  const v = await probe(file), k = Math.min(1, WIDE / v.w), W = Math.round(v.w * k / 2) * 2, H = Math.round(v.h * k / 2) * 2, F = [], mark = new Uint16Array((W / T | 0) * (H / T | 0)), rest = new Uint16Array(mark.length); let prev = null, i = 0; const len = Math.min(v.dur, to) - from;
  await pipe([...(from ? ["-ss", String(from)] : []), "-t", String(len), "-i", file, "-map", "0:v:0", "-vf", `fps=${FPS}:round=near,scale=${W}:${H}:flags=area`], W * H, (f) => { const p = prev; prev = f; if (p) { const s = spots(p, f, W, H, mark); F.push({ i, share: s.share, c: s.out, roll: s.share > .03 && rolled(p, f, W, H) }); } i++; if (on && i % 24 === 0) on(i / FPS / len); return p; }, job);
  return { v, k, W, H, F, from };
}
const SHARE = .045, small = (c) => wd(c) <= 60 && ht(c) <= 60;
/** The mouse is what stands somewhere, goes away, and turns up somewhere else in the same moment. Longest such chain wins. */
function follow({ F, W, H }) {
  const nodes = [], calm = (f) => f.share < SHARE && f.c.length < 40, at = new Map(); for (let i = 0; i < F.length; i++) at.set(F[i].i, i);
  const open = []; for (let i = 0; i < F.length; i++) { const f = F[i]; if (!calm(f)) continue; const fresh = []; for (const c of f.c) { if (wd(c) > W * .4 || ht(c) > H * .2) { for (const o of open) if (i - o.i > 1 && small(o.a) && hit(o.a, c) && !o.cut) { o.cut = true; nodes.push({ s: o.i, e: i - 1, box: o.a, a: o.a, b: null, hid: true }); } continue; } if (c.n < 12) continue; for (let q = open.length - 1; q >= 0; q--) { const o = open[q]; if (!hit(o.a, c)) continue; const b = cap(o.a, c); if (wd(b) < 5 || ht(b) < 5) continue; nodes.push({ s: o.i, e: i - 1, box: b, a: o.a, b: c }); o.done = true; } fresh.push({ i, a: c }); } for (let q = open.length - 1; q >= 0; q--) if (open[q].done || i - open[q].i > FPS * 90) open.splice(q, 1); open.push(...fresh); } for (const o of open) if (small(o.a)) nodes.push({ s: o.i, e: F.length - 1, box: o.a, a: o.a, b: null, loose: true });
  nodes.sort((p, q) => p.s - q.s || p.e - q.e); const byEnd = new Map(), score = new Float64Array(nodes.length), from = new Int32Array(nodes.length).fill(-1); let bestAll = -1; const recent = [];   // best chain ending at or before a frame, for jumps over busy moments
  const bestTo = new Float64Array(F.length + 2), whoTo = new Int32Array(F.length + 2).fill(-1); const order = nodes.map((n, i) => i), pend = [...order].sort((a, b) => nodes[a].e - nodes[b].e); let pp = 0, run = 0, who = -1;
  for (const j of order) { const n = nodes[j]; while (pp < pend.length && nodes[pend[pp]].e < n.s) { const p = pend[pp++]; if (from[p] === -2) continue; const val = score[p] - nodes[p].e * .02; if (who < 0 || val > run) { run = val; who = p; } }
    const sm = small(n.box) ? 1 : .3, d = n.e - n.s + 1, own = sm * (1.2 + Math.min(d, 60) * .05) - (n.loose ? 1 : 0); let s = own, w = -1; if (who >= 0) { const v2 = run + n.s * .02 - (n.s - 1) * 0 + own - 2.2 - Math.min(3, (n.s - nodes[who].e) * .02); if (v2 > s) { s = v2; w = who; } }
    for (const p of byEnd.get(n.s - 1) || []) { const q = nodes[p], dist = Math.hypot(cx(q.box) - cx(n.box), cy(q.box) - cy(n.box)); if (dist < 1.5) continue; const like = Math.abs(wd(q.box) - wd(n.box)) + Math.abs(ht(q.box) - ht(n.box)) < 22 ? .8 : 0, v2 = score[p] + own + 1 + like - Math.min(1.2, dist / 900); if (v2 > s) { s = v2; w = p; } }
    score[j] = s; from[j] = w; if (!byEnd.has(n.e)) byEnd.set(n.e, []); byEnd.get(n.e).push(j); if (bestAll < 0 || s > score[bestAll]) bestAll = j; }
  const path = []; for (let j = bestAll; j >= 0; j = from[j]) path.unshift(nodes[j]); return path;
}
/** How big the mouse is in this video: the sizes that come up again and again while something small travels. */
function looks(path) {
  const bag = []; for (let i = 0; i < path.length; i++) { const n = path[i], p = path[i - 1], q = path[i + 1], far = (o) => o && Math.hypot(cx(o.box) - cx(n.box), cy(o.box) - cy(n.box)) > 14; if (!small(n.box) || !((p && n.s - p.e === 1 && far(p)) || (q && q.s - n.e === 1 && far(q)))) continue; bag.push([wd(n.box), ht(n.box)]); }
  const near = (a, b) => Math.abs(a[0] - b[0]) <= 3 && Math.abs(a[1] - b[1]) <= 3, out = []; let left = bag; for (let k = 0; k < 4 && left.length > 3; k++) { let best = null, m = 0; for (const a of left) { const n = left.filter((b) => near(a, b)).length; if (n > m) { m = n; best = a; } } if (m < Math.max(3, bag.length * .07)) break; out.push(best); left = left.filter((b) => !near(best, b)); } return { sizes: out, is: (b) => out.some((o) => Math.abs(wd(b) - o[0]) <= 4 && Math.abs(ht(b) - o[1]) <= 4) };
}
/** Stops at which the page answered. */
function clicks({ F, W, H }, path) {
  const tw = W / 32 | 0, th = H / 32 | 0, key = (x, y) => (y / 32 | 0) * tw + (x / 32 | 0), when = new Map(); F.forEach((f, i) => { const seen = new Set(); for (const c of f.c) for (let y = c.y0; y <= c.y1; y += 32) for (let x = c.x0; x <= c.x1; x += 32) seen.add(key(x, y)); for (const q of seen) { if (!when.has(q)) when.set(q, []); when.get(q).push(i); } });
  const lively = (c, i) => { const w = when.get(key(cx(c), cy(c))) || []; let n = 0; for (const t of w) if (Math.abs(t - i) <= FPS * 3 && Math.abs(t - i) > 2) n++; return n > FPS * 1.1; }, out = [];
  const rests = []; for (const n of path) { const l = rests[rests.length - 1]; if (l && n.s - l.e <= 2 && Math.hypot(cx(l.box) - cx(n.box), cy(l.box) - cy(n.box)) < 7) { l.e = n.e; if (wd(n.box) * ht(n.box) < wd(l.box) * ht(l.box)) l.box = n.box; } else rests.push({ ...n }); }
  const L = looks(path), walk = (r, d) => { let sum = 0, n = 0; for (let i = r; ; i += d) { const a = rests[i], b = rests[i + d]; if (!b) break; const gap = d < 0 ? a.s - b.e : b.s - a.e; if (gap > 2 || Math.abs(b.s - rests[r].s) > FPS * 1.2 && d < 0 || d > 0 && b.s - rests[r].e > FPS * 1.2) break; const dx = Math.abs(cx(a.box) - cx(b.box)), dy = Math.abs(cy(a.box) - cy(b.box)); if (dy < 3 && dx < 22) { if (d < 0 && !n) break; continue; } sum += Math.hypot(dx, dy); n++; } return n >= 2 && sum > 24 ? 2 : n === 1 && sum > 10 && sum < W * .25 ? 1 : 0; };
  for (let r = 0; r < rests.length; r++) {
    const n = rests[r], len = n.e - n.s + 1; if (len < 2) continue; const sure = walk(r, -1) + walk(r, 1) + (L.is(n.box) ? 1.5 : !small(n.box) ? .5 : -1) + (wd(n.box) < 5 ? -1.5 : 0); if (sure < 1.5) continue; const next = rests[r + 1], until = Math.min(n.e + (next && next.s - n.e > 2 ? Math.min(6, next.s - n.e) : 1), F.length - 1), me = { x0: n.box.x0 - 3, y0: n.box.y0 - 3, x1: n.box.x1 + 3, y1: n.box.y1 + 3 }; let got = null, quiet = 0;
    for (let i = n.s + 1; i <= until; i++) { const f = F[i]; if (f.roll) { quiet = 0; if (!got) continue; } const cs = f.c.filter((c) => !lively(c, i) && !(wd(c) <= 26 && ht(c) <= 34 && !hit(me, c, 1))), touch = cs.some((c) => hit(me, c, 5) && (wd(c) > 26 || ht(c) > 34)), area = cs.reduce((a, c) => a + c.t, 0) / (W * H / 64), wide = cs.length ? { x0: Math.min(...cs.map((c) => c.x0)), y0: Math.min(...cs.map((c) => c.y0)), x1: Math.max(...cs.map((c) => c.x1)), y1: Math.max(...cs.map((c) => c.y1)) } : null;
      if (f.roll || !wide) { quiet++; continue; } const near = touch, tip = !near && area < .012, self = near && wd(wide) < W * .3 && ht(wide) < 90 && (i - n.s) < FPS * .45; if (tip || self || area < .0018) { quiet++; continue; }
      const strong = area > .05 ? 1 : area > .012 ? .75 : near ? .6 : .45; got = { i, area, strong, near, sure }; break; }
    if (!got) continue; const t = Math.max(n.s + .5, got.i - .4); out.push({ f: t, rest: n, ...got });
  }
  // one page can answer in several steps while the mouse already goes on: keep the first, and wait until a new page stands still
  const keep = []; for (const c of out) { const p = keep[keep.length - 1]; if (p) { const same = Math.hypot(cx(p.rest.box) - cx(c.rest.box), cy(p.rest.box) - cy(c.rest.box)) < 34; if (c.i - p.i <= FPS * (p.area > .12 ? 1.2 : same ? .9 : .4)) continue; if (same && c.area < .05) continue; } keep.push(c); } return keep;
}
/** The button under a click: the flat area around the mouse up to its border. Nothing sure → null. */
function boxIn(g, w, h, x, y, k = 1) {
  const X = lim(Math.round(x), 0, w - 1), Y = lim(Math.round(y), 0, h - 1), R = Math.round(34 * k), hist = new Uint16Array(64); for (let j = Math.max(0, Y - R * .6 | 0); j < Math.min(h, Y + R); j++) for (let i = Math.max(0, X - R); i < Math.min(w, X + R); i++) hist[g[j * w + i] >> 2]++;
  const order = [...hist.keys()].sort((a, b) => hist[b] - hist[a]).slice(0, 2), MW = w * .42, MH = h * .3;
  for (const [q, tol] of [[order[0], 3], [order[0], 6], [order[1], 3], [order[1], 6]]) { if (hist[q] < 60) continue; const val = new Uint16Array(4); for (let j = Math.max(0, Y - R * .6 | 0); j < Math.min(h, Y + R); j++) for (let i = Math.max(0, X - R); i < Math.min(w, X + R); i++) { const p = g[j * w + i]; if (p >> 2 === q) val[p & 3]++; } const base = q * 4 + val.indexOf(Math.max(...val)), seen = new Uint8Array(w * h), st = [], ok = (i) => Math.abs(g[i] - base) <= tol; for (let r = 0; r <= 16 * k && !st.length; r++) for (let j = Math.max(0, Y - r); j <= Math.min(h - 1, Y + r); j++) for (let i = Math.max(0, X - r); i <= Math.min(w - 1, X + r); i++) if (!seen[j * w + i] && ok(j * w + i)) { seen[j * w + i] = 1; st.push(j * w + i); }
    let x0 = X, x1 = X, y0 = Y, y1 = Y, n = 0, out = false; while (st.length) { const i = st.pop(), a = i % w, b = i / w | 0; n++; if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; if (x1 - x0 > MW || y1 - y0 > MH) { out = true; break; } if (a > 0 && !seen[i - 1] && ok(i - 1)) { seen[i - 1] = 1; st.push(i - 1); } if (a < w - 1 && !seen[i + 1] && ok(i + 1)) { seen[i + 1] = 1; st.push(i + 1); } if (b > 0 && !seen[i - w] && ok(i - w)) { seen[i - w] = 1; st.push(i - w); } if (b < h - 1 && !seen[i + w] && ok(i + w)) { seen[i + w] = 1; st.push(i + w); } }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1; if (out || bw < 14 * k || bh < 14 * k || n / (bw * bh) < .5 || X < x0 - 6 * k || X > x1 + 6 * k || Y < y0 - 6 * k || Y > y1 + 6 * k) continue; return [x0, y0, bw, bh]; }
  return null;
}
/** Parts where nothing happens for a while: a page that loads, a mouse that stands still. A turning wheel or a blinking line does not count as something. */
function waits({ F, W, H }, C) {
  const tw = W >> 4, key = (c) => (cy(c) >> 4) * tw + (cx(c) >> 4), when = new Map(); F.forEach((f, i) => { for (const c of f.c) { const q = key(c); if (!when.has(q)) when.set(q, []); when.get(q).push(i); } });   // a wheel that turns or a line that blinks comes back at the same place, typed letters never do
  const again = (c, i) => (when.get(key(c)) || []).filter((t) => Math.abs(t - i) <= FPS * 2).length >= (wd(c) <= 4 ? 2 : 8), calm = (f, i) => f.share < .004 && f.c.every((c) => wd(c) * ht(c) < W * H * .004 && again(c, i)), out = []; const go = new Set(); for (const n of C.path) if (n.e - n.s < FPS) for (let i = n.s; i <= n.e + 1; i++) go.add(i); let a = -1;
  for (let i = 0; i <= F.length; i++) { const ok = i < F.length && calm(F[i], i) && !go.has(i); if (ok) { if (a < 0) a = i; } else if (a >= 0) { if (i - a >= FPS * 3) out.push([a / FPS + .5, i / FPS - .7]); a = -1; } } return out.filter(([x, y]) => y - x >= 1.8).map((q) => q.map((v) => +v.toFixed(2)));
}
/** Moments when another page stands there, and stretches of scrolling. */
function pages({ F }) {
  const out = [], roll = []; let last = -1e9; for (const f of F) { if (f.share > .18 && !f.roll) { if (f.i - last > FPS * 1.2) out.push(f.i); else out[out.length - 1] = f.i; last = f.i; } if (f.roll) { const r = roll[roll.length - 1]; if (r && f.i - r[1] < FPS) r[1] = f.i; else roll.push([f.i, f.i]); } }
  return { pages: out.map((i) => +((i + 1) / FPS).toFixed(2)), scrolls: roll.filter(([a, b]) => b - a >= FPS * .4).map((q) => q.map((i) => +(i / FPS).toFixed(2))) };
}
const cache = new Map(), VER = 1, KEEP = process.env.FABLECUT_DATA_DIR && path.join(process.env.FABLECUT_DATA_DIR, "seen"), kept = (key) => KEEP && path.join(KEEP, require("crypto").createHash("sha1").update(VER + key).digest("hex").slice(0, 20) + ".json");
const shot = (file, c, v) => new Promise((ok) => { const w = Math.min(v.w, Math.max(v.w * .3, c.box ? c.box[2] * 1.5 : 0)) & ~1, h = Math.min(v.h, w * .5) & ~1, mx = c.box ? c.box[0] + c.box[2] / 2 : c.x, my = c.box ? c.box[1] + c.box[3] / 2 : c.y, x = lim(mx - w / 2, 0, v.w - w) | 0, y = lim(my - h / 2, 0, v.h - h) | 0, B = c.box || [c.x - 14, c.y - 14, 34, 34], p = Math.max(3, w / 110 | 0);
  execFile("ffmpeg", ["-v", "error", "-nostdin", "-ss", Math.max(0, c.t - .1).toFixed(3), "-i", file, "-map", "0:v:0", "-frames:v", "1", "-vf", `drawbox=x=${B[0] - p}:y=${B[1] - p}:w=${B[2] + 2 * p}:h=${B[3] + 2 * p}:color=0xffc53d:t=${p},crop=${w}:${h}:${x}:${y},scale=240:-2`, "-c:v", "mjpeg", "-q:v", "5", "-f", "image2pipe", "-"], { windowsHide: true, encoding: "buffer", maxBuffer: 1 << 24 }, (e, o) => ok(e || !o.length ? null : "data:image/jpeg;base64," + o.toString("base64"))); });
/** Everything for one video: clicks [{ t, x, y, box, sure, pic }] in the pixels and seconds of the file, and the parts to wait through. */
async function find(file, { job, on } = {}) {
  const st = fs.statSync(file), key = file + st.size + st.mtimeMs; if (cache.has(key)) return cache.get(key); try { const r = JSON.parse(fs.readFileSync(kept(key), "utf8")); cache.set(key, r); return r; } catch { } const L = await look(file, { job, on: (p) => on?.(p * .8) }), P = follow(L), C = clicks(L, P), k = 1 / L.k, U = Math.min(L.v.w, L.v.h) / 1080, out = []; let done = 0;
  for (const c of C) { const b = c.rest.box, tiny = small(b); out.push({ t: +((c.f + 1) / FPS).toFixed(3), x: Math.round((tiny ? b.x0 + 2 : cx(b)) * k), y: Math.round((tiny ? b.y0 + 2 : cy(b)) * k), box: tiny ? null : [b.x0, b.y0, wd(b), ht(b)].map((v) => Math.round(v * k)), sure: c.sure >= 3.5 && (c.near || c.area > .012) }); }
  let i = 0; const one = async () => { while (i < out.length && !job?.stop) { const c = out[i++]; if (!c.box) try { await pipe(["-ss", Math.max(0, c.t - .15).toFixed(3), "-i", file, "-map", "0:v:0", "-frames:v", "1"], L.v.w * L.v.h, (f) => { c.box = boxIn(f, L.v.w, L.v.h, c.x, c.y, U); }, null); } catch { } if (c.box && Math.min(c.box[2], c.box[3]) < 18 * U) c.box = null; if (!c.box) c.sure = false; c.pic = await shot(file, c, L.v); on?.(.8 + .2 * ++done / out.length); } }; await Promise.all([one(), one(), one()]); if (job?.stop) throw new Error("stopped");
  const res = { clicks: out, waits: waits(L, { path: P }), ...pages(L), dur: L.v.dur }; cache.set(key, res); try { fs.mkdirSync(KEEP, { recursive: true }); fs.writeFileSync(kept(key), JSON.stringify(res)); const old = fs.readdirSync(KEEP).map((n) => [n, fs.statSync(path.join(KEEP, n)).mtimeMs]).sort((a, b) => b[1] - a[1]); for (const [n] of old.slice(60)) fs.unlinkSync(path.join(KEEP, n)); } catch { } if (cache.size > 12) cache.delete(cache.keys().next().value); return res;
}
/* one search at a time; the page asks how far it is */
let now = null;
function ask(file, stop) {
  if (stop) { if (now) { now.stop = true; try { now.p?.kill(); } catch { } now = null; } return { ok: true }; }
  if (!now || now.file !== file || (now.error && !now.told)) { if (now && !now.res) { now.stop = true; try { now.p?.kill(); } catch { } } const j = now = { file, at: 0 }; find(file, { job: j, on: (p) => { j.at = p; } }).then((r) => { j.res = r; }, (e) => { j.error = e.message; }); }
  if (now.res) return now.res; if (now.error) { const e = now.error; now = null; return { error: e }; } return { at: +now.at.toFixed(3) };
}
/** A video that has no clicks saved with it (not the camera, not a recording made here). */
const plain = (c) => c.kind === "video" && c.track === "V1" && c.disabled !== true && !c.props?.cursor?.src;
module.exports = { plain, find, pages, ask, waits, boxIn, look, follow, looks, clicks, probe, pipe, FPS };

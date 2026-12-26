/* Lines that move: how the outline of a highlight or of a drawn shape appears (draws itself, runs round, magic, moving dashes,
   beat, still), and the shapes you draw yourself (pen, corners, line, wave, triangle, box, circle, star).
   Everything is worked out from the time alone, so the exported video shows exactly what the preview shows.
   The first half has no page in it: the agents' commands (node) use it too. */
"use strict";
(function (root) {
  const node = typeof module !== "undefined", M = node ? require("../fablecut/motion.js") : root.FableCutMotion;
  const lim = (v, a, b) => Math.min(b, Math.max(a, v)), num = (v, d, a, b) => { v = +v; return Number.isFinite(v) ? lim(v, a, b) : d; }, r1 = (v) => +(+v).toFixed(1), r3 = (v) => +(+v).toFixed(3), HEX = /^#[0-9a-f]{6}$/i;

  /* ── how the line moves ── */
  const ANIMS = {
    once: { name: "Draw once", sub: "Goes round one time and stays", o: { time: .4, head: "none" } }, round: { name: "Run round", sub: "A piece of line keeps going round", o: { time: 1.2, turns: 2, len: 35, rest: .25, head: "none" } },
    magic: { name: "Magic", sub: "A bright dot with a glowing tail", o: { time: 1.4, turns: 1, len: 40, rest: 0, head: "glow" } }, dash: { name: "Moving dashes", sub: "Small dashes walk round", o: { time: 6, turns: 0, head: "none" } },
    beat: { name: "Beat", sub: "Swells softly a few times", o: { time: .7, turns: 3, head: "none" } }, still: { name: "Still", sub: "Is simply there", o: { head: "none" } },
  }, HEADS = ["none", "dot", "glow", "arrow"];
  /** Settings of a moving line, checked. turns 0 = for as long as the clip lasts. */
  function clean(o) {
    o = o && typeof o === "object" ? o : {}; const anim = ANIMS[o.anim] ? o.anim : "once", d = { turns: 1, len: 35, rest: 0, ...ANIMS[anim].o };
    return { anim, time: r3(num(o.time, d.time || 1, .1, 20)), turns: Math.round(num(o.turns, d.turns, 0, 50)), len: Math.round(num(o.len, d.len, 3, 95)), rest: r3(num(o.rest, d.rest, 0, 1)), keep: o.keep !== false, back: !!o.back, head: HEADS.includes(o.head) ? o.head : d.head, ...(HEX.test(o.dot || "") ? { dot: o.dot.toLowerCase() } : {}), ...(o.size ? { size: r3(num(o.size, 1, .3, 4)) } : {}), ...(o.from > 0 ? { from: +num(o.from, 0, 0, 1e5).toFixed(5) } : {}) };
  }
  /** The settings of a clip: its own, or read from the older kind (keys on the outline). null = the outline is drawn as it is. */
  function of(c) { if (c?.props?.line) return clean(c.props.line); const k = c?.props?.shapes?.[0]?.keys; return k?.[1]?.trimEnd === 100 ? clean({ anim: "once", time: k[1].t }) : null; }
  /** Give a clip these settings; the older kind is turned into this one. */
  function set(c, o) { const now = c.props.line || of(c) || { anim: "still" }, n = clean({ ...now, ...o, from: now.from }); for (const i of c.props.shapes || []) delete i.keys; c.props.line = n; return n; }
  const ease = (k) => 1 - (1 - k) * (1 - k), soft = (k) => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  /** What there is to see at t seconds: parts = [from, to, strength] of the outline (may pass 1 on a closed one), head = where the front is. */
  function plan(o, t, closed) {
    const T = o.time, n = o.turns, all = [[0, 1, 1]], out = { parts: [], head: null, headA: 1, tail: 0, fill: 1, live: true };
    if (o.anim === "still") return { ...out, parts: all, head: 1, live: false };
    if (o.anim === "beat") { const k = t / T, on = !n || k < n; return { ...out, parts: all, head: 1, live: false, beat: on ? Math.pow(Math.sin(Math.PI * (k % 1)), 2) : 0 }; }
    if (o.anim === "dash") { const k = n ? Math.min(t / T, n) : t / T; return { ...out, parts: all, head: 1, live: false, shift: k }; }
    if (o.anim === "once") { const k = ease(lim(t / T, 0, 1)); return { ...out, parts: k > 0 ? [[0, k, 1]] : [], head: k, headA: 1 - lim((t - T) / .25, 0, 1), fill: k, live: t < T + .25 }; }
    // round and magic: a piece of the line with a front. In the last round its end stays behind, so the outline closes and stays.
    const L = o.len / 100, wrap = closed ? 1 : 1 + L, lap = t / T, last = n && lap >= n - 1, done = n && lap >= n; let p = lap * wrap;
    if (n && o.keep) {
      if (done) return { ...out, parts: all, head: 1, headA: 1 - lim((t - n * T) / .3, 0, 1), live: t < n * T + .3 };
      if (last) { const k = soft(lap - (n - 1)), base = closed ? n - 1 : 0, tail = n === 1 ? 0 : lim(1 - k * 2.2, 0, 1) * L; return { ...out, parts: closed ? [[base - tail, base + k, 1]] : [[0, k, 1]], head: base + k, tail: lim(1 - Math.max(0, k - .7) / .3, 0, 1), fill: k, run: true }; }
    } else if (n && done) { const over = (lap - n) * wrap; if (!closed || over >= L) return { ...out, parts: [], head: null, fill: 0, live: false }; return { ...out, parts: [[n - L + over, n, 1]], head: n, headA: 1 - over / L, tail: 1, fill: 0, run: true }; }
    if (closed) return { ...out, parts: [[Math.max(0, p - L), p, 1]], head: p, tail: 1, fill: o.keep ? lim(lap, 0, 1) : .0, run: true };
    p %= wrap; const a = lim(p - L, 0, 1), b = lim(p, 0, 1); return { ...out, parts: b > a ? [[a, b, 1]] : [], head: p <= 1 ? p : null, tail: 1, run: true };
  }

  /* ── several colours ──
     A mix = { c: 2 to 5 colours, how: "line" (straight, a = angle, 0 = left to right, 90 = top to bottom) | "ring" (round the middle) | "middle" (from the middle outwards), run: rounds per second }.
     It lies beside the single colour, which stays as it was: props.paint = { stroke, fill, color, card, bgColor }, and the same in the settings of the mouse, the canvas, the watermark and the camera. */
  const HOW = { line: "Straight", ring: "Round", middle: "Centre" };
  const PALETTES = { sunset: ["Sunset", ["#ffc53d", "#ff7a45", "#ff4d8d"]], ocean: ["Ocean", ["#21d4c9", "#3b9dff", "#5a5bff"]], brand: ["Blue lavender", ["#3b7bff", "#8b7bff", "#d9b8ff"]], gold: ["Gold", ["#fff0b3", "#ffc53d", "#c98a00"]], forest: ["Forest", ["#c6f16d", "#2fbf71", "#0f7a5a"]], candy: ["Candy", ["#ff5fa2", "#a25bff", "#3b9dff"]], fire: ["Fire", ["#ffd23d", "#ff7a1a", "#e5262e"]], rainbow: ["Rainbow", ["#ff5a4f", "#ffc53d", "#2fbf71", "#3b9dff", "#a25bff"]] };
  const RGB = (h) => { const n = parseInt(h.slice(1, 7), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, blendHex = (a, b, k) => { const p = RGB(a), q = RGB(b); return "#" + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, "0")).join(""); };
  function mix(o) { if (!o || typeof o !== "object") return null; const c = (Array.isArray(o.c) ? o.c : []).filter((h) => typeof h === "string" && HEX.test(h)).slice(0, 5).map((h) => h.toLowerCase()); if (c.length < 2) return null; const how = HOW[o.how] ? o.how : "line"; return { c, how, ...(how === "line" ? { a: Math.round(num(o.a, 0, 0, 360)) } : {}), ...(o.run > 0 ? { run: r3(num(o.run, 0, 0, 3)) } : {}) }; }
  /** Every mix in a list of them, checked; null when none is left. */
  function mixes(o) { const out = {}; for (const [k, v] of Object.entries(o && typeof o === "object" ? o : {})) { const m = mix(v); if (m) out[k] = m; } return Object.keys(out).length ? out : null; }
  /** Light, itself and dark: the shades of one colour. */
  const shades = (h) => { const [r, g, b] = RGB(h), l = (r * .3 + g * .59 + b * .11) / 255; return l > .9 ? [h, blendHex(h, "#3b4a66", .28), blendHex(h, "#1c2638", .55)] : l < .15 ? [blendHex(h, "#ffffff", .5), blendHex(h, "#ffffff", .22), h] : [blendHex(h, "#ffffff", .55), h, blendHex(h, "#000000", .42)]; };
  const mean = (m) => { let a = m.c[0]; m.c.forEach((h, i) => { if (i) a = blendHex(a, h, 1 / (i + 1)); }); return a; };
  /** The mix as a paint for box b = { x, y, w, h }. t = seconds, f = changes each colour, m = a matrix the box is seen through. */
  function brush(g, p, b, t = 0, f = (h) => h, m = null) {
    const n = p.c.length, off = p.run ? ((t * p.run) % 1 + 1) % 1 : 0, at = (x, y) => m ? [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f] : [x, y], C0 = at(b.x + b.w / 2, b.y + b.h / 2); let q;
    if (p.how === "ring") { q = g.createConicGradient(-Math.PI / 2 + off * 2 * Math.PI + (m ? Math.atan2(m.b, m.a) : 0), ...C0); for (let i = 0; i <= n; i++) q.addColorStop(i / n, f(p.c[i % n])); return q; }
    if (p.how === "middle") q = g.createRadialGradient(...C0, 0, ...C0, Math.max(1, Math.hypot(b.w, b.h) / 2 * (m ? Math.hypot(m.a, m.b) : 1)));
    else { const w = p.a * Math.PI / 180, x = Math.cos(w), y = Math.sin(w), l = Math.max(.5, (Math.abs(x) * b.w + Math.abs(y) * b.h) / 2), cx = b.x + b.w / 2, cy = b.y + b.h / 2; q = g.createLinearGradient(...at(cx - x * l, cy - y * l), ...at(cx + x * l, cy + y * l)); }
    if (!p.run) p.c.forEach((h, i) => q.addColorStop(i / (n - 1), f(h)));
    else for (let i = 0; i <= 30; i++) { const u = (((i / 30 - off) % 1 + 1) % 1) * n, k = Math.floor(u); q.addColorStop(i / 30, f(blendHex(p.c[k % n], p.c[(k + 1) % n], u - k))); }
    return q;
  }
  const PAINT = { HOW, PALETTES, clean: mix, all: mixes, shades, mean, blend: blendHex, brush };

  /* ── the shapes you draw ── */
  const PENS = { free: "Pen", points: "Corners", line: "Line", wave: "Wave", triangle: "Triangle", box: "Box", circle: "Circle", star: "Star" }, OPEN = { line: true, wave: true };
  const P5 = (n, f) => Array.from({ length: n }, (_, i) => f(i)), TRI = [[0, -.5], [.5, .5], [-.5, .5]];
  function cleanPen(o) {
    o = o && typeof o === "object" ? o : {}; const kind = PENS[o.kind] ? o.kind : "free", own = ["free", "points", "line", "wave", "triangle"].includes(kind), pts = (Array.isArray(o.pts) ? o.pts : []).filter((p) => Array.isArray(p) && Number.isFinite(+p[0]) && Number.isFinite(+p[1])).slice(0, 400).map((p) => [+(+p[0]).toFixed(4), +(+p[1]).toFixed(4)]);
    return { kind, w: r1(num(o.w, 300, 0, 20000)), h: r1(num(o.h, 200, 0, 20000)), ...(own ? { pts: pts.length > 1 ? pts : kind === "triangle" ? TRI.map((p) => p.slice()) : [[-.5, 0], [.5, 0]] } : {}), ...(OPEN[kind] ? {} : { closed: kind === "free" || kind === "points" ? !!o.closed : true }), ...(kind === "free" ? { smooth: Math.round(num(o.smooth, 45, 0, 100)) } : {}), ...(["points", "triangle", "star", "box"].includes(kind) ? { round: r1(num(o.round, 0, 0, 400)) } : {}), ...(kind === "wave" ? { waves: Math.round(num(o.waves, 4, 1, 40)), high: r1(num(o.high, 28, 0, 2000)) } : {}), ...(kind === "star" ? { sides: Math.round(num(o.sides, 5, 3, 20)), inner: r3(num(o.inner, .5, .1, 1)) } : {}) };
  }
  /** Leave out the points a smooth line does not need (the ones closer than d to the line between their neighbours). */
  function thin(p, d) { if (p.length < 3) return p; const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const jobs = [[0, p.length - 1]]; while (jobs.length) { const [a, b] = jobs.pop(), [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, l = Math.hypot(dx, dy); let far = 0, at = 0; for (let i = a + 1; i < b; i++) { const q = l > .01 ? Math.abs((p[i][0] - ax) * dy - (p[i][1] - ay) * dx) / l : Math.hypot(p[i][0] - ax, p[i][1] - ay); if (q > far) { far = q; at = i; } } if (far > d) { keep[at] = 1; jobs.push([a, at], [at, b]); } } return p.filter((_, i) => keep[i]); }
  /** The same line with points at even distances (about d apart, at most `most` of them). */
  function even(p, d, most, closed) { const q = closed ? [...p, p[0]] : p, D = [0]; for (let i = 1; i < q.length; i++) D.push(D[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); const L = D[D.length - 1]; if (!(L > 0)) return p; const n = lim(Math.round(L / d), closed ? 8 : 3, most), out = []; let k = 1; for (let i = 0; i < (closed ? n : n + 1); i++) { const at = L * i / n; while (k < D.length - 1 && D[k] < at) k++; const u = (at - D[k - 1]) / Math.max(1e-9, D[k] - D[k - 1]); out.push([q[k - 1][0] + (q[k][0] - q[k - 1][0]) * u, q[k - 1][1] + (q[k][1] - q[k - 1][1]) * u]); } return out; }
  /** Each point the mean of its neighbours, n times: takes the shake of the hand out, the ends stay. */
  function calm(p, n, closed) { for (; n > 0; n--) p = p.map((q, i) => { if (!closed && (i === 0 || i === p.length - 1)) return q; const a = p[(i - 1 + p.length) % p.length], b = p[(i + 1) % p.length]; return [(a[0] + q[0] * 2 + b[0]) / 4, (a[1] + q[1] * 2 + b[1]) / 4]; }); return p; }
  const curve = (p, closed, k = 1 / 6) => p.map((q, i) => { const a = closed ? p[(i - 1 + p.length) % p.length] : p[i - 1], b = closed ? p[(i + 1) % p.length] : p[i + 1]; if (!a || !b) return [q[0], q[1]]; const x = (b[0] - a[0]) * k, y = (b[1] - a[1]) * k; return [q[0], q[1], -x, -y, x, y]; });
  /** Corners cut off by a curve of radius r. */
  function rounded(p, r, closed) {
    if (!(r > 0) || p.length < 3) return p; const out = []; p.forEach((q, i) => { const a = closed ? p[(i - 1 + p.length) % p.length] : p[i - 1], b = closed ? p[(i + 1) % p.length] : p[i + 1]; if (!a || !b) { out.push(q); return; } const la = Math.hypot(a[0] - q[0], a[1] - q[1]) || 1, lb = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1, ua = [(a[0] - q[0]) / la, (a[1] - q[1]) / la], ub = [(b[0] - q[0]) / lb, (b[1] - q[1]) / lb], half = Math.acos(lim(ua[0] * ub[0] + ua[1] * ub[1], -1, 1)) / 2; if (half > 1.5) { out.push(q); return; } const d = Math.min(r / Math.tan(half), la / 2, lb / 2), k = d * .5523; out.push([q[0] + ua[0] * d, q[1] + ua[1] * d, 0, 0, -ua[0] * k, -ua[1] * k], [q[0] + ub[0] * d, q[1] + ub[1] * d, -ub[0] * k, -ub[1] * k, 0, 0]); }); return out;
  }
  /** The outline (a shape item without its colours) of a drawn shape. */
  function shape(o) {
    const { kind, w, h } = o, at = (p) => p.map(([x, y]) => [x * w, y * h]), few = (p) => p.length <= 120 ? p : P5(120, (i) => p[Math.round(i * (p.length - 1) / 119)]), path = (points, closed) => ({ type: "path", points: few(points).map((p) => p.map(r3)), ...(closed ? {} : { closed: false }) });
    if (kind === "box") return { type: "rect", w: Math.max(2, w), h: Math.max(2, h), radius: Math.min(o.round || 0, w / 2, h / 2) }; if (kind === "circle") return { type: "ellipse", w: Math.max(2, w), h: Math.max(2, h) };
    if (kind === "line") return { type: "line", points: at(o.pts).slice(0, 2).map((p) => p.map(r3)) }; if (kind === "star") return path(rounded(P5(o.sides * 2, (i) => { const a = -Math.PI / 2 + i * Math.PI / o.sides, k = i % 2 ? o.inner : 1; return [Math.cos(a) * w / 2 * k, Math.sin(a) * h / 2 * k]; }), o.round, true), true);
    if (kind === "wave") { const [a, b] = at(o.pts), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, n = o.waves * 2, st = l / n, q = st / 6, up = o.high; return path(P5(n * 2 + 1, (i) => { const s = i * st / 2, v = i % 2 ? (i % 4 === 1 ? -up : up) : 0, x = a[0] + ux * s - uy * v, y = a[1] + uy * s + ux * v, f = i % 2 ? [ux * q, uy * q] : (() => { const z = i % 4 === 0 ? -1 : 1, hgt = up * Math.PI / 6; return [ux * q - uy * hgt * z, uy * q + ux * hgt * z]; })(); return [x, y, i ? -f[0] : 0, i ? -f[1] : 0, i < n * 2 ? f[0] : 0, i < n * 2 ? f[1] : 0]; }), false); }
    if (kind === "free") { const s = o.smooth / 100, size = Math.max(w, h, 1); let p = at(o.pts); if (o.closed && p.length > 3 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < size * .02) p = p.slice(0, -1); if (s <= .02) return path(thin(p, .6), o.closed); p = even(p, 2.5, 400, o.closed); p = calm(p, Math.round(s * s * 90), o.closed); return path(curve(even(p, Math.max(5, size * (.008 + s * .022)), 112, o.closed), o.closed), o.closed); }
    return path(rounded(at(o.pts), o.round, o.closed), o.closed);
  }
  /** Points in px anywhere → a drawing with its box in the middle: { x, y, pen }. */
  function fromPoints(kind, pts, o = {}) { const X = pts.map((p) => p[0]), Y = pts.map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), w = x1 - x0, h = y1 - y0, x = (x0 + x1) / 2, y = (y0 + y1) / 2; return { x: r1(x), y: r1(y), pen: cleanPen({ ...o, kind, w, h, pts: pts.map((p) => [w > .5 ? (p[0] - x) / w : 0, h > .5 ? (p[1] - y) / h : 0]) }) }; }
  /** Write the outline into the clip after its drawing changed; colours, line and dashes stay. */
  function redo(c) { const p = c.props.pen = cleanPen(c.props.pen), i = c.props.shapes?.[0] || {}, paint = {}; for (const k of ["fill", "stroke", "strokeWidth", "dash", "lineCap", "lineJoin"]) if (i[k] != null) paint[k] = i[k]; c.props.shapes = M.normalizeShapes([{ ...shape(p), ...paint }]) || c.props.shapes; return c; }

  /** The simple shapes of a highlight. box and round stay highlights; a line or a shape of your own is a drawing. */
  const FORMS = { box: "Box", round: "Round", line: "Line", own: "Own" };
  function formOf(c) { const p = c.props.pen, i = c.props.shapes?.[0]; return p ? (p.kind === "line" ? "line" : p.kind === "box" ? "box" : p.kind === "circle" ? "round" : "own") : i?.type === "ellipse" ? "round" : "box"; }
  /** Give a highlight another shape on the same place; colour, thickness and movement stay. pen = the drawing for "own". */
  function reform(c, form, pen) {
    const i = c.props.shapes[0], old = c.props.pen, w = Math.max(8, old ? old.w : i.w), h = old ? old.h : i.h, paint = {}; for (const k of ["fill", "stroke", "strokeWidth", "dash"]) if (i[k] != null) paint[k] = i[k];
    if (form === "box" || form === "round") { delete c.props.pen; c.props.nq = "highlight"; const H = h >= 12 ? h : Math.max(40, Math.round(w * .3)); c.props.shapes = M.normalizeShapes([{ type: form === "round" ? "ellipse" : "rect", w, h: H, ...(form === "box" ? { radius: Math.min(22, H / 2) } : {}), fill: "none", ...paint }]); return c; }
    c.props.nq = "pen"; c.props.shapes = [{ ...paint, fill: "none", lineCap: "round", lineJoin: "round" }]; if (form === "line" && !old) c.props.y = Math.round((+c.props.y || 0) + h / 2 + 6);   // under the words, not through them
    c.props.pen = cleanPen(form === "line" ? { kind: "line", w, h: 0, pts: [[-.5, 0], [.5, 0]] } : pen || { kind: "points", closed: true, w, h: Math.max(20, h), pts: [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]] }); return redo(c);
  }

  /** Around a cut: the second half of a moving line goes on where the first one stopped, and gets settings of its own (the base lets both halves share them). */
  function halves(doc) { const was = new Set(doc.clips.map((c) => c.id)); return () => { for (const c of doc.clips) { if (was.has(c.id)) continue; const from = doc.clips.find((x) => x !== c && x.track === c.track && Math.abs(x.start + x.duration - c.start) < .002); c.props = JSON.parse(JSON.stringify(c.props)); if (c.props.line && from) c.props.line.from = +((+from.props.line?.from || 0) + from.duration).toFixed(5); if (c.props.snd && from) c.props.snd = { ...c.props.snd, off: true }; } }; }
  const api = { PAINT, FORMS, formOf, reform, halves, ANIMS, HEADS, PENS, OPEN, clean, of, set, plan, cleanPen, shape, fromPoints, redo }; if (node) { module.exports = api; return; } root.NuqtaLine = api;

  /* ════ in the page: drawing it ════ */
  const kept = new Map();
  /** A clip's outline measured along its length; made again only when the outline changed. */
  function ruler(id, it) { const key = JSON.stringify([it.type, it.w, it.h, it.radius, it.sides, it.inner, it.points, it.closed]); let e = kept.get(id); if (!e || e.key !== key) { const { A, closed } = M.outline(it), S = M.pathSampler(A, closed), P = S.points, D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); if (kept.size > 200) kept.clear(); const X = P.map((p) => p[0]), Y = P.map((p) => p[1]), x = Math.min(...X), y = Math.min(...Y); kept.set(id, e = { key, A, closed, P, D, L: S.length, at: S.at, box: { x, y, w: Math.max(...X) - x, h: Math.max(...Y) - y } }); } return e; }
  /** Trace the outline from a to b (parts of its length; more than 1 = on into the next round). */
  function trace(g, e, a, b) {
    if (!(b > a) || !(e.L > 0)) return false; if (b - a >= 1 - 1e-6) { M.tracePath(g, e.A, e.closed); return true; } const { P, D, L } = e; let off = 0; if (e.closed) { off = Math.floor(a); a -= off; b -= off; } else { a = lim(a, 0, 1); b = lim(b, 0, 1); if (b <= a) return false; }
    const go = (s, t, first) => { const p = e.at(Math.min(s * L, L - 1e-6)); if (first) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); let lo = 0, hi = D.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (D[m] > s * L) hi = m; else lo = m + 1; } for (let i = lo; i < D.length && D[i] < t * L; i++) g.lineTo(P[i][0], P[i][1]); const q = t >= 1 ? { x: P[P.length - 1][0], y: P[P.length - 1][1] } : e.at(t * L); g.lineTo(q.x, q.y); };
    if (b <= 1) go(a, b, true); else { go(a, 1, true); go(0, b - 1, false); } return true;
  }
  const rnd = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }, tint = (hex, a) => { const n = parseInt(hex.slice(1, 7), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${lim(a, 0, 1).toFixed(3)})`; };
  /** Draw one outline of clip c at t seconds after its start. all = it is being changed right now: show the whole outline too. */
  function paint(g, c, it, o, t, all) {
    if (!it || it.on === false) return; const base = g.globalAlpha * (it.opacity ?? 1); if (base <= 0) return; g.save(); g.translate(it.x || 0, it.y || 0); if (it.rotation) g.rotate(it.rotation * Math.PI / 180); if (it.scale != null && it.scale !== 1) g.scale(it.scale, it.scale);
    const now = Math.round((t + (o.from || 0)) * 1e4) / 1e4, e = ruler(c.id, it), p = plan(o, now, e.closed), col = it.stroke && it.stroke !== "none" ? it.stroke : null, w = it.strokeWidth || 0, mir = o.back && e.L > 0, many = mix(c.props?.paint?.stroke), inside = mix(c.props?.paint?.fill), pad = { x: e.box.x - w / 2, y: e.box.y - w / 2, w: e.box.w + w, h: e.box.h + w }, flip = ([a, b]) => mir ? (e.closed ? [Math.ceil(b) - b, Math.ceil(b) - a] : [1 - b, 1 - a]) : [a, b];
    if (p.beat) { const k = 1 + p.beat * .035; g.scale(k, k); }
    if (it.fill && it.fill !== "none" && (all ? 1 : p.fill) > .002) { g.globalAlpha = base * (all ? 1 : p.fill); const fm = inside || (many && it.fill.slice(0, 7) === it.stroke ? many : null); if (fm && it.fill.length > 7) g.globalAlpha *= parseInt(it.fill.slice(7, 9), 16) / 255; g.beginPath(); M.tracePath(g, e.A, e.closed); g.fillStyle = fm ? brush(g, fm, pad, now) : it.fill; g.fill(); }
    if (col && w > 0) {
      g.strokeStyle = many ? brush(g, many, pad, now) : col; g.lineCap = it.lineCap || "round"; g.lineJoin = it.lineJoin || "round"; const run = (a, b, wide, alpha) => { [a, b] = flip([a, b]); g.beginPath(); if (!trace(g, e, a, b)) return; const u = e.closed ? a - Math.floor(a) : a; g.lineWidth = wide; g.globalAlpha = alpha; g.setLineDash(it.dash || []); g.lineDashOffset = b - a >= 1 ? 0 : u * e.L; g.stroke(); };
      if (o.anim === "dash") { const n = it.dash || [Math.max(10, w * 3.4), Math.max(9, w * 2.8)], sum = n.reduce((a, b) => a + b, 0) * (n.length % 2 ? 2 : 1), fit = e.closed && e.L > sum ? e.L / Math.round(e.L / sum) / sum : 1; g.beginPath(); M.tracePath(g, e.A, e.closed); g.lineWidth = w; g.globalAlpha = base; g.setLineDash(n.map((v) => v * fit)); g.lineDashOffset = -p.shift * e.L * (o.back ? -1 : 1); g.stroke(); }
      else {
        const rest = all ? 1 : p.run ? o.rest : 0; if (rest > .002) run(0, 1, w, base * rest);
        for (const [a, b, k] of p.parts) if (p.run && p.tail > .01 && b - a < 1.5) { // the tail thins out towards its end: strokes over each other, each a little shorter
          const N = 9, len = Math.min(b - a, o.len / 100), solid = b - a - len; if (solid > .001) run(a, b - len * .02, w, base * k * (o.anim === "magic" ? 1 : 1)); for (let i = 0; i < N; i++) { const q = i / N; run(b - len * (1 - q), b, w * (o.anim === "magic" ? .35 + .75 * q : .7 + .3 * q), base * k * (solid > .001 ? .5 : .2 + .14 * q)); } }
        else run(a, b, w * (p.beat ? 1 + p.beat * .5 : 1), base * k);
      }
      g.setLineDash([]); g.lineDashOffset = 0;
      if (o.head !== "none" && p.head != null && e.L > 0) {
        const pos = (h) => { h = mir ? (e.closed ? -h : 1 - h) : h; return e.closed ? e.at((h - Math.floor(h)) * e.L) : e.at(lim(h, 0, 1) * e.L); }, q = pos(p.head), dot = o.dot || (many ? many.c[0] : col), S = o.size || 1, a = base * (o.head === "arrow" ? 1 : p.headA);
        if (o.head === "arrow") { if (!e.closed) { const back = pos(p.head - Math.min(.5, Math.max(w * 2.2, 10) / e.L)), ang = Math.atan2(q.y - back.y, q.x - back.x), z = Math.max(w * 2.6, 12) * S; g.save(); g.translate(q.x, q.y); g.rotate(ang); g.globalAlpha = base; g.fillStyle = dot; g.strokeStyle = dot; g.lineWidth = w * .6; g.lineJoin = "round"; g.beginPath(); g.moveTo(z * .75, 0); g.lineTo(-z * .75, -z * .8); g.lineTo(-z * .4, 0); g.lineTo(-z * .75, z * .8); g.closePath(); g.fill(); g.stroke(); g.restore(); } }
        else if (a > .003 && p.live) {
          if (o.head === "glow") {
            const R = Math.max(w * 5.5, 24) * S, halo = (x, y, r, al) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, tint(dot, .95)); gr.addColorStop(.3, tint(dot, .45)); gr.addColorStop(.6, tint(dot, .14)); gr.addColorStop(1, tint(dot, 0)); g.globalAlpha = al; g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
            const time = now, every = .032, life = .62, end = o.turns ? o.turns * o.time : 1e9, wrap = e.closed ? 1 : 1 + o.len / 100; for (let i = Math.max(0, Math.ceil((time - life) / every)); i <= time / every; i++) { // sparks: born at the front, drift away and go out
              const born = i * every; if (born > end) break; const hp = o.anim === "once" ? ease(lim(born / o.time, 0, 1)) : plan(o, born, e.closed).head; if (hp == null || o.anim === "once" && born > o.time) continue; const age = (time - born) / life, s = pos(hp), an = rnd(i) * 6.283, v = (14 + rnd(i + .5) * 46) * S * Math.max(1, w / 5), x = s.x + Math.cos(an) * v * age, y = s.y + Math.sin(an) * v * age + 10 * age * age, z = (1.6 + rnd(i + .25) * 3) * S * Math.max(1, w / 5) * (1 - age); if (z <= .1) continue; g.globalAlpha = base * (1 - age) * (.55 + .45 * Math.sin(i * 2.1 + time * 26)); g.fillStyle = rnd(i + .75) > .7 ? "#ffffff" : dot; g.beginPath(); g.moveTo(x, y - z * 2.1); g.quadraticCurveTo(x, y, x + z * 2.1, y); g.quadraticCurveTo(x, y, x, y + z * 2.1); g.quadraticCurveTo(x, y, x - z * 2.1, y); g.quadraticCurveTo(x, y, x, y - z * 2.1); g.fill(); }
            halo(q.x, q.y, R, a); g.globalAlpha = a; g.fillStyle = "#ffffff"; g.strokeStyle = dot; g.lineWidth = Math.max(w * .5, 2.4) * S; g.beginPath(); g.arc(q.x, q.y, Math.max(w * 1.05, 5.5) * S, 0, 7); g.fill(); g.stroke();
          } else { g.globalAlpha = a; g.fillStyle = dot; g.beginPath(); g.arc(q.x, q.y, Math.max(w * 1.7, 8) * S, 0, 7); g.fill(); }
        }
      }
    }
    g.restore();
  }
  let now = null; api.paint = paint; api.wrap = () => {
    const NQ = root.NQ;
    const draw0 = M.draw; M.draw = function (g, items, trim) { const c = now; if (!c || !Array.isArray(items)) return draw0(g, items, trim); const o = of(c.c) || clean({ anim: "still" }), base = g.globalAlpha; for (const it of items) paint(g, c.c, it, o, c.t - c.c.start, NQ.holding === c.c.id || NQ.calmNow === c.c.id); g.globalAlpha = base; };
    const pic0 = drawClipPicture; drawClipPicture = function (c, W, H, t, layered) { if (c.kind !== "shape" || !c.props?.line && !c.props?.paint || c.props.sel || c.props.gfx || c.props.html || c.props.spot || c.props.mag) return pic0(c, W, H, t, layered); const was = now; now = { c, t }; try { return pic0(c, W, H, t, layered); } finally { now = was; } };
    for (const k of ["splitAt", "splitAtTimes"]) { const cut0 = EDIT[k]; EDIT[k] = function (...a) { const was = halves(project); const r = cut0(...a); was(); return r; }; }
  };
})(typeof window === "undefined" ? globalThis : window);

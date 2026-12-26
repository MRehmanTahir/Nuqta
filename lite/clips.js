/* The effects themselves: how a zoom, spotlight, highlight, blur, click ring, freeze or text is made and on which lane it
   goes. The buttons in the editor and the agents' commands both use this file, so both give exactly the same clips.
   make(X) works on any project document; X says how to reach it (the page's own functions, or a plain document in node). */
"use strict";
(function (root) {
  const node = typeof module !== "undefined", M = node ? require("../fablecut/motion.js") : root.FableCutMotion, E = node ? require("../fablecut/edit-ops.js") : root.FableCutEdit, GFX = node ? require("./gfx.js") : root.NuqtaGfx, LINE = node ? require("./line.js") : root.NuqtaLine, SEL = node ? require("./select.js") : root.NuqtaSelect;
  const lim = (v, a, b) => Math.min(b, Math.max(a, v)), r3 = (v) => +(+v).toFixed(3), end = (c) => c.start + c.duration, laneNo = (id) => +id.slice(1);
  const isZoom = (c) => !!c && c.kind === "null" && !!c.props && !!c.props.zoom;
  const typeOf = (c) => !c ? "" : isZoom(c) ? "zoom" : c.props?.mag ? "magnify" : c.props?.spot ? "spotlight" : c.props?.gfx ? "graphic" : c.props?.html ? "html" : c.props?.nq || c.kind;
  const LAYER = { blur: 0, spotlight: 1, click: 2, highlight: 2, select: 2, pen: 2, shape: 2, magnify: 2.5, zoom: 3, text: 4, graphic: 4, html: 4 }, COLOR = "#ffc53d";
  const TEXTS = {
    title: { name: "Title", text: "Your title", hint: "Big, in the middle", props: () => ({ font: "Inter", weight: 800, bold: false, fontSize: 104, color: "#ffffff", textShadow: 14, textAnim: "rise-mask" }) },
    label: { name: "Label", text: "Explain this step", hint: "Dark card at the bottom", props: (H) => ({ font: "Inter", weight: 600, bold: false, fontSize: 50, color: "#ffffff", bgColor: "#14161a", bgOpacity: .86, bgShape: "box", y: Math.round(H * .37) }) },
    step: { name: "Step", text: "1.  Open settings", hint: "Bright card for steps", props: (H) => ({ font: "Inter", weight: 700, bold: false, fontSize: 50, color: "#14161a", bgColor: COLOR, bgOpacity: 1, bgShape: "box", y: Math.round(H * -.38) }) },
    plain: { name: "Text", text: "Your text", hint: "Simple text, no card", props: () => ({ font: "Inter", weight: 600, bold: false, fontSize: 60, color: "#ffffff", textShadow: 12 }) },
  };
  /** What a file made with AI can be, and whether YouTube wants its "AI use" answer to be Yes (support.google.com/youtube/answer/14328491). */
  const AI = {
    music: { name: "AI music", on: ["audio"], tell: true }, voice: { name: "AI voice", on: ["audio"], tell: true }, my_voice: { name: "my own voice, cloned", on: ["audio"], tell: false },
    person: { name: "AI avatar or person", on: ["video", "image"], tell: true }, scene: { name: "real-looking AI scene", on: ["video", "image"], tell: true }, graphic: { name: "AI drawing or animation", on: ["video", "image", "svg"], tell: false },
  };
  const ring = (col) => ({ type: "ellipse", w: 12, h: 12, fill: "none", stroke: col, strokeWidth: 6, keys: [{ t: 0, w: 12, h: 12, opacity: 1 }, { t: .32, w: 96, h: 96, opacity: 0, ease: "ease-out" }] });
  const SND = { highlight: ["swoosh-airy", .14], pen: ["whoosh-short", .13], select: ["swipe", .16] };
  const fade = (a, b) => ({ ...(a ? { transitionIn: { type: "fade", duration: a } } : {}), ...(b ? { transitionOut: { type: "fade", duration: b } } : {}) });

  /* ── the zoom camera ── */
  const FULL = { s: 1, x: 0, y: 0 }, JOIN = .12, ease = (k) => (k = lim(k, 0, 1), k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  function target(c, W, H) { const z = c.cam || c.props.zoom, s = lim(+z.scale || 1.6, 1, 8), mx = W / 2 * (1 - 1 / s), my = H / 2 * (1 - 1 / s); return { s, x: lim(+z.x || 0, -mx, mx), y: lim(+z.y || 0, -my, my) }; }
  /** Between two views the visible rectangle moves in a straight line, so the picture never swings past its target. */
  function mix(a, b, k) { const wa = 1 / a.s, wb = 1 / b.s, w = wa + (wb - wa) * k; return { s: 1 / w, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; }
  /** The view when nothing is zoomed. On a canvas (canvas.js) the camera stands further back, so the background shows around the video. */
  function restOf(doc) { const f = doc.nqFrame; if (!f) return null; const s = lim(+f.size || 1, .3, 4), x = -(+f.x || 0) * doc.width / s, y = -(+f.y || 0) * doc.height / s; return s === 1 && !x && !y ? null : { s, x, y }; }
  /** Does this clip lie on the spot that this magnifier enlarges? */
  const onSpot = (c, m) => { const s = c.props.shapes?.[0], i = m.props.shapes?.[0], p = m.props; return !!s && !!i && Math.abs((+c.props.x || 0) - (+p.x || 0)) <= i.w / 2 + 2 && Math.abs((+c.props.y || 0) - (+p.y || 0)) <= i.h / 2 + 2 && s.w <= i.w * 1.1 && s.h <= i.h * 1.2; };
  /** The magnifier on whose card this text is selected: it enlarges these words, and is there when the selecting begins and for most of the time. */
  function magHost(c, clips, on = () => true) { if (!c.props?.sel) return null; let best = null, most = c.duration * .5; for (const m of clips) { if (!m.props?.mag || m.kind !== "shape" || m.disabled === true || !on(m.track) || c.start < m.start - .6 || !onSpot(c, m)) continue; const k = Math.min(end(c), end(m)) - Math.max(c.start, m.start); if (k >= most) { most = k; best = m; } } return best; }
  /** Text that gets selected brings its own small zoom (select.js). A zoom block at the same time goes before it. On a magnifier's card it needs none. */
  function selZooms(clips, zooms, on, W, H, all = clips) { const out = []; for (const c of clips) { if (!c.props || !c.props.sel || !on(c) || magHost(c, all) || zooms.some((z) => z.start < end(c) - .02 && c.start < end(z) - .02) || out.some((z) => z.start < end(c) - .02 && c.start < end(z) - .02)) continue; const cam = SEL.camera(c, W, H); if (cam) out.push({ start: c.start, duration: c.duration, cam }); } return out; }
  /** The camera at t. Zoom blocks that touch glide from one to the next without zooming out. A zoom that lies over another one takes
      the picture from there to its own place, and back to the lower one when it ends; the lower one runs on as if nothing was above it.
      null = the whole frame. */
  function view(clips, t, W, H, on, rest = null) {
    // in a long video only the blocks matter that touch the ones at t, or touch those: the others can't change the view here
    const on2 = (c) => c.disabled !== true && on(c.track), all = []; for (const c of clips) if ((c.props?.sel || isZoom(c)) && on2(c)) all.push(c); if (!all.length) return rest;
    let lo = t - JOIN * 2, hi = t + JOIN * 2; for (let more = true; more;) { more = false; for (const c of all) { const a = c.start - JOIN * 2, b = end(c) + JOIN * 2; if (a <= hi && b >= lo && (a < lo || b > hi)) { lo = Math.min(lo, a); hi = Math.max(hi, b); more = true; } } }
    const here = all.filter((c) => c.start <= hi && end(c) >= lo); if (!here.length) return rest; const own = here.filter(isZoom), list = own.concat(selZooms(here, own, on2, W, H, clips)); if (!list.some((c) => t >= c.start && t < end(c) + JOIN)) return rest;
    // how high each one lies: 0, or one more than the highest zoom below it at the same time
    const lane = (c) => c.track ? laneNo(c.track) : 0, level = new Map(), order = [...list].sort((a, b) => lane(a) - lane(b) || a.start - b.start), H1 = (c) => level.get(c); order.forEach((c, i) => { let n = 0; for (let k = 0; k < i; k++) { const p = order[k]; if (p.start < end(c) - .02 && c.start < end(p) - .02) n = Math.max(n, H1(p) + 1); } level.set(c, n); });
    // the next one takes over from here when it starts where this one ends, and nothing lies over either of them at that moment
    const covered = (c, u, but) => list.some((p) => p !== c && p !== but && H1(p) > H1(c) && p.start < u - .02 && end(p) > u + .02), hands = (a, b) => a !== b && Math.abs(b.start - end(a)) < JOIN && !covered(a, end(a), b) && !covered(b, b.start, a);
    const follow = (c) => list.filter((n) => hands(c, n)).sort((a, b) => H1(b) - H1(a) || a.start - b.start)[0], before = (c) => list.filter((p) => hands(p, c)).sort((a, b) => H1(b) - H1(a) || end(b) - end(a))[0];
    const now = list.filter((c) => t >= c.start && (t < end(c) || t < end(c) + JOIN && t < (follow(c)?.start ?? 0))).sort((a, b) => H1(a) - H1(b)); if (!now.length) return rest;
    let v = rest || { s: 1, x: 0, y: 0 }; for (const c of now) {
      const below = v, z = c.cam || c.props.zoom, me = target(c, W, H), prev = before(c), chained = !!follow(c), tin = Math.min(+z.in || .8, c.duration * (chained ? 1 : .5)), tout = Math.min(+z.out || .7, c.duration * .5);
      v = mix(prev ? target(prev, W, H) : below, me, ease((t - c.start) / tin)); if (!chained) v = mix(below, v, ease((end(c) - t) / tout));
    } return v;
  }

  /** px of a clip's source ↔ px from the middle of the frame, the zoom left out. */
  function placeOf(doc, c, t, w, h) {
    const W = doc.width, H = doc.height, p = c.props || {}, local = lim(t - c.start, 0, c.duration), byId = (id) => doc.clips.find((x) => x.id === id) || null, crop = (k) => lim(+M.channelAt(c, k, local, p[k]) || 0, 0, 95) / 100;
    const sx = w * crop("cropL"), sy = h * crop("cropT"), cw = Math.max(1, w - sx - w * crop("cropR")), ch = Math.max(1, h - sy - h * crop("cropB")), T = M.transformAt(c, t), own = M.layerMatrix(c, T), pm = c.parent ? M.parentMatrix(c, byId, t) : null, fit = p.fit || "contain"; let fx, fy;
    if (fit === "stretch") { fx = W / cw; fy = H / ch; } else fx = fy = fit === "cover" ? Math.max(W / cw, H / ch) : fit === "none" ? 1 : Math.min(W / cw, H / ch);
    const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]], m = pm ? mul(pm, own) : own, d = m[0] * m[3] - m[1] * m[2] || 1e-9;
    return { k: Math.sqrt(Math.abs(d)) * fx, to: (x, y) => { const a = (x - sx - cw / 2) * fx, b = (y - sy - ch / 2) * fy; return [m[0] * a + m[2] * b + m[4], m[1] * a + m[3] * b + m[5]]; },
      from: (x, y) => { const a = x - m[4], b = y - m[5]; return [(m[3] * a - m[2] * b) / d / fx + cw / 2 + sx, (m[0] * b - m[1] * a) / d / fy + ch / 2 + sy]; } };
  }

  function make(X) {
    const doc = X.doc, clean = (list) => M.normalizeShapes(list), lanes = (kind) => X.lanes(kind).filter((id) => !X.trackLocked(id));
    const C = { typeOf, isZoom, onSpot, magHost, TEXTS, ring, weight: (c) => LAYER[typeOf(c)] ?? -1, rest: () => restOf(doc()), view: (t) => view(doc().clips, t, doc().width, doc().height, X.trackOn, restOf(doc())), placeOf: (c, t, w, h) => placeOf(doc(), c, t, w, h) };
    /** A free lane that keeps the right thing on top: blur, spotlight, highlight, zoom, then text. */
    C.laneFor = function (type, start, dur) {
      const mine = LAYER[type] ?? 2, hit = doc().clips.filter((c) => c.kind !== "audio" && c.start < start + dur - 1e-3 && start < end(c) - 1e-3); let lo = 2 + Math.floor(mine), hi = Infinity;
      for (const c of hit) { if (type === "magnify" && isZoom(c)) continue; const w = C.weight(c), n = laneNo(c.track); if (w <= mine) lo = Math.max(lo, n + 1); else hi = Math.min(hi, n - 1); }
      const have = () => X.lanes("video").map(laneNo).sort((a, b) => a - b); if (hi < lo) hi = Infinity;
      for (let i = 0; i < 12; i++) { const n = have().find((x) => x >= lo && x <= hi && !X.trackLocked("V" + x) && !hit.some((c) => laneNo(c.track) === x)); if (n) return "V" + n; if (!X.addLane("video")) break; } return "V" + Math.max(...have());
    };
    C.audioLane = (at, d, want = 1) => { const ls = lanes("audio"), order = [...ls.slice(want), ...ls.slice(1, want), ls[0]].filter(Boolean); return order.find((id) => !doc().clips.some((c) => c.track === id && c.start < at + d - 1e-3 && at < end(c) - 1e-3)) || order[order.length - 1]; };
    C.zoomOf = (r) => ({ x: Math.round(r.x), y: Math.round(r.y), scale: r3(lim(Math.min(doc().width / r.w, doc().height / r.h) * .9, 1.15, 5)) });
    /** The free space of a magnifier's card around the enlarged picture, in px of the frame: [left, top, right, bottom]. Pulled open by hand (mag.room, px of a 1080 frame), or as much as its message needs. */
    C.magRoom = function (g, w, h) {
      const U = Math.min(doc().width, doc().height) / 1080, n = g.note, text = String(n?.text || "").trim(); if (Array.isArray(g.room)) return g.room.map((v) => lim(+v || 0, 0, 1600) * U); if (!text) return [0, 0, 0, 0];
      const f = (+n.size || 40) * U, pad = 30 * U, side = ["below", "above", "left", "right"].includes(n.side) ? n.side : "below", wide = side === "below" || side === "above", W = wide ? Math.max(w, Math.min(f * .56 * Math.max(...text.split("\n").map((s) => s.length)) + 2 * pad, 620 * U)) : 400 * U, fit = Math.max(4, (W - 2 * pad) / (f * .54));
      let lines = 0; for (const s of text.split("\n")) { let at = 0; lines++; for (const q of s.split(/\s+/)) { if (at && at + 1 + q.length > fit) { lines++; at = q.length; } else at += (at ? 1 : 0) + q.length; } } const H = lines * f * 1.28 + 1.5 * pad;
      return wide ? [(W - w) / 2, side === "above" ? H : 0, (W - w) / 2, side === "below" ? H : 0] : [side === "left" ? W : 0, Math.max(0, H - h) / 2, side === "right" ? W : 0, Math.max(0, H - h) / 2];
    };
    /** Where a magnifier's card goes: the side with the most room, never over the spot it enlarges. r = that spot on screen, want = how many times larger (left out: as fits), g = its settings (free space for a message). x, y = the middle of the whole card. */
    C.cardFor = function (r, want, g) {
      let q = cardFor(r, want, 0, 0); for (let i = 0; g && i < 3; i++) { const e = C.magRoom(g, r.w * q.s, r.h * q.s); if (!e.some((v) => v)) break; q = cardFor(r, want, e[0] + e[2], e[1] + e[3]); } return q;
    };
    const cardFor = function (r, want, ew, eh) {
      const W = doc().width, H = doc().height, U = Math.min(W, H) / 1080, m = 34 * U, gap = 64 * U, big = want || lim(Math.min(W * .55 / r.w, H * .42 / r.h), 1.6, 4), L = r.x - r.w / 2, R = r.x + r.w / 2, T = r.y - r.h / 2, B = r.y + r.h / 2;
      const sides = [["below", W - 2 * m, H / 2 - m - B - gap], ["above", W - 2 * m, T - gap + H / 2 - m], ["right", W / 2 - m - R - gap, H - 2 * m], ["left", L - gap + W / 2 - m, H - 2 * m]].map(([side, w, h]) => ({ side, s: Math.min(big, Math.max(.2, (w - ew) / r.w), Math.max(.2, (h - eh) / r.h)) })); let best = sides[0]; for (const q of sides) if (q.s > best.s * 1.06) best = q;
      const over = best.s < 1.25, s = want || (over ? Math.max(1.2, Math.min(big, (W - 2 * m - ew) / r.w, (H - 2 * m - eh) / r.h)) : best.s), w = r.w * s + ew, h = r.h * s + eh, mx = Math.max(0, W / 2 - m - w / 2), my = Math.max(0, H / 2 - m - h / 2); let x = r.x * .55, y = r.y * .55;
      if (over && !want) { x = 0; y = 0; } else if (best.side === "below") y = B + gap + h / 2; else if (best.side === "above") y = T - gap - h / 2; else if (best.side === "right") x = R + gap + w / 2; else x = L - gap - w / 2;
      return { x: Math.round(lim(x, -mx, mx)), y: Math.round(lim(y, -my, my)), s, over };
    };
    const seen = (r, t) => { const v = C.view(t) || FULL; return { x: (r.x - v.x) * v.s, y: (r.y - v.y) * v.s, w: r.w * v.s, h: r.h * v.s, k: v.s }; };
    /** Put the card of a magnifier clip where it fits best, at its own size (or as large as fits). */
    C.placeCard = (c, size) => { const g = c.props.mag, i = c.props.shapes[0], r = seen({ x: +c.props.x || 0, y: +c.props.y || 0, w: i.w, h: i.h }, c.start + Math.min(1, c.duration / 2)), q = C.cardFor(r, size === "fit" ? 0 : g.scale / r.k, g); Object.assign(g, { x: q.x, y: q.y, auto: true }, size === "fit" ? { scale: r3(q.s * r.k) } : {}); return q; };
    /** What each effect is made of. r = its area in px from the middle of the frame: { x, y (centre), w, h }. */
    /** Selecting on a card: the way is as long as the enlarged words, so it takes longer than on the small ones. */
    C.cardTime = (c, m) => { const s = c.props.sel, i = c.props.shapes[0], k = +m.props.mag.scale || 2; if (s && s.time == null) s.time = SEL.plan({ ...c, duration: 60, props: { ...c.props, shapes: [{ ...i, w: i.w * k, h: i.h * k }] } }, doc().width, doc().height).draw; return c; };
    const KIND = {
      zoom: (r, o) => ({ kind: "null", name: "Zoom", props: { zoom: { ...C.zoomOf(r), ...(o.amount ? { scale: r3(lim(+o.amount, 1.05, 8)) } : {}), in: o.in ?? .8, out: o.out ?? .7 } } }),
      spotlight: (r, o) => ({ kind: "shape", name: "Spotlight", props: { x: Math.round(r.x), y: Math.round(r.y), spot: { dark: o.dark ?? .55, soft: o.soft ?? 6 }, shapes: clean([{ type: o.round ? "ellipse" : "rect", w: r.w, h: r.h, radius: o.radius ?? Math.min(16, r.h / 2), fill: "#ffffff" }]) }, ...fade(.3, .25) }),
      highlight: (r, o) => ({ kind: "shape", name: "Highlight", props: { x: Math.round(r.x), y: Math.round(r.y), nq: "highlight", shapes: clean([{ type: o.round === true ? "ellipse" : "rect", w: r.w, h: r.h, ...(o.round === true ? {} : { radius: o.radius ?? Math.min(22, r.h / 2) }), fill: "none", stroke: o.color || X.color(), strokeWidth: o.width || 5 }]), line: LINE.clean(o.line) }, ...fade(0, .2) }),
      /** Text that gets selected (select.js): r = the box around it, o.sel = how, with the lines of text that were found in it. */
      select: (r, o) => { const sel = SEL.clean(o.sel); return { kind: "shape", name: "Select text", props: { x: Math.round(r.x), y: Math.round(r.y), nq: "select", sel, shapes: clean([{ type: "rect", w: Math.max(4, Math.round(r.w)), h: Math.max(4, Math.round(r.h)), fill: "none" }]) }, ...fade(0, .25) }; },
      /** A shape drawn by hand: r = its middle, o.pen = what was drawn (line.js). */
      pen: (r, o) => { const pen = LINE.cleanPen(o.pen), c = { kind: "shape", name: LINE.PENS[pen.kind], props: { x: r3(r.x), y: r3(r.y), nq: "pen", pen, shapes: [{ stroke: o.color || X.color(), strokeWidth: o.width || 6, fill: o.fill && pen.closed ? o.fill : "none", lineCap: "round", lineJoin: "round", ...(o.dash ? { dash: o.dash } : {}) }], line: LINE.clean({ time: .7, ...o.line }) }, ...fade(0, .2) }; return LINE.redo(c); },
      magnify: (r, o, t, dur) => { const v = seen(r, t + Math.min(1, dur / 2)), note = o.text ? { note: { text: String(o.text).slice(0, 400), ...(o.side ? { side: o.side } : {}), ...(o.size ? { size: +o.size } : {}) } } : {}, q = C.cardFor(v, o.amount ? +o.amount / v.k : 0, note); return { kind: "shape", name: "Magnifier", props: { x: Math.round(r.x), y: Math.round(r.y), mag: { x: q.x, y: q.y, scale: r3(q.s * v.k), auto: true, dark: o.dark ?? .5, color: o.color || X.color(), in: o.in ?? .42, out: o.out ?? .2, beam: true, ...note }, shapes: clean([{ type: "rect", w: r.w, h: r.h, radius: Math.min(14, r.h / 2), fill: "#ffffff" }]) } }; },
      blur: (r, o) => ({ kind: "adjust", name: "Blur", props: { nq: "blur", blur: o.strength ?? 14, masks: [{ shape: "rect", x: r3(.5 + r.x / doc().width), y: r3(.5 + r.y / doc().height), w: r3(r.w / doc().width), h: r3(r.h / doc().height), feather: 6 }] } }),
      click: (r, o) => ({ kind: "shape", name: "Click", props: { x: Math.round(r.x), y: Math.round(r.y), nq: "click", shapes: clean([ring(o.color || X.color())]) } }),
      text: (r, o) => { const s = TEXTS[o.style] || TEXTS.label, own = s.props(doc().height), p = { text: o.text || s.text, textShadow: 0, ...own, ...(o.color ? { color: o.color } : {}), ...(o.size ? { fontSize: +o.size } : {}), ...(r ? { x: Math.round(r.x), y: Math.round(r.y) } : {}) }; return { kind: "text", name: s.name, props: p, ...fade(own.textAnim ? 0 : .25, .2) }; },
    };
    /* graphics: ready-made ones (gfx.js) and your own HTML */
    const bounds = (w, h) => clean([{ type: "rect", w: Math.max(4, Math.round(w)), h: Math.max(4, Math.round(h)), fill: "none" }]), sizeOf = (g) => X.gfxSize ? X.gfxSize(g) : GFX.sizeOf(g, doc().width, doc().height);
    KIND.graphic = (r, o) => { const g = GFX.clean({ ...C.gfxTheme(), ...o.gfx }), z = sizeOf(g), s = o.scale || 1, q = GFX.placeAt(o.place || GFX.KINDS[g.kind].at, z.w * s, z.h * s, doc().width, doc().height); return { kind: "shape", name: GFX.KINDS[g.kind].name, props: { x: Math.round(o.x ?? q.x), y: Math.round(o.y ?? q.y), ...(o.scale ? { scale: r3(o.scale) } : {}), gfx: g, shapes: bounds(z.w, z.h) } }; };
    KIND.html = (r, o) => { const u = Math.min(doc().width, doc().height) / 1080, w = o.html.w || Math.round(doc().width / u), h = o.html.h || Math.round(doc().height / u), s = o.scale || 1, q = GFX.placeAt(o.place || "middle", w * s * u, h * s * u, doc().width, doc().height); return { kind: "shape", name: o.name || "Own graphic", props: { x: Math.round(o.x ?? q.x), y: Math.round(o.y ?? q.y), ...(o.scale ? { scale: r3(o.scale) } : {}), html: { ...o.html, w, h }, shapes: bounds(w * u, h * u) } }; };
    const THEME = ["look", "accentC", "tintC", "textC", "backC", "glass", "font"];
    /** The look of this video's graphics: a new one gets the colours of the last one, so they all belong together. */
    C.gfxTheme = (but) => { const l = doc().clips.filter((c) => c !== but && c.props?.gfx).slice(-1)[0], t = l ? l.props.gfx : X.gfxTheme ? X.gfxTheme() : null; return t ? Object.fromEntries(THEME.filter((k) => t[k] != null).map((k) => [k, t[k]])) : {}; }; C.THEME = THEME;
    C.gfxCues = (c) => c.linkGroup ? doc().clips.filter((x) => x.kind === "audio" && x.linkGroup === c.linkGroup && x.props?.cue) : [];
    /** The soft sound of a highlight, a drawing or a selection: props.snd = { off, name (one of the starter sounds, or "m:" + a media id), vol (1 = as soft as it comes) }. */
    C.sndClean = (s) => { s = s && typeof s === "object" ? s : {}; return { ...(s.off === true ? { off: true } : {}), ...(typeof s.name === "string" && s.name ? { name: s.name.slice(0, 80) } : {}), ...(s.vol != null && Number.isFinite(+s.vol) ? { vol: r3(lim(+s.vol, 0, 5)) } : {}) }; };
    C.cuesOf = (c) => {
      if (c.props.gfx) { const g = GFX.clean(c.props.gfx); return GFX.cues(g, c.duration).map((q) => ({ ...q, vol: q.vol * g.vol })); } const s = c.props.snd || {}; if (s.off) return [];
      const l = c.props.sel ? SEL.cues(c, doc().width, doc().height) : c.props.snd && SND[typeOf(c)] ? [{ t: 0, name: SND[typeOf(c)][0], vol: SND[typeOf(c)][1] }] : []; return l.map((q, i) => ({ ...q, name: !i && s.name || q.name, vol: Math.min(1, q.vol * (s.vol ?? 1)) }));
    };
    /** Put a graphic's sounds where its moments are now (find(name) = that sound in the media list; without it they are taken off). They are linked to it, so they move with it. */
    C.gfxSounds = function (c, find) {
      const old = C.gfxCues(c); if (old.length) doc().clips = doc().clips.filter((x) => !old.includes(x)); if (!find) { if (c.linkGroup && !doc().clips.some((x) => x !== c && x.linkGroup === c.linkGroup)) delete c.linkGroup; return 0; }
      const list = C.cuesOf(c).map((q) => [q, find(q.name)]).filter((x) => x[1]); if (!list.length) { if (c.linkGroup && !doc().clips.some((x) => x !== c && x.linkGroup === c.linkGroup)) delete c.linkGroup; return 0; } c.linkGroup ||= "lg_" + X.uid(); for (const [q, m] of list) { const s = C.sound(m, c.start + q.t, r3(q.vol)); s.linkGroup = c.linkGroup; s.props.cue = true; if (end(s) > end(c)) { s.duration = r3(Math.max(.1, end(c) - s.start)); s.transitionOut = { type: "fade", duration: r3(Math.min(.25, s.duration / 2)) }; } } return list.length;
    };
    C.build = (type, r, start, dur, o = {}) => { const k = KIND[type](r, o, start, dur), many = LINE.PAINT.all(o.paint); if (many) k.props.paint = many; if (o.snd && SND[type]) k.props.snd = C.sndClean(o.snd); return { id: "c_" + X.uid(), mediaId: null, kind: k.kind, track: "V2", start: r3(start), in: 0, duration: r3(dur), name: k.name, props: { ...X.defaults(), ...k.props }, ...(k.transitionIn ? { transitionIn: k.transitionIn } : {}), ...(k.transitionOut ? { transitionOut: k.transitionOut } : {}) }; };
    C.put = (type, c, track) => { c.track = track || C.laneFor(type, c.start, c.duration); doc().clips.push(c); return c; };
    /** How long a zoom at t would last by itself: up to where the next one starts. Over another zoom (inside) it ends with that one at the latest; that one is never changed. */
    C.zoomRoom = (t, dur) => { const zs = doc().clips.filter(isZoom).sort((a, b) => a.start - b.start), inside = zs.filter((c) => t > c.start - .05 && t < end(c) - .05).pop(), next = zs.find((c) => c.start > t + .05); if (inside && end(inside) - t > 1.2) dur = Math.min(dur, end(inside) - t); if (next && next.start - t > 1) dur = Math.min(dur, next.start - t); return { dur: r3(dur), inside }; };
    C.sound = (m, at, vol) => { const d = m.duration || .1, c = { id: "c_" + X.uid(), mediaId: m.id, kind: "audio", track: C.audioLane(at, d), start: r3(at), in: 0, duration: d, name: (m.name || "Sound").replace(/\.\w+$/, ""), props: { ...X.defaults(), volume: vol } }; doc().clips.push(c); return c; };
    /** The clip a freeze at t would hold: the picture on the lowest lane there. */
    C.under = (t) => doc().clips.filter((c) => (c.kind === "video" || c.kind === "image") && c.disabled !== true && X.trackOn(c.track) && t >= c.start - 1e-6 && t < end(c) - 1e-6).sort((a, b) => laneNo(a.track) - laneNo(b.track))[0] || null;
    /** Hold one frame of video clip b for sec seconds (im = that frame as a picture); what follows moves along, effects over it stretch. */
    C.freeze = function (b, t, sec, im) {
      const mt = E.mediaTimeAt(b, t), stay = (c) => X.locked(c) || X.trackLocked(c.track), linked = b.linkGroup ? doc().clips.filter((x) => x !== b && x.linkGroup === b.linkGroup) : []; if (t > b.start + .02 && t < end(b) - .02) X.split(t, [b, ...linked]);
      for (const c of doc().clips) { if (stay(c)) continue; if (c.start >= t - .02) c.start = r3(c.start + sec); else if (end(c) > t + .02 && c.kind !== "audio" && c.kind !== "video") c.duration = r3(c.duration + sec); }
      const p = JSON.parse(JSON.stringify(b.props)); if (p.cursor) p.cursor.at = r3(mt); delete p.nqAuto; delete p.nqMarks; const c = { id: "c_" + X.uid(), mediaId: im.id, kind: "image", track: b.track, start: r3(t), in: 0, duration: sec, name: "Freeze", props: { ...p, volume: 1, speed: 1 }, ...(b.parent ? { parent: b.parent } : {}) }; doc().clips.push(c); return c;
    };
    /** A pause (a frame that stands) gets another length: what follows moves along, effects that lie over all of it stretch. */
    C.hold = function (c, sec) { sec = r3(lim(+sec || .1, .1, 600)); const old = end(c), d = sec - c.duration; if (!d) return; for (const x of doc().clips) { if (x === c || X.locked(x) || X.trackLocked(x.track)) continue; if (x.start >= old - .02) x.start = r3(x.start + d); else if (x.start < c.start + .02 && end(x) > old - .02 && x.kind !== "audio" && x.kind !== "video") x.duration = r3(Math.max(.1, x.duration + d)); } c.duration = sec; };
    /** New speed: the clip gets shorter or longer and what follows moves along. Effects over it begin and end on the same moment of the
        video as before; sounds, rings and texts only move. */
    C.speed = function (c, v) {
      v = lim(+v || 1, .1, 8); const from = c.start, old = end(c), k = E.clipSpeed(c) / v, add = c.duration * (k - 1), group = new Set([c, ...(c.linkGroup ? doc().clips.filter((x) => x.linkGroup === c.linkGroup) : [])]), at = (t) => t >= old - .02 ? t + add : t > from + .02 ? from + (t - from) * k : t;
      for (const x of doc().clips) {
        if (group.has(x) || X.locked(x) || X.trackLocked(x.track)) continue; const s = x.start, e = end(x), t = typeOf(x), n = r3(at(s)); x.start = n;
        if (e > from + .02 && s < old - .02 && !["video", "audio", "image", "click", "comp"].includes(t)) x.duration = t === "text" ? r3(Math.max(at(e) - n, Math.min(x.duration, 1.5))) : r3(Math.max(.2, at(e) - n));
      }
      for (const x of group) { x.props.speed = v; x.duration = r3(x.duration * k); if (x !== c) x.start = r3(from + (x.start - from) * k); for (const l of Object.values(x.keyframes || {})) for (const q of l) q.t = r3(q.t * k); }
    };
    /** Only a to b of that video at its own speed. Gives back that piece, or null when it is too short. */
    C.speedPart = function (c, a, b, v) {
      a = Math.max(a, c.start); b = Math.min(b, end(c)); if (b - a < .1) return null; const mine = (t) => doc().clips.find((x) => x.kind === c.kind && x.mediaId === c.mediaId && x.track === c.track && t > x.start - .001 && t < end(x) - .001), whole = (x) => [x, ...(x.linkGroup ? doc().clips.filter((y) => y !== x && y.linkGroup === x.linkGroup) : [])];
      for (const t of [a, b]) { const x = mine(t); if (x && t > x.start + .04 && t < end(x) - .04) X.split(t, whole(x)); }
      const mid = mine((a + b) / 2); if (!mid) return null; C.speed(mid, v); return mid;
    };
    /** Clips over a part that was taken out (a to b): gone, shorter or moved up. rest = [id, start, end] from before. Music runs on. */
    C.closeHole = function (rest, a, b) {
      const drop = (x) => doc().clips.splice(doc().clips.indexOf(x), 1); for (const [id, s, e] of rest) {
        const x = doc().clips.find((c) => c.id === id); if (!x || e <= a + .001) continue; if (s >= b - .001) { x.start = r3(s - (b - a)); continue; } const music = x.kind === "audio" && !x.props.auto; if (s >= a - .001 && e <= b + .001) { if (!music) drop(x); else x.start = r3(a); continue; } if (music) { if (s >= a) x.start = r3(a); continue; }
        if (s < a) x.duration = r3(e > b ? e - s - (b - a) : a - s); else { x.start = r3(a); x.duration = r3(e - b); if (x.kind === "audio") x.in = r3(x.in + (b - s) * E.clipSpeed(x)); } if (x.duration < .12) { drop(x); continue; }
        const m = x.props.auto; if (m) { const v = doc().clips.find((q) => q.kind === "video" && q.mediaId === m.v && x.start >= q.start - .001 && x.start < end(q)); m.s = x.start; m.d = x.duration; if (v) { m.t = r3(E.mediaTimeAt(v, x.start)); m.sp = E.clipSpeed(v); } }
      }
    };
    /** Take a to b out of the video on V1; what follows closes up, effects over it get shorter or go. Gives back how long that was. */
    C.cutOut = function (a, b) {
      const all = () => doc().clips, linked = (c) => c.linkGroup ? all().filter((x) => x !== c && x.linkGroup === c.linkGroup) : [], main = (a, b) => all().filter((c) => c.track === "V1" && c.start < b - .02 && end(c) > a + .02), stay = (x) => X.locked(x) || X.trackLocked(x.track); a = Math.max(0, a); b = Math.min(b, Math.max(0, ...all().filter((c) => c.track === "V1").map(end))); if (b - a < .05) return 0;
      for (const t of [a, b]) { const cs = main(t - .05, t + .05).filter((c) => t > c.start + .03 && t < end(c) - .03).flatMap((c) => [c, ...linked(c)]).filter((c) => t > c.start + .001 && t < end(c) - .001); if (cs.length) X.split(t, cs); }
      const gone = new Set(main(a, b).filter((c) => c.start >= a - .03 && end(c) <= b + .03).flatMap((c) => [c, ...linked(c)]).map((c) => c.id)), own = all().filter((x) => !gone.has(x.id) && (x.track === "V1" || linked(x).some((y) => y.track === "V1"))), rest = all().filter((x) => !gone.has(x.id) && !own.includes(x) && !stay(x)).map((x) => [x.id, x.start, end(x)]);
      doc().clips = all().filter((x) => !gone.has(x.id)); for (const x of own) if (x.start >= b - .03 && !stay(x)) x.start = r3(Math.max(0, x.start - (b - a))); C.closeHole(rest, a, b); return b - a;
    };
    return C;
  }

  /** X for a plain project document (agents). */
  function forDoc(d, uid, color) {
    const tracks = () => (Array.isArray(d.tracks) && d.tracks.length ? d.tracks : (d.tracks = E.DEFAULT_TRACKS.map((t) => ({ ...t })))), edit = () => E.forDoc(d, { uid });
    return { doc: () => d, uid, defaults: () => ({}), color: () => color || COLOR, lanes: (kind) => tracks().filter((t) => t.kind === kind).map((t) => t.id), trackLocked: (id) => (d.lockedTracks || []).includes(id), trackOn: (id) => !(d.disabledTracks || []).includes(id), locked: (c) => c.locked === true, split: (t, cs) => { const after = LINE.halves(d), r = edit().splitAt(t, cs); after(); return r; },
      addLane(kind) { const p = kind === "video" ? "V" : "A", ns = tracks().filter((t) => t.kind === kind).map((t) => laneNo(t.id)), n = Math.max(0, ...ns) + 1; if (ns.length >= 16) return null; const t = { id: p + n, kind }; if (kind === "video") d.tracks.unshift(t); else d.tracks.push(t); return t.id; } };
  }
  const api = { GFX, LINE, SEL, onSpot, magHost, make, forDoc, placeOf, view, typeOf, isZoom, TEXTS, AI, ring, COLOR }; if (node) module.exports = api; else root.NuqtaClips = api;
})(typeof window === "undefined" ? globalThis : window);

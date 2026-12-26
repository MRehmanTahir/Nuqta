/* Auto effects: from the recorded clicks, mouse and key times to zooms, highlights and sounds. Plain rules, no AI.
   plan() decides (it knows nothing about the page, so it can be tested alone); NQ.auto puts the result on the timeline
   as ordinary clips and leaves alone whatever the user changed, moved or deleted by hand. */
"use strict";
(function (root) {
  const lim = (v, a, b) => Math.min(b, Math.max(a, v)), r3 = (v) => +(+v).toFixed(3);
  const BASE = { zoom: true, amount: 1.6, left: true, pace: "calm", move: .9, hl: true, look: "mix", secs: 1.8, anim: "once", color: "#ffc53d", paint: null, click: true, clickSound: "click-soft", clickVol: .35, typing: true, typeVol: .3, after: true };
  const STYLES = {
    calm: { name: "Calm", sub: "Few slow zooms that stay in place", o: { zoom: true, amount: 1.6, left: true, pace: "calm", hl: true, look: "mix", secs: 1.8, click: true, typing: true } },
    close: { name: "Close-up", sub: "Goes in closer and follows the work", o: { zoom: true, amount: 2.2, left: false, pace: "lively", hl: true, look: "mix", secs: 1.5, click: true, typing: true } },
    sound: { name: "Sounds only", sub: "Click and typing sounds, picture untouched", o: { zoom: false, hl: false, click: true, typing: true } },
  };
  const join = (a, b) => ({ l: Math.min(a.l, b.l), t: Math.min(a.t, b.t), r: Math.max(a.r, b.r), b: Math.max(a.b, b.b) }), area = (r) => Math.max(0, r.r - r.l) * Math.max(0, r.b - r.t);
  const overlap = (a, b) => { const i = area({ l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b) }); return i / (area(a) + area(b) - i || 1); };

  /** run: one uncut stretch, all times on the timeline and all places in px from the middle of the frame.
      { a, b, ev: [{ id, t, type, x, y, box, on, right, drag, since, radius, opened }], moves: [[t, x, y]] } */
  function plan(run, W, H, opts) {
    const o = { ...BASE, ...opts }, IN = lim(+o.move || .9, .2, 2.5), OUT = r3(IN * .7 / .9), U = Math.min(W, H) / 1080, calm = o.pace !== "lively", HOLD = calm ? 3 : 1.8, GAP = calm ? 3.5 : 1.4, out = [], ev = [...run.ev].sort((p, q) => p.t - q.t), mv = run.moves || [];
    const idx = (t) => { let a = 0, b = mv.length - 1; if (b < 0 || mv[0][0] > t) return -1; while (a < b) { const m = (a + b + 1) >> 1; if (mv[m][0] <= t) a = m; else b = m - 1; } return a; };
    const small = (r) => r.r - r.l < W * .7 && r.b - r.t < H * .6, spot = (e) => e.box && small(e.box) ? e.box : { l: e.x - 60 * U, r: e.x + 60 * U, t: e.y - 36 * U, b: e.y + 36 * U };
    /** When the mouse came to rest where the click was. */
    const arrive = (e) => { let i = idx(e.t), t = e.t; if (i < 0) return e.t - .5; while (i >= 0 && Math.hypot(mv[i][1] - e.x, mv[i][2] - e.y) < 14 * U) { t = mv[i][0]; i--; } return Math.max(t, e.t - 6); };
    /** The nearest view that shows r whole, with room around it. */
    const view = (r) => {
      const m = 46 * U, w = r.r - r.l + 2 * m, h = r.b - r.t + 2 * m; let s = Math.min(o.amount, H / h, W / w), x; if (o.left) { s = Math.min(s, W / Math.max(1, r.r + m + W / 2)); x = -W / 2 + W / s / 2; } else x = (r.l + r.r) / 2;
      s = Math.max(1, s); const mx = W / 2 * (1 - 1 / s), my = H / 2 * (1 - 1 / s); return { s, x: lim(x, -mx, mx), y: lim((r.t + r.b) / 2, -my, my) };
    };
    const shows = (v, r, pad = 0) => r.l >= v.x - W / v.s / 2 - pad && r.r <= v.x + W / v.s / 2 + pad && r.t >= v.y - H / v.s / 2 - pad && r.b <= v.y + H / v.s / 2 + pad;
    /** The first moment after t when the mouse goes out of the view and stays out. */
    const leaves = (v, t) => { let from = null; for (let i = Math.max(0, idx(t)); i < mv.length; i++) { const [q, x, y] = mv[i]; if (q < t) continue; const inside = shows(v, { l: x, r: x, t: y, b: y }, 4); if (inside) { if (from != null && q - from > .6) return from; from = null; } else if (from == null) from = q; } return from; };

    /* 1. where the work happens: stops of the mouse and stretches of typing, joined into areas */
    const stops = []; let field = null, burst = null;
    for (const e of ev) {
      if (e.type === "click") { const r = e.drag ? join(spot(e), { l: e.drag[0], r: e.drag[0], t: e.drag[1], b: e.drag[1] }) : spot(e); field = e.opened == null && !e.right ? r : null; burst = null; stops.push({ t0: arrive(e), t1: e.t, r, e, open: e.opened != null || !!e.change && !shows(view(r), e.change, 40 * U) }); }
      else if (e.type === "key" || e.type === "paste") { if (burst && e.t - burst.last < 1.5) { burst.last = e.t; burst.t1 = e.t + .5; } else if (field) { burst = { t0: e.t - .4, t1: e.t + .5, last: e.t, r: field, id: e.id }; stops.push(burst); } }
    }
    const areas = []; for (const s of stops) { const a = areas[areas.length - 1]; if (a && !a.open && s.t0 - a.t1 < (calm ? 15 : 8)) { const u = join(a.r, s.r), v = view(u).s; if (v >= 1.2 && v >= Math.min(view(a.r).s, view(s.r).s) * (calm ? .7 : .85)) { a.r = u; a.t1 = s.t1; a.open = s.open; a.stops.push(s); continue; } } areas.push({ t0: s.t0, t1: s.t1, r: { ...s.r }, open: s.open, stops: [s] }); }

    /* 2. zooms: in when the mouse has stopped, then hold; the next area is reached by gliding; back out only to show something else */
    let zooms = []; if (o.zoom) {
      const list = areas.map((a) => ({ a, v: view(a.r), on: true })); for (const z of list) if (z.v.s < 1.2) z.on = false;
      for (let round = 0, again = true; again && round < 40; round++) {
        again = false; const live = list.filter((z) => z.on); zooms = [];
        for (let i = 0; i < live.length && !again; i++) {
          const z = live[i], n = live[i + 1], prev = zooms[zooms.length - 1]; let start = Math.max(run.a, z.a.t0), end, cut = false, glide = false;
          if (prev) { if (prev.glide) start = prev.end; else if (start - prev.end < GAP) start = prev.end + (calm ? 2 : 1); }
          if (z.a.open) end = Math.min(run.b, z.a.t1 + .05 + OUT);
          else { const lv = leaves(z.v, z.a.t1); end = lv == null ? run.b : Math.min(run.b, lv + .35); cut = lv == null || end >= run.b - .02; const far = ev.find((e) => e.type === "click" && e.t > z.a.t1 + .001 && e.t < end && !shows(z.v, spot(e), 8)); if (far) { const q = Math.max(z.a.t1 + (z.a.stops[z.a.stops.length - 1].e ? .25 : -.4) + OUT, Math.min(far.t - .25, (lv ?? 1e9) + .35)); if (q < end) { end = q; cut = false; } } if (n && list.indexOf(n) === list.indexOf(z) + 1 && n.a.t0 - end < GAP) { end = Math.max(start + .1, n.a.t0); glide = true; cut = false; } }
          if (end - start < (glide || cut ? Math.min(HOLD, 2) : HOLD)) { z.on = false; again = true; break; } zooms.push({ z, start, end, glide, cut, v: z.v });
        }
      }
      for (const q of zooms) out.push({ kind: "zoom", k: "zm@" + (q.z.a.stops[0].e?.id ?? q.z.a.stops[0].id), start: r3(q.start), dur: r3(r3(q.end) - r3(q.start)), zoom: { x: +q.v.x.toFixed(1), y: +q.v.y.toFixed(1), scale: r3(q.v.s), in: IN, out: q.cut ? .02 : OUT } });
    }

    /* 3. the button lights up before it is clicked and is dark again when the click opens something */
    if (o.hl) {
      let seen = [], n = 0; for (let i = 0; i < ev.length; i++) {
        const e = ev[i]; if (e.type !== "click" || !e.box || e.right || e.drag) continue; const b = e.box, w = b.r - b.l, h = b.b - b.t; if (w > W * .6 || h > H * .42 || w < 6 * U || h < 6 * U) continue;
        if (seen.some((q) => e.t - q.t < 10 && overlap(q.b, b) > .6)) continue;
        const p = ev[i - 1]; let from = Math.max(run.a, e.t - o.secs, e.since == null ? e.t - 1.2 : e.t - e.since); if (p) from = Math.max(from, p.t + (p.type === "click" ? (p.opened ?? 0) + .35 : .25));
        for (const z of zooms) if (e.t > z.start && from < z.end && !shows(z.v, b)) from = Math.max(from, z.end - .1); const len = e.t + .04 - from; if (len < .7) continue;
        const big = h > 120 * U || w * h > 90000 * U * U, light = o.look === "spot" || (o.look === "mix" && len >= 1.2 && (big || n % 4 === 3)); n++; seen.push({ t: e.t, b }); seen = seen.slice(-4);
        const pad = (light ? 10 : 8) * U, bw = Math.min(W, w + 2 * pad), bh = Math.min(H, h + 2 * pad), rad = Math.min(bh / 2, (e.radius ?? Math.min(e.on === "hyperlink" ? 6 * U : 9 * U, h / 2)) + pad);
        out.push({ kind: light ? "spotlight" : "highlight", k: "hl@" + e.id, start: r3(from), dur: r3(len), x: r3((b.l + b.r) / 2), y: r3((b.t + b.b) / 2), w: r3(bw), h: r3(bh), radius: r3(rad) });
      }
    }

    /* 4. sounds: every click its own soft tap, typing only while letters appear */
    for (const e of ev) if (e.type === "click") { if (o.click) out.push({ kind: "click", k: "ck@" + e.id, start: r3(e.t) }); if (run.rings) out.push({ kind: "ring", k: "rg@" + e.id, start: r3(Math.max(run.a, e.t - .1)), x: r3(e.x), y: r3(e.y) }); }
    if (o.typing) { let q = null; const end = () => { if (q) out.push({ kind: "typing", k: "ty@" + q.id, start: r3(Math.max(run.a, q.a - .1)), dur: r3(Math.min(run.b, q.b + .22) - Math.max(run.a, q.a - .1)) }); }; for (const e of ev) if (e.type === "key" || e.type === "paste") { if (q && e.t - q.b < .9) q.b = e.t; else { end(); q = { id: e.id, a: e.t, b: e.t }; } } end(); }
    return out;
  }
  const node = typeof module !== "undefined", NC = node ? require("./clips.js") : root.NuqtaClips, E = node ? require("../fablecut/edit-ops.js") : root.FableCutEdit, M = node ? require("../fablecut/motion.js") : root.FableCutMotion, Line = node ? require("./line.js") : root.NuqtaLine;
  /** The line of an automatic highlight: whatever it does, it is done well before the click. */
  const lineFor = (anim, d) => anim === "round" ? { anim, turns: 2, time: r3(Math.min(.9, d * .38)) } : anim === "magic" ? { anim, turns: 1, time: r3(Math.min(1.2, d * .6)) } : anim === "beat" ? { anim, turns: 2, time: r3(Math.min(.7, d * .35)) } : anim === "dash" || anim === "still" ? { anim } : { anim: "once", time: r3(Math.min(.45, d * .4)) };
  const { mediaTimeAt, clipSpeed, hasSpeedRamp } = E, end = (c) => c.start + c.duration, ident = (mt) => (+mt).toFixed(2), outAt = (c) => mediaTimeAt(c, end(c));
  /** Media time → timeline time inside one clip. */
  function when(c, mt) { if (!hasSpeedRamp(c)) return c.start + (mt - c.in) / clipSpeed(c); let a = c.start, b = end(c); for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (mediaTimeAt(c, m) < mt) a = m; else b = m; } return (a + b) / 2; }
  /** One recording's facts: its saved mouse file, the clicks marked by hand, and what the picture says about each click (scan). */
  async function facts(d, marks, media, scan) {
    const ev = [...(d?.events || []), ...(marks || []).map((q) => ({ ...q, type: "click", on: "mark" }))].filter((e) => Number.isFinite(e.t)).sort((a, b) => a.t - b.t).map((e) => ({ ...e })), clicks = ev.filter((e) => e.type === "click"); let read = true;
    if (clicks.length) try { const s = await scan(clicks.map((e) => ({ t: e.t, box: e.box || null }))); clicks.forEach((e, i) => Object.assign(e, s[i] && { since: s[i].since, radius: s[i].radius, opened: s[i].opened, change: s[i].change })); } catch { read = false; }
    return { w: d?.w || media.width, h: d?.h || media.height, ev, moves: d?.moves || [], src: d ? true : null, read, keys: ev.some((e) => e.type !== "click" && e.type !== "scroll") };
  }
  /** Which facts a video clip uses: same file and same marked clicks. */
  const keyOf = (c) => c.mediaId + JSON.stringify(c.props.nqMarks || 0);

  /** The same work on any project document: the open page, or a file an agent edits. X and C: see clips.js. */
  function core(X, C) {
    const doc = X.doc;
    /** The videos auto effects can read: recorded here, or with clicks marked by hand. */
    const videos = () => doc().clips.filter((c) => c.kind === "video" && c.disabled !== true && (c.props?.cursor?.src || c.props?.nqMarks?.length)).sort((a, b) => a.start - b.start), made = () => doc().clips.filter((c) => c.props?.auto);
    /** Uncut stretches: neighbours on the timeline that also follow each other in the recording (a freeze between them is fine). */
    function runsOf(cs, F) {
      const out = []; for (const c of cs) {
        const f = F.get(c.id), P = C.placeOf(c, c.start, f.w, f.h), moving = c.keyframes && ["x", "y", "scale", "rotation"].some((k) => c.keyframes[k]?.length), sp = clipSpeed(c), a = c.in, b = outAt(c); let run = out[out.length - 1]; const p = run?.last;
        const linked = p && p.mediaId === c.mediaId && Math.abs(outAt(p) - a) < .06 && (c.start - end(p) < .06 || doc().clips.some((x) => x.track === c.track && x.kind === "image" && x.start < c.start && end(x) > end(p) + .02)); if (!linked) { run = { a: c.start, b: 0, ev: [], moves: [], clips: [], f, rings: !f.src }; out.push(run); } run.b = end(c); run.last = c; run.clips.push(c);
        for (const e of f.ev) { if (e.t < a - .001 || e.t >= b) continue; const t = when(c, e.t), n = { id: ident(e.t), t, type: e.type }; if (e.type === "click") { const Q = moving ? C.placeOf(c, t, f.w, f.h) : P, q = Q.to(e.x, e.y); Object.assign(n, { x: q[0], y: q[1], on: e.on, right: e.right, radius: e.radius == null ? null : e.radius * Q.k, since: e.since == null ? null : e.since / sp, opened: e.opened == null ? null : e.opened / sp }); const rect = (q) => { const u = Q.to(q[0], q[1]), v = Q.to(q[0] + q[2], q[1] + q[3]); return { l: Math.min(u[0], v[0]), t: Math.min(u[1], v[1]), r: Math.max(u[0], v[0]), b: Math.max(u[1], v[1]) }; }; if (e.box) n.box = rect(e.box); if (e.change) n.change = rect(e.change); if (e.drag) n.drag = Q.to(e.drag[0], e.drag[1]); } run.ev.push(n); }
        for (const q of f.moves) { if (q[0] < a || q[0] >= b) continue; const t = when(c, q[0]), z = (moving ? C.placeOf(c, t, f.w, f.h) : P).to(q[1], q[2]); run.moves.push([t, z[0], z[1]]); }
      } return out;
    }
    /** The part of an effect a user would change; if it still reads the same, the effect is ours to renew. */
    const R = (v, n = 1) => v == null ? "" : typeof v === "number" ? Math.round(v * 10 ** n) / 10 ** n : v, mark = (c) => { const p = c.props, s = p.shapes?.[0], z = p.zoom, q = p.spot; return JSON.stringify([c.kind, c.disabled === true, R(p.x), R(p.y), R(+p.scale || 1, 3), R(+p.rotation || 0), R(p.opacity ?? 1, 2), z && [R(z.x), R(z.y), R(z.scale, 2), R(z.in, 2), R(z.out, 2)], q && [R(q.dark, 2), R(q.soft)], s && [s.type, R(s.w), R(s.h), R(s.radius || 0), s.stroke || "", R(s.strokeWidth || 0), s.fill || "", s.dash ? 1 : 0, s.keys ? 1 : 0], c.kind === "audio" && [R(p.volume, 2), c.mediaId], ...(p.line ? [[p.line.anim, p.line.turns, R(p.line.time, 2), p.line.head, p.line.dot || ""]] : [])]).replace(/"/g, ""); };   // no quote marks: the editor takes them out of a project it loads
    /** Changed, resized or moved by hand? Moving along with the video (after a cut or a new speed) does not count. */
    const touched = (c, vids) => { const a = c.props.auto; if (String(a.m).replace(/"/g, "") !== mark(c) || X.locked(c) || X.trackLocked(c.track)) return true; const near = (x, y) => Math.abs(x - y) < .06; const v = vids.find((q) => q.mediaId === a.v && a.t >= q.in - .06 && a.t <= outAt(q) + .06), k = v ? a.sp / clipSpeed(v) : 1; return !(near(c.duration, a.d) || near(c.duration, a.d * k)) || !(near(c.start, a.s) || (v && near(c.start, when(v, a.t)))); };
    /** Is the moment of this effect still in the video, or was that part cut out? */
    const inside = (k, vids) => { const t = +k.slice(k.lastIndexOf("@") + 1); return vids.some((q) => k.startsWith(q.mediaId) && t >= q.in - .01 && t < outAt(q)); };
    /** How many effects are the user's own way now: changed, moved or deleted. */
    const changed = () => { const vids = videos(), mine = made(), have = new Set(mine.map((c) => c.props.auto.v + c.props.auto.k)), off = new Set(); for (const c of vids) for (const k of [...(c.props.nqAuto?.off || []), ...(c.props.nqAuto?.made || [])]) if (!have.has(k) && inside(k, vids)) off.add(k); return mine.filter((c) => touched(c, vids)).length + off.size; };
    /** Put the effects on the timeline. facts: Map of keyOf(clip) → facts; tap / typed(mediaId): the sounds as media entries. */
    function renew(F0, o, { fresh = false, tap = null, typed = () => null } = {}) {
      const vids = videos().filter((c) => F0.has(keyOf(c))), F = new Map(vids.map((c) => [c.id, F0.get(keyOf(c))])); if (!vids.length) return { none: true };
      const all = new Set(videos().map((c) => c.mediaId)), known = new Set(vids.map((c) => c.mediaId)), old = made().filter((c) => known.has(c.props.auto.v) || !all.has(c.props.auto.v)), kept = fresh ? [] : old.filter((c) => touched(c, vids)), have = new Set(old.map((c) => c.props.auto.v + c.props.auto.k)), off = new Set(); if (!fresh) for (const c of vids) { const q = c.props.nqAuto || {}; for (const k of q.off || []) off.add(k); for (const k of q.made || []) if (!have.has(k) && inside(k, vids)) off.add(k); }
      const mine = doc().clips.filter((c) => !old.includes(c) || kept.includes(c)), going = old.filter((c) => !kept.includes(c)), gone = new Set(going.map((c) => c.id)), sameId = new Map(going.map((c) => [c.props.auto.v + c.props.auto.k, c.id])); doc().clips = doc().clips.filter((c) => !gone.has(c.id));
      const n = { zoom: 0, highlight: 0, spotlight: 0, click: 0, typing: 0, ring: 0 }, placed = new Map(vids.map((c) => [c.mediaId, new Set()])), W = doc().width, H = doc().height, U = Math.min(W, H) / 1080, lit = ["highlight", "spotlight"];
      for (const run of runsOf(vids, F)) for (const e of plan(run, W, H, o)) {
        const v = run.clips[0].mediaId, k = v + e.k; if (off.has(k)) continue; const kind = e.kind;
        if (kept.some((c) => c.props.auto.v + c.props.auto.k === k)) { placed.get(v).add(k); continue; }
        if ((kind === "zoom" || lit.includes(kind)) && mine.some((c) => (kind === "zoom" ? NC.typeOf(c) === "zoom" : lit.includes(NC.typeOf(c))) && c.start < e.start + e.dur - .05 && e.start < end(c) - .05)) continue;   // the user's own effect wins
        const at = run.clips.find((c) => e.start < end(c) - .001) || run.last, mt = mediaTimeAt(at, e.start); let c, p;
        if (kind === "click" || kind === "typing") {
          const m = kind === "click" ? tap : typed(v); if (!m) continue; const d = kind === "click" ? r3(Math.min(m.duration || .1, .5)) : e.dur;
          c = { id: "c_" + X.uid(), mediaId: m.id, kind: "audio", track: C.audioLane(e.start, d, kind === "click" ? 1 : 2), start: e.start, in: kind === "click" ? 0 : r3(mt), duration: d, name: kind === "click" ? "Click sound" : "Typing", props: { ...X.defaults(), volume: kind === "click" ? o.clickVol : o.typeVol } }; p = c.props; if (kind === "typing") p.speed = clipSpeed(at); doc().clips.push(c);
        } else {
          const type = kind === "ring" ? "click" : kind; c = C.build(type, { x: e.x, y: e.y, w: e.w || 1, h: e.h || 1 }, e.start, kind === "ring" ? .34 : e.dur, { radius: e.radius, color: o.color, ...(kind === "highlight" || kind === "ring" ? { paint: { stroke: o.paint } } : {}) }); p = c.props;
          if (kind === "zoom") p.zoom = e.zoom; else { p.x = e.x; p.y = e.y; }
          if (kind === "highlight") { p.shapes = M.normalizeShapes([{ type: "rect", w: e.w, h: e.h, radius: e.radius, fill: "none", stroke: o.color, strokeWidth: r3(5 * U) }]); p.line = Line.clean(lineFor(o.anim, e.dur)); c.transitionOut = { type: "fade", duration: .12 }; }
          if (kind === "spotlight") c.transitionOut = { type: "fade", duration: .12 };   // dark again fast: the click opens something
          C.put(type, c);
        }
        if (sameId.has(k)) { c.id = sameId.get(k); sameId.delete(k); }   // the same effect renewed keeps its name: it stays selected, and only real changes count as changes
        p.auto = { k: e.k, v, s: c.start, t: r3(mt), d: c.duration, sp: clipSpeed(at) }; p.auto.m = mark(c); n[kind]++; placed.get(v).add(k);
      }
      for (const c of vids) c.props.nqAuto = { made: [...placed.get(c.mediaId)], off: [...off].filter((k) => k.startsWith(c.mediaId)) };
      return { ...n, kept: kept.length, off: off.size, read: vids.every((c) => F.get(c.id).read) };
    }
    /** Take all of it off again, also what was changed by hand. */
    function remove() { const ids = new Set(made().map((c) => c.id)); if (ids.size) { doc().clips = doc().clips.filter((c) => !ids.has(c.id)); for (const c of doc().clips) if (c.props?.nqAuto) delete c.props.nqAuto; } return ids.size; }
    return { videos, made, changed, runs: (F0) => { const vids = videos().filter((c) => F0.has(keyOf(c))); return runsOf(vids, new Map(vids.map((c) => [c.id, F0.get(keyOf(c))]))); }, renew, remove };
  }
  const words = (r) => { const w = (n, one, many) => n ? `${n} ${n === 1 ? one : many}` : null, l = [w(r.zoom, "zoom", "zooms"), w(r.highlight + r.spotlight, "highlight", "highlights"), w(r.click, "click sound", "click sounds"), w(r.typing, "typing sound", "typing sounds")].filter(Boolean); return l.length ? l.length === 1 ? l[0] : l.slice(0, -1).join(", ") + " and " + l[l.length - 1] : ""; };
  if (node) { module.exports = { plan, when, BASE, STYLES, facts, keyOf, core, words }; return; }

  /* ── on the page ── */
  const NQ = root.NQ, post = (u, b) => fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.status); return j; });
  const load = () => { try { return { ...BASE, ...JSON.parse(localStorage.getItem("nq-auto") || "{}") }; } catch { return { ...BASE }; } }, save = (o) => { try { localStorage.setItem("nq-auto", JSON.stringify(o)); } catch { } }, K = core(NQ.X, NQ.C);
  const A = NQ.auto = { plan, BASE, STYLES, words, get: load, set: (o) => { const n = { ...load(), ...o }; save(n); return n; }, busy: false, last: null, videos: K.videos, made: K.made, changed: K.changed, placeOf: NQ.C.placeOf };
  /** The saved clicks and typing of every recording on the timeline. */
  async function read(F, track = new Map()) { for (const c of A.videos()) { const key = keyOf(c); if (F.has(key)) continue; const m = getMedia(c.mediaId), src = c.props.cursor?.src; let d = null; if (src) { const e = NQ.track(src); await e.wait; d = e.data; } F.set(key, await facts(d, c.props.nqMarks, m, async (clicks) => (await post("/api/lite/scan", { src: m.src, clicks })).clicks)); if (d) track.set(c.mediaId, { src, keys: F.get(key).keys }); } return F; }
  /** The same, where each one is on the timeline now. */
  A.runs = async () => K.runs(await read(new Map()));
  /** Work it out and put it on the timeline, as one undo step. */
  A.apply = async function ({ fresh = false } = {}) {
    if (A.busy) { A.queued = true; return null; } A.busy = true;
    try {
      const o = load(), gen = runtime.projectGen, F = new Map(), track = new Map();
      await read(F, track);
      if (!F.size) return { none: true };
      const add = [], soundFor = async (src, name) => project.media.find((x) => x.src === src) || add.find((x) => x.src === src) || await (async () => { const m = { id: "m_" + uid(), name, kind: "audio", src, folderId: null }; await loadMediaMetadata(m); add.push(m); return m; })();
      const tap = o.click ? await soundFor(`/library/sfx/starter/${o.clickSound}.mp3`, o.clickSound + ".mp3").catch(() => null) : null, typed = new Map(); if (o.typing) for (const [v, q] of track) if (q.keys) try { const j = await post("/api/lite/typing", { src: q.src }); if (j.src) typed.set(v, await soundFor(j.src, j.name)); } catch { }
      if (gen !== runtime.projectGen) return null; if (state.playing) pause();
      // from here on nothing waits, so an edit made meanwhile is seen and kept
      const snap = undoSnapshot(), r = K.renew(F, o, { fresh, tap, typed: (v) => typed.get(v) }); if (r.none) return r; pushUndo(snap); for (const m of add) if (!project.media.some((x) => x.src === m.src)) { project.media.push(m); ensureWave(m); }
      renderBin(); scheduleSave(); NQ.redraw(); return A.last = r;
    } finally { A.busy = false; if (A.queued) { A.queued = false; setTimeout(() => A.apply().then(() => A.onDone?.())); } }
  };
  A.remove = function () { const snap = undoSnapshot(), n = K.remove(); if (!n) return 0; pushUndo(snap); A.last = null; scheduleSave(); NQ.redraw(); return n; };
})(typeof window === "undefined" ? globalThis : window);

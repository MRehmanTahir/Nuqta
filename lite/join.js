/* Transitions between two clips that touch. The second clip carries `props.join = { own: its id, type, dur }`; nothing moves on the
   timeline and the sound stays as it is. While it runs, the last picture of the first clip stands still under (or beside) the second
   one: for a video that is one exact frame, made by the server (the same as Pause). Split, copied or moved away from its neighbour, a
   clip simply shows no transition. */
"use strict";
(() => {
  const NQ = window.NQ, { el, F, PANES, card, change, note, get, put, rail, IC } = NQ.ui, r3 = (v) => Math.round(v * 1000) / 1000, lim = (v, a, b) => Math.max(a, Math.min(b, v)), PIC = { video: 1, image: 1, svg: 1, comp: 1 };
  // name, how the two pictures share the time, the look (applyTransition in the base)
  const T = {
    mix: ["Mix", "over", "fade"], left: ["Push left", "push", "slide-left"], right: ["Push right", "push", "slide-right"], up: ["Push up", "push", "slide-up"], down: ["Push down", "push", "slide-down"],
    flip: ["Flip", "half", "flip-x"], flipup: ["Flip up", "half", "flip-y"], zoom: ["Zoom", "thru", "cross-zoom"], whip: ["Whip", "whip", "slide-left"], blur: ["Blur", "thru", "blur"], wipe: ["Wipe", "over", "wipe-right"], circle: ["Circle", "over", "iris"], doors: ["Doors", "over", "barn-door"],
    clock: ["Clock", "over", "clock"], blinds: ["Blinds", "over", "blinds"], slant: ["Slant", "over", "wipe-diagonal"], spin: ["Spin", "thru", "zoom-spin"], glitch: ["Glitch", "thru", "glitch"], black: ["Through black", "half", "dip-black"], white: ["Through white", "half", "dip-white"],
  };
  const inout = (u) => u < .5 ? 4 * u * u * u : 1 - Math.pow(2 - 2 * u, 3) / 2, out3 = (u) => 1 - Math.pow(1 - u, 3), in2 = (u) => u * u;
  /** Changes how a picture stands at moment u (0 to 1) of the transition. `first`: the one that leaves. s = the camera's size. */
  function pose(p, type, u, first, W, H, s = 1) {
    const [, how, look] = T[type] || T.mix, dir = first ? 1 : -1, vol = p.volume, op = p.opacity ?? 1;
    if (how === "over") { if (!first) applyTransition(p, look, 1 - (look === "fade" ? u * u * (3 - 2 * u) : inout(u)), W, H, dir); }
    else if (how === "push" || how === "whip") { const e = how === "whip" ? (u < .5 ? 8 * u ** 4 : 1 - 8 * (1 - u) ** 4) : inout(u); applyTransition(p, look, first ? e : 1 - e, (W / s + W) / 2, (H / s + H) / 2, dir); if (how === "whip") p.blur = (+p.blur || 0) + 14 * Math.sin(Math.PI * u) * W / 1920; }
    else if (how === "half") { if (first ? u >= .5 : u < .5) p.opacity = 0; else applyTransition(p, look, first ? in2(2 * u) : 1 - out3(2 * u - 1), W, H, dir); }
    else { applyTransition(p, look, first ? in2(u) : 1 - inout(u), W, H, dir); if (first) p.opacity = op * (1 - lim((u - .5) / .4, 0, 1)); if (type === "blur" && p.blur) p.blur *= W / 1920; }
    p.volume = vol; return p;
  }
  const J = NQ.join = { T }, near = .03;
  J.of = (c) => { const j = c.props?.join; return j && T[j.type] && (j.own == null || j.own === c.id) ? j : null; };
  /** The picture that ends where this one starts, in the same lane. */
  J.before = (c) => PIC[c.kind] ? project.clips.find((x) => x !== c && x.track === c.track && PIC[x.kind] && !x.disabled && Math.abs(clipEnd(x) - c.start) < near) || null : null;
  J.cuts = (from = -1, to = 1e9, own = false) => { const ends = new Map(); for (const c of project.clips) if (PIC[c.kind] && !c.disabled) ends.set(c.track + Math.round(clipEnd(c) / near), c); const cut = (c) => PIC[c.kind] && !c.disabled && c.start > near && [-1, 0, 1].some((d) => ends.has(c.track + (Math.round(c.start / near) + d))) && !!J.before(c), main = !own && project.clips.some((c) => c.track === "V1" && cut(c)); return project.clips.filter((c) => c.start > from && c.start < to && (own ? J.of(c) : c.track === "V1" || J.of(c) || !main) && cut(c)).sort((a, b) => a.start - b.start); };   // the main video's lane, and others only when they have one
  const long = (c, j) => Math.min(+j.dur || .6, c.duration, 3);
  /** Is the transition into c running at t? Then its moment, 0 to 1. */
  const at = (c, t) => { const j = c.props?.join && J.of(c); if (!j) return null; const d = long(c, j), u = (t - c.start) / d; return u >= 0 && u < 1 ? { j, u } : null; };

  /* ── the last picture of the first clip ── */
  const stills = new Map(); let line = Promise.resolve();
  const wantOf = (a) => { const m = getMedia(a.mediaId), t = Math.max(0, Math.min(mediaTimeAt(a, clipEnd(a) - .5 / (project.fps || 30)), (m?.duration || 1e9) - .06)); return m && { src: m.src, t: r3(t), key: m.src + "@" + t.toFixed(3) }; };
  function still(a) {
    const w = wantOf(a); if (!w) return null; let s = stills.get(w.key); if (s) return s; s = { img: null, t: w.t }; if (stills.size > 120) stills.delete(stills.keys().next().value); stills.set(w.key, s);
    s.wait = line = line.then(async () => { try { const j = await NQ.ui.post("/api/lite/still", { src: w.src, t: w.t }), im = new Image(); im.src = j.src; await im.decode(); s.img = im; if (!state.playing && !state.exporting) noteActivity(); } catch (e) { s.bad = String(e); setTimeout(() => stills.delete(w.key), 8000); } }); return s;
  }
  const all = () => project.clips.map((c) => J.of(c) && J.before(c)).filter((a) => a && a.kind === "video");
  const ready0 = NQ.ready; NQ.ready = async function () { await ready0(); await Promise.all(all().map((a) => still(a)?.wait)); };
  setInterval(() => { if (state.connected && !state.playing && !state.gesture && !document.hidden && !state.exporting) for (const a of all().slice(0, 80)) still(a); }, 1200);

  /* ── drawing ── */
  let ghost = null; const ev0 = evalProps; evalProps = function (c, t) {
    if (ghost && c === ghost.c) return pose(ev0(c, t), ghost.type, ghost.u, true, els.preview.width, els.preview.height, NQ.view(t)?.s || 1); const p = ev0(c, t); if (!c.props?.join || NQ.camHidden?.()) return p; const n = at(c, t); return n && J.before(c) ? pose(p, n.j.type, n.u, false, els.preview.width, els.preview.height, NQ.view(t)?.s || 1) : p;
  };
  const draw0 = drawClip; drawClip = function (c, W, H, t, asMatte = false) {
    const n = !asMatte && !ghost && c.props?.join && at(c, t), a = n && J.before(c); if (!a) return draw0(c, W, H, t, asMatte);
    const end = clipEnd(a) - .5 / (project.fps || 30), g = { ...a, props: { ...a.props, join: null }, transitionIn: undefined, transitionOut: undefined, nqGone: true }; let aux = null, old; let ok = true;
    if (a.kind === "video") { const s = still(a); if (s?.img) { aux = runtime.mediaAux.get(a.mediaId); if (!aux) runtime.mediaAux.set(a.mediaId, aux = {}); old = aux.img; aux.img = s.img; g.id = a.id + "~"; g.kind = "image"; if (g.props.cursor) g.props.cursor = { ...g.props.cursor, at: s.t }; } else { const e = runtime.clipEls.get(a.id); ok = !!e && Math.abs(e.currentTime - (s?.t ?? 0)) < .2; } }
    if (ok) { ghost = { c: g, type: n.j.type, u: n.u }; try { draw0(g, W, H, end); } finally { ghost = null; if (aux) aux.img = old; } } return draw0(c, W, H, t, asMatte);
  };

  /* ── changing it ── */
  const all1 = (cs, type, dur) => { for (const c of cs) { const a = J.before(c); if (!a) continue; const d = dur || J.of(c)?.dur || get("joinDur", .6); c.props.join = { own: c.id, type, dur: r3(Math.min(d, c.duration)) }; delete c.transitionIn; delete a.transitionOut; } };
  const locked = (c) => isClipLocked(c) || isTrackLocked(c.track); let picked = null, watch = 0; const cut = () => { const c = picked && getClip(picked); return c && J.before(c) ? c : null; };
  J.nearest = (t) => { const l = J.cuts(), v1 = l.filter((c) => c.track === "V1"); return (v1.length ? v1 : l).sort((a, b) => Math.abs(a.start - t) - Math.abs(b.start - t))[0] || null; };
  /** Plays the moment around the transition once, so it is seen right away. */
  function show(c) { const me = ++watch, e = c.start + long(c, J.of(c) || {}) + .5; if (state.playing) pause(); setTime(Math.max(0, r3(c.start - .5))); play(); const go = () => { if (me !== watch || !state.playing) return; if (state.time >= e || state.time < c.start - 1) { pause(); return; } requestAnimationFrame(go); }; setTimeout(go, 200); }
  J.put = function (c, type) { if (!c) { toast("A transition goes between two clips that touch. Split the video or add a second one first."); return; } if (locked(c)) { toastLocked(); return; } change(() => all1([c], type)); put("join", type); picked = c.id; const a = J.before(c), s = a?.kind === "video" && still(a); draw(); Promise.resolve(s?.wait).then(() => { if (picked === c.id && !state.gesture) show(c); }); return c; };
  J.off = (cs) => { change(() => { for (const c of cs) delete c.props.join; }); draw(); };
  const draw = () => { if (NQ.ui.tab() === "focus") NQ.ui.paneDraw(); NQ.redraw(); };
  J.open = function (c) { c ||= cut() || J.nearest(state.time); picked = c?.id || null; NQ.ui.openSub("cut"); NQ.redraw(); seen(); };
  const seen = () => setTimeout(() => marks.find((m) => m.nqId === picked)?.scrollIntoView({ block: "nearest", inline: "nearest" }), 120);

  /* ── the small pictures: the same drawing, on two colours ── */
  function tile(g, type, u) {
    const W = g.canvas.width, H = g.canvas.height, was = ctx2d; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = "none"; g.fillStyle = "#0b0c0e"; g.fillRect(0, 0, W, H);
    for (const first of [true, false]) {
      const p = pose({ x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, volume: 1, blur: 0, brightness: 100 }, type, u, first, W, H); if (p.opacity <= .01) continue; g.save(); g.beginPath();
      if (p._wipe) { if (p._wipeDir === "right") g.rect(W * p._wipe, 0, W, H); else g.rect(0, 0, W * (1 - p._wipe), H); g.clip(); } if (p._iris != null) { g.beginPath(); g.arc(W / 2, H / 2, Math.max(.01, 1 - p._iris) * Math.hypot(W, H) * .55, 0, 7); g.clip(); }
      if (p._shapes) { ctx2d = g; try { for (const [s, k] of p._shapes) clipTransitionShape(s, k, W, H); } finally { ctx2d = was; } }
      g.globalAlpha = lim(p.opacity, 0, 1); const f = []; if (p.blur > .5) f.push(`blur(${(type === "whip" ? p.blur * 5 : p.blur * 3).toFixed(1)}px)`); if (p.brightness !== 100) f.push(`brightness(${Math.max(0, p.brightness)}%)`); g.filter = f.join(" ") || "none";
      g.translate(W / 2 + p.x, H / 2 + p.y); g.rotate(p.rotation * Math.PI / 180); g.scale(p.scale * Math.max(.001, p._sx ?? 1), p.scale * Math.max(.001, p._sy ?? 1)); const L = g.createLinearGradient(-W / 2, -H / 2, W / 2, H / 2); L.addColorStop(0, first ? "#5a6478" : "#ffd36b"); L.addColorStop(1, first ? "#39404e" : "#f0a92b"); g.fillStyle = L; g.fillRect(-W / 2, -H / 2, W, H);
      g.fillStyle = first ? "#ffffff30" : "#17181b40"; g.beginPath(); if (first) g.roundRect(-W * .3, -H * .22, W * .34, H * .44, 5); else g.arc(W * .1, 0, H * .24, 0, 7); g.fill(); g.filter = "none"; if (p._whiteMix) { g.fillStyle = `rgba(255,255,255,${p._whiteMix})`; g.fillRect(-W / 2, -H / 2, W, H); } g.restore();
    }
  }
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), REST = { black: .36, white: .36, flip: .3, flipup: .3 };
  function tileOf(type, on) {
    const cv = el("canvas", { width: "152", height: "86" }), g = cv.getContext("2d"), rest = REST[type] || .45; tile(g, type, rest); let run = 0; const stop = () => { run = 0; tile(g, type, rest); }, go = () => { if (run || calm.matches) return; const me = run = performance.now(); const f = (n) => { if (run !== me || !cv.isConnected) return; tile(g, type, lim(((n - me) % 1500) / 900, 0, .999)); requestAnimationFrame(f); }; requestAnimationFrame(f); };
    return el("button", { type: "button", class: "nq-card nq-cutc" + (on ? " on" : ""), "data-drop": "cut:" + type, "aria-pressed": String(!!on), onpointerenter: go, onpointerleave: stop, onfocus: go, onblur: stop, onclick: () => J.put(cut() || J.nearest(state.time), type) }, cv, el("b", {}, T[type][0]));
  }
  J.pane = function (back) {
    const l = J.cuts(); if (!cut()) picked = J.nearest(state.time)?.id || null; const c = cut(), a = c && J.before(c), j = c && J.of(c), n = l.findIndex((x) => x === c), name = (x) => (x.name || getMedia(x.mediaId)?.name || "clip").replace(/\.[a-z0-9]{2,4}$/i, ""), go = (d) => { const x = l[lim(n + d, 0, l.length - 1)]; picked = x.id; setTime(r3(x.start)); ensurePlayheadVisible(); draw(); seen(); };
    if (!c) return [back, el("h2", {}, "Transitions"), note("A transition goes between two clips that touch. Split the video, or put a second one behind it.")];
    return [back, el("h2", {}, "Transitions"),
      el("div", { class: "nq-g nq-cutw" }, el("div", { class: "nq-cutn" }, el("button", { type: "button", "aria-label": "Cut before this one", disabled: n <= 0, onclick: () => go(-1) }, "‹"), el("span", {}, el("b", {}, `Cut ${n + 1} of ${l.length}`), el("small", {}, fmt(c.start).slice(0, 8))), el("button", { type: "button", "aria-label": "Next cut", disabled: n >= l.length - 1, onclick: () => go(1) }, "›")), el("small", { title: `${name(a)} → ${name(c)}` }, `${name(a)} → ${name(c)}`),
        j && F.range("How long", long(c, j), .2, Math.min(2, Math.max(.3, c.duration)), .05, (v) => { const x = getClip(c.id); if (x?.props.join) x.props.join.dur = r3(v); put("joinDur", r3(v)); }, (v) => (+v).toFixed(2) + " s"),
        j && el("div", { class: "nq-row2" }, F.btn("Play it", () => show(c)), F.btn("Remove", () => J.off([c]), "danger"))),
      el("div", { class: "nq-cutg" }, Object.keys(T).map((k) => tileOf(k, j?.type === k))),
      j ? F.btn("Add a soft whoosh", () => NQ.sound("swoosh-airy", r3(c.start), .35)) : note("Click one, or drag it onto a cut on the timeline."), j && l.length > 1 && F.btn("Use it on every cut", () => { const free = l.filter((x) => x.track === c.track && !locked(x)); change(() => all1(free, j.type, j.dur)); draw(); toast(`${T[j.type][0]} is on ${free.length} cuts now. Undo takes it back.`); })];
  };
  IC.cut = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3.500 6v12L11 12zM20.500 6v12L13 12z"/></svg>';
  const drop0 = NQ.dropCard; NQ.dropCard = function (what, ...a) { if (what === "effect:cut") return J.open(); if (what.startsWith("cut:")) return J.put(J.nearest(state.time), what.slice(4)); return drop0(what, ...a); };

  /* ── on the timeline: a mark on each cut that has one; with the panel open, a plus on the others ── */
  let marks = [], sig = ""; const rb0 = rebuildClips; rebuildClips = function (...a) { const r = rb0(...a); if (!document.body.classList.contains("nq-view")) pins(); return r; };
  function pins() {
    const open = NQ.ui.sub() === "cut" && NQ.ui.tab() === "focus", [a0, b0] = NQROWS.range(), l = J.cuts(a0, b0, !open), now = l.map((c) => [c.id, c.start, c.track, J.of(c)?.type, c.id === picked]).join() + state.pps + open; if (now === sig && marks.every((m) => m.isConnected)) { for (const m of marks) seat(m); return; } sig = now; for (const m of marks) m.remove();
    marks = l.map((c) => { const j = J.of(c), m = el("button", { type: "button", class: "nq-cut" + (j ? " has" : "") + (open && c.id === picked ? " on" : ""), "data-track": c.track, title: j ? T[j.type][0] + " transition. Click to change it" : "Put a transition here", "aria-label": (j ? T[j.type][0] + " transition at " : "Put a transition at ") + c.start.toFixed(1) + " seconds", onpointerdown: (e) => e.stopPropagation(), onclick: (e) => { e.stopPropagation(); if (open && !j) { picked = c.id; setTime(r3(c.start)); draw(); } else J.open(c); }, html: j ? IC.cut : IC.plus }); m.nqAt = c.start; m.nqId = c.id; seat(m); els.tracksContent.append(m); return m; });
  }
  const seat = (m) => { const r = els.tracks.querySelector(`[data-track="${m.dataset.track}"]`); if (!r) { m.style.display = "none"; return; } Object.assign(m.style, { display: "", left: m.nqAt * state.pps + "px", top: r.offsetTop + r.offsetHeight / 2 + "px" }); };
  const save0 = scheduleSave; scheduleSave = function (...a) { for (const c of project.clips) { const j = c.props?.join; if (j && j.own == null) j.own = c.id; } return save0(...a); };
})();

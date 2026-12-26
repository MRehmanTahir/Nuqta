/* The magnifier: a part of the picture comes up as a large card, with a soft beam from the spot it shows and the rest darker.
   The card is drawn from the recording itself at the size it is shown, so small text stays as sharp as the recording allows.
   Highlights and click rings that lie on the enlarged spot are drawn inside the card only. Preview and export share this. */
"use strict";
(() => {
  const NQ = window.NQ, C = NQ.C, lim = (v, a, b) => Math.min(b, Math.max(a, v)), r3 = (v) => +(+v).toFixed(3), ease = (k) => (k = lim(k, 0, 1), k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const isMag = NQ.isMag = (c) => !!c?.props?.mag && c.kind === "shape", inside = (r, x, y, m = 0) => x >= r.x - m && x <= r.x + r.w + m && y >= r.y - m && y <= r.y + r.h + m;

  /** One magnifier at time t, in px of the canvas: src = the spot it enlarges, end = where its card stands, card = where it is right now, pic and picEnd = the enlarged picture in it (the rest of the card is free space for a message), s = how visible. */
  NQ.magAt = function (c, t = state.time) {
    const W = project.width, H = project.height, g = c.props.mag, it = (shapeItemsAt(c, t) || [])[0]; if (!it || !(it.w > 0) || !(it.h > 0)) return null;
    const p = evalProps(c, t), m = layerScreenMatrix(c, p, W, H, t), own = +p.scale || 1, k = Math.hypot(m.a, m.b) * own, o = m.transformPoint(new DOMPoint((it.x || 0) * own, (it.y || 0) * own)), U = Math.min(W, H) / 1080, edge = 9 * U, far = 20 * U;
    let fit = Math.min(lim(+g.scale || 2, .5, 12), (W - 2 * (far + edge)) / it.w, (H - 2 * (far + edge)) / it.h), room = C.magRoom(g, it.w * fit, it.h * fit); for (let i = 0; i < 2 && room.some((v) => v); i++) { const f = Math.max(.3, Math.min(fit, (W - 2 * (far + edge) - room[0] - room[2]) / it.w, (H - 2 * (far + edge) - room[1] - room[3]) / it.h)); if (f >= fit - 1e-6) break; fit = f; room = C.magRoom(g, it.w * fit, it.h * fit); }
    const w = it.w * fit + room[0] + room[2], h = it.h * fit + room[1] + room[3], mx = W / 2 - w / 2 - far - edge, my = H / 2 - h / 2 - far - edge;
    const end = { x: W / 2 + lim(+g.x || 0, -mx, mx) - w / 2, y: H / 2 + lim(+g.y || 0, -my, my) - h / 2, w, h }, picEnd = { x: end.x + room[0], y: end.y + room[1], w: it.w * fit, h: it.h * fit }, pic = {}, src = { x: o.x - it.w * k / 2, y: o.y - it.h * k / 2, w: it.w * k, h: it.h * k, r: Math.min(+it.radius || 0, it.w / 2, it.h / 2) * k };
    const tin = lim(+g.in || .42, .03, c.duration * .5), tout = lim(+g.out || .2, .03, c.duration * .5), a = t - c.start, q = ease(a / tin), s = ease(a / Math.min(tin, .24)) * ease((clipEnd(c) - t) / tout) * lim(+p.opacity, 0, 1), card = {};
    for (const n of ["x", "y", "w", "h"]) { card[n] = src[n] + (end[n] - src[n]) * q; pic[n] = src[n] + (picEnd[n] - src[n]) * q; } const v = NQ.lens ? null : NQ.view(t), sx = o.x - W / 2, sy = o.y - H / 2;
    return { c, src, end, card, pic, picEnd, room, q, s, fit, U, edge, scene: v ? { x: sx / v.s + v.x, y: sy / v.s + v.y } : { x: sx, y: sy }, w: it.w, h: it.h };
  };
  const live = (t) => project.clips.filter((c) => isMag(c) && c.disabled !== true && isTrackEnabled(c.track) && activeAt(c, t));
  /** The magnifier that shows this highlight or click ring inside its card. */
  NQ.magOver = function (c, t = state.time) {
    if (c.props?.sel) { const m = C.magHost(c, project.clips, isTrackEnabled); return m && activeAt(m, t) ? m : null; } if (c.props?.nq !== "highlight" && c.props?.nq !== "click") return null; const s = c.props.shapes?.[0]; if (!s) return null;
    return live(t).find((m) => { const i = m.props.shapes?.[0]; return i && C.onSpot(c, m); }) || null;
  };
  /** How much the other dimming (spotlights) steps back while a magnifier is there. */
  NQ.magDim = (t) => Math.max(0, ...live(t).map((m) => NQ.magAt(m, t)?.s || 0));

  /* ── drawing ── */
  const box = (g, r, rad) => { g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, Math.max(0, Math.min(rad, r.w / 2, r.h / 2))); };
  /** The picture below the magnifier, seen through a lens on that spot. Lines keep their thickness. */
  function lens(c, a, W, H, t) {
    const cv = maskCtx("nqLens", W, H); cv.setTransform(1, 0, 0, 1, 0, 0); cv.globalAlpha = 1; cv.globalCompositeOperation = "source-over"; cv.filter = "none"; cv.fillStyle = project.background || "#000"; cv.fillRect(0, 0, W, H); cv.imageSmoothingEnabled = true; cv.imageSmoothingQuality = "high";
    const hold = [ctx2d, runtime.adjSource, NQ.lens, runtime.sampling], list = visibleClipsAt(t), mattes = matteTracksAt(list), marks = []; ctx2d = cv; runtime.adjSource = cv.canvas; NQ.lens = { s: a.fit, x: a.scene.x, y: a.scene.y }; runtime.sampling = true;
    try {
      for (const x of list) { if (x.props?.sel && NQ.magOver(x, t)) continue; if (NQ.magOver(x, t) === c) { marks.push(x); continue; } if (x === c || x.kind === "text" || x.kind === "null" || x.props?.spot || x.props?.nq === "highlight" || x.props?.nq === "click" || isMag(x) || mattes.has(x.track) || NQ.pinned(x)) continue; drawClip(x, W, H, t); }
      if (a.q > .6) for (const x of marks) { const k = x.props.nq === "click" ? { ...x, props: { ...x.props, scale: (+x.props.scale || 1) * 1.2 / a.fit } } : { ...x, props: { ...x.props, shapes: x.props.shapes.map((i) => ({ ...i, strokeWidth: (+i.strokeWidth || 0) / a.fit, ...(i.dash ? { dash: i.dash.map((d) => d / a.fit) } : {}) })) } }; drawClip(k, W, H, t); }
    } finally { [ctx2d, runtime.adjSource, NQ.lens, runtime.sampling] = hold; } return cv.canvas;
  }
  /** The free part of the card: the largest of the four sides, in px of the frame. */
  const free = (a) => { const [l, t, r, b] = a.room, e = a.end, all = [{ x: e.x, y: e.y + e.h - b, w: e.w, h: b, k: 3 }, { x: e.x, y: e.y, w: e.w, h: t, k: 1 }, { x: e.x + e.w - r, y: e.y, w: r, h: e.h, k: 2 }, { x: e.x, y: e.y, w: l, h: e.h, k: 0 }]; return all.sort((p, q) => q.w * q.h - p.w * p.h)[0]; };
  const lum = (h) => { const n = parseInt(String(h).slice(1, 7), 16); return ((n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) / 255; };
  /** The message, word by word broken into lines that fit; *stars* give a word the colour of the outline. */
  function lines(g, text, wide) { const out = []; for (const row of text.split("\n")) { let line = [], w = 0; const sp = g.measureText(" ").width; for (const q of row.split(/\s+/).filter(Boolean)) { const k = g.measureText(q.replace(/\*/g, "")).width; if (line.length && w + sp + k > wide) { out.push({ line, w }); line = []; w = 0; } line.push([q, k]); w += (line.length > 1 ? sp : 0) + k; } out.push({ line, w }); } return out; }
  function words(g, a, o, s) {
    const n = o.note, text = String(n?.text || "").trim(), z = free(a), U = a.U; if (!text || z.w < 20 || z.h < 12) return; const k = ease((a.q - .55) / .45); if (k <= .004) return; const pad = Math.min(30 * U, z.w * .12, z.h * .25), ink = n.color || (lum(o.card || "#fffdf8") > .55 ? "#14161a" : "#ffffff"), hot = o.color || "#ffc53d"; let f = (+n.size || 40) * U, L = [];
    if (typeof ensureFont === "function") ensureFont("Inter"); g.save(); g.textBaseline = "alphabetic"; for (let i = 0; i < 14; i++) { g.font = `650 ${f}px Inter, "Segoe UI", sans-serif`; L = lines(g, text, z.w - 2 * pad); if (L.length * f * 1.28 <= z.h - pad * .9 && Math.max(...L.map((q) => q.w)) <= z.w - 2 * pad + 1) break; f *= .92; }   // too much for the space: smaller letters
    const x0 = a.card.x + (z.x - a.end.x) * a.card.w / a.end.w, y0 = a.card.y + (z.y - a.end.y) * a.card.h / a.end.h, high = L.length * f * 1.28, sp = g.measureText(" ").width; g.globalAlpha = s * k; box(g, { x: a.card.x, y: a.card.y, w: a.card.w, h: a.card.h }, 8 * U); g.clip(); let on = false;
    L.forEach(({ line, w }, i) => { let x = n.align === "left" ? x0 + pad : n.align === "right" ? x0 + z.w - pad - w : x0 + (z.w - w) / 2; const y = y0 + (z.h - high) / 2 + i * f * 1.28 + f * .98 + (1 - k) * f * .25; for (const [q, wq] of line) { if (q.startsWith("*")) on = true; g.fillStyle = on ? (Math.abs(lum(hot) - lum(o.card || "#fffdf8")) < .25 ? "#c98a00" : hot) : ink; g.fillText(q.replace(/\*/g, ""), x, y); if (/\*[.,!?:;]*$/.test(q) && q.length > 1) on = false; x += wq + sp; } }); g.restore();
  }
  NQ.magFree = free;
  function draw(c, W, H, t) {
    const a = NQ.magAt(c, t); if (!a || a.s < .004) return; const PT = window.NuqtaLine.PAINT, many = PT.clean(c.props.paint?.color), back = PT.clean(c.props.paint?.card), o = back ? { ...c.props.mag, card: PT.mean(back) } : c.props.mag, { U, card: r, src, s, edge } = a, col = many ? many.c[0] : o.color || "#ffc53d", pic = lens(c, a, W, H, t);
    NQ.dim(W, H, s * lim(o.dark ?? .5, 0, 1), "#000", 5 * U, (g) => { box(g, src, src.r); g.fill(); });
    const g = ctx2d; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.filter = "none"; g.globalCompositeOperation = "source-over"; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; const out = { x: r.x - edge, y: r.y - edge, w: r.w + 2 * edge, h: r.h + 2 * edge }, rad = o.round ?? 22, R = Math.min(rad * U * Math.min(1, r.h / (60 * U)), out.h / 2);
    if (o.beam !== false && a.q > .35) {   // a soft beam from the spot to the card, only when there is room between them
      const S = [src.x, src.y, src.x + src.w, src.y + src.h], D = [out.x, out.y, out.x + out.w, out.y + out.h], room = { down: D[1] - S[3], up: S[1] - D[3], right: D[0] - S[2], left: S[0] - D[2] }, side = Object.keys(room).sort((x, y) => room[y] - room[x])[0], n = Math.min(20 * U, out.w / 4, out.h / 4);
      if (room[side] > 10 * U) { const P = side === "down" || side === "up" ? ((ya, yb) => [[S[0], ya], [S[2], ya], [D[2] - n, yb], [D[0] + n, yb]])(side === "down" ? S[3] : S[1], side === "down" ? D[1] : D[3]) : ((xa, xb) => [[xa, S[1]], [xa, S[3]], [xb, D[3] - n], [xb, D[1] + n]])(side === "right" ? S[2] : S[0], side === "right" ? D[0] : D[2]); g.globalAlpha = .26 * s * lim((a.q - .35) / .4, 0, 1); g.fillStyle = "#fff6d6"; g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill(); }
    }
    g.globalAlpha = s; g.shadowColor = "rgba(0,0,0,.46)"; g.shadowBlur = 52 * U; g.shadowOffsetY = 14 * U; box(g, out, R); g.fillStyle = back ? PT.brush(g, back, out, t - c.start) : o.card || "#fffdf8"; g.fill(); g.shadowColor = "transparent"; g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.save(); box(g, r, Math.max(2 * U, R - edge * .9)); g.clip(); { const e = a.picEnd, z = a.pic; if (a.room.some((v) => v > 1)) { box(g, z, Math.min(10 * U, Math.max(2 * U, R - edge * .9))); g.clip(); } g.drawImage(pic, W / 2 - e.w / 2, H / 2 - e.h / 2, e.w, e.h, z.x, z.y, z.w, z.h); } g.restore(); if (a.room.some((v) => v > 1)) words(g, a, o, s);
    if (o.line !== false) { box(g, out, R); g.strokeStyle = many ? PT.brush(g, many, out, t - c.start) : col; g.lineWidth = 3.5 * U; g.shadowColor = col; g.shadowBlur = 16 * U; g.stroke(); g.shadowBlur = 0; g.shadowColor = "transparent"; g.stroke(); } g.restore();
    // text that gets selected on the card, with its character: on top of it, in the size of the enlarged words
    for (const x of visibleClipsAt(t)) if (x.props?.sel && NQ.magOver(x, t) === c) { NQ.onCard = a; try { drawClip(x, W, H, t); } finally { NQ.onCard = null; } }
  }
  const cut0 = drawClip; drawClip = function (c, W, H, t, asMatte = false) { if (!asMatte) { if (isMag(c)) { if (!NQ.lens) draw(c, W, H, t); return; } if (!NQ.lens && NQ.magOver(c, t)) return; } return cut0(c, W, H, t, asMatte); };

  /* ── on the video: drag the card to move it, its corner to resize it, the bright spot to show something else ── */
  const sel0 = drawSelectionOverlay; drawSelectionOverlay = function (W, H, t) {
    const c = getClip(state.selId), on = isMag(c) ? c : c && !NQ.drawing && NQ.magOver(c, t); if (!on) return sel0(W, H, t); if (NQ.drawing || !activeAt(on, t)) return; const a = NQ.magAt(on, t); if (!a || a.s < .1) return;
    const g = ctx2d, lw = NQ.thin(); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = "#4f8cff"; g.lineWidth = lw; g.setLineDash([lw * 4, lw * 3]);
    if (on === c) { g.strokeRect(a.src.x, a.src.y, a.src.w, a.src.h); g.setLineDash([]); g.fillStyle = "#fff"; for (const [x, y] of corners(a)) { g.beginPath(); g.arc(x, y, lw * 3, 0, 7); g.fill(); g.stroke(); } for (const [x, y, w, h] of bars(a)) { g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, lw * 1.6); g.fill(); g.stroke(); } }
    else { const r = mark(c, a); g.strokeRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8); } g.restore();
  };
  const corners = (a) => { const r = a.card, e = a.edge; return [[r.x - e, r.y - e], [r.x + r.w + e, r.y - e], [r.x + r.w + e, r.y + r.h + e], [r.x - e, r.y + r.h + e]]; };
  /** Line width of the handles in px of the frame: the same on screen, however small the preview is. */
  NQ.thin = () => Math.max(2, project.width / 640, 1.25 * project.width / Math.max(200, els.preview.getBoundingClientRect().width || 1e3));
  /** The middle of each side: pull it to make room for a message, or to close it again. */
  const bars = (a) => { const r = a.card, e = a.edge, lw = NQ.thin(), L = lw * 11, T = lw * 3.4; return [[r.x - e, r.y + r.h / 2, T, Math.min(L, r.h * .5)], [r.x + r.w / 2, r.y - e, Math.min(L, r.w * .5), T], [r.x + r.w + e, r.y + r.h / 2, T, Math.min(L, r.h * .5)], [r.x + r.w / 2, r.y + r.h + e, Math.min(L, r.w * .5), T]]; };
  /** A highlight's place inside the card. */
  const mark = (c, a) => { const s = c.props.shapes[0], k = a.pic.w / a.w; return { x: a.pic.x + a.pic.w / 2 + ((+c.props.x || 0) - a.scene.x - s.w / 2) * k, y: a.pic.y + a.pic.h / 2 + ((+c.props.y || 0) - a.scene.y - s.h / 2) * k, w: s.w * k, h: s.h * k }; };
  const shown = (t) => live(t).map((c) => NQ.magAt(c, t)).filter((a) => a && a.s > .4).reverse();
  /** Canvas px → the place in the picture, when that point is on a card: how a box drawn on the card finds its spot. */
  NQ.inCard = function (x, y, t = state.time) { const a = shown(t).find((q) => inside(q.pic, x, y)); return a && { a, from: (px, py) => ({ x: a.scene.x + (px - a.pic.x - a.pic.w / 2) * a.w / a.pic.w, y: a.scene.y + (py - a.pic.y - a.pic.h / 2) * a.h / a.pic.h }) }; };
  NQ.overCard = (x, y, t = state.time) => shown(t).some((q) => inside(q.card, x, y, q.edge));
  function hit(e) {
    if (NQ.drawing || e.altKey || isSourceMode?.() || state.playing || e.target !== els.preview) return null; const p = canvasPt(e), reach = 14 * els.preview.width / Math.max(1, els.preview.getBoundingClientRect().width), sel = state.selId;
    for (const a of shown(state.time)) {
      if (a.c.id === sel) { const i = corners(a).findIndex(([x, y]) => Math.hypot(p.x - x, p.y - y) < reach); if (i >= 0) return { a, p, on: "size", i }; const j = bars(a).findIndex(([x, y, w, h]) => Math.abs(p.x - x) < w / 2 + reach * .6 && Math.abs(p.y - y) < h / 2 + reach * .6); if (j >= 0) return { a, p, on: "room", i: j }; }
      if (inside(a.card, p.x, p.y, a.edge)) { const m = project.clips.find((c) => activeAt(c, state.time) && NQ.magOver(c) === a.c && (c.props.nq === "highlight" || c.props.sel) && inside(mark(c, a), p.x, p.y, 8)); return m ? { a, p, on: "mark", m } : { a, p, on: "card" }; }
      if (a.c.id === sel && inside(a.src, p.x, p.y, 4)) return { a, p, on: "src" };
    } return null;
  }
  NQ.magHit = (e) => !!drag || !!hit(e);   // hands.js leaves the mouse to us there
  const stage = els.preview.parentElement; let drag = null, cursor = "";
  stage.addEventListener("pointerdown", (e) => {
    if (e.button) return; const h = hit(e); if (!h) return; e.preventDefault(); e.stopPropagation(); const c = h.m || h.a.c; if (state.selId !== c.id) selectClip(c.id); if (isClipLocked(c) || isTrackLocked(c.track)) { toastLocked(); return; }
    drag = { ...h, c, was: JSON.parse(JSON.stringify(c.props)), snap: undoSnapshot(), moved: false }; try { els.preview.setPointerCapture(e.pointerId); } catch { } document.activeElement?.blur?.();
  }, true);
  stage.addEventListener("pointermove", (e) => {
    if (!drag) { const h = hit(e), k = !h ? "" : h.on === "size" ? (h.i % 2 ? "nesw-resize" : "nwse-resize") : h.on === "room" ? (h.i % 2 ? "ns-resize" : "ew-resize") : "move"; if (h) { els.preview.style.cursor = k; e.stopPropagation(); } else if (cursor) els.preview.style.cursor = ""; cursor = k; return; }
    e.preventDefault(); e.stopPropagation(); const p = canvasPt(e), dx = p.x - drag.p.x, dy = p.y - drag.p.y, W = project.width, H = project.height, { a, c } = drag; if (!drag.moved && Math.hypot(dx, dy) < 3) return; if (!drag.moved) { drag.moved = true; pushUndo(drag.snap); }
    const g = c.props.mag; if (drag.on === "card") { g.x = Math.round(a.end.x + a.end.w / 2 - W / 2 + dx); g.y = Math.round(a.end.y + a.end.h / 2 - H / 2 + dy); g.auto = false; }
    else if (drag.on === "room") { const i = drag.i, along = i % 2 ? dy : dx, out = i < 2 ? -along : along, r0 = a.room[i], most = (i % 2 ? H - 2 * (a.edge + 20 * a.U) - a.end.h : W - 2 * (a.edge + 20 * a.U) - a.end.w) + r0, v = lim(r0 + out, 0, Math.max(0, most)), r = a.room.slice(), d = v - r0; r[i] = v; g.room = r.some((q) => q > 2) ? r.map((q) => Math.round(q / a.U)) : undefined; if (!g.room) delete g.room; g.scale = r3(a.fit); const m = d / 2 * (i < 2 ? -1 : 1); g.x = Math.round(a.end.x + a.end.w / 2 - W / 2 + (i % 2 ? 0 : m)); g.y = Math.round(a.end.y + a.end.h / 2 - H / 2 + (i % 2 ? m : 0)); g.auto = false; }
    else if (drag.on === "size") { const x = drag.i === 1 || drag.i === 2 ? 1 : -1, y = drag.i > 1 ? 1 : -1, hw = a.end.w / 2 + a.edge, hh = a.end.h / 2 + a.edge, k = 1 + (dx * x * hw + dy * y * hh) / (hw * hw + hh * hh); g.scale = r3(lim(a.fit * k, 1.1, 8)); g.x = Math.round(a.end.x + a.end.w / 2 - W / 2); g.y = Math.round(a.end.y + a.end.h / 2 - H / 2); g.auto = false; }
    else { const k = drag.on === "mark" ? a.pic.w / a.w : a.src.w / a.w; c.props.x = Math.round((+drag.was.x || 0) + dx / k); c.props.y = Math.round((+drag.was.y || 0) + dy / k); }
    scheduleSave(); NQ.redraw();
  }, true);
  const up = (e) => { if (!drag) return; e.stopPropagation(); const d = drag; drag = null; if (d.moved) { if (d.on === "src" && d.c.props.mag.auto !== false) C.placeCard(d.c); scheduleSave(); NQ.redraw(); renderInspector(); } }; stage.addEventListener("pointerup", up, true); stage.addEventListener("pointercancel", up, true);
})();
/* The colour the enlarged picture has at its edge, so a card can look like it goes on. Read once, when the user asks for it. */
NQ.magTone = function (c) {
  const NQ = window.NQ, t = activeAt(c, state.time) ? Math.max(state.time, c.start + Math.min(1, c.duration / 2)) : c.start + Math.min(1, c.duration / 2), W = project.width, H = project.height, was = [ctx2d, runtime.sampling, NQ.lens], a = NQ.magAt(c, t); if (!a) return null;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d", { willReadFrequently: true }); g.fillStyle = project.background || "#000"; g.fillRect(0, 0, W, H); ctx2d = g; runtime.sampling = true; NQ.lens = { s: a.fit, x: a.scene.x, y: a.scene.y };
  try { for (const x of visibleClipsAt(t)) if (["video", "image", "comp", "svg"].includes(x.kind) && !NQ.pinned(x)) drawClip(x, W, H, t); } finally { [ctx2d, runtime.sampling, NQ.lens] = was; }
  const w = Math.round(a.picEnd.w), h = Math.round(a.picEnd.h), x0 = Math.max(0, Math.round(W / 2 - w / 2)), y0 = Math.max(0, Math.round(H / 2 - h / 2)), d = g.getImageData(x0, y0, Math.min(w, W), Math.min(h, H)), n = new Map(), step = 3;   // the colour that is there most often along the edge
  const see = (x, y) => { const i = (y * d.width + x) * 4, k = (d.data[i] >> 2) << 12 | (d.data[i + 1] >> 2) << 6 | d.data[i + 2] >> 2, e = n.get(k) || [0, 0, 0, 0]; e[0]++; e[1] += d.data[i]; e[2] += d.data[i + 1]; e[3] += d.data[i + 2]; n.set(k, e); };
  for (const o of [2, 5]) { for (let x = o; x < d.width - o; x += step) { see(x, o); see(x, d.height - 1 - o); } for (let y = o; y < d.height - o; y += step) { see(o, y); see(d.width - 1 - o, y); } } const top = [...n.values()].sort((p, q) => q[0] - p[0])[0]; return top ? "#" + [1, 2, 3].map((i) => Math.round(top[i] / top[0]).toString(16).padStart(2, "0")).join("") : null;
};

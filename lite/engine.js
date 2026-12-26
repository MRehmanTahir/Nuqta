/* What the lite layer adds to the picture: zoom blocks (a camera over the timeline), spotlight and the drawn mouse.
   Preview and export share it, because both draw through the functions wrapped here. */
"use strict";
(() => {
  // The base editor saves the project every time a video with a picture in it is opened, also in the hidden browser that only
  // makes a still. The pictures are loaded here first: it saves only when something about them really changed.
  const meta0 = probeMissingMeta; probeMissingMeta = async function () {
    let seen = false, changed = false; for (const m of [...project.media]) { if (m.kind === "image" ? runtime.mediaAux.get(m.id)?.img : m.kind !== "svg" || runtime.mediaAux.get(m.id)?.svgText) continue; const a = JSON.stringify(m); try { await loadMediaMetadata(m); seen = true; } catch { } if (JSON.stringify(m) !== a) changed = true; }
    if (seen) renderBin(); if (changed) scheduleSave(); return meta0();
  };
  const NC = window.NuqtaClips, NQ = window.NQ = { camOff: false, camHidden: () => NQ.camOff, cursors: new Map() }, lim = (v, a, b) => Math.min(b, Math.max(a, v)), saved = () => { try { return JSON.parse(localStorage.getItem("nq-color")); } catch { return null; } };
  /** The effects file (clips.js) working on the open project, with the page's own lanes, locks and undo. */
  NQ.X = { doc: () => project, uid: () => uid(), defaults: () => DEFAULT_PROPS, color: () => saved() || NC.COLOR, lanes: (kind) => TRACKS.filter((t) => t.kind === kind).map((t) => t.id), trackLocked: (id) => isTrackLocked(id), trackOn: (id) => isTrackEnabled(id), locked: (c) => isClipLocked(c), split: (t, cs) => EDIT.splitAt(t, cs), addLane: (kind) => addTimelineTrack(kind), gfxTheme: () => { try { return JSON.parse(localStorage.getItem("nq-gfx")); } catch { return null; } } };
  const C = NQ.C = NC.make(NQ.X);
  const isZoom = NQ.isZoom = NC.isZoom; NQ.typeOf = NC.typeOf; NQ.view = (t) => { const m = NQ.frameMemo; if (!m) return C.view(t); if (!m.has(t)) m.set(t, C.view(t)); return m.get(t); };
  /** One picture asks for the view many times: while it is drawn nothing changes, so it is worked out once. */
  const once0 = drawFrame; drawFrame = function (...a) { if (NQ.frameMemo) return once0(...a); NQ.frameMemo = new Map(); try { return once0(...a); } finally { NQ.frameMemo = null; } };
  // Now and then the browser fails the first load of a file that is fine (seen when the video decoder was still starting): ask again before giving up
  const probe0 = probeAV; probeAV = async function (...a) { for (let i = 0; ; i++) try { return await probe0(...a); } catch (e) { if (i === 2) throw e instanceof Error ? e : new Error("the browser can't open this file"); await new Promise((ok) => setTimeout(ok, 350 * (i + 1))); } };
  // what a file made with AI is (nuqta_ai_use, the clip's settings): the base would leave this field out when saving
  const json0 = projectJSONHere; projectJSONHere = function () { const o = json0(), ai = new Map(project.media.filter((m) => m.nqAi).map((m) => [m.id, m.nqAi])); if (ai.size) for (const m of o.media) if (ai.has(m.id)) m.nqAi = ai.get(m.id); return o; };
  /** Titles stay put while the picture zooms; anything else can be told to. */
  NQ.pinned = (c) => c.props?.pin ?? (c.kind === "text" || !!c.props?.gfx || !!c.props?.html);
  const camFor = (c, t) => { if ((NQ.camHidden() && !NQ.lens) || runtime.compDepth || NQ.pinned(c) || isZoom(c)) return null; let r = c, n = 0; while (r.parent && n++ < 20) { const q = getClip(r.parent); if (!q) break; r = q; } if (r !== c && NQ.pinned(r)) return null; const v = NQ.lens || NQ.view(NQ.camTime ?? t); return v && [v.s, 0, 0, v.s, -v.x * v.s, -v.y * v.s]; };
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const parentM0 = parentM; parentM = (c, t) => { const pm = parentM0(c, t), cam = camFor(c, t); return cam ? (pm ? mul(cam, pm) : cam) : pm; };
  /** Canvas px → the place in the picture under it, from its centre (the zoom undone). */
  NQ.toScene = (x, y, t = state.time) => { const W = project.width, H = project.height, v = NQ.camHidden() ? null : NQ.view(t); x -= W / 2; y -= H / 2; return v ? { x: x / v.s + v.x, y: y / v.s + v.y } : { x, y }; };

  /* ── shapes and masks that change under your hand ──
     The base keeps the checked copy it made of a clip's shapes and masks for as long as the list is the same object. Handles and
     sliders write into that list, so the picture went on showing the old size. Here the copy is made again when the content changed. */
  const fresh = (check) => { const had = new WeakMap(); return (list) => { if (!Array.isArray(list) || !list.length) return null; const key = JSON.stringify(list); let e = had.get(list); if (!e || e.key !== key) had.set(list, e = { key, n: check(list) }); return e.n; }; };
  const shapesOf = fresh((l) => Motion.normalizeShapes(l)), masksOf = fresh((l) => Mask.normalizeMasks(l)); clipShapes = (c) => shapesOf(c?.props?.shapes); clipMasks = (c) => masksOf(c?.props?.masks);

  /* ── drawing ── */
  /** Darkens the whole picture except what hole() paints. */
  NQ.dim = function (W, H, alpha, color, soft, hole) {
    if (alpha <= .002) return; const g = maskCtx("nqSpot", W, H);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.filter = "none"; g.clearRect(0, 0, W, H);
    g.fillStyle = color; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "destination-out"; if (soft > .5) g.filter = `blur(${(soft / 2).toFixed(1)}px)`;
    hole(g); g.filter = "none"; g.setTransform(1, 0, 0, 1, 0, 0);
    ctx2d.save(); ctx2d.setTransform(1, 0, 0, 1, 0, 0); ctx2d.filter = "none"; ctx2d.globalAlpha = lim(alpha, 0, 1); ctx2d.drawImage(g.canvas, 0, 0); ctx2d.restore();
  };
  /** Several spotlights at the same time are one dark layer with several bright places, so a new one never darkens the place of the one below. */
  function spotlight(c, W, H, t, p) {
    const all = [c, ...visibleClipsAt(t).filter((x) => x !== c && x.kind === "shape" && x.props?.spot && !x.parent && project.clips.includes(c) && !NQ.pinned(x))].sort((a, b) => +a.track?.slice(1) - +b.track?.slice(1)); if (all.length > 1 && all[0] !== c) return;
    const list = all.map((x) => { const q = x === c ? p : evalProps(x, t), it = (shapeItemsAt(x, t) || [])[0], m = it && layerScreenMatrix(x, q, W, H, t), s = x.props.spot; return it && { it, m, k: (+q.scale || 1), on: lim(+q.opacity ?? 1, 0, 1), dark: lim(+s.dark || .55, 0, 1), soft: lim(+s.soft || 0, 0, 200) * Math.hypot(m.a, m.b), color: s.color || "#0b0d12" }; }).filter(Boolean); if (!list.length) return;
    const top = list.reduce((a, b) => b.on * b.dark > a.on * a.dark ? b : a), alone = list.length === 1;
    NQ.dim(W, H, top.on * top.dark * (1 - (NQ.magDim ? NQ.magDim(t) : 0)), top.color, top.soft, (g) => { for (const { it, m, k, on, soft } of list) {
      if (!alone) { g.globalAlpha = top.on > .001 ? lim(on / top.on, 0, 1) : 1; g.filter = soft > .5 ? `blur(${(soft / 2).toFixed(1)}px)` : "none"; }
      g.setTransform(m.a * k, m.b * k, m.c * k, m.d * k, m.e, m.f); g.beginPath(); const w = it.w, h = it.h, x = (it.x || 0) - w / 2, y = (it.y || 0) - h / 2;
      if (it.type === "ellipse") g.ellipse(it.x || 0, it.y || 0, w / 2, h / 2, 0, 0, Math.PI * 2); else g.roundRect(x, y, w, h, Math.min(it.radius || 0, w / 2, h / 2)); g.fill();
    } g.globalAlpha = 1; });
  }
  const ARROW = new Path2D("M0 0V17L4 13.2L6.7 19.3L9.4 18.1L6.8 12.2H12.2Z"), BEAM = new Path2D("M-3.5 -9H-1Q0 -9 0 -8Q0 -9 1 -9H3.5M0 -8V8M-3.5 9H-1Q0 9 0 8Q0 9 1 9H3.5"), HAND = new Path2D();
  HAND.roundRect(-2.3, -1, 4.6, 15, 2.3); HAND.roundRect(1.6, 5.2, 4.4, 9, 2.2); HAND.roundRect(5.2, 6, 4.2, 9, 2.1); HAND.roundRect(8.6, 7.2, 3.8, 9, 1.9); HAND.roundRect(-2.3, 9.5, 14.7, 10, 4.4); HAND.roundRect(-6.4, 8.4, 6.4, 4.2, 2.1);
  NQ.HAND = HAND; const DEF = NQ.CURSOR = { on: true, size: 1.6, color: "#ffffff", line: "#14161a", style: "auto", angle: 0, smooth: .5, hide: 3, halo: false, haloColor: "#ffc53d", ring: true, ringColor: "#ffc53d" };
  const MODERN = new Path2D("M0 0L16.4 6.7L9.300 9.300L6.700 16.4Z"), CROSS = new Path2D("M0 -11V-3.500M0 3.500V11M-11 0H-3.500M3.500 0H11");
  NQ.MICE = [["auto", "As recorded"], ["arrow", "Arrow"], ["modern", "Modern"], ["hand", "Hand"], ["beam", "Text"], ["dot", "Dot"], ["ring", "Circle"], ["cross", "Cross"]];
  /** One mouse with its tip (what it points at) at 0,0. It turns around the tip, so a click stays where it was. u = how large a unit is on the picture, for the shadow. */
  const PT = window.NuqtaLine.PAINT, MBOX = { dot: [-8, -8, 16, 16], ring: [-11, -11, 22, 22], cross: [-11, -11, 22, 22], beam: [-4, -9, 8, 18], modern: [0, 0, 16.4, 16.4], hand: [-6.4, -1, 19.2, 21], arrow: [0, 0, 12.2, 19.3] };
  /** A colour of the mouse, or its mix of several, for box [x, y, w, h]. */
  const mouseInk = (g, o, k, b) => { const m = PT.clean(o.paint?.[k]); return m ? PT.brush(g, m, { x: b[0], y: b[1], w: b[2], h: b[3] }, o.t || 0) : o[k]; };
  NQ.drawMouse = function (g, kind, o, u) {
    if (o.paint) { const b = MBOX[kind] || MBOX.arrow; o = { ...o, color: mouseInk(g, o, "color", b), line: mouseInk(g, o, "line", b) }; }
    g.save(); g.rotate((+o.angle || 0) * Math.PI / 180); g.lineJoin = "round"; g.lineCap = "round"; g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 4 * u; g.shadowOffsetY = 1.2 * u;
    if (kind === "dot") { g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fillStyle = o.color; g.fill(); g.shadowColor = "transparent"; g.lineWidth = 1.6; g.strokeStyle = o.line; g.stroke(); }
    else if (kind === "ring") { g.beginPath(); g.arc(0, 0, 10, 0, 7); g.strokeStyle = o.line; g.lineWidth = 4.6; g.stroke(); g.shadowColor = "transparent"; g.strokeStyle = o.color; g.lineWidth = 2.6; g.stroke(); g.globalAlpha *= .22; g.fillStyle = o.color; g.fill(); }
    else if (kind === "cross") { g.strokeStyle = o.line; g.lineWidth = 4.6; g.stroke(CROSS); g.shadowColor = "transparent"; g.strokeStyle = o.color; g.lineWidth = 2.4; g.stroke(CROSS); }
    else if (kind === "beam") { g.strokeStyle = o.color; g.lineWidth = 3.6; g.stroke(BEAM); g.shadowColor = "transparent"; g.strokeStyle = o.line; g.lineWidth = 1.5; g.stroke(BEAM); }
    else { const path = kind === "hand" ? HAND : kind === "modern" ? MODERN : ARROW; g.strokeStyle = o.line; g.lineWidth = kind === "modern" ? 3.2 : 2.6; g.stroke(path); g.shadowColor = "transparent"; g.fillStyle = o.color; g.fill(path); if (kind === "modern") { g.strokeStyle = o.color; g.lineWidth = .9; g.stroke(path); } if (kind === "hand") { g.lineWidth = .9; g.beginPath(); g.moveTo(2, 9.5); g.lineTo(2, 13); g.moveTo(5.6, 10); g.lineTo(5.6, 13); g.moveTo(9, 11); g.lineTo(9, 13.4); g.stroke(); } }
    g.restore();
  };
  /** The recorded mouse of a file: loaded once; the picture is drawn again when it arrives. */
  NQ.track = (src) => { let e = NQ.cursors.get(src); if (!e) { e = { data: null }; NQ.cursors.set(src, e); e.wait = fetch(src).then((r) => r.ok ? r.json() : null).then((d) => { if (d && Array.isArray(d.moves)) { d.clicks = (d.events || []).filter((x) => x.type === "click"); e.data = d; } }).catch(() => { }).finally(() => { noteActivity(); }); } return e; };
  const at = (arr, t) => { let a = 0, b = arr.length - 1; if (b < 0 || arr[0][0] > t) return -1; while (a < b) { const m = (a + b + 1) >> 1; if (arr[m][0] <= t) a = m; else b = m - 1; } return a; };
  function pos(d, t) { const m = d.moves; if (!m.length) return null; const i = at(m, t); if (i < 0) return m[0]; const n = m[i + 1]; if (!n || n[0] - m[i][0] > .1) return m[i]; const k = (t - m[i][0]) / (n[0] - m[i][0]); return [t, m[i][1] + (n[1] - m[i][1]) * k, m[i][2] + (n[2] - m[i][2]) * k]; }
  /** Where the mouse is drawn: averaged over a short window, and exact at every click. */
  NQ.mouseAt = function (d, t, smooth) {
    const p = pos(d, t); if (!p) return null; const w = .16 * lim(+smooth || 0, 0, 1); if (w < .01) return { x: p[1], y: p[2] };
    let near = 1; for (const c of d.clicks) { const q = Math.abs(c.t - t); if (q < .25) near = Math.min(near, q / .25); if (c.t > t + 1) break; }
    let x = 0, y = 0, n = 0; for (let i = -4; i <= 4; i++) { const g = Math.exp(-i * i / 6), q = pos(d, t + i / 4 * w); x += q[1] * g; y += q[2] * g; n += g; } x /= n; y /= n; return { x: p[1] + (x - p[1]) * near, y: p[2] + (y - p[2]) * near };
  };
  function mouse(c, geom, W, H, t) {
    const o = { ...DEF, ...c.props.cursor, t }; if (!o.on || !o.src) return; const d = NQ.track(o.src).data; if (!d) return;
    const mt = o.at != null ? +o.at : mediaTimeAt(c, t), q = NQ.mouseAt(d, mt, o.smooth); if (!q) return; const p = evalProps(c, t);
    const cl = (+p.cropL || 0) / 100, cr = (+p.cropR || 0) / 100, ct = (+p.cropT || 0) / 100, cb = (+p.cropB || 0) / 100, un = geom.w / (1 - cl - cr) / d.w; const px = (x) => geom.x0 + (x - cl * d.w) * un, py = (y) => geom.y0 + (y - ct * d.h) * (geom.h / (1 - ct - cb) / d.h);
    const g = ctx2d; g.save(); g.setTransform(geom.m); g.beginPath(); g.rect(geom.x0, geom.y0, geom.w, geom.h); g.clip(); const alpha = lim(p.opacity ?? 1, 0, 1), u = un * lim(+o.size || 1, .3, 8);
    if (o.ring) for (const k of d.clicks) { const a = (mt - k.t + .1) / .34; if (a < 0 || a > 1) continue; const e = 1 - Math.pow(1 - a, 3); g.globalAlpha = alpha * (1 - a); g.beginPath(); g.arc(px(k.x), py(k.y), (6 + 22 * e) * u * .9, 0, 7); g.lineWidth = 3 * u * .8; { const R = (8 + 22 * e) * u * .9; g.strokeStyle = mouseInk(g, o, "ringColor", [px(k.x) - R, py(k.y) - R, 2 * R, 2 * R]); } g.stroke(); }
    let show = 1; if (+o.hide > 0 && o.at == null) { const i = at(d.moves, mt), last = Math.max(i < 0 ? 0 : d.moves[i][0], ...d.clicks.filter((k) => k.t <= mt).slice(-1).map((k) => k.t)), nxt = d.moves[i + 1]; show = 1 - lim((mt - last - o.hide) / .3, 0, 1); if (nxt) show = Math.max(show, 1 - lim((nxt[0] - mt) / .2, 0, 1)); }
    if (o.at == null) { const j = at(d.shapes || [], mt); if (j >= 0 && d.shapes[j][1] === "none") show = 0; }
    if (show > 0) {
      let press = 1; for (const k of d.clicks) { const a = mt - k.t; if (a > -.06 && a < .16) press = Math.min(press, .82 + .18 * Math.abs(a - .02) / .14); }
      g.translate(px(q.x), py(q.y)); g.globalAlpha = alpha * show; if (o.halo) { g.save(); g.globalAlpha *= .35; g.fillStyle = mouseInk(g, o, "haloColor", [-20 * u, -20 * u, 40 * u, 40 * u]); g.beginPath(); g.arc(0, 0, 20 * u, 0, 7); g.fill(); g.restore(); }
      g.scale(u * press, u * press); const si = at(d.shapes || [], mt), real = si >= 0 ? d.shapes[si][1] : "arrow", kind = o.style === "auto" ? (real === "none" ? "arrow" : real) : o.style; NQ.drawMouse(g, kind, kind === "beam" && o.style === "auto" ? { ...o, angle: 0 } : o, u);
    }
    g.restore();
  }
  /* ── text in several colours ──
     The base fills words, letters and the card with plain colours, each at its own place and size. While it draws a text with a mix,
     those two colours are swapped for the mix, laid over the whole text, so it runs on from word to word. */
  const text0 = drawText; drawText = function (c, p, local) {
    const ink = PT.clean(p.paint?.color), card = +p.bgOpacity > 0 ? PT.clean(p.paint?.bgColor) : null; if (!ink && !card) return text0(c, p, local);
    const g = ctx2d, own = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, "fillStyle"), T0 = g.getTransform(), path = p.textPath && textPathBox(c, p, c.start + local), half = path || measureTextHalfSize(p), s = +p.scale || 1, size = (+p.fontSize || 72) * s, ox = path?.ox || 0, oy = path?.oy || 0;
    const words = { x: ox - half.hw, y: oy - half.hh, w: half.hw * 2, h: half.hh * 2 }, back = { x: words.x - size * .15, y: words.y - size * .05, w: words.w + size * .3, h: words.h + size * .1 }, wash = card && hexToRgba(p.bgColor || "#000", clamp(p.bgOpacity, 0, 1)), col = p.color || "#fff"; let key = "", last = null;
    Object.defineProperty(g, "fillStyle", { configurable: true, get() { return own.get.call(this); }, set(v) {
      const m = ink && v === col ? ink : card && v === wash ? card : null; if (!m) { own.set.call(this, v); return; } const T = this.getTransform(), k = [m === ink, T.a, T.b, T.c, T.d, T.e, T.f].join(); if (k !== key) { key = k; const a = clamp(p.bgOpacity, 0, 1); last = PT.brush(this, m, m === ink ? words : back, local, m === ink ? undefined : (h) => hexToRgba(h, a), T.inverse().multiply(T0)); } own.set.call(this, last);
    } });
    try { return text0(c, ink ? { ...p, color2: "" } : p, local); } finally { delete g.fillStyle; }
  };
  /** The blur box: only that part of the picture is blurred, at a smaller size, and it gets stronger with the zoom so hidden text stays hidden. */
  function blurBox(c, W, H, t, masks) {
    const m = masks[0], p = evalProps(c, t), cam = camFor(c, t), s = cam ? cam[0] : 1, X = (v) => W / 2 + (cam ? cam[4] : 0) + s * (v - W / 2), Y = (v) => H / 2 + (cam ? cam[5] : 0) + s * (v - H / 2);
    noteMaskGeom(c, cam ? new DOMMatrix().translate(W / 2, H / 2).multiply(new DOMMatrix(cam)).translate(-W / 2, -H / 2) : new DOMMatrix(), 0, 0, W, H);
    const r = lim(+p.blur || 0, 0, 100) * s, fe = lim(+m.feather || 0, 0, 200) * s, w = m.w * W * s, h = m.h * H * s, x = X(m.x * W) - w / 2, y = Y(m.y * H) - h / 2, pad = r * 2.5 + fe, x0 = Math.max(0, Math.floor(x - pad)), y0 = Math.max(0, Math.floor(y - pad)), sw = Math.min(W, Math.ceil(x + w + pad)) - x0, sh = Math.min(H, Math.ceil(y + h + pad)) - y0;
    if (sw < 1 || sh < 1 || r < .2) return; const f = lim(r / 4, 1, 6), tw = Math.max(1, Math.round(sw / f)), th = Math.max(1, Math.round(sh / f)), a = maskCtx("nqBlurA", tw, th), b = maskCtx("nqBlurB", tw, th), kx = tw / sw, ky = th / sh;
    for (const g of [a, b]) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.filter = "none"; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.clearRect(0, 0, tw, th); }
    const src = runtime.adjSource || (f >= 3.5 && NQ.under ? NQ.under(c, W, H, t) : els.preview), q = src.width < W * .9 ? 1 / NQ.SMALL : 1;   // from the picture itself only for a light blur: that copy is slow
    a.drawImage(src, x0 * q, y0 * q, sw * q, sh * q, 0, 0, tw, th); b.filter = `blur(${(r / f).toFixed(2)}px)`; for (let i = 0; i < 4; i++) b.drawImage(a.canvas, 0, 0);   // four times: at the edge of the picture the blur thins out, and the sharp text would show through
    b.globalCompositeOperation = "destination-in"; b.filter = fe > .5 ? `blur(${(fe / 2 / f).toFixed(2)}px)` : "none"; b.fillStyle = "#000"; b.fillRect((x - x0) * kx, (y - y0) * ky, w * kx, h * ky); b.filter = "none";
    ctx2d.save(); ctx2d.setTransform(1, 0, 0, 1, 0, 0); ctx2d.filter = "none"; ctx2d.globalCompositeOperation = "source-over"; ctx2d.globalAlpha = lim(+p.opacity, 0, 1); ctx2d.imageSmoothingEnabled = true; ctx2d.imageSmoothingQuality = "high"; ctx2d.drawImage(b.canvas, 0, 0, tw, th, x0, y0, sw, sh); ctx2d.restore();
  }
  const EXTRA = ["temperature", "tint", "rgbSplit", "shake", "vignette", "grain", "matte", "curves", "wheels", "lut", "grade"];
  const cut0 = drawClip; drawClip = function (c, W, H, t, asMatte = false) {
    if (c.kind === "adjust" && c.props?.nq === "blur" && !asMatte && !EXTRA.some((k) => c.props[k])) { const ms = clipMasksAt(c, t); if (ms?.length === 1 && ms[0].shape === "rect" && !ms[0].invert && !ms[0].rotation) return blurBox(c, W, H, t, ms); }
    return cut0(c, W, H, t, asMatte);
  };
  const pic0 = drawClipPicture;
  drawClipPicture = function (c, W, H, t, layered) {
    if (c.props?.spot && c.kind === "shape") { const p = evalProps(c, t); spotlight(c, W, H, t, p); return { p, geom: noteMaskGeom(c, new DOMMatrix(), 0, 0, W, H) }; }
    if (c.kind === "adjust") { const r = pic0(c, W, H, t, layered), cam = camFor(c, t); return cam ? { p: r.p, geom: noteMaskGeom(c, new DOMMatrix().translate(W / 2, H / 2).multiply(new DOMMatrix(cam)).translate(-W / 2, -H / 2), 0, 0, W, H) } : r; }
    const r = pic0(c, W, H, t, layered); if (r && r.geom && c.props?.cursor && (c.kind === "video" || c.kind === "image")) mouse(c, r.geom, W, H, t); return r;
  };
  // a zoom block has no picture of its own: no handles, no marks, never picked on the monitor
  const sel0 = drawSelectionOverlay; drawSelectionOverlay = function (W, H, t) { const c = getClip(state.selId); if (isZoom(c) || NQ.drawing) return; return sel0(W, H, t); };
  const nul0 = drawNullGuides; drawNullGuides = (clips, ...a) => nul0(clips.filter((c) => !isZoom(c)), ...a);
  const pick0 = pickClipAt; pickClipAt = function (pt, W, H) { const hold = project.clips; try { project.clips = hold.filter((c) => !isZoom(c) && !c.props?.spot && !c.props?.mag && c.kind !== "adjust"); return pick0(pt, W, H); } finally { project.clips = hold; } };
  /** Everything the picture needs is loaded (an export waits for it). */
  NQ.ready = () => Promise.all(project.clips.filter((c) => c.props?.cursor?.src).map((c) => NQ.track(c.props.cursor.src).wait));
  const prep0 = prepareFrameAssets; prepareFrameAssets = async function (t) { await NQ.ready(); return prep0(t); };
})();

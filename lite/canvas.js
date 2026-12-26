/* The canvas behind the video: a shade, a picture, a colour or the video itself blurred, and how the video stands on it
   (size, place, round corners, shadow, border). It is one setting of the project (nqFrame), not a clip: the camera then simply
   rests a little further away (clips.js, restOf), so highlights, blurs and clicks stay on their buttons and a zoom fills the screen
   again. Preview and export draw it with the same code. */
"use strict";
(() => {
  const NQ = window.NQ, C = NQ.C, { el, F, PANES, get, put, note, change, rail, paneDraw } = NQ.ui, lim = (v, a, b) => Math.min(b, Math.max(a, v)), r3 = (v) => +(+v).toFixed(3), pct = (v) => Math.round(v * 100) + "%", HEX = /^#[0-9a-f]{6}$/i;
  /** Shades: a ground from one corner to the other, and soft spots of light [x, y, radius, colour] in parts of the frame. */
  const SHADES = {
    cloud: ["Cloud", "#ffffff", "#dfe6ff", [[.15, .1, .7, "#ffffff"], [.9, .2, .6, "#d8d0ff"], [.75, .95, .7, "#bcd4ff"]]], dusk: ["Dusk", "#2b1e5c", "#e2698f", [[.1, .15, .7, "#4d3bbf"], [.85, .2, .6, "#a34bd0"], [.8, .95, .7, "#ff9c73"]]],
    ocean: ["Ocean", "#0b3b66", "#27b7b0", [[.1, .1, .7, "#1c62c4"], [.9, .1, .5, "#1f9bd8"], [.6, 1, .7, "#5fe0c0"]]], sunrise: ["Sunrise", "#ff8a5c", "#ffd36e", [[.05, .2, .6, "#ff5f7e"], [.9, .1, .6, "#ffb35c"], [.5, 1, .7, "#ffe7a8"]]],
    lilac: ["Lilac", "#cfc4ff", "#f6d7ee", [[.1, .1, .6, "#b3a4ff"], [.9, .3, .6, "#ffd0e6"], [.4, 1, .7, "#e4dcff"]]], mint: ["Mint", "#bdf0dc", "#e9f7c9", [[.1, .1, .6, "#8fe3cd"], [.9, .2, .6, "#d5f5b8"], [.5, 1, .7, "#f6fbe0"]]],
    night: ["Night", "#0b1020", "#1b2f5e", [[.15, .1, .6, "#25306e"], [.9, .3, .5, "#143b6b"], [.6, 1, .7, "#2a2350"]]], graphite: ["Graphite", "#17191e", "#33373f", [[.2, .1, .7, "#3b4049"], [.9, .9, .6, "#23262c"]]],
    gold: ["Gold", "#f7e6bd", "#e3a83c", [[.1, .1, .6, "#fff5dc"], [.95, .2, .6, "#f0c25a"], [.6, 1, .7, "#d4892a"]]], berry: ["Berry", "#5b1030", "#c43a5e", [[.1, .1, .6, "#7d1c4a"], [.9, .2, .5, "#e2607a"], [.5, 1, .7, "#8a1a3c"]]],
    forest: ["Forest", "#0f3b2e", "#4f9a5f", [[.1, .1, .6, "#14584a"], [.9, .2, .6, "#7cbf6b"], [.5, 1, .7, "#1c6b4c"]]], sand: ["Sand", "#f3ebe0", "#dcc8ae", [[.1, .1, .6, "#fffaf2"], [.9, .4, .6, "#e8d6bd"], [.4, 1, .7, "#cfb594"]]],
  };
  const KINDS = ["shade", "image", "blur", "color"], NEW = { kind: "shade", shade: "cloud", size: .88, round: 22, shadow: .5, border: 0, borderColor: "#ffffff", blur: 0, dark: 0, x: 0, y: 0 };
  const PT = window.NuqtaLine.PAINT;
  /** The settings, checked: they can come from an agent or another computer. */
  function clean(o) {
    if (!o || typeof o !== "object" || o.on === false) return null; const n = (k, a, b) => { const v = +o[k]; return Number.isFinite(v) ? r3(lim(v, a, b)) : NEW[k]; }, kind = KINDS.includes(o.kind) ? o.kind : "shade";
    return { kind, shade: SHADES[o.shade] ? o.shade : NEW.shade, ...(typeof o.image === "string" && o.image ? { image: o.image } : {}), size: n("size", .3, 4), round: n("round", 0, 200), shadow: n("shadow", 0, 1), border: n("border", 0, 60), borderColor: HEX.test(o.borderColor) ? o.borderColor : NEW.borderColor, ...(PT.all(o.paint) ? { paint: PT.all(o.paint) } : {}), blur: n("blur", 0, 100), dark: n("dark", 0, .9), x: n("x", -.5, .5), y: n("y", -.5, .5) };
  }
  const frame = () => project.nqFrame || null, rest = () => C.rest() || { s: 1, x: 0, y: 0 };

  /* ── kept with the project: saving, loading, undo ── */
  /** Settings of ours that belong to the project, not to a clip: name → how to check a value (null = not set). */
  const kept1 = new Map(), again = () => { if (NQ.ui.tab() === "canvas" && NQ.ui.simple()) paneDraw(); }; NQ.keep = (key, check) => kept1.set(key, check); NQ.keep("nqFrame", clean);
  const json0 = projectJSONHere; projectJSONHere = function () { const o = json0(); for (const k of kept1.keys()) if (project[k]) o[k] = project[k]; return o; };
  const apply0 = applyProject; applyProject = function (data, ...a) { const now = [...kept1].map(([k, f]) => [k, f(data?.[k])]), deep = !!state.compCtx; const r = apply0(data, ...a); if (!(deep && state.compCtx)) for (const [k, v] of now) project[k] = v; again(); return r; };
  const tail = () => [...kept1.keys()].map((k) => `,"${k}":` + JSON.stringify(project[k] || null)).join("") + "}", snap0 = undoSnapshot, count0 = counterSnapshot, back0 = restoreSnapshot;
  undoSnapshot = function () { return snap0().slice(0, -1) + tail(); }; counterSnapshot = function (s) { const r = count0(s); return r.includes('"nqFrame":') ? r : r.slice(0, -1) + tail(); };
  restoreSnapshot = function (s) { const r = back0(s), o = JSON.parse(s); if (o && !Array.isArray(o)) { let hit = false; for (const [k, f] of kept1) if (k in o) { const v = f(o[k]); if (JSON.stringify(v) !== JSON.stringify(project[k] || null)) { project[k] = v; hit = true; } } if (hit) { again(); NQ.redraw(); } } return r; };

  /* ── drawing: what is behind ── */
  const plain = (key, w, h) => { const g = maskCtx(key, w, h); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.filter = "none"; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.clearRect(0, 0, w, h); return g; };
  let grain = null; const noise = () => { if (grain) return grain; const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), d = g.createImageData(128, 128); let s = 7; for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = s % 256; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 9; } g.putImageData(d, 0, 0); return grain = c; };   // very light: without it a soft shade shows steps
  function shade(g, k, W, H) {
    const [, a, b, spots] = SHADES[k] || SHADES.cloud, L = g.createLinearGradient(0, 0, W, H); L.addColorStop(0, a); L.addColorStop(1, b); g.fillStyle = L; g.fillRect(0, 0, W, H);
    for (const [x, y, r, c] of spots) { const R = r * Math.max(W, H), q = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, R); q.addColorStop(0, c + "ff"); q.addColorStop(.5, c + "80"); q.addColorStop(1, c + "00"); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    g.fillStyle = g.createPattern(noise(), "repeat"); g.fillRect(0, 0, W, H);
  }
  const cover = (g, src, sw, sh, w, h, pad = 0) => { const k = Math.max((w + 2 * pad) / sw, (h + 2 * pad) / sh); g.drawImage(src, (w - sw * k) / 2, (h - sh * k) / 2, sw * k, sh * k); };
  /** A picture made to fill the frame; blurred on a small canvas, which looks the same and costs almost nothing. */
  function filled(g, src, sw, sh, W, H, blur, U) {
    const r = blur * U; if (r < .5) { cover(g, src, sw, sh, W, H); return; } const f = lim(r / 5, 1.5, 12), w = Math.max(8, Math.round(W / f)), h = Math.max(8, Math.round(H / f)), pad = r / f * 2.5; let from = src, fw = sw, fh = sh;
    if (Math.min(sw / w, sh / h) > 3) { const a = plain("nqBackA", Math.round(w * 2.5), Math.round(h * 2.5)); cover(a, src, sw, sh, a.canvas.width, a.canvas.height); from = a.canvas; fw = a.canvas.width; fh = a.canvas.height; }   // in two steps, or fine lines flicker
    const b = plain("nqBackB", w, h); b.filter = `blur(${(r / f).toFixed(2)}px)`; cover(b, from, fw, fh, w, h, pad); b.filter = "none"; g.imageSmoothingQuality = "low"; g.drawImage(b.canvas, 0, 0, W, H);
  }
  const picOf = (id) => { const im = id && runtime.mediaAux.get(id)?.img; return im && im.naturalWidth ? im : null; }; let kept = { key: "", cv: null };
  /** The still picture that is on screen at t: what the blurred canvas is made of. */
  function sourceAt(t) {
    const c = C.under(t); if (!c) return null; if (c.kind === "image") { const im = picOf(c.mediaId); return im && [im, im.naturalWidth, im.naturalHeight]; }
    const fr = runtime.exportFrames?.get(c.id); if (fr) return [fr, fr.displayWidth, fr.displayHeight]; const v = getClipEl(c); return v && v.videoWidth && (v.readyState > 1 || v._nqShown) ? [v, v.videoWidth, v.videoHeight] : null;
  }
  /** Zoomed in, the video covers all of it: nothing to paint. */
  function hidden(t, W, H) { const c = C.under(t); if (!c || c.kind !== "video" || !NQ.framed(c, t) || c.props.blend && c.props.blend !== "normal" || c.props.chromaKey || c.props.bgRemove || c.transitionIn || c.transitionOut || c.props.join || c.props.masks?.length) return false; const p = evalProps(c, t), b = boxOf(c, p, W, H, t), v = NQ.view(t), R = (frame().round * W / 1920 + 2) * (v ? v.s / rest().s : 1) * .3; return !b.rot && (p.opacity ?? 1) >= 1 && b.cx - b.hw <= -R && b.cy - b.hh <= -R && b.cx + b.hw >= W + R && b.cy + b.hh >= H + R; }
  /** Paint what is behind the video on g, in frame px. */
  NQ.backdrop = function (g, W, H, t) {
    const f = frame(), plain1 = f?.kind === "color" && PT.clean(f.paint?.color); if (!f || f.kind === "color" && !plain1 || runtime.compDepth || hidden(t, W, H)) return; const U = Math.min(W, H) / 1080; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.filter = "none"; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    if (plain1) { g.fillStyle = PT.brush(g, plain1, { x: 0, y: 0, w: W, h: H }, t); g.fillRect(0, 0, W, H); g.restore(); return; }
    if (f.kind === "blur") { const s = sourceAt(t); if (s) filled(g, ...s, W, H, Math.max(4, f.blur || 40), U); }
    else { const im = f.kind === "image" ? picOf(f.image) : null; if (f.kind === "shade" || im) { const key = [f.kind, f.kind === "image" ? im.src : f.shade, W, H, f.kind === "image" ? f.blur : 0].join("|"); if (kept.key !== key) { const cv = kept.cv || document.createElement("canvas"); cv.width = W; cv.height = H; const k = cv.getContext("2d"); k.imageSmoothingQuality = "high"; if (im) filled(k, im, im.naturalWidth, im.naturalHeight, W, H, f.blur, U); else shade(k, f.shade, W, H); kept = { key, cv }; } g.drawImage(kept.cv, 0, 0, W, H); } }
    if (f.dark > 0 && f.kind !== "shade") { g.globalAlpha = f.dark; g.fillStyle = "#000"; g.fillRect(0, 0, W, H); } g.restore();
  };
  // the frame is drawn by the base: colour first, then it asks for the mattes, then the clips. The canvas goes in between.
  let due = false; const df0 = drawFrame; drawFrame = function (...a) { due = !!frame(); try { return df0(...a); } finally { due = false; } };
  const mat0 = matteTracksAt; matteTracksAt = function (list) { const r = mat0(list); if (due) { due = false; NQ.backdrop(ctx2d, els.preview.width, els.preview.height, NQ.frameTime ?? state.time); } return r; }; const df1 = drawFrame; drawFrame = function (t = state.time, ...a) { NQ.frameTime = t; return df1(t, ...a); };
  const ready0 = NQ.ready; NQ.ready = async function () { await ready0(); const f = frame(); if (f?.kind !== "image" || !f.image) return; const m = getMedia(f.image); if (m && !picOf(f.image)) await loadMediaMetadata(m).catch(() => { }); };

  /* ── drawing: how the video stands on it ── */
  const PIC = { video: 1, image: 1, comp: 1 };
  /** Is this the video (or a freeze, or a picture as large as it) that stands on the canvas? */
  NQ.framed = function (c, t = state.time) { if (!frame() || !PIC[c.kind] || NQ.lens || NQ.camHidden() || runtime.compDepth || c.parent || c.props?.cam || NQ.pinned(c)) return false; if (c.track === "V1") return true; const s = rest().s, v = NQ.view(t) || { s: 1 }, b = boxOf(c, evalProps(c, t), project.width, project.height, t); return b.hw * 2 >= project.width * .9 * v.s || b.hh * 2 >= project.height * .9 * v.s; };
  /** The real box of a picture on screen (the base counts a picture that does not fill the frame as if it did). */
  function boxOf(c, p, W, H, t) { const b = clipBounds(c, p, W, H, t), m = c.kind === "comp" ? getComp(c.compId) : getMedia(c.mediaId); if (!m || !(m.width > 0) || p.fit === "stretch") return b; const w = m.width * (1 - ((+p.cropL || 0) + (+p.cropR || 0)) / 100), h = m.height * (1 - ((+p.cropT || 0) + (+p.cropB || 0)) / 100), k = (p.fit === "cover" ? Math.max(W / w, H / h) : p.fit === "none" ? 1 : Math.min(W / w, H / h)) * (+p.scale || 1) * (NQ.view(NQ.camTime ?? t) || { s: 1 }).s; return { ...b, hw: w * k / 2, hh: h * k / 2 }; }
  let on = null; const ev0 = evalProps; evalProps = function (c, t) { const p = ev0(c, t); if (on && on.id === c.id) p.cornerRadius = Math.max(+p.cornerRadius || 0, on.r); return p; };
  /** A transition that opens the picture bit by bit opens its shadow and border with it. */
  function open(p, W, H) { const g = ctx2d; if (p._wipe) { const k = p._wipe; g.beginPath(); if (p._wipeDir === "right") g.rect(W * k, 0, W * (1 - k), H); else if (p._wipeDir === "up") g.rect(0, 0, W, H * (1 - k)); else if (p._wipeDir === "down") g.rect(0, H * k, W, H * (1 - k)); else g.rect(0, 0, W * (1 - k), H); g.clip(); } if (p._shapes) for (const [type, k] of p._shapes) clipTransitionShape(type, k, W, H); if (p._iris != null) { g.beginPath(); g.arc(W / 2, H / 2, Math.max(.01, 1 - p._iris) * Math.hypot(W, H) * .55, 0, Math.PI * 2); g.clip(); } }
  function stand(c, W, H, t, f, k, layered) {
    const p = evalProps(c, t), b = boxOf(c, p, W, H, t), U = Math.min(W, H) / 1080, x0 = b.cx - b.hw, y0 = b.cy - b.hh; if (!b.rot && x0 <= .5 && y0 <= .5 && b.cx + b.hw >= W - .5 && b.cy + b.hh >= H - .5 && f.round * k < 1) return;
    const a = layered ? 1 : lim(p.opacity ?? 1, 0, 1), R = Math.min(Math.max(f.round * U, (+p.cornerRadius || 0) * rest().s) * k, b.hw, b.hh), e = f.border * U * k, box = (g, d) => { g.beginPath(); g.roundRect(-b.hw - d, -b.hh - d, 2 * (b.hw + d), 2 * (b.hh + d), Math.max(0, R + (R > 0 ? d : 0))); }, first = c.nqGone || C.under(t)?.id === c.id, sx = Math.max(.001, p._sx ?? 1), sy = Math.max(.001, p._sy ?? 1); if (sx < .02 || sy < .02) return;
    if (f.shadow > 0 && first && a > .01) {
      const q = 8, w = Math.ceil(W / q), h = Math.ceil(H / q), s = plain("nqShade", w, h), soft = (16 + 54 * f.shadow) * U * k; s.filter = `blur(${(soft / q).toFixed(2)}px)`; s.fillStyle = "#000"; s.setTransform(1 / q, 0, 0, 1 / q, b.cx / q, (b.cy + soft * .45) / q); s.rotate(b.rot); s.scale(sx, sy); box(s, e); s.fill(); s.filter = "none";
      const g = ctx2d; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); open(p, W, H); g.filter = "none"; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "low"; g.globalAlpha = a * (.2 + .5 * f.shadow); g.drawImage(s.canvas, 0, 0, w * q, h * q); g.restore();
    }
    if (e > .2) { const g = ctx2d; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); open(p, W, H); g.translate(b.cx, b.cy); g.rotate(b.rot); g.scale(sx, sy); g.filter = "none"; g.globalAlpha = a; { const m = PT.clean(f.paint?.border); g.fillStyle = m ? PT.brush(g, m, { x: -b.hw - e, y: -b.hh - e, w: 2 * (b.hw + e), h: 2 * (b.hh + e) }, t) : f.borderColor; } box(g, e); g.fill(); g.restore(); }
  }
  const pic0 = drawClipPicture; drawClipPicture = function (c, W, H, t, layered) {
    const f = frame(); if (!f || !NQ.framed(c, t)) return pic0(c, W, H, t, layered); const s = rest().s, v = NQ.view(NQ.camTime ?? t) || { s: 1 }; stand(c, W, H, t, f, v.s / s, layered);
    const was = on; on = { id: c.id, r: f.round * Math.min(W, H) / 1080 / s }; try { return pic0(c, W, H, t, layered); } finally { on = was; }
  };

  /* ── on the video: drag its corner to resize it, the middle to move it, the dot to round it (hands.js asks here) ── */
  NQ.frameGrip = function (c, t, g) {
    const f = frame(); if (!f || c.track !== "V1" || !NQ.framed(c, t) || !g.still && !g.ratio) return null; const p = c.props, v = NQ.view(t), r = rest(); if (c.keyframes?.scale || c.keyframes?.x || (+p.scale || 1) !== 1 || +p.x || +p.y || +p.rotation || !v || Math.abs(v.s - r.s) > .001) return null;
    const w0 = g.b.w, s0 = f.size, W = project.width, H = project.height; return { ...g, still: false, turn: false, crop: false, cut: null, canvas: true, set(n) { f.size = r3(lim(s0 * n.w / w0, .3, 4)); f.x = r3(lim((n.x - W / 2) / W, -.5, .5)); f.y = r3(lim((n.y - H / 2) / H, -.5, .5)); soon(); }, round: { v: f.round * Math.min(W, H) / 1080, max: Math.min(g.b.w, g.b.h) / 2, set: (x) => { f.round = Math.round(x * 1080 / Math.min(W, H)); soon(); } }, say: () => pct(f.size) };
  };
  let later = 0; const soon = () => { clearTimeout(later); later = setTimeout(() => { put("canvas", project.nqFrame); if (NQ.ui.tab() === "canvas") paneDraw(); }, 160); };

  /* ── the Canvas panel ── */
  const SHAPES = [["1920x1080", "16:9"], ["1080x1920", "9:16"], ["1080x1080", "1:1"], ["1440x1080", "4:3"]], main = () => project.clips.find((c) => c.track === "V1" && PIC[c.kind]);
  NQ.setFrame = function (o) { project.nqFrame = o ? clean({ ...NEW, ...get("canvas", {}), ...project.nqFrame, ...o }) : null; if (project.nqFrame) put("canvas", project.nqFrame); };
  async function own(files) { const f = [...files].find((x) => /^image\//.test(x.type)); if (!f) { toast("Choose a picture (JPG or PNG)"); return; } const [m] = await importFiles([f]); if (!m) return; change(() => NQ.setFrame({ kind: "image", image: m.id })); paneDraw(); }
  function ownShape() { const m = getMedia(main()?.mediaId); return m && m.width > 0 ? `${m.width - m.width % 2}x${m.height - m.height % 2}` : null; }
  const thumbs = new Map(), thumb = (k) => { if (!thumbs.has(k)) { const c = document.createElement("canvas"); c.width = 128; c.height = 72; shade(c.getContext("2d"), k, 128, 72); thumbs.set(k, c.toDataURL("image/jpeg", .85)); } return thumbs.get(k); };
  PANES.canvas = () => {
    const f = frame(), set = (o) => change(() => { NQ.setFrame(o); }), go = (o) => { set(o); paneDraw(); }, size = `${project.width}x${project.height}`, mine = ownShape(), kind = f ? f.kind : "off", kinds = [["off", "None"], ["shade", "Shade"], ["image", "Picture"], ["blur", "Blur"], ["color", "Colour"]];
    const many = (k) => ({ get: () => project.nqFrame?.paint?.[k], set: (m) => { const paint = PT.all({ ...project.nqFrame.paint, [k]: m }), { paint: _, ...rest } = project.nqFrame; project.nqFrame = { ...rest, ...(paint ? { paint } : {}) }; put("canvas", project.nqFrame); }, after: paneDraw });
    const live = (label, k, a, b, st, fmt) => F.range(label, f[k], a, b, st, (v) => { project.nqFrame = { ...project.nqFrame, [k]: v }; put("canvas", project.nqFrame); }, fmt), pics = project.media.filter((m) => m.kind === "image" && !/^still_|freeze/i.test(m.name || "") && picOf(m.id)).slice(-8), pickFile = el("input", { type: "file", accept: "image/*", class: "nq-hide", "aria-label": "Your picture", onchange: () => own(pickFile.files) });
    const most = (() => { const m = getMedia(main()?.mediaId); if (!m || !m.width) return 1; const w = project.width / m.width, h = project.height / m.height; return Math.max(1, r3(Math.max(w, h) / Math.min(w, h))); })();
    return [el("h2", {}, "Canvas"), el("div", { class: "nq-f" }, el("div", { class: "nq-l" }, "Shape of the video"), el("div", { class: "nq-seg" }, SHAPES.map(([v, t]) => el("button", { type: "button", class: v === size ? "on" : null, "aria-pressed": String(v === size), onclick: () => { setCanvasSize(...v.split("x").map(Number)); NQ.redraw(); paneDraw(); NQ.ui.insp(); } }, t))), mine && mine !== size && !SHAPES.some(([v]) => v === mine) && el("button", { type: "button", class: "nq-all", onclick: () => { setCanvasSize(...mine.split("x").map(Number)); NQ.redraw(); paneDraw(); } }, "Same shape as the recording")),
      el("div", { class: "nq-f" }, el("div", { class: "nq-l" }, "Behind the video"), el("div", { class: "nq-seg nq-wrap" }, kinds.map(([v, t]) => el("button", { type: "button", class: v === kind ? "on" : null, "aria-pressed": String(v === kind), onclick: () => go(v === "off" ? null : { kind: v, ...(v === "blur" && !(f?.blur > 0) ? { blur: 40, dark: .25 } : {}), ...(v === "image" && kind === "blur" ? { blur: 0, dark: 0 } : {}) }) }, t)))),
      !f && note("Put a shade, a picture or the blurred video behind your recording. It gets a little smaller, with round corners and a shadow. A zoom fills the whole screen again."),
      kind === "shade" && el("div", { class: "nq-shades" }, Object.entries(SHADES).map(([k, s]) => el("button", { type: "button", class: k === f.shade ? "on" : null, title: s[0], "aria-label": s[0], style: `background-image:url(${thumb(k)})`, onclick: () => go({ shade: k }) }))),
      kind === "image" && el("div", { class: "nq-shades" }, pics.map((m) => el("button", { type: "button", class: m.id === f.image ? "on" : null, title: m.name, "aria-label": m.name, style: `background-image:url("${m.src}")`, onclick: () => go({ image: m.id }) }))), kind === "image" && F.btn(pics.length ? "Another picture" : "Choose a picture", () => pickFile.click(), pics.some((m) => m.id === f.image) ? "" : "main"), pickFile,
      kind === "color" && F.color("Colour", project.background || "#000000", (v) => { project.background = v; }, many("color")), (kind === "image" || kind === "blur") && live("Blur", "blur", kind === "blur" ? 4 : 0, 100, 1), (kind === "image" || kind === "blur") && live("Darker", "dark", 0, .8, .01, pct),
      f && el("div", { class: "nq-g" }, el("b", {}, "Your video on it"), live("Size", "size", .4, Math.max(1, most), .01, pct), live("Round corners", "round", 0, 120, 1), live("Shadow", "shadow", 0, 1, .01, pct), live("Border", "border", 0, 40, .5), f.border > 0 && F.color("Border colour", f.borderColor, (v) => { project.nqFrame = { ...project.nqFrame, borderColor: v }; }, many("border")), f.x || f.y ? F.btn("Back to the middle", () => go({ x: 0, y: 0 })) : note("Drag the video on the canvas to move it, or its corner to resize it.")), ...(NQ.markRows ? NQ.markRows() : [])].filter(Boolean);
  };
  NQ.CANVAS = { SHADES, KINDS, NEW, clean };
})();

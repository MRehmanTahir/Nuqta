/* Dragging the playhead fast, or jumping far: the player of the clip there still has to load. Until it has something to show, a small
   picture of that moment stands in, so there is always something to see. Never while playing and never in the finished video. */
"use strict";
(() => {
  const NQ = window.NQ; if (/[?&]exportJob=/.test(location.search)) return;
  const sheets = new Map(), maps = new Map(), cells = [], KEEP = 5, busy = () => state.playing || state.exporting || state.rendering || state.gesture || runtime.jobHold; let going = false, timer = 0;
  async function load(m) { const r = await fetch("/api/lite/stills?src=" + encodeURIComponent(m.src)); if (!r.ok) return null; const i = JSON.parse(r.headers.get("X-Stills")); return { ...i, blob: await r.blob() }; }
  /** The recordings on the timeline one after the other, in quiet moments. */
  async function work() {
    if (going) return; going = true; try { for (;;) { while (busy() || document.hidden) await new Promise((r) => setTimeout(r, 800)); const used = new Set(project.clips.filter((c) => c.kind === "video").map((c) => c.mediaId)), m = project.media.find((x) => x.kind === "video" && used.has(x.id) && x.src?.startsWith("/media/") && !sheets.has(x.src)); if (!m) return; let s = null; try { s = await load(m); } catch { } sheets.set(m.src, s); await new Promise((r) => setTimeout(r, NQ.viewOnly ? 1500 : 300)); } } finally { going = false; }
  }
  setInterval(() => { if (!timer && state.connected) timer = setTimeout(() => { timer = 0; work(); }, 1500); }, 4000);
  /** The sheet as a picture ready to draw from; only the last few are kept that way. */
  function map(src) { let b = maps.get(src); if (b) { maps.delete(src); maps.set(src, b); return b.im || null; } const s = sheets.get(src); if (!s) return null; b = { im: null }; maps.set(src, b); createImageBitmap(s.blob).then((im) => { if (maps.get(src) === b) { b.im = im; NQ.redraw?.(); } else im.close(); }, () => { }); while (maps.size > KEEP) { const k = maps.keys().next().value; maps.get(k).im?.close(); maps.delete(k); } return null; }
  /** Pictures that stand in for these clips at t, or null when one of them has none yet. */
  NQ.standIn = (clips, t) => { const out = new Map(); let i = 0; for (const c of clips) { const m = getMedia(c.mediaId), s = m && sheets.get(m.src), im = s && map(m.src); if (!im) return null; const w = im.width / s.cols, h = im.height / s.rows, n = Math.min(s.n - 1, Math.max(0, Math.round(mediaTimeAt(c, t) / s.dur * s.n))), cv = cells[i] || (cells[i] = document.createElement("canvas")); i++; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } cv.getContext("2d").drawImage(im, (n % s.cols) * w, (n / s.cols | 0) * h, w, h, 0, 0, w, h); cv.displayWidth = w; cv.displayHeight = h; cv._fcScale = m.height > 0 ? h / m.height : 1; out.set(c.id, cv); } return out; };
  NQ.hasStill = (c) => !!sheets.get(getMedia(c.mediaId)?.src); NQ.stillsReady = () => [...sheets.values()].filter(Boolean).length;
})();

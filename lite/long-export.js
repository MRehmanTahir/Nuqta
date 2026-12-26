/* Making the finished file of a long video. The base opens a player for every clip of the whole video before the first picture
   (also for a piece of one second), keeps them all, and reads every sound file: with hundreds of clips the browser's few lines to
   the server are taken and everything waits. Here: only what is near the picture being made, and only the sounds of the piece. */
"use strict";
(() => {
  const NQ = window.NQ, BEHIND = 1.5, AHEAD = 2.5; let span = null, at = 0, swept = 0; const works = new Set();
  const all0 = mediaClips; mediaClips = function () { const l = all0(); if (!span) return l; const [a, b] = span; return l.filter((c) => c.start < b && c.start + c.duration > a); };
  const go = (t) => { at = t; span = [t - BEHIND, t + AHEAD]; };
  /* The sound of a long video is mixed in pieces: in one go every one of the hundreds of clips is worked on for the whole length.
     The pieces overlap a little and glide into each other; with sound effects on, each starts some seconds early so that they have
     settled. An effect that keeps its own beat (pitch) stays in one go. */
  const PIECE = 20, GLIDE = .05, RATE = 48000; let raw = null;
  const wav0 = encodeWAV; encodeWAV = function (buf) { if (raw) { raw.buf = buf; return raw; } return wav0(buf); };
  const effects = () => { const l = [...(project.master?.fx || []), ...(project.tracks || []).flatMap((t) => t.fx || []), ...(project.buses || []).flatMap((x) => x.fx || []), ...all0().flatMap((c) => c.fx || [])].filter((e) => e && e.on !== false); return l.some((e) => e.type === "pitch") ? -1 : l.length ? 6 : 0; };
  const mix0 = renderAudioMix; window.NQ.mixWhole = mix0; renderAudioMix = async function (a, b) {
    const was = span, early = effects(); try {
      if (b - a < PIECE * 1.5 || early < 0) { span = [a, b]; return await mix0(a, b); }
      const n = Math.ceil((b - a) / PIECE), total = Math.ceil((b - a) * RATE) + 1, out = new Int16Array(total * 2); let any = false, tail = null;
      for (let i = 0; i < n; i++) {
        if (renderCancelled) throw new Error("cancelled");
        const s = a + i * PIECE, from = i ? Math.max(a, s - Math.max(GLIDE, early)) : a, to = i === n - 1 ? b : s + PIECE + GLIDE, box = raw = {}; span = [from, to]; let r; try { r = await mix0(from, to); } finally { raw = null; }
        const buf = r === box ? box.buf : null, l = buf?.getChannelData(0), rt = buf && (buf.numberOfChannels > 1 ? buf.getChannelData(1) : l); if (buf) any = true;
        const at0 = Math.round((s - a) * RATE), skip = Math.round((s - from) * RATE), g = Math.round(GLIDE * RATE), len = Math.min(total - at0, i === n - 1 ? total : Math.round(PIECE * RATE));
        for (let k = 0; k < len; k++) { let x = l ? l[skip + k] || 0 : 0, y = l ? rt[skip + k] || 0 : 0; if (tail && k < g) { const f = k / g; x = x * f + tail[0][k] * (1 - f); y = y * f + tail[1][k] * (1 - f); } x = x < -1 ? -1 : x > 1 ? 1 : x; y = y < -1 ? -1 : y > 1 ? 1 : y; const o = (at0 + k) * 2; out[o] = x < 0 ? x * 32768 : x * 32767; out[o + 1] = y < 0 ? y * 32768 : y * 32767; }
        tail = i < n - 1 ? [l ? l.slice(skip + len, skip + len + g) : new Float32Array(g), l ? rt.slice(skip + len, skip + len + g) : new Float32Array(g)] : null;
        if (state.exporting) els.exportProgress.style.width = (5 * (i + 1) / n).toFixed(1) + "%"; await new Promise((ok) => setTimeout(ok, 0));
      }
      if (!any) return null; const head = new ArrayBuffer(44), v = new DataView(head), w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); }, size = out.byteLength;
      w(0, "RIFF"); v.setUint32(4, 36 + size, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, size, true);
      return new Blob([head, out], { type: "audio/wav" });
    } finally { span = was; }
  };
  const players0 = useOriginalPlayers; useOriginalPlayers = async function () { if (state.exporting && exportWindow) go(exportWindow.start); return players0(); };
  const cors0 = armExportCors; armExportCors = async function () { if (state.exporting && exportWindow && !project.media.some((m) => m.kind === "video" && isCrossOriginSrc(m.src))) go(exportWindow.start); return cors0(); };
  // the picture comes straight from the file where that works; a player for such a clip would only take a line
  const pre0 = prefetchExportVideos; prefetchExportVideos = function (t) {
    if (!span || !runtime.exportDecode) return pre0(t); const d = runtime.exportDecode; for (const [id, s] of d.sources) if (s) { const c = getClip(id) || virtualClip(id); if (c) works.add(getMedia(c.mediaId)?.src); }
    const one = mediaClips; mediaClips = () => one().filter((c) => !works.has(getMedia(c.mediaId)?.src)); try { pre0(t); } finally { mediaClips = one; }
  };
  const seek0 = seekVideosTo; seekVideosTo = async function (t, o) {
    if (span) { go(t); if (Math.abs(t - swept) > 1) { swept = t; for (const id of [...runtime.clipEls.keys()]) { const c = getClip(id) || virtualClip(id); if (!c || c.start > t + AHEAD || c.start + c.duration < t - BEHIND) releaseClipEl(id); } } }
    return seek0(t, o);
  };
  // a recording that gives no picture for so long is read by a player instead; the base waits a minute and then gives the whole export up
  const PATIENCE = 12000, read0 = exportDecodeFrame; exportDecodeFrame = async function (c, t) {
    const d = runtime.exportDecode; let timer = 0; const late = new Promise((ok) => { timer = setTimeout(() => ok("late"), PATIENCE); }), r = await Promise.race([read0(c, t), late]); clearTimeout(timer); if (r !== "late") return r;
    if (runtime.exportDecode === d && d) { const s = d.sources.get(c.id); d.sources.set(c.id, null); d.opening.delete(c.id); runtime.exportFrames.delete(c.id); try { s?.close(); } catch { } works.delete(getMedia(c.mediaId)?.src); NQ.lateReads = (NQ.lateReads || 0) + 1; console.warn("[Nuqta] no picture for 12 s, a player takes over:", c.id); } return false;
  };
  const fast0 = fastExport; fastExport = async function (...a) { if (exportBusy()) return fast0(...a); works.clear(); swept = -9; try { return await fast0(...a); } finally { span = null; } };
})();

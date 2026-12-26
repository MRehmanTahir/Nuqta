/* Long videos play smoothly. The base keeps a player and a sound chain open for every clip of the video, draws the whole timeline
   anew for every small picture and sound wave that is ready, and pulls the sound to the playhead whenever the picture was late:
   fine for a short video, and at some hundred clips the picture stops and the voice breaks. Here:
   - only the clips near the playhead have a player; the others get theirs a few seconds before their turn;
   - the playhead follows the sound, never the other way round; a small difference is made up by a slightly different speed;
   - what only fills the timeline (pictures, waves) waits while the video plays;
   - the preview tab makes no timeline at all.
   Making the finished video does not go through here. */
"use strict";
(() => {
  const NQ = window.NQ, VIEW = !!NQ.viewOnly, lim = (v, a, b) => Math.min(b, Math.max(a, v)); if (/[?&]exportJob=/.test(location.search)) return;
  const making = () => state.exporting || state.rendering, nowMs = () => performance.now(), media = (c) => c.kind === "video" || c.kind === "audio";

  /* ── players: only near the playhead ── */
  const AHEAD = 5, BEHIND = 3, near = (c, t, a, b) => c.start - a <= t && clipEnd(c) + b > t;
  let few = null; const all0 = mediaClips; mediaClips = function () { const l = all0(); return few || l; };
  function close(t) { for (const id of [...runtime.clipEls.keys()]) { if (lateVoices.has(id)) continue; const c = getClip(id) || virtualClip(id); if (!c || !near(c, t, AHEAD * 2 * Math.max(1, Math.abs(playRate())), BEHIND * 2)) releaseClipEl(id); } }
  NQ.players = () => runtime.clipEls.size;

  /* ── the sound leads ── */
  const S = new Map();   // clip id → { el, sig, seek: when it was last put somewhere, off: its speed is being corrected }
  let hold = 0, holdAt = 0, jump = false, swept = 0;
  const play0 = play; play = function (...a) { const was = state.playing, r = play0(...a); if (!was && state.playing && playRate() > 0 && !making()) { hold = nowMs() + 700; holdAt = state.time; jump = true; syncMedia(); } return r; };
  const set0 = setTime; setTime = function (...a) { const r = set0(...a); if (state.playing) { jump = true; holdAt = state.time; hold = nowMs() + 500; } return r; };
  const put = (el, mt, s) => { try { el.currentTime = mt; } catch { } s.seek = nowMs(); s.off = false; };

  const sync0 = syncMedia; syncMedia = function (from = null) {
    if (making()) { few = null; return sync0(from); }
    const now = nowMs(), rate = playRate(), lo = Math.min(from ?? state.time, state.time);
    if (now - swept > 1500) { swept = now; close(state.time); for (const id of S.keys()) if (!runtime.clipEls.has(id)) S.delete(id); }
    if (!state.playing || rate < 0) {   // standing still or backwards: as before, for the clips here only; the sound waits at its place, so that play starts at once
      few = all0().filter((c) => media(c) && (near(c, state.time, rate < 0 ? 1 : 0, .5) || runtime.clipEls.get(c.id)?.paused === false)); try { sync0(from); } finally { few = null; }
      if (!state.playing && now - lastSet > 180) for (const c of all0()) if (media(c) && clipRenders(c) && near(c, state.time, 1.5, 0)) { const el = getClipEl(c); if (!el || !el.paused || el.seeking || el.readyState < 1) continue; const mt = mediaTimeAt(c, Math.max(state.time, c.start)); if (Math.abs(el.currentTime - mt) > .04 && Math.abs(mt - (el._nqPut ?? -9)) > .001) { el._nqPut = mt; try { el.currentTime = mt; } catch { } } }
      return;
    }
    if (hold && state.time !== holdAt) state.time = holdAt;   // everything that sounds here starts first
    const t = state.time, live = [], rest = [];
    for (const c of all0()) { if (!media(c)) continue; if (clipRenders(c) && activeAt(c, t)) live.push(c); else if (near(c, lo, AHEAD * Math.max(1, rate), .6) || lateVoices.has(c.id) || runtime.clipEls.get(c.id)?.paused === false) rest.push(c); }
    few = rest; try { sync0(from); } finally { few = null; }   // what comes next, what just ended, short sounds a slow frame jumped over
    let lead = null, waiting = false; const moved = jump; jump = false;
    for (const c of live) {
      const el = getClipEl(c); if (!el) continue; const p = evalProps(c, t), eff = lim(lim(+p.speed || 1, .1, 8) * rate, .0625, 16), mt = mediaTimeAt(c, t), sig = c.start + "|" + mediaTimeAt(c, c.start) + "|" + p.speed, chain = runtime.clipGain.get(c.id), loud = clipAudioGain(p) > 1e-3; let s = S.get(c.id); if (!s || s.el !== el) S.set(c.id, s = { el, sig, seek: 0, off: false, from: 0, new: true });
      const err = (el.currentTime - mt) / eff, changed = s.sig !== sig; s.sig = sig;
      if (chain?.vol) driveClipChain(chain, c, p, t); else el.volume = lim(clipAudioGain(p), 0, 1);
      if (Math.abs(err) > .04 && (moved || changed || s.new || el.paused) && !el.seeking) put(el, mt, s); s.new = false;
      if (el.paused) { el.playbackRate = eff; s.from = el.currentTime; el.play().catch(() => { }); }
      const ready = !el.seeking && el.readyState >= 3 && !el.ended; if (hold && !el.error && !el.ended && mt < (el.duration || 1e9) - .1 && (c.kind === "audio" || loud || el.readyState < 2) && (!ready || el.currentTime <= mt + .001)) waiting = true;
      if (hold || !ready) continue;
      if (c.kind === "audio" && loud && now - s.seek > 250 && Math.abs(err) < 2 && (!lead || eff === rate && lead.eff !== rate)) lead = { c, err, eff };
      s.err = err; s.eff = eff;
    }
    if (hold && (!waiting || now > hold)) hold = 0;
    if (hold) return;
    // the playhead goes to where the sound is, softly
    const fix = lead ? (Math.abs(lead.err) < .012 ? 0 : lim(lead.err * .2, -.03, .03)) : 0; if (fix) state.time = Math.max(0, t + fix);
    for (const c of live) {
      const s = S.get(c.id), el = s?.el; if (!el || s.err == null) continue; const err = s.err - (lead ? lead.err : 0), eff = s.eff; s.err = null; let want = eff;
      if (c !== lead?.c) { if (Math.abs(err) > .4 && now - s.seek > 1500) { put(el, mediaTimeAt(c, t + (lead ? lead.err : 0)), s); continue; } if (s.off ? Math.abs(err) > .02 : Math.abs(err) > (c.kind === "audio" ? .07 : .05)) { s.off = true; want = eff * (1 - lim(err * .8, -.06, .06)); } else s.off = false; }
      if (Math.abs(el.playbackRate - want) > .002) try { el.playbackRate = lim(want, .0625, 16); } catch { }
    }
  };
  /* The playhead dragged by hand: a new place for each movement would throw away the picture that was just being fetched, and none
     would ever show. So a player finishes the picture it is at, and then goes straight to where the playhead is by then. */
  let lastSet = 0, rest = 0; const late = new WeakSet(); NQ.moving = () => !state.playing && !making() && nowMs() - lastSet < 250;
  function seekTo(c, el) { const mt = mediaTimeAt(c, state.time); if (Math.abs(el.currentTime - mt) <= .02) return; if (el.seeking && el.readyState >= 1 && nowMs() - (el._nqAt || 0) < 900) { if (!late.has(el)) { late.add(el); el.addEventListener("seeked", () => { late.delete(el); if (!state.playing && !making() && !runtime.sampling && !runtime.jobHold) try { drawFrame(); } catch { } const q = getClip(c.id) || virtualClip(c.id); if (!state.playing && !making() && q && runtime.clipEls.get(c.id) === el && activeAt(q, state.time)) seekTo(q, el); }, { once: true }); } return; } el._nqAt = nowMs(); try { el.currentTime = mt; } catch { } }
  const seek0 = seekMediaWhilePaused; seekMediaWhilePaused = function (...a) { if (making()) return seek0(...a); if (state.playing) return; lastSet = nowMs(); clearTimeout(rest); rest = setTimeout(() => NQ.redraw?.(), 280); if (state.gesture) for (const [id, el] of [...runtime.clipEls]) if (el.tagName === "VIDEO" && !el._nqShown && el.readyState < 2) { const c = getClip(id); if (!el._nqBorn) el._nqBorn = nowMs(); if (c && (NQ.hasStill?.(c) ? !near(c, state.time, 1, 1) : !near(c, state.time, 3, 3) && nowMs() - el._nqBorn > 120)) releaseClipEl(id); }   // passed by before it had anything to show
    for (const c of all0()) if (c.kind === "video" && activeAt(c, state.time) && clipRenders(c)) { const el = getClipEl(c); if (el) seekTo(c, el); } };

  /* a little more room for the sound, so that a busy moment is not heard */
  const audio0 = ensureAudio; ensureAudio = function () { if (runtime.audio) return runtime.audio; const A = window.AudioContext; if (!A) return audio0(); window.AudioContext = function () { return new A({ latencyHint: "playback" }); }; try { return audio0(); } finally { window.AudioContext = A; } };

  /* a player that never showed anything yet keeps the last picture on the screen instead of a black one; one that goes to another place shows its last picture itself */
  let blank = 0; const draw0 = drawFrame; drawFrame = function (t = state.time) {
    if (!making() && !runtime.sampling && (!state.gesture || nowMs() - lastSet < 250) && t === state.time) { const wait = project.clips.filter((c) => c.kind === "video" && activeAt(c, t) && c.disabled !== true && clipRenders(c) && (() => { const el = getClipEl(c); if (!el || el.error) return false; if (el.readyState >= 2) el._nqShown = true; return !el._nqShown; })()); if (wait.length) { const im = !state.playing && NQ.standIn?.(wait, t); if (im) { runtime.exportFrames = im; try { return draw0(t); } finally { runtime.exportFrames = null; } } if (!blank) blank = nowMs(); if (nowMs() - blank < 900) return; } else blank = 0; }
    return draw0(t);
  };

  /* ── the timeline: not while it plays, and not once for every small picture ── */
  if (VIEW) { rebuildClips = function () { state.dirtyTimeline = false; }; drawRuler = updateKfGraphs = renderBin = updateWorkArea = buildTrackDOM = ensureWave = function () { }; grabThumb = async function () { }; }
  else {
    let owed = false, timer = 0, last = 0; const soon = () => { if (state.playing) { owed = true; return; } if (!timer) timer = setTimeout(() => { timer = 0; if (state.playing) { owed = true; return; } state.dirtyTimeline = true; bin(); }, 350); };
    const bin0 = renderBin; let binOwed = false; const bin = () => { if (binOwed) { binOwed = false; bin0(); } };
    const reb0 = rebuildClips; rebuildClips = function (...a) { if (state.playing && !state.gesture && !NQROWS.due && nowMs() - last < 1200) { owed = true; state.dirtyTimeline = false; setTimeout(() => { if (owed && state.playing) { owed = false; last = 0; state.dirtyTimeline = true; } }, 1200); return; } last = nowMs(); return reb0(...a); };
    const pause0 = pause; pause = function (...a) { const r = pause0(...a); if (owed) { owed = false; soon(); } return r; };
    /* pictures and waves one after the other, in quiet moments */
    const jobs = []; let busy = false; const idle = (ms) => new Promise((r) => window.requestIdleCallback ? requestIdleCallback(r, { timeout: ms }) : setTimeout(r, 50));
    async function work() { if (busy) return; busy = true; while (jobs.length) { while (state.playing || making()) await new Promise((r) => setTimeout(r, 500)); await idle(1500); const j = jobs.shift(); try { await j(); } catch { } } busy = false; }
    const thumb0 = grabThumb; grabThumb = function (m) { return new Promise((ok, no) => { jobs.push(async () => { const r0 = renderBin, d = state.dirtyTimeline; renderBin = () => { binOwed = true; }; try { await thumb0(m); ok(); } catch (e) { no(e); } finally { renderBin = r0; if (!d) state.dirtyTimeline = false; soon(); } }); work(); }); };
    const wave0 = ensureWave, asked = new Set(); ensureWave = function (m) {
      if (!m || m.kind !== "audio" && m.kind !== "video") return; const have = runtime.wavePeaks.get(m.id); if (have && (have instanceof Float32Array || have.src === m.src) || asked.has(m.src)) return;
      if (!project.clips.some((c) => c.mediaId === m.id && c.kind === "audio")) return;   // nothing on the timeline shows it yet
      asked.add(m.src); jobs.push(async () => { asked.delete(m.src); const kept = runtime.audioBufs.has(m.src), d = state.dirtyTimeline; wave0(m); for (let i = 0; i < 400 && runtime.wavePeaks.get(m.id)?.pending; i++) await new Promise((r) => setTimeout(r, 25)); if (!d) state.dirtyTimeline = false; if (!kept) runtime.audioBufs.delete(m.src); soon(); }); work();
    };
    const reb1 = rebuildClips; rebuildClips = function (...a) { for (const c of project.clips) if (c.kind === "audio" && !runtime.wavePeaks.has(c.mediaId)) { const m = getMedia(c.mediaId); if (m) ensureWave(m); } return reb1(...a); };
  }
})();

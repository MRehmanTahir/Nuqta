/* The clips on the timeline, for long videos. The base throws every clip away and makes them all again for each change: at 1200 clips
   that is a third of a second, for one step of a drag too. Here only what is on the screen (and one screen to each side) exists, and
   a clip is made again only when something about it changed; moved, it just gets another place. Loaded before the other files,
   which add their own things to rebuildClips. */
"use strict";
(() => {
  const kept = new Map(), W = new WeakMap(); let wid = 0, from = 0, to = -1, pps = 0, zoomed = -1e4, fill = 0; const R = window.NQROWS = { due: false }, num = (o) => { if (!o) return 0; let n = W.get(o); if (!n) W.set(o, n = ++wid); return n; };
  const style = (el, k, v) => { if (el.style[k] !== v) el.style[k] = v; }, lane = () => [els.timelineScroll.scrollLeft, els.timelineScroll.clientWidth || 800];
  const EXTRA = ".track-overlap,.silence-span,.beat-band,.beat-tick";
  /** The clip as the base draws it (rebuildClips in app.js, fablecut); what it looks like depends on `sig` alone. */
  function make(c, tr, cls, pic, peaks, bar) {
    const div = document.createElement("div"); div.dataset.id = c.id; if (bar) { div.innerHTML = '<div class="clip-body"></div>'; return div; } let body = pic ? `<div class="thumbs" style="background-image:url('${pic}')"></div>` : ""; if (peaks) body += `<canvas class="wave"></canvas>`;
    const badge = (isMediaOffline(c.mediaId) ? "⚠ Offline · " : "") + (c.keyframes && Object.keys(c.keyframes).length ? "◆ " : "") + (c.transitionIn || c.transitionOut ? "⇄ " : "") + (clipMatte(c) ? "◐ " : ""), ch = c.kind === "audio" ? audioChannelShort(c.props?.audioChannel) : "";
    const label = c.kind === "text" ? "T · " + (c.props.text || "").split("\n")[0] : c.kind === "adjust" ? "FX · " + (c.name || "") : c.kind === "shape" ? "◆ · " + (c.name || "") : c.kind === "null" ? "✥ · " + (c.name || "") : c.kind === "comp" ? "▣ · " + ((getComp(c.compId) || {}).name || c.name || "missing comp") : (ch ? ch + " · " : "") + (c.name || "");
    body += `<div class="fade"></div><div class="clip-label">${badge}${escapeHtml(label)}</div>`;
    if (c.kind === "comp") { const comp = getComp(c.compId); div.title = comp ? `${comp.template ? "Template" : "Composition"} "${comp.name}" — double-click to open and edit${comp.template ? " · its fields are in the Inspector" : ""}` : "Its composition is missing"; if (comp && c.duration * state.pps >= label.length * 7 + 190) body += `<div class="comp-open-hint">Double-click to open</div>`; }
    div.innerHTML = `<div class="clip-body">${body}${clipKeyframesHtml(c)}</div>${transitionMarksHtml(c, tr.h)}${c.kind === "audio" ? volBandHtml(c, tr.h) + fadeGripsHtml(c) : ""}<div class="handle l"></div><div class="handle r"></div>`; return div;
  }
  /** Sounds that lie on one another in a lane: sorted once, not each with each. */
  function overlaps() {
    const by = new Map(); for (const c of project.clips) if (c.kind === "audio") by.has(c.track) ? by.get(c.track).push(c) : by.set(c.track, [c]);
    for (const [track, l] of by) { if (l.length < 2) continue; l.sort((a, b) => a.start - b.start); const got = []; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length && l[j].start < clipEnd(l[i]) - 1e-4; j++) { const a = l[j].start, b = Math.min(clipEnd(l[i]), clipEnd(l[j])); if (b - a > 1e-4 && b > from && a < to && !isCrossfaded(l[i], l[j])) got.push([a, b]); }
      if (!got.length) continue; got.sort((a, b) => a[0] - b[0]); const row = rowOf(track), one = [got[0]]; if (!row) continue; for (const g of got.slice(1)) { const z = one[one.length - 1]; if (g[0] <= z[1] + 1e-6) z[1] = Math.max(z[1], g[1]); else one.push(g); } for (const [a, b] of one) { const el = document.createElement("div"); el.className = "track-overlap"; el.style.left = a * state.pps + "px"; el.style.width = Math.max(2, (b - a) * state.pps) + "px"; el.title = "Overlapping audio"; row.appendChild(el); } }
  }
  const rowOf = (id) => els.tracks.querySelector(`[data-track="${id}"]`); let silent = null;
  rebuildClips = function () {
    fitTrackHeights(); const [x, w] = lane(), pad = tlPad(), now = performance.now(); R.due = false;
    // while the wheel zooms, every clip changes at every step: only the ones on the screen then, the rest a moment later
    const side = state.pps !== pps && now - zoomed < 250 ? .15 : 1; if (state.pps !== pps) zoomed = now; if (side < 1) { clearTimeout(fill); fill = setTimeout(() => { R.due = true; state.dirtyTimeline = true; noteActivity(); }, 220); }
    pps = state.pps; from = (x - side * w) / pps; to = (x + (1 + side) * w) / pps;
    style(els.tracksContent, "width", contentWidth() + "px"); style(els.tracksContent, "marginLeft", pad ? pad + "px" : ""); style(els.ruler, "width", w + "px");
    const rows = new Map(), order = new Map(); for (const r of els.tracks.children) { rows.set(r.dataset.track, r); order.set(r, []); } for (const e of els.tracks.querySelectorAll(EXTRA)) e.remove();
    const mats = project.clips.map((q) => [q, clipMatte(q)]).filter(([, m]) => m), isMat = (c) => mats.some(([q, m]) => m.track === c.track && clipRenders(q) && q.start < clipEnd(c) && c.start < clipEnd(q)), thumbs = trackSizeShowsThumbs(), seen = new Set();
    for (const c of project.clips) {
      if (!(c.start < to && c.start + Math.max(c.duration, 8 / pps) > from)) continue; const tr = trackOf(c), row = tr && rows.get(c.track); if (!row) continue; seen.add(c.id);
      const cls = `clip c-${c.kind}` + (state.selIds.has(c.id) ? " selected" : "") + (c.id === state.selId ? " primary" : "") + (isClipLocked(c) ? " locked" : "") + (c.disabled === true ? " disabled" : "") + (c.unlinked === true ? " unlinked" : "") + (mats.length && c.kind !== "audio" && isMat(c) ? " matte-src" : "") + (isMediaOffline(c.mediaId) ? " offline" : "");
      const bar = c.duration * pps < 9 && c.id !== state.selId, pic = bar ? null : c.kind === "video" && thumbs ? runtime.mediaAux.get(c.mediaId)?.thumb : null, peaks = !bar && c.kind === "audio" ? wavePeaksFor(c) : null, turning = c.keyframes || c.kind === "audio" && c.keyframes?.volume;
      const sig = bar ? "bar" + cls + tr.h + window.NQ?.typeOf?.(c) : JSON.stringify([c.duration, c.in, c.name, c.kind, c.mediaId, c.props, c.keyframes, c.transitionIn, c.transitionOut, c.fx, turning ? c.start : 0, pps, tr.h, c.id === state.selId && state.transFocus, num(peaks), c.kind === "comp" && getComp(c.compId)?.name, state.trackSize]) + (pic ? pic.length + pic.slice(-24) : "") + cls;
      let k = kept.get(c.id); if (!k || k.sig !== sig) { const div = make(c, tr, cls, pic, peaks, bar); div.className = cls + (peaks ? " has-wave" : ""); div.nqNew = true; if (k) k.div.replaceWith(div); kept.set(c.id, k = { div, sig, wave: !!peaks }); if (peaks) drawClipWave(div.querySelector(".wave"), c, tr.h); }
      style(k.div, "width", Math.max(8, c.duration * pps) + "px"); style(k.div, "left", c.start * pps + "px"); order.get(row).push(k.div);
    }
    for (const [id, k] of kept) if (!seen.has(id)) { k.div.remove(); kept.delete(id); }
    for (const [row, l] of order) { let at = row.firstChild; for (const d of l) { if (at === d) at = at.nextSibling; else row.insertBefore(d, at); } while (at) { const n = at.nextSibling; at.remove(); at = n; } }
    overlaps(); paintSilences(); paintBeats(); state.dirtyTimeline = false; updateWorkArea();
  };
  /** Without in and out marks there is nothing to measure. */
  const area0 = updateWorkArea; updateWorkArea = function () { if (project.inPoint == null || project.outPoint == null || project.outPoint <= project.inPoint) { document.getElementById("workDimL")?.classList.add("hidden"); document.getElementById("workDimR")?.classList.add("hidden"); return; } return area0(); };
  els.timelineScroll.addEventListener("scroll", () => { const [x, w] = lane(); if (state.pps !== pps || x / pps < from + (from > 0 ? .1 * w / pps : 0) || (x + w) / pps > to - .1 * w / pps) { R.due = true; state.dirtyTimeline = true; noteActivity(); } }, { passive: true });
  /** The clip's element; when it lies outside the screen the timeline goes there first. */
  R.bring = (id) => { const q = () => kept.get(id)?.div || null, c = project.clips.find((y) => y.id === id); if (q() || !c) return q(); els.timelineScroll.scrollLeft = Math.max(0, c.start * state.pps - els.timelineScroll.clientWidth * .35); R.due = true; rebuildClips(); return q(); };
  /* ── what is on the screen at t: one look through the list, not one for each lane ── */
  visibleClipsAt = function (t) {
    const got = []; for (const c of project.clips) if (t >= c.start && t < c.start + c.duration && c.disabled !== true) got.push(c); if (!got.length) return got;
    const at = new Map(); let n = 0; for (let i = TRACKS.length - 1; i >= 0; i--) if (TRACKS[i].kind === "video" && isTrackEnabled(TRACKS[i].id)) at.set(TRACKS[i].id, n++); return got.filter((c) => at.has(c.track)).sort((a, b) => at.get(a.track) - at.get(b.track) || a.start - b.start);
  };
  /* ── undo steps: a step is the whole timeline as text, 1.8 MB in a long video. Only the newest is kept whole, each older one as
     what differs from the step after it. Used like the list it was. ── */
  class Steps {
    constructor(l) { this.l = []; if (l) for (const x of l) this.push(x); }
    get length() { return this.l.length; } set length(n) { if (!n) this.l = []; else while (this.l.length > n) this.pop(); }
    static diff(a, b) { if (typeof a !== "string" || typeof b !== "string") return a; const n = Math.min(a.length, b.length); let p = 0, s = 0; for (let k = 4096; k;) { if (p + k <= n && a.slice(p, p + k) === b.slice(p, p + k)) p += k; else k >>= 3; } while (p < n && a.charCodeAt(p) === b.charCodeAt(p)) p++; for (let k = 4096; k;) { if (p + s + k <= n && a.slice(a.length - s - k, a.length - s) === b.slice(b.length - s - k, b.length - s)) s += k; else k >>= 3; } while (p + s < n && a.charCodeAt(a.length - 1 - s) === b.charCodeAt(b.length - 1 - s)) s++; return p + s > 2000 ? { p, s, m: JSON.parse(JSON.stringify(a.slice(p, a.length - s))) } : a; }
    static whole(x, next) { return x && typeof x === "object" && x.m !== undefined ? next.slice(0, x.p) + x.m + next.slice(next.length - x.s) : x; }
    push(...xs) { for (const x of xs) { const n = this.l.length; if (n) this.l[n - 1] = Steps.diff(this.l[n - 1], x); this.l.push(x); } return this.l.length; }
    pop() { const x = this.l.pop(), n = this.l.length; if (n) this.l[n - 1] = Steps.whole(this.l[n - 1], x); return x; }
    shift() { const x = this.l.length ? this.at(0) : undefined; this.l.shift(); return x; }
    at(i) { let x = this.l[this.l.length - 1]; for (let k = this.l.length - 2; k >= i; k--) x = Steps.whole(this.l[k], x); return x; }
    all() { const out = new Array(this.l.length); let x; for (let k = this.l.length - 1; k >= 0; k--) out[k] = x = Steps.whole(this.l[k], x); return out; }
    [Symbol.iterator]() { return this.all()[Symbol.iterator](); } copy() { const n = new Steps(); n.l = this.l.slice(); return n; } slice() { return this.copy(); }
    lastIndexOf(v) { return this.all().lastIndexOf(v); } some(f) { return this.all().some(f); } reverse() { return this.all().reverse(); } splice(a, n, ...x) { const l = this.all(), r = l.splice(a, n, ...x); this.l = new Steps(l).l; return r; }
  }
  for (const k of ["undo", "redo"]) { let v = new Steps(runtime[k]); Object.defineProperty(runtime, k, { configurable: true, enumerable: true, get: () => v, set: (l) => { v = l instanceof Steps ? l.copy() : new Steps(l || []); } }); }
  /** Saved without the spaces that make it nice to read: a third of the size to send. */
  const text0 = projectText; projectText = () => text0();
  /** Nothing changed since the last save: the same text, no need to take both apart. */
  const edit0 = unsavedEdit; unsavedEdit = function () { return runtime.savedDoc && !runtime.saveTimer && !runtime.saveFailed && projectText() === runtime.savedDoc ? null : edit0(); };
  /** An agent's edit changes the timeline; the list of files on the left can follow a moment later. */
  let listAt = 0, listId = null; const apply0 = applyProject; applyProject = function (...a) { if (!state.connected || listId !== runtime.projectId || state.compCtx) { listId = runtime.projectId; return apply0(...a); } const bin = renderBin; renderBin = () => { clearTimeout(listAt); listAt = setTimeout(() => renderBin(), 350); }; try { return apply0(...a); } finally { renderBin = bin; } };
  /* A save that does not land must be seen: the disk is full, or the editor was closed behind the page. It tries again by itself. */
  let why = "", since = 0, bar = null; const put1 = putProject; putProject = async function (...a) { try { const r = await put1(...a); why = r.ok || r.status === 409 ? "" : await r.clone().json().then((j) => String(j.error || ""), () => ""); return r; } catch (e) { why = "no answer"; throw e; } };
  setInterval(() => {
    if (window.NQ?.viewOnly) return; const bad = runtime.saveFailed && !runtime.saveLine && !runtime.saveTimer; if (!runtime.saveFailed) { since = 0; bar?.remove(); bar = null; return; } if (!bad) return; if (!since) since = Date.now(); if (Date.now() - since < 2500) { return; }
    const full = /ENOSPC|no space/i.test(why), t = full ? "Not saved: the drive is full. Free some space; it saves by itself after that." : "Not saved yet: the editor does not answer. Keep this window open; it saves by itself when it is back."; if (!bar) { bar = document.createElement("div"); bar.id = "nqUnsaved"; bar.setAttribute("role", "alert"); document.body.append(bar); } if (bar.textContent !== t) bar.textContent = t; since = Date.now(); runtime.saving = saveNow();
  }, 1200);
  /** A video with many lanes opens at its main lane, not at the empty ones on top. */
  let seenIn = null; const all0 = rebuildClips; rebuildClips = function () { all0(); const id = runtime.projectId || ""; if (id === seenIn || !project.clips.length || !els.timelineScroll.clientHeight) return; seenIn = id; requestAnimationFrame(() => { const box = els.timelineScroll, v = els.tracks.querySelector('.track[data-track="V1"]')?.getBoundingClientRect(), b = box.getBoundingClientRect(); if (v?.height && box.scrollTop < 1 && v.bottom + 70 > b.bottom) box.scrollTop = v.bottom + 70 - b.bottom; }); };
  R.shown = () => { const out = []; for (const c of project.clips) { const k = kept.get(c.id); if (k) out.push([c, k.div]); } return out; };
  R.Steps = Steps; R.range = () => [from, to]; R.size = () => kept.size;
})();

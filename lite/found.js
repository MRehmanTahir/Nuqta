/* A video from any other recorder has no saved clicks. The computer looks for them in the picture and shows what it found; the user takes
   out the wrong ones, then the same auto effects as always are put on. Also: parts where nothing happens can be made faster. */
"use strict";
(() => {
  const NQ = window.NQ, { el, F, paneDraw, note } = NQ.ui, post = (b) => fetch("/api/lite/seen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "no answer"); return j; }), r3 = (v) => +(+v).toFixed(3);
  let job = null, bar = null; const got = new Map();   // mediaId → { clicks, waits, off:Set }
  const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`, plain = (c) => c.kind === "video" && c.track === "V1" && c.disabled !== true && !c.props?.cursor?.src;
  /** The video the user means: the picked one, the one at the playhead, or the first. */
  const mine = () => { const list = project.clips.filter(plain).sort((a, b) => a.start - b.start); return list.find((c) => c.id === state.selId) || list.find((c) => c.start <= state.time && clipEnd(c) > state.time) || list[0] || null; };
  const whenOf = (id, t) => { for (const c of project.clips.filter((x) => x.mediaId === id && plain(x)).sort((a, b) => a.start - b.start)) if (t >= c.in - .001 && t < mediaTimeAt(c, clipEnd(c))) { let a = c.start, b = clipEnd(c); for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (mediaTimeAt(c, m) < t) a = m; else b = m; } return (a + b) / 2; } return null; };
  async function search(c) {
    const m = getMedia(c.mediaId); if (!m || job) return; const j = job = { id: m.id, at: 0 }; paneDraw();
    try { while (job === j) { const r = await post({ src: m.src }); if (job !== j) return; if (r.clicks) { const had = (c.props.nqMarks || []).filter((q) => q.found).map((q) => q.t), off = new Set(r.clicks.map((q, i) => i).filter((i) => { const q = r.clicks[i]; return !(had.length ? had.some((t) => Math.abs(t - q.t) < .05) : q.sure); })); got.set(m.id, { ...r, off, open: true }); break; } j.at = r.at || 0; if (bar) { bar.style.width = Math.max(4, j.at * 100) + "%"; } await new Promise((k) => setTimeout(k, 350)); } } catch (e) { if (job === j) toast("Couldn't look through this video: " + e.message); }
    if (job === j) { job = null; paneDraw(); }
  }
  const stop = () => { job = null; post({ stop: true }).catch(() => { }); paneDraw(); };
  function use(id, run) {
    const g = got.get(id), put = g.clicks.filter((q, i) => !g.off.has(i)).map(({ t, x, y, box }) => ({ t, x, y, ...(box ? { box } : {}), found: 1 })), snap = undoSnapshot(); for (const c of project.clips) if (c.mediaId === id && plain(c)) { const hand = (c.props.nqMarks || []).filter((q) => !q.found), all = [...hand, ...put.filter((q) => !hand.some((h) => Math.abs(h.t - q.t) < .3))]; if (all.length) c.props.nqMarks = all; else delete c.props.nqMarks; }
    pushUndo(snap); g.open = false; scheduleSave(); if (put.length) run({ say: true }); else { NQ.auto.remove(); paneDraw(); }
  }
  /** Still parts of this video that are on the timeline now, at normal speed. */
  const still = (id) => (got.get(id)?.waits || []).map(([a, b]) => [whenOf(id, a), whenOf(id, b)]).filter(([a, b]) => a != null && b != null && b - a > 1.5 && project.clips.some((c) => c.mediaId === id && plain(c) && c.start <= a + .01 && clipEnd(c) >= b - .01 && clipSpeed(c) === 1));
  function hurry(id) { const list = still(id).sort((p, q) => q[0] - p[0]), was = projDur(); let n = 0; const snap = undoSnapshot(); for (const [a, b] of list) if (NQ.speedRange(a, b, 4) != null) n++; if (n > 1) { runtime.undo.length = Math.max(0, runtime.undo.length - n); pushUndo(snap); } toast(`${n} ${n === 1 ? "part" : "parts"} at 4×: ${(was - projDur()).toFixed(0)} s shorter. Ctrl+Z brings it back`); paneDraw(); }
  /** What the Auto panel shows about it. */
  NQ.found = {
    get busy() { return !!job; }, get open() { const c = mine(); return !!job || !!(c && got.get(c.mediaId)?.open); }, get can() { return !!mine(); }, got, still, search: () => { const c = mine(); if (c) return search(c); },
    rows(run) {
      const c = mine(); if (!c) return []; const id = c.mediaId, g = got.get(id);
      if (job) return [el("div", { class: "nq-g" }, el("b", {}, "Looking for the clicks…"), el("div", { class: "nq-bar" }, bar = el("i", { style: `width:${Math.max(4, job.at * 100)}%` })), el("span", { class: "nq-n" }, "About 10 seconds for every minute of video. You can go on working."), el("button", { type: "button", class: "nq-all", onclick: stop }, "Stop looking"))];
      if (!g?.open) { const s = g ? still(id) : [], sec = s.reduce((a, [x, y]) => a + (y - x) * .75, 0), marks = (c.props.nqMarks || []).length; return [F.btn(g || marks ? "Check the found clicks" : "Find the clicks in this video", () => { if (g) { g.open = true; paneDraw(); } else search(c); }, marks ? "" : "main"), s.length > 0 && F.btn(`Make ${s.length === 1 ? "the still part" : s.length + " still parts"} 4× faster`, () => hurry(id)), s.length > 0 && note(`Nothing moves there. The video gets about ${Math.round(sec)} s shorter; its sound gets faster there too.`)].filter(Boolean); }
      const on = g.clicks.length - g.off.size; if (!g.clicks.length) return [note("No clicks found. Is the mouse visible in this video? You can still mark a click by hand."), el("button", { type: "button", class: "nq-all", onclick: () => { g.open = false; paneDraw(); } }, "Close")];
      return [note(`${g.clicks.length} possible clicks, and some may be wrong. Take those out. Click a picture to see that moment.`), el("div", { class: "nq-found" }, g.clicks.map((q, i) => { const yes = !g.off.has(i); return el("div", { class: "nq-fc" + (yes ? " on" : "") }, el("button", { type: "button", class: "p", title: "Show this moment", "aria-label": "Show the moment at " + clock(q.t), onclick: () => { const t = whenOf(id, q.t); if (t == null) toast("This moment is cut out of the video"); else setTime(t); } }, q.pic ? el("img", { src: q.pic, alt: "" }) : null, el("time", {}, clock(q.t))), el("button", { type: "button", class: "k", role: "checkbox", "aria-checked": String(yes), "aria-label": "Use the click at " + clock(q.t), title: yes ? "Leave this one out" : "Use this one", onclick: () => { if (yes) g.off.add(i); else g.off.delete(i); const y = q0().scrollTop; paneDraw(); q0().scrollTop = y; } }, yes ? "✓" : "")); })),
        el("div", { class: "nq-stick" }, F.btn(on ? `Add effects to ${on} ${on === 1 ? "click" : "clicks"}` : "Use none", () => use(id, run), "main"), el("button", { type: "button", class: "nq-all", onclick: () => { g.open = false; paneDraw(); } }, "Not now"))];
    },
  }; const q0 = () => document.getElementById("nqPane");
})();

/* Notes on the timeline: "zoom less here", for yourself or for the chat. A note is a marker of the project ({ id, t, note, done, by,
   pin }), so undo, saving, versions and copies know it already. pin says which moment of which video it belongs to: when something
   before it is cut or moved, the note goes along. The first half is shared with the agents (agent.js), the second is the page. */
"use strict";
(function (root) {
  const node = typeof window === "undefined", r3 = (v) => Math.round(v * 1000) / 1000, end = (c) => c.start + c.duration, sp = (c) => Math.max(.01, +c.props?.speed || 1), lane = (c) => parseInt(String(c.track).slice(1)) || 99, near = (v, a, b) => v < a ? a - v : v > b ? v - b : 0;
  const pics = (doc) => (doc.clips || []).filter((c) => c.mediaId && (c.kind === "video" || c.kind === "audio" && !(c.props?.auto || c.props?.cue))).sort((a, b) => (a.kind === "audio") - (b.kind === "audio") || lane(a) - lane(b));
  const is = (m) => !!m && typeof m.note === "string" && m.note !== "", list = (doc) => (doc.markers || []).filter(is), open = (doc) => list(doc).filter((n) => !n.done);
  /** Ties a note to the video under it. */
  function pin(doc, n) { const c = pics(doc).find((x) => n.t >= x.start - .001 && n.t < end(x)); if (c) n.pin = { m: c.mediaId, s: r3((c.in || 0) + (n.t - c.start) * sp(c)), t: n.t }; else delete n.pin; return n; }
  /** Where a note belongs now. One that was moved by hand (its time is not the pinned one any more) stays where it was put. */
  function at(doc, n) {
    if (!n.pin || Math.abs(n.pin.t - n.t) > .0015) return n.t; let best = null, bd = Infinity; for (const c of pics(doc)) { if (c.mediaId !== n.pin.m) continue; const a = c.in || 0, b = a + c.duration * sp(c), d = near(n.pin.s, a, b), t = c.start + (Math.min(b, Math.max(a, n.pin.s)) - a) / sp(c), k = d * 1e3 + Math.abs(t - n.t) * 1e-3; if (k < bd) { bd = k; best = t; } } return best == null ? n.t : r3(best);
  }
  /** Every note to its place. True when one moved. */
  function settle(doc) { let moved = false; for (const n of list(doc)) { if (!n.pin || Math.abs(n.pin.t - n.t) > .0015) { pin(doc, n); continue; } const t = at(doc, n); if (Math.abs(t - n.t) > .0015) { n.t = t; n.pin.t = t; moved = true; } } if (moved) doc.markers.sort((a, b) => a.t - b.t); return moved; }
  const make = (doc, t, text, by) => pin(doc, { id: "n_" + Math.random().toString(36).slice(2, 9), t: r3(Math.max(0, t)), note: String(text).trim().slice(0, 600), ...(by ? { by: String(by).slice(0, 40) } : {}) });
  const api = { is, list, open, pin, at, settle, make }; if (node) { module.exports = api; return; } root.NuqtaNotes = api;

  /* ── the page ── */
  const NQ = window.NQ, { el, F, note, I } = NQ.ui, clock = (t) => `${Math.floor(t / 60)}:${(Math.floor(t * 10) / 10 % 60).toFixed(1).padStart(4, "0")}`, short = (s, n = 70) => s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s;
  const IC = { note: I('<path d="M5 4.500h14A1.500 1.500 0 0 1 20.500 6v9a1.500 1.500 0 0 1-1.500 1.500h-7L7.500 20v-3.500H5A1.500 1.500 0 0 1 3.500 15V6A1.500 1.500 0 0 1 5 4.500z"/><path d="M8 9h8M8 12.500h5"/>'), ok: I('<path d="M5 12.500l4.500 4.500L19 7.500" stroke-width="2.600"/>') }; NQ.ui.IC.note = IC.note;
  const all = () => list(project), save = () => { scheduleSave(); place(); NQ.ui.insp(); };
  const act = (fn) => { pushUndo(); project.markers = project.markers || []; fn(); project.markers.sort((a, b) => a.t - b.t); save(); };

  /* the flags on the ruler */
  const layer = el("div", { class: "nq-flags" }); els.ruler.after(layer); const flags = new Map();
  function place() {
    const ns = all(); if (!ns.length && !flags.size) return; const w = els.timelineScroll.clientWidth, sl = tlX(), xs = ns.map((n) => n.t * state.pps - sl), keep = new Set();
    ns.forEach((n, i) => {
      keep.add(n.id); let f = flags.get(n.id); if (!f) { f = el("button", { type: "button", class: "nq-flag" }, el("i", {}), el("span", {})); f.dataset.n = n.id; f.addEventListener("pointerdown", grab); f.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); edit(n.id); } }); layer.append(f); flags.set(n.id, f); }
      const x = xs[i], room = Math.min(150, (xs[i + 1] ?? 1e9) - x - 4), cls = "nq-flag" + (n.done ? " done" : "") + (n.by ? " agent" : "") + (room < 44 || n.done ? " tiny" : ""), key = cls + n.note; if (f.k !== key) { f.k = key; f.className = cls; f.firstChild.innerHTML = n.done ? IC.ok : IC.note; f.lastChild.textContent = short(n.note.replace(/\s+/g, " "), 40); f.title = `${n.by ? n.by + ": " : ""}${n.note}`; f.setAttribute("aria-label", `Note at ${clock(n.t)}: ${n.note}`); }
      f.style.display = x < -160 || x > w ? "none" : ""; f.style.transform = `translateX(${x.toFixed(1)}px)`; f.style.maxWidth = Math.max(20, room) + "px";
    }); for (const [id, f] of flags) if (!keep.has(id)) { f.remove(); flags.delete(id); }
  }
  const get1 = (id) => all().find((n) => n.id === id), ruler0 = drawRuler; drawRuler = function () { ruler0(); place(); };
  // drag a flag to move its note, click it to read and change it
  function grab(e) {
    if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); const id = e.currentTarget.dataset.n, snap = undoSnapshot(), x0 = e.clientX, t0 = get1(id)?.t; if (t0 == null) return; let moved = false; state.gesture = true;
    const mv = (v) => { const n = get1(id); if (!n || !moved && Math.abs(v.clientX - x0) < 4) return; moved = true; n.t = r3(snapTime(Math.max(0, t0 + (v.clientX - x0) / state.pps), null, { skipMarker: n })); place(); };
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); state.gesture = false; const n = get1(id); if (moved && n) { pin(project, n); pushUndo(snap); project.markers.sort((a, b) => a.t - b.t); save(); } else if (n) edit(id); if (runtime.pendingSync) syncFromServer(); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  }

  /* the little window of one note */
  let box = null; const shut = (keep = true) => { const b = box; if (!b) return; box = null; b.el.remove(); removeEventListener("pointerdown", outside, true); if (keep) b.save(); }, outside = (e) => { if (box && !box.el.contains(e.target)) shut(); };
  const tell = (ns) => NQ.chat.ask(ns.length === 1 ? `Do my note at ${clock(ns[0].t)} (“${short(ns[0].note, 120)}”), then tick it off.` : "Do my open notes on the timeline one after the other, and tick off each one when it is done.");
  function edit(id, t) {
    shut(); const n = id ? get1(id) : null, when = n ? n.t : r3(t), ta = el("textarea", { rows: "3", maxlength: "600", placeholder: "What should change here?", "aria-label": "Note" }); ta.value = n ? n.note : "";
    const write = () => { const v = ta.value.trim(), now = n && get1(n.id); if (n && !now || !v && !n) return null; if (!n) { let made; act(() => { made = make(project, when, v); project.markers.push(made); }); return made; } if (v && v !== now.note) act(() => { get1(n.id).note = v; delete get1(n.id).by; }); return get1(n.id); };
    const b = el("div", { class: "nq-notebox", role: "dialog", "aria-label": n ? "Note" : "New note" }, el("div", { class: "nq-l" }, el("span", {}, clock(when)), n?.by && el("small", {}, "from " + n.by)), ta, el("div", { class: "nq-row2" }, n ? F.btn(n.done ? "Not done yet" : "Done", () => { shut(); const x = get1(n.id); if (x) act(() => { if (n.done) delete x.done; else x.done = true; }); }, n.done ? "" : "main") : F.btn("Save", () => shut(), "main"), F.btn("Ask the chat", () => { const x = write(); box && (box.save = () => { }); shut(false); if (x) tell([x]); }), n && F.btn("Delete", () => { shut(false); act(() => { project.markers = project.markers.filter((x) => x.id !== n.id); }); }, "danger")));
    b.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey && e.target === ta) { e.preventDefault(); shut(); } else if (e.key === "Escape") { e.preventDefault(); shut(false); } });
    document.body.append(b); const R = els.timelineScroll.getBoundingClientRect(), x = R.left + when * state.pps - tlX(); b.style.left = Math.max(8, Math.min(innerWidth - b.offsetWidth - 8, x - 14)) + "px"; b.style.top = Math.max(8, R.top - b.offsetHeight - 8) + "px"; box = { el: b, save: write }; setTimeout(() => addEventListener("pointerdown", outside, true)); ta.focus(); ta.select();
  }
  document.getElementById("nqTools").append(el("button", { type: "button", class: "nq-tl", title: "A note at this moment, for yourself or for the chat (M)", onclick: () => NQ.note(), html: IC.note + "<span>Note</span>" }));
  NQ.note = () => { if (state.playing) pause(); if (!project.clips.length) { toast("Add a video first"); return; } const n = all().find((q) => Math.abs(q.t - state.time) < .04); ensurePlayheadVisible(); edit(n?.id, state.time); };

  /* the list, on the right when nothing is selected */
  let showDone = false; const row = (n) => el("div", { class: "nq-nrow" + (n.done ? " done" : "") }, el("button", { type: "button", class: "tick", role: "checkbox", "aria-checked": String(!!n.done), "aria-label": "Done", html: IC.ok, onclick: () => act(() => { const x = get1(n.id); if (x.done) delete x.done; else x.done = true; }) }), el("button", { type: "button", class: "tx", title: n.note, onclick: () => { if (state.playing) pause(); setTime(n.t); ensurePlayheadVisible(); requestAnimationFrame(() => edit(n.id)); } }, el("small", {}, clock(n.t) + (n.by ? ", " + n.by : "")), short(n.note, 110)));
  NQ.noteRows = () => { const o = open(project), d = all().filter((n) => n.done); return el("div", { class: "nq-notes" }, el("h3", {}, "Notes"), !o.length && !d.length ? note("Leave a note at any moment of the video, for yourself or for the chat: press M while you watch.") : null, ...o.map(row), el("div", { class: "nq-row2" }, F.btn("Add a note", () => NQ.note()), o.length > 0 && F.btn(o.length > 1 ? "Ask the chat to do them" : "Ask the chat", () => tell(o))), d.length > 0 && el("button", { type: "button", class: "nq-all", "aria-expanded": String(showDone), onclick: () => { showDone = !showDone; NQ.ui.insp(); } }, showDone ? "Hide the finished ones" : `${d.length} finished`), ...(showDone ? d.map(row) : [])); };

  // notes follow their moment through every cut and move; news from an agent shows in the list
  let sig = ""; const reb0 = rebuildClips; rebuildClips = function (...a) { if (!state.gesture && !state.compCtx) settle(project); const r = reb0(...a), s = JSON.stringify(all()); if (s !== sig) { sig = s; place();   // measuring the page on every step of a slider makes it stutter
    if (!state.selId && !box) NQ.ui.insp(); } return r; };
  NQ.notes = api;
})(typeof window === "undefined" ? globalThis : window);

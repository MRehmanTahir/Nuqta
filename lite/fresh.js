/* After an update of Nuqta, a window that was already open keeps the old code: it shows the video, and saves it, the old way.
   The server says which version it serves (team.js asks every second or two). When that is not the one of this window, the window
   says so and opens itself again in a quiet moment: nothing playing, recording, exporting, open or half done. Everything is saved
   first; the place, the zoom, the selection, the undo steps and an unsent chat message are there again afterwards. */
"use strict";
(() => {
  const NQ = window.NQ, { el } = NQ.ui, MINE = window.NQ_PAGE || "", KEY = "nq-fresh", QUIET = 12000, SURE = 4000, q = (s) => document.querySelector(s);
  if (!MINE || /[?&]exportJob=/.test(location.search)) return;   // the hidden browser that makes a picture opens a new page each time
  let used = performance.now(), next = "", since = 0, going = false, tried = "", chip = null;
  for (const ev of ["pointerdown", "pointermove", "keydown", "wheel", "input", "touchstart", "dragover"]) window.addEventListener(ev, () => { used = performance.now(); }, { capture: true, passive: true });

  /** Something would be cut off by opening the page again. */
  const busy = () => !!(state.playing || state.source?.playing || state.exporting || exportBusy() || state.rendering || runtime.jobHold || NQ.recording() || state.gesture || handsOn() || NQ.drawing || state.compCtx || NQ.chat?.state.busy ||
    [...document.querySelectorAll(".overlay, .nq-ov, .nq-notebox, #nqPick, #nqTabMenu, #nqInside")].some((d) => !d.classList.contains("hidden") && d.getClientRects().length));
  const quiet = () => document.hidden || performance.now() - used > QUIET;

  function say(text) {
    if (!chip) { chip = el("div", { id: "nqFresh", role: "status" }, el("span", {}), el("button", { type: "button", title: "Your work is saved first, and you stay at the same place", onclick: () => go(true) }, "Refresh now")); $("monitorStage").append(chip); }
    if (chip.firstChild.textContent !== text) chip.firstChild.textContent = text; chip.classList.toggle("hidden", !text);
  }
  const READY = "Nuqta was updated. It refreshes when you pause";

  /** News from the server: the version it serves now. */
  NQ.fresh = (v) => {
    if (!v || v === MINE) { next = ""; if (chip) say(""); return; }
    if (v !== next) { next = v; since = performance.now(); } look();
  };
  function look() { if (!next || going) return; if (!chip || chip.classList.contains("hidden")) say(READY); if (next !== tried && performance.now() - since > SURE && !busy() && quiet()) go(false); }
  setInterval(look, 1500);

  async function go(byHand) {
    if (going) return; if (byHand && (state.exporting || exportBusy() || runtime.jobHold || NQ.recording())) { toast(NQ.recording() ? "It refreshes when the recording is finished" : "It refreshes when the export is finished"); return; } going = true;
    try {
      const box = q("#nqChat textarea"), chat = box?.value || ""; document.activeElement?.blur?.(); NQ.stopDraw?.(); NQ.partClose?.(); if (state.playing) pause();
      await new Promise((r) => setTimeout(r, 60));   // a field that was being filled in writes its value when it is left
      if (!await flushSave()) { say("Nuqta was updated. It refreshes when your last change is saved"); return; }
      const now = await fetch("/api/lite/agent").then((r) => r.ok ? r.json() : null).catch(() => null); if (!now?.page || now.page === MINE) return;   // the server is just starting again: later
      if (!byHand && (busy() || !quiet())) return;
      for (let i = 0; i < 4 && (runtime.saveTimer || runtime.saveFailed || runtime.saveLine || runtime.pendingSync || !state.compCtx && unsavedEdit()); i++) { if (!runtime.saveTimer && !runtime.saveFailed && !runtime.saveLine && !runtime.pendingSync) scheduleSave(); await new Promise((r) => setTimeout(r, 80)); if (!await flushSave()) return; }   // something came in or changed in between
      if (runtime.saveTimer || runtime.saveFailed) return;
      const kept = { v: now.page, at: Date.now(), pid: runtime.projectId || null, rev: project.revision, t: state.time, pps: state.pps, left: els.timelineScroll.scrollLeft, top: els.timelineScroll.scrollTop, sel: [...state.selIds], one: state.selId || null, home: !q("#nqHome").classList.contains("hidden"), chat, undo: [], redo: [] };
      if (!state.compCtx) { let room = 3e6; for (const k of ["redo", "undo"]) for (const s of [...runtime[k]].reverse()) { const n = typeof s === "string" ? s.length : 1e9; if ((room -= n) < 0) break; kept[k].unshift(s); } }
      try { sessionStorage.setItem(KEY, JSON.stringify(kept)); } catch { kept.undo = []; kept.redo = []; try { sessionStorage.setItem(KEY, JSON.stringify(kept)); } catch { } }
      location.reload(); await new Promise((r) => setTimeout(r, 8000));
    } finally { going = false; }
  }

  /* ── the page after it: back to where it was ── */
  let kept = null; try { kept = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch { }
  if (kept && Date.now() - kept.at < 120000) (async () => {
    if (kept.v !== MINE) tried = kept.v;   // it was opened again for that version and is still another one: say it, never go round in circles
    for (let i = 0; i < 100 && !state.connected; i++) await new Promise((r) => setTimeout(r, 100)); if (!state.connected) return;
    const same = (runtime.projectId || null) === kept.pid;
    if (same) {
      if (project.revision === kept.rev) { runtime.undo = kept.undo; runtime.redo = kept.redo; }
      if (Number.isFinite(kept.pps)) setZoom(kept.pps); setTime(Math.min(kept.t, Math.max(0, ...project.clips.map(clipEnd)))); if (!NQ.watching()) { const ids = kept.sel.filter((id) => getClip(id)); if (ids.length) setSelection(ids, ids.includes(kept.one) ? kept.one : ids[0]); }
      requestAnimationFrame(() => { els.timelineScroll.scrollLeft = kept.left; els.timelineScroll.scrollTop = kept.top; }); NQ.redraw();
      const box = q("#nqChat textarea"); if (kept.chat && box && !box.value) { box.value = kept.chat; box.dispatchEvent(new Event("input")); }
    }
    if (kept.home) NQ.home(true); if (!tried) toast("Nuqta is up to date");
  })();
})();

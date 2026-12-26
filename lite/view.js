/* The preview in a tab of its own (/?view=1): only the video, large, to play and move through. It is the same page with everything
   else out of sight, so the picture is exactly the editor's. It never saves anything. What is changed in the editor shows here a
   moment later (the server tells every window), and while this one stands still it goes where the editor's playhead goes.
   Where no new tab can be opened (the browser inside the Claude app, blocked pop-ups) the same page lies over the editor instead. */
"use strict";
(() => {
  const NQ = window.NQ, VIEW = /[?&]view=1\b/.test(location.search), JOB = /[?&]exportJob=/.test(location.search), I = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`; NQ.viewOnly = VIEW; if (JOB) return;
  const air = typeof BroadcastChannel === "function" ? new BroadcastChannel("nuqta-view") : null, say = (m) => { try { air?.postMessage({ ...m, pid: runtime.projectId || null }); } catch { } }, total = () => Math.max(0, ...project.clips.map(clipEnd));
  const btn = (html, title, run, id) => { const b = document.createElement("button"); b.type = "button"; b.className = "btn icon"; b.id = id; b.title = title; b.setAttribute("aria-label", title); b.innerHTML = html; b.addEventListener("click", run); return b; };

  if (!VIEW) {   // the editor: a button beside the player, and word of where the playhead is
    const OPEN = I('<path d="M13 5h6v6M19 5l-8 8"/><path d="M17 14v3.500A1.500 1.500 0 0 1 15.500 19h-9A1.500 1.500 0 0 1 5 17.500v-9A1.500 1.500 0 0 1 6.500 7H10"/>');
    const open = () => { if (state.playing) pause(); flushSave(); if (/\bClaude\/\d/.test(navigator.userAgent)) { inside(); return; } const w = window.open("/?view=1", "nuqta-view"); if (w) { try { w.focus(); } catch { } } else inside(); };
    let over = null; const inside = () => { if (over) return; over = document.createElement("iframe"); over.id = "nqInside"; over.title = "Preview: only the video"; over.allow = "fullscreen; autoplay"; over.src = "/?view=1"; over.addEventListener("load", () => over?.contentWindow.focus()); document.body.append(over); };
    NQ.closeView = () => { over?.remove(); over = null; window.focus(); $("nqViewBtn").focus(); };
    document.querySelector(".transport-end").append(btn(OPEN, "Preview in a new tab: only the video, large", open, "nqViewBtn")); NQ.openView = open;
    let t = -1, p = null; setInterval(() => { if (!state.connected) return; if (state.playing !== p) { p = state.playing; if (p) say({ play: 1 }); } if (!p && state.time !== t) say({ t: t = state.time }); }, 90);
    if (air) air.onmessage = (e) => { const m = e.data || {}; if (m.play && state.playing && !NQ.recording?.() && !state.exporting) pause(); if (m.hi) say({ t: state.time, here: 1, still: m.still }); }; return;
  }

  /* ── the tab that only shows ── */
  document.documentElement.classList.add("nq-view");
  scheduleSave = () => { }; saveNow = async () => true; flushSave = async () => true; flushSaveBeforeSwitch = async () => true; unsavedEdit = () => null; runExportJob = () => { };
  NQ.watching = () => true; NQ.turn = () => { }; const stage = $("monitorStage"), ours = (e) => e.target?.closest?.(".transport, #nqViewBar, #nqFresh, #nqViewBack"), KEYS = new Set([" ", "ArrowLeft", "ArrowRight", "Home", "End", "Tab", "j", "k", "l", "J", "K", "L", "F5", "F11", "F12"]);
  const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { });
  for (const ev of ["pointerdown", "pointermove", "pointerup", "mousedown", "mouseup", "click", "dblclick", "auxclick", "contextmenu", "dragstart", "dragover", "drop", "paste", "cut", "wheel"]) window.addEventListener(ev, (e) => {
    wake(); if (ours(e)) return; if (ev === "wheel" && e.ctrlKey) return; e.stopImmediatePropagation(); if (ev === "contextmenu" || ev === "drop" || ev === "dragover") e.preventDefault(); if (!stage.contains(e.target)) return; if (ev === "click" && e.detail < 2) $("btnPlay").click(); if (ev === "dblclick") { $("btnPlay").click(); full(); }
  }, { capture: true, passive: false });
  window.addEventListener("keydown", (e) => { wake(); const n = e.key.toLowerCase(); if (e.key === "Escape" && window.parent !== window && !document.fullscreenElement) { e.stopImmediatePropagation(); leave(); return; } if (n === "f" && !e.ctrlKey && !e.metaKey && !e.altKey) { full(); e.stopImmediatePropagation(); e.preventDefault(); return; } if (e.ctrlKey && ["r", "w", "t", "+", "-", "=", "0"].includes(n) || e.target?.closest?.(".tc-playhead") || KEYS.has(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) return; e.stopImmediatePropagation(); if (e.key.length === 1 && !e.altKey) e.preventDefault(); }, true);
  /* the controls go out of the way in full screen while it plays */
  let still = 0; function wake() { document.documentElement.classList.remove("nq-still"); clearTimeout(still); still = setTimeout(() => { if (document.fullscreenElement && state.playing) document.documentElement.classList.add("nq-still"); }, 2200); }

  const bar = document.createElement("div"), done = document.createElement("i"), knob = document.createElement("b"), tip = document.createElement("span"); bar.id = "nqViewBar"; bar.tabIndex = 0; bar.setAttribute("role", "slider"); bar.setAttribute("aria-label", "Place in the video"); bar.append(done, knob, tip); document.querySelector(".transport").before(bar);
  const at = (e) => { const r = bar.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * total(); }, clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`; let hold = null;
  bar.addEventListener("pointerdown", (e) => { if (e.button) return; hold = { was: state.playing }; bar.setPointerCapture(e.pointerId); if (state.playing) pause(); setTime(at(e)); }); bar.addEventListener("pointermove", (e) => { const t = at(e); tip.textContent = clock(t); tip.style.left = t / (total() || 1) * 100 + "%"; if (hold) setTime(t); }); for (const ev of ["pointerup", "pointercancel"]) bar.addEventListener(ev, () => { if (hold?.was) $("btnPlay").click(); hold = null; });
  document.querySelector(".transport-end").append(btn(I('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'), "Full screen (F)", full, "nqViewFull"));
  /* the way back: always when it lies over the editor, and in a tab of its own when no editor is open */
  const OVER = window.parent !== window, leave = () => { if (OVER) { if (state.playing) pause(); window.parent.NQ.closeView(); } else location.href = "/"; }, back = btn(I('<path d="M15 5l-7 7 7 7"/>') + "<span>" + (OVER ? "Back to the editor" : "Open the editor") + "</span>", OVER ? "Back to the editor (Esc)" : "Open the editor", leave, "nqViewBack"); back.classList.toggle("hidden", !OVER); let heard = OVER; $("nqViewFull").before(back); if (!OVER) setInterval(() => { if (!heard) back.classList.remove("hidden"); else back.classList.add("hidden"); heard = false; say({ hi: 1, still: 1 }); }, 4000);
  let sig = "", playing = null; const tick = () => { const n = total() || 1, k = Math.min(1, state.time / n), s = k.toFixed(5) + n + project.name; if (s !== sig) { sig = s; done.style.width = knob.style.left = k * 100 + "%"; bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", n.toFixed(1)); bar.setAttribute("aria-valuenow", state.time.toFixed(1)); bar.setAttribute("aria-valuetext", clock(state.time)); const t = `${project.name || "Video"}, preview`; if (document.title !== t) document.title = t; } if (state.playing !== playing) { playing = state.playing; if (playing) say({ play: 1 }); wake(); } requestAnimationFrame(tick); };
  if (air) air.onmessage = (e) => { const m = e.data || {}; if (m.pid && runtime.projectId && m.pid !== runtime.projectId) return; if (m.here || m.t != null) heard = true; if (m.play && state.playing) pause(); if (m.t != null && !m.still && !state.playing && !hold) setTime(Math.min(m.t, total())); };
  window.addEventListener("load", async () => { for (let i = 0; i < 100 && !state.connected; i++) await new Promise((r) => setTimeout(r, 60)); NQ.home?.(false); if (state.selId) selectClip(null); window.dispatchEvent(new Event("resize")); say({ hi: 1 }); requestAnimationFrame(tick); });
})();

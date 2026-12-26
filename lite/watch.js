/* While an agent edits, the video is yours to watch: play, move back and forth, zoom the timeline, write in the chat. Everything
   that would change the project waits, so two hands never work on the same thing. "Take over" turns it round at once. */
"use strict";
(() => {
  const NQ = window.NQ; let T = { by: null, hold: null }, on = false, seekAt = 0, retry = 0, bar = null, chip = null, scrub = false;
  const FREE = "#nqWatch, #nqHeld, #nqChat, #nqTabs, #nqTabMenu, #nqHome, .nq-home, .nq-newtab, .nq-agent, .nq-ov, .transport-btns, .tc, #ruler, #zoomSlider, #btnZoomFit, .v-split, .h-split, #btnHelp, .toast", KEYS = new Set([" ", "ArrowLeft", "ArrowRight", "Home", "End", "Tab", "Escape", "j", "k", "l", "J", "K", "L", "F5", "F11", "F12"]), stop = (e, hard) => { e.stopImmediatePropagation(); if (hard) e.preventDefault(); };
  const free = (e) => { const t = e.target; return !!t?.closest?.(FREE); }, inTimeline = (e) => els.timelineScroll.contains(e.target), nudge = () => { bar.classList.remove("nudge"); void bar.offsetWidth; bar.classList.add("nudge"); };
  /** Is an agent at work, so that only watching is possible? */
  NQ.watching = () => on; NQ.seekedLately = () => performance.now() - seekAt < 6000;
  const own = (k, d) => NQ.ui ? NQ.ui.get(k, d) : d;
  function set(v) {
    if (v === on) return; if (v && (state.gesture || document.body.classList.contains("nq-moving"))) { clearTimeout(retry); retry = setTimeout(() => NQ.turn(T), 250); return; }
    if (v) { NQ.stopDraw?.(); NQ.partClose?.(); if (state.selId || state.selIds.size) selectClip(null); const a = document.activeElement; if (a && a !== document.body && !a.closest(FREE)) a.blur(); }
    on = v; document.body.classList.toggle("nq-watch", v); if (!v) renderInspector();
  }
  const turn = async (hold) => { try { const r = await fetch("/api/lite/turn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hold, name: T.by, video: runtime.projectId }) }).then((x) => x.json()); NQ.turn(r); } catch { toast("The editor's server does not answer"); } };
  NQ.goOn = () => { if (T.hold) turn(false); };
  /** News from the server (team.js asks for it). */
  NQ.turn = function (t) {
    T = t || { by: null, hold: null }; const { el } = NQ.ui || {}; if (!el) return;
    if (!bar) {
      bar = el("div", { id: "nqWatch", role: "status" }, el("i", {}), el("span", {}, el("b", {}), el("small", {})), el("button", { type: "button", onclick: () => turn(true), title: "It stops changing things until you let it go on" }, "Take over")); document.querySelector(".timeline-toolbar").prepend(bar);
      chip = el("div", { id: "nqHeld", class: "hidden", role: "status" }, el("span", {}), el("button", { type: "button", onclick: () => turn(false) }, "Let it go on")); $("monitorStage").append(chip);
    }
    const lock = !!T.by && own("watchOnly", true) !== false && !NQ.recording?.(); if (lock) { if (bar.dataset.by !== T.by) { bar.dataset.by = T.by; bar.firstChild.replaceWith(NQ.crew ? NQ.crew.face(T.by, 30) : el("i", {})); } bar.querySelector("b").textContent = `${T.by} is editing${T.what ? ": " + T.what : ""}`; bar.querySelector("small").textContent = "You can play and move through the video"; }
    chip.classList.toggle("hidden", !T.hold); if (T.hold) { chip.firstChild.textContent = T.hold.wants ? `${T.hold.name} wants to go on` : `You are editing, ${T.hold.name} waits`; chip.classList.toggle("wants", T.hold.wants); } set(lock);
  };
  const seek = (e) => { seekAt = performance.now(); setTime(Math.max(0, timeAtEvent(e))); };
  for (const ev of ["pointerdown", "mousedown", "click", "dblclick", "auxclick", "contextmenu", "dragstart", "dragover", "drop", "paste", "cut", "beforeinput", "change", "input"]) window.addEventListener(ev, (e) => {
    if (!on) return; if (free(e)) { if (ev === "pointerdown" && e.target.closest("#ruler, .transport-btns")) seekAt = performance.now(); return; } if (ev === "pointerdown" && e.button === 1) return; stop(e, ev !== "pointerdown" || !inTimeline(e));
    if (ev === "pointerdown" && e.button === 0) { if (inTimeline(e)) { const r = els.timelineScroll.getBoundingClientRect(); if (e.clientY > r.top + els.timelineScroll.clientHeight) return; scrub = true; if (state.playing) pause(); seek(e); } else if (!document.getElementById("monitorStage").contains(e.target)) nudge(); }
    if (ev === "click" && document.getElementById("monitorStage").contains(e.target)) $("btnPlay").click(); if (ev === "drop") nudge();
  }, true);
  window.addEventListener("pointermove", (e) => { if (scrub && e.buttons) { stop(e); seek(e); } else if (on && !free(e) && !e.buttons) stop(e); }, true); for (const ev of ["pointerup", "pointercancel", "blur"]) window.addEventListener(ev, () => { scrub = false; }, true);
  window.addEventListener("keydown", (e) => {
    if (!on) return; if (e.target?.closest?.("#nqChat, .nq-ov, #nqTabs, #nqTabMenu, #nqHome") || e.altKey && /^[1-9]$/.test(e.key)) return; const zoom = (e.ctrlKey || e.metaKey) && "+-=0rR".includes(e.key); if (zoom || KEYS.has(e.key) && !e.altKey && !e.ctrlKey && !e.metaKey) { if (/^(Arrow|Home|End)/.test(e.key)) seekAt = performance.now(); return; }
    const plain = e.key.length === 1 || /^(Delete|Backspace|Enter|Arrow)/.test(e.key); stop(e, plain && !((e.ctrlKey || e.metaKey) && /^[tnwc]$/i.test(e.key))); if (plain && !["Control", "Shift", "Alt", "Meta"].includes(e.key)) nudge();
  }, true);
})();

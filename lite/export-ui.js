/* The Export window in Simple: what most people change (name, where the video goes, size, smoothness, loudness), and the rest
   behind "More settings". It opens at once: the slow questions to the browser and to ffmpeg are asked while you edit. */
"use strict";
(() => {
  const NQ = window.NQ, { el, get, put, simple } = NQ.ui, D = window.FableCutDelivery, byId = (id) => document.getElementById(id), box = byId("exportSetup"); let more = false;
  // a normal wide or tall video goes to YouTube; everything else keeps its own size (the base editor's "Master")
  const fits = (id) => D.PRESETS[id].width === project.width && D.PRESETS[id].height === project.height;
  Object.defineProperty(D, "DEFAULT_PRESET", { configurable: true, get: () => fits("youtube") ? "youtube" : fits("youtube-shorts") ? "youtube-shorts" : "master" });
  for (const id of ["dlvRes", "dlvFps", "dlvLoud", "dlvW"]) byId(id)?.closest(".dlv-f")?.classList.add("nq-keep");
  const time = el("p", { class: "dim nq-time" }), btn = el("button", { type: "button", class: "btn tiny nq-moreset", onclick: () => { more = !more; look(); if (more) byId("exportProfileRow").scrollIntoView({ block: "start" }); } });
  byId("exportProfileRow").append(btn); box.querySelector(".dialog-actions").before(time);   // always in view, however small the window
  // on battery Windows may hold the processor back, and an export feels it most
  let power = null; navigator.getBattery?.().then((b) => { power = b; b.addEventListener("chargingchange", () => { if (!box.classList.contains("hidden")) look(); }); }).catch(() => { }); const onBattery = () => !!power && !power.charging;
  function look() {
    const less = simple() && !more; box.classList.toggle("nq-less", less); box.classList.toggle("nq-norange", project.inPoint == null && project.outPoint == null);
    btn.hidden = !simple(); btn.textContent = more ? "Fewer settings" : "More settings"; btn.setAttribute("aria-expanded", String(more));
    if (less) { if (!els.engineFast.disabled && !els.engineFast.checked) els.engineFast.click(); for (const id of ["dlvVideoSec", "dlvAudioSec"]) byId(id).open = true;
      const q = dlvSpec, other = !!(q?.width && q?.height) && Math.abs(q.width / q.height - project.width / project.height) > .01; byId("dlvReframeField").classList.toggle("nq-keep", other); }
    // how long it takes on this computer, once one export has shown it
    const v = get("exportspeed", 0); let n = 0; try { n = exportRange(projectFps()).frames; } catch { } const s = v ? n / v : 0;
    time.classList.toggle("warn", onBattery()); time.textContent = onBattery() ? "On battery your computer may work slower. Plug in the charger for a faster export." : !(s > 0) ? "" : `About ${s < 50 ? Math.max(5, Math.ceil(s / 5) * 5) + " seconds" : s < 90 ? "a minute" : Math.round(s / 60) + " minutes"} on this computer.`;
  }
  new MutationObserver(() => { if (!box.classList.contains("hidden")) { look(); setTimeout(() => { if (box.classList.contains("hidden") || box.contains(document.activeElement)) return; const f = byId("exportName"); if (f?.offsetParent) f.focus({ preventScroll: true }); if (!box.contains(document.activeElement)) { box.tabIndex = -1; box.style.outline = "none"; box.focus({ preventScroll: true }); } }, 60); } }).observe(box, { attributes: true, attributeFilter: ["class"] }); box.addEventListener("change", () => setTimeout(look));
  const run0 = fastExport; fastExport = async function (...a) {
    let n = 0; try { n = exportRange(projectFps()).frames; } catch { } const t = performance.now(), r = await run0(...a), s = (performance.now() - t) / 1000;
    if (r && !r.error && !r.cancelled && n > 120 && s > 2 && !onBattery()) put("exportspeed", +(n / s).toFixed(1)); return r;
  };

  // asked once per size; a click on Export never waits for the answer longer than a blink
  const ask0 = detectWebCodecs; let key = "", val = false, asking = null; const now = () => [project.width, project.height, projectFps(), getSetting("webCodecsBitrateMode")].join();
  detectWebCodecs = async function () {
    const k = now(); if (k !== key && !asking) asking = ask0().then(() => { val = state.webCodecs; key = k; }).finally(() => { asking = null; });
    if (k !== key) await Promise.race([asking, new Promise((ok) => setTimeout(ok, 150))]); state.webCodecs = k === key ? val : typeof VideoEncoder === "function";
  };
  // the first time after a start the server tries every hardware encoder, which takes seconds: open the window meanwhile
  const info0 = fetchDeliveryInfo; let info = null; fetchDeliveryInfo = () => { info = info || info0().finally(() => { info = null; }); return Promise.race([info, new Promise((ok) => setTimeout(ok, 200))]); };
  if (!/[?&]exportJob=/.test(location.search)) {
    setTimeout(() => (window.requestIdleCallback || setTimeout)(() => { fetchEncodeProfiles().catch(() => { }); fetchDeliveryInfo().catch(() => { }); }), 2500);
    // Chrome stops the page for a quarter of a second to answer this: ask when the mouse arrives at Export, not in the middle of an edit
    const btn = byId("btnExport"); for (const e of ["pointerenter", "focus"]) btn.addEventListener(e, () => detectWebCodecs());
  }
})();

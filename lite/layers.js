/* The layers at the playhead: a small button on the video opens a list of everything that is on screen now, topmost first.
   Click a row to pick that layer, change the order, hide it or delete it. The same actions are in the right-click menu on the
   video and on the timeline (Simple screen). */
"use strict";
(() => {
  const NQ = window.NQ, C = NQ.C, HA = NQ.hands, { el, simple, IC, NAMES, change } = NQ.ui, stage = $("monitorStage"), laneNo = (id) => +id.slice(1), lim = (v, a, b) => Math.min(b, Math.max(a, v));
  const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IX = { layers: I('<path d="m12 4 8.500 4.500L12 13 3.500 8.500zM4 12.500l8 4.300 8-4.300M4 16.200l8 4.300 8-4.300"/>'), eye: I('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>'), off: I('<path d="M4 4l16 16M9.500 5.900A9 9 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 0 1-2.600 3.400M6.300 7.500A16 16 0 0 0 2.500 12S6 18.500 12 18.500a9 9 0 0 0 4-.9"/>'), up: I('<path d="m6 14 6-6 6 6"/>'), down: I('<path d="m6 10 6 6 6-6"/>') };
  const icon = (t) => IC[t] || ({ video: IC.media, image: IC.media, svg: IC.shapes, graphic: IC.shapes, html: IC.shapes, shape: IC.shapes })[t] || IC.shapes;
  /** Everything at time t that has a picture, topmost first; hidden ones too, so they can be shown again. */
  const at = (t = state.time) => project.clips.filter((c) => c.kind !== "audio" && t >= c.start && t < clipEnd(c)).sort((a, b) => laneNo(b.track) - laneNo(a.track));
  const isMain = (c) => c.track === "V1", nameOf = (c) => { const t = NQ.typeOf(c); return isMain(c) ? ["Main video", ""] : c.props?.cam ? ["Camera", ""] : t === "text" ? ["Text", (c.props.text || "").split("\n")[0]] : t === "graphic" ? ["Graphic", window.NuqtaGfx.words(c) || ""] : t === "zoom" ? ["Zoom", (+c.props.zoom.scale).toFixed(1) + "×"] : t === "magnify" ? ["Magnifier", (+c.props.mag.scale).toFixed(1) + "×"] : [NAMES[t] || c.name || t, ["video", "image", "svg"].includes(t) ? c.name || "" : t === "pen" ? c.name || "" : ""]; };
  const meets = (a, b) => a.start < clipEnd(b) - 1e-3 && b.start < clipEnd(a) - 1e-3, free = (id, c, but) => !isTrackLocked(id) && !project.clips.some((x) => x !== c && x !== but && x.track === id && meets(x, c));
  /** c goes just above layer b (or, way = -1, just below it): their lanes are exchanged, or c gets a free one. Nothing else moves. */
  function pass(c, b, way) {
    const lanes = NQ.X.lanes("video").filter((id) => id !== "V1").sort((x, y) => laneNo(x) - laneNo(y)); if (free(b.track, c, b) && free(c.track, b, c)) { [c.track, b.track] = [b.track, c.track]; return true; }
    const beyond = lanes.filter((id) => way > 0 ? laneNo(id) > laneNo(b.track) : laneNo(id) < laneNo(b.track)), pick = (way > 0 ? beyond : beyond.reverse()).find((id) => free(id, c)); if (pick) { c.track = pick; return true; }
    if (way > 0) { const id = NQ.X.addLane("video"); if (id) { c.track = id; return true; } return false; } return pass(b, c, 1);   // nothing free below: the other one goes up instead
  }
  /** Can be put above or below others: everything but the main video and zooms (a zoom works on the whole picture). */
  const stacks = (c) => !isMain(c) && !NQ.isZoom(c);
  NQ.layer = {
    at, nameOf,
    /** way: 1 one up, -1 one down, 2 to the top, -2 to the bottom. */
    order(c, way) {
      if (HA.frozen(c)) { toastLocked(); return false; } const list = project.clips.filter((x) => x.kind !== "audio" && stacks(x) && meets(x, c)).sort((a, b) => laneNo(a.track) - laneNo(b.track)), i = list.indexOf(c), todo = Math.abs(way) > 1 ? 99 : 1, dir = Math.sign(way); if (i < 0) return false;
      if (!list[i + dir]) { toast(dir > 0 ? "It is already on top" : "It is already at the bottom"); return false; } change(() => { for (let n = 0; n < todo; n++) { const now = project.clips.filter((x) => x.kind !== "audio" && stacks(x) && meets(x, c)).sort((a, b) => laneNo(a.track) - laneNo(b.track)), b = now[now.indexOf(c) + dir]; if (!b || !pass(c, b, dir)) break; } }); renderInspector(); return true;
    },
    hide(c) { change(() => { if (c.disabled) delete c.disabled; else c.disabled = true; }); renderInspector(); },
    lock(c) { change(() => { if (c.locked) delete c.locked; else c.locked = true; }); renderInspector(); },
  };

  /* ── the button and its list ── */
  const btn = el("button", { type: "button", id: "nqLayBtn", class: "hidden", title: "Everything on screen now: pick, reorder, hide", "aria-expanded": "false" }), list = el("div", { id: "nqLay", class: "hidden", role: "dialog", "aria-label": "Layers" }); stage.append(btn, list); let open = false, sig = "", bsig = "";
  const small = (html, label, run, cls = "") => el("button", { type: "button", class: "nq-li " + cls, title: label, "aria-label": label, html, onclick: (e) => { e.stopPropagation(); run(); } });
  function draw() {
    const on = HA.mode() && !document.querySelector(".nqh-chip:not(.hidden)"), all = on ? at() : [], n = all.filter((c) => !isMain(c)).length, b = on && n ? "" + n : ""; if (b !== bsig) { bsig = b; btn.classList.toggle("hidden", !b); btn.innerHTML = IX.layers + `<span>${n === 1 ? "1 layer" : n + " layers"}</span>`; }
    if (!on || !n) { if (open) toggle(false); return; } if (!open) return;
    const s = state.selId + "|" + all.map((c) => c.id + c.track + !!c.disabled + !!c.locked + nameOf(c).join()).join(); if (s === sig) return; sig = s;
    list.replaceChildren(el("div", { class: "nq-lh" }, el("b", {}, "On screen now"), small("✕", "Close", () => toggle(false))), ...all.map((c) => { const [a, sub] = nameOf(c), t = NQ.typeOf(c), sel = c.id === state.selId, can = stacks(c) && !HA.frozen(c), row = el("div", { class: "nq-lr" + (sel ? " on" : "") + (c.disabled ? " off" : ""), "data-id": c.id, tabIndex: 0, role: "button", onclick: () => pick(c.id), onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); pick(c.id); } }, onpointerenter: () => HA.point(getClip(c.id)), onpointerleave: () => HA.point(null) }, el("i", { class: "nq-lc nq-" + t, html: icon(t) }), el("span", {}, a, sub && el("small", {}, " " + sub)));
      if (sel && can) row.append(small(IX.up, "Bring forward", () => NQ.layer.order(c, 1)), small(IX.down, "Send back", () => NQ.layer.order(c, -1))); if (!isMain(c)) row.append(small(c.disabled ? IX.off : IX.eye, c.disabled ? "Show it again" : "Hide it", () => NQ.layer.hide(getClip(c.id)), c.disabled ? "hid" : "")); return row; }));
  }
  const pick = (id) => { const c = getClip(id); if (!c) return; HA.point(null); selectClip(id); HA.reveal(c); NQ.redraw(); sig = ""; draw(); };
  function toggle(v) { open = v; sig = ""; list.classList.toggle("hidden", !v); btn.classList.toggle("on", v); btn.setAttribute("aria-expanded", String(v)); if (!v) HA.point(null); else draw(); }
  btn.addEventListener("click", () => toggle(!open)); for (const n of ["pointerdown", "dblclick", "wheel"]) for (const e of [btn, list]) e.addEventListener(n, (x) => x.stopPropagation());
  window.addEventListener("keydown", (e) => { if (open && e.key === "Escape") { e.stopImmediatePropagation(); toggle(false); } }, true);
  window.addEventListener("pointerdown", (e) => { if (open && !list.contains(e.target) && !btn.contains(e.target) && !stage.contains(e.target) && !els.inspector.contains(e.target)) toggle(false); }, true);
  const df0 = drawFrame; drawFrame = function (...a) { const r = df0(...a); if (!state.exporting && !runtime.sampling) draw(); return r; };

  /* ── right click ── */
  function menu(x, y, c, below = []) {
    hideTrackCtxMenu(); const m = el("div", { class: "ctx-menu nq-ctx" }), lock = HA.frozen(c), item = (label, run, keys, off) => m.append(el("button", { type: "button", class: "ctx-item", disabled: !!off, onclick: () => { hideTrackCtxMenu(); run(); } }, el("span", {}, label), keys && el("kbd", {}, keys))), line = () => m.append(el("hr", {}));
    if (below.length > 1) { m.append(el("div", { class: "nq-ch" }, "Here, from top to bottom")); for (const b of below) { const [a, s] = nameOf(b); m.append(el("button", { type: "button", class: "ctx-item nq-cl" + (b === c ? " on" : ""), onpointerenter: () => HA.point(b), onpointerleave: () => HA.point(null), onclick: () => { hideTrackCtxMenu(); pick(b.id); } }, el("i", { class: "nq-lc nq-" + NQ.typeOf(b), html: icon(NQ.typeOf(b)) }), el("span", {}, a + (s ? "  " + s : "")))); } line(); }
    if (c.kind !== "audio" && stacks(c)) { item("Bring to front", () => NQ.layer.order(c, 2), "", lock); item("Bring forward", () => NQ.layer.order(c, 1), "", lock); item("Send back", () => NQ.layer.order(c, -1), "", lock); item("Send to back", () => NQ.layer.order(c, -2), "", lock); line(); }
    item("Duplicate", () => NQ.dup(), "Ctrl+D"); item("Split at the playhead", () => splitAtPlayhead(), "S", lock || !(state.time > c.start + .04 && state.time < clipEnd(c) - .04)); if (c.kind === "video") item("Speed", () => NQ.ui.openSpeed(), "", lock); if (!isMain(c)) item(c.disabled ? (c.kind === "audio" ? "Sound on" : "Show it again") : c.kind === "audio" ? "Mute it" : "Hide it", () => NQ.layer.hide(c)); item(c.locked ? "Unlock" : "Lock", () => NQ.layer.lock(c)); line(); item("Delete", () => NQ.del(), "Del", lock);
    document.body.append(m); trackCtxMenu = m; const r = m.getBoundingClientRect(); m.style.left = lim(x, 6, innerWidth - r.width - 6) + "px"; m.style.top = lim(y, 6, innerHeight - r.height - 6) + "px";
  }
  const ctx0 = showClipCtxMenu; showClipCtxMenu = function (x, y, c) { if (!simple()) return ctx0(x, y, c); if (!state.selIds.has(c.id)) selectClip(c.id); HA.goTo(c, { clientX: x, clientY: y }); menu(x, y, c); };
  stage.addEventListener("contextmenu", (e) => { if (!HA.mode() || list.contains(e.target)) return; e.preventDefault(); const h = HA.hits(canvasPt(e)).map((q) => q.c), sel = getClip(state.selId), c = h.includes(sel) && !isMain(sel) ? sel : HA.under(canvasPt(e))?.c; if (!c) return; if (state.selId !== c.id) { selectClip(c.id); HA.reveal(c); NQ.redraw(); } menu(e.clientX, e.clientY, c, h); });
  NQ.layer.menu = menu; NQ.layer.open = toggle;
})();

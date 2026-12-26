/* The agent at work, on the screen of the editor: its icon as a small character walks to the clip it has just changed, works there,
   goes to the picture when it looks at it, waits while it thinks, waves and leaves when it is done. Only on this screen: it lies over
   the page and is in no picture and no export. Nothing can be clicked on it, so it is never in the way. (Characters: buddy.js) */
"use strict";
(() => {
  const NQ = window.NQ, B = window.NuqtaBuddy, { el, get } = NQ.ui, lim = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (k) => (k = lim(k, 0, 1), k * k * (3 - 2 * k)), H = 78, BOX = 160, now = () => performance.now() / 1000;
  if (/[?&](exportJob|view)=/.test(location.search)) { NQ.crew = { news() { }, lead: () => false, leading: () => false, off() { }, shows: () => false, face: () => el("i", {}) }; return; }
  const all = new Map(), calm = matchMedia("(prefers-reduced-motion: reduce)"), LOOKING = /nuqta_(frame|look|check|clicks|export)/; let run = 0, last = 0;
  const on = () => get("crew", true) !== false && !state.exporting && !document.hidden && document.querySelector("#nqHome")?.classList.contains("hidden") !== false;

  /** A small round face of an agent, for the bar and the list. */
  const face = (name, size = 24) => { const d = Math.max(1, Math.min(3, devicePixelRatio || 1)), c = el("canvas", { class: "nq-face", width: String(size * d), height: String(size * d), "aria-hidden": "true", style: `width:${size}px;height:${size}px` }), g = c.getContext("2d"), R = size * d * .4; g.translate(size * d / 2, size * d / 2); const [s, y, light] = B.body(g, R, B.artOf(name)); g.translate(0, y * R); B.face(g, R * s, {}, light); return c; };

  /* ── where it can stand (px of the window; its feet) ── */
  const lane = () => els.timelineScroll.getBoundingClientRect(), stage = () => $("monitorStage").getBoundingClientRect();
  /** On top of a clip. Outside the part you see: at that end of the timeline. */
  function onClip(id, i = 0) {
    const d = els.tracks.querySelector(`.clip[data-id="${CSS.escape(id)}"]`), q = lane(); if (!d) return null; const r = d.getBoundingClientRect(), head = 70, x = r.left + Math.min(r.width / 2, 46) + i * 40; return { x: lim(x, q.left + head + 20, q.right - 40), y: lim(r.top + 5, q.top + 34, q.bottom - 6), seen: r.right > q.left + head && r.left < q.right && r.bottom > q.top && r.top < q.bottom };
  }
  const atTime = (t, i = 0) => { const q = lane(), r = els.tracks.querySelector('.track[data-track="V1"]')?.getBoundingClientRect(), l = els.tracks.getBoundingClientRect(); return { x: lim(l.left + t * state.pps + i * 40, q.left + 90, q.right - 40), y: lim((r ? r.top : q.top + 60) + 5, q.top + 34, q.bottom - 6) }; };
  const atPicture = (i = 0) => { const s = stage(), c = els.preview.getBoundingClientRect(); return { x: lim(c.left + 44 + i * 60, s.left + 40, s.right - 40), y: Math.min(c.bottom, s.bottom) - 6 }; };
  /** The Take over button stays free to see. */
  const free = (p) => { const b = document.querySelector("#nqWatch button")?.getBoundingClientRect(); if (b?.width && p.y - H < b.bottom && p.y > b.top && p.x > b.left - 40 && p.x < b.right + 40) p.x = b.right + 42; return p; };
  const place = (a, i) => { const w = a.at, p = w.spot && w.spot(); if (p) return { x: lim(p.x, 26, innerWidth - 26), y: lim(p.y, H + 4, innerHeight - 4) }; return free((w.clip && onClip(w.clip, i)) || (w.pic && atPicture(i)) || atTime(w.t ?? state.time, i)); };

  /* ── news (team.js) ── */
  function get1(name) {
    let a = all.get(name); if (a) return a; const cv = el("canvas", { width: "0", height: "0" }), say = el("span", { class: "say" }), box = el("div", { class: "nq-crew", "aria-hidden": "true" }, cv, say); document.body.append(box);
    a = { name, art: B.artOf(name), box, cv, g: cv.getContext("2d"), say, at: { t: state.time }, todo: [], x: 0, y: 0, phase: 0, born: now(), bye: 0, busyTill: 0, moved: null, text: "", textTill: 0, job: "" }; all.set(name, a); const q = place(a, all.size - 1); a.x = q.x - (calm.matches ? 0 : 70); a.y = q.y; return a;
  }
  const speak = (a, text, s = 3.4) => { text = String(text || ""); a.text = text.charAt(0).toUpperCase() + text.slice(1); a.textTill = now() + s; };
  /** agents = who is connected and what it is doing now, turn = who edits, fresh = the changes since the last news. here(a) = in this video. */
  function news({ agents = [], turn = null, fresh = [], here = () => true, doing = () => "" }) {
    if (!on()) { for (const a of all.values()) a.box.remove(); all.clear(); return; }
    const work = new Set(); for (const g of agents) if (g.doing && here(g)) { work.add(g.name); const a = get1(g.name); a.bye = 0; if (a.job !== g.doing) { a.job = g.doing; if (LOOKING.test(g.doing) && !a.led) { a.todo = []; a.at = { pic: true }; } if (!a.led) speak(a, doing(g), 60); } } else if (g.did && here(g.did) && Date.now() - g.did.at < 2500 && all.get(g.name)?.did !== g.did.at) { const a = get1(g.name); a.did = g.did.at; a.bye = 0; work.add(a.name); if (LOOKING.test(g.did.tool) && !a.led && !fresh.some((s) => s.agent === g.name)) { a.todo = []; a.at = { pic: true }; a.busyTill = now() + 1.6; speak(a, doing({ doing: g.did.tool }), 2.2); } }
    if (turn?.by) { work.add(turn.by); const a = get1(turn.by); a.bye = 0; }
    for (const s of fresh) { const a = get1(s.agent || "Agent"); a.bye = 0; work.add(a.name); const ids = (s.ids || []).filter((id) => getClip(id)).sort((p, q) => getClip(p).start - getClip(q).start), few = ids.length > 5 ? ids.filter((_, i) => i % Math.ceil(ids.length / 5) === 0) : ids; a.todo = few.length ? few.map((clip) => ({ clip })) : [{ t: s.from ?? state.time }]; a.next = 0; a.busyTill = now() + 1.2 + a.todo.length * 1.1; speak(a, short(s.text), Math.max(3.4, a.todo.length * 1.2 + 1.6)); }
    for (const a of all.values()) { if (!agents.some((g) => g.name === a.name && g.doing)) { if (a.job) { a.job = ""; if (a.textTill > now() + 10) a.textTill = now() + .8; } } if (!work.has(a.name) && !a.bye && !a.led && now() > a.busyTill + 2.2) { a.bye = now(); speak(a, "Done", 1.6); } }
    wake();
  }
  const wake = () => { if (all.size && !run) { last = now(); run = requestAnimationFrame(tick); } };
  const short = (t) => { t = String(t || "Edited"); return t.length > 46 ? t.slice(0, 45).replace(/[\s,]+\S*$/, "") + " …" : t; };

  /* ── moving and drawing ── */
  function tick() {
    run = 0; const t = now(), dt = Math.min(.1, t - last); last = t; if (!on()) { for (const a of all.values()) a.box.remove(); all.clear(); return; }
    let i = 0; for (const a of [...all.values()]) step(a, t, dt, i++); if (all.size) run = requestAnimationFrame(tick);
  }
  function step(a, t, dt, i) {
    if (!a.led && a.todo.length && t >= (a.next || 0) && !a.moved) { a.at = a.todo.shift(); a.next = t + 1.1; a.work = true; }
    const to = place(a, i), dx = to.x - a.x, dy = to.y - a.y, far = Math.hypot(dx, dy); let walk = 0, air = 0;
    if (calm.matches) { a.x = to.x; a.y = to.y; a.moved = null; }
    else if (!a.moved && far > 14) a.moved = { x: a.x, y: a.y, t, d: a.led ? lim(far / 760, .24, .72) * (a.quick || 1) : lim(far / 300, .34, 1.5), dir: Math.abs(dx) > 6 ? Math.sign(dx) : a.dir || 1 };
    if (a.moved) { const m = a.moved, k = (t - m.t) / m.d, q = ease(k), x = m.x + (to.x - m.x) * q, tall = Math.abs(to.y - m.y); walk = lim(Math.abs(to.x - m.x) / 50, 0, 1) * lim(Math.min(k, 1 - k) * 8, 0, 1); a.phase += Math.abs(x - a.x) / (H * .46 * 1.4); a.x = x; const lift = tall > 12 ? Math.min(46, 16 + tall * .22) : 0; air = lift * Math.sin(Math.PI * lim(k, 0, 1)); a.y = m.y + (to.y - m.y) * q; a.dir = m.dir; if (k >= 1) { a.moved = null; a.x = to.x; a.y = to.y; a.stay = t; if (a.at.dir) a.dir = a.at.dir; if (a.work) a.next = t + 1; } }
    else { a.x += dx; a.y += dy; }   // the timeline was scrolled: it stays on its clip
    const age = t - a.born, pop = age < .3 ? 1 + 2.2 * Math.pow(age / .3 - 1, 3) + 1.2 * Math.pow(age / .3 - 1, 2) : 1; let scale = pop, wave = 0, squash = 0, joy = 0; if (a.bye) { const b = t - a.bye; wave = lim(b / .2, 0, 1); joy = b > .3 ? 1 : 0; if (b > 1.3) { const n = (b - 1.3) / .32; squash = .16 * Math.sin(Math.min(1, n * 2) * Math.PI / 2); scale = n > .5 ? 1 - Math.pow((n - .5) * 2, 2) : 1; } if (b > 1.62) { a.box.remove(); all.delete(a.name); return; } }
    const still = !a.moved, looking = still && a.at.pic && !a.bye, press = still && a.led && a.at.press && !a.bye, busy = still && !a.bye && !looking && (t < a.busyTill || !!a.job && !/get_project|status|docs|notes|transcribe|silence/.test(a.job)), think = still && !busy && !looking && !a.bye, beat = Math.sin(t * 11), hand = press ? [a.dir === -1 ? -H * .62 : H * .62, -H * (.4 + .05 * Math.sin(t * 16))] : busy ? [a.dir === -1 ? -H * .6 : H * .6, -H * (.15 + .07 * beat)] : null;
    const d = Math.max(1, Math.min(2.5, devicePixelRatio || 1)), px = Math.round(BOX * d), g = a.g; if (a.cv.width !== px) { a.cv.width = a.cv.height = px; } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, BOX, BOX); g.translate(BOX / 2, BOX - 22);
    const flip = a.dir === -1 && !a.bye; if (flip && hand) hand[0] = -hand[0]; if (flip) g.scale(-1, 1);
    B.draw(g, { x: 0, y: -air, h: H, art: a.art, dark: true, walk, phase: a.phase, stride: 1.35, dir: 1, lean: .1 * walk, look: looking ? .9 : think ? Math.sin(t * .9) : .5 * walk, blink: B.blink(t + i), joy: joy || (busy && a.todo.length === 0 && t > a.busyTill - .5 ? 1 : 0), t, hand: hand || (looking ? [H * .4, -H * .5] : null), tool: looking ? "glass" : press ? "none" : "marker", long: .28, color: "#ffc53d", toolAngle: hand ? Math.PI - .7 + beat * .12 : 0, reach: 1, fold: think ? ease((t - (a.stay || a.born) - .8) / .4) : 0, wave, scale, squash, air: air ? .6 : 0, fall: air });
    if (busy && !press) { g.fillStyle = "#ffc53d"; for (let n = 0; n < 4; n++) { const f = (t * 1.7 + n / 4) % 1, w = n * 1.7 + 2; g.globalAlpha = 1 - f; g.beginPath(); g.arc(H * .62 + Math.cos(w) * f * 13, -H * .08 - f * 15 + Math.sin(w) * 5, 1.8 * (1 - f * .6), 0, 7); g.fill(); } g.globalAlpha = 1; }
    a.box.style.transform = `translate(${(a.x - BOX / 2).toFixed(1)}px,${(a.y - BOX + 22).toFixed(1)}px)`; const show = a.text && t < a.textTill; if (show && a.say.textContent !== a.text) { a.say.textContent = a.text; a.wide = a.say.offsetWidth; } if (a.shown !== show) { a.shown = show; a.say.classList.toggle("on", !!show); }
    if (show) { const w = a.wide || 0, right = a.x + H * .5 + 8, side = a.led && a.at.press ? a.dir : 0, l = (side === -1 ? Math.max(8, a.x - 34) : (side !== 1 || a.x - H * .5 - 16 - w < 0) && right + w < innerWidth - 8 ? right : a.x - H * .5 - 8 - w) - (a.x - BOX / 2), top = side === -1 ? 28 : 66; if (Math.abs(l - (a.left ?? -1e3)) > .5 || top !== a.top) { a.left = l; a.top = top; a.say.style.left = l.toFixed(1) + "px"; a.say.style.top = top + "px"; } }
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden && run) { cancelAnimationFrame(run); run = 0; } else if (!document.hidden && all.size && !run) { last = now(); run = requestAnimationFrame(tick); } });
  /* ── one change after the other ──
     A change arrives as a whole. Here it is shown the way a person would do it: the agent opens the menu, picks the effect, draws its box
     on the video, sets it on its lane and shows its settings. Only the screen waits for it (a clip that has not had its turn is not
     shown yet), never the project: what is saved, played and exported is complete from the first moment. */
  const wait = new Set(), claimed = new Set(), news1 = new Map(), jobs = []; let leading = false, stopIt = 0, before = null, kept = null, wide = null, flags = {};
  const HOME = { zoom: "focus", magnify: "focus", spotlight: "focus", highlight: "focus", select: "focus", blur: "focus", click: "focus", pen: "focus", freeze: "focus", speed: "focus", shape: "focus", text: "text", graphic: "shapes", html: "shapes", svg: "shapes", comp: "shapes", audio: "sound", video: "media", image: "media", adjust: "focus", canvas: "canvas", mouse: "mouse", captions: "captions" };
  const SAY = { zoom: "a zoom", magnify: "a magnifier", spotlight: "a spotlight", highlight: "a highlight", select: "a text selection", blur: "a blur", click: "a click", pen: "a drawing", freeze: "a pause", speed: "the speed", shape: "a shape", text: "a text", graphic: "a graphic", html: "a graphic", svg: "a graphic", comp: "a group", audio: "a sound", video: "a video", image: "a picture", adjust: "a look", canvas: "the canvas", mouse: "the mouse", captions: "the captions" };
  const kindOf = (c) => c.kind === "image" && /^freeze/i.test(c.name || "") ? "freeze" : c.kind === "video" && (+c.props?.speed || 1) !== 1 ? "speed" : NQ.typeOf(c), sleep = (s) => new Promise((r) => setTimeout(r, s * 1000)), seen1 = (e) => { const r = e?.getBoundingClientRect(); return r && r.width > 4 && r.height > 4 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight ? r : null; };
  const follows = () => (get("follow", null) ?? NQ.watching()) === true && !state.playing && !handsOn() && !NQ.seekedLately();

  /* what is new: compared at the moment the change comes in, before it is painted */
  const print = (c) => JSON.stringify([c.mediaId, c.props, c.text, c.transitionIn, c.transitionOut, c.disabled]), place0 = (c) => [c.start, c.duration, c.in, c.track].join(), shape0 = () => ({ pid: runtime.projectId, clips: new Map(project.clips.map((c) => [c.id, print(c)])), places: new Map(project.clips.map((c) => [c.id, place0(c)])), media: new Map(project.media.map((m) => [m.id, 1])), canvas: JSON.stringify([project.nqFrame, project.nqMark]), mouse: JSON.stringify(project.clips.map((c) => c.props?.cursor && { ...c.props.cursor, at: 0 }).filter(Boolean)) });
  const sync1 = syncFromServer; let inSync = 0; syncFromServer = async function (...a) { inSync++; try { return await sync1(...a); } finally { inSync--; } };
  let lastPid; const apply1 = applyProject; applyProject = function (...a) {
    const use = inSync && !leaveIt() && lastPid === runtime.projectId && NQ.agents?.().some((g) => g.doing || g.did && Date.now() - g.did.at < 4000 || NQ.watching()), old = use ? shape0() : null, rects = use ? new Map([...els.tracks.querySelectorAll(".clip")].map((d) => [d.dataset.id, d])) : null, q = use && lane(), gone = []; if (use) for (const [id, d] of rects) if (!(a[0]?.clips || []).some((c) => c.id === id)) { const r = d.getBoundingClientRect(); if (r.width > 2 && r.right > q.left + 70 && r.left < q.right && r.top > q.top + 10 && r.bottom < q.bottom) gone.push([d.cloneNode(true), r]); }
    const r = apply1(...a), other = lastPid !== runtime.projectId; lastPid = runtime.projectId; if (other) { wait.clear(); news1.clear(); } if (!use || !old.clips.size && !old.media.size) return r; const now1 = shape0(), at = Date.now();
    for (const c of project.clips) { const was = old.clips.get(c.id); if (was === undefined) { news1.set(c.id, { at, k: "new" }); if (c.track !== "V1") { wait.add(c.id); setTimeout(() => { if (wait.has(c.id) && !claimed.has(c.id)) reveal([c.id]); }, 2600); } } else if (was !== now1.clips.get(c.id)) news1.set(c.id, { at, k: "set" }); else if (old.places.get(c.id) !== now1.places.get(c.id)) news1.set(c.id, { at, k: "move" }); }
    for (const [id, n] of news1) if (at - n.at > 60000) news1.delete(id); flags = { at, canvas: old.canvas !== now1.canvas, mouse: old.mouse !== now1.mouse, media: [...now1.media.keys()].some((id) => !old.media.has(id)) };
    for (const [e, b] of gone.slice(0, 24)) { e.classList.add("nq-ghost"); Object.assign(e.style, { left: b.left + "px", top: b.top + "px", width: b.width + "px", height: b.height + "px" }); document.body.append(e); setTimeout(() => e.remove(), 720); } return r;
  };
  const reb1 = rebuildClips; rebuildClips = function (...a) { const r = reb1(...a); if (wait.size) veil(); return r; };
  const veil = () => { for (const d of els.tracks.querySelectorAll(".clip")) d.classList.toggle("nq-wait", wait.has(d.dataset.id)); };
  const vis1 = visibleClipsAt; visibleClipsAt = function (...a) { const r = vis1(...a); return !wait.size || state.playing || state.exporting || runtime.sampling || runtime.jobHold ? r : r.filter((c) => !wait.has(c.id)); };
  function reveal(ids) { let any = false; for (const id of ids) { claimed.delete(id); if (wait.delete(id)) any = true; } if (!any) return; for (const d of els.tracks.querySelectorAll(".clip")) if (ids.includes(d.dataset.id)) { d.classList.remove("nq-wait"); d.classList.add("nq-born"); setTimeout(() => d.classList.remove("nq-born"), 1850); } NQ.redraw(); }
  const leaveIt = () => !on() || !!runtime.jobHold;

  /** The changes of an agent (team.js). true = they are shown here one by one. */
  function lead(fresh) {
    if (leaveIt() || !NQ.watching()) { if (wait.size && !leading) reveal([...wait]); return false; }
    for (const s of fresh) { jobs.push({ step: s }); for (const id of s.ids || []) claimed.add(id); } if (!leading) direct(); return true;
  }
  /** A step in its parts: what belongs together (an effect and its sounds) is one, the same kinds follow each other. */
  function parts(s) {
    if (/_(canvas|mouse)$/.test(s.tool)) return [{ agent: s.agent || "Agent", ids: s.ids || [], kind: s.tool.endsWith("mouse") ? "mouse" : "canvas", how: "set", first: true, t: s.from ?? state.time }]; const menu = { nuqta_captions: "captions", nuqta_auto_effects: "auto" }[s.tool];
    const cs = (s.ids || []).map((id) => getClip(id)).filter(Boolean), isNew = (c) => news1.get(c.id)?.k === "new", eyes = cs.filter((c) => c.kind !== "audio"), own = new Set(), out = [];
    const what = (c) => isNew(c) ? c.kind === "video" && kindOf(c) === "video" && project.clips.some((x) => x !== c && x.mediaId === c.mediaId) ? "" : "new" : news1.get(c.id)?.k || "";
    for (const c of [...eyes, ...cs.filter((c) => c.kind === "audio")]) { if (own.has(c.id)) continue; own.add(c.id); const k = what(c), ids = [c.id]; if (c.linkGroup) for (const x of cs) if (!own.has(x.id) && x.linkGroup === c.linkGroup && x.kind === "audio") { own.add(x.id); ids.push(x.id); } if (!k && !ids.some((id) => wait.has(id))) continue; out.push({ agent: s.agent || "Agent", id: c.id, ids, kind: kindOf(c), how: k || "set", t: c.start }); }
    const moved = out.filter((p) => p.how === "move"); if (moved.length > 2) { for (const p of moved.slice(1)) { moved[0].ids.push(...p.ids); out.splice(out.indexOf(p), 1); } moved[0].all = moved.length; }
    const first = new Map(), key = (p) => p.how + p.kind; for (const p of [...out].sort((a, b) => a.t - b.t)) if (!first.has(key(p))) first.set(key(p), first.size); out.sort((a, b) => first.get(key(a)) - first.get(key(b)) || a.t - b.t); out.forEach((p, i) => { p.first = !i || !menu && key(out[i - 1]) !== key(p); if (menu) p.home = menu; });
    if (!out.length) { const k = Date.now() - (flags.at || 0) > 6000 ? "" : flags.canvas ? "canvas" : flags.mouse ? "mouse" : flags.media ? "video" : ""; out.push({ agent: s.agent || "Agent", ids: [], kind: k, how: "set", first: true, t: s.from ?? state.time, text: k ? "" : s.text }); } return out;
  }
  const cost = (p) => p.how === "new" ? p.first ? 4.1 : 1.8 : p.first ? 2 : 1.1;
  async function direct() {
    leading = true; const mine = ++stopIt, ok = () => mine === stopIt && !leaveIt(); let list = [], a = null, hand = 1; kept = { tab: NQ.railNow(), shut: $("app").classList.contains("nq-noleft"), left: document.body.classList.contains("nq-left") };
    try {
      while (ok()) {
        while (jobs.length) { const j = jobs.shift(); for (let i = 0; i < 25 && ok() && (j.step.revision > project.revision || (j.step.ids || []).length && !j.step.ids.some((id) => getClip(id))); i++) await sleep(.1); const p = parts(j.step); for (const x of p) for (const id of x.ids) claimed.add(id); list.push(...p); hand = Math.ceil(list.length / 7); }
        if (!list.length) { await sleep(.9); if (jobs.length) continue; break; }
        // a long list goes faster, and a very long one in handfuls
        const all1 = list.reduce((n, p) => n + cost(p), 0), f = lim(9 / all1, .36, 1), p = list.shift(); let more = p.first ? 0 : hand - 1; while (more-- > 0 && list.length && list[0].kind === p.kind && list[0].how === p.how && list[0].agent === p.agent) p.ids.push(...list.shift().ids);
        const next = get1(p.agent); if (a && a !== next) a.led = false; a = next; a.led = true; a.bye = 0; a.quick = f; a.todo = []; wake(); await part(a, p, f, ok); reveal(p.ids); if (list[0]) for (const id of p.ids) claimed.delete(id);
      }
    } catch (e) { console.warn("nuqta: showing the agent's work stopped", e); } finally { if (mine === stopIt) end(); }
  }
  function end() {
    leading = false; jobs.length = 0; claimed.clear(); if (wait.size) reveal([...wait]); if (wide) { wide.classList.remove("on"); } for (const a of all.values()) if (a.led) { a.led = false; a.busyTill = now() - .8; if (a.at.spot) a.at = a.last?.id && getClip(a.last.id) ? { clip: a.last.id } : { t: state.time }; a.textTill = Math.min(a.textTill, now() + .8); }
    const k = kept; kept = null; document.body.classList.remove("nq-show-l", "nq-show-r"); if (k) { if (state.selId && k.sel === state.selId && state.selIds.size < 2) selectClip(null); if (NQ.railNow() !== k.tab) NQ.rail(k.tab, true); if (k.opened) { $("app").classList.toggle("nq-noleft", k.shut); document.body.classList.toggle("nq-left", k.left); window.dispatchEvent(new Event("resize")); NQ.redraw(); } }
  }
  /** Everything at once: the user takes over, starts to work, or looks away. */
  function flush() { if (!leading) { if (wait.size) reveal([...wait]); return; } stopIt++; end(); }

  /* the ways of one part */
  async function go(a, spot, f, o = {}) { a.at = { spot, dir: o.dir, press: o.press }; wake(); await sleep(.05); for (let i = 0; i < 45; i++) { const p = spot(); if (!p || !a.moved && Math.hypot(lim(p.x, 26, innerWidth - 26) - a.x, lim(p.y, H + 4, innerHeight - 4) - a.y) < 16) break; await sleep(.03); } a.busyTill = now() + .5; }
  const press = (e) => { if (!e) return; e.classList.remove("nq-press"); void e.offsetWidth; e.classList.add("nq-press"); setTimeout(() => e.classList.remove("nq-press"), 520); };
  const right = (e) => () => { const r = seen1(e); return r && { x: r.right + H * .36, y: r.top + r.height / 2 + H * .46 }; };
  function light(side) { document.body.classList.toggle("nq-show-l", side === "l"); document.body.classList.toggle("nq-show-r", side === "r"); }
  /** In a narrow window the left and the right panel share one place. */
  const share = (left) => { if (document.body.classList.contains("nq-tight") && document.body.classList.contains("nq-left") !== left) { if (kept) kept.opened = true; document.body.classList.toggle("nq-left", left); NQ.redraw(); } };
  function cardOf(c, kind) { const P = $("nqPane"); if (kind === "text") { const t = Object.entries(NQ.C.TEXTS).find(([, v]) => v.name === c?.name)?.[0] || "label"; return P.querySelector(`[data-drop="text:${t}"]`); } return P.querySelector(`[data-t="${CSS.escape(kind)}"]`); }
  /** The box of a clip on the video, in px of the window. */
  function boxOf(c) {
    const v = els.preview.getBoundingClientRect(), W = project.width, HH = project.height, k = v.width / W, p = c.props, i = p.shapes?.[0]; let x = +p.x || 0, y = +p.y || 0, w, h; if (!(v.width > 40)) return null;
    if (NQ.isZoom(c)) { x = +p.zoom.x || 0; y = +p.zoom.y || 0; w = W / p.zoom.scale; h = HH / p.zoom.scale; } else if (i) { w = i.w * (+p.scale || 1); h = i.h * (+p.scale || 1); } else if (p.pen) { w = p.pen.w; h = p.pen.h; } else if (p.masks?.[0]) { const m = p.masks[0]; x = (m.x - .5) * W; y = (m.y - .5) * HH; w = m.w * W; h = m.h * HH; } else if (c.kind === "text") { w = Math.min(W * .6, (p.text || "").length * (+p.fontSize || 60) * .5 + 60); h = (+p.fontSize || 60) * 1.7; } else return null;
    const z = !NQ.isZoom(c) && !NQ.pinned?.(c) && NQ.view(state.time); if (z) { x = (x - z.x) * z.s; y = (y - z.y) * z.s; w *= z.s; h *= z.s; } const L = lim(x - w / 2 + W / 2, 0, W), T = lim(y - h / 2 + HH / 2, 0, HH), R = lim(x + w / 2 + W / 2, 0, W), B = lim(y + h / 2 + HH / 2, 0, HH); return R - L > 6 && B - T > 4 ? { l: v.left + L * k, t: v.top + T * k, w: (R - L) * k, h: (B - T) * k } : null;
  }
  const seek = (t) => { if (!follows()) return false; setTime(Math.max(0, t)); ensurePlayheadVisible(); NQ.redraw(); return true; };
  /** Its lane comes into view. */
  function laneIn(id) { const d = els.tracks.querySelector(`.clip[data-id="${CSS.escape(id)}"]`) || (follows() ? NQROWS.bring(id) : null), q = lane(); if (!d) return; const r = d.getBoundingClientRect(); if (r.top < q.top + 30) els.timelineScroll.scrollTop -= q.top + 34 - r.top; else if (r.bottom > q.top + els.timelineScroll.clientHeight) els.timelineScroll.scrollTop += r.bottom - q.top - els.timelineScroll.clientHeight + 6; if (follows() && (r.left > q.right - 60 || r.right < q.left + 90)) els.timelineScroll.scrollLeft += r.left - q.left - (q.width * .35); }
  async function part(a, p, f, ok) {
    const c = p.id && getClip(p.id), home = p.home || HOME[p.kind], simple = $("app").classList.contains("nq-simple"), name = SAY[p.kind] || ""; a.last = p; speak(a, p.text ? short(p.text) : p.all ? `Moving ${p.all} clips` : `${p.how === "new" ? "Adding" : p.how === "move" ? "Moving" : "Changing"} ${p.how === "new" ? name : name.replace(/^an? /, "the ")}`, 9);
    // 1. the menu, and the effect in it
    if (p.first && home && simple && (p.how === "new" || !c)) {
      const b = $("nqRail").querySelector(`[data-r="${home}"]`); if (seen1(b)) { light("l"); await go(a, right(b), f, { dir: -1, press: true }); if (!ok()) return; press(b); if (kept.shut || document.body.classList.contains("nq-tight")) kept.opened = true; share(true); if (NQ.railNow() !== home || $("app").classList.contains("nq-noleft")) NQ.rail(home, true); await sleep(.26 * f); if (!ok()) return;
        const e = cardOf(c, p.kind); if (e) { e.scrollIntoView({ block: "nearest" }); if (seen1(e)) { await go(a, () => { const r = seen1(e); return r && { x: r.right - H * .1, y: r.top + r.height / 2 + H * .46 }; }, f, { dir: -1, press: true }); if (!ok()) return; press(e); await sleep(.3 * f); } } else await sleep(.45 * f); if (!ok()) return; }
    }
    if (!c) { if (!home) { a.at = { t: p.t }; await sleep(1.1 * f); } return; }
    // 2. its place on the video
    if (p.how === "new" && c.kind !== "audio" && !state.playing) {
      const zoom = NQ.isZoom(c); if (seek(zoom ? c.start : c.start + Math.min(.9, c.duration * .5))) { const r = boxOf(c); if (r) {
        wide ||= document.body.appendChild(el("div", { id: "nqPlace" })); wide.style.transition = "opacity .15s"; Object.assign(wide.style, { transform: `translate(${r.l}px,${r.t}px)`, width: "8px", height: "8px" }); await go(a, () => ({ x: r.l + 6, y: r.t + H * .55 }), f, { dir: 1 }); if (!ok()) return; const s = .42 * f; wide.classList.add("on"); void wide.offsetWidth; wide.style.transition = `opacity .15s, width ${s}s ease-in-out, height ${s}s ease-in-out`; wide.style.width = r.w + "px"; wide.style.height = r.h + "px"; await go(a, () => ({ x: r.l + r.w + 8, y: r.t + r.h + H * .5 }), f, { dir: -1 }); await sleep(.16 * f); wide.classList.remove("on"); if (!ok()) return; } else { const v = els.preview.getBoundingClientRect(); if (v.width > 40) { await go(a, () => ({ x: v.left + v.width / 2, y: v.top + v.height / 2 + H * .4 }), f); await sleep(.2 * f); if (!ok()) return; } } }
    }
    // 3. its lane: now it is there, on the timeline and in the picture
    laneIn(c.id); light(""); const spot = () => onClip(c.id); reveal(p.ids); NQ.glow?.(p.ids); await go(a, () => { const q = spot(); return q && free(q); }, f, { dir: 1 }); if (!ok()) return; a.busyTill = now() + 1.2;
    // 4. its settings
    if (NQ.watching() && getClip(c.id)) { share(false); if (state.selId !== c.id) selectClip(c.id); if (kept) kept.sel = c.id; light("r"); } if (c.kind !== "audio") seek(NQ.isZoom(c) ? c.start + Math.min((+c.props.zoom.in || .8) + .05, c.duration * .6) : c.start + (p.kind === "select" ? Math.min(NQ.sel.plan(c).done, c.duration * .8) : Math.min(1.2, c.duration * .6))); await sleep(.4 * f); if (!ok()) return;
    if (p.first && p.how !== "move" && simple && NQ.watching()) { const I1 = $("nqInsp"), cast = I1.querySelector(".nq-cast .on"); cast?.scrollIntoView({ block: "nearest" }); const hit = [cast, ...I1.querySelectorAll(".nq-seg .on, .nq-sw .on")].filter(seen1), e = hit[0] || I1.querySelector("h2"); if (seen1(e)) { await go(a, () => { const r = seen1(I1), k = seen1(e); return r && k && { x: r.left - H * .2, y: k.top + k.height / 2 + H * .46 }; }, f, { dir: 1, press: true }); if (!ok()) return; for (const x of hit.slice(0, 4)) { press(x); await sleep(.13 * f); } await sleep(.4 * f); } }
  }
  for (const ev of ["pointerdown", "keydown"]) window.addEventListener(ev, (e) => { if (leading && (!NQ.watching() || e.target?.closest?.("#nqWatch button"))) flush(); }, true);
  document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });
  setInterval(() => { if (project.clips.length) lastPid ??= runtime.projectId; if (wait.size && (leaveIt() || runtime.projectId !== (before ??= runtime.projectId))) { before = runtime.projectId; flush(); } before = runtime.projectId; }, 400);
  NQ.crew = { news, lead, leading: () => leading, flush, face, all, shows: (name) => all.has(name) && !all.get(name).bye, off: () => { flush(); for (const a of all.values()) a.box.remove(); all.clear(); } };
})();

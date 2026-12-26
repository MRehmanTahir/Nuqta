/* Working with an agent: the Chat button and the panel's "Changes" tab (connect another agent, who is here, what was changed,
   take it back; the chat itself is chat-ui.js), and the
   reminder about AI-made parts in the Export dialog. The agent's side is mcp.js and lite/agent.js. */
"use strict";
(() => {
  const NQ = window.NQ, { el, F, note, get, put, I, post, ago } = NQ.ui, AI = window.NuqtaClips.AI, q = (s, r = document) => r.querySelector(s);
  const ICON = I('<path d="M5.500 5h13A2.500 2.500 0 0 1 21 7.500v7a2.500 2.500 0 0 1-2.500 2.500H12l-4.500 3.500V17h-2A2.500 2.500 0 0 1 3 14.500v-7A2.500 2.500 0 0 1 5.500 5z"/><path d="M8 11h.01M12 11h.01M16 11h.01" stroke-width="2.4"/>');
  let S = { agents: [], steps: [], path: "" }, seen = null, how = false, app = "claude-code"; const flash = new Map();

  /* ── the button in the top bar ── */
  const chip = el("button", { type: "button", class: "btn nq-agent", "aria-label": "Chat", onclick: () => NQ.openAgent() }, el("span", { class: "ic", html: ICON }), el("i", {}), el("span", { class: "tx" }, "Chat")); q(".nq-rec").before(chip);
  const DOING = { nuqta_status: "looking around", nuqta_get_project: "reading the timeline", nuqta_docs: "reading the guide", nuqta_frame: "looking at the picture", nuqta_clicks: "reading your clicks", nuqta_look: "looking through the video", nuqta_canvas: "changing the canvas", nuqta_add_effects: "adding effects", nuqta_auto_effects: "adding auto effects", nuqta_add_graphics: "adding graphics", nuqta_check: "checking the video", nuqta_notes: "reading your notes", nuqta_mouse: "changing the mouse", nuqta_transcribe: "listening to your voice", nuqta_captions: "making captions", nuqta_silence: "looking for silences", nuqta_export: "exporting", nuqta_import_media: "adding a file" };
  const doing = (a) => a.doing ? DOING[a.doing] || "editing" : "", here = (a) => !a.video || a.video === runtime.projectId, busy = () => S.agents.find((a) => a.doing && here(a));   // an agent can be at work in another video
  function chipDraw() { const b = busy(), a = b || S.agents[S.agents.length - 1]; chip.className = "btn nq-agent" + (b ? " busy" : a ? " on" : ""); q(".tx", chip).textContent = b ? `${b.name} is ${doing(b)}` : "Chat"; chip.title = a ? `${a.name} is connected` : "Say what you want changed, and see it happen"; }
  /* chat-ui.js shows pane() as its "Changes" tab, and says when it is open */
  const open = () => NQ.chatTab() === "changes", draw = () => { if (open()) NQ.chatDraw(); }, steps0 = () => S.steps.length;

  /* ── the panel ── */
  async function copy(text, b, done = "Copied") { try { await navigator.clipboard.writeText(text); } catch { const t = el("textarea", { style: "position:fixed;opacity:0" }); t.value = text; document.body.append(t); t.select(); document.execCommand("copy"); t.remove(); } const was = b.textContent; b.textContent = done; b.classList.add("done"); setTimeout(() => { b.textContent = was; b.classList.remove("done"); }, 1600); }
  const json = () => JSON.stringify({ mcpServers: { nuqta: { command: "node", args: [S.path] } } }, null, 2);
  const message = () => `Please connect to Nuqta, the video editor on this computer, so we can edit my video together.\n\n1. Add it to yourself as an MCP server named "nuqta": command node, argument "${S.path}".\n2. If its tools only load in a new session, you can use it right now from the terminal: node "${S.path}" help\n3. Call nuqta_status first, then nuqta_docs with section "nuqta". It tells you what is on my timeline and what I have selected.\n\nThe editor is open at ${location.origin}, so I see every change live and can undo it. Tell me when you are ready, and don't change anything yet.`;
  const APPS = {
    "claude-code": ["Claude Code", () => `claude mcp add --transport stdio --scope user nuqta -- node "${S.path}"`, "Run this in a terminal, then start a new session."], codex: ["Codex", () => `codex mcp add nuqta -- node "${S.path}"`, "Run this in a terminal, then restart Codex. In the Codex app: Settings, MCP servers, Add server."],
    claude: ["Claude app", json, "In the Claude app open Settings, Developer, Edit config. Paste this, save, then quit the app fully and open it again. If the file already lists servers, add only the nuqta part."], other: ["Other", json, "Cursor, VS Code, Gemini and most other agents have an MCP settings file or page. The command is node, the argument is the path below."],
  };
  const ASK = ["Add zooms and highlights to my recording", "Cut out the silent parts", "Add captions for my voice", "Add a title at the start and a label for each step"];
  function row(s) {
    const t = el("div", { class: "nq-step" + (s.back ? " back" : "") }, el("b", {}, s.back ? "Taken back: " + s.text : s.text), el("small", {}, `${s.agent}, ${ago(s.at)}`)); if (s.back) return t; const live = s.from != null && s.from <= Math.max(0, ...project.clips.map(clipEnd));
    t.append(el("div", { class: "nq-row2" }, live && F.btn("Show", () => show(s)), F.btn("Take back", (e) => takeBack([s.id], e.currentTarget)))); return t;
  }
  function pane() {
    const out = [S.agents.length ? el("h2", {}, "Connected now") : steps0() ? null : el("h2", {}, "Nothing changed yet")], steps = [...S.steps].reverse(), live = steps.filter((s) => !s.back);
    if (S.agents.length) out.push(...S.agents.map((a) => el("div", { class: "nq-who" + (a.doing ? " busy" : "") }, NQ.crew ? NQ.crew.face(a.name, 30) : el("i", {}), el("span", {}, el("b", {}, a.name), el("small", {}, !here(a) && a.doing ? "At work in another video" : a.doing ? "Now " + doing(a) : "Connected and ready")))));
    else out.push(note("Everything the chat or another agent changes in this video is listed here, and one click takes it back. An agent you already use elsewhere can also work on this video:"), el("div", { class: "nq-setup" }, F.btn("Copy the setup message", (e) => copy(message(), e.currentTarget, "Copied. Now paste it to your agent"), "main"), note("Paste it into your agent's chat. The agent connects itself and asks you for permission.")));
    if (S.agents.length || live.length) { const f = el("input", { type: "checkbox", checked: get("follow", false) === true, onchange: () => put("follow", f.checked) }); out.push(el("label", { class: "nq-c", title: "The playhead goes to what the agent just changed, unless you are playing or editing" }, f, el("span", { class: "nq-sld" }), "Take me to each change")); const w = el("input", { type: "checkbox", checked: get("watchOnly", true) !== false, onchange: () => { put("watchOnly", w.checked); NQ.turn(S.turn); } }); out.push(el("label", { class: "nq-c", title: "You can play and move through the video, but not change it by accident. You can take over at any time" }, w, el("span", { class: "nq-sld" }), "While it edits, I only watch")); const p = el("input", { type: "checkbox", checked: get("crew", true) !== false, onchange: () => { put("crew", p.checked); if (!p.checked) NQ.crew?.off(); } }); out.push(el("label", { class: "nq-c", title: "Its icon walks to the clip it changes. Only here in the editor, never in your video" }, p, el("span", { class: "nq-sld" }), "Show it at work")); }
    if (S.agents.length && !steps.length) out.push(note("Things you can ask it. Click to copy:"), el("div", { class: "nq-ask" }, ASK.map((t) => el("button", { type: "button", onclick: (e) => copy(t, e.currentTarget) }, t))));
    if (steps.length) out.push(el("div", { class: "nq-steps" }, el("h3", {}, "What it changed"), steps.slice(0, 12).map(row), live.length > 1 && F.btn(`Take back all ${live.length}`, (e) => takeBack(live.map((s) => s.id), e.currentTarget), "danger")));
    out.push(el("button", { type: "button", class: "nq-all", "aria-expanded": String(how), onclick: () => { how = !how; draw(); } }, how ? "Hide the manual setup" : S.agents.length ? "Connect another agent" : "Set it up by hand"));
    if (how) { const [, text, tip] = APPS[app], code = text(); out.push(el("div", { class: "nq-how" }, S.agents.length > 0 && F.btn("Copy the setup message", (e) => copy(message(), e.currentTarget)), el("div", { class: "nq-seg" }, Object.entries(APPS).map(([k, [n]]) => el("button", { type: "button", class: k === app ? "on" : null, "aria-pressed": String(k === app), onclick: () => { app = k; draw(); } }, n))), note(tip), el("pre", { tabindex: "0" }, code), F.btn("Copy", (e) => copy(code, e.currentTarget)))); }
    return out;
  }
  NQ.agentPane = pane; NQ.steps = () => S.steps; NQ.showStep = (id) => { const s = S.steps.find((x) => x.id === id); if (s) show(s); }; NQ.agentPoll = () => poll(); NQ.agents = () => S.agents; NQ.glow = (ids) => glow(ids);

  /* ── its changes: shown, followed, taken back ── */
  function show(s) { if (state.playing) pause(); const cs = s.ids.map(getClip).filter(Boolean), t = cs.length ? Math.min(...cs.map((c) => c.start)) : s.from, c = cs.length === 1 ? cs[0] : null; setTime(t + (cs.length ? Math.min(...cs.filter((x) => x.start === t).map((x) => Math.min(.6, x.duration / 2))) : 0)); if (c && !NQ.watching()) selectClip(c.id); glow(s.ids); ensurePlayheadVisible(); NQ.redraw(); }
  function glow(ids) { const until = performance.now() + 1800; for (const id of ids) flash.set(id, until); mark(); setTimeout(() => { for (const [id, t] of flash) if (t <= performance.now() + 20) flash.delete(id); mark(); }, 1850); }
  function mark() { const now = performance.now(); for (const d of els.tracks.querySelectorAll(".clip")) d.classList.toggle("nq-new", (flash.get(d.dataset.id) || 0) > now); }
  const reb0 = rebuildClips; rebuildClips = function (...a) { const r = reb0(...a); if (flash.size) mark(); return r; };
  /** An agent may write a clip with few settings; the page saves all of them. Written out, only real changes differ. */
  const full = (d, now) => ({ ...d, ...(d.markers && now ? { markers: d.markers.map((m) => { const n = m.note && m.pin && (now.markers || []).find((x) => x.id === m.id); return n?.pin && n.pin.m === m.pin.m && n.pin.s === m.pin.s ? { ...m, t: n.t, pin: n.pin } : m; }) } : {}), clips:   // a note that only moved along with its video was not changed by anybody
    d.clips.map((c) => ({ ...c, in: c.in || 0, props: { ...DEFAULT_PROPS, ...c.props } })) });
  /** Undo one or more agent edits, also later ones or ones in the middle: only what the agent did goes, what the user did since stays. */
  async function takeBack(ids, b) {
    if (state.compCtx) { toast("Close the open group first"); return; } if (b) b.disabled = true;
    try {
      const steps = []; for (const id of [...ids].sort().reverse()) { const r = await fetch("/api/lite/agent/step?id=" + encodeURIComponent(id)); if (!r.ok) throw new Error((await r.json()).error); steps.push(await r.json()); } if (steps.some((s) => s.meta.project && runtime.projectId && s.meta.project !== runtime.projectId)) throw new Error("that change was in another video");
      if (state.playing) pause(); const now = JSON.parse(projectText()); let doc = now; for (const s of steps) { const had = new Set(s.before.media.map((m) => m.id)), a = full(s.after, now); doc = FableCutMerge.merge(a, doc, full(s.before, now)).doc; const used = new Set([doc, ...(doc.comps || []), ...(doc.sequences || [])].flatMap((d) => (d.clips || []).map((c) => c.mediaId))); doc.media = doc.media.filter((m) => had.has(m.id) || used.has(m.id) || !a.media.some((x) => x.id === m.id)); }
      if (FableCutMerge.same({ ...doc, revision: 0 }, { ...now, revision: 0 })) toast("Nothing left to take back there: you have changed it since");
      else { const snap = undoSnapshot(), m0 = project.media, sel = [...state.selIds], one = state.selId; applyProject({ ...doc, revision: project.revision }); setSelection(sel.filter((id) => getClip(id)), getClip(one) ? one : undefined); pushUndo((outsideEditStep(snap, undoSnapshot(), m0, project.media) || snap).replace('{"outside":true,', "{")); scheduleSave(); renderBin(); NQ.redraw(); toast(ids.length > 1 ? `Took back ${ids.length} changes. Your own edits stay.` : "Taken back. Your own edits stay."); }
      await post("/api/lite/agent/back", { ids }); await poll();
    } catch (e) { toast("Couldn't take it back: " + e.message); } finally { if (b) b.disabled = false; }
  }
  NQ.takeBack = takeBack;

  /* ── news from the server ── */
  let sig = "", timer = 0, asking = false, again = false;
  async function poll() {
    clearTimeout(timer); if (asking) { again = true; return; } asking = true;
    try {
      const asked = runtime.projectId || null, j = await fetch("/api/lite/agent" + (runtime.projectId ? "?project=" + encodeURIComponent(runtime.projectId) : "")).then((r) => r.ok ? r.json() : null); if (!j) return; NQ.fresh?.(j.page); S = j; if (asked !== (runtime.projectId || null)) { again = true; return; } NQ.turn(j.turn); NQ.tabs?.work(j.videos || []); { const by = new Map(); for (const a of j.agents) { const o = by.get(a.name), k = !o || a.doing ? a : o, d = a.did && { ...a.did, video: a.video }; k.did = d && !(o?.did?.at > d.at) ? d : o?.did; by.set(a.name, k); } j.agents = [...by.values()]; } const pid = runtime.projectId || "", fresh = seen && seen.pid === pid ? j.steps.filter((s) => !seen.ids.has(s.id) && !s.back) : []; seen = { pid, ids: new Set(j.steps.map((s) => s.id)) }; chipDraw(); const led = fresh.length > 0 && !!NQ.crew?.lead?.(fresh); NQ.crew?.news({ agents: j.agents, turn: j.turn, fresh: led ? [] : fresh, here, doing });
      if (led) NQ.chatDraw(); else if (fresh.length) { const s = fresh[fresh.length - 1]; glow(fresh.flatMap((x) => x.ids)); if (!NQ.chatTab() && !NQ.crew?.shows(s.agent)) toast(`${s.agent}: ${s.text}`); NQ.chatDraw(); if ((get("follow", null) ?? NQ.watching()) === true && !state.playing && !handsOn() && !NQ.seekedLately() && s.from != null) show(s); }
      const now = JSON.stringify([j.agents.map((a) => [a.name, a.doing, a.video]), j.steps.map((s) => [s.id, s.back])]); if (now !== sig) { sig = now; if (!document.activeElement?.closest?.(".nq-how pre")) NQ.chatDraw(); }
    } catch { } finally { asking = false; if (again) { again = false; poll(); } else timer = setTimeout(poll, document.hidden ? 30000 : open() || S.agents.length || S.turn?.by || S.turn?.hold || S.videos?.some((v) => !v.done) ? 1000 : 1800); }
  }
  const sync0 = syncFromServer; syncFromServer = async function (...a) { const r = await sync0(...a); if (r) poll(); return r; }; document.addEventListener("visibilitychange", () => { if (!document.hidden) poll(); });
  // where the user is: an agent that asks nuqta_status learns the playhead and the selection
  let told = ""; setInterval(() => { if (document.hidden || state.playing) return; const h = { time: +state.time.toFixed(3), sel: NQ.crew?.leading?.() ? [] : [...state.selIds], auto: NQ.auto.get(), color: get("color", "#ffc53d") }, s = JSON.stringify(h); if (s !== told) { told = s; post("/api/lite/here", h).catch(() => { told = ""; }); } }, 700);

  /* ── AI-made parts: noted per file, and said again when exporting ── */
  const LOOKS = /(suno|udio|eleven_?labs|heygen|synthesia|\bsora\b|\bveo\d?\b|runway|kling|hailuo|minimax|\bpika\b|midjourney|dall-?e|firefly|\bluma\b|hedra|d-id|seedance|\bai[ _-](music|voice|avatar|video|image|song))/i;
  /** Files on the timeline that could be AI-made: not our own recordings, stills, typing sounds or library items. */
  function files() { const on = new Map(); for (const c of project.clips) if (c.mediaId && c.disabled !== true && isTrackEnabled(c.track) && !c.props?.cursor) on.set(c.mediaId, 1); const rec = new Set(project.clips.filter((c) => c.props?.cursor).map((c) => c.mediaId)); return project.media.filter((m) => on.has(m.id) && !rec.has(m.id) && ["audio", "video", "image", "svg"].includes(m.kind) && !m.src.startsWith("/library/") && !/ (typing\.m4a|freeze [\d.]+\.png)$/.test(m.name)); }
  const kinds = (m) => [["no", "Not made with AI"], ...Object.entries(AI).filter(([, a]) => a.on.includes(m.kind)).map(([k, a]) => [k, a.name[0].toUpperCase() + a.name.slice(1)])];
  function pick(m, done) { const s = el("select", { "aria-label": "Made with AI: " + m.name, onchange: () => { if (s.value === "no") delete m.nqAi; else m.nqAi = s.value; scheduleSave(); done && done(); } }, kinds(m).map(([v, t]) => el("option", { value: v, selected: v === (m.nqAi || "no") }, t))); return s; }
  /** The row in a clip's settings. */
  NQ.aiRow = (c) => { const m = c.mediaId && !c.props?.cursor && getMedia(c.mediaId); if (!m || m.src.startsWith("/library/")) return null; return el("div", { class: "nq-f", title: "Kept with the video, so the Export window can remind you of YouTube's AI use question" }, el("div", { class: "nq-l" }, "Made with AI?"), pick(m)); };
  const and = (l) => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " and " + l[l.length - 1];
  let list = false; const box = el("div", { id: "nqAi" }); q("#exportSetup .export-body").prepend(box);
  function reminder() {
    const fs = files(), ai = fs.filter((m) => m.nqAi && AI[m.nqAi]), tell = ai.filter((m) => AI[m.nqAi].tell), maybe = fs.filter((m) => !m.nqAi && LOOKS.test(m.name)), named = (l) => and(l.map((m) => `${AI[m.nqAi].name} (${m.name})`)); box.className = tell.length ? "tell" : maybe.length ? "ask" : ""; if (!fs.length) { box.replaceChildren(); return; }
    box.replaceChildren(el("div", {}, el("b", {}, tell.length ? "On YouTube, answer Yes to “AI use”" : ai.length ? "Nothing to declare on YouTube" : maybe.length ? "Is this made with AI?" : "Anything made with AI in this video?"),
      el("p", {}, tell.length ? `This video has ${named(tell)}. YouTube says the label changes neither recommendations nor earnings.` : ai.length ? `${named(ai)[0].toUpperCase() + named(ai).slice(1)}: YouTube asks no label for this.` : maybe.length ? `${and(maybe.map((m) => m.name))}: the name looks like it. Mark it, and you get the right answer for YouTube.` : "AI music, an avatar or a real-looking AI scene must be declared when you upload.")),
      el("button", { type: "button", class: "btn tiny", "aria-expanded": String(list), onclick: () => { list = !list; reminder(); } }, list ? "Close" : ai.length ? "Change" : "Mark it"), ...(list ? [el("div", { class: "fl" }, fs.map((m) => el("label", {}, el("span", {}, m.name), pick(m, reminder))))] : []));
  }
  new MutationObserver(() => { if (!els.exportSetup.classList.contains("hidden")) { list = false; reminder(); } }).observe(els.exportSetup, { attributes: true, attributeFilter: ["class"] });
  // "Don't ask again" skips that window: then the reminder is said when the export starts
  $("btnExport").addEventListener("click", () => { if (getSetting("exportAsk") !== false) return; const t = files().filter((m) => m.nqAi && AI[m.nqAi]?.tell); if (t.length) setTimeout(() => toast(`On YouTube, answer Yes to “AI use”: ${and([...new Set(t.map((m) => AI[m.nqAi].name))])}`), 1200); });
  NQ.ai = { files, reminder };

  chipDraw(); setTimeout(poll);
})();

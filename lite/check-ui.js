/* “Check my video”: the list from check.js in the side panel, each point one click away from its place, and one line about it in
   the Export window. */
"use strict";
(() => {
  const NQ = window.NQ, { el, F, note, PANES, rail } = NQ.ui, clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`; let last = null, sig = "", busy = false, clicks = null, forClicks = "";
  const now = () => JSON.stringify([project.clips, project.width, project.height, project.disabledTracks, project.markers]);
  /** The real size of a text or graphic when it stands still. */
  const box = (c) => { try { const t = c.start + c.duration * .5, b = clipBounds(c, evalProps(c, t), project.width, project.height, t), s = NQ.typeOf(c) === "text" ? 1 : 1; const cs = Math.abs(Math.cos(b.rot)), sn = Math.abs(Math.sin(b.rot)), v = NQ.pinned?.(c) ? null : NQ.view(t), x = b.cx - project.width / 2, y = b.cy - project.height / 2; return { x, y, w: 2 * (b.hw * cs + b.hh * sn) * s, h: 2 * (b.hw * sn + b.hh * cs) * s, v }; } catch { return null; } };
  async function look() {
    if (busy) return last; busy = true; try { const recs = JSON.stringify(project.clips.filter((c) => c.kind === "video").map((c) => [c.id, c.start, c.in, c.duration, c.props.speed, c.props.nqMarks])); if (recs !== forClicks) { clicks = await NQ.auto.runs().catch(() => []); forClicks = recs; }
      for (const c of project.clips) if (NQ.isHtml(c)) await NQ.htmlFile(c.props.html.src).wait; sig = now(); last = NuqtaCheck.run(NQ.C, project, { runs: clicks || [], box, html: (c) => { const f = NQ.htmlFile(c.props.html.src); return f.error ? { missing: true } : { words: (f.file?.edits || []).map((e) => c.props.html.text?.[e.name] ?? e.text).join(" ") }; } }); } finally { busy = false; } return last;
  }
  const say = (r) => { const a = r.items.filter((i) => i.level === "fix").length, b = r.items.length - a; return !r.items.length ? "Nothing to fix. It looks good." : [a && `${a} to fix`, b && `${b} to look at`].filter(Boolean).join(", ") + "."; };
  const go = (i) => { if (state.playing) pause(); setTime(Math.min(i.t + .05, Math.max(0, Math.max(0, ...project.clips.map(clipEnd)) - .05))); const c = i.ids.map(getClip).find(Boolean); if (c) { if (!activeAt(c, state.time)) setTime(c.start + Math.min(.3, c.duration / 2)); selectClip(c.id); } else selectClip(null); ensurePlayheadVisible(); };
  PANES.check = () => {
    if (!last || sig !== now()) setTimeout(() => look().then((r) => { if (r && open()) NQ.ui.paneDraw(); }), 30); const back = el("button", { type: "button", class: "nq-all", onclick: () => rail("auto") }, "Back"); if (!last) return [el("h2", {}, "Check my video"), note("Looking through the timeline…"), back]; const fix = last.items.filter((i) => i.level === "fix"), rest = last.items.filter((i) => i.level !== "fix"), item = (i) => el("button", { type: "button", class: "nq-find " + i.level, onclick: () => go(i) }, el("small", {}, clock(i.t)), el("span", {}, el("b", {}, i.text), i.fix));
    return [el("h2", {}, "Check my video"), note(last.total ? say(last) + (last.items.length ? " Click one to go there." : "") : "The timeline is empty."), fix.length > 0 && el("h3", {}, "Fix"), ...fix.slice(0, 30).map(item), rest.length > 0 && el("h3", {}, "Look at"), ...rest.slice(0, 30).map(item), last.items.length > 0 && F.btn("Let the chat fix them", () => NQ.chat.ask("Run nuqta_check and fix what it calls FIX. Tell me what you changed. ")), note("This reads the timeline. Watch the video once yourself too."), back].filter(Boolean);
  };
  const open = () => document.getElementById("app").dataset.nq === "check"; NQ.check = () => { last = sig === now() ? last : null; rail("check"); };
  let soon = 0; const sv = scheduleSave; scheduleSave = function (...a) { const r = sv(...a); if (open()) { clearTimeout(soon); soon = setTimeout(() => { if (open() && sig !== now()) look().then(() => open() && NQ.ui.paneDraw()); }, 500); } return r; };
  // the Auto tab ends with it, and the Export window says it in one line
  const auto0 = PANES.auto; PANES.auto = (...a) => [...auto0(...a), el("h3", {}, "Before you export"), F.btn("Check my video", () => NQ.check())];
  const line = el("div", { id: "nqCheck" }); document.querySelector("#exportSetup .export-body").prepend(line);
  new MutationObserver(() => { if (els.exportSetup.classList.contains("hidden")) return; line.replaceChildren(el("span", {}, "Checking your video…")); look().then((r) => { if (!r) return; line.className = r.items.some((i) => i.level === "fix") ? "bad" : r.items.length ? "some" : "ok"; line.replaceChildren(el("span", {}, say(r)), r.items.length ? el("button", { type: "button", onclick: () => { els.exportSetup.classList.add("hidden"); if (document.getElementById("app").classList.contains("nq-simple")) NQ.check(); } }, "Show me") : ""); }); }).observe(els.exportSetup, { attributes: true, attributeFilter: ["class"] });
})();

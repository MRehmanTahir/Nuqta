// Agents (Claude Code, Codex and others) connect here: node mcp.js. Same project and same editor as the browser page.
// From a terminal, without connecting anything:  node mcp.js help
"use strict";
const path = require("path");
process.env.FABLECUT_DATA_DIR ||= path.join(__dirname, "data");
if (process.argv[2]) require("./lite/agent-cli.js")(process.argv.slice(2), __filename); else serve();

function serve() {
  const fs = require("fs"), cp = require("child_process"), http = require("http"), { PassThrough } = require("stream"), NAME = "Nuqta", TOOL = "nuqta_", BASE = "fablecut_";
  // when no editor is running the base starts its own server; it must be ours, with the lite layer
  const spawn0 = cp.spawn; cp.spawn = (cmd, args, ...rest) => spawn0(cmd, Array.isArray(args) ? args.map((a) => (/[\\/]server\.js$/.test(a) ? path.join(__dirname, "start.js") : a)) : args, ...rest);
  require("./lite/links.js"); const L = require("./lite/agent.js"), { BUSY } = require("./lite/safe.js"), nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), ours = (s) => s.replaceAll(BASE, TOOL).replace(/(?<![-\w])FableCut(?![-\w])/g, NAME), notes = () => fs.readFileSync(path.join(__dirname, "lite", "agent-notes.md"), "utf8");
  /* ── the video this agent works on: it stays the same one when the user opens another meanwhile (lite/video.js) ── */
  const CHAT = process.env.NUQTA_CHAT, Video = require("./lite/video.js"); let home = CHAT ? process.env.NUQTA_PROJECT || Video.active() : null, kept = !!CHAT, lastCall = 0;
  const away = () => home && home !== Video.active() ? home : null, STAY = 90e3;   // away: working in the background
  L.bind(() => home); require("./lite/safe.js").videos(require("./fablecut/projects.js"), L.PROJECT, away);
  const request0 = http.request; http.request = function (u, o, ...a) { if (/\/api\/(scopes|export|track)\/request/.test(typeof u === "string" ? u : "") && away()) o = { ...o, headers: { ...o?.headers, "X-Nuqta-Video": home } }; return request0.call(http, u, o, ...a); };
  const kind = new Map(), real = process.stdin, input = new PassThrough(), write0 = process.stdout.write.bind(process.stdout), send = (o) => write0(JSON.stringify(o) + "\n"); let buf = "", own = 0, closed = false;

  /* ── who is working, shown in the editor ── */
  const me = { id: process.pid + "-" + Date.now().toString(36), name: process.env.NUQTA_AGENT || "Agent", version: "" }, PORT = process.env.FABLECUT_PORT || 7777, active = new Map();
  const call = (method, url, body, ms = 1500) => new Promise((ok) => { const r = http.request({ host: "127.0.0.1", port: PORT, path: url, method, headers: { "Content-Type": "application/json" }, timeout: ms }, (res) => { let d = ""; res.on("data", (c) => { d += c; }); res.on("end", () => { try { ok(res.statusCode === 200 ? JSON.parse(d) : null); } catch { ok(null); } }); }); r.on("timeout", () => r.destroy()); r.on("error", () => ok(null)); r.end(body ? JSON.stringify(body) : undefined); });
  const hello = (bye) => call("POST", "/api/lite/agent/hello", { ...me, doing: [...active.values()].pop() || null, video: home || Video.active(), bye: bye === true });
  const people = (n = "") => ({ "claude-code": "Claude Code", "claude-ai": "Claude", "codex-mcp-client": "Codex", "codex": "Codex", "cursor-vscode": "Cursor", "gemini-cli-mcp-client": "Gemini" })[n.toLowerCase()] || (/visual studio code/i.test(n) ? "VS Code" : n.replace(/[-_]+/g, " ").replace(/\b[a-z]/g, (c) => c.toUpperCase()).slice(0, 40)) || "Agent";
  const begin = (id, name) => { active.set(id, name); hello(); }, finish = (id) => { if (moves.delete(id)) home = CHAT || kept ? Video.active() : null; if (active.delete(id)) hello(); };

  /* ── every write of the project by this agent is recorded, with what the user changed in between ── */
  let mine = null, meanwhile = ""; require("./lite/safe.js").install(L.PROJECT, (before, after) => {
    const tool = [...active.values()].pop() || "edit", pid = L.projectId(); try { if (before && !/projects$/.test(tool)) { if (mine && mine.pid === pid) { const d = L.diff(mine.doc, before); if (!d.same) meanwhile = d.lines.join("; "); } L.record(me.name, tool.replace(BASE, TOOL), before, after); } } catch (e) { process.stderr.write("could not record the edit: " + e.message + "\n"); } mine = { pid, doc: after };
  }, () => Video.file(home));
  const since = () => { const s = meanwhile; meanwhile = ""; return s ? `\nThe user edited too since your last change (kept): ${s}` : ""; };

  /* ── our own tools: they read or prepare here and change the project through the base's patch ── */
  let n = 0; const waiting = new Map(), inner = (name, args) => new Promise((ok) => { const id = "nq:" + ++n; waiting.set(id, ok); input.write(JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params: { name: BASE + name, arguments: args } }) + "\n"); });
  const words = (r) => (r.content || []).filter((c) => c.type === "text").map((c) => c.text).join("\n");
  async function status() {
    const r = await inner("status", {}); if (r.isError) return r; const h = await call("GET", "/api/lite/here"), t = [], doc = L.readDoc(), ids = L.stepIds(), pid = L.projectId(); let last = null; if (away()) t.push(`You work on “${Video.name(home)}” in the background. The user has another video on their screen, “${Video.name(Video.active())}”, and sees your changes when they open this one again. Leave the other one alone.`); for (let i = ids.length - 1; i >= 0 && !last; i--) { const s = L.step(ids[i]); if (s && s.meta.project === pid) last = s; }
    if (away()) { } else if (h?.time != null && h.ago < 90) { const sel = (h.sel || []).map((id) => doc.clips.find((c) => c.id === id)).filter(Boolean); t.push(`The user's screen: playhead at ${(+h.time).toFixed(2)} s, ` + (sel.length ? "selected: " + sel.slice(0, 5).map((c) => `${c.name || c.kind} (${c.id}, ${c.start} to ${+(c.start + c.duration).toFixed(3)} s)`).join(", ") : "nothing selected") + "."); } else t.push(`The editor page is not open. Ask the user to open http://localhost:${PORT} to watch your edits live.`);
    { const l = L.noteLines(doc); if (l.length) t.push(`The user left ${l.length} open note${l.length > 1 ? "s" : ""} on the timeline. They are wishes for this video; do them when asked to, then tick them off with nuqta_notes:\n${l.slice(0, 20).join("\n")}`); }
    if (last) { const d = L.diff(last.after, doc); t.push(`Last agent edit: ${last.meta.agent}, ${new Date(last.meta.at).toLocaleString("en-GB")}: ${last.meta.text}.`, d.same ? "The user has changed nothing since." : `The user changed since then (keep it): ${d.lines.join("; ")}.`); } r.content.push({ type: "text", text: t.join("\n") }); return r;
  }
  /** The finished picture at many moments, on one sheet. The editor draws them one after another. */
  async function result(args) {
    await inner("status", {}); const times = L.resultTimes(args); if (!times.length) throw new Error("the timeline is empty at those moments"); const S = require("./lite/look.js"), doc = L.readDoc(), w = times.length === 1 ? 1280 : times.length <= 4 ? 960 : 640, list = [], lost = [];
    for (const t of times) { let r; for (let i = 0; i < 4; i++) { r = await inner("frame", { time: t, width: w }); if (!r.isError || !/timeout|picked up|still \w+/.test(words(r))) break; await nap(500); } const p = (r.content || []).find((c) => c.type === "image"); if (p) list.push({ pic: Buffer.from(p.data, "base64"), t }); else lost.push(`${t} s: ${words(r).slice(0, 160)}`); } if (!list.length) throw new Error("no picture came: " + lost[0]);
    return { content: [{ type: "text", text: `The finished video at ${list.map((q) => q.t + " s").join(", ")} (row by row). Look for: a highlight that is not on its button, text on text, something cut off.${lost.length ? " Without picture: " + lost.join("; ") : ""}` }, S.image(await S.sheet(list, { cols: list.length === 1 ? 1 : list.length <= 4 ? 2 : 3, w, ratio: Math.min(1.4, Math.max(.3, doc.height / doc.width)) }))] };
  }
  async function run(name, args) {
    if (name === "nuqta_status") return status(); if (name === "nuqta_look" && args.view === "result") return result(args); if (L.reads(name, args)) { const r = await L.READ[name](args); return r?.content ? r : { content: [{ type: "text", text: r }] }; }
    await inner("status", {});   // starts the editor when it isn't running
    if (name === "nuqta_notes") args = { ...args, by: me.name }; const seen = await call("GET", "/api/lite/here"), op = await L.PREP[name](args, away() && seen ? { auto: seen.auto, color: seen.color } : seen), ask = () => inner("patch_project", { ops: [{ op: "nq", ...op }] }); let notes = await ask(); for (let i = 0; i < 6 && notes.isError && words(notes).includes(BUSY); i++) { await nap(30 + Math.random() * 120); notes = await ask(); } if (notes.isError) return notes;
    const rev = (words(notes).match(/revision (\d+)/) || [])[1]; return { content: [{ type: "text", text: `Done, ${away() ? `saved in “${Video.name(home)}” (in the background: the user has another video open)` : "live in the editor"} (revision ${rev}):\n${L.notes().map((s) => "- " + s).join("\n")}${since()}` }] };
  }
  /* ── in the editor's own chat: some things wait for the user's yes there (lite/ask.js) ── */
  const needs = CHAT ? require("./lite/ask.js") : null, GONE = { content: [{ type: "text", text: "Error: that would open another video on the user's screen while they are editing one there. Nothing was changed. You work in the background now: go on with your own video, or ask the user to do this when they are back in it." }], isError: true }, NO = { content: [{ type: "text", text: "The user said no to this. Don't try it again or another way; ask what they would like instead." }] };
  const moves = new Set(), OPENS = /_(projects|reframe|clips)$/, opens = (name, a) => /_reframe$/.test(name) ? !!a.aspect : /_clips$/.test(name) ? !!a.clips : /_projects$/.test(name) && (a.action === "open" || a.action === "new" && a.open !== false || a.action === "duplicate" && a.open === true);
  const allowed = async (name, args) => { if (away() && opens(name, args)) return "gone"; const q = needs && needs(name, args, process.env.NUQTA_ASK === "all"); if (!q) return true; const r = await call("POST", "/api/lite/chat/ask", { run: CHAT, name, ...q }, 26 * 60000); return r?.ok === true; };
  const lines = new Map();   // a base tool whose write met another one is simply run again
  /* ── whose turn: a change waits while the user has taken over (lite/turn.js) ── */
  const asks = require("./lite/ask.js"), HELD = { content: [{ type: "text", text: "Nothing was changed: the user has taken over and is editing the video themself right now. Don't try again on your own. Say briefly what you still want to do and wait: they press \"Let it go on\" in the editor, or tell you to go on (then call nuqta_work with state \"start\" and go_on true)." }] };
  const turn = async (name, a) => {
    if (!CHAT && home && !kept && Date.now() - lastCall > STAY) home = null; if (!CHAT && kept && Date.now() - lastCall > 20 * 60e3) { home = null; kept = false; } lastCall = Date.now(); if (away() && !Video.exists(home) && !a.video) { if (!CHAT) { home = null; kept = false; } return { content: [{ type: "text", text: "Error: the video you were working on has been deleted. Nothing was changed. Stop here and tell the user." }], isError: true }; }   // long quiet: the next edit is for the video on the screen
    if (name === "nuqta_work" && a.state !== "done") { if (a.video) { try { home = Video.find(a.video); } catch (e) { return { content: [{ type: "text", text: "Error: " + e.message }], isError: true }; } } else if (!CHAT && !kept) home = Video.active(); kept = true; hello(); }
    if (!needs && away() && opens(name, a)) return GONE; const r = await report(name, a); if (name === "nuqta_work" && a.state === "done" && !CHAT) { home = null; kept = false; } return r;
  };
  const report = async (name, a) => { const video = home || Video.active(); if (name === "nuqta_work") { const r = await call("POST", "/api/lite/turn", { name: me.name, video, chat: !!CHAT, state: a.state === "done" ? "done" : "start", what: a.what, go: a.go_on === true }); return r?.hold && a.state !== "done" ? HELD : { content: [{ type: "text", text: a.state === "done" ? "The user can edit again." : away() ? `You now work on “${Video.name(home)}” in the background, while the user has another video open and goes on with that. All your tools now mean your video. Call nuqta_work with state "done" when you have finished.` : r ? "The user now watches and cannot change anything by accident. Every change shows in their preview at once. Call nuqta_work with state \"done\" when you have finished." : "The editor is not running, so nobody is watching. Go ahead." }] }; } const edit = !/_(export|docs|status)$/.test(name) && !!asks(name, a, true), r = await call("POST", "/api/lite/turn", { name: me.name, video, chat: !!CHAT, edit }); if (edit && !home) home = video; return edit && r?.hold ? HELD : null; };
  const OWN = new Set(["nuqta_status", ...L.TOOLS.map((t) => t.name)]);

  real.setEncoding("utf8"); real.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); take(line); } });
  function take(line, asked, turned) {
    let m; try { m = JSON.parse(line); } catch { input.write(line + "\n"); return; } const p = m.params || {};
    if (m.method === "initialize") { me.name = process.env.NUQTA_AGENT || people(p.clientInfo?.title || p.clientInfo?.name); me.version = p.clientInfo?.version || ""; hello(); let lost = 0; setInterval(async () => { const r = await hello(); lost = r ? 0 : lost + 1; if (process.env.NUQTA_CHAT && lost > 1) process.exit(0); }, process.env.NUQTA_CHAT ? 4000 : 10000).unref(); }
    if (m.method === "tools/call" && p.name) {
      const name = p.name.startsWith(BASE) ? TOOL + p.name.slice(BASE.length) : p.name; if (needs && !asked) { own++; allowed(name, p.arguments || {}).then((yes) => { own--; if (yes === true) { if (OPENS.test(name) && opens(name, p.arguments || {})) moves.add(m.id); take(line, true); } else { send({ jsonrpc: "2.0", id: m.id, result: yes ? GONE : NO }); if (closed && !own) input.end(); } }); return; }
      if (!turned) { own++; turn(name, p.arguments || {}).catch(() => null).then((r) => { own--; if (!r) { take(line, true, true); return; } send({ jsonrpc: "2.0", id: m.id, result: r }); if (closed && !own) input.end(); }); return; } if (!needs && opens(name, p.arguments || {})) moves.add(m.id); if (/_versions$/.test(name) && away()) p.arguments = { project: home, ...p.arguments }; begin(m.id, name);
      if (OWN.has(name)) { own++; run(name, p.arguments || {}).catch((e) => ({ content: [{ type: "text", text: "Error: " + e.message }], isError: true })).then((r) => { finish(m.id); send({ jsonrpc: "2.0", id: m.id, result: r }); own--; if (closed && !own) input.end(); }); return; }
      if (name === "nuqta_docs" && /nuqta|effect|click|mouse|graphic|html|check|note/i.test(p.arguments?.section || "")) { finish(m.id); send({ jsonrpc: "2.0", id: m.id, result: { content: [{ type: "text", text: notes() }] } }); return; }
      if (name.startsWith(TOOL)) p.name = BASE + name.slice(TOOL.length);
    }
    const text = JSON.stringify(m) + "\n"; if (m.id != null) { kind.set(m.id, m.method === "tools/call" ? p.name : m.method); if (m.method === "tools/call") lines.set(m.id, { text, n: 0 }); } input.write(text);
  }
  real.on("end", () => { closed = true; if (!own) input.end(); }); Object.defineProperty(process, "stdin", { value: input, configurable: true });

  process.stdout.write = (chunk, ...rest) => {
    try {
      const m = JSON.parse(chunk); if (waiting.has(m.id)) { const ok = waiting.get(m.id); waiting.delete(m.id); const r = m.result || { content: [{ type: "text", text: "Error: " + (m.error?.message || "no answer") }], isError: true }; for (const c of r.content || []) if (c.type === "text") c.text = c.text.replace(/fablecut_(?=[a-z_]+\b)/g, TOOL); ok(r); return true; }
      const q = lines.get(m.id); if (q && m.result?.isError && words(m.result).includes(BUSY) && q.n++ < 6) { setTimeout(() => input.write(q.text), 30 + Math.random() * 120); return true; }
      // a busy computer can be too slow for one picture: ask again before the agent hears about it
      if (q && m.result?.isError && /_(frame|scopes)$/.test(kind.get(m.id) || "") && /presented frame timeout|never picked up the job/.test(words(m.result)) && (q.slow = (q.slow || 0) + 1) < 3) { setTimeout(() => input.write(q.text), 600); return true; }
      // the editor takes one picture at a time: when an agent asks for several at once, the next one waits its turn
      if (q && m.result?.isError && /_(frame|scopes)$/.test(kind.get(m.id) || "") && /\bis still \w+ — wait for it/.test(words(m.result)) && q.n++ < 200) { setTimeout(() => input.write(q.text), 200 + Math.random() * 200); return true; } lines.delete(m.id);
      const k = kind.get(m.id); kind.delete(m.id); finish(m.id);
      if (k === "initialize") { m.result.serverInfo.name = "nuqta"; m.result.instructions = notes().split("\n## ")[0].replace(/^# .*\n+/, "").trim(); chunk = JSON.stringify(m) + "\n"; }
      else if (k === "tools/list") { const j = JSON.parse(ours(JSON.stringify(m))); j.result.tools.unshift(...L.TOOLS); chunk = JSON.stringify(j) + "\n"; }
      else if (k && !k.startsWith(BASE)) chunk = ours(JSON.stringify(m)) + "\n";
      else if (k === BASE + "docs") { for (const c of m.result?.content || []) if (c.type === "text") c.text = ours(c.text) + "\n\n" + notes(); chunk = JSON.stringify(m) + "\n"; }
      else if (k) { const extra = since(); for (const c of m.result?.content || []) if (c.type === "text") c.text = c.text.replace(/fablecut_(?=[a-z_]+\b)/g, TOOL); if (extra) (m.result?.content || []).push({ type: "text", text: extra.trim() }); chunk = JSON.stringify(m) + "\n"; }   // only tool names: the rest is the user's own project
    } catch { } return write0(chunk, ...rest);
  };
  require("./fablecut/mcp-server.js");
}

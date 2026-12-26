/* Whose turn it is, for each video by itself: while an agent works on the timeline of a video the user only watches that one
   (watch.js), and when the user takes over the agent waits. The other videos stay free. One small state on the server; the agents'
   connector (mcp.js) reports every call and asks before a change. */
"use strict";
const LAST = 75e3, LONG = 5 * 60e3, ALONE = 60e3, V = new Map(), of = (id) => { const k = String(id || ""); if (!V.has(k)) V.set(k, { work: null, hold: null, done: null }); return V.get(k); };
const alive = (v, now = Date.now()) => { if (v.work && now - v.work.at > (v.work.long ? LONG : LAST)) v.work = null; return v.work; };
module.exports = {
  /** An agent calls a tool. b: name, video (the one it works on), chat (it is the chat inside the editor), edit (this call changes something), state "start" | "done", what, go (the user told it to go on). */
  call(b) {
    const now = Date.now(), name = String(b.name || "Agent").slice(0, 40), v = of(b.video); alive(v, now); if (b.state === "done") { if (v.work?.name === name) { v.done = { by: name, at: now }; v.work = null; } return { ok: true, hold: !!v.hold }; }
    if (v.hold && b.go && b.state === "start") v.hold = null; if (v.hold && (b.edit || b.state === "start")) { v.hold.wants = now; return { ok: true, hold: true }; }
    if (!v.hold && (b.edit || b.state === "start")) { const same = v.work?.name === name; v.work = { name, since: same ? v.work.since : now, long: (same && v.work.long) || b.state === "start", chat: !!b.chat, what: b.what ? String(b.what).slice(0, 90) : same ? v.work.what : "" }; }
    if (v.work?.name === name) v.work.at = now; return { ok: true, hold: !!v.hold };
  },
  /** Its connector is still there, with a call running. */
  beat(name, video) { const v = of(video); if (v.work?.name === name) v.work.at = Date.now(); },
  /** Its connector has gone. only = another one with this name is still here: then just the video it worked on. */
  bye(name, video, only) { for (const [id, v] of V) if (v.work?.name === name && !v.work.chat && (!only || id === String(video || ""))) { v.done = { by: name, at: Date.now() }; v.work = null; } },
  /** The chat inside the editor has finished with this video, however it ended. */
  over(video) { const v = of(video); if (v.work?.chat) { v.done = { by: v.work.name, at: Date.now() }; v.work = null; } },
  user(b, seen) { const v = of(b.video); if (b.hold) { v.hold = { at: Date.now(), name: alive(v)?.name || String(b.name || "Agent").slice(0, 40) }; v.work = null; } else v.hold = null; return module.exports.state(seen, b.video); },
  /** For the page. seen = when a page last asked: nobody there any more, then nobody holds it either. */
  state(seen, video) { const now = Date.now(), v = of(video); alive(v, now); if (v.hold && seen && now - seen > ALONE) v.hold = null; return { by: v.work?.name || null, what: v.work?.what || "", since: v.work?.since || 0, hold: v.hold ? { name: v.hold.name, wants: now - (v.hold.wants || 0) < 90e3 } : null }; },
  /** Where agents work now or have just finished, for the tabs. */
  others() { const now = Date.now(), out = []; for (const [id, v] of V) { if (!id) continue; alive(v, now); if (v.work) out.push({ id, by: v.work.name, what: v.work.what }); else if (v.hold && now - (v.hold.wants || 0) < 90e3) out.push({ id, by: v.hold.name, waits: true }); else if (v.done) out.push({ id, by: v.done.by, done: v.done.at }); } return out; },
};

/* Clips that belong together stay together. The base editor throws every link away when a project is opened (and before an
   agent's first edit) and rebuilds only "a video and its own sound". A graphic and its sounds, a click ring and its click, or
   clips you linked yourself fell apart: moving the graphic left the sound behind, changing it added the sounds a second time.
   Here the links the base editor cannot rebuild are put back. Loaded in the page right after edit-ops.js, and in Node. */
(function (root) {
  "use strict";
  /* YouTube, TikTok and the others turn a loud video down but never a quiet one up. Their presets now bring the whole mix to
     −14 LUFS; "Loudness" in the Export window still changes it or switches it off. (The page does the same in fast-export.js.) */
  if (typeof module !== "undefined") { const D = require("../fablecut/delivery.js"); for (const [k, v] of Object.entries(D.PLATFORM_LOUDNESS)) if (D.PRESETS[k] && v === -14) D.PRESETS[k].audio.loudness = v; }
  const node = typeof module !== "undefined" && module.exports, api = node ? require("../fablecut/edit-ops.js") : root.FableCutEdit; if (!api || api.nqLinks) { if (node) module.exports = api; return; } api.nqLinks = true;
  const groupsOf = (clips) => { const m = new Map(); for (const c of clips) if (c.linkGroup) (m.get(c.linkGroup) || m.set(c.linkGroup, []).get(c.linkGroup)).push(c); return m; };
  /** after the base editor's own relinking: whoever lost its group comes back to it (or to the new name its partner got) */
  function putBack(clips, before) {
    const here = new Set(clips); for (const [id, list] of before) {
      const now = list.filter((c) => here.has(c) && c.unlinked !== true); if (now.length < 2 || now.every((c) => c.linkGroup)) continue;
      const name = now.find((c) => c.linkGroup)?.linkGroup || id; for (const c of now) c.linkGroup ||= name;
    }
  }
  /** projects saved before this file existed: a graphic and the sounds standing exactly at its own moments find each other again */
  api.nqHeal = function (doc) {
    const G = node ? require("./gfx.js") : root.NuqtaGfx; if (!G) return; const lost = doc.clips.filter((c) => c.kind === "audio" && c.props?.cue && !c.linkGroup && c.unlinked !== true); if (!lost.length) return;
    const name = (c) => String((doc.media || []).find((m) => m.id === c.mediaId)?.name || "").replace(/\.\w+$/, "");
    for (const c of doc.clips) { if (!c.props?.gfx || c.unlinked === true) continue; const g = G.clean(c.props.gfx); if (!g) continue;
      const mine = G.cues(g, c.duration).flatMap((q) => lost.filter((s) => !s.linkGroup && Math.abs(s.start - c.start - q.t) < .02 && name(s) === q.name)); if (mine.length) { c.linkGroup ||= "lg_" + c.id.replace(/^c_/, ""); for (const s of mine) s.linkGroup = c.linkGroup; } }
  };
  const loose = (list) => list.some((c) => c.kind !== "audio" && c.kind !== "video") || list.some((c) => c.props?.cue);
  function bind(E, doc) {
    const keep = (name, apart) => { const f = E[name]; if (typeof f !== "function") return; E[name] = (...a) => {
      const all = groupsOf(doc().clips), at = new Map(); if (!all.size) { const r = f(...a); if (name === "relinkClips") api.nqHeal(doc()); return r; }
      // room is made or taken in the middle of a graphic: its sounds go with the time they stand at, they must not drag it along
      if (apart) for (const list of all.values()) if (loose(list)) for (const c of list) { at.set(c, [c.start, c.duration]); delete c.linkGroup; }
      try { return f(...a); } finally {
        const clips = doc().clips, here = new Set(clips); if (apart) for (const list of all.values()) { const g = at.has(list[0]) && list.find((c) => c.kind !== "audio"); if (!g || !here.has(g)) continue; const [s, d] = at.get(g), by = g.start - s; if (Math.abs(by) > 1e-6 && Math.abs(g.duration - d) < 1e-6) for (const c of list) if (c !== g && here.has(c) && c.start === at.get(c)[0]) c.start = Math.max(0, +(c.start + by).toFixed(4)); }
        putBack(clips, all); if (name === "relinkClips") api.nqHeal(doc());
      }
    }; };
    keep("relinkClips"); keep("insertAt", true); keep("overwriteAt", true); keep("liftRange", true); return E;
  }
  const create = api.create, forDoc = api.forDoc; api.create = (env) => bind(create(env), () => env.doc()); api.forDoc = (doc, o) => bind(forDoc(doc, o), () => doc);
  if (node) module.exports = api;
})(typeof self !== "undefined" ? self : this);

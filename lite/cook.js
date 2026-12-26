/* Moving graphics while the video plays. Every frame of one is a page turned into a picture, 40 to 70 ms of work: done where the video
   plays, picture and sound stop for it. Here up to three hidden helper pages do it a few frames ahead. The other name of this
   computer (localhost, 127.0.0.1) and the sandbox give each of them a process of its own in the browser; the server is this one. */
"use strict";
(() => {
  const NQ = window.NQ, N = Math.max(1, Math.min(3, Math.floor((navigator.hardwareConcurrency || 4) / 3))), team = []; const OTHER = location.hostname === "127.0.0.1" ? "localhost" : "127.0.0.1"; let started = false, id = 0, plan = [], avg = 55;
  const open = new Map();   // id → { b, t, key, h, ok }
  function start() {
    if (started || /[?&]exportJob=/.test(location.search)) return; started = true;
    for (let i = 1; i <= N; i++) { const f = document.createElement("iframe"), h = { f, up: false, now: 0, has: new Set() }; f.tabIndex = -1; f.title = ""; f.setAttribute("aria-hidden", "true"); f.style.cssText = "position:fixed;left:0;bottom:0;width:4px;height:4px;border:0;opacity:.01;pointer-events:none;z-index:-1"; if (i !== 1) f.sandbox = "allow-scripts"; f.src = i === 3 ? "/lite/cook.html" : `${location.protocol}//${OTHER}:${location.port}/lite/cook.html`; team.push(h); document.body.append(f); }
    window.addEventListener("message", (e) => { const m = e.data; if (!m || m.nq !== 1) return; const h = team.find((x) => x.f.contentWindow === e.source); if (!h) { m.bm?.close?.(); return; } if (m.hello) { h.up = true; h.now = 0; h.has.clear(); go(); return; } const o = open.get(m.id); if (!o) { m.bm?.close?.(); return; } open.delete(m.id); h.now--; if (m.gone) h.has.delete(o.key); if (m.ms) avg += (m.ms - avg) * .1; o.ok(m.bm || null); go(); });
  }
  const busy = (key, t) => { for (const o of open.values()) if (o.key === key && o.t === t) return true; return false; };
  /** Hands out the work: what is needed first goes first, two at a time for each helper. */
  function go() {
    for (const h of [...team].sort((a, b) => a.now - b.now)) while (h.up && h.now < 2 && plan.length) {
      const w = plan.shift(); if (w.have() || busy(w.b.key, w.t)) continue; if (!h.has.has(w.b.key)) { if (h.has.size > 12) h.has.clear(); h.has.add(w.b.key); h.f.contentWindow.postMessage({ k: w.b.key, a: w.b.a, z: w.b.z }, "*"); }
      const me = ++id; open.set(me, { b: w.b, t: w.t, key: w.b.key, h, ok: w.ok }); h.now++; h.f.contentWindow.postMessage({ k: w.b.key, id: me, t: w.t, w: w.w, h: w.h }, "*");
    }
  }
  /** `list`: the frames wanted from now on, the most urgent first; an older list is forgotten. */
  NQ.cook = { start, want: (list) => { plan = list; go(); }, up: () => team.filter((h) => h.up).length, ms: () => avg, /** How many graphics frames a second they can make. */ speed: () => team.filter((h) => h.up).length * 1000 / Math.max(8, avg) };
})();

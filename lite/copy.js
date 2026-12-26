/* Copy, cut and paste clips: Ctrl+C, Ctrl+X, Ctrl+V. They come in at the playhead with the same gaps between them, also in another
   video. Where their lane is taken, they go on a free one, so nothing that is there is covered or moved. */
"use strict";
(() => {
  const NQ = window.NQ, C = NQ.C, KEY = "nq-clips", free = (id, a, d) => !project.clips.some((c) => c.track === id && c.start < a + d - 1e-3 && a < clipEnd(c) - 1e-3); let had = null;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || had; } catch { return had; } }, n2 = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  function copy(cut) {
    let cs = selectedClips(); if (!cs.length) { toast("Click a clip on the timeline first"); return; }
    if (cut) { const was = JSON.parse(JSON.stringify(project.clips)); deleteSelected(); cs = was.filter((c) => !getClip(c.id)); if (!cs.length) return; }   // with a piece of the video go the effects on it: all of that comes back with paste
    const ids = new Set(cs.map((c) => c.mediaId).filter(Boolean));
    had = { clips: JSON.parse(JSON.stringify(cs)), media: JSON.parse(JSON.stringify(project.media.filter((m) => ids.has(m.id)))), video: runtime.projectId || null }; try { localStorage.setItem(KEY, JSON.stringify(had)); } catch { try { localStorage.removeItem(KEY); } catch { } }
    toast(`${n2(cs.length, "clip")} ${cut ? "cut" : "copied"}. Ctrl+V puts ${cs.length === 1 ? "it" : "them"} at the playhead`);
  }
  function lane(c) {
    const kind = c.kind === "audio" ? "audio" : "video", ls = () => TRACKS.filter((t) => t.kind === kind).map((t) => t.id), ok = (id) => !isTrackLocked(id) && free(id, c.start, c.duration); if (ls().includes(c.track) && ok(c.track)) return c.track;
    if (kind === "video" && C.weight(c) >= 0) return C.laneFor(NQ.typeOf(c), c.start, c.duration); const no = (id) => +id.slice(1), up = ls().sort((a, b) => no(a) - no(b)); return up.find((id) => no(id) > no(c.track) && ok(id)) || (addTimelineTrack(kind), ls().sort((a, b) => no(b) - no(a))[0]);
  }
  function paste() {
    const p = read(); if (!p?.clips?.length) { toast("Nothing copied yet: click a clip and press Ctrl+C"); return; } const other = p.video !== (runtime.projectId || null), have = new Set(project.media.map((m) => m.id)), list = p.clips.filter((c) => (!c.mediaId || have.has(c.mediaId) || p.media.some((m) => m.id === c.mediaId)) && (c.kind !== "comp" || getComp(c.compId))); if (!list.length) { toast("That can't go into this video"); return; }
    const from = Math.min(...list.map((c) => c.start)), at = state.time, ids = new Map(list.map((c) => [c.id, "c_" + uid()])), groups = new Map(), add = list.map((c) => { const n = JSON.parse(JSON.stringify(c)); n.id = ids.get(c.id); n.start = Math.round((c.start - from + at) * 1000) / 1000; if (n.linkGroup) { if (!groups.has(n.linkGroup)) groups.set(n.linkGroup, "lg_" + uid()); n.linkGroup = groups.get(n.linkGroup); } if (n.linkedId) { if (ids.has(n.linkedId)) n.linkedId = ids.get(n.linkedId); else delete n.linkedId; } if (n.parent) { if (ids.has(n.parent)) n.parent = ids.get(n.parent); else if (other || !getClip(n.parent)) delete n.parent; } if (n.props?.join) delete n.props.join; return n; });
    pushUndo(); for (const m of p.media) if (!have.has(m.id) && list.some((c) => c.mediaId === m.id)) project.media.push(m); for (const n of add) { n.track = lane(n); project.clips.push(n); } scheduleSave(); renderBin(); setSelection(add.map((c) => c.id), add[0].id); NQ.redraw?.(); toast(`${n2(add.length, "clip")} pasted`);
  }
  NQ.copy = copy; NQ.paste = paste;
  window.addEventListener("keydown", (e) => {
    if (NQ.viewOnly || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.repeat || e.target?.closest?.("input,textarea,select,[contenteditable]") || String(getSelection() || "") || !document.getElementById("nqHome")?.classList.contains("hidden") || state.exporting) return;
    const k = e.key.toLowerCase(), run = k === "c" ? () => copy(false) : k === "x" ? () => copy(true) : k === "v" ? paste : null; if (!run) return; if (k !== "v" && !state.selIds.size) return; e.preventDefault(); e.stopImmediatePropagation(); run();
  }, true);
})();

/* What an agent in the chat may not do without the user's yes: things that leave the computer, bring files in, delete, switch
   the open video or take minutes. Checked in our own connector (mcp.js), so it holds for every agent program.
   Edits on the timeline need no question: each one is an undo step with its own "Take back". */
"use strict";
const n = (l, one, many) => `${l} ${l === 1 ? one : many}`, cut = (s, k = 160) => { s = String(s ?? ""); return s.length > k ? s.slice(0, k - 1) + "…" : s; };
const READS = { nuqta_check: () => true, nuqta_canvas: (a) => !Object.keys(a).length, nuqta_notes: (a) => !(a.add?.length || a.reopen?.length), nuqta_add_graphics: (a) => !!a.show, nuqta_silence: (a) => !a.cut, nuqta_transcribe: (a) => !a.cut, nuqta_beats: (a) => !(a.cut || a.apply), nuqta_track: (a) => a.apply === false, nuqta_files: (a) => ["list", "trash-list"].includes(a.action || "list"), nuqta_projects: (a) => ["list", "templates"].includes(a.action || "list"), nuqta_versions: (a) => ["list", "diff", "save"].includes(a.action || "list"), nuqta_workflows: (a) => ["list", "show"].includes(a.action || "list"), nuqta_music: (a) => !a.import, nuqta_ai_use: (a) => !a.items?.length, nuqta_export: (a) => !!a.job };
for (const k of ["status", "docs", "get_project", "frame", "clicks", "look", "encode_profiles", "scopes", "analyze_reference"]) READS["nuqta_" + k] = () => true;
/** null, or { kind, text, detail }: what the user is asked. all = also before every change of the timeline. */
module.exports = function ask(name, a = {}, all = false) {
  const act = a.action || "", P = {
    nuqta_export: () => a.job ? null : { text: "Export the video to a file", detail: [a.name, a.preset || a.profile, Array.isArray(a.outputs) && n(a.outputs.length, "file", "files")].filter(Boolean).join(", ") },
    nuqta_import_media: () => /^https?:/i.test(a.path || "") ? { text: "Download a file from the web into this video", detail: a.path } : { text: "Add a file from your computer to this video", detail: a.path },
    nuqta_music: () => a.import ? { text: "Download this track into this video", detail: typeof a.import === "string" ? a.import : a.import?.title || a.import?.id || "" } : null,
    nuqta_transcribe: () => a.find ? null : { text: "Listen to the voice and write down the words", detail: "Runs on this computer. The first time it downloads a speech model." },
    nuqta_captions: () => a.remove || a.import ? null : { text: "Listen to the voice and make captions", detail: "Runs on this computer. The first time it downloads a speech model." },
    nuqta_files: () => act === "trash" ? { text: `Move ${n([].concat(a.paths || a.from || []).length || 1, "file", "files")} to the trash`, detail: [].concat(a.paths || a.from || []).join(", ") } : null,
    nuqta_projects: () => ({ open: { text: "Close this video and open another one", detail: a.id || a.name }, new: { text: "Start a new video and open it", detail: a.name }, duplicate: a.open === false ? null : { text: "Make a copy of this video and open it", detail: a.name }, delete: { text: "Delete a video", detail: a.id || a.name }, archive: { text: "Put a video in the archive", detail: a.id || a.name }, delete_template: { text: "Delete a template", detail: a.template || a.name } })[act] || null,
    nuqta_versions: () => ({ restore: { text: "Go back to a saved version of this video", detail: a.version }, delete: { text: "Delete a saved version", detail: a.version } })[act] || null,
    nuqta_workflows: () => act === "delete" ? { text: "Delete a saved workflow", detail: a.id } : null,
    nuqta_reframe: () => a.aspect ? { text: `Make a ${a.aspect} copy of this video and open it`, detail: a.name } : null,
    nuqta_clips: () => ({ text: `Make ${Array.isArray(a.clips) ? n(a.clips.length, "short clip", "short clips") : "short clips"} from this video`, detail: a.export ? "And export them" : "" }),
  };
  const q = P[name] ? P[name]() : null; if (q) return { kind: name + (act ? ":" + act : ""), text: q.text, detail: cut(q.detail) };
  if (!all || (READS[name] && READS[name](a))) return null;
  const what = name === "nuqta_add_graphics" && Array.isArray(a.graphics) ? (a.graphics.every((g) => g.clip) ? "Change " : "Add ") + n(a.graphics.length, "graphic", "graphics") : name === "nuqta_add_effects" && Array.isArray(a.effects) ? "Add " + n(a.effects.length, "effect", "effects") : name === "nuqta_patch_project" && Array.isArray(a.ops) ? `Change the timeline (${n(a.ops.length, "step", "steps")})` : "Change the timeline";
  return { kind: "edit", text: what, detail: cut(name === "nuqta_add_graphics" ? (a.graphics || []).map((g) => `${g.clip ? "change" : g.type || "own"}${g.at != null ? ` at ${g.at} s` : ""}`).join(", ") : name === "nuqta_add_effects" ? (a.effects || []).map((e) => `${e.type} at ${e.at} s`).join(", ") : (a.ops || []).map((o) => String(o.op || "").replace(/([A-Z])/g, " $1").toLowerCase()).join(", ") || name.replace("nuqta_", "").replace(/_/g, " ")) };
};

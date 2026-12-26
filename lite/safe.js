/* Several programs write one project file: the editor's server (the user's saves) and one connector per agent. Each checks
   the revision before it writes, but another one can slip in between its check and its write. Here every write takes turns
   (a lock file) and checks once more while it holds the turn, so nobody's edit is ever written over. */
"use strict";
const fs = require("fs"), path = require("path"), nap = new Int32Array(new SharedArrayBuffer(4)), sleep = (ms) => Atomics.wait(nap, 0, 0, ms);
const BUSY = "CONFLICT, not saved: the project changed at the same moment";
const again = (fn, ms = 2500) => { for (const end = Date.now() + ms; ;) try { return fn(); } catch (e) { if (!["EPERM", "EACCES", "EBUSY"].includes(e.code) || Date.now() > end) throw e; sleep(12); } };   // Windows refuses while another program is just reading the file
/** Run fn while no other program writes `file`. A lock left by a program that died is taken over after 8 s. */
const held = new Set();
function turn(file, fn) {
  if (held.has(file)) return fn();   // already ours: opening another video writes several files in one turn
  const lock = file + ".lock", end = Date.now() + 10000; let fd = null;
  while (fd == null) try { fd = fs.openSync(lock, "wx"); } catch (e) { if (!["EEXIST", "EPERM", "EACCES", "EBUSY"].includes(e.code)) throw e; try { if (Date.now() - fs.statSync(lock).mtimeMs > 8000) fs.unlinkSync(lock); } catch { } if (Date.now() > end) throw new Error("the project file is busy, try again"); sleep(4); }
  held.add(file); try { return fn(); } finally { held.delete(file); try { fs.closeSync(fd); } catch { } try { again(() => fs.unlinkSync(lock), 500); } catch { } }
}
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8").replace(/^\uFEFF/, ""));
/** Put this around every write of `project` in this process. on(before, after) runs after a write that landed. where() = the file the
    video of this process is in at the moment (video.js), when that is not the open one. */
let plain = 0;
function install(project, on, where = null) {
  const P = path.resolve(project), own = `${P}.${process.pid}.tmp`, same = (f, end) => typeof f === "string" && path.resolve(f) === P + end, temp = (f) => same(f, ".tmp") || same(f, ".mcp.tmp"), write0 = fs.writeFileSync, rename0 = fs.renameSync, read0 = fs.readFileSync, st = { conflict: false }, real = () => { if (!where || plain) return P; plain++; try { return where() || P; } finally { plain--; } };
  if (where) fs.readFileSync = function (f, ...a) { return read0.call(fs, same(f, "") ? real() : f, ...a); };
  // two programs used the same temporary file: each gets its own
  // the video's file and its kept versions without the spaces that make them nice to read: a third of the size
  const slim = (f, t) => typeof t === "string" && t.length > 2e5 && t.startsWith('{\n  "') && /(project\.json|[\\/]history[\\/]v\d+\.json)(\.[\w-]+)*(\.tmp)?$/.test(String(f)) ? JSON.stringify(JSON.parse(t)) : t;
  fs.writeFileSync = function (f, ...a) { a[0] = slim(f, a[0]); return write0.call(fs, temp(f) ? own : f, ...a); };
  fs.renameSync = function (from, to, ...a) {
    if (!same(to, "")) return rename0.call(fs, from, to, ...a); const checked = temp(from), src = checked ? own : from;
    return turn(P, () => { const T = real(); if (T !== P && !fs.existsSync(T)) throw new Error("this video was deleted meanwhile, nothing was saved"); let before = null; try { before = again(() => JSON.parse(read0.call(fs, T, "utf8").replace(/^\uFEFF/, ""))); } catch { } const after = on || checked ? read(src) : null; if (checked && before && (before.revision || 0) >= (after.revision || 0)) { st.conflict = true; throw new Error(BUSY); } const r = again(() => rename0.call(fs, src, T, ...a)); if (on) on(before, after); return r; });
  };
  return st;
}
/** Opening, copying, renaming or deleting a video is one turn too: an agent that writes at the same moment waits, sees the new state and
    puts its edit into the right file. mine() = the video this process works on, when it is not the open one. */
function videos(Projects, project, mine = () => null) {
  const P = path.resolve(project), make = Projects.createProjects, CHANGE = new Set(["open", "create", "duplicate", "update", "writeDoc", "remove", "importDoc", "act"]);
  Projects.createProjects = (o) => {
    const p = make(o); for (const k of Object.keys(p)) { const f = p[k]; if (typeof f !== "function") continue; const run = (a) => { plain++; try { return f(...a); } finally { plain--; } }; p[k] = !CHANGE.has(k) ? (...a) => run(a) : (...a) => turn(P, () => {
      const id = k === "act" ? (a[0]?.action === "update" ? a[0].id : null) : k === "update" || k === "writeDoc" ? a[0] : null, f1 = id && path.join(p.DIR, String(id), "project.json"), r0 = f1 ? rev(f1) : null, r = run(a); if (r0 != null && rev(f1) === r0 && k !== "writeDoc") { try { const d = read(f1); d.revision = r0 + 1; const t = f1 + ".rev.tmp"; fs.writeFileSync(t, JSON.stringify(d, null, 2)); fs.renameSync(t, f1); } catch { } } return r; }); }
    for (const k of ["activeId", "peekActive"]) { const f = p[k]; p[k] = () => mine() || f(); } return p;
  };
}
const rev = (f) => { try { return read(f).revision || 0; } catch { return null; } };
module.exports = { install, videos, turn, BUSY, raw: (fn) => { plain++; try { return fn(); } finally { plain--; } } };   // raw: the open video's file itself, whatever this process works on

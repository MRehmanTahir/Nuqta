/* Small pictures of a recording, all on one sheet, for dragging the playhead fast (stills.js shows them). Made from the key frames only,
   with two threads, one file at a time: about two seconds for a recording of a minute and a half. Kept in data/analysis/stills. */
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto"), { execFile } = require("child_process");
const W = 360, COLS = 8, MOST = 64, KEEP = 300; let line = Promise.resolve();
const run = (cmd, args) => new Promise((ok, no) => execFile(cmd, args, { windowsHide: true, timeout: 90000, maxBuffer: 1 << 20 }, (e, out) => e ? no(e) : ok(String(out))));
async function make(file, dir) {
  const st = fs.statSync(file), key = crypto.createHash("sha1").update([file, st.size, Math.round(st.mtimeMs), W, MOST].join("|")).digest("hex"), jpg = path.join(dir, key + ".jpg"), info = path.join(dir, key + ".json");
  try { const m = JSON.parse(fs.readFileSync(info, "utf8")); fs.accessSync(jpg); fs.utimesSync(jpg, new Date(), new Date()); return { ...m, jpg }; } catch { }
  const p = JSON.parse(await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "format=duration:stream=duration", "-of", "json", file])), dur = +(p.streams?.[0]?.duration) || +p.format?.duration || 0; if (!(dur > 0)) throw new Error("no picture");
  const n = Math.min(MOST, Math.max(2, Math.ceil(dur))), rows = Math.ceil(n / COLS), tmp = jpg + "." + process.pid + ".tmp.jpg"; fs.mkdirSync(dir, { recursive: true });
  await run("ffmpeg", ["-v", "error", "-y", "-threads", "2", "-skip_frame", "nokey", "-i", file, "-an", "-sn", "-vf", `fps=${(n / dur).toFixed(6)},scale=${W}:-2:flags=bilinear,tile=${COLS}x${rows}`, "-frames:v", "1", "-q:v", "5", tmp]);
  fs.renameSync(tmp, jpg); const m = { n, cols: COLS, rows, dur }; fs.writeFileSync(info, JSON.stringify(m));
  try { const all = fs.readdirSync(dir).filter((f) => f.endsWith(".jpg")).map((f) => [f, fs.statSync(path.join(dir, f)).mtimeMs]).sort((a, b) => b[1] - a[1]); for (const [f] of all.slice(KEEP)) for (const x of [f, f.replace(/jpg$/, "json")]) try { fs.unlinkSync(path.join(dir, x)); } catch { } } catch { }
  return { ...m, jpg };
}
module.exports = (file, dir) => { const p = line.then(() => make(file, dir)); line = p.catch(() => { }); return p; };

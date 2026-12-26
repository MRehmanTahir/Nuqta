/* The user's own characters: a person cut from a sheet of 8 poses (figure.js draws them). They are the user's, not part of the
   program, so they lie with the videos: data/cast/<id>/parts.png and cast.json (source/ keeps the sheet and how it was cut). */
"use strict";
const fs = require("fs"), path = require("path"), DIR = path.join(process.env.FABLECUT_DATA_DIR || "", "cast"), kept = new Map();
/** All of them: [{ id, name, v, ...cast.json }]. A folder that is not complete is left out. */
function list() {
  let names = []; try { names = fs.readdirSync(DIR).filter((n) => /^[a-z0-9][a-z0-9-]{0,40}$/.test(n)).sort(); } catch { return []; }
  return names.map((id) => { try { const f = path.join(DIR, id, "cast.json"), a = fs.statSync(f), b = fs.statSync(path.join(DIR, id, "parts.png")), v = [a.mtimeMs, a.size, b.mtimeMs, b.size].map((n) => Math.round(n).toString(36)).join("-"); let k = kept.get(id); if (!k || k.v !== v) { const c = JSON.parse(fs.readFileSync(f, "utf8")); if (!c.parts?.body || !c.joints?.hip) return null; kept.set(id, k = { ...c, id, name: String(c.name || id).slice(0, 40), v }); } return k; } catch { return null; } }).filter(Boolean);
}
/** The picture with the parts of one of them, or null. */
const picture = (id) => /^[a-z0-9-]+$/.test(id) && list().some((c) => c.id === id) ? path.join(DIR, id, "parts.png") : null;
/** By its id or its name, however it is written ("My Hero", "myhero", "my-hero"). */
const find = (w) => { const k = (s) => String(s || "").toLowerCase().replace(/^f:/, "").replace(/[^a-z0-9]/g, ""); return k(w) ? list().find((c) => k(c.id) === k(w) || k(c.name) === k(w)) || null : null; };
module.exports = { list, picture, find, DIR };

/* Several videos at once. The base keeps THE open video in project.json and every other one in projects/<id>/project.json. An agent
   that began on one video goes on with that one, also when the user opens another meanwhile: its reads and writes of project.json
   then land in the folder of its own video (safe.js does the turning round), and the user's screen stays with the user. */
"use strict";
const fs = require("fs"), path = require("path"), DATA = process.env.FABLECUT_DATA_DIR, ROOT = path.join(DATA, "project.json"), DIR = path.join(DATA, "projects");
const valid = (id) => /^p_[a-z0-9]{4,24}$/.test(String(id || "")), read = (f) => JSON.parse(fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "")), folder = (id) => path.join(DIR, id);
/** The video that is open in the editor. */
const active = () => { for (let i = 0; ; i++) try { return read(path.join(DIR, "index.json")).active || null; } catch (e) { if (e.code === "ENOENT" || i > 4) return null; } };
const exists = (id) => valid(id) && fs.existsSync(path.join(folder(id), "meta.json"));
/** Where the video lives right now. */
const file = (id) => !id || id === active() ? ROOT : path.join(folder(id), "project.json");
const name = (id) => { try { return require("./safe.js").raw(() => read(file(id))).name || "Untitled video"; } catch { return ""; } };
/** All of them, for an agent that names one. */
const all = () => { let l = []; try { l = fs.readdirSync(DIR).filter(exists); } catch { } return l.map((id) => ({ id, name: name(id) })); };
/** An id or a name → the id. */
function find(what) { const s = String(what || "").trim(); if (exists(s)) return s; const l = all().filter((v) => v.name.toLowerCase() === s.toLowerCase()); if (l.length === 1) return l[0].id; throw new Error(l.length ? `${l.length} videos have the name "${s}": use the id (${l.map((v) => v.id).join(", ")})` : `there is no video "${s}". nuqta_projects lists them`); }
module.exports = { ROOT, active, exists, file, name, all, find };

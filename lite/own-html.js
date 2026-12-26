/* Keeps an HTML graphic as a file of the project (server and agents). Always a new file, so that undo still finds the old one. */
"use strict";
const fs = require("fs"), path = require("path"), G = require("./gfx.js"), MEDIA = path.join(process.env.FABLECUT_DATA_DIR || path.join(__dirname, "..", "data"), "media");
const nice = (name, d) => String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || d;
module.exports = {
  save(html, name) {
    const info = G.htmlInfo(html); if (info.problems.length) throw Object.assign(new Error(info.problems.join(" ")), { problems: info.problems });
    const file = `graphic-${nice(name, "own")}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}.html`; fs.mkdirSync(MEDIA, { recursive: true }); fs.writeFileSync(path.join(MEDIA, file), String(html)); return { src: "/media/" + file, name: name || "Own graphic", info };
  },
  /** The text of a saved graphic, or null. */
  read(src) { const f = path.resolve(MEDIA, decodeURIComponent(String(src || "")).replace(/^\/media\//, "")); try { return f.startsWith(path.resolve(MEDIA) + path.sep) ? fs.readFileSync(f, "utf8") : null; } catch { return null; } },
};

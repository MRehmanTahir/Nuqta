/* Server side of the lite layer: serves the editor page with our screen on top, still frames, and the recorder. */
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const APP = path.join(__dirname, "..", "fablecut"), DATA = process.env.FABLECUT_DATA_DIR, MEDIA = path.join(DATA, "media");
const PORT = String(process.env.PORT || 7777), NAME = "Nuqta";
const TYPES = { ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".html": "text/html; charset=utf-8" };
const OK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"].map((h) => h + ":" + PORT));
let recorder = null; const rec = () => (recorder ||= require("./recorder.js")({ mediaDir: MEDIA }));
const Cast = require("./cast.js"), analyse = () => require("./analyse.js"), agent = () => require("./agent.js");
/* agents: who is connected (they say so every 10 s), where the user is on the page, and the kept steps (agent.js) */
const agents = new Map(), metas = new Map(), back = new Set(); let here = null, pageSeen = 0, backRead = false;
// started by the app window (Nuqta.exe): when nobody has looked for 20 minutes and nothing runs, the server ends by itself
if (process.env.NQ_APP) { const born = Date.now(); setInterval(async () => { if (Date.now() - Math.max(born, pageSeen) < 20 * 60e3 || agents.size) return; const s = await rec().handle("status", {}).catch(() => ({})); if (!["countdown", "recording", "paused", "saving"].includes(s.state)) process.exit(0); }, 60e3).unref(); }
function stepList() {
  const ids = agent().stepIds(), have = new Set(ids); if (!backRead) { backRead = true; try { for (const id of JSON.parse(fs.readFileSync(path.join(agent().STEPS, "back.json"), "utf8"))) back.add(id); } catch { } }
  for (const id of metas.keys()) if (!have.has(id)) metas.delete(id); for (const id of ids) if (!metas.has(id)) { const s = agent().step(id); if (s) metas.set(id, s.meta); } return ids.map((id) => metas.get(id)).filter(Boolean).map((m) => ({ ...m, ids: m.ids.slice(0, 200), back: back.has(m.id) }));
}
const json = (res, code, body) => { res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(body)); return true; };
const body = (req) => new Promise((ok, no) => { let b = ""; req.on("data", (d) => { b += d; if (b.length > 4e6) { no(new Error("too large")); req.destroy(); } }); req.on("end", () => { try { ok(b ? JSON.parse(b) : {}); } catch (e) { no(e); } }); req.on("error", no); });
/** A request from the hidden browser that makes a picture or an export, or from the tab that only shows the video (view.js): it is not the screen the user edits on. */
const onlyView = (req) => /[?&]view=1\b/.test(req.headers.referer || ""), ghost = (req) => /[?&]exportJob=/.test(req.headers.referer || "") || onlyView(req);
/** Same rule as the editor's own API: only pages served by this editor may call us. */
function allowed(req) { if (!OK_HOSTS.has(req.headers.host)) return false; const o = req.headers.origin; if (!o) return true; try { return OK_HOSTS.has(new URL(o).host); } catch { return false; } }
/** /media/x.mp4 → the file, never outside the media folder. */
function mediaFile(src) { const f = path.resolve(MEDIA, decodeURIComponent(String(src || "")).replace(/^\/media\//, "")); return f.startsWith(path.resolve(MEDIA) + path.sep) && fs.existsSync(f) ? f : null; }
/** Which version a window gets now: the page and every file it loads, by what is in them. A window that was opened with another one is old (fresh.js). */
const OWN = fs.readFileSync(__filename), prints = new Map(); let ver = { at: 0, v: "" };
function version() {
  if (Date.now() - ver.at < 1200) return ver.v; const h = crypto.createHash("sha1").update(OWN);
  try {
    const html = page(""), files = [...[...html.matchAll(/(?:src|href)="\/lite\/([\w.-]+)/g)].map((m) => path.join(__dirname, m[1])), path.join(__dirname, "links.js"), ...fs.readdirSync(APP).filter((f) => /\.(js|css)$/.test(f)).map((f) => path.join(APP, f))]; h.update(html);
    for (const f of files) { const st = fs.statSync(f), k = st.mtimeMs + ":" + st.size; let p = prints.get(f); if (!p || p.k !== k) prints.set(f, p = { k, h: crypto.createHash("sha1").update(fs.readFileSync(f)).digest("hex") }); h.update(p.h); }
  } catch { return ver.v; }   // a file is being replaced right now
  ver = { at: Date.now(), v: h.digest("hex").slice(0, 12) }; return ver.v;
}
function page(mine = version()) {
  const v = Math.max(...fs.readdirSync(__dirname).map((f) => fs.statSync(path.join(__dirname, f)).mtimeMs)) | 0, V = mine ? v : "";
  return fs.readFileSync(path.join(APP, "index.html"), "utf8")
    .replace(/<title>[^<]*<\/title>/, `<title>${NAME}</title>`)
    .replace(/<div class="logo">[\s\S]*?<\/div>/, `<div class="logo"><span class="nq-mark" aria-hidden="true"></span>${NAME}</div>`)
    .replace(/<link rel="icon"[^>]*>\s*/g, "").replace(/(name="theme-color" content=")[^"]*/, "$1#0f1012")
    .replace("<head>", () => `<head>\n<script>window.NQ_PAGE = "${mine}"; window.NQ_CAST = ${JSON.stringify(Cast.list()).replace(/</g, "\\u003c")};</script>`).replace("</head>", `<link rel="icon" href="/lite/logo.svg" type="image/svg+xml">\n</head>`).replace("</head>", `<link rel="stylesheet" href="/lite/lite.css?${V}">\n</head>`)
    .replace("</body>", `<script src="/lite/rows.js?${V}"></script>\n<script src="/lite/gfx.js?${V}"></script>\n<script src="/lite/line.js?${V}"></script>\n<script src="/lite/select.js?${V}"></script>\n<script src="/lite/buddy.js?${V}"></script>\n<script src="/lite/figure.js?${V}"></script>\n<script src="/lite/clips.js?${V}"></script>\n<script src="/lite/engine.js?${V}"></script>\n<script src="/lite/watch.js?${V}"></script>\n<script src="/lite/view.js?${V}"></script>\n<script src="/lite/magnify.js?${V}"></script>\n<script src="/lite/graphics.js?${V}"></script>\n<script src="/lite/cook.js?${V}"></script>\n<script src="/lite/html-clip.js?${V}"></script>\n<script src="/lite/pick.js?${V}"></script>\n<script src="/lite/auto.js?${V}"></script>\n<script src="/lite/check.js?${V}"></script>\n<script src="/lite/ui.js?${V}"></script>\n<script src="/lite/canvas.js?${V}"></script>\n<script src="/lite/mark.js?${V}"></script>\n<script src="/lite/found.js?${V}"></script>\n<script src="/lite/hands.js?${V}"></script>\n<script src="/lite/part.js?${V}"></script>\n<script src="/lite/layers.js?${V}"></script>\n<script src="/lite/pen.js?${V}"></script>\n<script src="/lite/select-ui.js?${V}"></script>\n<script src="/lite/join.js?${V}"></script>\n<script src="/lite/record.js?${V}"></script>\n<script src="/lite/home.js?${V}"></script>\n<script src="/lite/graphics-ui.js?${V}"></script>\n<script src="/lite/crew.js?${V}"></script>\n<script src="/lite/team.js?${V}"></script>\n<script src="/lite/chat-ui.js?${V}"></script>\n<script src="/lite/check-ui.js?${V}"></script>\n<script src="/lite/notes.js?${V}"></script>\n<script src="/lite/fast-export.js?${V}"></script>\n<script src="/lite/export-ui.js?${V}"></script>\n<script src="/lite/tabs.js?${V}"></script>\n<script src="/lite/smooth.js?${V}"></script>\n<script src="/lite/stills.js?${V}"></script>\n<script src="/lite/copy.js?${V}"></script>\n<script src="/lite/long-export.js?${V}"></script>\n<script src="/lite/fresh.js?${V}"></script>\n</body>`);
}
/** The editor's own files with our name in the words people read, and our colours. Names inside the code (FableCutEdit, X-FableCut-…) stay. */
const COLOURS = [[/#7b6cff/gi, "#ffc53d"], [/#(9a8fff|8d80ff|b0a6ff)/gi, "#ffd36b"], [/#(cfc8ff|b9baff|b9b3ff|e8e8ff)/gi, "#ffe3a3"]];
const own = new Map();
function branded(name) {
  const f = path.join(APP, name), at = fs.statSync(f).mtimeMs, hit = own.get(name); if (hit && hit.at === at) return hit.text;
  let text = fs.readFileSync(f, "utf8"); if (name.endsWith(".css")) for (const [a, b] of COLOURS) text = text.replace(a, b); else text = text.replace(/(?<![-\w])FableCut(?![-\w(.])/g, NAME);
  // the reader of the project must know our notes from the first moment, or the next save would lose them (notes.js)
  if (name === "app.js") text += '\n;{ const marker0 = normalizeMarker; normalizeMarker = function (m) { const o = marker0(m); if (o && typeof m.note === "string" && m.note) { o.id = typeof m.id === "string" ? m.id : "n_" + Math.random().toString(36).slice(2, 9); o.note = m.note.slice(0, 600); if (m.done === true) o.done = true; if (typeof m.by === "string") o.by = m.by.slice(0, 40); if (m.pin && typeof m.pin.m === "string" && Number.isFinite(m.pin.s) && Number.isFinite(m.pin.t)) o.pin = { m: m.pin.m, s: m.pin.s, t: m.pin.t }; } return o; }; }\n';
  if (name === "app.js") text = text.replace("Frame-accurate. Server encodes from JPEG frames. Keeps going if you switch tabs.", "Every frame exact, and the fastest way on most computers. Keeps going if you switch tabs.");
  if (name === "app.js") text = text.replace('new EventSource("/api/events")', 'new EventSource("/api/events?v=" + (window.NQ_PAGE || ""))').replace('"/api/export/job/claim?id=" + encodeURIComponent(ticket.id)', '"/api/export/job/claim?v=" + (window.NQ_PAGE || "") + "&id=" + encodeURIComponent(ticket.id)');   // an old window makes no pictures: see watch()
  // links must be kept from the first load on (links.js), so it comes with the file it changes
  if (name === "edit-ops.js") text += "\n;" + fs.readFileSync(path.join(__dirname, "links.js"), "utf8");
  own.set(name, { at, text }); return text;
}
const BRANDED = new Set(["/style.css", "/compact.css", "/app.js", "/search.js", "/compact.js", "/edit-ops.js"].filter((f) => fs.existsSync(path.join(APP, f))));
const Safe = require("./safe.js"), Video = require("./video.js"); require("./links.js"); const safe = Safe.install(path.join(DATA, "project.json")); Safe.videos(require(path.join(APP, "projects.js")), path.join(DATA, "project.json"));   // agents write the same file: see safe.js
/** The hidden browser draws a video that is not the open one (an agent works on it in the background): it gets that one, and saves nothing. */
const drawn = (req) => { const v = /[?&]nqv=(p_[a-z0-9]+)/.exec(ghost(req) && req.headers.referer || ""); return v ? v[1] : null; };
module.exports = async function lite(req, res) {
  const u = new URL(req.url, "http://localhost"), p = decodeURIComponent(u.pathname);
  const ours = p === "/" || p === "/index.html" || BRANDED.has(p) || p.startsWith("/lite/") || p.startsWith("/api/lite/");
  if (!ours) {
    if (p === "/api/export/job/claim" && !ghost(req) && u.searchParams.get("v") !== version()) return json(res, 409, { error: "this window is older than the editor" });
    if (onlyView(req) && (p === "/api/project" && req.method === "PUT" || p === "/api/export/job/claim")) return json(res, 403, { error: "this window only shows the video" });
    if (p === "/api/project" && drawn(req)) { const id = drawn(req); if (req.method !== "GET") return json(res, 409, { error: "this page only draws" }); try { const doc = fs.readFileSync(Video.file(id)); res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store", "X-FableCut-Project": id }); res.end(doc); return true; } catch (e) { return json(res, 404, { error: e.message }); } }
    // Without a mark that says "same file as before" the browser mixes up a video that was still loading when the page was opened
    // again, and then refuses to play it until the tab is closed.
    if (p.startsWith("/media/") && (req.method === "GET" || req.method === "HEAD")) { let st; try { st = fs.statSync(mediaFile(p)); } catch { } if (st) { const head = res.writeHead, page = /\.x?html?$/i.test(p); res.writeHead = (code, h, ...a) => head.call(res, code, { ...h, ...(page ? { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" } : {}), ETag: `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`, "Last-Modified": st.mtime.toUTCString(), "Cache-Control": "no-cache" }, ...a); } }
    // a save that met an agent's write is answered like any stale save: the page then merges both and saves again
    if (p === "/api/project" && req.method === "PUT") { const head = res.writeHead; res.writeHead = function (code, ...a) { if (code === 400 && safe.conflict) code = 409; safe.conflict = false; return head.call(res, code, ...a); }; }
    return false;
  }
  if (!allowed(req)) return json(res, 403, { error: "forbidden" });
  if (p === "/" || p === "/index.html") { res.writeHead(200, { "Content-Type": TYPES[".html"], "Cache-Control": "no-cache" }); res.end(page()); return true; }
  if (BRANDED.has(p)) { res.writeHead(200, { "Content-Type": TYPES[path.extname(p)], "Cache-Control": "no-cache" }); res.end(branded(p.slice(1))); return true; }
  if (p.startsWith("/lite/cast/")) { const f = Cast.picture(p.split("/")[3] || ""); if (!f || !p.endsWith("/parts.png")) return json(res, 404, { error: "not found" }); res.writeHead(200, { "Content-Type": "image/png", "Cache-Control": "no-cache" }); fs.createReadStream(f).pipe(res); return true; }   // the user's own characters (cast.js)
  if (p.startsWith("/lite/")) {
    const f = path.join(__dirname, path.basename(p)), t = TYPES[path.extname(f)];
    if (!["long-export.js", "smooth.js", "rows.js", "stills.js", "copy.js", "home.js", "join.js", "cook.js", "cook.html", "select.js", "buddy.js", "figure.js", "view.js", "select-ui.js", "crew.js", "gfx.js", "watch.js", "tabs.js", "fresh.js", "canvas.js", "mark.js", "part.js", "clips.js", "check.js", "graphics.js", "html-clip.js", "graphics-ui.js", "hands.js", "layers.js", "line.js", "pen.js", "record.js", "check-ui.js", "fast-export.js", "export-ui.js", "notes.js", "engine.js", "magnify.js", "pick.js", "auto.js", "found.js", "ui.js", "team.js", "chat-ui.js", "lite.css", "logo.svg"].includes(path.basename(f)) || !t) return json(res, 404, { error: "not found" });
    res.writeHead(200, { "Content-Type": t, "Cache-Control": "no-cache" }); fs.createReadStream(f).pipe(res); return true;
  }
  if (p === "/api/lite/still" && req.method === "POST") {      // one exact source frame as a picture (freeze)
    const b = await body(req), f = mediaFile(b.src); if (!f) return json(res, 404, { error: "file not found" }); const s = await analyse().still(f, b.t); return json(res, 200, { src: "/media/" + encodeURIComponent(s.name), name: s.name });
  }
  if (p === "/api/lite/stills" && req.method === "GET") {     // small pictures of a recording on one sheet (stills.js)
    const f = mediaFile(u.searchParams.get("src")); if (!f) return json(res, 404, { error: "file not found" }); try { const s = await require("./still-sheet.js")(f, path.join(DATA, "analysis", "stills")); res.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "no-cache", "X-Stills": JSON.stringify({ n: s.n, cols: s.cols, rows: s.rows, dur: s.dur }) }); fs.createReadStream(s.jpg).pipe(res); return true; } catch (e) { return json(res, 500, { error: String(e.message).slice(0, 200) }); }
  }
  if (p === "/api/lite/graphic" && req.method === "POST") { const b = await body(req); try { return json(res, 200, require("./own-html.js").save(b.html, b.name)); } catch (e) { return json(res, 400, { error: e.message, problems: e.problems }); } }   // your own HTML graphic
  if (p === "/api/lite/scan" && req.method === "POST") {      // what the picture says about each click (auto effects)
    const b = await body(req), f = mediaFile(b.src); if (!f) return json(res, 404, { error: "file not found" }); try { return json(res, 200, { clicks: await analyse().scan(f, b.clicks) }); } catch (e) { return json(res, 500, { error: e.message }); }
  }
  if (p === "/api/lite/seen" && req.method === "POST") { const b = await body(req), f = mediaFile(b.src); if (!f && !b.stop) return json(res, 404, { error: "file not found" }); const r = require("./seen.js").ask(f, b.stop); return json(res, r.error ? 500 : 200, r); }   // clicks found in a video of any other recorder
  if (p === "/api/lite/typing" && req.method === "POST") {    // the typing sound of one recording, from its saved key times
    const b = await body(req), f = mediaFile(b.src); if (!f || !f.endsWith(".mouse.json")) return json(res, 404, { error: "file not found" });
    try { const out = await analyse().typingOf(f); return json(res, 200, out ? { src: "/media/" + encodeURIComponent(path.basename(out)), name: path.basename(out) } : { src: null }); } catch (e) { return json(res, 500, { error: e.message }); }
  }
  if (p === "/api/lite/agent/hello" && req.method === "POST") {   // an agent's connector says it is here, and what it is doing
    const b = await body(req), id = String(b.id || "").slice(0, 60); if (!id) return json(res, 400, { error: "id" }); if (b.bye) { const a = agents.get(id); if (a?.did && Date.now() - a.did.at < 3000) { a.doing = null; setTimeout(() => agents.delete(id), 3000).unref(); } else agents.delete(id); } else {   // a call from a terminal is over at once: the page still learns what it was
      const a = agents.get(id) || { since: Date.now() }; Object.assign(a, { name: String(b.name || "Agent").slice(0, 40), version: String(b.version || "").slice(0, 40), doing: b.doing ? String(b.doing).slice(0, 60) : null, video: b.video || null, seen: Date.now() }); if (a.doing) a.did = { tool: a.doing, at: Date.now() }; agents.set(id, a); } { const T = require("./turn.js"), who = String(b.name || ""); if (!b.bye) { if (b.doing) T.beat(who, b.video); } else if (b.version !== "terminal") T.bye(who, b.video, [...agents].some(([k, a]) => k !== id && a.name === who && Date.now() - a.seen < 60e3)); } return json(res, 200, { ok: true });
  }
  if (p === "/api/lite/turn" && req.method === "POST") { const b = await body(req), T = require("./turn.js"); return json(res, 200, "hold" in b ? T.user(b, pageSeen) : T.call(b)); }   // whose turn it is: the agent's or the user's
  if (p === "/api/lite/here" && req.method === "POST") { const b = await body(req); if (ghost(req)) return json(res, 200, { ok: true }); here = { time: +b.time || 0, sel: Array.isArray(b.sel) ? b.sel.slice(0, 50).map(String) : [], auto: b.auto && typeof b.auto === "object" ? b.auto : null, color: /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : null, at: Date.now() }; return json(res, 200, { ok: true }); }
  if (p === "/api/lite/here") return json(res, 200, here ? { ...here, ago: Math.round((Date.now() - Math.max(here.at, pageSeen)) / 1000) } : {});
  if (p === "/api/lite/agent" && req.method === "GET") {          // who is connected and what agents did in this project
    if (!ghost(req)) pageSeen = Date.now(); for (const [id, a] of agents) if (Date.now() - a.seen > 26000) agents.delete(id); const pid = u.searchParams.get("project");
    const T = require("./turn.js"); return json(res, 200, { page: version(), turn: T.state(pageSeen, pid || Video.active()), videos: T.others().filter((v) => v.id !== pid && Video.exists(v.id)).map((v) => ({ ...v, name: Video.name(v.id) })), agents: [...agents.entries()].map(([id, a]) => ({ id, ...a, seen: undefined })), steps: stepList().filter((s) => !pid || s.project === pid).slice(-40), path: path.join(__dirname, "..", "mcp.js") });
  }
  if (p === "/api/lite/agent/step" && req.method === "GET") { const s = agent().step(u.searchParams.get("id") || ""); return s ? json(res, 200, s) : json(res, 404, { error: "This step is no longer kept" }); }
  if (p === "/api/lite/agent/back" && req.method === "POST") { const b = await body(req); for (const id of [].concat(b.ids || [])) { const m = metas.get(String(id)); if (m) back.add(m.id); } try { fs.writeFileSync(path.join(agent().STEPS, "back.json"), JSON.stringify([...back].slice(-100))); } catch { } return json(res, 200, { ok: true }); }
  if (p.startsWith("/api/lite/chat/")) { const b = req.method === "POST" ? await body(req) : Object.fromEntries(u.searchParams), r = await require("./chat.js").handle(p.slice(15), b); return json(res, r.error ? 409 : 200, r); }   // chat.js
  if (p.startsWith("/api/lite/rec/")) { const r = await rec().handle(p.slice(14), req.method === "POST" ? await body(req) : {}); return json(res, r.error ? 409 : 200, r); }
  return json(res, 404, { error: "not found" });
};
/* Finished H.264 from the page (fast-export.js): the base editor's export session stays as it is, only its ffmpeg copies the
   picture and adds the sound. Which request it is travels with the call itself, so two exports at once never mix. */
const Delivery = require(path.join(APP, "delivery.js")), flow = new (require("async_hooks").AsyncLocalStorage)(), args0 = Delivery.ffmpegArgs;
/* Loudness without ffmpeg's loudnorm: in ffmpeg 9.1 that filter can run for ever at the end of some sounds, and the export
   never finished. Measured with ebur128 instead; then one plain gain, and a limiter (at 4x, so between the samples too) only
   for the peaks that would go over. Never more than 18 dB off a peak (a cough, a bang on the desk) and never
   30 dB louder, or a silent recording would become loud hiss. */
Delivery.LOUDNORM_ARGS = (file) => Delivery.LOUDNESS_ARGS(file);
Delivery.parseLoudnorm = (err) => { const r = Delivery.parseEbur128(err); return r.lufs == null || r.lufs <= -69.9 ? null : { input_i: r.lufs, input_tp: r.truePeak ?? 0 }; };
const loud = (spec, m) => {
  if (!m || spec.audio.loudness == null) return ""; const top = (spec.audio.truePeak ?? -1) - .2; let gain = Math.min(30, spec.audio.loudness - m.input_i); const over = m.input_tp + gain - top; if (over > 18) gain -= over - 18;
  return `volume=${gain.toFixed(2)}dB` + (over > 0 ? `,aresample=192000,alimiter=limit=${(10 ** (top / 20)).toFixed(4)}:level=false:attack=2:release=60:latency=true,aresample=48000` : "");
};
Delivery.loudFilter = loud;
Delivery.ffmpegArgs = function (spec, o) {
  const args = args0(spec, { ...o, loudnorm: null }), af = args.indexOf("-af"), l = o.dry ? "" : loud(spec, o.loudnorm); if (l && af > 0) args[af + 1] = l + "," + args[af + 1];
  if (o.dry || flow.getStore() !== "h264") return args; const v = args.indexOf("-vf"), tail = args.indexOf("-color_range") + 2, i = args.indexOf("-framerate");
  return ["-y", "-hide_banner", "-fflags", "+genpts", "-f", "h264", "-r", args[i + 1], "-i", "pipe:0", ...args.slice(args.indexOf("-i") + 2, v), "-c:v", "copy", "-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", ...args.slice(tail)];
};
/* The hidden browser that makes a picture or an export listens for changes like a normal window does. While it closes it was
   still counted as "an open editor": the agent's next picture went to it and never came. Hidden pages do not count, nor do old ones. */
const Jobs = require(path.join(APP, "export-jobs.js")), make = Jobs.createExportJobs, windows = new Map();
const video = new (require("async_hooks").AsyncLocalStorage)();
Jobs.createExportJobs = (o) => { const j = make({ ...o, url: (id) => o.url(id) + (video.getStore() ? "&nqv=" + video.getStore() : ""), editors: () => { const v = version(); return Math.min(o.editors(), [...windows.values()].filter((x) => x === v).length); } }), ask0 = j.request; j.request = function (q) { const v = video.getStore(); return ask0.call(j, v ? { ...q, where: "headless", project: v, revision: JSON.parse(fs.readFileSync(Video.file(v), "utf8").replace(/^\uFEFF/, "")).revision || 0 } : q); }; return j; };
/** A picture or an export that an agent wants of a video which is not the open one. */
const background = (req) => { const v = String(req.headers["x-nuqta-video"] || ""); return /^\/api\/(scopes|export|track)\/request/.test(req.url || "") && Video.exists(v) && v !== Video.active() ? v : null; };
/** The windows that are open, with their version. One from before an update draws the old way (no canvas, no message), so it is not asked for pictures. */
const watch = (req) => { if (/^\/api\/events(\?|$)/.test(req.url || "") && !ghost(req)) { windows.set(req, /[?&]v=(\w+)/.exec(req.url)?.[1] || ""); req.on("close", () => windows.delete(req)); } };
module.exports.around = (req, run) => background(req) ? video.run(background(req), run) : (watch(req), /^\/api\/export\/frame\?/.test(req.url || "") && /[?&]nq=h264(&|$)/.test(req.url)) ? flow.run("h264", run) : run();

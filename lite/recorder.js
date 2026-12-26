/* Starts and stops the Windows screen recorder (recorder/) for the editor page. One recording at a time. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), { spawn, execFile } = require("child_process");
const EXE = path.join(__dirname, "..", "recorder", "out", "recorder.exe");
module.exports = function ({ mediaDir }) {
  let child = null, st = { state: "idle" }, ears = null, eye = null, words = null; const FAKE = process.env.NQ_TEST_CAM === "1";   // tests: a test picture, the real camera stays off
  const lines = (s, on) => { let b = ""; s.setEncoding("utf8"); s.on("data", (d) => { b += d; let i; while ((i = b.indexOf("\n")) >= 0) { const l = b.slice(0, i).trim(); b = b.slice(i + 1); if (l) try { on(JSON.parse(l)); } catch { } } }); };
  const url = (f) => "/media/" + encodeURIComponent(f);
  /** Settings go through a file: a teleprompter text can be longer than a command line. The recorder deletes it after reading. */
  const note = (o) => { const f = path.join(os.tmpdir(), `nuqta-rec-${process.pid}-${Date.now()}.json`); fs.writeFileSync(f, JSON.stringify(o)); return "@" + f; };
  const prompt = (p) => p && String(p.text || "").trim() ? { text: String(p.text).trim().slice(0, 60000), wpm: Math.round(+p.wpm) || 130, size: Math.round(+p.size) || 30 } : null;
  const cameras = () => FAKE ? Promise.resolve([{ name: "Test picture" }]) : new Promise((ok) => execFile("ffmpeg", ["-hide_banner", "-list_devices", "true", "-f", "dshow", "-i", "dummy"], { timeout: 6000, windowsHide: true }, (e, out, err) => ok([...String(err).matchAll(/"([^"\n]+)" \((?:video|none)\)/g)].map((m) => ({ name: m[1] })))));
  const ask = (cmd) => new Promise((ok) => execFile(EXE, [cmd], { timeout: 12000, maxBuffer: 1 << 25 }, (e, out) => { try { ok(JSON.parse(out)); } catch { ok({ error: "The recorder did not answer. " + (e?.message || "") }); } }));
  async function sources() {
    if (process.platform !== "win32") return { error: "Recording works on Windows only for now." };
    if (!fs.existsSync(EXE)) return { error: "The recorder part is not built yet: run “dotnet build -c Release -o out” in the recorder folder." };
    const [j, cams] = await Promise.all([ask("sources"), cameras()]); if (j.error) return { error: j.error }; const fake = (m) => /stereo mix|what u hear|wave out|loopback/i.test(m.name); j.mics.sort((a, b) => fake(a) - fake(b));
    let freeGB = null; try { const f = fs.statfsSync(mediaDir); freeGB = f.bavail * f.bsize / 2 ** 30; } catch { } return { ...j, cameras: cams, freeGB };
  }
  /** How loud the microphone and the computer are now, for the Record window. The listener ends when nobody asks any more. */
  function levels(b) {
    if (process.platform !== "win32" || !fs.existsSync(EXE)) return { off: true }; const want = b.stop ? "" : JSON.stringify({ mic: String(b.mic || ""), system: !!b.system, speaker: String(b.speaker || "") });
    if (ears && ears.want !== want) { deaf(); } if (!want || child || !b.mic && !b.system) return { off: true };
    if (!ears) { const e = ears = { want, last: {}, p: spawn(EXE, ["levels", want], { stdio: ["pipe", "pipe", "ignore"] }) }; lines(e.p.stdout, (m) => { e.last = { ...m, mic: Math.max(m.mic || 0, e.read ? 0 : e.last.mic || 0), sys: Math.max(m.sys || 0, e.read ? 0 : e.last.sys || 0) }; e.read = false; }); e.p.on("error", () => { }); e.p.stdin.on("error", () => { }); e.p.on("exit", () => { if (ears === e) ears = null; }); }
    clearTimeout(ears.t); ears.t = setTimeout(deaf, 2500); ears.read = true; return ears.last;
  }
  function deaf() { const e = ears; ears = null; if (!e) return; clearTimeout(e.t); try { e.p.stdin.end(); } catch { } setTimeout(() => { try { e.p.kill(); } catch { } }, 1500).unref(); }
  /** What the camera sees now, small, for the Record window: the newest picture as base64. It is switched off when nobody asks any more. */
  function camera(b) {
    const want = b.stop || child ? "" : String(b.camera || ""); if (eye && eye.want !== want) blind(); if (!want) return { off: true };
    if (!eye) {
      const e = eye = { want, jpg: null, buf: Buffer.alloc(0), p: spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", ...(FAKE ? ["-re", "-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=30"] : ["-f", "dshow", "-rtbufsize", "100M", "-i", "video=" + want]), "-an", "-vf", "fps=12,scale=384:216:force_original_aspect_ratio=increase,crop=384:216", "-q:v", "5", "-f", "mjpeg", "pipe:1"], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true }) }; let err = "";
      e.p.stdout.on("data", (d) => { e.buf = e.buf.length ? Buffer.concat([e.buf, d]) : d; for (;;) { const z = e.buf.indexOf(Buffer.from([0xff, 0xd9])); if (z < 0) break; const a = e.buf.indexOf(Buffer.from([0xff, 0xd8])); if (a >= 0 && a < z) { e.jpg = e.buf.subarray(a, z + 2).toString("base64"); e.n = (e.n || 0) + 1; } e.buf = e.buf.subarray(z + 2); } });
      e.p.stderr.on("data", (d) => { err = (err + d).slice(-800); }); e.p.stdin.on("error", () => { }); e.p.on("error", () => { e.error = "The camera could not start."; }); e.gone = new Promise((ok) => e.p.on("exit", () => { if (!e.jpg || !e.closing) e.error = /already in use|run graph/i.test(err) ? "The camera is in use by another program." : "The camera gave no picture."; ok(); }));
    }
    clearTimeout(eye.t); eye.t = setTimeout(blind, 2500); return { n: eye.n || 0, ...(eye.error ? { error: eye.error } : eye.n && eye.n !== b.n ? { jpg: eye.jpg } : {}) };
  }
  function blind() { const e = eye; eye = null; if (!e) return Promise.resolve(); clearTimeout(e.t); e.closing = true; try { e.p.stdin.write("q"); } catch { } const kill = setTimeout(() => { try { e.p.kill(); } catch { } }, 1200); return e.gone.then(() => clearTimeout(kill)); }
  /** The teleprompter alone, to try it out. */
  function prompter(b) {
    if (b.stop) { try { words?.stdin.end(); } catch { } return { ok: true }; } if (b.ask) return { open: !!words, ...(words ? {} : prompter.last || {}) }; const p = prompt(b.prompt); if (!p) return { error: "Write or paste your text first." }; if (words) try { words.stdin.end(); } catch { }
    prompter.last = null; const w = words = spawn(EXE, ["prompter", note({ prompt: p, screen: +b.screen || 0 })], { stdio: ["pipe", "pipe", "ignore"] }); w.stdin.on("error", () => { }); lines(w.stdout, (m) => { if (m.state === "closed") prompter.last = { wpm: m.wpm, size: m.size }; }); w.on("error", () => { }); w.on("exit", () => { if (words === w) words = null; }); return { ok: true };
  }
  async function start(o) {
    if (child) return { error: "A recording is already running." }; if (o.mode === "window" && !(+o.window > 0)) return { error: "Choose the window first." }; deaf(); if (words) try { words.stdin.end(); } catch { } child = { stdin: { write() { } } }; await blind(); child = null; fs.mkdirSync(mediaDir, { recursive: true });
    const d = new Date(), p = (n) => String(n).padStart(2, "0"), name = `Recording ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}`;
    const opts = { mode: ["area", "window"].includes(o.mode) ? o.mode : "screen", window: +o.window || 0, screen: +o.screen || 0, mic: String(o.mic || ""), system: !!o.system, speaker: String(o.speaker || ""), camera: String(o.camera || ""), prompt: prompt(o.prompt), fps: +o.fps === 30 ? 30 : 60, dir: mediaDir, name }; for (const k of ["rect", "last"]) if (Array.isArray(o[k]) && o[k].length === 4) opts[k] = o[k].map((v) => v | 0); opts.hide = !!o.hide; if (+o.auto > 0) opts.auto = +o.auto; if (o.count != null) opts.count = o.count | 0;
    st = { state: "countdown" }; const c = child = spawn(EXE, ["record", note(opts)], { stdio: ["pipe", "pipe", "ignore"] });
    lines(c.stdout, (m) => { if (m.state === "done") { const r = m.result; st = { state: "done", result: { ...r, name: r.file, src: url(r.file), events: url(r.mouse), system: r.system ? url(r.system) : null, camera: r.camera ? { ...r.camera, name: r.camera.file, src: url(r.camera.file) } : null } }; } else if (m.state === "cancelled") st = m.again ? { state: "countdown" } : { state: "idle", ...(m.gone ? { gone: true } : {}) }; else st = { ...m }; });
    c.on("error", (e) => { st = { state: "error", error: e.message }; child = null; }); c.on("exit", (code) => { child = null; if (!["done", "idle", "error"].includes(st.state)) st = { state: "error", error: "the recorder closed unexpectedly (" + code + ")" }; }); return { ok: true };
  }
  return { async handle(cmd, b) {
    if (cmd === "sources") return child ? { error: "A recording is already running." } : sources(); if (cmd === "start") return start(b); if (cmd === "status") return st; if (cmd === "levels") return levels(b); if (cmd === "windows") return process.platform !== "win32" || !fs.existsSync(EXE) ? { windows: [] } : ask("windows"); if (cmd === "camera") return camera(b); if (cmd === "phone") { if (process.platform === "win32") spawn("cmd", ["/c", "start", "", "ms-phone:"], { stdio: "ignore", windowsHide: true }).on("error", () => { }); return { ok: true }; } if (cmd === "prompter") return prompter(b);
    if (["stop", "pause", "resume", "restart", "discard", "mic"].includes(cmd)) { if (!child) return cmd === "stop" ? { ok: true } : { error: "Nothing is being recorded." }; child.stdin.write((cmd === "mic" && b.on != null ? b.on ? "mic on" : "mic off" : cmd) + "\n"); return { ok: true }; } if (cmd === "ack") { if (["done", "error"].includes(st.state)) st = { state: "idle" }; return { ok: true }; } return { error: "unknown command" };
  } };
};

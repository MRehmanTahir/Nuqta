/* A faster way out: the browser makes the H.264 itself, two or three encoders taking turns, and ffmpeg only adds the sound.
   (The base editor sends every frame as a JPEG, which ffmpeg opens and encodes once more.) Used for one normal H.264 file in
   the size of the video; everything else goes the base editor's own way. start.js + lite/server.js do the other half. */
"use strict";
(() => {
  const NQ = window.NQ, D = window.FableCutDelivery, CONF = { avc: { format: "annexb" }, latencyMode: "quality", hardwareAcceleration: "prefer-software" }; let job = null;
  for (const [k, v] of Object.entries(D.PLATFORM_LOUDNESS)) if (D.PRESETS[k] && v === -14) D.PRESETS[k].audio.loudness = v;   // see links.js
  /** The delivery of an export with an old "profile", where the two mean the same. */
  const PROFILES = { delivery: 18, master: 16 };
  const level = (w, h, fps) => { const mb = Math.ceil(w / 16) * Math.ceil(h / 16), r = mb * fps; return mb <= 8192 && r <= 245760 ? "28" : mb <= 8704 && r <= 522240 ? "2a" : mb <= 22080 && r <= 589824 ? "32" : mb <= 36864 && r <= 983040 ? "33" : mb <= 36864 && r <= 2073600 ? "34" : null; };
  /** What the encoder should do for this export, or null: then the base editor's own way. */
  function plan(opts) {
    const list = opts.deliveries || (opts.delivery ? [{ delivery: opts.delivery }] : null); if (!list || list.length !== 1 || NQ.slowExport || typeof VideoEncoder !== "function") return null;
    const { spec } = D.normalize(list[0].delivery, { presets: typeof deliveryInfo === "object" ? deliveryInfo.saved : {} }), v = spec.video, cv = deliveryCanvas(), f = D.reframe(spec, cv.w, cv.h, cv.region), fps = +spec.fps || projectFps();
    if (v.codec !== "h264" || v.encoder !== "libx264" || v.rate !== "crf" || v.crf < 14 || v.crf > 24 || v.pixFmt !== "yuv420p" || v.profile && v.profile !== "high" || spec.container !== "mp4" && spec.container !== "mov" || (spec.color || "bt709") !== "bt709" || D.frameInput(spec) === "png") return null;
    if (f.crop || f.padX || f.padY || f.scaleW !== cv.w || f.scaleH !== cv.h || f.outW !== cv.w || f.outH !== cv.h || cv.w % 2 || cv.h % 2) return null; const l = level(cv.w, cv.h, fps); if (!l) return null;
    const most = v.maxrate ? v.maxrate * 900 : 6e7, rate = Math.round(Math.min(most, cv.w * cv.h * fps * (v.crf <= 16 ? .42 : v.crf <= 19 ? .32 : .2))), key = v.keyint > 0 ? v.keyint : .5; return { conf: { ...CONF, codec: "avc1.6400" + l, width: cv.w, height: cv.h, framerate: fps, bitrate: rate }, fps, gop: Math.max(12, Math.round(fps * key)) };
  }
  /** One frame through the encoder before anything starts: on a computer where it does not work, the other way is taken. */
  async function works(p) { let e = null; try { if (!(await VideoEncoder.isConfigSupported(p.conf)).supported) return false; let n = 0, bad = null; e = new VideoEncoder({ output: () => { n++; }, error: (x) => { bad = x; } }); e.configure(p.conf); const c = new OffscreenCanvas(p.conf.width, p.conf.height); c.getContext("2d").fillRect(0, 0, 9, 9); for (let i = 0; i < 2; i++) { const f = new VideoFrame(c, { timestamp: i * 20000, duration: 20000 }); e.encode(f, { keyFrame: !i }); f.close(); } await Promise.race([e.flush(), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 6000))]); return !bad && n === 2; } catch { return false; } finally { try { e?.close(); } catch { } } }
  const LANES = 4, TURN = 8;   // so many frames at least before the next encoder takes over
  function start(p, sess, o) {
    const slots = new Map(), lanes = []; let n = 0, next = 0, run = 0, at = 0, tail = Promise.resolve(), sending = 0, part = [], size = 0, over = false, died = false;
    const lane = () => { const l = { wait: [], enc: null }; l.enc = new VideoEncoder({ output: (c) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); slots.set(l.wait.shift(), b); push(); }, error: (e) => { died = true; o.setError(new Error("the video encoder stopped: " + (e.message || e))); } }); l.enc.configure(p.conf); lanes.push(l); return l; }; lane();
    const send = () => { if (!part.length) return; const blob = new Blob(part); part = []; size = 0; sending++; tail = tail.then(async () => { if (over || o.getError()) return; await postFrames("/api/export/frame?nq=h264&id=" + sess, blob, o.signal); o.onSent?.(); }).catch((e) => { if (!o.getError()) o.setError(e); }).finally(() => { sending--; }); };
    function push() { for (let b; (b = slots.get(next)); next++) { slots.delete(next); part.push(b); size += b.byteLength; } if (size > 6e5 || part.length >= 45) send(); }
    const stop = () => { if (over || !o.getError()) return; throw o.getError(); }, busy = () => lanes.reduce((a, l) => a + l.wait.length, 0), full = () => lanes[at].wait.length >= 6 && (run < TURN || busy() >= TURN + 6);
    return {
      add(canvas) {
        stop(); let key = n === 0 || run >= p.gop; if (run >= TURN && lanes[at].wait.length >= 4) { let i = lanes.findIndex((l) => !l.wait.length); if (i < 0 && lanes.length < LANES) { lane(); i = lanes.length - 1; } if (i >= 0) { at = i; key = true; } } if (key) run = 0; run++;
        const f = new VideoFrame(canvas, { timestamp: Math.round(n * 1e6 / p.fps), duration: Math.round(1e6 / p.fps) }); try { lanes[at].wait.push(n++); lanes[at].enc.encode(f, { keyFrame: key }); } finally { f.close(); }
      },
      // what fastExport() asks of its uploader
      push() { }, flush() { }, inFlight: () => full() || sending > 3 ? 9 : 0,
      async waitBackpressure() { while (full() || sending > 3) { if (o.signal?.aborted || renderCancelled) throw new Error("cancelled"); stop(); await new Promise((r) => setTimeout(r, 2)); } },
      async done() { await Promise.all(lanes.map((l) => l.enc.flush())); push(); send(); await tail; stop(); if (next !== n && (died = true)) throw new Error(`${n - next} frames did not come back from the video encoder`); },
      close() { over = true; for (const l of lanes) try { l.enc.close(); } catch { } }, stats: () => ({ lanes: lanes.length, frames: n }), get died() { return died; }, set died(v) { died = v; },
    };
  }
  // fastExport() of the base editor runs as it is; only its three helpers for the pictures are ours while a job is on
  const up0 = createExportUploader, work0 = createJpegWorkers, snap0 = snapshotExportFrame; let run = null;
  createExportUploader = function (sess, o) { if (!job) return up0(sess, o); return run = start(job, sess, o); };
  createJpegWorkers = function (...a) { if (!run) return work0(...a); const r = run, one = new Uint8Array(1); return { encode: () => Promise.resolve(one), terminate() { NQ.lastExport = r.stats(); r.close(); } }; };
  snapshotExportFrame = function () { if (!run) return snap0(); try { run.add(els.preview); } catch (e) { if (e?.name !== "SecurityError") run.died = true; throw canvasTaintError(e); } return { kind: "bmp", bmp: null }; };
  const fast0 = fastExport; let starting = false; fastExport = async function (opts = {}) {
    if (exportBusy() || starting) return fast0(opts); starting = true; let p = null, o = opts;
    try { if (!opts.delivery && !opts.deliveries && !getExportFrame()) { const id = opts.profile || effectiveEncodeProfileId(), q = same(id); if (q) o = { ...opts, profile: undefined, delivery: q }; } p = plan(o); if (p && !(await works(p))) p = null; } catch { p = null; } finally { starting = false; } if (!p) return fast0(opts);
    job = p; run = null; let r, died = false; try { r = await fast0(o); } finally { died = !!run?.died; job = null; run?.close(); run = null; }
    return r?.error && died && !r.cancelled ? fast0(opts) : r;   // the encoder gave up half way: once more, the base editor's way
  };
  // … and nobody is told about the first try
  const told0 = reportExportJob; reportExportJob = async function (id, body, ...a) { if (run?.died && body?.status === "failed") return; return told0(id, body, ...a); }; const alert0 = window.alert; window.alert = function (m) { if (!run?.died) alert0.call(window, m); };
  function same(id) { const crf = PROFILES[id], p = encodeProfiles.profiles[id]; if (!crf || !p || !new RegExp(`CRF ${crf}\\b`, "i").test(p.summary || "")) return null; const kb = +(/AAC (\d+)k/i.exec(p.summary) || [])[1] || 320; return { preset: "custom", container: "mp4", width: null, height: null, video: { codec: "h264", rate: "crf", crf, keyint: .5 }, audio: { codec: "aac", bitrate: kb, sampleRate: 48000, channels: 2 } }; }
  NQ.fastPlan = plan;
})();

/* How an agent looks at a video quickly: the moments that matter (a new page, a click, every now and then a picture in between) on one
   or two sheets, with the times written down. Pictures of the recording come straight from the file, so no page has to draw them. */
"use strict";
const { execFile } = require("child_process"), fs = require("fs");
const run = (args, input) => new Promise((ok, no) => { const p = execFile("ffmpeg", ["-v", "error", "-nostdin", ...args], { windowsHide: true, encoding: "buffer", maxBuffer: 1 << 27 }, (e, o, s) => e ? no(new Error(String(s).slice(-300) || e.message)) : ok(o)); if (input) p.stdin.end(input); });
const FONT = ["C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"].find((f) => fs.existsSync(f));
const label = (t, w) => FONT ? `,drawtext=fontfile='${FONT.replace(":", "\\:")}':text='${(+t).toFixed(1)} s':fontsize=${Math.round(w / 22)}:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=${Math.round(w / 90)}:x=${Math.round(w / 60)}:y=${Math.round(w / 60)}` : "";
/** list: [{ file, at (seconds of the file), t (shown), box? }] → one JPEG, row by row. */
async function sheet(list, { cols = 3, w = 640, ratio = 9 / 16 } = {}) {
  const h = Math.round(w * ratio / 2) * 2, cells = new Array(list.length); let k = 0;
  const one = async () => { while (k < list.length) { const i = k++, q = list[i]; cells[i] = q.pic ? await run(["-f", "image2pipe", "-i", "-", "-vf", `scale=${w}:${h}:force_original_aspect_ratio=decrease:flags=area,pad=${w}:${h}:-1:-1:0x15171b${label(q.t, w)}`, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], q.pic) : await run(["-ss", Math.max(0, q.at).toFixed(3), "-i", q.file, "-map", "0:v:0", "-frames:v", "1", "-vf", `scale=${w}:${h}:force_original_aspect_ratio=decrease:flags=area,pad=${w}:${h}:-1:-1:0x15171b${label(q.t, w)}`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]); } };
  await Promise.all([one(), one(), one(), one()]); const size = w * h * 3, n = Math.ceil(list.length / cols) * cols, dark = Buffer.alloc(size, 0); const all = Buffer.concat(Array.from({ length: n }, (_, i) => cells[i]?.length === size ? cells[i] : dark));
  return run(["-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${w}x${h}`, "-r", "1", "-i", "-", "-vf", `tile=${cols}x${n / cols}:padding=4:color=0x000000`, "-frames:v", "1", "-pix_fmt", "yuvj420p", "-q:v", "4", "-f", "mjpeg", "-"], all);
}
/** Which moments to show: after every new page, just before every click, and one at least every `gap` seconds. */
function moments(seen, a, b, max) {
  const out = [], add = (t, w) => { if (t >= a && t <= b && !out.some((q) => Math.abs(q.t - t) < .7)) out.push({ t: +t.toFixed(2), w }); }; add(a + .1, 3); for (const t of seen.pages) add(Math.min(b - .05, t + .7), 3); for (const c of seen.clicks) add(Math.max(a, c.t - .1), c.sure ? 2 : 1);
  const gap = Math.max(6, (b - a) / max); let s = out.sort((p, q) => p.t - q.t); for (let i = 0; i < s.length; i++) { const next = s[i + 1]?.t ?? b, n = Math.floor((next - s[i].t) / gap); for (let k = 1; k <= n; k++) if (next - s[i].t - k * gap > 2) out.push({ t: +(s[i].t + k * gap).toFixed(2), w: 2 }); }
  while (out.length > max) { let worst = 0, val = 1e9; out.sort((p, q) => p.t - q.t); for (let i = 1; i < out.length; i++) { const v = (out[i].t - out[i - 1].t) * out[i].w; if (v < val) { val = v; worst = i; } } out.splice(worst, 1); } return out.sort((p, q) => p.t - q.t);
}
const image = (buf) => ({ type: "image", data: buf.toString("base64"), mimeType: "image/jpeg" });
module.exports = { sheet, moments, image };

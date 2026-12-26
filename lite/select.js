/* Text that gets selected in the video, like with the mouse in a text field: a text cursor pulls the selection along line by line,
   or a line is drawn under the words. A character can do it (buddy.js): it walks along, folds its arms and goes, the text stays
   selected. Here is only the reckoning: which lines of text there are, and what happens when. Preview, export and the agents share it.
   The drawing and the buttons are in select-ui.js. */
"use strict";
(function (root) {
  const lim = (v, a, b) => Math.min(b, Math.max(a, v)), r3 = (v) => +(+v).toFixed(3), r5 = (v) => +(+v).toFixed(5), hex = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
  const LOOKS = { select: "Selected", line: "Line", both: "Both", marker: "Marker" }, SIDES = { auto: "Best place", below: "Below", above: "Above" }, BLUE = "#3b9dff", ENDS = { fold: "Folds its arms", wave: "Waves" };
  /** One of the user's own characters (figure.js): a whole person, larger and calmer than the icons. */
  const isFig = (who) => typeof who === "string" && who.startsWith("f:");
  const colorOf = (s) => hex(s?.color) ? s.color : s?.look === "marker" ? "#ffc53d" : BLUE;

  /** Only what is known, in its limits. rows: [x, y, w, h] as parts of the clip's box, from its top left corner. */
  function clean(s) {
    s = s && typeof s === "object" ? s : {}; const o = { look: LOOKS[s.look] ? s.look : "select", zoom: r3(lim(+(s.zoom ?? 1.2) || 1, 1, 2.5)) };
    if (hex(s.color)) o.color = s.color.toLowerCase(); if (s.time != null && +s.time > 0) o.time = r3(lim(+s.time, .2, 20)); if (s.cursor === false) o.cursor = false; if (s.sound === false) o.sound = false; if (s.dark === true) o.dark = true;
    if (typeof s.who === "string" && s.who) o.who = s.who.slice(0, 80); if (o.who) { if (s.face != null && !isFig(o.who)) o.face = !!s.face; if (s.end === "wave" && isFig(o.who)) o.end = "wave"; if (s.size != null && +s.size > 0) o.size = Math.round(lim(+s.size, 60, 700)); if (SIDES[s.side] && s.side !== "auto") o.side = s.side; }
    const rows = (Array.isArray(s.rows) ? s.rows : []).filter((r) => Array.isArray(r) && r.length === 4 && r.every((v) => Number.isFinite(+v)) && r[2] > 0 && r[3] > 0).slice(0, 40).map((r) => r.map(r5)); if (rows.length) o.rows = rows; if (Array.isArray(s.at) && s.at.length === 4) o.at = s.at.map((v) => Math.round(+v || 0)); return o;
  }

  /** What happens when: seconds from the start of the clip. U = 1 for a 1080 frame. rows in px of the frame, from its middle. */
  function plan(c, W, H) {
    const s = c.props.sel || {}, U = Math.min(W, H) / 1080, i = c.props.shapes?.[0] || { w: 400, h: 60 }, k = +c.props.scale || 1, bw = i.w * k, bh = i.h * k, X = +c.props.x || 0, Y = +c.props.y || 0;
    const rows = (s.rows?.length ? s.rows : [[0, 0, 1, 1]]).map(([x, y, w, h]) => ({ x: X - bw / 2 + x * bw, y: Y - bh / 2 + y * bh, w: w * bw, h: h * bh })), L = Math.min(...rows.map((r) => r.x)), R = Math.max(...rows.map((r) => r.x + r.w)), T = rows[0].y, B = Math.max(...rows.map((r) => r.y + r.h)), rh = rows.reduce((a, r) => a + r.h, 0) / rows.length;
    const D = c.duration, who = s.who || "", fig = isFig(who), room0 = Math.max(H / 2 - B, H / 2 + T) / 1.07 - 4 * U, h = who ? (s.size ? s.size * U : fig ? Math.max(170 * U, Math.min(lim(rh * 4.4, 300 * U, 380 * U), room0)) : lim(rh * 3.3, 160 * U, 260 * U)) : 0, wide = who ? R - L : rows.reduce((a, r) => a + r.w, 0), hop = who ? 0 : Math.max(0, rows.length - 1) * .1;
    let lead = fig ? 1 : who ? .75 : s.cursor === false ? .12 : .5, draw = s.time || (fig ? lim(wide / (h * 1.35), 1.1, 4.6) : who ? lim(wide / (h * 3.3), 1, 4.2) : lim(wide / (1150 * U), .55, 3.4)) + hop, stand = fig ? (s.end === "wave" ? 1.9 : 1.6) : who ? 1.15 : 0, go = who ? .42 : 0; const all = lead + draw + stand + go, room = D - .12; if (all > room) { const f = Math.max(.08, room / all); lead *= f; draw *= f; stand *= f; go *= f; }
    return { rows, L, R, T, B, rh, U, who, h, lead: r3(lead), draw: r3(draw), done: r3(lead + draw), off: r3(lead + draw + stand), gone: r3(lead + draw + stand + go), D };
  }
  /** How far the selection is at a: 0 to 1 over all lines, starting and stopping softly. */
  const soft = (k) => { k = lim(k, 0, 1); const e = .16, v = 1 / (1 - e); return k < e ? v * k * k / (2 * e) : k > 1 - e ? 1 - v * (1 - k) * (1 - k) / (2 * e) : v * (k - e / 2); };   // even speed, eased at both ends: a hand, not a machine
  /** Every line: how much of it is selected (0 to 1), and where the cursor is. */
  function state(P, a) {
    const q = soft((a - P.lead) / Math.max(.01, P.draw)); if (P.who) { const x = P.L + (P.R - P.L) * q; return { q, x, on: P.rows.map((r) => lim((x - r.x) / r.w, 0, 1)), row: 0 }; }
    const all = P.rows.reduce((n, r) => n + r.w, 0); let left = q * all, row = P.rows.length - 1, x = 0, found = false; const on = P.rows.map((r, i) => { const k = lim(left / r.w, 0, 1); left -= r.w; if (!found && (k < 1 || i === P.rows.length - 1)) { found = true; row = i; x = r.x + r.w * k; } return k; }); return { q, x, on, row };
  }
  /** The sounds: a soft swish while it is drawn, a small pop when the character goes. */
  function cues(c, W, H) { const s = c.props.sel; if (!s || s.sound === false) return []; const P = plan(c, W, H), l = [{ t: r3(P.lead), name: s.look === "select" ? "swipe" : "swoosh-airy", vol: s.look === "select" ? .16 : .2 }]; if (P.who) l.push({ t: r3(P.off + .12), name: "pop-low", vol: .22 }); return l.filter((q) => q.t < c.duration - .05); }

  /** The small zoom that belongs to it: everything it needs stays in view, and the left side of the screen as well when that is possible. */
  function camera(c, W, H) {
    const s = c.props?.sel; if (!s || !(+s.zoom > 1.01)) return null; const P = plan(c, W, H), z = lim(+s.zoom, 1, 2.5), m = 26 * P.U, tall = isFig(P.who) ? 1.07 : 1.16; let l = P.L - m, r = P.R + m, t = P.T - m, b = P.B + m; if (P.who) { if (above(P, s, H)) t = P.T - P.h * 1.12 - m; else b = P.B + P.h * tall + m; }
    const k = Math.max(1, Math.min(z, W / Math.max(1, r - l), H / Math.max(1, b - t))), vw = W / k, vh = H / k; if (k < 1.01) return null; let x = -W / 2 + vw / 2; if (r > x + vw / 2) x = Math.min(r - vw / 2, l + vw / 2); const y = lim((t + b) / 2, -H / 2 + vh / 2, H / 2 - vh / 2);
    return { scale: k, x: lim(x, -W / 2 + vw / 2, W / 2 - vw / 2), y, in: Math.min(.7, P.lead + .1), out: .55 };
  }
  /** Does the character stand on top of the text? Only when there is no room below it. */
  const above = (P, s, H) => s.side === "above" || s.side !== "below" && P.B + P.h * (isFig(P.who) ? 1.06 : 1.2) > H / 2 && P.T - P.h * (isFig(P.who) ? 1.02 : 1.1) > -H / 2;

  /* ── which lines of text there are ── */
  /** px = grey values (one byte each) of a part of the picture, box = [x0, y0, x1, y1] the part that was drawn, the rest is margin.
      Gives { rows: [[x, y, w, h] in px of that part], dark }. No text found: no rows. */
  function rowsOf(px, w, h, box) {
    const [X0, Y0, X1, Y1] = box.map(Math.round), x0 = lim(X0, 0, w - 1), x1 = lim(X1, x0 + 1, w), y0 = lim(Y0, 0, h - 1), y1 = lim(Y1, y0 + 1, h), hist = new Float64Array(32); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) hist[px[y * w + x] >> 3]++;
    let top = 0; for (let i = 0; i < 32; i++) if (hist[i] + (hist[i - 1] || 0) / 2 + (hist[i + 1] || 0) / 2 > hist[top] + (hist[top - 1] || 0) / 2 + (hist[top + 1] || 0) / 2) top = i; let n = 0, sum = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = px[y * w + x]; if (Math.abs((v >> 3) - top) < 2) { sum += v; n++; } }
    const bg = n ? sum / n : 255, dark = bg < 118; let far = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) far = Math.max(far, Math.abs(px[y * w + x] - bg)); if (far < 24) return { rows: [], dark }; const min = Math.max(20, far * .3), ink = (x, y) => Math.abs(px[y * w + x] - bg) > min;
    // a border of a field or a card runs through (nearly) all of the height or the width: that is no text
    const cols = new Uint8Array(w), H2 = y1 - y0; for (let x = x0; x < x1; x++) { let k = 0; for (let y = y0; y < y1; y++) if (ink(x, y)) k++; if (H2 > 14 && k > H2 * .86) cols[x] = 1; }
    const has = new Float64Array(h); for (let y = 0; y < h; y++) { let k = 0; for (let x = x0; x < x1; x++) if (!cols[x] && ink(x, y)) k++; has[y] = k > (x1 - x0) * .9 ? 0 : k; }
    const raw = []; for (let y = 0, a = -1; y <= h; y++) { const on = y < h && has[y] >= 1; if (on && a < 0) a = y; if (!on && a >= 0) { raw.push([a, y]); a = -1; } } if (!raw.length) return { rows: [], dark };
    // the dot of an i, a comma below: small pieces belong to the line next to them
    const big = Math.max(...raw.map(([a, b]) => b - a)), lines = []; for (const [a, b] of raw) { const p = lines[lines.length - 1]; if (p && a - p[1] <= Math.max(1, big * .16) && (b - a < big * .4 || p[1] - p[0] < big * .4)) p[1] = b; else lines.push([a, b]); }
    const tall = lines.map(([a, b]) => b - a).sort((a, b) => a - b), mid = tall[Math.floor(tall.length * .6)] || big, rows = []; for (const [a, b] of lines) {
      if (b - a < Math.max(4, mid * .32) || (a + b) / 2 < Y0 || (a + b) / 2 > Y1) continue; const col = (x) => { for (let y = a; y < b; y++) if (ink(x, y)) return true; return false; }; let l = x0, r = x1 - 1; while (l < x1 && (cols[l] || !col(l))) l++; while (r > l && (cols[r] || !col(r))) r--; if (r - l < 3) continue;
      if (l === x0) while (l > 0 && x0 - l < (b - a) * 1.6 && col(l - 1)) l--; if (r === x1 - 1) while (r < w - 1 && r - x1 < (b - a) * 1.6 && col(r + 1)) r++; rows.push([l, a, r - l + 1, b - a]);   // a letter was cut by the box: take all of it
    }
    if (!rows.length) return { rows, dark }; const hs = rows.map((r) => r[3]).sort((a, b) => a - b), line = hs[Math.floor(hs.length / 2)], gaps = rows.slice(1).map((r, i) => r[1] + r[3] / 2 - rows[i][1] - rows[i][3] / 2).sort((a, b) => a - b), step = gaps.length ? Math.min(gaps[0] * 1.12, line * 2.1) : line * 1.55;
    // like a real selection: a little higher than the letters, and lines that follow each other touch
    const out = rows.map(([x, y, a, b]) => { const e = Math.max(b * 1.24, Math.min(step, b * 1.75)), pad = line * .13; return [x - pad, y + b / 2 - e / 2, a + 2 * pad, e]; }); for (let i = 1; i < out.length; i++) { const p = out[i - 1], q = out[i], g = q[1] - p[1] - p[3]; if (g < 0 || g < line * .5) { const m = (p[1] + p[3] + q[1]) / 2; p[3] = m - p[1]; q[3] = q[1] + q[3] - m; q[1] = m; } } return { rows: out, dark };
  }
  /** The lines that were found, written as the clip keeps them: its box is all of them together. place: px of that part → px from the middle of the frame. */
  function fit(found, place) {
    if (!found.rows.length) return null; const q = found.rows.map(([x, y, w, h]) => { const a = place(x, y), b = place(x + w, y + h); return [a[0], a[1], b[0] - a[0], b[1] - a[1]]; }), l = Math.min(...q.map((r) => r[0])), t = Math.min(...q.map((r) => r[1])), w = Math.max(...q.map((r) => r[0] + r[2])) - l, h = Math.max(...q.map((r) => r[1] + r[3])) - t; if (!(w > 3 && h > 3)) return null;
    return { x: Math.round(l + w / 2), y: Math.round(t + h / 2), w: Math.round(w), h: Math.round(h), rows: q.map((r) => [(r[0] - l) / w, (r[1] - t) / h, r[2] / w, r[3] / h].map(r5)), dark: found.dark };
  }
  const api = { LOOKS, SIDES, ENDS, isFig, BLUE, colorOf, clean, plan, state, cues, camera, above, rowsOf, fit }; if (typeof module !== "undefined") module.exports = api; else root.NuqtaSelect = api;
})(typeof window === "undefined" ? globalThis : window);

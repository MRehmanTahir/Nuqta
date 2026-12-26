/* The little characters: a tool's icon, a picture of your own or our own dot, with a face, arms and legs. They walk, hold a marker,
   fold their arms and go. Drawn from numbers alone (no video, no files), so the preview, the export and the editor's own screen
   show the same. In a video: select.js. On the editor's screen while an agent works: crew.js. */
"use strict";
(function (root) {
  const TAU = Math.PI * 2, lim = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, pt = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
  const ARTS = { nuqta: "Nuqta", claude: "Claude", chatgpt: "ChatGPT", gemini: "Gemini", cursor: "Cursor", robot: "Robot" };
  /** The icon of an agent, from the name it gives itself. */
  const artOf = (name) => { const s = String(name || "").toLowerCase(); return /claude|anthropic/.test(s) ? "claude" : /chat ?gpt|codex|openai|\bgpt/.test(s) ? "chatgpt" : /gemini|google|antigravity/.test(s) ? "gemini" : /cursor/.test(s) ? "cursor" : "robot"; };
  const KNOT = typeof Path2D === "undefined" ? null : new Path2D("M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z");
  const RAYS = [[-91, 1], [-63, .98], [-36, .95], [-9, .96], [17, .9], [43, .97], [68, .9], [92, 1], [119, .93], [146, .97], [174, .99], [205, .94], [237, 1]];

  const ball = (g, R, a, b, c) => { const f = g.createRadialGradient(-R * .34, -R * .42, R * .08, 0, 0, R * 1.04); f.addColorStop(0, a); f.addColorStop(.55, b); f.addColorStop(1, c); return f; };
  const disc = (g, R, fill) => { g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fillStyle = fill; g.fill(); };
  /** The body, its middle at 0,0. Gives back where the face goes: [size, y, light eyes]. */
  function body(g, R, art, img) {
    if (img) {
      const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height; if (w && h) {
        if (img.nqClear) { const k = 2.1 * R / Math.max(w, h); g.save(); g.shadowColor = "rgba(0,0,0,.28)"; g.shadowBlur = R * .16; g.shadowOffsetY = R * .06; g.drawImage(img, -w * k / 2, -h * k / 2, w * k, h * k); g.restore(); return [.92, .12, false]; }
        disc(g, R, "#ffffff"); g.save(); g.beginPath(); g.arc(0, 0, R * .92, 0, TAU); g.clip(); const k = 1.84 * R / Math.min(w, h); g.drawImage(img, -w * k / 2, -h * k * (h > w ? .42 : .5), w * k, h * k); g.restore(); return [.92, .12, false];   // a tall photo: the head is in its upper half
      }
    }
    if (art === "claude") {
      const ray = (dx, dy, col, wide) => { g.strokeStyle = col; g.lineCap = "round"; g.lineWidth = R * wide; g.beginPath(); for (const [a, l] of RAYS) { const r = a * Math.PI / 180, q = l * R * 1.12 - R * .1; g.moveTo(dx, dy); g.lineTo(Math.cos(r) * q + dx, Math.sin(r) * q + dy); } g.stroke(); };
      ray(R * .02, R * .05, "#b34a30", .23); ray(0, 0, "#df6d4e", .22); ray(-R * .012, -R * .03, "#ee8767", .1); disc(g, R * .56, ball(g, R * .56, "#ee8a6b", "#e27152", "#dc6a4a")); return [.92, .02, false];
    }
    if (art === "gemini") {
      const Q = R * 1.18, c = Q * .34, f = g.createLinearGradient(-Q, Q * .5, Q, -Q * .5); f.addColorStop(0, "#4a8bff"); f.addColorStop(.5, "#8f7bff"); f.addColorStop(1, "#e07ab8"); g.beginPath(); g.moveTo(0, -Q); g.quadraticCurveTo(c * .75, -c * .95, Q, 0); g.quadraticCurveTo(c * .75, c * .95, 0, Q); g.quadraticCurveTo(-c * .75, c * .95, -Q, 0); g.quadraticCurveTo(-c * .75, -c * .95, 0, -Q); g.closePath();
      g.lineJoin = "round"; g.lineWidth = R * .3; g.strokeStyle = f; g.stroke(); g.fillStyle = f; g.fill(); return [.86, 0, true];
    }
    if (art === "cursor") {
      const hex = (r) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); }; hex(R * .94); g.lineJoin = "round"; g.lineWidth = R * .2; g.strokeStyle = g.fillStyle = "#26272c"; g.stroke(); g.fill();
      g.save(); hex(R * .94); g.clip(); g.fillStyle = "#3a3c44"; g.beginPath(); g.moveTo(-R, -R * .47); g.lineTo(0, -R); g.lineTo(R, -R * .47); g.lineTo(0, 0); g.fill(); g.fillStyle = "#1a1b1f"; g.beginPath(); g.moveTo(R, -R * .47); g.lineTo(0, 0); g.lineTo(0, R); g.lineTo(R, R * .6); g.fill(); g.restore(); return [.9, .16, true];
    }
    if (art === "robot") {
      g.strokeStyle = "#3f4a63"; g.lineWidth = R * .1; g.lineCap = "round"; g.beginPath(); g.moveTo(0, -R * .75); g.lineTo(0, -R * 1.12); g.stroke(); g.save(); g.translate(0, -R * 1.16); disc(g, R * .15, "#ffc53d"); g.restore();
      g.fillStyle = "#4c5a7a"; for (const s of [-1, 1]) { g.beginPath(); g.roundRect(s * R * .98 - R * .12, -R * .28, R * .24, R * .5, R * .1); g.fill(); } g.fillStyle = ball(g, R * 1.2, "#a9c2ff", "#7d9cf0", "#5f7dd6"); g.beginPath(); g.roundRect(-R * .95, -R * .82, R * 1.9, R * 1.7, R * .46); g.fill();
      g.fillStyle = "#1d2436"; g.beginPath(); g.roundRect(-R * .7, -R * .5, R * 1.4, R * .98, R * .32); g.fill(); return [.92, -.02, true];
    }
    if (art === "chatgpt" && KNOT) {   // the sign itself is the body, as large as it goes, on a white edge so it also shows on dark pictures; the face sits in its middle
      const k = R * 2.3 / 24; g.save(); g.scale(k, k); g.translate(-12, -12); g.lineJoin = "round"; g.save(); g.shadowColor = "rgba(10,14,30,.34)"; g.shadowBlur = R * .16; g.shadowOffsetY = R * .05; g.lineWidth = 2.7; g.strokeStyle = g.fillStyle = "#ffffff"; g.stroke(KNOT); g.restore(); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(12, 12, 10.2, 0, TAU); g.fill(); g.fillStyle = "#0d0d0d"; g.fill(KNOT); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(12, 12, 5.7, 0, TAU); g.fill(); g.restore(); return [.8, .02, false];
    }
    disc(g, R, ball(g, R, "#ffe597", "#ffc93f", "#e9a213")); return [1, 0, false];
  }
  /** Eyes and mouth. joy 0 to 1: the eyes close to a smile. */
  function face(g, R, p, light) {
    const ink = light ? "#ffffff" : "#22252a", ex = R * .25, r = R * .105, joy = p.joy || 0, shut = Math.max(p.blink || 0, joy > .5 ? 1 : 0), lx = (p.look || 0) * R * .05; g.lineCap = "round";
    if (!light) { g.fillStyle = "rgba(255,120,110,.3)"; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * R * .43 + lx, R * .16, R * .1, R * .065, 0, 0, TAU); g.fill(); } }
    for (const s of [-1, 1]) {
      const x = s * ex + lx; if (joy > .5) { g.strokeStyle = ink; g.lineWidth = R * .07; g.beginPath(); g.arc(x, R * .015, R * .1, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); continue; }
      g.fillStyle = ink; g.beginPath(); g.ellipse(x, -R * .04, r, Math.max(R * .02, r * 1.28 * (1 - shut)), 0, 0, TAU); g.fill(); if (shut < .5) { g.fillStyle = light ? "#20242e" : "#ffffff"; g.beginPath(); g.arc(x + lx * .6 + R * .03, -R * .08, R * .036, 0, TAU); g.fill(); }
    }
    const w = R * (.13 + joy * .06), y = R * .15, d = R * (.13 + joy * .1); g.beginPath(); g.moveTo(-w + lx, y); g.quadraticCurveTo(lx, y + R * .025, w + lx, y); g.quadraticCurveTo(w * .9 + lx, y + d * 1.5, lx, y + d * 1.5); g.quadraticCurveTo(-w * .9 + lx, y + d * 1.5, -w + lx, y); g.closePath(); g.fillStyle = light ? "#ffffff" : "#5a1f1c"; g.fill();
    if (!light) { g.save(); g.clip(); g.fillStyle = "#f0797c"; g.beginPath(); g.ellipse(lx, y + d * 1.45, w * .62, d * .62, 0, 0, TAU); g.fill(); g.restore(); }
  }
  const EDGE = "#2b303c";   // a thin dark line round light arms: they stay clear in front of a white logo
  /** An arm or a leg: a soft dark tube through three points. */
  function limb(g, a, b, c, w, col, edge) { g.lineCap = "round"; g.lineJoin = "round"; const go = () => { g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(b[0], b[1], c[0], c[1]); g.stroke(); }; if (edge) { g.strokeStyle = EDGE; g.lineWidth = w * 1.42; go(); } g.strokeStyle = col; g.lineWidth = w; go(); g.save(); g.translate(-w * .16, -w * .1); g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = w * .26; go(); g.restore(); }
  /** A marker with its tip at 0,0, lying along +y. */
  function marker(g, L, col) {
    const w = L * .27; g.fillStyle = col; g.beginPath(); g.roundRect(-w * .17, 0, w * .34, L * .16, w * .14); g.fill(); g.fillStyle = "#f3f6fb"; g.beginPath(); g.moveTo(-w * .26, L * .1); g.lineTo(w * .26, L * .1); g.lineTo(w * .46, L * .25); g.lineTo(-w * .46, L * .25); g.fill();
    g.fillStyle = col; g.beginPath(); g.roundRect(-w / 2, L * .24, w, L * .62, w * .16); g.fill(); g.fillStyle = "rgba(255,255,255,.28)"; g.fillRect(-w * .28, L * .27, w * .16, L * .55); g.fillStyle = "#f3f6fb"; g.beginPath(); g.roundRect(-w / 2, L * .82, w, L * .12, w * .12); g.fill();
  }
  /** A magnifying glass, its middle at 0,0. */
  function glass(g, L) { const r = L * .34; g.fillStyle = "rgba(170,215,255,.38)"; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.strokeStyle = "#2b2f36"; g.lineWidth = L * .09; g.stroke(); g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = L * .05; g.beginPath(); g.arc(0, 0, r * .66, Math.PI * 1.08, Math.PI * 1.42); g.stroke(); }

  /** Draw one. x, y = the ground between its feet; h = its height. phase = steps taken (one = both legs), walk 0 to 1 = how much it walks,
      dir 1 or -1. hand = [x, y] where the tip of the tool is. fold, hip, wave 0 to 1 = what the arms do instead. dark = the picture behind is dark: light arms and legs. */
  function draw(g, p) {
    const h = p.h, k = p.scale ?? 1; if (!(h > 0) || k <= .004 || (p.alpha ?? 1) <= .003) return; const R = h * .3, leg = h * .35, w = p.walk || 0, d = p.dir || 1, ph = p.phase || 0, bob = Math.abs(Math.sin(ph * TAU)) * .035 * h * w, sq = p.squash || 0, lw = h * .058, ink = p.dark ? "#dfe4ee" : "#24272c", shoe = p.dark ? "#f6f8fc" : "#1d2024";
    g.save(); g.translate(p.x, p.y); g.globalAlpha *= p.alpha ?? 1; g.scale(k, k);
    if (p.shadow !== false) { const sw = h * .27 * (1 - (p.air || 0) * .5); g.save(); g.translate(0, (p.fall || 0) + h * .012); g.scale(1, .2); const f = g.createRadialGradient(0, 0, 0, 0, 0, sw); f.addColorStop(0, `rgba(10,14,30,${.34 * (1 - (p.air || 0) * .6)})`); f.addColorStop(1, "rgba(10,14,30,0)"); g.fillStyle = f; g.beginPath(); g.arc(0, 0, sw, 0, TAU); g.fill(); g.restore(); }
    g.scale(1 + sq * .5, 1 - sq); const cy = -(leg + R * .74) - bob, lean = (p.lean || 0) * d;
    const S = h * .115 * (p.stride || 1), foot = (i) => { const f = ((ph + i * .5) % 1 + 1) % 1; let x, y = 0; if (f < .5) x = S * (1 - 4 * f); else { const u = (f - .5) * 2; x = -S * Math.cos(Math.PI * u); y = -Math.sin(Math.PI * u) * h * .085; } return [mix((i ? 1 : -1) * h * .085, x * d, w), y * w]; };
    for (const i of [0, 1]) { const F = foot(i), H = [(i ? 1 : -1) * h * .075 + lean * h * .2, cy + R * .6]; limb(g, H, [(H[0] + F[0]) / 2 + d * w * h * .055, (H[1] + F[1]) / 2], [F[0], F[1] - lw * .5], lw, ink); g.fillStyle = shoe; g.beginPath(); g.ellipse(F[0] + d * w * h * .012, F[1] - h * .018, h * .052, h * .027, 0, 0, TAU); g.fill(); }
    // arms: where each hand would be for every thing it can do, mixed
    const cx = lean * h * .28, sh = (s) => [cx + s * R * mix(.74, .82, p.fold || 0), cy + R * mix(.2, .36, p.fold || 0)], fold = p.fold || 0, hip = p.hip || 0, wave = p.wave || 0, tool = p.hand && (p.tool || "marker") !== "none", L = tool ? h * (p.long || .34) : 0;
    const swing = Math.sin(ph * TAU) * w; let hl = [cx - R * (1.0 + swing * .25 * d), cy + R * .72], el = [cx - R * 1.22, cy + R * .42], hr = [cx + R * (1.02 - swing * .25 * d), cy + R * .72], er = [cx + R * 1.24, cy + R * .42], tipA = 0;
    if (p.hand) { const tx = p.hand[0] - p.x, ty = p.hand[1] - p.y, over = ty < cy, a = p.toolAngle ?? (over ? .3 : Math.PI - .42), to = [tx - Math.sin(a) * L * .78, ty + Math.cos(a) * L * .78]; tipA = a; hr = pt(hr, to, p.reach ?? 1); er = pt(er, over ? [Math.max(sh(1)[0], to[0]) + R * .12, sh(1)[1] + R * .12] : [sh(1)[0] + R * .5, sh(1)[1] + R * .1], p.reach ?? 1); }
    const both = (k2, l, le, r, re) => { hl = pt(hl, l, k2); el = pt(el, le, k2); hr = pt(hr, r, k2); er = pt(er, re, k2); };
    if (hip) both(hip, [cx - R * .74, cy + R * .66], [cx - R * 1.5, cy + R * .5], [cx + R * .74, cy + R * .66], [cx + R * 1.5, cy + R * .5]); if (fold) both(fold, [cx + R * .44, cy + R * .7], [cx - R * 1.12, cy + R * 1.06], [cx - R * .46, cy + R * .84], [cx + R * 1.14, cy + R * 1.02]);
    if (wave) { const q = Math.sin((p.t || 0) * 13) * .16; hr = pt(hr, [cx + R * (1.3 + q), cy - R * .72], wave); er = pt(er, [cx + R * 1.45, cy + R * .1], wave); }
    const front = fold > .5, arm = (s, H, E) => { limb(g, sh(s), E, H, lw * .92, ink, p.dark); g.fillStyle = p.dark ? shoe : ink; g.beginPath(); g.arc(H[0], H[1], lw * .72, 0, TAU); if (p.dark) { g.strokeStyle = EDGE; g.lineWidth = lw * .4; g.stroke(); } g.fill(); };
    if (!front) arm(-1, hl, el); g.save(); g.translate(cx, cy); g.rotate(lean * .35 + Math.sin(ph * TAU) * .035 * w); if (p.dark && p.art === "cursor" && !p.img) { g.save(); g.shadowColor = "rgba(255,255,255,.55)"; g.shadowBlur = R * .12; body(g, R, p.art); g.restore(); } const [fs, fy, light] = body(g, R, p.art, p.img); if (p.face !== false) { g.translate(0, fy * R); face(g, R * fs, p, light); } g.restore(); if (front) { arm(1, hr, er); arm(-1, hl, el); }
    if (tool && (p.toolA ?? 1) > .01) { g.save(); g.globalAlpha *= p.toolA ?? 1; if (p.tool === "glass") { g.translate(hr[0] + R * .34, hr[1] - R * .42); g.strokeStyle = "#2b2f36"; g.lineWidth = h * .04; g.lineCap = "round"; g.beginPath(); g.moveTo(-R * .34, R * .42); g.lineTo(-R * .12, R * .16); g.stroke(); glass(g, h * .32); } else { g.translate(hr[0] + Math.sin(tipA) * L * .78, hr[1] - Math.cos(tipA) * L * .78); g.rotate(tipA); marker(g, L, p.color || "#3b5bff"); } g.restore(); }
    if (!front) arm(1, hr, er); g.restore();
  }
  /** Eyes shut for a moment, every few seconds. */
  const blink = (t) => { const f = (t + .6) % 2.9; return f < .15 ? Math.sin(f / .15 * Math.PI) : 0; };
  const api = { ARTS, artOf, draw, blink, body, face }; if (typeof module !== "undefined") module.exports = api; else root.NuqtaBuddy = api;
})(typeof window === "undefined" ? globalThis : window);

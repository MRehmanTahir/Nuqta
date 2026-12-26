/* Characters made from pictures of a person: 8 poses were cut into parts (body with head, thighs, shins, shoes, arms). Here they walk,
   reach up with a finger, stop, turn round to the viewer, fold their arms or wave. The head is one part and is never changed.
   The parts and their joints lie in data/cast/<id>/ (parts.png, cast.json). Drawn from numbers alone, so preview and export are the same. */
"use strict";
(function (root) {
  const TAU = Math.PI * 2, RAD = Math.PI / 180, lim = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ease = (k) => (k = lim(k, 0, 1), k * k * (3 - 2 * k)), ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), rot = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  /** What never changes for one character, worked out once. */
  function rig(c) {
    if (c.rig) return c.rig; const J = c.joints, heel = J.heel, ball = J.ball, sole = ang(heel, ball), foot = (p) => { const [x, y] = rot([p[0] - J.ankle[0], p[1] - J.ankle[1]], -sole); return [x, y]; }, H = foot(heel), B = foot(ball), L1 = len(J.hip, J.knee), L2 = len(J.knee, J.ankle);
    return c.rig = { J, L1, L2, H, B: [B[0] * .72, B[1]], up: H[1], sole, stand: L1 + L2 + H[1] - 1.2, thigh: ang(J.hip, J.knee), shin: ang(J.knee, J.ankle), un: ang(J.sh, J.el), fn: ang(J.el, J.wr), fr: ang(J.EL, J.TIP), A1: len(J.sh, J.el), A2: len(J.EL, J.TIP) };
  }
  /** Where the ankle of one foot is, with the hip above 0: [x, height over the ground, toe up (degrees)]. p = 0 the heel lands, .58 the toe leaves. On the ground it never slides. */
  function step(R, p, S) {
    p = ((p % 1) + 1) % 1; const off = .58, x0 = 1.2 * S, flat = (q) => x0 - 4 * S * q, roll = (P, x, a) => { const [u, v] = rot([-P[0], -P[1]], -a * RAD); return [x + P[0] + u, -v, a]; };   // the foot turns round its heel or its ball
    const ground = (q) => q < .1 ? roll(R.H, flat(q), 21 * (1 - ease(q / .1))) : q > .3 ? roll(R.B, flat(q), -50 * Math.pow((q - .3) / (off - .3), 1.7)) : [flat(q), R.up, 0];
    if (p <= off) return ground(p); const u = (p - off) / (1 - off), a = ground(off), b = roll(R.H, x0, 21), k = u * u * (3 - 2 * u) * .75 + u * .25; return [mix(a[0], b[0], k), mix(a[1], b[1], ease(u)) + Math.sin(Math.PI * Math.pow(u, .85)) * 15, u < .45 ? mix(a[2], -14, ease(u / .45)) : mix(-14, 21, ease((u - .45) / .55))];
  }
  /** Two bones from a to b: the angles of both. side 1 or -1 = where the joint bends to. */
  function bones(a, b, l1, l2, side) { const d = lim(len(a, b), Math.abs(l1 - l2) + 1, l1 + l2 - .01), q = ang(a, b); return [q - side * Math.acos(lim((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), q + side * Math.acos(lim((l2 * l2 + d * d - l1 * l1) / (2 * l2 * d), -1, 1))]; }

  /** Draw it. x, y = the ground below it, h = its height, img = parts.png. phase = steps taken (one = both legs), walk 0 to 1.
      hand = [x, y] where its finger is, reach 0 to 1. turn 0 to 1 = a small hop, and it looks at the viewer, end = "fold" or "wave", t = time for the small movements. */
  function draw(g, c, img, p) {
    const h = p.h, k = p.scale ?? 1; if (!(h > 0) || k <= .004 || (p.alpha ?? 1) <= .003 || !img) return; const R = rig(c), J = R.J, u = h / c.height, w = p.walk || 0, ph = p.phase || 0, turn = lim(p.turn || 0, 0, 1), hop = turn > .15 && turn < .85 ? Math.sin(Math.PI * (turn - .15) / .7) : 0, sq = p.squash || 0, air = Math.max(p.air || 0, hop * .7);
    g.save(); g.translate(p.x, p.y); g.globalAlpha *= p.alpha ?? 1; g.scale(k * (p.dir === -1 ? -1 : 1), k); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    if (p.shadow !== false) { const sw = h * .2 * (1 - air * .45); g.save(); g.translate(h * .035, (p.fall || 0) - h * .004); g.scale(1, .17); const f = g.createRadialGradient(0, 0, 0, 0, 0, sw); f.addColorStop(0, `rgba(10,14,30,${.32 * (1 - air * .6)})`); f.addColorStop(.6, `rgba(10,14,30,${.15 * (1 - air * .6)})`); f.addColorStop(1, "rgba(10,14,30,0)"); g.fillStyle = f; g.beginPath(); g.arc(0, 0, sw, 0, TAU); g.fill(); g.restore(); }
    g.translate(0, -hop * h * .075); g.scale(1 + sq * .5, 1 - sq); g.scale(u, u);
    const put = (n, from, at, a = 0, s = 1) => { const q = c.parts[n]; g.save(); g.translate(at[0], at[1]); if (a) g.rotate(a); if (s !== 1) g.scale(s, s); g.drawImage(img, q[0], q[1], q[2], q[3], q[4] - from[0], q[5] - from[1], q[2], q[3]); g.restore(); };
    // looking at the viewer is a whole picture of its own. It comes in the middle of a small hop, with the head on exactly the same place
    const front = ease((turn - .4) / .1), side = 1 - ease((turn - .5) / .1), all = g.globalAlpha, posed = () => {
      const wave = p.end === "wave" && c.parts.p8 && c.wave, n = wave ? "8" : "7", q = c.poses[n], z = c.height / (q.ground - c.top + 1), at = [c.head - J.hip[0] - 6, 0], from = [q.head, q.ground]; g.save(); g.scale(1, 1 + .004 * Math.sin((p.t || 0) * 2.6)); g.globalAlpha = all * front; put("p" + n, from, at, 0, z);
      if (wave) put("p8arm", c.wave, [at[0] + (c.wave[0] - from[0]) * z, (c.wave[1] - from[1]) * z], Math.sin((p.t || 0) * 11.5) * 9 * RAD * ease((turn - .5) * 2), z); g.restore();
    };
    if (side <= 0) { posed(); g.restore(); return; } g.globalAlpha = all * side;
    const S = R.L1 * .82 * (p.stride || 1), near = step(R, ph, S), far = step(R, ph + .5, S), reachy = Math.min(...[[near, ph, 0], [far, ph + .5, 7]].map(([f, q, hx]) => { q = ((q % 1) + 1) % 1; const dx = f[0] + hx * .4 - hx, r = R.L1 + R.L2 - .8; return f[1] + Math.sqrt(Math.max(0, r * r - dx * dx)) + (q > .58 && q < .92 ? 30 * Math.sin(Math.PI * (q - .58) / .34) : 0); })), free = R.stand - 2, low = free - Math.log1p(Math.exp((free - reachy) / 3)) * 3, up = mix(R.stand - .15, low, w), leg = (f, hx, still, dim) => { const hip = [hx, -up], a = [mix(still, f[0], w) + hx * .4, -mix(R.up, f[1], w)], m = f[2] * w, [q1, q2] = bones(hip, a, R.L1, R.L2, 1), knee = [hip[0] + Math.cos(q1) * R.L1, hip[1] + Math.sin(q1) * R.L1], end = [knee[0] + Math.cos(q2) * R.L2, knee[1] + Math.sin(q2) * R.L2]; put("shoe" + dim, J.ankle, end, -R.sole - m * RAD); const a1 = q1 - R.thigh; let b = q2 - R.shin - a1; b = Math.atan2(Math.sin(b), Math.cos(b)); put("shin" + dim, J.knee, knee, a1 + b); for (let i = c.knees - 1; i >= 0; i--) put("knee" + i + dim, J.knee, knee, a1 + b * (i + .5) / c.knees); put("thigh" + dim, J.hip, hip, a1); };
    const tilt = mix(-1.5, (p.lean || 0) * 10 + .9 * Math.sin(2 * TAU * ph + 1), w) * RAD, on = (q) => { const [x, y] = rot([q[0] - J.hip[0], q[1] - J.hip[1]], tilt); return [x, y - up]; }, limb = (sleeve, fore, from2, turn2, A, q1, q2, s = 1) => { const e = [A[0] + Math.cos(q1) * R.A1 * s, A[1] + Math.sin(q1) * R.A1 * s]; put(fore, from2, e, q2 - turn2, s); put(sleeve, J.sh, A, q1 - R.un, s); };
    const swing = Math.cos(TAU * ph), rest = 9 * (1 - w);   // the arms go against the legs
    // the arm that points lies behind the body, so nothing ever covers the face
    { const f = swing * 25 * w - rest * .6, a = Math.PI / 2 - f * RAD, b = a - (17 + 13 * Math.max(0, swing) * w) * RAD, r = ease(p.reach ?? 0) * (p.hand ? 1 : 0); let A = on(J.SH), q1 = a, q2 = b, s = 1; if (r > 0) { A = [A[0] + 2 * r, A[1] - 7 * r]; const T = [(p.hand[0] - p.x) / u, (p.hand[1] - p.y) / u]; s = lim(len(A, T) / (R.A1 + R.A2 - .6), 1, 1.1); const [x1, x2] = bones(A, T, R.A1 * s, R.A2 * s, -1); q1 = mix(a, x1, r); q2 = mix(b, x2, r); s = mix(1, s, r); } const up2 = r > .42; limb("upR", up2 ? "foR" : "foH", up2 ? J.EL : J.el, up2 ? R.fr : R.fn, A, q1, q2, s); }
    leg(far, 7, 13, "F"); put("pelvis", J.hip, [0, -up], tilt * .5); leg(near, 0, -5, ""); put("body", J.hip, [0, -up], tilt);
    { const a = Math.PI / 2 + (swing * 26 * w + rest) * RAD, b = a - (15 + 15 * Math.max(0, -swing) * w) * RAD; limb("upN", "foN", J.el, R.fn, on(J.sh), a, b); }
    if (front > 0) posed(); g.restore();
  }
  /** How far it goes with one phase (both legs), as a part of its height: with this the feet stand still on the ground. */
  const stride = (c) => 4 * .82 * rig(c).L1 / c.height;
  const api = { draw, rig, step, bones, stride }; if (typeof module !== "undefined") module.exports = api; else root.NuqtaFigure = api;
})(typeof window === "undefined" ? globalThis : window);

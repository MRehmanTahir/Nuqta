/* The ready-made graphics: what each one holds (its words, colours and times), how large it is and which sounds it makes.
   The editor and the agents' commands both use this file; graphics.js draws them. Sizes are px on a 1080-line picture. */
"use strict";
(function (root) {
  const lim = (v, a, b) => Math.min(b, Math.max(a, v)), r3 = (v) => +(+v).toFixed(3), str = (v, n = 400) => String(v ?? "").replace(/\r/g, "").slice(0, n), num = (v, d, a, b) => v !== "" && v != null && Number.isFinite(+v) ? lim(+v, a, b) : d;
  const LOOKS = {
    navy: { name: "Navy glass", accent: "#ffc53d", tint: "#101c38", text: "#ffffff", back: "#0b1226" },
    light: { name: "Light glass", accent: "#3b6cff", tint: "#ffffff", text: "#16213d", back: "#e6ecff" },
    dark: { name: "Dark glass", accent: "#ff5a4f", tint: "#17181c", text: "#ffffff", back: "#0e0f12" },
    wine: { name: "Burgundy", accent: "#d9a74a", tint: "#3c1220", text: "#fff3e2", back: "#23090f" },
  };
  /** Every graphic: f = its own values, behind = what fills the frame behind it, dur = how long it stays, at = where it goes. */
  const KINDS = {
    title: { name: "Title", hint: "Big words, one after another", dur: 3.5, behind: "blur", at: "middle", f: { small: "", text: "Your *title* here", sub: "", card: false } },
    link: { name: "Link", hint: "The tool's link at the bottom", dur: 5, behind: "none", at: "bottom-left", f: { text: "yoursite.com", small: "Link in the description", logo: "" } },
    sponsor: { name: "Sponsor", hint: "“This video is sponsored by”", dur: 4, behind: "blur", at: "middle", f: { small: "This video is sponsored by", text: "Brand name", link: "brand.com", logo: "" } },
    steps: { name: "Steps", hint: "A list that ticks itself off", dur: 5.5, behind: "none", at: "right", f: { text: "How it works", lines: ["Open the website", "Write your prompt", "Publish it"], at: [], mark: "tick", all: false } },
    number: { name: "Number", hint: "Counts up to your number", dur: 4, behind: "blur", at: "middle", f: { before: "", value: "100", after: "%", text: "What this number means", count: 1.3, bar: null, full: 0 } },
    end: { name: "End card", hint: "Subscribe button and bell", dur: 7, behind: "color", at: "middle", f: { text: "Your channel", small: "@yourchannel", link: "Link in the description", logo: "", press: 1.9 } },
  };
  const PLACES = ["top-left", "top", "top-right", "left", "middle", "right", "bottom-left", "bottom", "bottom-right"], BEHIND = ["none", "blur", "color"], MARKS = ["tick", "number", "dot"], COLORS = ["accent", "tint", "text", "back"], hex = (v) => /^#[0-9a-f]{6}$/i.test(v || "");

  /** A graphic's settings with everything filled in; what is not understood falls back to the ready-made value. */
  function clean(g) {
    const K = KINDS[g?.kind]; if (!K) return null; const L = LOOKS[g.look] || LOOKS.navy, o = { kind: g.kind, look: LOOKS[g.look] ? g.look : "navy" };
    for (const [k, d] of Object.entries(K.f)) o[k] = Array.isArray(d) ? (Array.isArray(g[k]) ? g[k] : d) : typeof d === "boolean" ? g[k] === undefined ? d : !!g[k] : typeof d === "number" ? num(g[k], d, 0, 1e9) : g[k] == null ? d : d === null ? g[k] : str(g[k]);
    if (o.lines) { o.lines = o.lines.slice(0, 8).map((s) => str(s, 160)); o.at = times(o.lines.length, g.at); } if (o.mark && !MARKS.includes(o.mark)) o.mark = "tick"; if (o.count != null) o.count = lim(o.count, .1, 6);
    for (const k of COLORS) o[k + "C"] = hex(g[k + "C"]) ? g[k + "C"] : L[k]; if (o.kind === "number") o.bar = g.bar == null ? o.after.trim() === "%" || o.full > 0 : !!g.bar; if (o.logo) o.plate = g.plate !== false; o.behind = BEHIND.includes(g.behind) ? g.behind : K.behind; o.glass = num(g.glass, .62, 0, 1); o.dim = num(g.dim, .45, 0, .9); o.in = num(g.in, .55, .1, 3); o.out = num(g.out, .28, 0, 2); o.vol = num(g.vol, 1, 0, 2.5); o.font = str(g.font || "Inter", 60); return o;
  }
  /** When each line of a list comes in: the times you set, the others evenly after them. */
  function times(n, at) { const out = []; for (let i = 0; i < n; i++) { const v = Array.isArray(at) && at[i] != null && Number.isFinite(+at[i]) ? Math.max(0, +at[i]) : i ? out[i - 1] + (i > 1 ? Math.max(.4, out[i - 1] - out[i - 2]) : .8) : .55; out.push(r3(v)); } return out; }

  /* ── how wide words are (Inter, thousandths of the size), so an agent's graphic has the right size without a browser ── */
  const W6 = "25,32,52,64,65,100,66,33,37,37,54,67,32,47,32,38,66,42,62,64,67,61,64,58,64,64,32,33,67,67,67,54,100,73,66,74,72,61,59,75,75,28,58,70,57,92,76,77,65,77,65,65,66,74,73,102,72,71,65,37,38,37,48,47,35,57,62,58,62,59,39,63,61,26,26,57,26,90,61,61,62,62,40,55,35,61,59,84,57,59,57,45,36,45,67".split(",").map((v) => v / 100);
  const wide = (s, size, weight = 600) => { let w = 0; for (const ch of String(s)) { const i = ch.charCodeAt(0) - 32; w += i >= 0 && i < 95 ? W6[i] : .62; } return Math.max(0, w * size * (weight >= 800 ? 1.02 : 1) - (weight >= 800 ? .02 * size * String(s).length : 0)); };
  const bare = (s) => String(s || "").replace(/\*/g, "");
  /** Break text into lines no wider than max; your own line breaks stay. m(text) = its width. */
  function wrap(text, max, m) { const out = []; for (const row of String(text || "").replace(/\*([^*\n]+)\*/g, (_, s) => s.replace(/\S+/g, "*$&*")).split("\n")) { let l = ""; for (const w of row.split(/\s+/).filter(Boolean)) { const t = l ? l + " " + w : w; if (l && m(bare(t)) > max) { out.push(l); l = w; } else l = t; } if (l) out.push(l); } return out; }

  /** Everything's place in one graphic, from its middle. m(text, size, weight) = width; max = the widest it may be. */
  function layout(g, max = 1720, m = wide) {
    const T = (text, size, weight, extra) => ({ text, size, weight, ...extra }), W = (s, z, w) => m(bare(s), z, w), cap = .73, big = max < 1300;
    if (g.kind === "title") {
      const z = big ? 104 : 124, pad = g.card ? 64 : 0, rows = wrap(g.text, max - 2 * pad, (s) => m(s, z, 800)), subs = wrap(g.sub, Math.min(max - 2 * pad, 1300), (s) => m(s, 42, 500)), lead = z * 1.16, small = g.small ? 34 : 0;
      const h = small * cap + (small ? 44 : 0) + rows.length * lead - (lead - z * cap) + (subs.length ? 46 + subs.length * 58 - (58 - 42 * cap) : 0), w = Math.max(...rows.map((r) => W(r, z, 800)), ...subs.map((r) => W(r, 42, 500)), small ? W(g.small, 34, 600) : 0, 60); let y = -h / 2; const L = { w: w + 2 * pad, h: h + 2 * pad, card: g.card, rows: [] };
      if (small) { L.small = T(g.small, 34, 600, { y: y + 34 * cap }); y += 34 * cap + 44; } for (const r of rows) { L.rows.push(T(r, z, 800, { y: y + z * cap })); y += lead; } y -= lead - z * cap; if (subs.length) { y += 46; L.subs = subs.map((r, i) => T(r, 42, 500, { y: y + 58 * i + 42 * cap })); } return L;
    }
    if (g.kind === "link") { const has = !!g.small, tw = Math.max(W(g.text, 46, 700), has ? W(g.small, 28, 500) : 0), w = Math.min(max, 28 + 84 + 26 + tw + 40), h = 132; return { w, h, x: -w / 2, tile: { x: -w / 2 + 24, y: -42, w: 84, h: 84 }, tx: -w / 2 + 24 + 84 + 26, main: T(g.text, 46, 700, { y: has ? -7 : 46 * cap / 2 }), small: has ? T(g.small, 28, 500, { y: 40 }) : null }; }
    if (g.kind === "sponsor") {
      const s = big ? 46 : 54, cw = big ? 620 : 700, ch = 290, chip = g.link ? 72 : 0, name = Math.min(96, 96 * (cw - 110) / Math.max(1, m(bare(g.text), 96, 800))), rows = wrap(g.small, max, (q) => m(q, s, 700)), lead = s * 1.25, top = rows.length ? rows.length * lead - (lead - s * cap) + 58 : 0, h = top + ch + (chip ? 34 + chip : 0), y = -h / 2;
      return { w: Math.max(cw, ...rows.map((r) => W(r, s, 700))), h, rows: rows.map((r, i) => T(r, s, 700, { y: y + lead * i + s * cap })), card: { x: -cw / 2, y: y + top, w: cw, h: ch }, name: T(g.text, name, 800, { y: y + top + ch / 2 + name * cap / 2 }), chip: chip ? { w: W(g.link, 34, 600) + 118, h: chip, y: y + top + ch + 34, t: T(g.link, 34, 600, {}) } : null };
    }
    if (g.kind === "steps") {
      const inner = Math.min(max - 116, 900), rows = g.lines.map((s) => wrap(s, inner - 74, (q) => m(q, 40, 600))), head = wrap(g.text, inner, (q) => m(q, 52, 800)), w = Math.max(440, ...rows.flat().map((s) => W(s, 40, 600) + 74), ...head.map((s) => W(s, 52, 800))) + 116; let y = 0; const L = { w, head: [], items: [] };
      for (const s of head) { L.head.push(T(s, 52, 800, { y: y + 52 * cap })); y += 64; } if (head.length) y += 20; rows.forEach((r, i) => { const h = 48 + (Math.max(1, r.length) - 1) * 50; L.items.push({ y, h, rows: r.map((s, j) => T(s, 40, 600, { y: y + 24 + 40 * cap / 2 + j * 50 })) }); y += h + (i < rows.length - 1 ? 30 : 0); });
      const h = y + 104, dy = -h / 2 + 52; for (const t of [...L.head, ...L.items.flatMap((i) => i.rows)]) t.y += dy; for (const i of L.items) i.y += dy; L.h = h; L.x = -w / 2 + 58; return L;
    }
    if (g.kind === "number") { const n = parts(g), full = g.before + n.show(n.to) + g.after, z = Math.min(230, 230 * (max - 180) / Math.max(1, W(full, 230, 800))), rows = wrap(g.text, Math.min(max - 160, 1100), (s) => m(s, 44, 600)), w = Math.min(max, Math.max(640, W(full, z, 800) * 1.03 + 180, ...rows.map((r) => W(r, 44, 600) + 160))), bar = g.bar ? 24 + 58 : 0, inner = z * cap + bar + (rows.length ? 50 + rows.length * 58 - (58 - 44 * cap) : 0), h = inner + 144; let y = -h / 2 + 72; const L = { w, h, z, num: { y: y + z * cap } }; y += z * cap; if (bar) { y += 58; L.bar = { x: -w / 2 + 80, y, w: w - 160, h: 24 }; y += 24; } y += 50; L.rows = rows.map((r, i) => T(r, 44, 600, { y: y + 58 * i + 44 * cap })); return L; }
    const w = Math.min(max, Math.max(820, W(g.text, 64, 800) + 172 + 130, W(g.link, 38, 600) + 160)), link = g.link ? 38 * cap + 62 : 0, h = 64 + 132 + 54 + 104 + (link ? link : 0) + 64, y = -h / 2 + 64;   // end card
    return { w, h, face: { x: -w / 2 + 66 + 66, y: y + 66, r: 66 }, tx: -w / 2 + 66 + 132 + 34, name: T(g.text, 64, 800, { y: g.small ? y + 62 : y + 66 + 64 * cap / 2 }), small: g.small ? T(g.small, 34, 500, { y: y + 112 }) : null, btn: { x: -w / 2 + 66, y: y + 132 + 54, w: w - 132 - 104 - 26, h: 104 }, bell: { x: w / 2 - 66 - 104, y: y + 132 + 54, w: 104, h: 104 }, link: g.link ? T(g.link, 38, 600, { y: y + 132 + 54 + 104 + 62 + 38 * cap }) : null };
  }
  /** The number of a Number graphic, and how it is written on the way up. */
  function parts(g) { const raw = String(g.value ?? "0").replace(/[^\d.,-]/g, ""), to = parseFloat(raw.replace(/,/g, "")) || 0, dec = Math.min(4, (raw.split(".")[1] || "").length), sep = /\d,\d{3}/.test(raw); return { to, dec, sep, show: (v) => { const [a, b] = Math.abs(v).toFixed(dec).split("."); return (v < 0 ? "-" : "") + (sep ? a.replace(/\B(?=(\d{3})+$)/g, ",") : a) + (b ? "." + b : ""); } }; }
  /** How full the bar gets, 0 to 1. */
  const barTo = (g) => { const v = Math.abs(parts(g).to); return lim(g.full > 0 ? v / g.full : v / Math.pow(10, Math.max(2, Math.ceil(Math.log10(Math.max(1, v)) - 1e-9))), 0, 1); };
  const sizeOf = (g, W = 1920, H = 1080, m) => { const U = Math.min(W, H) / 1080, L = layout(g, W / U * .9, m); return { w: L.w * U, h: L.h * U }; };
  /** Where a graphic of this size goes in the frame: px from the middle. */
  function placeAt(at, w, h, W, H) { const U = Math.min(W, H) / 1080, mx = Math.max(0, W / 2 - w / 2 - 70 * U), my = Math.max(0, H / 2 - h / 2 - 70 * U), p = PLACES.includes(at) ? at : "middle"; return { x: Math.round(/left/.test(p) ? -mx : /right/.test(p) ? mx : 0), y: Math.round(/top/.test(p) ? -my : /bottom/.test(p) ? my : 0) }; }
  /** The sounds of a graphic: seconds after its start. */
  function cues(g, dur) {
    const S = (t, name, vol) => ({ t: r3(t), name, vol }), list = g.kind === "title" ? [S(0, "whoosh-short", .3)] : g.kind === "link" ? [S(.05, "pop-mid", .3)] : g.kind === "sponsor" ? [S(0, "swoosh-airy", .25), S(g.in + .45, "pop-low", .35)] : g.kind === "steps" ? [S(0, "swoosh-airy", .22), ...g.at.map((t) => S(t + .12, "pop-high", .28))] : g.kind === "number" ? [S(0, "whoosh-short", .25), S(g.in * .5 + g.count, "ding", .3)] : [S(0, "whoosh-short", .25), S(g.press, "click-button", .5), S(g.press + 1.15, "ding", .35)];
    return list.filter((c) => c.t < dur - .05);
  }
  const words = (c) => { const g = c?.props?.gfx; if (!g) return ""; const o = clean(g); return bare(!o ? "" : g.kind === "number" ? o.before + o.value + o.after : o.text).replace(/\s+/g, " ").trim(); };
  /** All the words of a graphic, for reading speed and spelling checks. */
  const allWords = (g) => { const o = clean(g); return !o ? "" : [o.small, o.kind === "number" ? o.before + o.value + o.after : "", o.text, o.sub, ...(o.lines || []), o.link].filter(Boolean).map(bare).join(" "); };
  /** #abc or #aabbcc as #aabbcc, anything else nothing. */
  const toHex = (v) => { const m = String(v || "").trim().toLowerCase().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/); return m ? "#" + (m[1].length === 3 ? [...m[1]].map((x) => x + x).join("") : m[1]) : null; };
  /** What an HTML graphic lets you change, and what would not work in it. Reads the text only, so it also runs without a browser. */
  function htmlInfo(text) {
    const s = String(text || ""), problems = [], notes = [], css = [...s.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n").replace(/\/\*[\s\S]*?\*\//g, ""), body = s.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/gi, ""), size = (n) => +(s.match(new RegExp(`<(?:html|body)[^>]*data-${n}\\s*=\\s*["']?(\\d+)`, "i")) || [])[1] || 0;
    if (!s.trim()) problems.push("The HTML is empty."); if (s.length > 400e3) problems.push("The HTML is larger than 400 KB. Put pictures in the media list and use their /media/ address.");
    if (/<script/i.test(s)) problems.push("Scripts do not run in a graphic. Do every movement with CSS animations."); if (/<(video|audio|iframe|canvas)\b/i.test(body)) problems.push("Video, audio, iframe and canvas do not work inside a graphic. Put a video on its own lane.");
    if (/(?:src|href)\s*=\s*["']?(?:https?:)?\/\//i.test(body) || /url\(\s*["']?(?:https?:)?\/\//i.test(css) || /@import/i.test(css)) problems.push("Nothing is loaded from the web. Use pictures from the media list (/media/name.png), inline SVG and the editor's fonts.");
    for (const m of css.matchAll(/(?:^|[;{\s])animation\s*:\s*([^;}]*)/g)) if (/var\(/.test(m[1])) { problems.push("Do not use var() in the short form “animation:”. Write “animation: name 0.5s both;” and put the variable in “animation-delay: calc(var(--i) * .1s);”."); break; }
    if (/transition\s*:/.test(css)) notes.push("Transitions never run in a graphic: use animations."); if (/animation[^;}]*infinite/.test(css) && !/animation-delay/.test(css)) notes.push("Endless animations start with the graphic."); if (!/data-edit/.test(body)) notes.push('Mark the texts with data-edit="Name", so they can be changed in the editor.');
    const strip = (x) => x.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(), edits = [...body.matchAll(/<(\w+)[^>]*\bdata-edit\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => ({ name: m[2] || m[3] || "Text", text: strip(m[4]) })).filter((e, i, l) => l.findIndex((x) => x.name === e.name) === i), vars = [...css.matchAll(/(?::root|html)\s*\{([^}]*)\}/g)].flatMap((m) => [...m[1].matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-f]{3,8})\b/gi)].map((v) => ({ name: v[1], value: toHex(v[2]) })).filter((v) => v.value)); if (!vars.length) notes.push("Put the colours in :root { --accent: #…; }, so they can be changed in the editor.");
    return { problems, notes, edits, vars, w: size("width"), h: size("height"), words: strip(body) };
  }
  const api = { htmlInfo, toHex, LOOKS, KINDS, PLACES, BEHIND, MARKS, COLORS, clean, times, wide, bare, wrap, layout, parts, barTo, sizeOf, placeAt, cues, words, allWords, hex }; if (typeof module !== "undefined") module.exports = api; else root.NuqtaGfx = api;
})(typeof window === "undefined" ? globalThis : window);

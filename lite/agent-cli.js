/* The same tools from any terminal, for an agent that isn't connected yet (or can't be): node mcp.js tools | call. */
"use strict";
const { spawn } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os");
module.exports = async function cli(argv, file) {
  const [what, name, ...rest] = argv, say = (s) => process.stdout.write(s + "\n"), me = `node "${file}"`;
  if (!["tools", "call"].includes(what) || (what === "call" && !name)) { say(`Nuqta video editor, from the terminal.\n\n  ${me} tools                          list the tools\n  ${me} tools nuqta_add_effects        one tool with its inputs\n  ${me} call nuqta_status              run a tool\n  ${me} call nuqta_frame time=3        simple inputs as name=value\n  ${me} call nuqta_add_effects @in.json   inputs from a JSON file ("-" reads them from stdin)\n\nStart with nuqta_status, then: call nuqta_docs section=nuqta`); process.exitCode = what === "help" || what === "--help" ? 0 : 1; return; }
  let args = {}; try {
    for (const a of rest) { const one = a === "-" ? fs.readFileSync(0, "utf8") : a.startsWith("@") ? fs.readFileSync(a.slice(1), "utf8") : /^\s*\{/.test(a) ? a : null; if (one != null) { Object.assign(args, JSON.parse(one.replace(/^\uFEFF/, ""))); continue; }
      const i = a.indexOf("="); if (i < 1) throw new Error(`"${a}" is neither name=value nor JSON`); const v = a.slice(i + 1); let x = v; try { x = JSON.parse(v); } catch { } args[a.slice(0, i)] = x; }
  } catch (e) { say("Error in the inputs: " + e.message + '. In PowerShell put JSON in a file and pass @file.json.'); process.exitCode = 1; return; }
  const who = process.env.NUQTA_AGENT || (process.env.CLAUDECODE ? "Claude Code" : Object.keys(process.env).some((k) => k.startsWith("CODEX_")) ? "Codex" : process.env.GEMINI_CLI ? "Gemini" : "Agent"), p = spawn(process.execPath, [file], { stdio: ["pipe", "pipe", "inherit"], env: { ...process.env, NUQTA_AGENT: who }, windowsHide: true });
  let b = "", id = 0; const wait = new Map(); p.stdout.setEncoding("utf8"); p.stdout.on("data", (d) => { b += d; let i; while ((i = b.indexOf("\n")) >= 0) { const l = b.slice(0, i); b = b.slice(i + 1); try { const m = JSON.parse(l); wait.get(m.id)?.(m); } catch { } } });
  p.on("exit", () => { for (const f of wait.values()) f({ error: { message: "the connector stopped" } }); }); const rpc = (method, params) => new Promise((ok) => { const n = ++id; wait.set(n, (m) => { wait.delete(n); ok(m); }); p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: n, method, params }) + "\n"); });
  await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: who, version: "terminal" } });
  if (what === "tools") { const l = (await rpc("tools/list", {})).result.tools; if (name) { const t = l.find((q) => q.name === name); say(t ? t.description + "\n\n" + JSON.stringify(t.inputSchema, null, 1) : "There is no tool " + name); process.exitCode = t ? 0 : 1; } else for (const t of l) say(`${t.name}  ${t.description.split(/(?<=[.:]) /)[0].slice(0, 160)}`); }
  else { const m = await rpc("tools/call", { name, arguments: args }), r = m.result || { content: [{ type: "text", text: "Error: " + m.error?.message }], isError: true }; let n = 0;
    for (const c of r.content || []) if (c.type === "text") say(c.text); else if (c.type === "image") { const f = path.join(os.tmpdir(), `nuqta-${process.pid}-${++n}.${c.mimeType === "image/png" ? "png" : "jpg"}`); fs.writeFileSync(f, Buffer.from(c.data, "base64")); say("Picture saved: " + f); } process.exitCode = r.isError ? 1 : 0; }
  p.stdin.end(); setTimeout(() => p.kill(), 1500).unref();
};

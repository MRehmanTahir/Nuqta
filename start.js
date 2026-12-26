// Editor chalata hai: asal editor ka server + hamari lite/ layer.  node start.js
"use strict";
const path = require("path"), http = require("http");
process.env.FABLECUT_DATA_DIR ||= path.join(__dirname, "data");
const lite = require("./lite/server.js");
const create = http.createServer;
http.createServer = (handler) => { http.createServer = create; return create.call(http, (req, res) => { lite(req, res).then((done) => done || lite.around(req, () => handler(req, res))).catch((e) => { if (!res.headersSent) res.writeHead(500, { "Content-Type": "application/json" }); res.end(JSON.stringify({ error: String(e.message || e) })); }); }); };
require("./fablecut/server.js");

// Serves the built site and the API, the way Vercel does. Usage: npm run build && npm start
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { nodeHandler } from "../server/app.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff" };

http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://x");
  if (pathname.startsWith("/api/")) return nodeHandler(req, res);
  let file = path.join(root, path.normalize(pathname));
  let body;
  try { if (!file.startsWith(root)) throw new Error("outside"); body = await readFile(file); }
  catch { file = path.join(root, "index.html"); body = await readFile(file); }
  res.setHeader("Content-Type", types[path.extname(file)] || "application/octet-stream");
  res.end(body);
}).listen(Number(process.env.PORT) || 4100, function () { console.log(`http://localhost:${this.address().port}`); });

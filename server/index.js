/* ==========================================================================
   Server entry — static site, admin dashboard, uploads and the API.
   Run: node server/index.js   (PORT, DB_FILE, ADMIN_EMAIL, ADMIN_PASSWORD env)
   ========================================================================== */

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, extname, normalize, resolve } from "node:path";
import { existsSync } from "node:fs";
import { handleApi } from "./routes.js";
import { seedIfEmpty, PORT, ROOT } from "./core.js";
import { seedContent } from "./seed.js";

seedIfEmpty();
seedContent();

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".png": "image/png", ".webp": "image/webp", ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8", ".xml": "application/xml", ".woff2": "font/woff2",
};

const UPLOADS = process.env.UPLOAD_DIR || join(ROOT, "server", "uploads");

async function serveFile(res, filePath) {
  try {
    const info = await stat(filePath);
    if (!info.isFile()) return false;
    const type = MIME[extname(filePath).toLowerCase()] || "application/octet-stream";
    const body = await readFile(filePath);
    const cache = filePath.includes("/assets/") || filePath.includes("/uploads/") ? "public, max-age=300" : "no-cache";
    res.writeHead(200, { "content-type": type, "content-length": body.length, "cache-control": cache, "x-content-type-options": "nosniff" });
    res.end(body);
    return true;
  } catch {
    return false;
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  try {
    if (url.pathname.startsWith("/api/")) return await handleApi(req, res, url);

    /* uploads live outside the repo's public folder */
    if (url.pathname.startsWith("/uploads/")) {
      const name = normalize(url.pathname.slice("/uploads/".length)).replace(/^(\.\.[/\\])+/, "");
      if (await serveFile(res, join(UPLOADS, name))) return;
      res.writeHead(404, { "content-type": "text/plain" });
      return res.end("not found");
    }

    /* the dashboard */
    if (url.pathname === "/admin" || url.pathname === "/admin/") {
      if (await serveFile(res, join(ROOT, "admin", "index.html"))) return;
    }
    if (url.pathname.startsWith("/admin/")) {
      const rel = normalize(url.pathname.slice(1)).replace(/^(\.\.[/\\])+/, "");
      if (await serveFile(res, join(ROOT, rel))) return;
    }

    /* the public site */
    const rel = normalize(url.pathname === "/" ? "index.html" : url.pathname.slice(1)).replace(/^(\.\.[/\\])+/, "");
    if (await serveFile(res, join(ROOT, rel))) return;
    if (!extname(url.pathname) && (await serveFile(res, join(ROOT, "index.html")))) return;

    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("not found");
  } catch (error) {
    console.error("request failed", req.method, url.pathname, error.message);
    if (!res.headersSent) {
      res.writeHead(500, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "server error" }));
    }
  }
});

server.listen(PORT, () => console.log(`Yeg3alo 3amer server on http://localhost:${PORT}  (admin at /admin/)`));

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 3000);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "mariage2026";
const root = __dirname;
const publicDir = path.join(root, "public");
const dataDir = process.env.DATA_DIR || path.join(root, "data");
const rsvpFile = path.join(dataDir, "rsvps.json");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp4": "video/mp4",
  ".svg": "image/svg+xml; charset=utf-8",
  ".ico": "image/x-icon"
};

function ensureDataFile() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(rsvpFile)) fs.writeFileSync(rsvpFile, "[]\n");
}

function readRsvps() {
  ensureDataFile();
  try {
    return JSON.parse(fs.readFileSync(rsvpFile, "utf8"));
  } catch {
    return [];
  }
}

function writeRsvps(items) {
  ensureDataFile();
  fs.writeFileSync(rsvpFile, JSON.stringify(items, null, 2) + "\n");
}

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function sendJson(res, status, payload) {
  send(res, status, JSON.stringify(payload), "application/json; charset=utf-8");
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 100_000) {
        reject(new Error("Payload trop volumineux"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function normalizePhone(value) {
  return String(value || "").replace(/[^\d+ ]/g, "").trim();
}

function cleanText(value, maxLength) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function validateRsvp(payload) {
  const firstName = cleanText(payload.firstName, 80);
  const lastName = cleanText(payload.lastName, 80);
  const phone = normalizePhone(payload.phone).slice(0, 30);
  const attendance = payload.attendance === "no" ? "no" : payload.attendance === "yes" ? "yes" : "";
  const guests = Math.max(1, Math.min(10, Number.parseInt(payload.guests || "1", 10) || 1));
  const message = cleanText(payload.message, 300);

  if (!firstName || !lastName || !phone || !attendance) {
    return { error: "Merci de remplir le prénom, le nom, le téléphone et la présence." };
  }

  return { firstName, lastName, phone, attendance, guests, message };
}

function makeCsv(rows) {
  const headers = ["Prénom", "Nom", "Téléphone", "Présence", "Invités", "Message", "Date"];
  const escape = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const lines = rows.map((row) => [
    row.firstName,
    row.lastName,
    row.phone,
    row.attendance === "yes" ? "Présent" : "Absent",
    row.guests,
    row.message,
    row.createdAt
  ].map(escape).join(","));
  return [headers.map(escape).join(","), ...lines].join("\n");
}

function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
  const decodedPath = decodeURIComponent(pathname);
  const filePath = path.normalize(path.join(publicDir, decodedPath));

  if (!filePath.startsWith(publicDir)) {
    send(res, 403, "Accès refusé", "text/plain; charset=utf-8");
    return;
  }

  fs.stat(filePath, (error, stat) => {
    if (error || !stat.isFile()) {
      send(res, 404, "Page introuvable", "text/plain; charset=utf-8");
      return;
    }

    const ext = path.extname(filePath);
    const headers = {
      "Content-Type": mimeTypes[ext] || "application/octet-stream",
      "Cache-Control": ext === ".mp4" ? "public, max-age=86400" : "no-cache"
    };

    if (ext === ".mp4" && req.headers.range) {
      const range = req.headers.range;
      const parts = range.replace(/bytes=/, "").split("-");
      const start = Number.parseInt(parts[0], 10);
      const end = parts[1] ? Number.parseInt(parts[1], 10) : stat.size - 1;
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        ...headers,
        "Content-Range": `bytes ${start}-${end}/${stat.size}`,
        "Accept-Ranges": "bytes",
        "Content-Length": chunkSize
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, { ...headers, "Content-Length": stat.size });
    fs.createReadStream(filePath).pipe(res);
  });
}

async function handleApi(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "POST" && url.pathname === "/api/rsvp") {
    try {
      const payload = JSON.parse(await readBody(req));
      const validated = validateRsvp(payload);
      if (validated.error) {
        sendJson(res, 400, { error: validated.error });
        return;
      }

      const items = readRsvps();
      const record = {
        id: crypto.randomUUID(),
        ...validated,
        updatedAt: new Date().toISOString(),
        createdAt: new Date().toISOString()
      };

      items.push(record);

      writeRsvps(items);
      sendJson(res, 201, { ok: true });
    } catch {
      sendJson(res, 400, { error: "Impossible d'enregistrer cette réponse." });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/admin/login") {
    try {
      const payload = JSON.parse(await readBody(req));
      if (!safeEqual(payload.password || "", ADMIN_PASSWORD)) {
        sendJson(res, 401, { error: "Mot de passe incorrect." });
        return;
      }

      sendJson(res, 200, { token: ADMIN_PASSWORD });
    } catch {
      sendJson(res, 400, { error: "Connexion impossible." });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/admin/rsvps") {
    if (!safeEqual(req.headers.authorization?.replace("Bearer ", "") || "", ADMIN_PASSWORD)) {
      sendJson(res, 401, { error: "Non autorisé." });
      return;
    }

    const rows = readRsvps().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    sendJson(res, 200, {
      rows,
      stats: {
        total: rows.length,
        yes: rows.filter((row) => row.attendance === "yes").length,
        no: rows.filter((row) => row.attendance === "no").length,
        guests: rows.filter((row) => row.attendance === "yes").reduce((sum, row) => sum + Number(row.guests || 1), 0)
      }
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/admin/export.csv") {
    if (!safeEqual(url.searchParams.get("token") || "", ADMIN_PASSWORD)) {
      send(res, 401, "Non autorisé", "text/plain; charset=utf-8");
      return;
    }

    const csv = makeCsv(readRsvps());
    res.writeHead(200, {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=\"invites-mariage.csv\""
    });
    res.end(csv);
    return;
  }

  sendJson(res, 404, { error: "API introuvable." });
}

const server = http.createServer((req, res) => {
  if (req.url.startsWith("/api/")) {
    handleApi(req, res);
    return;
  }
  serveStatic(req, res);
});

ensureDataFile();
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Site invitation disponible sur http://localhost:${PORT}`);
  console.log(`Tableau de bord mariés: http://localhost:${PORT}/admin.html`);
});

// The PO Builder assistant on its own server, as an alternative to the Vite
// dev server, which already mounts it (vite.config.ts).
// Run: npm run asistente   (reads .env.local)
import http from "node:http";
import {
  asistenteTieneIA,
  createAsistenteHandler,
} from "./asistente-handler.ts";

const PORT = Number(process.env.ASISTENTE_PORT ?? 8787);
const handle = createAsistenteHandler(process.env);

http
  .createServer((req, res) => {
    if (req.method === "GET" && req.url === "/api/asistente/estado") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ia: asistenteTieneIA(process.env) }));
      return;
    }
    if (req.method === "POST" && req.url === "/api/asistente") {
      handle(req, res);
      return;
    }
    res.writeHead(404).end();
  })
  // Only this machine.
  .listen(PORT, "127.0.0.1", () => {
    process.stdout.write(
      `[asistente] escuchando en http://127.0.0.1:${PORT}\n`,
    );
  });

import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { realm } from "./realm.mjs";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { networkInterfaces } from "node:os";
export function game() {
  const w = realm(),
    html = fs.readFileSync(new URL("./docs/index.html", import.meta.url)),
    host = process.argv.includes("--lan") ? "0.0.0.0" : "127.0.0.1",
    port = Number(process.env.PORT || 8741);
  const server = createServer((req, res) => {
    if (req.url !== "/" || !["GET", "HEAD"].includes(req.method)) {
      res.writeHead(404);
      return res.end();
    }
    res.writeHead(200, {
      "Content-Type": "text/html;charset=utf-8",
      "Cache-Control": "no-cache",
    });
    res.end(html);
  });
  const ws = new WebSocketServer({
    server,
    perMessageDeflate: { threshold: 1024 },
    path: "/play",
    maxPayload: 1024,
    verifyClient: ({ origin, req }) =>
      origin === "https://jorrrek.github.io" ||
      origin === "http://" + req.headers.host ||
      (origin === "https://" + req.headers.host &&
        (/^[a-z0-9-]+\.trycloudflare\.com$/.test(req.headers.host) ||
          origin === process.env.GAME_PUBLIC_ORIGIN)),
  });
  let saves = new Map(),
    rejoin = new Map();
  setInterval(() => {
    for (const c of ws.clients) {
      if (!c.live) {
        c.terminate();
        continue;
      }
      c.live = false;
      c.ping();
    }
  }, 8000);

  ws.on("connection", (c) => {
    c.live = true;
    c.on("pong", () => (c.live = true));
    if (ws.clients.size > 20) return c.close(1013);
    c.on("error", () => c.terminate());
    let n = 0;
    const timer = setInterval(() => (n = 0), 1000);
    c.on("close", () => clearInterval(timer));
    c.on("message", (v) => {
      if (++n > 200) return c.terminate();
      let d;
      try {
        d = JSON.parse(v);
      } catch {
        return;
      }
      if (!d || typeof d !== "object") return;
      if (!c.p) {
        if (d.key && [...ws.clients].some((a) => a.key === d.key))
          return c.close(1013);
        const key = saves.has(d.key) ? d.key : randomUUID();
        let prev = rejoin.get(key);
        if (!prev && w.players().length >= 12) return c.close(1013);
        if (prev) {
          clearTimeout(prev.timer);
          rejoin.delete(key);
        }
        c.key = key;
        c.p = prev?.p || w.add(randomUUID(), saves.get(key));
        saves.set(key, c.p.f);
        c.send(JSON.stringify({ key }));
        return;
      }
      if (d.i) w.input(c.p, d.i);
      if (
        typeof d.a === "string" &&
        (!d.id || typeof d.id === "string" || typeof d.id === "number")
      )
        w.act(c.p, d.a, d.id);
    });
    c.on("close", () => {
      if (c.p) {
        w.input(c.p, {});
        const timer = setTimeout(() => {
          w.remove(c.p);
          rejoin.delete(c.key);
        }, 30000);
        rejoin.set(c.key, { p: c.p, timer });
      }
    });
  });
  let n = 0;
  setInterval(() => {
    if (!w.players().length) return;
    w.tick(1 / 30);
    if (++n % 2) return;
    for (let c of ws.clients)
      if (c.p && c.readyState === 1 && c.bufferedAmount < 150000)
        c.send(JSON.stringify(w.snapshot(c.p)));
    w.clear();
  }, 1000 / 30);
  return server;
}

/**
 * server.js
 * ---------
 * Lightweight Express + Socket.io server for TYPEKART — 60-Second Kart Racing Chaos.
 * Serves plain HTML/CSS/JS + real-time procedural assets from `public/` and stores
 * active races exclusively in temporary server RAM.
 */

const path = require("path");
const http = require("http");
const os = require("os");
const express = require("express");
const { Server } = require("socket.io");

const roomManager = require("./roomManager");

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  pingInterval: 10000,
  pingTimeout: 8000
});

// 1. Shared procedural word & gate generator (single source of truth for server & browser)
app.get("/js/wordGenerator.js", (_req, res) => {
  res.sendFile(path.join(__dirname, "wordGenerator.js"));
});

// 2. Local offline QR code library + Three.js ES modules (zero external CDN requests)
app.get("/vendor/qrcode.js", (_req, res) => {
  res.sendFile(path.join(__dirname, "node_modules", "qrcode-generator", "qrcode.js"));
});

app.use("/vendor/three", express.static(path.join(__dirname, "node_modules", "three")));

// 3. Lightweight health & RAM telemetry endpoint
app.get("/api/status", (_req, res) => {
  res.json({
    app: "TYPEKART",
    status: "ok",
    activeRooms: roomManager.getActiveRoomCount(),
    memoryMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
    uptimeSeconds: Math.round(process.uptime())
  });
});

// 4. Static frontend files
app.use(express.static(path.join(__dirname, "public")));

// 5. Direct Friend Room URL / QR scan route
app.get("/room/:code", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// 6. Socket.io real-time race events
io.on("connection", (socket) => {
  socket.on("room:quickplay", (playerInfo = {}) => {
    roomManager.joinPublicRoom(io, socket, playerInfo);
  });

  socket.on("room:create", (playerInfo = {}) => {
    roomManager.createPrivateRoom(io, socket, playerInfo);
  });

  socket.on("room:join", ({ code, name, device, kart } = {}) => {
    roomManager.joinRoomByCode(io, socket, code, { name, device, kart });
  });

  socket.on("room:start", () => {
    roomManager.startRoomEarly(io, socket);
  });

  socket.on("player:progress", (payload = {}) => {
    roomManager.handlePlayerProgress(io, socket, payload);
  });

  socket.on("gate:claim", (payload = {}) => {
    roomManager.handleGateClaim(io, socket, payload);
  });

  socket.on("bomb:pass", () => {
    roomManager.handleBombPass(io, socket);
  });

  socket.on("status:clear", () => {
    roomManager.handleStatusClear(io, socket);
  });

  socket.on("room:leave", () => {
    roomManager.handleLeaveRoom(io, socket);
  });

  socket.on("disconnect", () => {
    roomManager.handleDisconnect(io, socket);
  });
});

function getLocalLanIp() {
  const interfaces = os.networkInterfaces();
  for (const list of Object.values(interfaces)) {
    for (const net of list || []) {
      if (net.family === "IPv4" && !net.internal) {
        return net.address;
      }
    }
  }
  return "localhost";
}

server.listen(PORT, HOST, () => {
  const isLoopbackOnly = HOST === "127.0.0.1" || HOST === "localhost";
  const lanIp = getLocalLanIp();
  console.log("\n====================================================");
  console.log("  TYPEKART — 60-Second Kart Chaos Engine is LIVE!");
  console.log(`  Local:    http://127.0.0.1:${PORT}`);
  if (isLoopbackOnly) {
    console.log("  Mode:     SAFE LOOPBACK ONLY (Not exposed to Wi-Fi)");
  } else {
    console.log(`  LAN/WiFi: http://${lanIp}:${PORT}`);
    console.log(`  Studio:   http://${lanIp}:${PORT}/assets-studio.html`);
  }
  console.log("  Storage:  100% In-Memory RAM (Zero DB)");
  console.log("====================================================\n");
});

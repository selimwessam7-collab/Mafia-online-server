
const express = require("express");
const http = require("http");
const WebSocket = require("ws");

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.get("/", (req, res) => {
  res.send("Mafia Online Server is Running!");
});

const rooms = new Map();

wss.on("connection", (ws) => {
  ws.send(JSON.stringify({
    type: "connected",
    message: "Connected to Mafia Server"
  }));

  ws.on("message", (raw) => {
    let data;

    try {
      data = JSON.parse(raw.toString());
    } catch {
      ws.send(JSON.stringify({ type: "error", message: "Invalid JSON" }));
      return;
    }

    if (data.type === "create_room") {
      const code = Math.random().toString(36).substring(2, 8).toUpperCase();

      rooms.set(code, new Set([ws]));
      ws.roomCode = code;

      ws.send(JSON.stringify({ type: "room_created", code }));
    }

    else if (data.type === "join_room") {
      const room = rooms.get(data.code);

      if (!room) {
        ws.send(JSON.stringify({ type: "error", message: "Room not found" }));
        return;
      }

      room.add(ws);
      ws.roomCode = data.code;

      ws.send(JSON.stringify({ type: "room_joined", code: data.code }));

      room.forEach((client) => {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({ type: "player_joined" }));
        }
      });
    }

    else if (data.type === "chat") {
      const room = rooms.get(ws.roomCode);

      if (!room) return;

      room.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({
            type: "chat",
            name: String(data.name || "Player").slice(0, 20),
            message: String(data.message || "").slice(0, 500)
          }));
        }
      });
    }
  });

  ws.on("close", () => {
    const room = rooms.get(ws.roomCode);

    if (room) {
      room.delete(ws);

      room.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({ type: "player_left" }));
        }
      });

      if (room.size === 0) rooms.delete(ws.roomCode);
    }
  });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Mafia server running on port ${PORT}`);
});

import { DurableObject } from "cloudflare:workers";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Route WebSocket requests for /room/<5-CHAR-CODE> to a Durable Object
    const match = url.pathname.match(/^\/room\/([A-Z0-9]{5})$/);
    if (match && request.headers.get("Upgrade") === "websocket") {
      const id = env.GAME_ROOM.idFromName(match[1]);
      return env.GAME_ROOM.get(id).fetch(request);
    }

    return new Response("Not found", { status: 404 });
  }
};

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // Edge auto-response keeps mobile sockets alive with 0 compute duration
    this.ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong")
    );
  }

  async fetch(request) {
    const sockets = this.ctx.getWebSockets();
    if (sockets.length >= 2) {
      return new Response("Room full", { status: 409 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ role: null, name: "", oppName: "", color: null, set: null, turn: "w" });

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, rawMessage) {
    let msg;
    try {
      msg = JSON.parse(rawMessage);
    } catch {
      return;
    }

    const sockets = this.ctx.getWebSockets();
    const me = ws.deserializeAttachment() || {};

    // 1. Host creates the room
    if (msg.t === "create") {
      const existingHost = sockets.find((s) => s !== ws && s.deserializeAttachment()?.role === "host");
      if (existingHost) {
        ws.send(JSON.stringify({ t: "err", msg: "Room code already in use. Try again." }));
        ws.close(1008, "Room exists");
        return;
      }

      const cleanName = String(msg.name || "Host").trim().slice(0, 16) || "Host";
      const cleanSet = String(msg.set || "__starter__").slice(0, 100);
      ws.serializeAttachment({ role: "host", name: cleanName, oppName: "", color: null, set: cleanSet, turn: "w" });
      ws.send(JSON.stringify({ t: "created" }));
      return;
    }

    // 2. Guest joins the room (or dropped player rejoins)
    if (msg.t === "join") {
      const otherWs = sockets.find((s) => s !== ws && s.deserializeAttachment()?.role);

      if (!otherWs) {
        ws.send(JSON.stringify({ t: "err", msg: "Room not found or expired." }));
        ws.close(1008, "Room not found");
        return;
      }

      const otherData = otherWs.deserializeAttachment();

      // If match already started, allow the dropped player (host or guest) to reclaim their seat
      if (otherData.color) {
        const rejoiningRole = otherData.role === "host" ? "guest" : "host";
        const rejoiningColor = otherData.color === "w" ? "b" : "w";
        ws.serializeAttachment({
          role: rejoiningRole,
          name: otherData.oppName || "Player",
          oppName: otherData.name,
          color: rejoiningColor,
          set: otherData.set,
          turn: otherData.turn
        });
        otherWs.send(JSON.stringify({ t: "opp_reconnected" }));
        ws.send(JSON.stringify({ t: "rejoined" }));
        return;
      }

      const guestName = String(msg.name || "Guest").trim().slice(0, 16) || "Guest";
      const hostColor = Math.random() < 0.5 ? "w" : "b";
      const guestColor = hostColor === "w" ? "b" : "w";

      otherWs.serializeAttachment({
        ...otherData,
        color: hostColor,
        oppName: guestName,
        turn: "w"
      });

      ws.serializeAttachment({
        role: "guest",
        name: guestName,
        oppName: otherData.name,
        color: guestColor,
        set: otherData.set,
        turn: "w"
      });

      otherWs.send(JSON.stringify({ t: "start", color: hostColor, opp: guestName, set: otherData.set }));
      ws.send(JSON.stringify({ t: "start", color: guestColor, opp: otherData.name, set: otherData.set }));
      return;
    }

    // 3. Relay chess moves (only if it's this player's turn)
    if (msg.t === "m") {
      if (!me.color || me.turn !== me.color) return;
      const nextTurn = me.turn === "w" ? "b" : "w";

      for (const s of sockets) {
        const data = s.deserializeAttachment();
        if (data) s.serializeAttachment({ ...data, turn: nextTurn });
        if (s !== ws && s.readyState === WebSocket.OPEN) {
          s.send(JSON.stringify({ t: "m", f: msg.f, to: msg.to, p: msg.p || "q" }));
        }
      }
      return;
    }

    // 4. Resignation
    if (msg.t === "resign") {
      for (const s of sockets) {
        if (s !== ws && s.readyState === WebSocket.OPEN) {
          s.send(JSON.stringify({ t: "resign" }));
        }
        try { s.close(1000, "Resigned"); } catch {}
      }
    }
  }

  async webSocketClose(ws) {
    for (const s of this.ctx.getWebSockets()) {
      if (s !== ws && s.readyState === WebSocket.OPEN) {
        try {
          s.send(JSON.stringify({ t: "opp_reconnecting" }));
        } catch {}
      }
    }
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws);
  }
}
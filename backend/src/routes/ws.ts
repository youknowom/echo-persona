import type { FastifyInstance } from "fastify";
import type { AppContext } from "../context.js";

export function registerWebSocketRoutes(app: FastifyInstance, ctx: AppContext) {
  app.get("/ws", { websocket: true }, async (socket, req) => {
    const url = new URL(req.url, "http://localhost");
    const tokenFromQuery = url.searchParams.get("token");
    const authHeader = req.headers.authorization;
    const rawToken =
      tokenFromQuery ??
      (authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null);

    if (!rawToken) {
      socket.send(JSON.stringify({ event: "error", data: { code: "UNAUTHORIZED", message: "Missing token" } }));
      socket.close(1008, "Unauthorized");
      return;
    }

    let userId = "";
    try {
      const decoded = app.jwt.verify<{ sub?: string; type?: string }>(rawToken);
      if (!decoded?.sub || decoded.type !== "access") {
        throw new Error("Invalid token type");
      }
      userId = decoded.sub;
    } catch {
      socket.send(JSON.stringify({ event: "error", data: { code: "UNAUTHORIZED", message: "Invalid token" } }));
      socket.close(1008, "Unauthorized");
      return;
    }

    ctx.metrics.wsConnectionsActive += 1;

    const unsubscribe = ctx.queueBus.subscribeUser(userId, (msg) => {
      if (socket.readyState === 1) {
        socket.send(JSON.stringify({ event: msg.event, data: msg.data }));
      }
    });

    socket.send(JSON.stringify({ event: "connected", data: { userId } }));

    socket.on("message", async (raw: Buffer | ArrayBuffer | Buffer[]) => {
      try {
        const parsed = JSON.parse(raw.toString()) as {
          event?: string;
          data?: Record<string, unknown>;
        };

        if (parsed.event === "chat:send") {
          const personaId = String(parsed.data?.personaId ?? "");
          const content = String(parsed.data?.text ?? parsed.data?.content ?? "");
          const replyToId =
            typeof parsed.data?.replyToId === "string"
              ? parsed.data.replyToId
              : undefined;

          await ctx.chat.sendMessageAndStreamReply(ctx.dbCtx.db, {
            userId,
            personaId,
            content,
            replyToId,
          });
        } else if (parsed.event === "typing:start" || parsed.event === "typing:stop") {
          await ctx.queueBus.publishToUser(userId, parsed.event, parsed.data ?? {});
        } else if (parsed.event === "call:signal") {
          await ctx.queueBus.publishToUser(userId, "call:signal", parsed.data ?? {});
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "WebSocket command error";
        const code =
          (err as { code?: string } | undefined)?.code ?? "WS_ERROR";
        if (socket.readyState === 1) {
          socket.send(JSON.stringify({ event: "error", data: { code, message } }));
        }
      }
    });

    socket.on("close", () => {
      ctx.metrics.wsConnectionsActive = Math.max(0, ctx.metrics.wsConnectionsActive - 1);
      unsubscribe();
    });
  });
}

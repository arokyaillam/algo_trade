import { Elysia } from "elysia";
import cors from "@elysiajs/cors";
import { config } from "./config/config";
import { upstoxService } from "./sevices/upstox.service";
import { broadcastService } from "./sevices/broadcast.service";
import type { ServerStats } from "./types";

const startTime = Date.now();
upstoxService.connect();

const app = new Elysia()
  .use(cors())

  .get("/", (): ServerStats => ({
    message: "Market Data Stream Server",
    ...broadcastService.getStats(),
    upstoxStatus: upstoxService.isConnected(),
    timestamp: new Date().toISOString(),
    uptime: Math.floor((Date.now() - startTime) / 1000),
  }))

  .get("/health", () => ({
    status: "ok",
    upstox: upstoxService.isConnected() ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  }))

  // ✅ Clean WebSocket handler without error handler
  .ws("/stream", {
    open(ws) {
      try {
        broadcastService.addWSClient(ws);
        ws.send(
          JSON.stringify({
            type: "info",
            message: "connected",
            timestamp: new Date().toISOString(),
          })
        );
      } catch (error: any) {
        console.error("❌ Error in WS open:", error);
        ws.close(1011, "Connection error");
      }
    },
    
    message(ws, message: string) {
      try {
        console.log("📥 WS message received:", message);
        const data = JSON.parse(message);
        
        if (data.action === "subscribe" && Array.isArray(data.instruments)) {
          const success = upstoxService.customSubscribe(
            data.instruments,
            data.mode || "full"
          );
          
          ws.send(
            JSON.stringify({
              type: "subscription",
              status: success ? "success" : "failed",
              instruments: data.instruments,
              timestamp: new Date().toISOString(),
            })
          );
        } else {
          ws.send(
            JSON.stringify({
              type: "error",
              message: "Invalid message format",
              timestamp: new Date().toISOString(),
            })
          );
        }
      } catch (error: any) {
        console.error("❌ WS message error:", error);
        try {
          ws.send(
            JSON.stringify({
              type: "error",
              message: error.message || "Message processing failed",
              timestamp: new Date().toISOString(),
            })
          );
        } catch {
          // If send fails, just close the connection
          ws.close(1011, "Internal error");
        }
      }
    },
    
    close(ws) {
      try {
        broadcastService.removeWSClient(ws);
      } catch (error: any) {
        console.error("❌ Error in WS close:", error);
      }
    },
  })

  .get("/feed", ({ set }) => {
    set.headers = {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    };

    const stream = new ReadableStream({
      start(controller) {
        try {
          broadcastService.addSSEClient(controller);
          controller.enqueue(
            `data: ${JSON.stringify({
              message: "connected",
              timestamp: new Date().toISOString(),
            })}\n\n`
          );
        } catch (error) {
          console.error("❌ SSE start error:", error);
          broadcastService.removeSSEClient(controller);
        }
      },
      cancel(controller) {
        broadcastService.removeSSEClient(controller);
      },
    });

    return new Response(stream);
  })

  .get("/stream.ndjson", ({ set }) => {
    set.headers = {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-cache",
      "X-Accel-Buffering": "no",
    };

    return new Response(
      new ReadableStream({
        start(controller) {
          try {
            broadcastService.addSSEClient(controller);
            controller.enqueue(
              JSON.stringify({
                message: "connected",
                timestamp: new Date().toISOString(),
              }) + "\n"
            );
          } catch (error) {
            console.error("❌ NDJSON start error:", error);
            broadcastService.removeSSEClient(controller);
          }
        },
        cancel(controller) {
          broadcastService.removeSSEClient(controller);
        },
      })
    );
  })

  .listen(config.port);

console.log(`
🚀 Market Stream Server Started!
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🌐 HTTP:    http://localhost:${config.port}
📊 Status:  http://localhost:${config.port}/
💓 Health:  http://localhost:${config.port}/health
🔌 WS:      ws://localhost:${config.port}/stream
📡 SSE:     http://localhost:${config.port}/feed
📈 NDJSON:  http://localhost:${config.port}/stream.ndjson
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);

export default app;
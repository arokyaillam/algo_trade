import type { WSClientSet, SSEControllerSet, BroadcastData } from "../types";

class BroadcastService {
  private wsClients: WSClientSet = new Set();
  private sseClients: SSEControllerSet = new Set();

  addWSClient(client: any): void {
    this.wsClients.add(client);
    console.log(`✅ WS client connected (${this.wsClients.size})`);
  }

  removeWSClient(client: any): void {
    this.wsClients.delete(client);
    console.log(`❌ WS client disconnected (${this.wsClients.size})`);
  }

  addSSEClient(controller: ReadableStreamDefaultController<any>): void {
    this.sseClients.add(controller);
    console.log(`📡 SSE client connected (${this.sseClients.size})`);
  }

  removeSSEClient(controller: ReadableStreamDefaultController<any>): void {
    this.sseClients.delete(controller);
    console.log(`❌ SSE client disconnected (${this.sseClients.size})`);
  }

  broadcast(data: BroadcastData): void {
    const json = JSON.stringify(data);

    // Broadcast to WebSocket clients
    const deadWSClients: any[] = [];
    for (const client of this.wsClients) {
      try {
        if (client.readyState === 1) {
          client.send(json);
        } else {
          deadWSClients.push(client);
        }
      } catch (error) {
        console.error("❌ WS send error:", error);
        deadWSClients.push(client);
      }
    }
    deadWSClients.forEach((client) => this.wsClients.delete(client));

    // Broadcast to SSE clients
    const deadSSEClients: ReadableStreamDefaultController<any>[] = [];
    for (const controller of this.sseClients) {
      try {
        controller.enqueue(`data: ${json}\n\n`);
      } catch (error: any) {
        console.error("❌ SSE send error:", error.message);
        deadSSEClients.push(controller);
      }
    }
    deadSSEClients.forEach((controller) => this.sseClients.delete(controller));
  }

  getStats(): { wsClients: number; sseClients: number } {
    return {
      wsClients: this.wsClients.size,
      sseClients: this.sseClients.size,
    };
  }
}

export const broadcastService = new BroadcastService();

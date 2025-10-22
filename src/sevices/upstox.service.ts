import { WebSocket } from "ws";
import axios from "axios";
import { config } from "../config/config";
import { protobufUtil } from "../utils/protobuf.util";
import { broadcastService } from "./broadcast.service";
import type { UpstoxSubscription } from "../types";

class UpstoxService {
  private ws: WebSocket | null = null;
  private reconnectTimeout: Timer | null = null;

  async getMarketFeedUrl(): Promise<string> {
    const headers = {
      Accept: "application/json",
      Authorization: `Bearer ${config.accessToken}`,
    };
    const response = await axios.get(config.marketFeedUrl, { headers });
    return response.data.data.authorizedRedirectUri;
  }

  async connect(): Promise<void> {
    try {
      if (!protobufUtil.isInitialized()) {
        await protobufUtil.initialize();
      }

      const wsUrl = await this.getMarketFeedUrl();
      await this.connectWebSocket(wsUrl);
    } catch (error) {
      console.error("❌ Error initializing Upstox connection:", error);
      this.scheduleReconnect();
    }
  }

  private async connectWebSocket(wsUrl: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(wsUrl, { followRedirects: true });

      this.ws.on("open", () => {
        console.log("✅ Connected to Upstox");
        resolve();
        this.subscribe();
      });

      this.ws.on("close", () => {
        console.log("❌ Disconnected from Upstox");
        this.ws = null;
        this.scheduleReconnect();
      });

      this.ws.on("message", (data: Buffer) => {
        const decoded = protobufUtil.decode(data);
        if (decoded) {
          broadcastService.broadcast(decoded);
        }
      });

      this.ws.on("error", (error) => {
        console.error("❌ Upstox WS error:", error);
        reject(error);
      });
    });
  }

  private subscribe(): void {
    setTimeout(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        const subscription: UpstoxSubscription = {
          guid: "server_guid_1",
          method: "sub",
          data: {
            mode: "full",
            instrumentKeys: config.defaultInstruments,
          },
        };
        this.ws.send(Buffer.from(JSON.stringify(subscription)));
        console.log("📡 Subscribed to instruments:", config.defaultInstruments);
      }
    }, config.subscriptionDelay);
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }
    console.log(`🔄 Reconnecting in ${config.reconnectDelay / 1000}s...`);
    this.reconnectTimeout = setTimeout(() => {
      this.connect();
    }, config.reconnectDelay);
  }

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  customSubscribe(instruments: string[], mode: "full" | "ltpc" | "quote" = "full"): boolean {
    if (!this.isConnected()) {
      console.error("❌ Cannot subscribe: Not connected to Upstox");
      return false;
    }

    const subscription: UpstoxSubscription = {
      guid: `custom_${Date.now()}`,
      method: "sub",
      data: { mode, instrumentKeys: instruments },
    };

    this.ws!.send(Buffer.from(JSON.stringify(subscription)));
    console.log("📡 Custom subscription sent:", instruments);
    return true;
  }
}

export const upstoxService = new UpstoxService();
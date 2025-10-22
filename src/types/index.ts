import type { WebSocket as WSClient } from "ws";

export interface MarketFeedConfig {
  accessToken: string;
  apiUrl: string;
}

export interface StreamClient {
  id: string;
  type: "websocket" | "sse" | "ndjson";
  connectedAt: Date;
}

export interface UpstoxSubscription {
  guid: string;
  method: "sub" | "unsub";
  data: {
    mode: "full" | "ltpc" | "quote";
    instrumentKeys: string[] | readonly string[];
  };
}

export interface FeedResponse {
  feeds?: Record<string, any>;
  type?: string;
}

export interface ServerStats {
  message: string;
  wsClients: number;
  sseClients: number;
  upstoxStatus: boolean;
  timestamp: string;
  uptime: number;
}

export interface BroadcastData {
  type?: string;
  message?: string;
  timestamp?: string;
  feeds?: Record<string, any>;
  [key: string]: any;
}

export type WSClientSet = Set<WSClient>;
export type SSEControllerSet = Set<ReadableStreamDefaultController<any>>;
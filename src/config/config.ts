export const config = {
  accessToken: process.env.ACCESS_TOKEN || "ACCESS_TOKEN",
  port: parseInt(process.env.PORT || "3000", 10),
  protoPath: process.env.PROTO_PATH || "./proto/MarketDataFeedV3.proto",
  marketFeedUrl: "https://api.upstox.com/v3/feed/market-data-feed/authorize",
  reconnectDelay: 5000,
  subscriptionDelay: 1000,
  defaultInstruments: ["NSE_INDEX|Nifty 50", "NSE_INDEX|Nifty Bank"],
} as const;
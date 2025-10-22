import protobuf from "protobufjs";
import type { FeedResponse } from "../types";
import { config } from "../config/config";

class ProtobufUtil {
  private root: protobuf.Root | null = null;

  async initialize(): Promise<void> {
    try {
      this.root = await protobuf.load(config.protoPath);
      console.log("✅ Protobuf initialized");
    } catch (error) {
      console.error("❌ Protobuf initialization failed:", error);
      throw error;
    }
  }

  decode(buffer: Buffer): FeedResponse | null {
    if (!this.root) {
      console.warn("⚠️ Protobuf not initialized yet!");
      return null;
    }

    try {
      const FeedResponse = this.root.lookupType(
        "com.upstox.marketdatafeederv3udapi.rpc.proto.FeedResponse"
      );
      return FeedResponse.decode(buffer) as unknown as FeedResponse;
    } catch (error) {
      console.error("❌ Protobuf decode error:", error);
      return null;
    }
  }

  isInitialized(): boolean {
    return this.root !== null;
  }
}

export const protobufUtil = new ProtobufUtil();
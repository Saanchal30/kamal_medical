import mongoose from "mongoose";
import { env } from "./env.js";

const READY_STATES: Record<number, string> = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

let listenersAttached = false;

function attachListeners(): void {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on("connected", () => {
    console.info("[MongoDB] Connection established.");
  });

  mongoose.connection.on("disconnected", () => {
    console.warn("[MongoDB] Connection lost.");
  });

  mongoose.connection.on("error", (err) => {
    console.error("[MongoDB] Connection error:", err);
  });
}

export async function connectDatabase(): Promise<void> {
  attachListeners();
  mongoose.set("strictQuery", true);

  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
    autoIndex: !env.isProduction,
  });
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseStatus(): {
  state: string;
  connected: boolean;
  name: string | null;
} {
  const readyState = mongoose.connection.readyState;
  return {
    state: READY_STATES[readyState] ?? "unknown",
    connected: readyState === 1,
    name: readyState === 1 ? mongoose.connection.name : null,
  };
}

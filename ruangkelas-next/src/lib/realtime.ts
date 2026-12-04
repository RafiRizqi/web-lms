import { EventEmitter } from "node:events";

export interface RealtimeEvent {
  topic: string;
  at: number;
}

const globalForRealtime = globalThis as unknown as {
  rkRealtimeBus?: EventEmitter;
};

const bus = globalForRealtime.rkRealtimeBus ?? new EventEmitter();
bus.setMaxListeners(200);

if (!globalForRealtime.rkRealtimeBus) {
  globalForRealtime.rkRealtimeBus = bus;
}

export function emitRealtimeUpdate(topic: string): void {
  const payload: RealtimeEvent = { topic, at: Date.now() };
  bus.emit("update", payload);
}

export function subscribeRealtime(listener: (event: RealtimeEvent) => void): () => void {
  bus.on("update", listener);
  return () => {
    bus.off("update", listener);
  };
}

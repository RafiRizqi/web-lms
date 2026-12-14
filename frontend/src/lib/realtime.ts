export type RealtimeEventName =
  | 'connected'
  | 'notification:new'
  | 'attendance:updated'
  | 'assignment:updated'
  | 'material:updated'
  | 'session:updated'
  | 'comment:updated'
  | 'announcement:updated';

export type RealtimeStatus = 'disconnected' | 'connecting' | 'connected';

type EventHandler = (payload: Record<string, unknown>) => void;
type StatusHandler = (status: RealtimeStatus) => void;

const EVENT_NAMES: RealtimeEventName[] = [
  'connected',
  'notification:new',
  'attendance:updated',
  'assignment:updated',
  'material:updated',
  'session:updated',
  'comment:updated',
  'announcement:updated',
];

let source: EventSource | null = null;
let currentToken: string | null = null;
let status: RealtimeStatus = 'disconnected';
let networkListenersBound = false;

function bindNetworkListeners() {
  if (networkListenersBound || typeof window === 'undefined') return;
  networkListenersBound = true;
  window.addEventListener('offline', () => {
    setStatus('disconnected');
  });
  window.addEventListener('online', () => {
    if (currentToken && source?.readyState === EventSource.OPEN) {
      setStatus('connected');
    } else if (currentToken) {
      const token = currentToken;
      disconnectRealtime();
      connectRealtime(token);
    }
  });
}

const listeners = new Map<RealtimeEventName, Set<EventHandler>>();
const statusListeners = new Set<StatusHandler>();

function setStatus(next: RealtimeStatus) {
  if (status === next) return;
  status = next;
  for (const fn of statusListeners) {
    fn(status);
  }
}

export function getRealtimeStatus(): RealtimeStatus {
  return status;
}

export function subscribeRealtimeStatus(handler: StatusHandler): () => void {
  statusListeners.add(handler);
  handler(status);
  return () => {
    statusListeners.delete(handler);
  };
}

export function subscribeRealtime(eventName: RealtimeEventName, handler: EventHandler): () => void {
  let set = listeners.get(eventName);
  if (!set) {
    set = new Set();
    listeners.set(eventName, set);
  }
  set.add(handler);
  return () => {
    set?.delete(handler);
  };
}

export function connectRealtime(token: string): void {
  bindNetworkListeners();
  if (source && currentToken === token) {
    return;
  }

  disconnectRealtime();
  currentToken = token;
  setStatus('connecting');

  const es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
  source = es;

  es.onopen = () => {
    setStatus('connected');
  };

  es.onerror = () => {
    if (es.readyState === EventSource.CLOSED) {
      setStatus('disconnected');
    } else {
      setStatus('connecting');
    }
  };

  for (const eventName of EVENT_NAMES) {
    es.addEventListener(eventName, (event) => {
      const msg = event as MessageEvent<string>;
      let parsed: Record<string, unknown> = {};
      try {
        parsed = msg.data ? (JSON.parse(msg.data) as Record<string, unknown>) : {};
      } catch {
        parsed = {};
      }
      if (eventName === 'connected') {
        setStatus('connected');
      }
      const handlers = listeners.get(eventName);
      if (!handlers) return;
      for (const fn of handlers) {
        fn(parsed);
      }
    });
  }
}

export function disconnectRealtime(): void {
  if (source) {
    source.close();
    source = null;
  }
  currentToken = null;
  setStatus('disconnected');
}

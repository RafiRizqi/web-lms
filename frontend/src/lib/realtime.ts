export type RealtimeEventName =
  | 'connected'
  | 'notification:new'
  | 'notification:updated'
  | 'attendance:updated'
  | 'assignment:updated'
  | 'material:updated'
  | 'session:updated'
  | 'comment:updated'
  | 'announcement:updated'
  | 'quiz:updated'
  | 'gradebook:updated';

export type RealtimeStatus = 'disconnected' | 'connecting' | 'connected';

type EventHandler = (payload: Record<string, unknown>) => void;
type StatusHandler = (status: RealtimeStatus) => void;

const EVENT_NAMES: RealtimeEventName[] = [
  'connected',
  'notification:new',
  'notification:updated',
  'attendance:updated',
  'assignment:updated',
  'material:updated',
  'session:updated',
  'comment:updated',
  'announcement:updated',
  'quiz:updated',
  'gradebook:updated',
];

let source: EventSource | null = null;
let shouldStayConnected = false;
let status: RealtimeStatus = 'disconnected';
let networkListenersBound = false;

function bindNetworkListeners() {
  if (networkListenersBound || typeof window === 'undefined') return;
  networkListenersBound = true;
  window.addEventListener('offline', () => {
    setStatus('disconnected');
  });
  window.addEventListener('online', () => {
    if (shouldStayConnected && source?.readyState === EventSource.OPEN) {
      setStatus('connected');
    } else if (shouldStayConnected) {
      disconnectRealtime();
      connectRealtime();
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

export function dispatchLocalRealtime(
  eventName: RealtimeEventName,
  payload: Record<string, unknown> = {},
): void {
  const handlers = listeners.get(eventName);
  if (!handlers) return;
  for (const fn of handlers) {
    fn(payload);
  }
}

export function connectRealtime(): void {
  bindNetworkListeners();
  if (source && shouldStayConnected) {
    return;
  }

  disconnectRealtime();
  shouldStayConnected = true;
  setStatus('connecting');

  const es = new EventSource('/api/events', { withCredentials: true });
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
  shouldStayConnected = false;
  if (source) {
    source.close();
    source = null;
  }
  setStatus('disconnected');
}

import { apiRequest } from './api';

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const PREFETCH_TTL_MS = 15_000;

let cachedEntry: CacheEntry<unknown> | null = null;
let inflightPromise: Promise<void> | null = null;

export function prefetchDashboard(): Promise<void> {
  if (inflightPromise) return inflightPromise;

  inflightPromise = apiRequest<unknown>('/dashboard')
    .then((data) => {
      cachedEntry = { data, fetchedAt: Date.now() };
    })
    .catch(() => {
      // Ignore prefetch errors; DashboardPage falls back to normal fetch
    })
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}

export function consumePrefetchedDashboard<T>(): T | null {
  if (!cachedEntry) return null;
  const age = Date.now() - cachedEntry.fetchedAt;
  const data = age <= PREFETCH_TTL_MS ? (cachedEntry.data as T) : null;
  cachedEntry = null;
  return data;
}

export function clearDashboardCache(): void {
  cachedEntry = null;
  inflightPromise = null;
}

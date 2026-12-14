export const TOKEN_STORAGE_KEY = 'rafihub_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    formData?: FormData;
  } = {},
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {};

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  const response = await fetch(`/api${path}`, {
    method: options.method || 'GET',
    headers,
    body,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const message =
      (data && typeof data.error === 'string' && data.error) ||
      `Permintaan gagal (kode ${response.status}).`;
    throw new ApiError(message, response.status);
  }

  return data as T;
}

export function getAuthenticatedFileUrl(storedPath: string): string {
  const token = getStoredToken() || '';
  return `/api/files/${storedPath}?token=${encodeURIComponent(token)}`;
}

export function getAuthenticatedDownloadUrl(apiPath: string): string {
  const token = getStoredToken() || '';
  const sep = apiPath.includes('?') ? '&' : '?';
  return `/api${apiPath}${sep}token=${encodeURIComponent(token)}`;
}

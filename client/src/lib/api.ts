const API_BASE = '/api';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  const { timeoutMs = 25_000, ...fetchOpts } = options;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(fetchOpts.headers as Record<string, string> | undefined),
  };

  const controller = new AbortController();
  const externalSignal = fetchOpts.signal;
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
  }
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...fetchOpts,
      headers,
      credentials: 'include',
      signal: controller.signal,
    });
  } catch (err) {
    window.clearTimeout(timer);
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('La solicitud tardó demasiado. Verifica tu conexión e intenta nuevamente.', 408);
    }
    throw new ApiError('Sin conexión con el servidor. Verifica tu red e intenta nuevamente.', 0);
  }
  window.clearTimeout(timer);

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
      try {
        localStorage.removeItem('loa_token');
      } catch {
        // ignore
      }
      window.dispatchEvent(new CustomEvent('loa:unauthorized'));
    }

    const rawErr = data?.error ?? data?.message;
    let errMsg = `Error ${res.status}`;
    if (typeof rawErr === 'string' && rawErr.trim()) {
      errMsg = rawErr;
    } else if (rawErr && typeof rawErr === 'object') {
      const obj = rawErr as Record<string, unknown>;
      if (typeof obj.message === 'string' && obj.message.trim()) {
        errMsg = obj.message;
      } else if (typeof obj.detail === 'string' && obj.detail.trim()) {
        errMsg = obj.detail;
      } else if (typeof obj.error === 'string' && obj.error.trim()) {
        errMsg = obj.error;
      } else if (Array.isArray(obj.details) && obj.details.length > 0) {
        errMsg = obj.details
          .map((d) => (typeof d === 'string' ? d : (d as Record<string, unknown>)?.message || JSON.stringify(d)))
          .join(' · ');
      } else {
        errMsg = JSON.stringify(rawErr);
      }
    }
    throw new ApiError(errMsg, res.status);
  }
  return data as T;
}

export function formatCurrency(value: number, currency = 'USD'): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return 'Sin fecha';
  return new Date(dateStr).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
}

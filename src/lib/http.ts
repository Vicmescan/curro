export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

interface FetchJsonOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

/** `fetch` + JSON con timeout, cancelación y errores legibles. */
export async function fetchJson<T>(url: string, options: FetchJsonOptions = {}): Promise<T> {
  const { headers, signal, timeoutMs = 15_000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json', ...headers },
      signal: controller.signal,
    });
    if (!res.ok) {
      const reason =
        res.status === 429
          ? 'demasiadas peticiones, prueba en un minuto'
          : res.status === 404
            ? 'no encontrado'
            : `error HTTP ${res.status}`;
      throw new HttpError(res.status, reason);
    }
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('json')) {
      throw new HttpError(res.status, 'respuesta inesperada (no es JSON)');
    }
    return (await res.json()) as T;
  } catch (error) {
    if (controller.signal.aborted && !signal?.aborted) {
      throw new Error('tiempo de espera agotado');
    }
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message === 'Network request failed' ? 'sin conexión' : error.message;
  }
  return String(error);
}

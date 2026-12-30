import type { NextFunction, Request, Response } from 'express';

/**
 * Cabeceras de seguridad HTTP sin dependencias externas.
 */
export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

interface RateLimitOptions {
  windowMs: number;
  max: number;
  keyPrefix: string;
  message?: string;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const allBuckets = new Map<string, RateBucket>();

// Limpieza periódica para no acumular memoria
setInterval(() => {
  const now = Date.now();
  for (const [k, b] of allBuckets.entries()) {
    if (b.resetAt <= now) allBuckets.delete(k);
  }
}, 60_000).unref();

/**
 * Rate limiter en memoria por IP (y prefijo de ruta).
 */
export function rateLimit(opts: RateLimitOptions) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${opts.keyPrefix}:${ip}`;
    const now = Date.now();

    let bucket = allBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 1, resetAt: now + opts.windowMs };
      allBuckets.set(key, bucket);
      next();
      return;
    }

    bucket.count += 1;
    if (bucket.count > opts.max) {
      const retrySec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      res.status(429).json({
        error: opts.message || `Demasiados intentos. Espera ${retrySec} segundos e intenta nuevamente.`,
      });
      return;
    }
    next();
  };
}

const SAFE_IMAGE_DATA_RE = /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,[A-Za-z0-9+/=\s]+$/i;
const SAFE_VIDEO_DATA_RE = /^data:video\/(mp4|webm|quicktime);base64,[A-Za-z0-9+/=\s]+$/i;

/**
 * Valida URLs de imágenes/evidencias (http/https o dataUrl seguro).
 * Rechaza data:image/svg+xml, data:text/html, javascript:, etc.
 */
export function isSafeMediaUrl(
  value: string,
  options?: { allowVideo?: boolean; maxBytes?: number },
): boolean {
  const trimmed = (value || '').trim();
  if (!trimmed) return true;
  if (/^https?:\/\//i.test(trimmed)) return trimmed.length <= 2048;

  const isImg = SAFE_IMAGE_DATA_RE.test(trimmed);
  const isVid = Boolean(options?.allowVideo) && SAFE_VIDEO_DATA_RE.test(trimmed);
  if (!isImg && !isVid) return false;

  const maxBytes = options?.maxBytes ?? 4 * 1024 * 1024;
  // Base64 ocupa ~4/3 del tamaño original
  const approxBytes = Math.floor((trimmed.length * 3) / 4);
  return approxBytes <= maxBytes;
}

import zlib from 'node:zlib';
import type { NextFunction, Request, Response } from 'express';

const COMPRESSIBLE_RE =
  /^(text\/|application\/(json|javascript|ecmascript|xml|xhtml\+xml|wasm|manifest\+json)|image\/svg\+xml)/i;

/**
 * Middleware ligero de compresión HTTP (gzip / brotli) sin dependencias externas.
 * Omite streams SSE (text/event-stream) y archivos binarios ya comprimidos.
 */
export function httpCompression(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }

  // Nunca comprimir endpoints SSE
  if (
    req.path.endsWith('/stream') ||
    (typeof req.headers.accept === 'string' && req.headers.accept.includes('text/event-stream'))
  ) {
    next();
    return;
  }

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  const useBrotli = /\bbr\b/i.test(acceptEncoding);
  const useGzip = /\bgzip\b/i.test(acceptEncoding);
  if (!useBrotli && !useGzip) {
    next();
    return;
  }

  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);
  const origFlushHeaders = res.flushHeaders?.bind(res);

  let compressor: zlib.Gzip | zlib.BrotliCompress | null = null;
  let decided = false;

  const shouldCompress = (): boolean => {
    if (res.getHeader('Content-Encoding')) return false;
    const ct = String(res.getHeader('Content-Type') || '');
    if (!ct || ct.toLowerCase().includes('text/event-stream')) return false;
    if (!COMPRESSIBLE_RE.test(ct)) return false;
    const len = Number(res.getHeader('Content-Length'));
    if (Number.isFinite(len) && len > 0 && len < 1024) return false;
    return true;
  };

  const initCompressor = () => {
    if (decided) return;
    decided = true;
    if (!shouldCompress()) return;

    res.removeHeader('Content-Length');
    const prevVary = String(res.getHeader('Vary') || '');
    if (!prevVary.toLowerCase().includes('accept-encoding')) {
      res.setHeader('Vary', prevVary ? `${prevVary}, Accept-Encoding` : 'Accept-Encoding');
    }

    if (useBrotli) {
      res.setHeader('Content-Encoding', 'br');
      compressor = zlib.createBrotliCompress({
        params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
      });
    } else {
      res.setHeader('Content-Encoding', 'gzip');
      compressor = zlib.createGzip({ level: 6 });
    }

    const active = compressor;
    active.on('data', (chunk: Buffer) => {
      if (origWrite(chunk) === false) {
        active.pause();
      }
    });
    active.on('drain', () => {
      res.emit('drain');
    });
    active.on('end', () => {
      origEnd();
    });
    active.on('error', () => {
      origEnd();
    });
    res.on('drain', () => {
      active.resume();
    });
    res.on('close', () => {
      if (!active.destroyed) active.destroy();
    });
  };

  res.write = function (chunk: any, encoding?: any, cb?: any): boolean {
    if (!decided) initCompressor();
    if (compressor) {
      return compressor.write(chunk, encoding, cb);
    }
    return origWrite(chunk, encoding, cb);
  } as typeof res.write;

  res.end = function (chunk?: any, encoding?: any, cb?: any): Response {
    if (!decided) initCompressor();
    if (compressor) {
      if (chunk !== undefined && typeof chunk !== 'function') {
        compressor.end(chunk, encoding, cb);
      } else {
        compressor.end(typeof chunk === 'function' ? chunk : cb);
      }
      return res;
    }
    return origEnd(chunk, encoding, cb);
  } as typeof res.end;

  if (origFlushHeaders) {
    res.flushHeaders = function () {
      if (!decided) initCompressor();
      return origFlushHeaders();
    };
  }

  next();
}

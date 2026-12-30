import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.js';
import { parseMikroTikConnection, testMikroTikConnection } from '../lib/mikrotik.js';
import { testSmartOltConnection } from '../lib/smartolt.js';
import { assertSafeUrl } from '../lib/productScraper.js';

const router = Router();

const connectionSchema = z.object({
  name: z.string().min(2, 'Nombre requerido'),
  provider: z.string().min(2, 'Proveedor requerido'),
  baseUrl: z.string().optional(),
  apiKey: z.string().optional(),
  webhookSecret: z.string().optional(),
  isActive: z.boolean().optional(),
});

function maskApiKey(key?: string | null): string {
  if (!key) return '';
  if (key.length <= 6) return '••••••';
  const prefix = key.length > 10 ? key.slice(0, 3) : '';
  return `${prefix}••••${key.slice(-4)}`;
}

function serializeConnection<T extends { apiKey: string; webhookSecret?: string | null }>(conn: T) {
  return {
    ...conn,
    hasKey: Boolean(conn.apiKey),
    apiKey: maskApiKey(conn.apiKey),
    hasWebhookSecret: Boolean(conn.webhookSecret),
    webhookSecret: maskApiKey(conn.webhookSecret),
  };
}

router.get(
  '/google-maps-key',
  requireAuth,
  requirePermission('clientes.ver', 'actas.ver', 'red.ver', 'config.ver', 'api.gestionar'),
  async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const conns = await prisma.apiConnection.findMany({
    where: { tenantId, isActive: true },
    orderBy: { updatedAt: 'desc' },
    select: { provider: true, name: true, baseUrl: true, apiKey: true },
  });
  const conn = conns.find((c) => {
    const p = (c.provider || '').toLowerCase();
    const n = (c.name || '').toLowerCase();
    const b = (c.baseUrl || '').toLowerCase();
    return p.includes('google') || n.includes('google maps') || b.includes('maps.googleapis.com');
  });
  res.json({ apiKey: conn?.apiKey?.trim() || '' });
});

router.get('/', requireAuth, requirePermission('api.gestionar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const connections = await prisma.apiConnection.findMany({
    where: { tenantId },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ connections: connections.map(serializeConnection) });
});

router.post('/', requireAuth, requirePermission('api.gestionar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const parsed = connectionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  const connection = await prisma.apiConnection.create({
    data: {
      tenantId,
      name: parsed.data.name,
      provider: parsed.data.provider,
      baseUrl: parsed.data.baseUrl ?? '',
      apiKey: parsed.data.apiKey ?? '',
      webhookSecret: parsed.data.webhookSecret ?? '',
      isActive: parsed.data.isActive ?? true,
    },
  });

  res.status(201).json({ connection: serializeConnection(connection) });
});

router.patch('/:id', requireAuth, requirePermission('api.gestionar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const id = String(req.params.id);
  const parsed = connectionSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos inválidos' });
    return;
  }

  const data = { ...parsed.data };
  // Evitar sobrescribir la llave o webhookSecret real si el cliente reenvía el valor enmascarado
  if (typeof data.apiKey === 'string' && data.apiKey.includes('••••')) {
    delete data.apiKey;
  }
  if (typeof data.webhookSecret === 'string' && data.webhookSecret.includes('••••')) {
    delete data.webhookSecret;
  }

  await prisma.apiConnection.updateMany({
    where: { id, tenantId },
    data,
  });

  const connection = await prisma.apiConnection.findFirst({ where: { id, tenantId } });
  if (!connection) {
    res.status(404).json({ error: 'Conexión no encontrada.' });
    return;
  }
  res.json({ connection: serializeConnection(connection) });
});

router.post('/test-draft', requireAuth, requirePermission('api.gestionar'), async (req: AuthRequest, res) => {
  const provider = String(req.body?.provider ?? '');
  const baseUrl = String(req.body?.baseUrl ?? '').trim();
  const apiKey = String(req.body?.apiKey ?? '').trim();
  const connId = typeof req.body?.id === 'string' ? req.body.id : '';

  let effectiveKey = apiKey;
  if ((!effectiveKey || effectiveKey.includes('••••')) && connId) {
    const existing = await prisma.apiConnection.findFirst({
      where: { id: connId, tenantId: req.user!.tenantId },
      select: { apiKey: true, baseUrl: true },
    });
    // Nunca sustituir la llave guardada si el cliente cambió el host/baseUrl (evita exfiltración SSRF)
    const savedNorm = (existing?.baseUrl || '').trim().replace(/\/+$/, '').toLowerCase();
    const reqNorm = baseUrl.replace(/\/+$/, '').toLowerCase();
    if (existing?.apiKey && savedNorm && savedNorm === reqNorm) {
      effectiveKey = existing.apiKey;
    } else if (existing?.apiKey && savedNorm !== reqNorm) {
      res.status(400).json({
        ok: false,
        status: 'Si cambias la URL base debes volver a ingresar la API Key por seguridad.',
      });
      return;
    }
  }

  if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
    res.status(400).json({ ok: false, status: 'URL base inválida o vacía' });
    return;
  }

  const isMikroTikCheck = /mikrotik|routeros/i.test(provider);
  if (!isMikroTikCheck) {
    try {
      await assertSafeUrl(baseUrl);
    } catch (err) {
      res.status(400).json({
        ok: false,
        status: err instanceof Error ? err.message : 'URL no permitida por seguridad.',
      });
      return;
    }
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const isOctuvia = /octuvia/i.test(provider) || /octuvia\.com/i.test(baseUrl);
    const isFacturalo = /facturalo/i.test(provider) || /facturalo\.pe/i.test(baseUrl);
    const isGoogleMaps = /google/i.test(provider) || /maps\.googleapis\.com/i.test(baseUrl);
    const isMikroTik = /mikrotik|routeros/i.test(provider);
    const isSmartOlt = /smartolt/i.test(provider) || /smartolt\.com/i.test(baseUrl);

    if (isMikroTik) {
      clearTimeout(timeout);
      const cfg = parseMikroTikConnection({ name: provider, baseUrl, apiKey: effectiveKey });
      const result = await testMikroTikConnection(cfg);
      res.json({ ok: result.success, status: result.message });
      return;
    }

    if (isSmartOlt) {
      clearTimeout(timeout);
      try {
        const result = await testSmartOltConnection(baseUrl, effectiveKey);
        res.json({ ok: true, status: result.message });
      } catch (err) {
        res.json({ ok: false, status: err instanceof Error ? err.message : 'Error en SmartOLT' });
      }
      return;
    }

    if (isGoogleMaps) {
      if (!effectiveKey) {
        clearTimeout(timeout);
        res.status(400).json({ ok: false, status: 'Ingresa tu API Key de Google Maps para probar' });
        return;
      }
      const r = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=Lima,Peru&key=${encodeURIComponent(effectiveKey)}`,
        { signal: controller.signal },
      );
      clearTimeout(timeout);
      const json = (await r.json().catch(() => ({}))) as any;
      const ok = r.ok && (json?.status === 'OK' || json?.status === 'ZERO_RESULTS');
      res.json({
        ok,
        httpStatus: r.status,
        status: ok
          ? 'Conectado a Google Maps API correctamente'
          : json?.error_message || `Error Google Maps (${json?.status || r.status})`,
      });
      return;
    }

    if (isOctuvia) {
      if (!effectiveKey) {
        clearTimeout(timeout);
        res.status(400).json({ ok: false, status: 'Ingresa una API Key de Octuvia para probar' });
        return;
      }
      const base = baseUrl.replace(/\/+$/, '');
      const r = await fetch(`${base}/accounts?limit=1`, {
        method: 'GET',
        headers: {
          Authorization: effectiveKey.startsWith('Bearer ') ? effectiveKey : `Bearer ${effectiveKey}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const ok = r.ok;
      res.json({
        ok,
        httpStatus: r.status,
        status: ok ? `Conectado correctamente (HTTP ${r.status})` : `Error de auth o API (HTTP ${r.status})`,
      });
      return;
    }

    if (isFacturalo) {
      if (!effectiveKey) {
        clearTimeout(timeout);
        res.status(400).json({ ok: false, status: 'Ingresa tu API Token (sk_test_ / sk_live_) de Facturalo.pe' });
        return;
      }
      const base = baseUrl.replace(/\/+$/, '');
      const rawToken = effectiveKey.replace(/^Bearer\s+/i, '');
      // Facturalo.pe API v3 envía el token tal cual (sin Bearer)
      const testPath = rawToken.startsWith('user_sk_') ? '/empresas' : '/consulta/ruc/20100047218';
      const r = await fetch(`${base}${testPath}`, {
        method: 'GET',
        headers: {
          Authorization: rawToken,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const json = (await r.json().catch(() => ({}))) as any;
      const ok = r.ok && json?.success !== false;
      const envLabel = rawToken.startsWith('sk_live_')
        ? 'Live'
        : rawToken.startsWith('sk_test_')
        ? 'Demo'
        : rawToken.startsWith('user_sk_')
        ? 'Cuenta'
        : '';
      const status = ok
        ? `Conectado a Facturalo.pe${envLabel ? ` (${envLabel})` : ''} (HTTP ${r.status})`
        : json?.message || (r.status === 401 || r.status === 403
            ? `Token inválido o sin permiso (HTTP ${r.status})`
            : `Error en Facturalo.pe (HTTP ${r.status})`);
      res.json({ ok, httpStatus: r.status, status });
      return;
    }

    const r = await fetch(baseUrl, { method: 'HEAD', signal: controller.signal });
    clearTimeout(timeout);
    res.json({ ok: r.ok, httpStatus: r.status, status: `Respuesta HTTP ${r.status}` });
  } catch {
    res.status(502).json({ ok: false, status: 'Sin respuesta del endpoint' });
  }
});

router.post('/:id/test', requireAuth, requirePermission('api.gestionar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const id = String(req.params.id);
  const conn = await prisma.apiConnection.findFirst({ where: { id, tenantId } });
  if (!conn) {
    res.status(404).json({ error: 'Conexión no encontrada.' });
    return;
  }

  let status = 'Configurada correctamente';
  if (conn.baseUrl && /^https?:\/\//i.test(conn.baseUrl)) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const isOctuvia =
        /octuvia/i.test(conn.provider) ||
        /octuvia/i.test(conn.name) ||
        /octuvia\.com/i.test(conn.baseUrl);
      const isFacturalo =
        /facturalo/i.test(conn.provider) ||
        /facturalo/i.test(conn.name) ||
        /facturalo\.pe/i.test(conn.baseUrl);
      const isGoogleMaps =
        /google/i.test(conn.provider) ||
        /google maps/i.test(conn.name) ||
        /maps\.googleapis\.com/i.test(conn.baseUrl);
      const isMikroTik = /mikrotik|routeros/i.test(conn.provider) || /mikrotik/i.test(conn.name);
      const isSmartOlt =
        /smartolt/i.test(conn.provider) ||
        /smartolt/i.test(conn.name) ||
        /smartolt\.com/i.test(conn.baseUrl);

      let r: Response;
      if (isMikroTik) {
        const cfg = parseMikroTikConnection(conn);
        const result = await testMikroTikConnection(cfg);
        status = result.message;
      } else if (isSmartOlt) {
        try {
          const result = await testSmartOltConnection(conn.baseUrl, conn.apiKey);
          status = result.message;
        } catch (err) {
          status = err instanceof Error ? err.message : 'Error en SmartOLT';
        }
      } else if (isGoogleMaps) {
        if (!conn.apiKey) {
          status = 'Falta API Key de Google Maps';
        } else {
          r = await fetch(
            `https://maps.googleapis.com/maps/api/geocode/json?address=Lima,Peru&key=${encodeURIComponent(conn.apiKey.trim())}`,
            { signal: controller.signal },
          );
          const json = (await r.json().catch(() => ({}))) as any;
          const ok = r.ok && (json?.status === 'OK' || json?.status === 'ZERO_RESULTS');
          status = ok
            ? 'Conectado a Google Maps API'
            : json?.error_message || `Error Google Maps (${json?.status || r.status})`;
        }
      } else if (isOctuvia && conn.apiKey) {
        const base = conn.baseUrl.replace(/\/+$/, '');
        const token = conn.apiKey.trim();
        r = await fetch(`${base}/accounts?limit=1`, {
          method: 'GET',
          headers: {
            Authorization: token.startsWith('Bearer ') ? token : `Bearer ${token}`,
            Accept: 'application/json',
          },
          signal: controller.signal,
        });
        status = r.ok ? `Conectado (HTTP ${r.status})` : `Error de auth o API (HTTP ${r.status})`;
      } else if (isFacturalo) {
        if (!conn.apiKey) {
          status = 'Falta API Token de Facturalo.pe (sk_test_ / sk_live_)';
        } else {
          const base = conn.baseUrl.replace(/\/+$/, '');
          const rawToken = conn.apiKey.trim().replace(/^Bearer\s+/i, '');
          const testPath = rawToken.startsWith('user_sk_') ? '/empresas' : '/consulta/ruc/20100047218';
          r = await fetch(`${base}${testPath}`, {
            method: 'GET',
            headers: {
              Authorization: rawToken,
              Accept: 'application/json',
            },
            signal: controller.signal,
          });
          const json = (await r.json().catch(() => ({}))) as any;
          const ok = r.ok && json?.success !== false;
          const envLabel = rawToken.startsWith('sk_live_')
            ? 'Live'
            : rawToken.startsWith('sk_test_')
            ? 'Demo'
            : rawToken.startsWith('user_sk_')
            ? 'Cuenta'
            : '';
          status = ok
            ? `Conectado a Facturalo.pe${envLabel ? ` (${envLabel})` : ''} (HTTP ${r.status})`
            : json?.message || (r.status === 401 || r.status === 403
                ? `Token inválido o sin permiso (HTTP ${r.status})`
                : `Error en Facturalo.pe (HTTP ${r.status})`);
        }
      } else {
        r = await fetch(conn.baseUrl, { method: 'HEAD', signal: controller.signal });
        status = `Respuesta HTTP ${r.status}`;
      }
      clearTimeout(timeout);
    } catch {
      status = 'Sin respuesta del endpoint';
    }
  } else if (!conn.apiKey) {
    status = 'Falta API Key o URL';
  }

  const updated = await prisma.apiConnection.update({
    where: { id },
    data: { lastCheckAt: new Date(), lastStatus: status },
  });

  res.json({ connection: serializeConnection(updated) });
});

router.delete('/:id', requireAuth, requirePermission('api.gestionar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const id = String(req.params.id);
  await prisma.apiConnection.deleteMany({ where: { id, tenantId } });
  res.json({ ok: true });
});

export default router;

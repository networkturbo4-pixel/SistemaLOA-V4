import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.js';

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
      select: { apiKey: true },
    });
    if (existing?.apiKey) effectiveKey = existing.apiKey;
  }

  if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
    res.status(400).json({ ok: false, status: 'URL base inválida o vacía' });
    return;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const isOctuvia = /octuvia/i.test(provider) || /octuvia\.com/i.test(baseUrl);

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
      const timeout = setTimeout(() => controller.abort(), 5000);
      const isOctuvia =
        /octuvia/i.test(conn.provider) ||
        /octuvia/i.test(conn.name) ||
        /octuvia\.com/i.test(conn.baseUrl);

      let r: Response;
      if (isOctuvia && conn.apiKey) {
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

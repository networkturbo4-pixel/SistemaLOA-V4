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
  isActive: z.boolean().optional(),
});

function maskApiKey(key?: string | null): string {
  if (!key) return '';
  if (key.length <= 6) return '••••••';
  const prefix = key.length > 10 ? key.slice(0, 3) : '';
  return `${prefix}••••${key.slice(-4)}`;
}

function serializeConnection<T extends { apiKey: string }>(conn: T) {
  return {
    ...conn,
    hasKey: Boolean(conn.apiKey),
    apiKey: maskApiKey(conn.apiKey),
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
  // Evitar sobrescribir la llave real si el cliente reenvía el valor enmascarado
  if (typeof data.apiKey === 'string' && data.apiKey.includes('••••')) {
    delete data.apiKey;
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
      const timeout = setTimeout(() => controller.abort(), 3500);
      const r = await fetch(conn.baseUrl, { method: 'HEAD', signal: controller.signal });
      clearTimeout(timeout);
      status = `Respuesta HTTP ${r.status}`;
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

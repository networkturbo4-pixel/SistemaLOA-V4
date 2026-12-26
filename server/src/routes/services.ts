import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.js';

const router = Router();

const serviceSchema = z.object({
  category: z.string().min(1, 'Categoría requerida').default('Internet Fibra'),
  status: z.enum(['Activo', 'Inactivo', 'Pausado']).default('Activo'),
  name: z.string().min(2, 'Nombre del servicio requerido'),
  internalCode: z.string().min(1, 'Código interno requerido'),
  description: z.string().optional().default(''),
  price: z.coerce.number().min(0, 'El precio no puede ser negativo'),
  currency: z.enum(['PEN', 'USD', 'EUR']).default('PEN'),
  billingCycle: z.enum(['Mensual', 'Trimestral', 'Semestral', 'Anual', 'Único']).default('Mensual'),
  downloadSpeed: z.coerce.number().int().min(0).default(0),
  uploadSpeed: z.coerce.number().int().min(0).default(0),
  features: z.array(z.string()).default([]),
  isFeatured: z.boolean().default(false),
});

function serializeService(s: any) {
  return {
    ...s,
    price: Number(s.price),
    features: Array.isArray(s.features) ? s.features : [],
  };
}

router.get(
  '/',
  requireAuth,
  requirePermission('servicios.ver', 'clientes.ver', 'clientes.crear', 'actas.ver', 'actas.crear'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const q = String(req.query.q ?? '').trim();
    const category = String(req.query.category ?? '').trim();
    const status = String(req.query.status ?? '').trim();

    const services = await prisma.service.findMany({
      where: {
        tenantId,
        ...(category && category !== 'Todos' ? { category } : {}),
        ...(status && status !== 'Todos' ? { status } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { internalCode: { contains: q, mode: 'insensitive' } },
                { category: { contains: q, mode: 'insensitive' } },
                { description: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
    });

    res.json({ services: services.map(serializeService) });
  },
);

router.post('/', requireAuth, requirePermission('servicios.crear'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const parsed = serviceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  const code = parsed.data.internalCode.trim().toUpperCase();
  const exists = await prisma.service.findFirst({
    where: { tenantId, internalCode: code },
  });
  if (exists) {
    res.status(409).json({ error: 'Ya existe un servicio con ese código interno en este tenant.' });
    return;
  }

  const service = await prisma.service.create({
    data: {
      tenantId,
      category: parsed.data.category,
      status: parsed.data.status,
      name: parsed.data.name.trim(),
      internalCode: code,
      description: parsed.data.description ?? '',
      price: parsed.data.price,
      currency: parsed.data.currency,
      billingCycle: parsed.data.billingCycle,
      downloadSpeed: parsed.data.downloadSpeed,
      uploadSpeed: parsed.data.uploadSpeed,
      features: parsed.data.features.map((f) => f.trim()).filter(Boolean),
      isFeatured: parsed.data.isFeatured,
    },
  });

  res.status(201).json({ service: serializeService(service) });
});

router.patch('/:id', requireAuth, requirePermission('servicios.editar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const id = String(req.params.id);
  const parsed = serviceSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  const existing = await prisma.service.findFirst({ where: { id, tenantId } });
  if (!existing) {
    res.status(404).json({ error: 'Servicio no encontrado.' });
    return;
  }

  const data: Record<string, unknown> = { ...parsed.data };
  if (typeof data.internalCode === 'string') {
    const code = data.internalCode.trim().toUpperCase();
    const dup = await prisma.service.findFirst({
      where: { tenantId, internalCode: code, NOT: { id } },
    });
    if (dup) {
      res.status(409).json({ error: 'Ya existe otro servicio con ese código interno.' });
      return;
    }
    data.internalCode = code;
  }
  if (Array.isArray(data.features)) {
    data.features = (data.features as string[]).map((f) => f.trim()).filter(Boolean);
  }

  const service = await prisma.service.update({
    where: { id },
    data,
  });

  res.json({ service: serializeService(service) });
});

router.delete('/:id', requireAuth, requirePermission('servicios.eliminar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const id = String(req.params.id);
  const deleted = await prisma.service.deleteMany({ where: { id, tenantId } });
  if (deleted.count === 0) {
    res.status(404).json({ error: 'Servicio no encontrado.' });
    return;
  }
  res.json({ ok: true });
});

export default router;

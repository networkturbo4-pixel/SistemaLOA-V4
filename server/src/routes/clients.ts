import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.js';

const router = Router();

const clientSchema = z.object({
  clientType: z.enum(['Persona Natural', 'Empresa']).default('Persona Natural'),
  status: z.enum(['Activo', 'Prospecto', 'Suspendido', 'Inactivo']).default('Activo'),
  name: z.string().min(2, 'Nombre del cliente requerido'),
  docType: z.enum(['DNI', 'RUC', 'CE', 'Pasaporte']).default('DNI'),
  docNumber: z.string().optional().default(''),
  email: z.string().optional().default(''),
  phonePrimary: z.string().optional().default(''),
  phoneSecondary: z.string().optional().default(''),
  city: z.string().optional().default(''),
  neighborhood: z.string().optional().default(''),
  address: z.string().optional().default(''),
  reference: z.string().optional().default(''),
  serviceId: z.string().nullable().optional(),
  autoReceiptEnabled: z.boolean().default(false),
  autoReceiptIssueDate: z.string().nullable().optional(),
  autoReceiptDueDays: z.coerce.number().int().min(1).max(365).default(10),
  contractStyle: z.string().default('minimal'),
  contractData: z.record(z.string(), z.any()).optional().default({}),
  receiptStyle: z.string().default('minimal'),
});

function parseDate(val?: string | null): Date | null {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

function serializeClient(c: any) {
  return {
    ...c,
    service: c.service
      ? {
          ...c.service,
          price: Number(c.service.price),
          features: Array.isArray(c.service.features) ? c.service.features : [],
        }
      : null,
  };
}

router.get(
  '/',
  requireAuth,
  requirePermission('clientes.ver', 'actas.ver', 'actas.crear'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const q = String(req.query.q ?? '').trim();
    const status = String(req.query.status ?? '').trim();
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const pageSize = Math.min(200, Math.max(10, Number.parseInt(String(req.query.pageSize ?? '100'), 10) || 100));

    const where = {
      tenantId,
      ...(status && status !== 'Todos' ? { status } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' as const } },
              { docNumber: { contains: q, mode: 'insensitive' as const } },
              { email: { contains: q, mode: 'insensitive' as const } },
              { phonePrimary: { contains: q, mode: 'insensitive' as const } },
              { address: { contains: q, mode: 'insensitive' as const } },
              { city: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [total, clients] = await Promise.all([
      prisma.client.count({ where }),
      prisma.client.findMany({
        where,
        include: {
          service: true,
          _count: { select: { installationActs: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({
      clients: clients.map(serializeClient),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
  },
);

router.post('/bulk-delete', requireAuth, requirePermission('clientes.eliminar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((x: unknown) => typeof x === 'string') : [];
  if (ids.length === 0) {
    res.status(400).json({ error: 'Selecciona al menos un cliente.' });
    return;
  }
  const result = await prisma.client.deleteMany({ where: { tenantId, id: { in: ids } } });
  res.json({ ok: true, deletedCount: result.count });
});

router.get('/:id', requireAuth, requirePermission('clientes.ver'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const id = String(req.params.id);
  const client = await prisma.client.findFirst({
    where: { id, tenantId },
    include: {
      service: true,
      installationActs: {
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          code: true,
          gpsCoords: true,
          installDate: true,
          installAddress: true,
          finalStatus: true,
          actType: true,
          createdAt: true,
        },
      },
    },
  });
  if (!client) {
    res.status(404).json({ error: 'Cliente no encontrado.' });
    return;
  }
  res.json({ client: serializeClient(client) });
});

router.post('/', requireAuth, requirePermission('clientes.crear'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const parsed = clientSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  let validServiceId: string | null = null;
  if (parsed.data.serviceId) {
    const svc = await prisma.service.findFirst({ where: { id: parsed.data.serviceId, tenantId } });
    validServiceId = svc ? svc.id : null;
  }

  const client = await prisma.client.create({
    data: {
      tenantId,
      clientType: parsed.data.clientType,
      status: parsed.data.status,
      name: parsed.data.name.trim(),
      docType: parsed.data.docType,
      docNumber: parsed.data.docNumber.trim(),
      email: parsed.data.email.trim(),
      phonePrimary: parsed.data.phonePrimary.trim(),
      phoneSecondary: parsed.data.phoneSecondary.trim(),
      city: parsed.data.city.trim(),
      neighborhood: parsed.data.neighborhood.trim(),
      address: parsed.data.address.trim(),
      reference: parsed.data.reference.trim(),
      serviceId: validServiceId,
      autoReceiptEnabled: parsed.data.autoReceiptEnabled,
      autoReceiptIssueDate: parseDate(parsed.data.autoReceiptIssueDate),
      autoReceiptDueDays: parsed.data.autoReceiptDueDays,
      contractStyle: parsed.data.contractStyle,
      contractData: parsed.data.contractData ?? {},
      receiptStyle: parsed.data.receiptStyle,
    },
    include: {
      service: true,
      _count: { select: { installationActs: true } },
    },
  });

  res.status(201).json({ client: serializeClient(client) });
});

router.patch('/:id', requireAuth, requirePermission('clientes.editar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const id = String(req.params.id);
  const parsed = clientSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  const existing = await prisma.client.findFirst({ where: { id, tenantId } });
  if (!existing) {
    res.status(404).json({ error: 'Cliente no encontrado.' });
    return;
  }

  const data: Record<string, unknown> = { ...parsed.data };
  if ('serviceId' in parsed.data) {
    if (parsed.data.serviceId) {
      const svc = await prisma.service.findFirst({ where: { id: parsed.data.serviceId, tenantId } });
      data.serviceId = svc ? svc.id : null;
    } else {
      data.serviceId = null;
    }
  }
  if ('autoReceiptIssueDate' in parsed.data) {
    data.autoReceiptIssueDate = parseDate(parsed.data.autoReceiptIssueDate);
  }

  const client = await prisma.client.update({
    where: { id },
    data,
    include: {
      service: true,
      _count: { select: { installationActs: true } },
    },
  });

  res.json({ client: serializeClient(client) });
});

router.delete('/:id', requireAuth, requirePermission('clientes.eliminar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const id = String(req.params.id);
  const deleted = await prisma.client.deleteMany({ where: { id, tenantId } });
  if (deleted.count === 0) {
    res.status(404).json({ error: 'Cliente no encontrado.' });
    return;
  }
  res.json({ ok: true });
});

// Historial de recibos emitidos por cliente
router.get('/:id/receipts', requireAuth, requirePermission('clientes.ver'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const clientId = String(req.params.id);
  const client = await prisma.client.findFirst({ where: { id: clientId, tenantId }, select: { id: true } });
  if (!client) {
    res.status(404).json({ error: 'Cliente no encontrado.' });
    return;
  }

  const receipts = await prisma.receipt.findMany({
    where: { tenantId, clientId },
    orderBy: { issueDate: 'desc' },
  });

  res.json({
    receipts: receipts.map((r) => ({ ...r, amount: Number(r.amount) })),
  });
});

// Emitir un nuevo recibo para el cliente
router.post('/:id/receipts', requireAuth, requirePermission('clientes.editar', 'clientes.crear'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const clientId = String(req.params.id);

  const client = await prisma.client.findFirst({
    where: { id: clientId, tenantId },
    include: { service: true },
  });
  if (!client) {
    res.status(404).json({ error: 'Cliente no encontrado.' });
    return;
  }

  const now = new Date();
  const year = now.getFullYear();
  const count = await prisma.receipt.count({ where: { tenantId } });
  const code = `REC-${year}-${String(count + 1).padStart(4, '0')}`;
  const defaultPeriod = `${year}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const period = String(req.body?.period || defaultPeriod).trim();
  const amount = req.body?.amount !== undefined ? Number(req.body.amount) : Number(client.service?.price || 0);
  const currency = String(req.body?.currency || client.service?.currency || 'PEN');
  const billingCycle = String(req.body?.billingCycle || client.service?.billingCycle || 'Mensual');
  const serviceName = String(req.body?.serviceName || client.service?.name || 'Servicio');
  const dueDate = new Date(now.getTime() + (client.autoReceiptDueDays || 10) * 24 * 60 * 60 * 1000);

  const receipt = await prisma.receipt.create({
    data: {
      tenantId,
      clientId,
      code,
      period,
      serviceName,
      amount: Number.isFinite(amount) ? amount : 0,
      currency,
      billingCycle,
      issueDate: now,
      dueDate,
      status: 'Emitido',
      notes: String(req.body?.notes || ''),
    },
  });

  res.status(201).json({
    receipt: { ...receipt, amount: Number(receipt.amount) },
  });
});

// Actualizar estado de un recibo (Emitido | Pagado | Vencido | Anulado)
router.patch(
  '/:id/receipts/:receiptId',
  requireAuth,
  requirePermission('clientes.editar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const clientId = String(req.params.id);
    const receiptId = String(req.params.receiptId);
    const allowedStatuses = ['Emitido', 'Pagado', 'Vencido', 'Anulado'];
    const status = String(req.body?.status || '');
    if (!allowedStatuses.includes(status)) {
      res.status(400).json({ error: 'Estado de recibo inválido.' });
      return;
    }

    const updated = await prisma.receipt.updateMany({
      where: { id: receiptId, clientId, tenantId },
      data: { status },
    });
    if (updated.count === 0) {
      res.status(404).json({ error: 'Recibo no encontrado.' });
      return;
    }

    const receipt = await prisma.receipt.findFirst({ where: { id: receiptId, tenantId } });
    res.json({ receipt: receipt ? { ...receipt, amount: Number(receipt.amount) } : null });
  },
);

export default router;

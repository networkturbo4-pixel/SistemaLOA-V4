import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.js';

const router = Router();

const settingsSchema = z.object({
  name: z.string().min(2).optional(),
  tagline: z.string().optional(),
  theme: z.enum(['light', 'dark', 'system']).optional(),
  accentColor: z.string().optional(),
  designConfig: z.record(z.string(), z.any()).optional(),
  receiptConfig: z.record(z.string(), z.any()).optional(),
  contractConfig: z.record(z.string(), z.any()).optional(),
  pauseNotifications: z.boolean().optional(),
});

const paymentMethodSchema = z.object({
  id: z.string().min(1),
  label: z.string().optional().default(''),
  accountNumber: z.string().default(''),
  holderName: z.string().default(''),
  imageUrl: z.string().nullable().optional(),
});

const companySchema = z.object({
  name: z.string().min(2, 'Nombre requerido'),
  logoUrl: z.string().nullable().optional(),
  logoDarkUrl: z.string().nullable().optional(),
  faviconUrl: z.string().nullable().optional(),
  ruc: z.string().optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  whatsapp: z.string().optional(),
  currency: z.string().min(3).max(5).optional(),
  paymentMethods: z.array(paymentMethodSchema).optional(),
});

const tenantSelect = {
  id: true,
  name: true,
  slug: true,
  logoUrl: true,
  logoDarkUrl: true,
  faviconUrl: true,
  ruc: true,
  address: true,
  phone: true,
  whatsapp: true,
  currency: true,
  planName: true,
};

async function getOrCreateSettings(tenantId: string, tenantName?: string | null, planName?: string | null) {
  const existing = await prisma.workspaceSettings.findUnique({ where: { tenantId } });
  if (existing) return existing;
  return prisma.workspaceSettings.create({
    data: {
      tenantId,
      name: tenantName ?? 'LOA Workspace',
      tagline: 'Sistema operativo empresarial',
      planName: planName ?? 'Plan Básico',
      theme: 'light',
      accentColor: '#2563EB',
    },
  });
}

// Configuración visual ligera accesible a cualquier usuario autenticado (para arranque de la app sin 403)
router.get('/boot', requireAuth, async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, name: true, slug: true, currency: true, planName: true },
  });
  const settings = await getOrCreateSettings(tenantId, tenant?.name, tenant?.planName);
  res.json({ settings, tenant });
});

router.get('/', requireAuth, requirePermission('config.ver', 'config.empresa', 'config.personalizacion'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: tenantSelect,
  });

  const settings = await getOrCreateSettings(tenantId, tenant?.name, tenant?.planName);

  res.json({ settings, tenant });
});

router.patch('/', requireAuth, requirePermission('config.personalizacion', 'config.empresa'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos inválidos' });
    return;
  }

  const existing = await prisma.workspaceSettings.findUnique({ where: { tenantId } });
  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.receiptConfig) {
    const prevReceipt =
      existing?.receiptConfig && typeof existing.receiptConfig === 'object'
        ? (existing.receiptConfig as Record<string, any>)
        : {};
    updateData.receiptConfig = { ...prevReceipt, ...parsed.data.receiptConfig };
  }
  if (parsed.data.contractConfig) {
    const prevContract =
      existing?.contractConfig && typeof existing.contractConfig === 'object'
        ? (existing.contractConfig as Record<string, any>)
        : {};
    updateData.contractConfig = { ...prevContract, ...parsed.data.contractConfig };
  }

  const settings = await prisma.workspaceSettings.upsert({
    where: { tenantId },
    update: updateData,
    create: {
      tenantId,
      name: parsed.data.name ?? 'LOA Workspace',
      tagline: parsed.data.tagline ?? 'Sistema operativo empresarial',
      planName: existing?.planName ?? 'Plan Básico',
      theme: parsed.data.theme ?? 'light',
      accentColor: parsed.data.accentColor ?? '#2563EB',
      receiptConfig: parsed.data.receiptConfig ?? {},
      contractConfig: parsed.data.contractConfig ?? {},
      pauseNotifications: parsed.data.pauseNotifications ?? false,
    },
  });

  if (parsed.data.name) {
    await prisma.tenant.update({
      where: { id: tenantId },
      data: { name: parsed.data.name },
    });
  }

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: tenantSelect,
  });

  res.json({ settings, tenant });
});

router.patch('/company', requireAuth, requirePermission('config.empresa'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const parsed = companySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  const tenant = await prisma.tenant.update({
    where: { id: tenantId },
    data: {
      name: parsed.data.name,
      ...(parsed.data.logoUrl !== undefined ? { logoUrl: parsed.data.logoUrl } : {}),
      ...(parsed.data.logoDarkUrl !== undefined ? { logoDarkUrl: parsed.data.logoDarkUrl } : {}),
      ...(parsed.data.faviconUrl !== undefined ? { faviconUrl: parsed.data.faviconUrl } : {}),
      ...(parsed.data.ruc !== undefined ? { ruc: parsed.data.ruc } : {}),
      ...(parsed.data.address !== undefined ? { address: parsed.data.address } : {}),
      ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone } : {}),
      ...(parsed.data.whatsapp !== undefined ? { whatsapp: parsed.data.whatsapp } : {}),
      ...(parsed.data.currency !== undefined ? { currency: parsed.data.currency } : {}),
    },
    select: tenantSelect,
  });

  const existingSettings = await prisma.workspaceSettings.findUnique({ where: { tenantId } });
  const prevReceiptCfg =
    existingSettings?.receiptConfig && typeof existingSettings.receiptConfig === 'object'
      ? (existingSettings.receiptConfig as Record<string, any>)
      : {};
  const nextReceiptCfg =
    parsed.data.paymentMethods !== undefined
      ? { ...prevReceiptCfg, paymentMethods: parsed.data.paymentMethods }
      : prevReceiptCfg;

  const settings = await prisma.workspaceSettings.upsert({
    where: { tenantId },
    update: {
      name: tenant.name,
      ...(parsed.data.paymentMethods !== undefined ? { receiptConfig: nextReceiptCfg } : {}),
    },
    create: {
      tenantId,
      name: tenant.name,
      tagline: 'Sistema operativo empresarial',
      planName: tenant.planName,
      ...(parsed.data.paymentMethods !== undefined ? { receiptConfig: nextReceiptCfg } : {}),
    },
  });

  res.json({ tenant, settings });
});

export default router;

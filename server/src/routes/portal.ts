import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { signPortalToken, verifyPortalToken } from '../lib/auth.js';
import { rateLimit } from '../middleware/security.js';

const router = Router();

const portalLoginLimit = rateLimit({
  windowMs: 5 * 60_000,
  max: 10,
  keyPrefix: 'portal-login',
  message: 'Demasiados intentos en el portal. Espera unos minutos e intenta nuevamente.',
});

async function buildPortalPayload(clientId: string) {
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: {
      tenant: { include: { settings: true } },
      service: true,
      installationActs: {
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          code: true,
          installDate: true,
          startTime: true,
          endTime: true,
          installAddress: true,
          district: true,
          finalStatus: true,
          actType: true,
          notes: true,
          createdAt: true,
          service: { select: { id: true, name: true, price: true, currency: true, downloadSpeed: true, uploadSpeed: true } },
          assignedTech: { select: { name: true } },
          responsibleTech: { select: { name: true } },
        },
      },
    },
  });

  if (!client || !client.tenant?.isActive) return null;

  let receipts: any[] = [];
  try {
    const rows = await prisma.receipt.findMany({
      where: { clientId: client.id, tenantId: client.tenantId },
      orderBy: { issueDate: 'desc' },
      take: 24,
    });
    receipts = rows.map((r) => ({ ...r, amount: Number(r.amount) }));
  } catch {
    receipts = [];
  }

  const tenant = {
    id: client.tenant.id,
    name: client.tenant.name,
    slug: client.tenant.slug,
    logoUrl: client.tenant.logoUrl,
    logoDarkUrl: client.tenant.logoDarkUrl,
    faviconUrl: client.tenant.faviconUrl,
    ruc: client.tenant.ruc,
    address: client.tenant.address,
    phone: client.tenant.phone,
    whatsapp: client.tenant.whatsapp,
    currency: client.tenant.currency,
  };

  const service = client.service
    ? {
        ...client.service,
        price: Number(client.service.price),
        features: Array.isArray(client.service.features) ? client.service.features : [],
      }
    : null;

  // Lista blanca estricta: nunca exponer wifiPassword, vlanPppoe, firmas ni evidencias crudas en el payload del portal
  const acts = client.installationActs.map((a) => ({
    id: a.id,
    code: a.code,
    installDate: a.installDate,
    startTime: a.startTime,
    endTime: a.endTime,
    installAddress: a.installAddress,
    district: a.district,
    finalStatus: a.finalStatus,
    actType: a.actType,
    notes: a.notes,
    createdAt: a.createdAt,
    assignedTech: a.assignedTech,
    responsibleTech: a.responsibleTech,
    service: a.service
      ? {
          ...a.service,
          price: Number(a.service.price),
          features: [],
        }
      : null,
    equipments: [],
    materials: [],
    evidences: [],
  }));

  const receiptConfig = (client.tenant.settings?.receiptConfig as Record<string, any>) || {};
  const contractConfig = (client.tenant.settings?.contractConfig as Record<string, any>) || {};

  return {
    client: {
      id: client.id,
      tenantId: client.tenantId,
      clientType: client.clientType,
      status: client.status,
      name: client.name,
      docType: client.docType,
      docNumber: client.docNumber,
      email: client.email,
      phonePrimary: client.phonePrimary,
      phoneSecondary: client.phoneSecondary,
      city: client.city,
      neighborhood: client.neighborhood,
      address: client.address,
      reference: client.reference,
      autoReceiptEnabled: client.autoReceiptEnabled,
      autoReceiptIssueDate: client.autoReceiptIssueDate,
      autoReceiptDueDays: client.autoReceiptDueDays,
      contractStyle: client.contractStyle,
      receiptStyle: client.receiptStyle,
    },
    tenant,
    service,
    receipts,
    acts,
    receiptConfig: { ...receiptConfig, style: client.receiptStyle || receiptConfig.style || 'minimal' },
    contractConfig: { ...contractConfig, style: client.contractStyle || contractConfig.style || 'minimal' },
  };
}

const portalLoginSchema = z.object({
  documentNumber: z.string().trim().min(6, 'Ingresa tu número de DNI o CE válido').max(20),
  phoneLast4: z
    .string()
    .trim()
    .regex(/^\d{4}$/, 'Ingresa los últimos 4 dígitos de tu celular registrado'),
  tenantSlug: z.string().trim().optional(),
});

function digitsOnly(v?: string | null): string {
  return String(v || '').replace(/\D/g, '');
}

// Iniciar sesión al Portal del Cliente con DNI/CE + últimos 4 dígitos del teléfono registrado
router.post('/login', portalLoginLimit, async (req, res) => {
  const parsed = portalLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  const doc = parsed.data.documentNumber.trim();
  const last4 = parsed.data.phoneLast4.trim();

  const candidates = await prisma.client.findMany({
    where: {
      docType: { in: ['DNI', 'CE'] },
      docNumber: { equals: doc, mode: 'insensitive' },
      tenant: parsed.data.tenantSlug
        ? { slug: parsed.data.tenantSlug.toLowerCase(), isActive: true }
        : { isActive: true },
    },
    select: { id: true, tenantId: true, docNumber: true, phonePrimary: true, phoneSecondary: true },
    take: 5,
  });

  const client = candidates.find((c) => {
    const p1 = digitsOnly(c.phonePrimary);
    const p2 = digitsOnly(c.phoneSecondary);
    return (p1.length >= 4 && p1.endsWith(last4)) || (p2.length >= 4 && p2.endsWith(last4));
  });

  if (!client) {
    res.status(401).json({
      error: 'Documento o últimos 4 dígitos de celular incorrectos.',
    });
    return;
  }

  const token = signPortalToken({
    clientId: client.id,
    tenantId: client.tenantId,
    docNumber: client.docNumber,
  });

  res.cookie('loa_client_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  const payload = await buildPortalPayload(client.id);
  if (!payload) {
    res.status(404).json({ error: 'Portal no disponible para este cliente.' });
    return;
  }

  res.json(payload);
});

// Obtener sesión actual del Portal del Cliente (200 { client: null } si no hay sesión)
router.get('/me', async (req, res) => {
  const token = req.cookies?.loa_client_token as string | undefined;
  if (!token) {
    res.json({ client: null });
    return;
  }

  const decoded = verifyPortalToken(token);
  if (!decoded) {
    res.clearCookie('loa_client_token');
    res.json({ client: null });
    return;
  }

  const payload = await buildPortalPayload(decoded.clientId);
  if (!payload) {
    res.clearCookie('loa_client_token');
    res.json({ client: null });
    return;
  }

  res.json(payload);
});

router.post('/logout', (_req, res) => {
  res.clearCookie('loa_client_token');
  res.json({ ok: true });
});

export default router;

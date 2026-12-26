import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'loa-v4-dev-secret-change-in-production';

interface ClientPortalPayload {
  kind: 'CLIENT';
  clientId: string;
  tenantId: string;
  docNumber: string;
}

function signClientToken(payload: ClientPortalPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

function verifyClientToken(token: string): ClientPortalPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as Partial<ClientPortalPayload>;
    if (decoded?.kind !== 'CLIENT' || !decoded.clientId || !decoded.tenantId) return null;
    return decoded as ClientPortalPayload;
  } catch {
    return null;
  }
}

async function buildPortalPayload(clientId: string) {
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: {
      tenant: { include: { settings: true } },
      service: true,
      installationActs: {
        orderBy: { createdAt: 'desc' },
        include: {
          service: true,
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

  const acts = client.installationActs.map((a) => ({
    ...a,
    service: a.service
      ? {
          ...a.service,
          price: Number(a.service.price),
          features: Array.isArray(a.service.features) ? a.service.features : [],
        }
      : null,
    equipments: Array.isArray(a.equipments) ? a.equipments : [],
    materials: Array.isArray(a.materials) ? a.materials : [],
    evidences: Array.isArray(a.evidences) ? a.evidences : [],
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
});

// Iniciar sesión al Portal del Cliente usando únicamente DNI o CE
router.post('/login', async (req, res) => {
  const parsed = portalLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Documento inválido' });
    return;
  }

  const doc = parsed.data.documentNumber.trim();

  const client = await prisma.client.findFirst({
    where: {
      docType: { in: ['DNI', 'CE'] },
      docNumber: { equals: doc, mode: 'insensitive' },
      tenant: { isActive: true },
    },
    select: { id: true, tenantId: true, docNumber: true },
  });

  if (!client) {
    res.status(401).json({
      error: 'No encontramos un cliente registrado con ese DNI o CE.',
    });
    return;
  }

  const token = signClientToken({
    kind: 'CLIENT',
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

  const decoded = verifyClientToken(token);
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

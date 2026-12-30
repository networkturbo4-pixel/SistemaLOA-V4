import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { rateLimit } from '../middleware/security.js';

const router = Router();

router.use(
  rateLimit({
    windowMs: 60_000,
    max: 40,
    keyPrefix: 'public-docs',
    message: 'Demasiadas consultas de documentos. Espera un momento.',
  }),
);

function serializeReceipt(r: any) {
  return {
    id: r.id,
    code: r.code,
    period: r.period,
    serviceName: r.serviceName,
    amount: Number(r.amount),
    currency: r.currency,
    billingCycle: r.billingCycle,
    issueDate: r.issueDate,
    dueDate: r.dueDate,
    status: r.status,
    notes: r.notes,
    createdAt: r.createdAt,
  };
}

function serializeService(s: any) {
  if (!s) return null;
  return {
    id: s.id,
    name: s.name,
    category: s.category,
    internalCode: s.internalCode,
    price: Number(s.price),
    currency: s.currency,
    billingCycle: s.billingCycle,
    downloadSpeed: s.downloadSpeed,
    uploadSpeed: s.uploadSpeed,
    features: Array.isArray(s.features) ? s.features : [],
  };
}

function serializePublicTenant(t: any) {
  return {
    id: t.id,
    name: t.name,
    slug: t.slug,
    logoUrl: t.logoUrl,
    logoDarkUrl: t.logoDarkUrl,
    faviconUrl: t.faviconUrl,
    ruc: t.ruc,
    address: t.address,
    phone: t.phone,
    whatsapp: t.whatsapp,
    currency: t.currency,
  };
}

// Vista pública de Recibo actual + historial de recibos emitidos
router.get('/receipt/:clientId', async (req, res) => {
  const clientId = String(req.params.clientId);
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: {
      tenant: { include: { settings: true } },
      service: true,
    },
  });

  if (!client || !client.tenant?.isActive) {
    res.status(404).json({ error: 'Recibo no encontrado.' });
    return;
  }

  let rawReceipts: any[] = [];
  try {
    rawReceipts = await prisma.receipt.findMany({
      where: { clientId, tenantId: client.tenantId },
      orderBy: { issueDate: 'desc' },
    });
  } catch {
    rawReceipts = [];
  }

  const history = rawReceipts.map(serializeReceipt);
  const receiptConfig = (client.tenant.settings?.receiptConfig as Record<string, any>) || {};

  res.json({
    tenant: serializePublicTenant(client.tenant),
    receiptConfig: { ...receiptConfig, style: receiptConfig.style || client.receiptStyle || 'minimal' },
    client: {
      id: client.id,
      clientType: client.clientType,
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
      receiptStyle: client.receiptStyle,
    },
    service: serializeService(client.service),
    currentReceipt: history[0] || null,
    history,
  });
});

// Vista pública de Contrato
router.get('/contract/:clientId', async (req, res) => {
  const clientId = String(req.params.clientId);
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: {
      tenant: { include: { settings: true } },
      service: true,
      installationActs: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });

  if (!client || !client.tenant?.isActive) {
    res.status(404).json({ error: 'Contrato no encontrado.' });
    return;
  }

  const latestAct = client.installationActs[0] || null;
  const contractConfig = (client.tenant.settings?.contractConfig as Record<string, any>) || {};

  res.json({
    tenant: serializePublicTenant(client.tenant),
    contractConfig: { ...contractConfig, style: contractConfig.style || client.contractStyle || 'minimal' },
    client: {
      id: client.id,
      clientType: client.clientType,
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
      clientSignature: latestAct?.clientSignature || '',
    },
    service: serializeService(client.service),
    installAddress: latestAct?.installAddress || client.address,
  });
});

// Vista pública de Acta de Instalación (acepta actId o clientId para obtener su última acta)
router.get('/act/:id', async (req, res) => {
  const id = String(req.params.id);

  let act = await prisma.installationAct.findUnique({
    where: { id },
    include: {
      tenant: true,
      service: true,
      assignedTech: { select: { name: true } },
      responsibleTech: { select: { name: true } },
    },
  });

  if (!act) {
    act = await prisma.installationAct.findFirst({
      where: { clientId: id },
      orderBy: { createdAt: 'desc' },
      include: {
        tenant: true,
        service: true,
        assignedTech: { select: { name: true } },
        responsibleTech: { select: { name: true } },
      },
    });
  }

  if (!act || !act.tenant?.isActive) {
    res.status(404).json({ error: 'Acta de instalación no encontrada.' });
    return;
  }

  // Lista blanca estricta: nunca exponer wifiPassword ni credenciales PPPoE en documentos públicos
  res.json({
    tenant: serializePublicTenant(act.tenant),
    act: {
      id: act.id,
      code: act.code,
      tenantId: act.tenantId,
      clientId: act.clientId,
      clientName: act.clientName,
      clientDoc: act.clientDoc,
      qrLabel: act.qrLabel,
      installAddress: act.installAddress,
      district: act.district,
      reference: act.reference,
      whatsappPrimary: act.whatsappPrimary,
      phoneAlt: act.phoneAlt,
      gpsCoords: act.gpsCoords,
      nodeCluster: act.nodeCluster,
      napBox: act.napBox,
      port: act.port,
      powerDbm: act.powerDbm,
      spliceAttenuation: act.spliceAttenuation,
      dropMeters: act.dropMeters,
      sealLabel: act.sealLabel,
      installDate: act.installDate,
      startTime: act.startTime,
      endTime: act.endTime,
      actType: act.actType,
      finalStatus: act.finalStatus,
      wifiSsid: act.wifiSsid,
      speedDl: act.speedDl,
      speedUl: act.speedUl,
      tvCount: act.tvCount,
      splitters: act.splitters,
      signalLow: act.signalLow,
      notes: act.notes,
      clientSignature: act.clientSignature,
      clientSignerName: act.clientSignerName,
      techSignature: act.techSignature,
      assignedTech: act.assignedTech,
      responsibleTech: act.responsibleTech,
      createdAt: act.createdAt,
      service: serializeService(act.service),
      equipments: Array.isArray(act.equipments) ? act.equipments : [],
      materials: Array.isArray(act.materials) ? act.materials : [],
      evidences: Array.isArray(act.evidences) ? act.evidences : [],
    },
  });
});

export default router;

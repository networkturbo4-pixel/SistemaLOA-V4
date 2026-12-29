import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.js';
import { deductActItemsFromBackpack } from '../lib/backpack.js';

const FINAL_ACT_STATUSES = ['Finalizado', 'Completado', 'Instalado'];

const router = Router();

const installationSchema = z.object({
  clientId: z.string().nullable().optional(),
  saveAsNewClient: z.boolean().optional(),
  assignedTechId: z.string().nullable().optional(),
  responsibleTechId: z.string().nullable().optional(),
  serviceId: z.string().nullable().optional(),

  // 01 Datos del cliente
  clientName: z.string().min(2, 'Nombre o razón social del cliente requerido'),
  clientDoc: z.string().optional().default(''),
  qrLabel: z.string().optional().default(''),
  installAddress: z.string().optional().default(''),
  district: z.string().optional().default(''),
  reference: z.string().optional().default(''),
  whatsappPrimary: z.string().optional().default(''),
  phoneAlt: z.string().optional().default(''),
  gpsCoords: z.string().optional().default(''),

  // 02 Planta externa
  nodeCluster: z.string().optional().default(''),
  napBox: z.string().optional().default(''),
  port: z.string().optional().default(''),
  powerDbm: z.string().optional().default(''),
  spliceAttenuation: z.string().optional().default(''),
  dropMeters: z.string().optional().default(''),
  sealLabel: z.string().optional().default(''),

  // 03 Detalles del servicio
  installDate: z.string().nullable().optional(),
  startTime: z.string().optional().default(''),
  endTime: z.string().optional().default(''),
  actType: z.string().optional().default('Instalación'),
  finalStatus: z.string().optional().default('En Proceso'),
  wifiSsid: z.string().optional().default(''),
  wifiPassword: z.string().optional().default(''),
  speedDl: z.string().optional().default(''),
  speedUl: z.string().optional().default(''),
  tvCount: z.coerce.number().int().min(0).optional().default(0),
  splitters: z.string().optional().default(''),
  signalLow: z.string().optional().default(''),
  vlanPppoe: z.string().optional().default(''),

  // 04 & 05
  equipments: z.array(z.any()).optional().default([]),
  materials: z.array(z.any()).optional().default([]),

  // 06
  evidences: z.array(z.any()).optional().default([]),
  notes: z.string().optional().default(''),

  // 07
  clientSignature: z.string().optional().default(''),
  clientSignerName: z.string().optional().default(''),
  techSignature: z.string().optional().default(''),
});

function parseDate(val?: string | null): Date | null {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

async function generateActCode(tenantId: string): Promise<string> {
  const count = await prisma.installationAct.count({ where: { tenantId } });
  let nextNum = count + 1;
  while (true) {
    const code = `ACT-${String(nextNum).padStart(4, '0')}`;
    const exists = await prisma.installationAct.findFirst({ where: { tenantId, code } });
    if (!exists) return code;
    nextNum++;
  }
}

router.get('/', requireAuth, requirePermission('actas.ver', 'clientes.ver'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const q = String(req.query.q ?? '').trim();
  const status = String(req.query.status ?? '').trim();
  const actType = String(req.query.actType ?? '').trim();

  const acts = await prisma.installationAct.findMany({
    where: {
      tenantId,
      ...(status && status !== 'Todos' ? { finalStatus: status } : {}),
      ...(actType && actType !== 'Todos' ? { actType } : {}),
      ...(q
        ? {
            OR: [
              { code: { contains: q, mode: 'insensitive' } },
              { clientName: { contains: q, mode: 'insensitive' } },
              { clientDoc: { contains: q, mode: 'insensitive' } },
              { installAddress: { contains: q, mode: 'insensitive' } },
              { district: { contains: q, mode: 'insensitive' } },
              { napBox: { contains: q, mode: 'insensitive' } },
              { qrLabel: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: {
      client: { select: { id: true, name: true, docNumber: true } },
      service: { select: { id: true, name: true, downloadSpeed: true, uploadSpeed: true } },
      assignedTech: { select: { id: true, name: true } },
      responsibleTech: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ acts });
});

router.post('/', requireAuth, requirePermission('actas.crear', 'clientes.crear'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const parsed = installationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  let resolvedClientId: string | null = null;
  if (parsed.data.clientId) {
    const c = await prisma.client.findFirst({ where: { id: parsed.data.clientId, tenantId } });
    resolvedClientId = c ? c.id : null;
  }

  // Crear cliente automáticamente si se marcó la casilla y no existe
  if (!resolvedClientId && parsed.data.saveAsNewClient) {
    const docNum = parsed.data.clientDoc.trim();
    const existingClient = docNum
      ? await prisma.client.findFirst({ where: { tenantId, docNumber: docNum } })
      : null;

    if (existingClient) {
      resolvedClientId = existingClient.id;
    } else {
      const isRuc = docNum.length === 11;
      const newClient = await prisma.client.create({
        data: {
          tenantId,
          clientType: isRuc ? 'Empresa' : 'Persona Natural',
          status: 'Activo',
          name: parsed.data.clientName.trim(),
          docType: isRuc ? 'RUC' : 'DNI',
          docNumber: docNum,
          phonePrimary: parsed.data.whatsappPrimary.trim(),
          phoneSecondary: parsed.data.phoneAlt.trim(),
          neighborhood: parsed.data.district.trim(),
          address: parsed.data.installAddress.trim(),
          reference: parsed.data.reference.trim(),
          serviceId: parsed.data.serviceId || null,
        },
      });
      resolvedClientId = newClient.id;
    }
  }

  let resolvedServiceId: string | null = null;
  if (parsed.data.serviceId) {
    const s = await prisma.service.findFirst({ where: { id: parsed.data.serviceId, tenantId } });
    resolvedServiceId = s ? s.id : null;
  }

  const code = await generateActCode(tenantId);
  const { saveAsNewClient: _ignore, installDate, ...rest } = parsed.data;

  const act = await prisma.installationAct.create({
    data: {
      ...rest,
      tenantId,
      code,
      clientId: resolvedClientId,
      serviceId: resolvedServiceId,
      assignedTechId: parsed.data.assignedTechId || null,
      responsibleTechId: parsed.data.responsibleTechId || null,
      installDate: parseDate(installDate) ?? new Date(),
    },
    include: {
      client: { select: { id: true, name: true, docNumber: true } },
      service: { select: { id: true, name: true, downloadSpeed: true, uploadSpeed: true } },
      assignedTech: { select: { id: true, name: true } },
      responsibleTech: { select: { id: true, name: true } },
    },
  });

  let backpackDeducted = 0;
  const techId = act.assignedTechId || act.responsibleTechId;
  if (FINAL_ACT_STATUSES.includes(String(act.finalStatus || '')) && techId) {
    try {
      backpackDeducted = await deductActItemsFromBackpack({
        tenantId,
        actCode: act.code || act.id,
        techId,
        clientName: act.clientName,
        installAddress: act.installAddress || '',
        equipments: Array.isArray(act.equipments) ? act.equipments : [],
        materials: Array.isArray(act.materials) ? act.materials : [],
      });
    } catch {
      backpackDeducted = 0;
    }
  }

  res.status(201).json({ act, backpackDeducted });
});

router.patch('/:id', requireAuth, requirePermission('actas.editar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const id = String(req.params.id);
  const parsed = installationSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  const existing = await prisma.installationAct.findFirst({ where: { id, tenantId } });
  if (!existing) {
    res.status(404).json({ error: 'Acta no encontrada.' });
    return;
  }

  const { saveAsNewClient: _ignore, installDate, ...rest } = parsed.data;
  const data: Record<string, unknown> = { ...rest };
  if ('installDate' in parsed.data) {
    data.installDate = parseDate(installDate);
  }
  if ('clientId' in parsed.data) data.clientId = parsed.data.clientId || null;
  if ('serviceId' in parsed.data) data.serviceId = parsed.data.serviceId || null;
  if ('assignedTechId' in parsed.data) data.assignedTechId = parsed.data.assignedTechId || null;
  if ('responsibleTechId' in parsed.data) data.responsibleTechId = parsed.data.responsibleTechId || null;

  const act = await prisma.installationAct.update({
    where: { id },
    data,
    include: {
      client: { select: { id: true, name: true, docNumber: true } },
      service: { select: { id: true, name: true, downloadSpeed: true, uploadSpeed: true } },
      assignedTech: { select: { id: true, name: true } },
      responsibleTech: { select: { id: true, name: true } },
    },
  });

  let backpackDeducted = 0;
  const techId = act.assignedTechId || act.responsibleTechId;
  if (FINAL_ACT_STATUSES.includes(String(act.finalStatus || '')) && techId) {
    try {
      backpackDeducted = await deductActItemsFromBackpack({
        tenantId,
        actCode: act.code || act.id,
        techId,
        clientName: act.clientName,
        installAddress: act.installAddress || '',
        equipments: Array.isArray(act.equipments) ? act.equipments : [],
        materials: Array.isArray(act.materials) ? act.materials : [],
      });
    } catch {
      backpackDeducted = 0;
    }
  }

  res.json({ act, backpackDeducted });
});

router.delete('/:id', requireAuth, requirePermission('actas.eliminar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const id = String(req.params.id);
  const deleted = await prisma.installationAct.deleteMany({ where: { id, tenantId } });
  if (deleted.count === 0) {
    res.status(404).json({ error: 'Acta no encontrada.' });
    return;
  }
  res.json({ ok: true });
});

export default router;

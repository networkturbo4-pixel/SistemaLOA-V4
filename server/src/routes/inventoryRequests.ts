import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.js';
import { isSafeMediaUrl } from '../middleware/security.js';
import { buildUidTag, computeBackpacks } from '../lib/backpack.js';
import { emitBackpackUpdate } from '../lib/backpackEvents.js';

const router = Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REQ_DIR = path.resolve(__dirname, '../../data/requests');

export interface InventoryRequestItem {
  id: string;
  tenantId: string;
  kind: 'REQUEST_MORE' | 'RETURN_REQUEST';
  status: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';
  userId: string;
  userName: string;
  productId: string;
  productName: string;
  productCode: string;
  productPhoto: string | null;
  unit: string;
  variantName: string;
  serialMac: string;
  quantity: number;
  condition?: 'BUENO' | 'DANADO' | 'EXTRAVIADO';
  notes: string;
  evidences: { type: 'image' | 'video'; dataUrl: string; name?: string }[];
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
}

const requestsCache = new Map<string, InventoryRequestItem[]>();

function getReqFile(tenantId: string): string {
  const safe = tenantId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(REQ_DIR, `${safe}.json`);
}

function loadRequests(tenantId: string): InventoryRequestItem[] {
  const cached = requestsCache.get(tenantId);
  if (cached) return [...cached];
  const fp = getReqFile(tenantId);
  try {
    if (fs.existsSync(fp)) {
      const parsed = JSON.parse(fs.readFileSync(fp, 'utf-8'));
      if (Array.isArray(parsed)) {
        requestsCache.set(tenantId, parsed);
        return [...parsed];
      }
    }
  } catch {
    // ignore
  }
  requestsCache.set(tenantId, []);
  return [];
}

function saveRequests(tenantId: string, list: InventoryRequestItem[]): void {
  requestsCache.set(tenantId, [...list]);
  const fp = getReqFile(tenantId);
  const payload = JSON.stringify(list);
  void fs.promises
    .mkdir(REQ_DIR, { recursive: true })
    .then(() => fs.promises.writeFile(fp, payload, 'utf-8'))
    .catch((err) => console.error('[inventoryRequests] Error guardando solicitudes:', err));
}

function computeStatus(stock: number, minStock: number, currentStatus: string): string {
  if (currentStatus === 'Inactivo') return 'Inactivo';
  if (stock <= 0) return 'Agotado';
  if (minStock > 0 && stock <= minStock) return 'Bajo stock';
  return 'Activo';
}

// Listar solicitudes (Admin/supervisor ve todas; técnico ve las suyas)
router.get(
  '/',
  requireAuth,
  requirePermission('inventario.ver', 'inventario.asignar', 'mochila.ver', 'actas.ver'),
  async (req: AuthRequest, res) => {
    const list = loadRequests(req.user!.tenantId);
    const mineOnly = String(req.query.mine || '') === '1';
    const filtered = mineOnly ? list.filter((r) => r.userId === req.user!.userId) : list;
    res.json({ requests: filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
  },
);

// Crear solicitud (permitido para cualquier usuario autenticado sobre su propia mochila)
const createSchema = z.object({
  kind: z.enum(['REQUEST_MORE', 'RETURN_REQUEST']),
  productId: z.string().min(1),
  quantity: z.coerce.number().positive('La cantidad debe ser mayor a 0'),
  variantName: z.string().optional().default(''),
  serialMac: z.string().optional().default(''),
  condition: z.enum(['BUENO', 'DANADO', 'EXTRAVIADO']).optional(),
  notes: z.string().optional().default(''),
  evidences: z
    .array(
      z.object({
        type: z.enum(['image', 'video']),
        dataUrl: z.string().min(1),
        name: z.string().optional(),
      }),
    )
    .max(5)
    .optional()
    .default([]),
});

router.post('/', requireAuth, async (req: AuthRequest, res) => {
  const authUser = req.user!;
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  for (const ev of parsed.data.evidences) {
    if (!isSafeMediaUrl(ev.dataUrl, { allowVideo: ev.type === 'video', maxBytes: 3.5 * 1024 * 1024 })) {
      res.status(400).json({
        error: 'Evidencia rechazada: solo se permiten imágenes (PNG/JPG/WebP) o videos MP4/WebM menores a 3.5 MB.',
      });
      return;
    }
  }

  const [dbUser, product] = await Promise.all([
    prisma.user.findFirst({ where: { id: authUser.userId, tenantId: authUser.tenantId }, select: { id: true, name: true } }),
    prisma.inventoryProduct.findFirst({ where: { id: parsed.data.productId, tenantId: authUser.tenantId } }),
  ]);

  if (!dbUser || !product) {
    res.status(404).json({ error: 'Usuario o producto no encontrado.' });
    return;
  }

  if (parsed.data.kind === 'RETURN_REQUEST') {
    const bps = await computeBackpacks(authUser.tenantId, dbUser.id);
    const held = bps[0]?.items.find(
      (i) =>
        i.productId === product.id &&
        i.variantName.trim().toLowerCase() === parsed.data.variantName.trim().toLowerCase() &&
        i.serialMac.trim().toLowerCase() === parsed.data.serialMac.trim().toLowerCase(),
    );
    if (!held || held.quantity < parsed.data.quantity) {
      res.status(400).json({
        error: `Solo tienes ${held?.quantity ?? 0} ${product.unit} disponible(s) en tu mochila.`,
      });
      return;
    }
  }

  const photos = Array.isArray(product.photos) ? product.photos : [];
  const item: InventoryRequestItem = {
    id: `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    tenantId: authUser.tenantId,
    kind: parsed.data.kind,
    status: 'PENDIENTE',
    userId: dbUser.id,
    userName: dbUser.name,
    productId: product.id,
    productName: product.name,
    productCode: product.code,
    productPhoto: typeof photos[0] === 'string' ? photos[0] : null,
    unit: product.unit || 'Unidad',
    variantName: parsed.data.variantName.trim(),
    serialMac: parsed.data.serialMac.trim(),
    quantity: parsed.data.quantity,
    condition: parsed.data.kind === 'RETURN_REQUEST' ? parsed.data.condition || 'BUENO' : undefined,
    notes: parsed.data.notes.trim(),
    evidences: parsed.data.evidences,
    createdAt: new Date().toISOString(),
  };

  const list = loadRequests(authUser.tenantId);
  list.unshift(item);
  saveRequests(authUser.tenantId, list);

  emitBackpackUpdate(authUser.tenantId, {
    action: 'request-created',
    userId: dbUser.id,
    productId: product.id,
  });

  res.status(201).json({ ok: true, request: item });
});

// Aprobar o rechazar solicitud (admin / supervisor)
const decideSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  reviewNote: z.string().optional().default(''),
});

router.post(
  '/:id/decide',
  requireAuth,
  requirePermission('inventario.asignar', 'inventario.editar', 'inventario.crear'),
  async (req: AuthRequest, res) => {
    const authUser = req.user!;
    const id = String(req.params.id);
    const parsed = decideSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Decisión inválida.' });
      return;
    }

    const list = loadRequests(authUser.tenantId);
    const idx = list.findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Solicitud no encontrada.' });
      return;
    }

    const reqItem = list[idx];
    if (reqItem.status !== 'PENDIENTE') {
      res.status(400).json({ error: 'Esta solicitud ya fue procesada.' });
      return;
    }

    const reviewer = await prisma.user.findFirst({
      where: { id: authUser.userId, tenantId: authUser.tenantId },
      select: { name: true },
    });

    if (parsed.data.decision === 'REJECT') {
      reqItem.status = 'RECHAZADA';
      reqItem.reviewedBy = reviewer?.name || authUser.email;
      reqItem.reviewedAt = new Date().toISOString();
      reqItem.reviewNote = parsed.data.reviewNote.trim();
      list[idx] = reqItem;
      saveRequests(authUser.tenantId, list);
      emitBackpackUpdate(authUser.tenantId, {
        action: 'request-rejected',
        userId: reqItem.userId,
        productId: reqItem.productId,
      });
      res.json({ ok: true, request: reqItem });
      return;
    }

    // APROBAR: ejecutar movimiento real en stock y mochila
    const product = await prisma.inventoryProduct.findFirst({
      where: { id: reqItem.productId, tenantId: authUser.tenantId },
    });
    if (!product) {
      res.status(404).json({ error: 'El producto ya no existe.' });
      return;
    }

    const unitCost = Number(product.purchasePrice) || 0;
    const qty = Number(reqItem.quantity);

    if (reqItem.kind === 'REQUEST_MORE') {
      const currentStock = Number(product.stock) || 0;
      if (qty > currentStock) {
        res.status(400).json({
          error: `Stock insuficiente en almacén (disponible: ${currentStock} ${product.unit}).`,
        });
        return;
      }
      const nextStock = Math.round((currentStock - qty) * 100) / 100;

      await prisma.$transaction(async (tx) => {
        await tx.inventoryMovement.create({
          data: {
            tenantId: authUser.tenantId,
            productId: product.id,
            kind: 'ASSIGNMENT',
            quantity: qty,
            unitCost,
            totalCost: Math.round(qty * unitCost * 100) / 100,
            status: 'EN_CUSTODIA',
            staffName: reqItem.userName,
            serialMac: reqItem.serialMac,
            variantName: reqItem.variantName,
            notes: buildUidTag(
              reqItem.userId,
              `Solicitud aprobada por ${reviewer?.name || authUser.email}${reqItem.notes ? ` · ${reqItem.notes}` : ''}`,
            ),
            occurredAt: new Date(),
          },
        });
        await tx.inventoryProduct.update({
          where: { id: product.id },
          data: {
            stock: nextStock,
            status: computeStatus(nextStock, Number(product.minStock), product.status),
          },
        });
      });
    } else {
      // RETURN_REQUEST
      const condition = reqItem.condition || 'BUENO';
      const returnToStock = condition === 'BUENO';
      const nextStock = returnToStock
        ? Math.round((Number(product.stock) + qty) * 100) / 100
        : Number(product.stock);
      const label =
        condition === 'BUENO'
          ? 'Devolución aprobada (buen estado)'
          : condition === 'DANADO'
          ? 'Devolución aprobada (dañado / merma)'
          : 'Baja aprobada (extraviado)';

      await prisma.$transaction(async (tx) => {
        await tx.inventoryMovement.create({
          data: {
            tenantId: authUser.tenantId,
            productId: product.id,
            kind: returnToStock ? 'RETURN' : 'DAMAGED',
            quantity: qty,
            unitCost,
            totalCost: Math.round(qty * unitCost * 100) / 100,
            status: 'COMPLETADO',
            staffName: reqItem.userName,
            serialMac: reqItem.serialMac,
            variantName: reqItem.variantName,
            notes: buildUidTag(
              reqItem.userId,
              `${label} por ${reviewer?.name || authUser.email}${reqItem.notes ? ` · ${reqItem.notes}` : ''}`,
            ),
            occurredAt: new Date(),
          },
        });
        if (returnToStock) {
          await tx.inventoryProduct.update({
            where: { id: product.id },
            data: {
              stock: nextStock,
              status: computeStatus(nextStock, Number(product.minStock), product.status),
            },
          });
        }
      });
    }

    reqItem.status = 'APROBADA';
    reqItem.reviewedBy = reviewer?.name || authUser.email;
    reqItem.reviewedAt = new Date().toISOString();
    reqItem.reviewNote = parsed.data.reviewNote.trim();
    list[idx] = reqItem;
    saveRequests(authUser.tenantId, list);

    emitBackpackUpdate(authUser.tenantId, {
      action: 'request-approved',
      userId: reqItem.userId,
      productId: reqItem.productId,
    });

    res.json({ ok: true, request: reqItem });
  },
);

export default router;

import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { getUserPermissions, requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.js';
import { buildUidTag, computeBackpacks } from '../lib/backpack.js';
import { emitBackpackUpdate, subscribeBackpackStream } from '../lib/backpackEvents.js';
import { scrapeProductUrl } from '../lib/productScraper.js';

const router = Router();

const variantSchema = z.object({
  id: z.string().min(1),
  name: z.string().default(''),
  sku: z.string().default(''),
  qty: z.coerce.number().min(0).default(0),
  cost: z.coerce.number().min(0).optional().nullable(),
});

const productSchema = z.object({
  productType: z.enum(['SIMPLE', 'BULK', 'EPP']).default('SIMPLE'),
  code: z.string().min(1, 'Código SKU requerido'),
  skuInfinite: z.boolean().default(false),
  barcode: z.string().optional().default(''),
  name: z.string().min(2, 'Nombre del producto requerido'),
  aliases: z.array(z.string()).default([]),
  category: z.string().min(1, 'Categoría requerida').default('General'),
  brand: z.string().optional().default(''),
  model: z.string().optional().default(''),
  unit: z.string().min(1).default('Unidad'),
  stock: z.coerce.number().min(0, 'El stock no puede ser negativo').default(0),
  minStock: z.coerce.number().min(0, 'El stock mínimo no puede ser negativo').default(0),
  criticalStock: z.coerce.number().min(0, 'El stock crítico no puede ser negativo').default(0),
  purchasePrice: z.coerce.number().min(0, 'El precio de compra no puede ser negativo').default(0),
  salePrice: z.coerce.number().min(0, 'El precio de venta no puede ser negativo').default(0),
  currency: z.enum(['PEN', 'USD', 'EUR']).default('PEN'),
  location: z.string().optional().default('Almacén Principal'),
  isFixedAsset: z.boolean().default(false),
  status: z.enum(['Activo', 'Bajo stock', 'Agotado', 'Inactivo']).default('Activo'),
  description: z.string().optional().default(''),
  bulkConfig: z
    .object({
      unitSku: z.string().optional().default(''),
      allowDecimals: z.boolean().optional().default(false),
      barcodes: z.array(z.string()).optional().default([]),
    })
    .optional()
    .default({}),
  variants: z.array(variantSchema).default([]),
  distinctVariantCost: z.boolean().default(false),
  expiryControlEnabled: z.boolean().default(false),
  expiryConfig: z
    .object({
      mode: z.enum(['expiry', 'lifespan', 'both']).optional().default('lifespan'),
      expiryDate: z.string().optional().default(''),
      lifespanValue: z.coerce.number().min(0).optional().default(12),
      lifespanUnit: z.string().optional().default('Meses de uso'),
      inspectionDays: z.coerce.number().min(0).optional().default(30),
      requiresInspection: z.boolean().optional().default(true),
      discardCriteria: z.string().optional().default(''),
    })
    .optional()
    .default({}),
  photos: z.array(z.string()).default([]),
});

function computeStatus(stock: number, minStock: number, requestedStatus?: string): string {
  if (requestedStatus === 'Inactivo') return 'Inactivo';
  if (stock <= 0) return 'Agotado';
  if (minStock > 0 && stock <= minStock) return 'Bajo stock';
  return 'Activo';
}

function serializeProduct(p: any) {
  return {
    ...p,
    stock: Number(p.stock),
    minStock: Number(p.minStock),
    criticalStock: Number(p.criticalStock ?? 0),
    purchasePrice: Number(p.purchasePrice),
    salePrice: Number(p.salePrice),
    aliases: Array.isArray(p.aliases) ? p.aliases : [],
    bulkConfig: p.bulkConfig && typeof p.bulkConfig === 'object' ? p.bulkConfig : {},
    variants: Array.isArray(p.variants) ? p.variants : [],
    expiryConfig: p.expiryConfig && typeof p.expiryConfig === 'object' ? p.expiryConfig : {},
    photos: Array.isArray(p.photos) ? p.photos : [],
  };
}

// GET /api/inventory/products — Paginado + buscador global AJAX + filtros por cada columna
router.get(
  '/products',
  requireAuth,
  requirePermission('inventario.ver', 'inventario.crear', 'actas.ver', 'actas.crear'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;

    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const pageSizeRaw = Number.parseInt(String(req.query.pageSize ?? '10'), 10) || 10;
    const pageSize = Math.min(100, Math.max(5, pageSizeRaw));
    const skip = (page - 1) * pageSize;

    const q = String(req.query.q ?? '').trim();
    const code = String(req.query.code ?? '').trim();
    const barcode = String(req.query.barcode ?? '').trim();
    const name = String(req.query.name ?? '').trim();
    const category = String(req.query.category ?? '').trim();
    const brand = String(req.query.brand ?? '').trim();
    const unit = String(req.query.unit ?? '').trim();
    const location = String(req.query.location ?? '').trim();
    const status = String(req.query.status ?? '').trim();
    const stockFilter = String(req.query.stockFilter ?? '').trim(); // all | low | out | ok
    const priceMinRaw = String(req.query.priceMin ?? '').trim();
    const priceMaxRaw = String(req.query.priceMax ?? '').trim();
    const isFixedAssetRaw = String(req.query.isFixedAsset ?? '').trim();

    const sortBy = String(req.query.sortBy ?? 'createdAt');
    const sortDir = String(req.query.sortDir ?? 'desc') === 'asc' ? 'asc' : 'desc';

    const allowedSort: Record<string, true> = {
      code: true,
      name: true,
      category: true,
      brand: true,
      barcode: true,
      location: true,
      stock: true,
      salePrice: true,
      status: true,
      createdAt: true,
    };
    const orderBy: Prisma.InventoryProductOrderByWithRelationInput = allowedSort[sortBy]
      ? { [sortBy]: sortDir }
      : { createdAt: 'desc' };

    const andConditions: Prisma.InventoryProductWhereInput[] = [{ tenantId }];

    if (q) {
      andConditions.push({
        OR: [
          { code: { contains: q, mode: 'insensitive' } },
          { barcode: { contains: q, mode: 'insensitive' } },
          { name: { contains: q, mode: 'insensitive' } },
          { category: { contains: q, mode: 'insensitive' } },
          { brand: { contains: q, mode: 'insensitive' } },
          { model: { contains: q, mode: 'insensitive' } },
          { location: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
        ],
      });
    }

    if (code) {
      andConditions.push({ code: { contains: code, mode: 'insensitive' } });
    }
    if (barcode) {
      andConditions.push({ barcode: { contains: barcode, mode: 'insensitive' } });
    }
    if (name) {
      andConditions.push({ name: { contains: name, mode: 'insensitive' } });
    }
    if (category && category !== 'Todos') {
      andConditions.push({ category: { contains: category, mode: 'insensitive' } });
    }
    if (brand) {
      andConditions.push({
        OR: [
          { brand: { contains: brand, mode: 'insensitive' } },
          { model: { contains: brand, mode: 'insensitive' } },
        ],
      });
    }
    if (unit && unit !== 'Todos') {
      andConditions.push({ unit: { contains: unit, mode: 'insensitive' } });
    }
    if (location) {
      andConditions.push({ location: { contains: location, mode: 'insensitive' } });
    }
    if (status && status !== 'Todos') {
      andConditions.push({ status });
    }
    if (isFixedAssetRaw === 'true') {
      andConditions.push({ isFixedAsset: true });
    } else if (isFixedAssetRaw === 'false') {
      andConditions.push({ isFixedAsset: false });
    }

    if (stockFilter === 'out') {
      andConditions.push({ stock: { lte: 0 } });
    } else if (stockFilter === 'ok') {
      andConditions.push({ stock: { gt: 0 } });
    } else if (stockFilter === 'low') {
      andConditions.push({ status: 'Bajo stock' });
    }

    if (priceMinRaw !== '' && !Number.isNaN(Number(priceMinRaw))) {
      andConditions.push({ salePrice: { gte: Number(priceMinRaw) } });
    }
    if (priceMaxRaw !== '' && !Number.isNaN(Number(priceMaxRaw))) {
      andConditions.push({ salePrice: { lte: Number(priceMaxRaw) } });
    }

    const where: Prisma.InventoryProductWhereInput = { AND: andConditions };
    const isLite = String(req.query.lite ?? '') === '1';

    const [total, items] = await Promise.all([
      prisma.inventoryProduct.count({ where }),
      prisma.inventoryProduct.findMany({
        where,
        orderBy,
        skip,
        take: pageSize,
        ...(isLite ? { omit: { photos: true } } : {}),
      }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    res.json({
      items: items.map(serializeProduct),
      total,
      page: Math.min(page, totalPages),
      pageSize,
      totalPages,
    });
  },
);

router.post(
  '/products',
  requireAuth,
  requirePermission('inventario.crear'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
      return;
    }

    const code = parsed.data.code.trim().toUpperCase();
    const exists = await prisma.inventoryProduct.findFirst({
      where: { tenantId, code },
    });
    if (exists) {
      res.status(409).json({ error: 'Ya existe un producto con ese código SKU en este tenant.' });
      return;
    }

    const effectiveStock =
      parsed.data.productType === 'EPP' && parsed.data.variants.length > 0
        ? parsed.data.variants.reduce((sum, v) => sum + (Number(v.qty) || 0), 0)
        : parsed.data.stock;

    const status = computeStatus(effectiveStock, parsed.data.minStock, parsed.data.status);

    const product = await prisma.inventoryProduct.create({
      data: {
        tenantId,
        productType: parsed.data.productType,
        code,
        skuInfinite: parsed.data.skuInfinite,
        barcode: parsed.data.barcode.trim(),
        name: parsed.data.name.trim(),
        aliases: parsed.data.aliases.map((a) => a.trim()).filter(Boolean),
        category: parsed.data.category.trim(),
        brand: parsed.data.brand.trim(),
        model: parsed.data.model.trim(),
        unit: parsed.data.unit.trim(),
        stock: effectiveStock,
        minStock: parsed.data.minStock,
        criticalStock: parsed.data.criticalStock,
        purchasePrice: parsed.data.purchasePrice,
        salePrice: parsed.data.salePrice,
        currency: parsed.data.currency,
        location: parsed.data.location.trim() || 'Almacén Principal',
        isFixedAsset: parsed.data.isFixedAsset,
        status,
        description: parsed.data.description.trim(),
        bulkConfig: parsed.data.bulkConfig ?? {},
        variants: parsed.data.variants,
        distinctVariantCost: parsed.data.distinctVariantCost,
        expiryControlEnabled: parsed.data.expiryControlEnabled,
        expiryConfig: parsed.data.expiryConfig ?? {},
        photos: parsed.data.photos,
      },
    });

    res.status(201).json({ product: serializeProduct(product) });
  },
);

router.patch(
  '/products/:id',
  requireAuth,
  requirePermission('inventario.editar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const id = String(req.params.id);
    const parsed = productSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
      return;
    }

    const existing = await prisma.inventoryProduct.findFirst({ where: { id, tenantId } });
    if (!existing) {
      res.status(404).json({ error: 'Producto no encontrado.' });
      return;
    }

    const data: Record<string, unknown> = { ...parsed.data };
    if (typeof data.code === 'string') {
      const code = data.code.trim().toUpperCase();
      const dup = await prisma.inventoryProduct.findFirst({
        where: { tenantId, code, NOT: { id } },
      });
      if (dup) {
        res.status(409).json({ error: 'Ya existe otro producto con ese código SKU.' });
        return;
      }
      data.code = code;
    }

    if (Array.isArray(data.aliases)) {
      data.aliases = (data.aliases as string[]).map((a) => a.trim()).filter(Boolean);
    }

    const nextType = typeof data.productType === 'string' ? data.productType : existing.productType;
    const nextVariants = Array.isArray(data.variants) ? (data.variants as any[]) : [];
    if (nextType === 'EPP' && Array.isArray(data.variants) && nextVariants.length > 0) {
      data.stock = nextVariants.reduce((sum, v) => sum + (Number(v.qty) || 0), 0);
    }

    const nextStock = typeof data.stock === 'number' ? data.stock : Number(existing.stock);
    const nextMinStock = typeof data.minStock === 'number' ? data.minStock : Number(existing.minStock);
    const nextStatus = typeof data.status === 'string' ? data.status : existing.status;
    data.status = computeStatus(nextStock, nextMinStock, nextStatus);

    const product = await prisma.inventoryProduct.update({
      where: { id },
      data,
    });

    res.json({ product: serializeProduct(product) });
  },
);

router.delete(
  '/products/:id',
  requireAuth,
  requirePermission('inventario.eliminar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const id = String(req.params.id);
    const deleted = await prisma.inventoryProduct.deleteMany({ where: { id, tenantId } });
    if (deleted.count === 0) {
      res.status(404).json({ error: 'Producto no encontrado.' });
      return;
    }
    res.json({ ok: true });
  },
);

// ──────────────────────────────────────────────────────────────
// Categorías de Inventario (CRUD por tenant)
// ──────────────────────────────────────────────────────────────
const DEFAULT_CATEGORIES = [
  { name: 'Equipos ONT', color: '#2563EB', description: 'Terminales ópticos y ONUs' },
  { name: 'Routers', color: '#7C3AED', description: 'Routers Wi-Fi y access points' },
  { name: 'Cables', color: '#0891B2', description: 'Patch cords, UTP y cables drop' },
  { name: 'Fibra Óptica', color: '#059669', description: 'Bobinas, conectores y cajas NAP' },
  { name: 'Accesorios', color: '#64748B', description: 'Soportes, abrazaderas y conectores' },
  { name: 'Herramientas', color: '#D97706', description: 'Herramientas de campo e instalación' },
  { name: 'EPP / Seguridad', color: '#DC2626', description: 'Equipos de protección personal' },
  { name: 'Activos Fijos', color: '#4F46E5', description: 'Equipos y bienes patrimoniales' },
  { name: 'General', color: '#475569', description: 'Otros artículos de inventario' },
];

const categorySchema = z.object({
  name: z.string().min(2, 'Nombre de categoría requerido'),
  description: z.string().optional().default(''),
  color: z.string().optional().default('#2563EB'),
});

router.get(
  '/categories',
  requireAuth,
  requirePermission('inventario.ver', 'inventario.crear', 'inventario.editar', 'actas.ver', 'actas.crear'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    let categories = await prisma.inventoryCategory.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
    });

    if (categories.length === 0) {
      await prisma.inventoryCategory.createMany({
        data: DEFAULT_CATEGORIES.map((c) => ({ ...c, tenantId })),
        skipDuplicates: true,
      });
      categories = await prisma.inventoryCategory.findMany({
        where: { tenantId },
        orderBy: { name: 'asc' },
      });
    }

    res.json({ categories });
  },
);

router.post(
  '/categories',
  requireAuth,
  requirePermission('inventario.crear', 'inventario.editar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const parsed = categorySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
      return;
    }

    const name = parsed.data.name.trim();
    const exists = await prisma.inventoryCategory.findFirst({
      where: { tenantId, name: { equals: name, mode: 'insensitive' } },
    });
    if (exists) {
      res.status(409).json({ error: 'Ya existe una categoría con ese nombre.' });
      return;
    }

    const category = await prisma.inventoryCategory.create({
      data: {
        tenantId,
        name,
        description: parsed.data.description.trim(),
        color: parsed.data.color || '#2563EB',
      },
    });
    res.status(201).json({ category });
  },
);

router.patch(
  '/categories/:id',
  requireAuth,
  requirePermission('inventario.editar', 'inventario.crear'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const id = String(req.params.id);
    const parsed = categorySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
      return;
    }

    const existing = await prisma.inventoryCategory.findFirst({ where: { id, tenantId } });
    if (!existing) {
      res.status(404).json({ error: 'Categoría no encontrada.' });
      return;
    }

    const nextName = parsed.data.name?.trim();
    if (nextName && nextName.toLowerCase() !== existing.name.toLowerCase()) {
      const dup = await prisma.inventoryCategory.findFirst({
        where: { tenantId, name: { equals: nextName, mode: 'insensitive' }, NOT: { id } },
      });
      if (dup) {
        res.status(409).json({ error: 'Ya existe otra categoría con ese nombre.' });
        return;
      }
    }

    const category = await prisma.inventoryCategory.update({
      where: { id },
      data: {
        ...(nextName ? { name: nextName } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description.trim() } : {}),
        ...(parsed.data.color !== undefined ? { color: parsed.data.color } : {}),
      },
    });

    // Propagar el nuevo nombre a los productos que usaban la categoría anterior
    if (nextName && nextName !== existing.name) {
      await prisma.inventoryProduct.updateMany({
        where: { tenantId, category: existing.name },
        data: { category: nextName },
      });
    }

    res.json({ category });
  },
);

router.delete(
  '/categories/:id',
  requireAuth,
  requirePermission('inventario.eliminar', 'inventario.editar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const id = String(req.params.id);
    const deleted = await prisma.inventoryCategory.deleteMany({ where: { id, tenantId } });
    if (deleted.count === 0) {
      res.status(404).json({ error: 'Categoría no encontrada.' });
      return;
    }
    res.json({ ok: true });
  },
);

// ──────────────────────────────────────────────────────────────
// Historial / Trazabilidad (Kardex, Compras, Instalaciones, EPP)
// ──────────────────────────────────────────────────────────────
function serializeMovement(m: any) {
  return {
    ...m,
    quantity: Number(m.quantity),
    unitCost: Number(m.unitCost),
    totalCost: Number(m.totalCost),
  };
}

router.get(
  '/history',
  requireAuth,
  requirePermission('inventario.ver', 'inventario.crear', 'inventario.editar', 'actas.ver'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const q = String(req.query.q ?? '').trim();

    if (!q) {
      res.json({ product: null, kpis: null, movements: [], purchases: [], installations: [], assignments: [] });
      return;
    }

    const product = await prisma.inventoryProduct.findFirst({
      where: {
        tenantId,
        OR: [
          { code: { equals: q, mode: 'insensitive' } },
          { barcode: { equals: q, mode: 'insensitive' } },
          { code: { contains: q, mode: 'insensitive' } },
          { barcode: { contains: q, mode: 'insensitive' } },
          { name: { contains: q, mode: 'insensitive' } },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!product) {
      res.status(404).json({ error: 'No se encontró ningún producto con ese SKU o código de barras.' });
      return;
    }

    const rawMovements = await prisma.inventoryMovement.findMany({
      where: { tenantId, productId: product.id },
      orderBy: { occurredAt: 'desc' },
    });

    const movements = rawMovements.map(serializeMovement);
    const purchases = movements.filter((m) => m.kind === 'PURCHASE');
    const installations = movements.filter((m) => m.kind === 'INSTALLATION');
    const assignments = movements.filter((m) => m.kind === 'ASSIGNMENT' || m.kind === 'RETURN');

    const installedQty = installations.reduce((s, m) => s + m.quantity, 0);
    const damagedQty = movements
      .filter((m) => m.kind === 'DAMAGED')
      .reduce((s, m) => s + m.quantity, 0);
    const observationQty = movements
      .filter((m) => m.kind === 'OBSERVATION')
      .reduce((s, m) => s + m.quantity, 0);
    const assignedActiveQty = movements
      .filter((m) => m.kind === 'ASSIGNMENT' && m.status === 'EN_CUSTODIA')
      .reduce((s, m) => s + m.quantity, 0);
    const availableQty = Number(product.stock);
    const totalRegistered = availableQty + installedQty + damagedQty + observationQty + assignedActiveQty;

    res.json({
      product: serializeProduct(product),
      kpis: {
        totalRegistered,
        availableQty,
        installedQty,
        damagedQty,
        observationQty,
        assignedActiveQty,
      },
      movements,
      purchases,
      installations,
      assignments: movements.filter((m) => m.kind === 'ASSIGNMENT'),
    });
  },
);

const movementSchema = z.object({
  productId: z.string().min(1),
  kind: z.enum(['PURCHASE', 'INSTALLATION', 'ASSIGNMENT', 'DAMAGED', 'OBSERVATION']),
  quantity: z.coerce.number().positive('La cantidad debe ser mayor a 0'),
  unitCost: z.coerce.number().min(0).optional().default(0),
  supplier: z.string().optional().default(''),
  invoiceNo: z.string().optional().default(''),
  clientName: z.string().optional().default(''),
  contractCode: z.string().optional().default(''),
  address: z.string().optional().default(''),
  serialMac: z.string().optional().default(''),
  staffName: z.string().optional().default(''),
  variantName: z.string().optional().default(''),
  notes: z.string().optional().default(''),
  occurredAt: z.string().optional(),
});

router.post(
  '/history',
  requireAuth,
  requirePermission('inventario.crear', 'inventario.editar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const parsed = movementSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
      return;
    }

    const product = await prisma.inventoryProduct.findFirst({
      where: { id: parsed.data.productId, tenantId },
    });
    if (!product) {
      res.status(404).json({ error: 'Producto no encontrado.' });
      return;
    }

    const qty = parsed.data.quantity;
    const currentStock = Number(product.stock);
    const isIncoming = parsed.data.kind === 'PURCHASE';

    if (!isIncoming && currentStock < qty) {
      res.status(400).json({ error: `Stock insuficiente (disponible: ${currentStock}).` });
      return;
    }

    const unitCost = parsed.data.unitCost || Number(product.purchasePrice);
    const totalCost = qty * unitCost;
    const nextStock = isIncoming ? currentStock + qty : Math.max(0, currentStock - qty);
    const occurredAt = parsed.data.occurredAt ? new Date(parsed.data.occurredAt) : new Date();

    const movement = await prisma.$transaction(async (tx) => {
      const created = await tx.inventoryMovement.create({
        data: {
          tenantId,
          productId: product.id,
          kind: parsed.data.kind,
          quantity: qty,
          unitCost,
          totalCost,
          status: parsed.data.kind === 'ASSIGNMENT' ? 'EN_CUSTODIA' : 'COMPLETADO',
          supplier: parsed.data.supplier.trim(),
          invoiceNo: parsed.data.invoiceNo.trim(),
          clientName: parsed.data.clientName.trim(),
          contractCode: parsed.data.contractCode.trim(),
          address: parsed.data.address.trim(),
          serialMac: parsed.data.serialMac.trim(),
          staffName: parsed.data.staffName.trim(),
          variantName: parsed.data.variantName.trim(),
          notes: parsed.data.notes.trim(),
          occurredAt: Number.isNaN(occurredAt.getTime()) ? new Date() : occurredAt,
        },
      });

      await tx.inventoryProduct.update({
        where: { id: product.id },
        data: {
          stock: nextStock,
          status: computeStatus(nextStock, Number(product.minStock), product.status),
        },
      });

      return created;
    });

    res.status(201).json({ movement: serializeMovement(movement) });
  },
);

router.post(
  '/history/:id/return',
  requireAuth,
  requirePermission('inventario.editar', 'inventario.crear'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const id = String(req.params.id);

    const existing = await prisma.inventoryMovement.findFirst({
      where: { id, tenantId, kind: 'ASSIGNMENT' },
      include: { product: true },
    });
    if (!existing) {
      res.status(404).json({ error: 'Asignación no encontrada.' });
      return;
    }
    if (existing.status === 'DEVUELTO') {
      res.status(400).json({ error: 'Esta asignación ya fue devuelta a stock.' });
      return;
    }

    const qty = Number(existing.quantity);
    const nextStock = Number(existing.product.stock) + qty;

    await prisma.$transaction(async (tx) => {
      await tx.inventoryMovement.update({
        where: { id: existing.id },
        data: { status: 'DEVUELTO' },
      });

      await tx.inventoryMovement.create({
        data: {
          tenantId,
          productId: existing.productId,
          kind: 'RETURN',
          quantity: qty,
          status: 'COMPLETADO',
          staffName: existing.staffName,
          variantName: existing.variantName,
          notes: `Devolución a stock de asignación (${existing.staffName || 'Personal'})`,
          occurredAt: new Date(),
        },
      });

      await tx.inventoryProduct.update({
        where: { id: existing.productId },
        data: {
          stock: nextStock,
          status: computeStatus(nextStock, Number(existing.product.minStock), existing.product.status),
        },
      });
    });

    res.json({ ok: true });
    emitBackpackUpdate(tenantId, { action: 'return', productId: existing.productId });
  },
);

// ──────────────────────────────────────────────────────────────
// MOCHILA Y ASIGNACIÓN / DESASIGNACIÓN / TRANSFERENCIA
// ──────────────────────────────────────────────────────────────
router.get(
  '/backpack/stream',
  requireAuth,
  (req: AuthRequest, res) => {
    subscribeBackpackStream(req.user!.tenantId, req, res);
  },
);

router.get(
  '/my-backpack',
  requireAuth,
  async (req: AuthRequest, res) => {
    const authUser = req.user!;
    const backpacks = await computeBackpacks(authUser.tenantId, authUser.userId);
    res.json({
      backpack: backpacks[0] || null,
      backpacks,
    });
  },
);

router.get(
  '/backpack',
  requireAuth,
  requirePermission('mochila.ver', 'mochila.ver_todos', 'inventario.ver', 'inventario.asignar'),
  async (req: AuthRequest, res) => {
    const authUser = req.user!;
    const perms = await getUserPermissions(authUser.userId, authUser.tenantId);
    const hasPerm = (key: string) => authUser.role === 'ADMIN' || perms.includes('*') || perms.includes(key);

    const canViewAll =
      hasPerm('mochila.ver_todos') ||
      hasPerm('inventario.ver') ||
      hasPerm('inventario.asignar');

    const requestedUserId = String(req.query.userId ?? '').trim();
    const filterUserId = canViewAll ? requestedUserId || undefined : authUser.userId;

    const backpacks = await computeBackpacks(authUser.tenantId, filterUserId);
    res.json({
      canViewAll,
      canAssign:
        hasPerm('inventario.asignar') ||
        hasPerm('inventario.editar') ||
        hasPerm('inventario.crear'),
      backpacks,
    });
  },
);

const assignSchema = z.object({
  userId: z.string().min(1, 'Selecciona un usuario'),
  productId: z.string().min(1, 'Selecciona un producto'),
  quantity: z.coerce.number().positive('La cantidad debe ser mayor a 0'),
  serialMac: z.string().optional().default(''),
  variantName: z.string().optional().default(''),
  notes: z.string().optional().default(''),
});

router.post(
  '/assign',
  requireAuth,
  requirePermission('inventario.asignar', 'inventario.editar', 'inventario.crear'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const parsed = assignSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
      return;
    }

    const { userId, productId, quantity, serialMac, variantName, notes } = parsed.data;
    const [targetUser, product] = await Promise.all([
      prisma.user.findFirst({ where: { id: userId, tenantId }, select: { id: true, name: true } }),
      prisma.inventoryProduct.findFirst({ where: { id: productId, tenantId } }),
    ]);

    if (!targetUser) {
      res.status(404).json({ error: 'Usuario no encontrado en este tenant.' });
      return;
    }
    if (!product) {
      res.status(404).json({ error: 'Producto no encontrado.' });
      return;
    }

    const currentStock = Number(product.stock) || 0;
    if (quantity > currentStock) {
      res.status(400).json({
        error: `Stock insuficiente en almacén. Disponible: ${currentStock} ${product.unit}`,
      });
      return;
    }

    let updatedVariants: any[] | null = null;
    if (product.productType === 'EPP' && variantName.trim() && Array.isArray(product.variants)) {
      updatedVariants = (product.variants as any[]).map((v) => {
        if (String(v?.name || '').trim().toLowerCase() === variantName.trim().toLowerCase()) {
          const nextVQty = Math.max(0, (Number(v.qty) || 0) - quantity);
          return { ...v, qty: nextVQty };
        }
        return v;
      });
    }

    const unitCost = Number(product.purchasePrice) || 0;
    const nextStock = Math.round((currentStock - quantity) * 100) / 100;

    const movement = await prisma.$transaction(async (tx) => {
      const created = await tx.inventoryMovement.create({
        data: {
          tenantId,
          productId: product.id,
          kind: 'ASSIGNMENT',
          quantity,
          unitCost,
          totalCost: Math.round(quantity * unitCost * 100) / 100,
          status: 'EN_CUSTODIA',
          staffName: targetUser.name,
          serialMac: serialMac.trim(),
          variantName: variantName.trim(),
          notes: buildUidTag(targetUser.id, notes.trim() || `Asignado a mochila de ${targetUser.name}`),
          occurredAt: new Date(),
        },
      });

      await tx.inventoryProduct.update({
        where: { id: product.id },
        data: {
          stock: nextStock,
          status: computeStatus(nextStock, Number(product.minStock), product.status),
          ...(updatedVariants ? { variants: updatedVariants } : {}),
        },
      });

      return created;
    });

    emitBackpackUpdate(tenantId, { action: 'assign', userId: targetUser.id, productId: product.id });
    res.status(201).json({ ok: true, movement: serializeMovement(movement) });
  },
);

const unassignSchema = z.object({
  userId: z.string().min(1, 'Selecciona un usuario'),
  productId: z.string().min(1, 'Selecciona un producto'),
  quantity: z.coerce.number().positive('La cantidad debe ser mayor a 0'),
  serialMac: z.string().optional().default(''),
  variantName: z.string().optional().default(''),
  condition: z.enum(['BUENO', 'DANADO', 'EXTRAVIADO']).default('BUENO'),
  notes: z.string().optional().default(''),
});

router.post(
  '/unassign',
  requireAuth,
  requirePermission('inventario.asignar', 'inventario.editar', 'inventario.crear'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const parsed = unassignSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
      return;
    }

    const { userId, productId, quantity, serialMac, variantName, condition, notes } = parsed.data;
    const [targetUser, product, summaries] = await Promise.all([
      prisma.user.findFirst({ where: { id: userId, tenantId }, select: { id: true, name: true } }),
      prisma.inventoryProduct.findFirst({ where: { id: productId, tenantId } }),
      computeBackpacks(tenantId, userId),
    ]);

    if (!targetUser || !product) {
      res.status(404).json({ error: 'Usuario o producto no encontrado.' });
      return;
    }

    const normVar = variantName.trim().toLowerCase();
    const normSer = serialMac.trim().toLowerCase();
    const heldItem = summaries[0]?.items.find(
      (i) =>
        i.productId === productId &&
        i.variantName.trim().toLowerCase() === normVar &&
        i.serialMac.trim().toLowerCase() === normSer,
    );

    if (!heldItem || heldItem.quantity < quantity) {
      res.status(400).json({
        error: `El usuario solo tiene ${heldItem?.quantity ?? 0} disponible(s) en su mochila.`,
      });
      return;
    }

    const returnToStock = condition === 'BUENO';
    const unitCost = heldItem.unitCost || Number(product.purchasePrice) || 0;
    const nextStock = returnToStock
      ? Math.round((Number(product.stock) + quantity) * 100) / 100
      : Number(product.stock);

    let updatedVariants: any[] | null = null;
    if (returnToStock && product.productType === 'EPP' && variantName.trim() && Array.isArray(product.variants)) {
      updatedVariants = (product.variants as any[]).map((v) => {
        if (String(v?.name || '').trim().toLowerCase() === normVar) {
          return { ...v, qty: (Number(v.qty) || 0) + quantity };
        }
        return v;
      });
    }

    const conditionLabel =
      condition === 'BUENO'
        ? 'Devuelto en buen estado al almacén'
        : condition === 'DANADO'
        ? 'Retirado por daño / defecto'
        : 'Reportado como extraviado';

    const movement = await prisma.$transaction(async (tx) => {
      const created = await tx.inventoryMovement.create({
        data: {
          tenantId,
          productId: product.id,
          kind: returnToStock ? 'RETURN' : 'DAMAGED',
          quantity,
          unitCost,
          totalCost: Math.round(quantity * unitCost * 100) / 100,
          status: 'COMPLETADO',
          staffName: targetUser.name,
          serialMac: serialMac.trim(),
          variantName: variantName.trim(),
          notes: buildUidTag(
            targetUser.id,
            `${conditionLabel}${notes.trim() ? ` · ${notes.trim()}` : ''}`,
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
            ...(updatedVariants ? { variants: updatedVariants } : {}),
          },
        });
      }

      return created;
    });

    emitBackpackUpdate(tenantId, { action: 'unassign', userId: targetUser.id, productId: product.id });
    res.status(201).json({ ok: true, movement: serializeMovement(movement) });
  },
);

const transferSchema = z.object({
  fromUserId: z.string().min(1, 'Selecciona el usuario origen'),
  toUserId: z.string().min(1, 'Selecciona el usuario destino'),
  productId: z.string().min(1, 'Selecciona un producto'),
  quantity: z.coerce.number().positive('La cantidad debe ser mayor a 0'),
  serialMac: z.string().optional().default(''),
  variantName: z.string().optional().default(''),
  notes: z.string().optional().default(''),
});

router.post(
  '/transfer',
  requireAuth,
  requirePermission('inventario.asignar', 'inventario.editar', 'inventario.crear'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const parsed = transferSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
      return;
    }

    const { fromUserId, toUserId, productId, quantity, serialMac, variantName, notes } = parsed.data;
    if (fromUserId === toUserId) {
      res.status(400).json({ error: 'El usuario origen y destino deben ser distintos.' });
      return;
    }

    const [fromUser, toUser, product, summaries] = await Promise.all([
      prisma.user.findFirst({ where: { id: fromUserId, tenantId }, select: { id: true, name: true } }),
      prisma.user.findFirst({ where: { id: toUserId, tenantId }, select: { id: true, name: true } }),
      prisma.inventoryProduct.findFirst({ where: { id: productId, tenantId } }),
      computeBackpacks(tenantId, fromUserId),
    ]);

    if (!fromUser || !toUser || !product) {
      res.status(404).json({ error: 'Usuario o producto no encontrado.' });
      return;
    }

    const normVar = variantName.trim().toLowerCase();
    const normSer = serialMac.trim().toLowerCase();
    const heldItem = summaries[0]?.items.find(
      (i) =>
        i.productId === productId &&
        i.variantName.trim().toLowerCase() === normVar &&
        i.serialMac.trim().toLowerCase() === normSer,
    );

    if (!heldItem || heldItem.quantity < quantity) {
      res.status(400).json({
        error: `${fromUser.name} solo tiene ${heldItem?.quantity ?? 0} disponible(s) en su mochila.`,
      });
      return;
    }

    const unitCost = heldItem.unitCost || Number(product.purchasePrice) || 0;
    const totalCost = Math.round(quantity * unitCost * 100) / 100;
    const now = new Date();
    const extraNote = notes.trim() ? ` · ${notes.trim()}` : '';

    await prisma.$transaction(async (tx) => {
      await tx.inventoryMovement.create({
        data: {
          tenantId,
          productId: product.id,
          kind: 'RETURN',
          quantity,
          unitCost,
          totalCost,
          status: 'TRANSFERIDO',
          staffName: fromUser.name,
          serialMac: serialMac.trim(),
          variantName: variantName.trim(),
          notes: buildUidTag(
            fromUser.id,
            `[TRANSFER_OUT→${toUser.id}] Transferido a ${toUser.name}${extraNote}`,
          ),
          occurredAt: now,
        },
      });

      await tx.inventoryMovement.create({
        data: {
          tenantId,
          productId: product.id,
          kind: 'ASSIGNMENT',
          quantity,
          unitCost,
          totalCost,
          status: 'EN_CUSTODIA',
          staffName: toUser.name,
          serialMac: serialMac.trim(),
          variantName: variantName.trim(),
          notes: buildUidTag(
            toUser.id,
            `[TRANSFER_IN←${fromUser.id}] Recibido desde ${fromUser.name}${extraNote}`,
          ),
          occurredAt: now,
        },
      });
    });

    emitBackpackUpdate(tenantId, { action: 'transfer', userId: toUser.id, productId: product.id });
    res.status(201).json({ ok: true });
  },
);

// ──────────────────────────────────────────────────────────────
// IMPORTAR INFORMACIÓN Y FOTOS DESDE UNA URL DE PRODUCTO
// ──────────────────────────────────────────────────────────────
const fetchUrlSchema = z.object({
  url: z.string().url('Ingresa una URL válida (https://...)'),
});

router.post(
  '/fetch-url',
  requireAuth,
  requirePermission('inventario.crear', 'inventario.editar'),
  async (req: AuthRequest, res) => {
    const parsed = fetchUrlSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'URL inválida' });
      return;
    }

    try {
      const result = await scrapeProductUrl(parsed.data.url);
      res.json(result);
    } catch (err) {
      res.status(422).json({
        error:
          err instanceof Error && err.name === 'AbortError'
            ? 'Tiempo de espera agotado al leer la URL.'
            : err instanceof Error
            ? err.message
            : 'No se pudo obtener información desde esa URL.',
      });
    }
  },
);

export default router;

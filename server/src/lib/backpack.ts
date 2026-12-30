import { prisma } from './prisma.js';
import { emitBackpackUpdate } from './backpackEvents.js';

export interface BackpackAlert {
  severity: 'danger' | 'warning';
  label: string;
}

export interface BackpackEntry {
  key: string;
  productId: string;
  code: string;
  barcode: string;
  name: string;
  productType: 'SIMPLE' | 'BULK' | 'EPP';
  category: string;
  unit: string;
  currency: string;
  unitCost: number;
  variantName: string;
  serialMac: string;
  quantity: number;
  totalValue: number;
  photo: string | null;
  assignedAt: string;
  alerts: BackpackAlert[];
}

export interface BackpackUserSummary {
  userId: string;
  name: string;
  email: string;
  role: string;
  title: string;
  avatarUrl: string | null;
  isActive: boolean;
  totalItems: number;
  totalUnits: number;
  totalValue: number;
  alertsCount: number;
  dangerAlertsCount: number;
  countsByType: {
    SIMPLE: number;
    BULK: number;
    EPP: number;
  };
  items: BackpackEntry[];
}

export function extractUidFromNotes(notes?: string | null): string | null {
  if (!notes) return null;
  const match = notes.match(/\[uid:([^\]]+)\]/);
  return match ? match[1].trim() : null;
}

export function buildUidTag(userId: string, extra?: string): string {
  const clean = (extra || '').trim();
  return clean ? `[uid:${userId}] ${clean}` : `[uid:${userId}]`;
}

function normalizeStr(v?: string | null): string {
  return String(v || '').trim().toLowerCase();
}

export function computeProductAlerts(product: any, assignedAtIso: string): BackpackAlert[] {
  const alerts: BackpackAlert[] = [];
  if (!product?.expiryControlEnabled) return alerts;

  const cfg = (product.expiryConfig || {}) as {
    mode?: string;
    expiryDate?: string;
    lifespanValue?: number;
    lifespanUnit?: string;
    inspectionDays?: number;
    requiresInspection?: boolean;
  };

  const now = Date.now();
  const dayMs = 86400000;

  if ((cfg.mode === 'expiry' || cfg.mode === 'both') && cfg.expiryDate) {
    const expTime = new Date(cfg.expiryDate).getTime();
    if (!Number.isNaN(expTime)) {
      const daysLeft = Math.ceil((expTime - now) / dayMs);
      if (daysLeft < 0) {
        alerts.push({ severity: 'danger', label: `Vencido hace ${Math.abs(daysLeft)}d` });
      } else if (daysLeft <= 30) {
        alerts.push({ severity: 'warning', label: `Vence en ${daysLeft}d` });
      }
    }
  }

  if (cfg.mode === 'lifespan' || cfg.mode === 'both') {
    const assignedMs = new Date(assignedAtIso).getTime();
    if (!Number.isNaN(assignedMs)) {
      const daysHeld = Math.floor((now - assignedMs) / dayMs);

      const lifespanVal = Number(cfg.lifespanValue) || 0;
      if (lifespanVal > 0) {
        const unit = (cfg.lifespanUnit || '').toLowerCase();
        const lifespanDays = unit.includes('año')
          ? lifespanVal * 365
          : unit.includes('día') || unit.includes('dia')
          ? lifespanVal
          : lifespanVal * 30;
        if (daysHeld >= lifespanDays) {
          alerts.push({ severity: 'danger', label: 'Vida útil cumplida' });
        } else if (lifespanDays - daysHeld <= 15) {
          alerts.push({ severity: 'warning', label: `Recambio en ${lifespanDays - daysHeld}d` });
        }
      }

      const inspDays = Number(cfg.inspectionDays) || 0;
      if (cfg.requiresInspection !== false && inspDays > 0 && daysHeld >= inspDays) {
        alerts.push({ severity: 'warning', label: 'Inspección requerida' });
      }
    }
  }

  return alerts;
}

/**
 * Calcula las mochilas reales de los usuarios a partir de InventoryMovement.
 * Compatible 100% con PostgreSQL y MySQL (no requiere migraciones nuevas).
 */
export async function computeBackpacks(
  tenantId: string,
  filterUserId?: string,
): Promise<BackpackUserSummary[]> {
  const users = await prisma.user.findMany({
    where: {
      tenantId,
      ...(filterUserId ? { id: filterUserId } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      title: true,
      avatarUrl: true,
      isActive: true,
    },
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
  });

  if (users.length === 0) return [];

  const userById = new Map(users.map((u) => [u.id, u]));
  const userIdByName = new Map<string, string>();
  for (const u of users) {
    userIdByName.set(normalizeStr(u.name), u.id);
  }

  const movements = await prisma.inventoryMovement.findMany({
    where: {
      tenantId,
      kind: { in: ['ASSIGNMENT', 'RETURN', 'DAMAGED', 'INSTALLATION'] },
    },
    select: {
      productId: true,
      kind: true,
      quantity: true,
      variantName: true,
      serialMac: true,
      unitCost: true,
      notes: true,
      staffName: true,
      occurredAt: true,
      createdAt: true,
    },
    orderBy: [{ occurredAt: 'asc' }, { createdAt: 'asc' }],
  });

  // Map: userId -> Map<entryKey, { qty, assignedAt, productId, variantName, serialMac, unitCost }>
  const heldByUser = new Map<
    string,
    Map<
      string,
      {
        qty: number;
        assignedAt: string;
        productId: string;
        variantName: string;
        serialMac: string;
        unitCost: number;
      }
    >
  >();

  for (const u of users) {
    heldByUser.set(u.id, new Map());
  }

  for (const m of movements) {
    if (!m.productId) continue;

    // Resolver usuario dueño del movimiento
    let uid = extractUidFromNotes(m.notes);
    if (!uid && m.staffName) {
      uid = userIdByName.get(normalizeStr(m.staffName)) ?? null;
    }
    if (!uid || !userById.has(uid)) continue;

    const qty = Number(m.quantity) || 0;
    if (qty <= 0) continue;

    const variantName = (m.variantName || '').trim();
    const serialMac = (m.serialMac || '').trim();
    const key = `${m.productId}::${normalizeStr(variantName)}::${normalizeStr(serialMac)}`;

    const userMap = heldByUser.get(uid)!;
    const current = userMap.get(key);

    if (m.kind === 'ASSIGNMENT') {
      const occurredIso = (m.occurredAt || m.createdAt).toISOString();
      if (current) {
        current.qty = Math.round((current.qty + qty) * 100) / 100;
      } else {
        userMap.set(key, {
          qty: Math.round(qty * 100) / 100,
          assignedAt: occurredIso,
          productId: m.productId,
          variantName,
          serialMac,
          unitCost: Number(m.unitCost) || 0,
        });
      }
    } else if (m.kind === 'RETURN' || m.kind === 'DAMAGED' || m.kind === 'INSTALLATION') {
      // Solo descontar INSTALLATION si proviene de una mochila (tiene [uid:...] o [ACT:...])
      if (m.kind === 'INSTALLATION' && !extractUidFromNotes(m.notes)) continue;
      if (current) {
        current.qty = Math.round((current.qty - qty) * 100) / 100;
        if (current.qty <= 0.0001) {
          userMap.delete(key);
        }
      }
    }
  }

  // Cargar una sola vez los productos que realmente están en alguna mochila
  const activeProductIds = new Set<string>();
  for (const userMap of heldByUser.values()) {
    for (const entry of userMap.values()) {
      activeProductIds.add(entry.productId);
    }
  }

  const productById = new Map<string, any>();
  if (activeProductIds.size > 0) {
    const activeProducts = await prisma.inventoryProduct.findMany({
      where: {
        tenantId,
        id: { in: Array.from(activeProductIds) },
      },
      select: {
        id: true,
        code: true,
        barcode: true,
        name: true,
        productType: true,
        category: true,
        unit: true,
        currency: true,
        purchasePrice: true,
        expiryControlEnabled: true,
        expiryConfig: true,
        photos: true,
      },
    });
    for (const p of activeProducts) {
      productById.set(p.id, p);
    }
  }

  return users.map((u) => {
    const userMap = heldByUser.get(u.id)!;
    const items: BackpackEntry[] = [];
    const countsByType = { SIMPLE: 0, BULK: 0, EPP: 0 };
    let totalUnits = 0;
    let totalValue = 0;
    let alertsCount = 0;
    let dangerAlertsCount = 0;

    for (const [key, entry] of userMap.entries()) {
      const p = productById.get(entry.productId);
      if (!p) continue;
      const effectiveUnitCost = entry.unitCost || Number(p.purchasePrice) || 0;
      const pType = (p.productType === 'BULK' || p.productType === 'EPP'
        ? p.productType
        : 'SIMPLE') as 'SIMPLE' | 'BULK' | 'EPP';
      const photos = Array.isArray(p.photos) ? p.photos : [];
      const itemValue = Math.round(entry.qty * effectiveUnitCost * 100) / 100;
      const alerts = computeProductAlerts(p, entry.assignedAt);

      countsByType[pType] += 1;
      totalUnits += entry.qty;
      totalValue += itemValue;
      if (alerts.length > 0) alertsCount += alerts.length;
      if (alerts.some((a) => a.severity === 'danger')) dangerAlertsCount += 1;

      items.push({
        key,
        productId: p.id,
        code: p.code,
        barcode: p.barcode || '',
        name: p.name,
        productType: pType,
        category: p.category || 'General',
        unit: p.unit || 'Unidad',
        currency: p.currency || 'PEN',
        unitCost: effectiveUnitCost,
        variantName: entry.variantName,
        serialMac: entry.serialMac,
        quantity: entry.qty,
        totalValue: itemValue,
        photo: typeof photos[0] === 'string' ? photos[0] : null,
        assignedAt: entry.assignedAt,
        alerts,
      });
    }

    items.sort((a, b) => a.name.localeCompare(b.name));

    return {
      userId: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      title: u.title || '',
      avatarUrl: u.avatarUrl || null,
      isActive: u.isActive,
      totalItems: items.length,
      totalUnits: Math.round(totalUnits * 100) / 100,
      totalValue: Math.round(totalValue * 100) / 100,
      alertsCount,
      dangerAlertsCount,
      countsByType,
      items,
    };
  });
}

/**
 * Descuenta automáticamente equipos y materiales consumidos en un Acta finalizada
 * desde la mochila del técnico asignado (evitando descontar dos veces la misma acta).
 */
export async function deductActItemsFromBackpack(params: {
  tenantId: string;
  actCode: string;
  techId: string | null | undefined;
  clientName: string;
  installAddress: string;
  equipments: any[];
  materials: any[];
}): Promise<number> {
  const { tenantId, actCode, techId, clientName, installAddress, equipments, materials } = params;
  if (!techId || !actCode) return 0;

  // Evitar doble descuento para la misma acta
  const alreadyDeducted = await prisma.inventoryMovement.findFirst({
    where: {
      tenantId,
      contractCode: actCode,
      kind: 'INSTALLATION',
      notes: { contains: `[ACT:${actCode}]` },
    },
    select: { id: true },
  });
  if (alreadyDeducted) return 0;

  const tech = await prisma.user.findFirst({
    where: { id: techId, tenantId },
    select: { id: true, name: true },
  });
  if (!tech) return 0;

  const summaries = await computeBackpacks(tenantId, tech.id);
  const backpack = summaries[0];
  if (!backpack || backpack.items.length === 0) return 0;

  // Copia mutable de stock disponible en mochila para esta transacción
  const available = backpack.items.map((i) => ({ ...i }));
  let deductedCount = 0;

  const rawItems: { qty: number; productId?: string; code?: string; serial?: string; name?: string; variant?: string }[] = [];

  for (const eq of Array.isArray(equipments) ? equipments : []) {
    if (!eq || typeof eq !== 'object') continue;
    rawItems.push({
      qty: Number(eq.quantity ?? eq.qty ?? 1) || 1,
      productId: eq.productId,
      code: eq.code || eq.sku,
      serial: eq.serial || eq.serialMac || eq.mac || eq.sn,
      name: eq.model || eq.name || eq.type,
      variant: eq.variantName || '',
    });
  }

  for (const mat of Array.isArray(materials) ? materials : []) {
    if (!mat || typeof mat !== 'object') continue;
    rawItems.push({
      qty: Number(mat.quantity ?? mat.qty ?? 0) || 0,
      productId: mat.productId,
      code: mat.code || mat.sku,
      serial: mat.serial || mat.serialMac || mat.barcode,
      name: mat.name || mat.material || mat.description,
      variant: mat.variantName || '',
    });
  }

  for (const row of rawItems) {
    if (row.qty <= 0) continue;
    const rowSerial = normalizeStr(row.serial);
    const rowCode = normalizeStr(row.code);
    const rowName = normalizeStr(row.name);

    const match = available.find((slot) => {
      if (slot.quantity <= 0) return false;
      if (row.productId && slot.productId === row.productId) return true;
      if (rowSerial && normalizeStr(slot.serialMac) === rowSerial) return true;
      if (rowCode && (normalizeStr(slot.code) === rowCode || normalizeStr(slot.barcode) === rowCode)) return true;
      if (rowName && (normalizeStr(slot.name) === rowName || normalizeStr(slot.name).includes(rowName))) return true;
      return false;
    });

    if (!match) continue;
    const takeQty = Math.min(row.qty, match.quantity);
    if (takeQty <= 0) continue;

    match.quantity = Math.round((match.quantity - takeQty) * 100) / 100;

    await prisma.inventoryMovement.create({
      data: {
        tenantId,
        productId: match.productId,
        kind: 'INSTALLATION',
        quantity: takeQty,
        unitCost: match.unitCost,
        totalCost: Math.round(takeQty * match.unitCost * 100) / 100,
        status: 'COMPLETADO',
        staffName: tech.name,
        clientName: clientName || '',
        contractCode: actCode,
        address: installAddress || '',
        serialMac: row.serial || match.serialMac || '',
        variantName: row.variant || match.variantName || '',
        notes: buildUidTag(tech.id, `[ACT:${actCode}] Descontado automáticamente desde Acta ${actCode}`),
        occurredAt: new Date(),
      },
    });
    deductedCount += 1;
  }

  if (deductedCount > 0) {
    emitBackpackUpdate(tenantId, { action: 'act-deduct', userId: tech.id });
  }

  return deductedCount;
}

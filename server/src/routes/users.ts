import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { invalidateAuthCache, requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.js';

const router = Router();

const profileFields = {
  documentId: z.string().optional(),
  branch: z.string().optional(),
  phone: z.string().optional(),
  emergencyContact: z.string().optional(),
  baseSalary: z.coerce.number().min(0).optional(),
  monthlyBonus: z.coerce.number().min(0).optional(),
  bonusReason: z.string().optional(),
  workMode: z.string().optional(),
  checkInTime: z.string().optional(),
  checkOutTime: z.string().optional(),
  shiftLabel: z.string().optional(),
  workDays: z.array(z.string()).optional(),
  contractType: z.string().optional(),
  hireDate: z.string().nullable().optional(),
  contractEndDate: z.string().nullable().optional(),
  pensionRegime: z.string().optional(),
  vacationDays: z.coerce.number().int().min(0).optional(),
  accountStatus: z.string().optional(),
};

const createUserSchema = z.object({
  name: z.string().min(2, 'Nombre requerido'),
  email: z.string().email('Correo inválido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
  title: z.string().optional(),
  role: z.enum(['ADMIN', 'MANAGER', 'MEMBER']).optional(),
  roleId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
  ...profileFields,
});

const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email('Correo inválido').optional(),
  password: z.string().min(6, 'Mínimo 6 caracteres').optional(),
  title: z.string().optional(),
  role: z.enum(['ADMIN', 'MANAGER', 'MEMBER']).optional(),
  roleId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
  isAway: z.boolean().optional(),
  ...profileFields,
});

const userSelect = {
  id: true,
  tenantId: true,
  name: true,
  email: true,
  role: true,
  roleId: true,
  roleDef: { select: { id: true, name: true } },
  title: true,
  isAway: true,
  isActive: true,
  documentId: true,
  branch: true,
  phone: true,
  emergencyContact: true,
  baseSalary: true,
  monthlyBonus: true,
  bonusReason: true,
  workMode: true,
  checkInTime: true,
  checkOutTime: true,
  shiftLabel: true,
  workDays: true,
  contractType: true,
  hireDate: true,
  contractEndDate: true,
  pensionRegime: true,
  vacationDays: true,
  accountStatus: true,
  createdAt: true,
};

function serializeUser(u: any) {
  return {
    ...u,
    baseSalary: Number(u.baseSalary ?? 0),
    monthlyBonus: Number(u.monthlyBonus ?? 0),
  };
}

function parseDate(val?: string | null): Date | null | undefined {
  if (val === undefined) return undefined;
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

router.get('/', requireAuth, requirePermission('usuarios.ver'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  const users = await prisma.user.findMany({
    where: {
      tenantId,
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
              { title: { contains: q, mode: 'insensitive' } },
              { documentId: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: 'asc' },
    select: userSelect,
  });

  res.json({ users: users.map(serializeUser) });
});

router.post('/', requireAuth, requirePermission('usuarios.crear'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const exists = await prisma.user.findFirst({ where: { tenantId, email } });
  if (exists) {
    res.status(409).json({ error: 'Ya existe un usuario con ese correo en este tenant.' });
    return;
  }

  if (parsed.data.role === 'ADMIN' && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'Solo un Administrador puede asignar el rol ADMIN.' });
    return;
  }

  if (parsed.data.roleId) {
    const validRole = await prisma.roleDefinition.findFirst({
      where: { id: parsed.data.roleId, tenantId },
    });
    if (!validRole) {
      res.status(400).json({ error: 'El rol seleccionado no pertenece a este tenant.' });
      return;
    }
    if (req.user!.role !== 'ADMIN') {
      const callerPerms = req.user!.permissions || [];
      const targetPerms = Array.isArray(validRole.permissions) ? validRole.permissions.map(String) : [];
      const hasEscalation = targetPerms.some((p) => !callerPerms.includes(p));
      if (hasEscalation) {
        res.status(403).json({ error: 'No puedes asignar un rol con permisos superiores a los tuyos.' });
        return;
      }
    }
  }

  const d = parsed.data;
  const passwordHash = await bcrypt.hash(d.password, 10);
  const isActiveFromStatus = d.accountStatus ? d.accountStatus.startsWith('Activo') : true;

  const user = await prisma.user.create({
    data: {
      tenantId,
      name: d.name,
      email,
      passwordHash,
      title: d.title?.trim() || 'Miembro del equipo',
      role: d.role ?? 'MEMBER',
      roleId: d.roleId || null,
      isActive: d.isActive ?? isActiveFromStatus,
      documentId: d.documentId ?? '',
      branch: d.branch ?? '',
      phone: d.phone ?? '',
      emergencyContact: d.emergencyContact ?? '',
      baseSalary: d.baseSalary ?? 0,
      monthlyBonus: d.monthlyBonus ?? 0,
      bonusReason: d.bonusReason ?? '',
      workMode: d.workMode ?? 'Oficina (Huella Dactilar)',
      checkInTime: d.checkInTime ?? '08:00',
      checkOutTime: d.checkOutTime ?? '17:00',
      shiftLabel: d.shiftLabel ?? '08:00 - 17:00',
      workDays: d.workDays ?? ['LUN', 'MAR', 'MIE', 'JUE', 'VIE'],
      contractType: d.contractType ?? 'Plazo Fijo (Renovable)',
      hireDate: parseDate(d.hireDate) ?? null,
      contractEndDate: parseDate(d.contractEndDate) ?? null,
      pensionRegime: d.pensionRegime ?? 'AFP Integra - Comisión Mixta (11.37%)',
      vacationDays: d.vacationDays ?? 0,
      accountStatus:
        d.accountStatus ?? 'Activo / En funciones (Habilitado para turnos y asistencias)',
    },
    select: userSelect,
  });

  res.status(201).json({ user: serializeUser(user) });
});

router.patch('/:id', requireAuth, requirePermission('usuarios.editar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const id = String(req.params.id);
  const parsed = updateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  if (id === req.user!.userId && (parsed.data.role !== undefined || parsed.data.roleId !== undefined)) {
    res.status(403).json({ error: 'No puedes modificar tu propio rol.' });
    return;
  }

  if (parsed.data.role === 'ADMIN' && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'Solo un Administrador puede asignar el rol ADMIN.' });
    return;
  }

  if (parsed.data.roleId) {
    const validRole = await prisma.roleDefinition.findFirst({
      where: { id: parsed.data.roleId, tenantId },
    });
    if (!validRole) {
      res.status(400).json({ error: 'Rol inválido para este tenant.' });
      return;
    }
    if (req.user!.role !== 'ADMIN') {
      const callerPerms = req.user!.permissions || [];
      const targetPerms = Array.isArray(validRole.permissions) ? validRole.permissions.map(String) : [];
      const hasEscalation = targetPerms.some((p) => !callerPerms.includes(p));
      if (hasEscalation) {
        res.status(403).json({ error: 'No puedes asignar un rol con permisos superiores a los tuyos.' });
        return;
      }
    }
  }

  const d = parsed.data;
  const data: Record<string, unknown> = { ...d };
  delete data.password;

  if (d.email) {
    const email = d.email.toLowerCase();
    const conflict = await prisma.user.findFirst({
      where: { tenantId, email, NOT: { id } },
    });
    if (conflict) {
      res.status(409).json({ error: 'Ese correo ya está en uso en este tenant.' });
      return;
    }
    data.email = email;
  }

  if (d.password) {
    data.passwordHash = await bcrypt.hash(d.password, 10);
  }

  if (d.hireDate !== undefined) data.hireDate = parseDate(d.hireDate);
  if (d.contractEndDate !== undefined) data.contractEndDate = parseDate(d.contractEndDate);
  if (d.accountStatus !== undefined && d.isActive === undefined) {
    data.isActive = d.accountStatus.startsWith('Activo');
  }

  const updated = await prisma.user.updateMany({
    where: { id, tenantId },
    data,
  });

  if (updated.count === 0) {
    res.status(404).json({ error: 'Usuario no encontrado en este tenant.' });
    return;
  }

  invalidateAuthCache(tenantId, id);

  const user = await prisma.user.findFirst({
    where: { id, tenantId },
    select: userSelect,
  });

  res.json({ user: user ? serializeUser(user) : null });
});

router.delete('/:id', requireAuth, requirePermission('usuarios.eliminar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const id = String(req.params.id);
  if (id === req.user!.userId) {
    res.status(400).json({ error: 'No puedes eliminar tu propia cuenta activa.' });
    return;
  }
  await prisma.user.deleteMany({ where: { id, tenantId } });
  invalidateAuthCache(tenantId, id);
  res.json({ ok: true });
});

export default router;

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { signToken } from '../lib/auth.js';
import { ALL_SYSTEM_PERMISSIONS, getUserPermissions, requireAuth, type AuthRequest } from '../middleware/auth.js';

const router = Router();

const createTenantSchema = z.object({
  name: z.string().min(2, 'Nombre del tenant requerido'),
  ruc: z.string().optional(),
  currency: z.string().min(3).max(5).optional(),
});

const ALL_PERMISSIONS = ALL_SYSTEM_PERMISSIONS;

function toSlug(value: string): string {
  const base = value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return `${base || 'tenant'}-${Math.floor(1000 + Math.random() * 9000)}`;
}

// Lista pública mínima de tenants activos (solo logos y nombres, sin IDs internos) para la pantalla de login
router.get('/public', async (_req, res) => {
  const tenants = await prisma.tenant.findMany({
    where: { isActive: true },
    select: {
      name: true,
      slug: true,
      logoUrl: true,
      logoDarkUrl: true,
    },
    orderBy: { createdAt: 'asc' },
  });

  res.json({ tenants });
});

// Lista los tenants disponibles para el usuario actual (verificando mismo correo y misma credencial)
router.get('/', requireAuth, async (req: AuthRequest, res) => {
  const currentUser = await prisma.user.findFirst({
    where: { id: req.user!.userId, tenantId: req.user!.tenantId, isActive: true },
    select: { email: true, passwordHash: true },
  });
  if (!currentUser) {
    res.status(401).json({ error: 'Usuario no encontrado.' });
    return;
  }

  const memberships = await prisma.user.findMany({
    where: {
      email: currentUser.email,
      passwordHash: currentUser.passwordHash,
      isActive: true,
      tenant: { isActive: true },
    },
    select: {
      role: true,
      tenant: {
        select: {
          id: true,
          name: true,
          slug: true,
          faviconUrl: true,
          logoUrl: true,
          logoDarkUrl: true,
          currency: true,
          planName: true,
          ruc: true,
          _count: { select: { users: true } },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  res.json({
    activeTenantId: req.user!.tenantId,
    tenants: memberships.map((m) => ({
      ...m.tenant,
      // Si ya tiene faviconUrl, omitir logoUrl/logoDarkUrl pesados para que el listado sea ligero
      logoUrl: m.tenant.faviconUrl ? null : m.tenant.logoUrl,
      logoDarkUrl: m.tenant.faviconUrl ? null : m.tenant.logoDarkUrl,
      myRole: m.role,
    })),
  });
});

// Crea un nuevo tenant aislado y vincula al usuario actual como ADMIN
router.post('/', requireAuth, async (req: AuthRequest, res) => {
  const parsed = createTenantSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  const currentUser = await prisma.user.findUnique({ where: { id: req.user!.userId } });
  if (!currentUser) {
    res.status(404).json({ error: 'Usuario actual no encontrado' });
    return;
  }

  const slug = toSlug(parsed.data.name);

  const created = await prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.create({
      data: {
        name: parsed.data.name.trim(),
        slug,
        ruc: parsed.data.ruc?.trim() ?? '',
        currency: parsed.data.currency ?? 'USD',
        planName: 'Plan Básico',
      },
    });

    await tx.workspaceSettings.create({
      data: {
        tenantId: tenant.id,
        name: tenant.name,
        tagline: 'Espacio de trabajo independiente',
        planName: tenant.planName,
        theme: 'light',
        accentColor: '#2563EB',
      },
    });

    const adminRole = await tx.roleDefinition.create({
      data: {
        tenantId: tenant.id,
        name: 'Administrador',
        description: 'Acceso completo a todos los módulos del tenant.',
        permissions: ALL_PERMISSIONS,
        isSystem: true,
      },
    });

    const user = await tx.user.create({
      data: {
        tenantId: tenant.id,
        name: currentUser.name,
        email: currentUser.email,
        passwordHash: currentUser.passwordHash,
        title: currentUser.title,
        role: 'ADMIN',
        roleId: adminRole.id,
      },
    });

    return { tenant, user };
  });

  res.status(201).json({ tenant: created.tenant });
});

// Edita el nombre / RUC de un tenant al que pertenece el usuario (requiere rol ADMIN o permiso config.empresa)
router.patch('/:tenantId', requireAuth, async (req: AuthRequest, res) => {
  const targetTenantId = String(req.params.tenantId);
  const parsed = z
    .object({
      name: z.string().min(2, 'Nombre requerido'),
      ruc: z.string().optional(),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  const currentUser = await prisma.user.findFirst({
    where: { id: req.user!.userId, tenantId: req.user!.tenantId, isActive: true },
    select: { email: true, passwordHash: true },
  });
  if (!currentUser) {
    res.status(401).json({ error: 'Sesión inválida.' });
    return;
  }

  const membership = await prisma.user.findFirst({
    where: {
      tenantId: targetTenantId,
      email: currentUser.email,
      passwordHash: currentUser.passwordHash,
      isActive: true,
    },
  });
  if (!membership) {
    res.status(403).json({ error: 'No tienes acceso para editar este tenant.' });
    return;
  }
  const targetPerms = await getUserPermissions(membership.id, targetTenantId);
  if (membership.role !== 'ADMIN' && !targetPerms.includes('config.empresa')) {
    res.status(403).json({ error: 'No tienes permiso (config.empresa) para editar esta empresa.' });
    return;
  }

  const tenant = await prisma.tenant.update({
    where: { id: targetTenantId },
    data: {
      name: parsed.data.name.trim(),
      ...(parsed.data.ruc !== undefined ? { ruc: parsed.data.ruc.trim() } : {}),
    },
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      logoDarkUrl: true,
      faviconUrl: true,
      currency: true,
      planName: true,
      ruc: true,
      _count: { select: { users: true } },
    },
  });

  await prisma.workspaceSettings.updateMany({
    where: { tenantId: targetTenantId },
    data: { name: tenant.name },
  });

  res.json({ tenant });
});

// Cambia el tenant activo del usuario emitiendo una nueva cookie HttpOnly JWT
router.post('/switch/:tenantId', requireAuth, async (req: AuthRequest, res) => {
  const targetTenantId = String(req.params.tenantId);
  const currentUser = await prisma.user.findFirst({
    where: { id: req.user!.userId, tenantId: req.user!.tenantId, isActive: true },
    select: { email: true, passwordHash: true },
  });
  if (!currentUser) {
    res.status(401).json({ error: 'Sesión inválida.' });
    return;
  }

  const membership = await prisma.user.findFirst({
    where: {
      tenantId: targetTenantId,
      email: currentUser.email,
      passwordHash: currentUser.passwordHash,
      isActive: true,
      tenant: { isActive: true },
    },
    include: {
      tenant: {
        select: {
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
        },
      },
    },
  });

  if (!membership) {
    res.status(403).json({ error: 'No tienes acceso a este tenant.' });
    return;
  }

  const token = signToken({
    userId: membership.id,
    tenantId: membership.tenantId,
    email: membership.email,
    role: membership.role,
  });

  res.cookie('loa_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  const permissions = await getUserPermissions(membership.id, membership.tenantId);

  res.json({
    user: {
      id: membership.id,
      tenantId: membership.tenantId,
      name: membership.name,
      email: membership.email,
      role: membership.role,
      title: membership.title,
      isAway: membership.isAway,
      avatarUrl: membership.avatarUrl,
      tenant: membership.tenant,
      permissions,
    },
    token,
  });
});

export default router;

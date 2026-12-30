import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { signToken, verifyToken } from '../lib/auth.js';
import { getUserPermissions, invalidateAuthCache, requireAuth, type AuthRequest } from '../middleware/auth.js';
import { isSafeMediaUrl, rateLimit } from '../middleware/security.js';

const router = Router();

const loginRateLimit = rateLimit({
  windowMs: 60_000,
  max: 12,
  keyPrefix: 'auth-login',
  message: 'Demasiados intentos de inicio de sesión. Espera un minuto.',
});

const registerRateLimit = rateLimit({
  windowMs: 15 * 60_000,
  max: 5,
  keyPrefix: 'auth-register',
  message: 'Demasiados registros desde esta dirección. Intenta más tarde.',
});

const loginSchema = z.object({
  email: z.string().email('Correo electrónico inválido'),
  password: z.string().min(4, 'Contraseña requerida'),
  tenantSlug: z.string().optional(),
});

const registerSchema = z.object({
  name: z.string().min(2, 'Nombre muy corto'),
  email: z.string().email('Correo electrónico inválido'),
  password: z.string().min(8, 'La contraseña debe tener mínimo 8 caracteres'),
  workspaceName: z.string().optional(),
});

function toSlug(value: string): string {
  const base = value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return `${base || 'workspace'}-${Math.floor(1000 + Math.random() * 9000)}`;
}

router.post('/login', loginRateLimit, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const user = await prisma.user.findFirst({
    where: {
      email,
      isActive: true,
      ...(parsed.data.tenantSlug
        ? { tenant: { slug: parsed.data.tenantSlug.toLowerCase(), isActive: true } }
        : { tenant: { isActive: true } }),
    },
    include: {
      roleDef: { select: { id: true, name: true } },
      tenant: { select: { id: true, name: true, slug: true, logoUrl: true, logoDarkUrl: true, faviconUrl: true, ruc: true, address: true, phone: true, whatsapp: true, currency: true, planName: true } },
    },
  });

  if (!user) {
    res.status(401).json({ error: 'Credenciales inválidas o usuario inactivo.' });
    return;
  }

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Credenciales inválidas.' });
    return;
  }

  const token = signToken({
    userId: user.id,
    tenantId: user.tenantId,
    email: user.email,
    role: user.role,
  });

  res.cookie('loa_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  const permissions = await getUserPermissions(user.id, user.tenantId);

  res.json({
    user: {
      id: user.id,
      tenantId: user.tenantId,
      name: user.name,
      email: user.email,
      role: user.role,
      roleId: user.roleId,
      roleDef: user.roleDef,
      title: user.title,
      isAway: user.isAway,
      avatarUrl: user.avatarUrl,
      tenant: user.tenant,
      permissions,
    },
    token,
  });
});

// En multi-tenant, cada registro nuevo crea su propio Tenant aislado con su WorkspaceSettings y usuario ADMIN
router.post('/register', registerRateLimit, async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  const email = parsed.data.email.toLowerCase().trim();
  const existingEmail = await prisma.user.findFirst({
    where: { email },
    select: { id: true },
  });
  if (existingEmail) {
    res.status(409).json({
      error: 'Este correo ya está registrado. Inicia sesión para gestionar o crear otra empresa.',
    });
    return;
  }

  const wsName = parsed.data.workspaceName?.trim() || `Espacio de ${parsed.data.name.split(' ')[0]}`;
  const slug = toSlug(wsName);
  const passwordHash = await bcrypt.hash(parsed.data.password, 10);

  const created = await prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.create({
      data: {
        name: wsName,
        slug,
        planName: 'Plan Básico',
      },
    });

    await tx.workspaceSettings.create({
      data: {
        tenantId: tenant.id,
        name: wsName,
        tagline: 'Espacio de trabajo independiente',
        planName: 'Plan Básico',
        theme: 'light',
        accentColor: '#2563EB',
      },
    });

    const user = await tx.user.create({
      data: {
        tenantId: tenant.id,
        name: parsed.data.name,
        email,
        passwordHash,
        title: 'Administrador',
        role: 'ADMIN',
      },
    });

    return { tenant, user };
  });

  const token = signToken({
    userId: created.user.id,
    tenantId: created.tenant.id,
    email: created.user.email,
    role: created.user.role,
  });

  res.cookie('loa_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.status(201).json({
    user: {
      id: created.user.id,
      tenantId: created.tenant.id,
      name: created.user.name,
      email: created.user.email,
      role: created.user.role,
      title: created.user.title,
      isAway: created.user.isAway,
      avatarUrl: created.user.avatarUrl,
      tenant: {
        id: created.tenant.id,
        name: created.tenant.name,
        slug: created.tenant.slug,
        planName: created.tenant.planName,
      },
    },
    token,
  });
});

router.post('/logout', (req: AuthRequest, res) => {
  const token = (req.cookies?.loa_token as string | undefined) ||
    (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : undefined);
  if (token) {
    try {
      const payload = verifyToken(token);
      invalidateAuthCache(payload.tenantId, payload.userId);
    } catch {
      // ignore invalid token on logout
    }
  }
  res.clearCookie('loa_token');
  res.json({ ok: true });
});

router.get('/me', async (req: AuthRequest, res) => {
  const cookieToken = req.cookies?.loa_token as string | undefined;
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  const token = cookieToken || bearerToken;

  if (!token) {
    res.json({ user: null });
    return;
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    res.clearCookie('loa_token');
    res.json({ user: null });
    return;
  }

  const user = await prisma.user.findFirst({
    where: {
      id: payload.userId,
      tenantId: payload.tenantId,
    },
    select: {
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
      avatarUrl: true,
      createdAt: true,
      tenant: { select: { id: true, name: true, slug: true, logoUrl: true, logoDarkUrl: true, faviconUrl: true, ruc: true, address: true, phone: true, whatsapp: true, currency: true, planName: true } },
    },
  });

  if (!user) {
    res.clearCookie('loa_token');
    res.json({ user: null });
    return;
  }

  const permissions = await getUserPermissions(user.id, user.tenantId);
  res.json({ user: { ...user, permissions } });
});

// Actualiza perfil personal del usuario autenticado dentro de su tenant (incluye cambio opcional de contraseña)
router.patch('/me', requireAuth, async (req: AuthRequest, res) => {
  const parsed = z
    .object({
      isAway: z.boolean().optional(),
      name: z.string().min(2, 'Nombre muy corto').optional(),
      email: z.string().email('Correo inválido').optional(),
      title: z.string().optional(),
      avatarUrl: z.string().nullable().optional(),
      currentPassword: z.string().optional(),
      newPassword: z.string().min(8, 'La nueva contraseña debe tener mínimo 8 caracteres').optional(),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  if (parsed.data.avatarUrl && !isSafeMediaUrl(parsed.data.avatarUrl, { maxBytes: 1.5 * 1024 * 1024 })) {
    res.status(400).json({ error: 'Formato o tamaño de avatar no permitido.' });
    return;
  }

  const data: Record<string, unknown> = { ...parsed.data };
  delete data.currentPassword;
  delete data.newPassword;

  if (parsed.data.newPassword) {
    if (!parsed.data.currentPassword) {
      res.status(400).json({ error: 'Ingresa tu contraseña actual para cambiarla.' });
      return;
    }
    const existingUser = await prisma.user.findFirst({
      where: { id: req.user!.userId, tenantId: req.user!.tenantId },
      select: { passwordHash: true },
    });
    if (!existingUser) {
      res.status(404).json({ error: 'Usuario no encontrado' });
      return;
    }
    const matches = await bcrypt.compare(parsed.data.currentPassword, existingUser.passwordHash);
    if (!matches) {
      res.status(400).json({ error: 'La contraseña actual no coincide.' });
      return;
    }
    data.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
  }
  if (typeof parsed.data.email === 'string') {
    const normalizedEmail = parsed.data.email.toLowerCase().trim();
    const conflict = await prisma.user.findFirst({
      where: {
        email: normalizedEmail,
        NOT: { id: req.user!.userId },
      },
      select: { id: true },
    });
    if (conflict) {
      res.status(409).json({ error: 'Ese correo ya está registrado en el sistema.' });
      return;
    }
    data.email = normalizedEmail;
  }

  await prisma.user.updateMany({
    where: {
      id: req.user!.userId,
      tenantId: req.user!.tenantId,
    },
    data,
  });
  invalidateAuthCache(req.user!.tenantId, req.user!.userId);

  const user = await prisma.user.findFirst({
    where: { id: req.user!.userId, tenantId: req.user!.tenantId },
    select: {
      id: true,
      tenantId: true,
      name: true,
      email: true,
      role: true,
      roleId: true,
      roleDef: { select: { id: true, name: true } },
      title: true,
      isAway: true,
      avatarUrl: true,
      tenant: { select: { id: true, name: true, slug: true, logoUrl: true, logoDarkUrl: true, faviconUrl: true, ruc: true, address: true, phone: true, whatsapp: true, currency: true, planName: true } },
    },
  });

  if (user && parsed.data.email) {
    const token = signToken({
      userId: user.id,
      tenantId: user.tenantId,
      email: user.email,
      role: user.role,
    });
    res.cookie('loa_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  if (!user) {
    res.status(404).json({ error: 'Usuario no encontrado' });
    return;
  }

  const permissions = await getUserPermissions(user.id, user.tenantId);
  res.json({ user: { ...user, permissions } });
});

export default router;

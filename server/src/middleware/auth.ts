import type { Request, Response, NextFunction } from 'express';
import { verifyToken, type AuthPayload } from '../lib/auth.js';
import { prisma } from '../lib/prisma.js';

export interface AuthRequest extends Request {
  user?: AuthPayload;
}

export const ALL_SYSTEM_PERMISSIONS = [
  'dashboard.ver',
  'servicios.ver',
  'servicios.crear',
  'servicios.editar',
  'servicios.eliminar',
  'clientes.ver',
  'clientes.crear',
  'clientes.editar',
  'clientes.eliminar',
  'actas.ver',
  'actas.crear',
  'actas.editar',
  'actas.eliminar',
  'inventario.ver',
  'inventario.crear',
  'inventario.editar',
  'inventario.eliminar',
  'inventario.asignar',
  'mochila.ver',
  'mochila.ver_todos',
  'red.ver',
  'red.gestionar',
  'mensajes.ver',
  'mensajes.enviar',
  'mensajes.gestionar',
  'config.ver',
  'config.empresa',
  'config.personalizacion',
  'usuarios.ver',
  'usuarios.crear',
  'usuarios.editar',
  'usuarios.eliminar',
  'roles.gestionar',
  'api.gestionar',
  'backups.gestionar',
];

interface CachedAuthContext {
  isActive: boolean;
  role: AuthPayload['role'];
  permissions: string[];
  expiresAt: number;
}

const AUTH_CACHE_TTL_MS = 60_000;
const authContextCache = new Map<string, CachedAuthContext>();

function cacheKey(tenantId: string, userId: string): string {
  return `${tenantId}:${userId}`;
}

export function invalidateAuthCache(tenantId: string, userId?: string): void {
  if (userId) {
    authContextCache.delete(cacheKey(tenantId, userId));
    return;
  }
  const prefix = `${tenantId}:`;
  for (const key of authContextCache.keys()) {
    if (key.startsWith(prefix)) authContextCache.delete(key);
  }
}

async function loadAuthContext(userId: string, tenantId: string): Promise<CachedAuthContext | null> {
  if (!userId || !tenantId) return null;
  const key = cacheKey(tenantId, userId);
  const cached = authContextCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached;
  }

  const user = await prisma.user.findFirst({
    where: {
      id: userId,
      tenantId,
      isActive: true,
      tenant: { isActive: true },
    },
    select: {
      role: true,
      roleDef: { select: { permissions: true } },
    },
  });

  if (!user) {
    authContextCache.delete(key);
    return null;
  }

  const rolePerms =
    user.roleDef && Array.isArray(user.roleDef.permissions)
      ? user.roleDef.permissions.map(String)
      : [];
  const permissions =
    user.role === 'ADMIN'
      ? Array.from(new Set([...ALL_SYSTEM_PERMISSIONS, ...rolePerms]))
      : rolePerms.length > 0
      ? rolePerms
      : ['dashboard.ver'];

  const ctx: CachedAuthContext = {
    isActive: true,
    role: user.role,
    permissions,
    expiresAt: Date.now() + AUTH_CACHE_TTL_MS,
  };
  authContextCache.set(key, ctx);
  return ctx;
}

export async function getUserPermissions(userId: string, tenantId: string): Promise<string[]> {
  const ctx = await loadAuthContext(userId, tenantId);
  return ctx ? ctx.permissions : [];
}

/**
 * Verifica si el usuario autenticado es Super Administrador de la plataforma
 * (para operaciones globales del servidor como actualizar desde GitHub).
 */
let primaryTenantIdCache: { id: string | null; expiresAt: number } | null = null;

export async function isPlatformSuperAdmin(req: AuthRequest): Promise<boolean> {
  if (!req.user || req.user.role !== 'ADMIN') return false;

  const allowList = (process.env.SUPER_ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (allowList.length > 0) {
    return allowList.includes(req.user.email.toLowerCase());
  }

  // Por defecto: solo los ADMIN del primer tenant creado en la plataforma
  if (!primaryTenantIdCache || primaryTenantIdCache.expiresAt <= Date.now()) {
    const first = await prisma.tenant.findFirst({
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    primaryTenantIdCache = {
      id: first?.id ?? null,
      expiresAt: Date.now() + 5 * 60_000,
    };
  }
  return Boolean(primaryTenantIdCache.id && req.user.tenantId === primaryTenantIdCache.id);
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const cookieToken = req.cookies?.loa_token as string | undefined;
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  const token = cookieToken || bearerToken;

  if (!token) {
    res.status(401).json({ error: 'Sesión requerida. Inicia sesión para continuar.' });
    return;
  }

  let payload: AuthPayload;
  try {
    payload = verifyToken(token);
  } catch {
    res.status(401).json({ error: 'Sesión expirada o inválida.' });
    return;
  }

  try {
    const ctx = await loadAuthContext(payload.userId, payload.tenantId);
    if (!ctx) {
      res.status(401).json({ error: 'Usuario o empresa inactiva. Inicia sesión nuevamente.' });
      return;
    }
    req.user = {
      ...payload,
      role: ctx.role,
      permissions: ctx.permissions,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: 'No tienes permisos para realizar esta acción.' });
      return;
    }
    next();
  };
}

export function requirePermission(...required: string[]) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Sesión requerida.' });
      return;
    }

    const perms =
      Array.isArray(req.user.permissions)
        ? req.user.permissions
        : await getUserPermissions(req.user.userId, req.user.tenantId);
    const allowed = required.some((p) => perms.includes(p));
    if (!allowed) {
      res.status(403).json({
        error: `No tienes permiso (${required.join(' o ')}) para realizar esta acción.`,
      });
      return;
    }
    next();
  };
}

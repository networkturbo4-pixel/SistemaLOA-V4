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

export async function getUserPermissions(userId: string, tenantId: string): Promise<string[]> {
  const user = await prisma.user.findFirst({
    where: { id: userId, tenantId, isActive: true },
    select: {
      role: true,
      roleDef: { select: { permissions: true } },
    },
  });

  if (!user) return [];
  const rolePerms =
    user.roleDef && Array.isArray(user.roleDef.permissions)
      ? user.roleDef.permissions.map(String)
      : [];
  // Todo ADMIN de cualquier tenant siempre ve todos los módulos (datos aislados por tenantId)
  if (user.role === 'ADMIN') {
    return Array.from(new Set([...ALL_SYSTEM_PERMISSIONS, ...rolePerms]));
  }
  return rolePerms.length > 0 ? rolePerms : ['dashboard.ver'];
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const cookieToken = req.cookies?.loa_token as string | undefined;
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  const token = cookieToken || bearerToken;

  if (!token) {
    res.status(401).json({ error: 'Sesión requerida. Inicia sesión para continuar.' });
    return;
  }

  try {
    req.user = verifyToken(token);
    next();
  } catch {
    res.status(401).json({ error: 'Sesión expirada o inválida.' });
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

    const perms = await getUserPermissions(req.user.userId, req.user.tenantId);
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

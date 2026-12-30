import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';

function resolveJwtSecret(): string {
  const envSecret = (process.env.JWT_SECRET || '').trim();
  if (envSecret.length >= 32) return envSecret;

  if (process.env.NODE_ENV === 'production') {
    if (envSecret.length > 0) {
      console.error(
        '[SECURITY WARNING] JWT_SECRET en server/.env tiene menos de 32 caracteres. Genera uno más largo cuanto antes.',
      );
      return envSecret;
    }
    console.error(
      '[SECURITY CRITICAL] JWT_SECRET no está definido en producción. Usando secreto efímero aleatorio (las sesiones se cerrarán al reiniciar). Define JWT_SECRET (>=32 chars) en server/.env.',
    );
    return crypto.randomBytes(48).toString('hex');
  }

  return envSecret || 'loa-v4-local-dev-only-secret-not-for-production';
}

const JWT_SECRET = resolveJwtSecret();
const PORTAL_JWT_SECRET =
  (process.env.PORTAL_JWT_SECRET || '').trim() ||
  crypto.createHmac('sha256', JWT_SECRET).update('sistema-loa-client-portal-v1').digest('hex');

export interface AuthPayload {
  kind?: 'STAFF';
  userId: string;
  tenantId: string;
  email: string;
  role: Role;
  permissions?: string[];
}

export interface ClientPortalPayload {
  kind: 'CLIENT';
  clientId: string;
  tenantId: string;
  docNumber: string;
}

export function signToken(payload: Omit<AuthPayload, 'kind' | 'permissions'>): string {
  return jwt.sign(
    {
      kind: 'STAFF',
      userId: payload.userId,
      tenantId: payload.tenantId,
      email: payload.email,
      role: payload.role,
    },
    JWT_SECRET,
    { expiresIn: '7d', audience: 'loa-staff' },
  );
}

export function verifyToken(token: string): AuthPayload {
  const decoded = jwt.verify(token, JWT_SECRET, { audience: 'loa-staff' }) as Partial<AuthPayload>;
  if (
    !decoded ||
    decoded.kind !== 'STAFF' ||
    typeof decoded.userId !== 'string' ||
    !decoded.userId.trim() ||
    typeof decoded.tenantId !== 'string' ||
    !decoded.tenantId.trim() ||
    typeof decoded.email !== 'string' ||
    !decoded.email.trim() ||
    typeof decoded.role !== 'string'
  ) {
    throw new Error('Token de sesión inválido.');
  }
  return {
    kind: 'STAFF',
    userId: decoded.userId,
    tenantId: decoded.tenantId,
    email: decoded.email,
    role: decoded.role as Role,
  };
}

export function signPortalToken(payload: Omit<ClientPortalPayload, 'kind'>): string {
  return jwt.sign(
    {
      kind: 'CLIENT',
      clientId: payload.clientId,
      tenantId: payload.tenantId,
      docNumber: payload.docNumber,
    },
    PORTAL_JWT_SECRET,
    { expiresIn: '7d', audience: 'loa-portal' },
  );
}

export function verifyPortalToken(token: string): ClientPortalPayload | null {
  try {
    const decoded = jwt.verify(token, PORTAL_JWT_SECRET, {
      audience: 'loa-portal',
    }) as Partial<ClientPortalPayload>;
    if (
      !decoded ||
      decoded.kind !== 'CLIENT' ||
      typeof decoded.clientId !== 'string' ||
      !decoded.clientId.trim() ||
      typeof decoded.tenantId !== 'string' ||
      !decoded.tenantId.trim()
    ) {
      return null;
    }
    return decoded as ClientPortalPayload;
  } catch {
    return null;
  }
}

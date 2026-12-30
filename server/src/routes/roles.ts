import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { invalidateAuthCache, requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.js';

const router = Router();

export const PERMISSION_CATALOG = [
  { key: 'dashboard.ver', module: 'Dashboard', label: 'Ver dashboard y métricas' },
  { key: 'servicios.ver', module: 'Servicios', label: 'Listar servicios' },
  { key: 'servicios.crear', module: 'Servicios', label: 'Crear servicios' },
  { key: 'servicios.editar', module: 'Servicios', label: 'Editar servicios' },
  { key: 'servicios.eliminar', module: 'Servicios', label: 'Eliminar servicios' },
  { key: 'clientes.ver', module: 'Clientes', label: 'Listar clientes' },
  { key: 'clientes.crear', module: 'Clientes', label: 'Crear clientes' },
  { key: 'clientes.editar', module: 'Clientes', label: 'Editar clientes' },
  { key: 'clientes.eliminar', module: 'Clientes', label: 'Eliminar clientes' },
  { key: 'actas.ver', module: 'Actas', label: 'Listar actas de instalación' },
  { key: 'actas.crear', module: 'Actas', label: 'Crear actas de instalación' },
  { key: 'actas.editar', module: 'Actas', label: 'Editar actas de instalación' },
  { key: 'actas.eliminar', module: 'Actas', label: 'Eliminar actas de instalación' },
  { key: 'inventario.ver', module: 'Inventario', label: 'Listar inventario y catálogo' },
  { key: 'inventario.crear', module: 'Inventario', label: 'Crear productos de inventario' },
  { key: 'inventario.editar', module: 'Inventario', label: 'Editar productos de inventario' },
  { key: 'inventario.eliminar', module: 'Inventario', label: 'Eliminar productos de inventario' },
  { key: 'inventario.asignar', module: 'Inventario', label: 'Asignar, desasignar y transferir productos a mochilas' },
  { key: 'mochila.ver', module: 'Mochila', label: 'Ver su propia mochila de productos' },
  { key: 'mochila.ver_todos', module: 'Mochila', label: 'Ver las mochilas de todos los usuarios del tenant' },
  { key: 'red.ver', module: 'Red', label: 'Ver equipos MikroTik y SmartOLT' },
  { key: 'red.gestionar', module: 'Red', label: 'Probar y consultar MikroTik y SmartOLT' },
  { key: 'mensajes.ver', module: 'Mensajes', label: 'Ver bandeja, cuentas y conversaciones' },
  { key: 'mensajes.enviar', module: 'Mensajes', label: 'Enviar mensajes, plantillas y multimedia' },
  { key: 'mensajes.gestionar', module: 'Mensajes', label: 'Gestionar plantillas, webhooks y publicaciones' },
  { key: 'config.ver', module: 'Configuración', label: 'Acceder a configuración' },
  { key: 'config.empresa', module: 'Configuración', label: 'Editar datos empresariales' },
  { key: 'config.personalizacion', module: 'Configuración', label: 'Editar personalización' },
  { key: 'usuarios.ver', module: 'Usuarios', label: 'Listar usuarios' },
  { key: 'usuarios.crear', module: 'Usuarios', label: 'Crear usuarios' },
  { key: 'usuarios.editar', module: 'Usuarios', label: 'Editar usuarios' },
  { key: 'usuarios.eliminar', module: 'Usuarios', label: 'Eliminar usuarios' },
  { key: 'roles.gestionar', module: 'RBAC', label: 'Crear y editar roles/permisos' },
  { key: 'api.gestionar', module: 'API', label: 'Gestionar conexiones API' },
  { key: 'backups.gestionar', module: 'Sistema', label: 'Exportar/restaurar backups' },
];

const roleSchema = z.object({
  name: z.string().min(2, 'Nombre de rol requerido'),
  description: z.string().optional(),
  permissions: z.array(z.string()).default([]),
});

const TECH_ROLE_PERMISSIONS = ['actas.ver', 'actas.crear', 'actas.editar', 'mochila.ver'];

async function ensureSystemRoles(tenantId: string) {
  const existingTech = await prisma.roleDefinition.findFirst({
    where: {
      tenantId,
      name: { in: ['Técnico', 'Tecnico'] },
    },
  });

  if (!existingTech) {
    await prisma.roleDefinition.create({
      data: {
        tenantId,
        name: 'Técnico',
        description: 'Rol fijo para técnicos de campo. Al iniciar sesión redirige directamente al apartado de Técnico.',
        permissions: TECH_ROLE_PERMISSIONS,
        isSystem: true,
      },
    });
  } else if (!existingTech.isSystem) {
    await prisma.roleDefinition.update({
      where: { id: existingTech.id },
      data: { isSystem: true },
    });
  }
}

router.get('/', requireAuth, requirePermission('roles.gestionar', 'usuarios.ver', 'usuarios.crear'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  await ensureSystemRoles(tenantId);
  const roles = await prisma.roleDefinition.findMany({
    where: { tenantId },
    orderBy: [{ isSystem: 'desc' }, { createdAt: 'asc' }],
    include: { _count: { select: { users: true } } },
  });
  res.json({ roles, catalog: PERMISSION_CATALOG });
});

router.post('/', requireAuth, requirePermission('roles.gestionar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const parsed = roleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    return;
  }

  const exists = await prisma.roleDefinition.findFirst({
    where: { tenantId, name: parsed.data.name },
  });
  if (exists) {
    res.status(409).json({ error: 'Ya existe un rol con ese nombre en este tenant.' });
    return;
  }

  const role = await prisma.roleDefinition.create({
    data: {
      tenantId,
      name: parsed.data.name,
      description: parsed.data.description ?? '',
      permissions: parsed.data.permissions,
      isSystem: false,
    },
    include: { _count: { select: { users: true } } },
  });

  res.status(201).json({ role });
});

router.patch('/:id', requireAuth, requirePermission('roles.gestionar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const id = String(req.params.id);
  const parsed = roleSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos inválidos' });
    return;
  }

  const existing = await prisma.roleDefinition.findFirst({ where: { id, tenantId } });
  if (!existing) {
    res.status(404).json({ error: 'Rol no encontrado.' });
    return;
  }

  const role = await prisma.roleDefinition.update({
    where: { id },
    data: {
      ...(parsed.data.name !== undefined && !existing.isSystem ? { name: parsed.data.name } : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
      ...(parsed.data.permissions !== undefined ? { permissions: parsed.data.permissions } : {}),
    },
    include: { _count: { select: { users: true } } },
  });

  invalidateAuthCache(tenantId);
  res.json({ role });
});

router.delete('/:id', requireAuth, requirePermission('roles.gestionar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const id = String(req.params.id);
  const existing = await prisma.roleDefinition.findFirst({
    where: { id, tenantId },
    include: { _count: { select: { users: true } } },
  });

  if (!existing) {
    res.status(404).json({ error: 'Rol no encontrado.' });
    return;
  }
  if (existing.isSystem) {
    res.status(400).json({ error: 'No se pueden eliminar los roles del sistema.' });
    return;
  }
  if (existing._count.users > 0) {
    res.status(400).json({ error: 'Reasigna los usuarios antes de eliminar este rol.' });
    return;
  }

  await prisma.roleDefinition.delete({ where: { id } });
  invalidateAuthCache(tenantId);
  res.json({ ok: true });
});

export default router;

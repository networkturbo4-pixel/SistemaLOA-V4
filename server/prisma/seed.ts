import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

export const ALL_PERMISSIONS = [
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

async function main() {
  console.log('Iniciando seed multi-tenant de SISTEMA LOA V4...');

  // 1. Tenant principal
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'loa-workspace' },
    update: {},
    create: {
      name: 'LOA Workspace',
      slug: 'loa-workspace',
      ruc: '20601234567',
      address: 'Av. Javier Prado Este 1234, San Isidro',
      phone: '+51 1 442 8890',
      whatsapp: '+51 999 888 777',
      currency: 'USD',
      planName: 'Plan Básico',
      isActive: true,
    },
  });

  // 2. Configuración del tenant
  await prisma.workspaceSettings.upsert({
    where: { tenantId: tenant.id },
    update: {},
    create: {
      tenantId: tenant.id,
      name: tenant.name,
      tagline: 'Sistema operativo empresarial',
      planName: tenant.planName,
      theme: 'light',
      accentColor: '#2563EB',
      pauseNotifications: false,
    },
  });

  // 3. Roles RBAC base del tenant
  const adminRole = await prisma.roleDefinition.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Administrador' } },
    update: { permissions: ALL_PERMISSIONS },
    create: {
      tenantId: tenant.id,
      name: 'Administrador',
      description: 'Acceso completo a todos los módulos del tenant.',
      permissions: ALL_PERMISSIONS,
      isSystem: true,
    },
  });

  await prisma.roleDefinition.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Supervisor' } },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Supervisor',
      description: 'Consulta métricas, gestiona usuarios y personalización.',
      permissions: [
        'dashboard.ver',
        'config.ver',
        'config.personalizacion',
        'usuarios.ver',
        'usuarios.crear',
      ],
      isSystem: true,
    },
  });

  await prisma.roleDefinition.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Operador' } },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Operador',
      description: 'Acceso básico de lectura al dashboard.',
      permissions: ['dashboard.ver'],
      isSystem: true,
    },
  });

  // 4. Usuario administrador del tenant
  const adminHash = await bcrypt.hash('Admin123!', 10);
  await prisma.user.upsert({
    where: {
      tenantId_email: {
        tenantId: tenant.id,
        email: 'admin@sistemaloa.com',
      },
    },
    update: {
      name: 'Sofía Williams',
      role: Role.ADMIN,
      roleId: adminRole.id,
      title: 'Directora General',
    },
    create: {
      tenantId: tenant.id,
      name: 'Sofía Williams',
      email: 'admin@sistemaloa.com',
      passwordHash: adminHash,
      role: Role.ADMIN,
      roleId: adminRole.id,
      title: 'Directora General',
      isAway: false,
    },
  });

  // 5. Sincronizar permisos de Administrador en TODOS los tenants existentes
  const allTenants = await prisma.tenant.findMany({ select: { id: true, slug: true } });
  for (const t of allTenants) {
    await prisma.roleDefinition.upsert({
      where: { tenantId_name: { tenantId: t.id, name: 'Administrador' } },
      update: { permissions: ALL_PERMISSIONS },
      create: {
        tenantId: t.id,
        name: 'Administrador',
        description: 'Acceso completo a todos los módulos del tenant.',
        permissions: ALL_PERMISSIONS,
        isSystem: true,
      },
    });
  }

  console.log(`Seed multi-tenant completado (${allTenants.length} tenant(s) sincronizados).`);
  console.log('Tenant:', tenant.slug, '| Admin: admin@sistemaloa.com / Admin123!');
}

main()
  .catch((e) => {
    console.error('Error ejecutando seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

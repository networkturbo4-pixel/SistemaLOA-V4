import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';

const router = Router();

router.get('/summary', requireAuth, async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;

  const [tenant, usersCount] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, slug: true, planName: true, createdAt: true },
    }),
    prisma.user.count({
      where: { tenantId, isActive: true },
    }),
  ]);

  res.json({
    tenant,
    kpis: {
      activeUsers: usersCount,
      uptime: '99.9%',
      isolation: 'Tenant Aislado',
      database: 'PostgreSQL 16',
    },
    chartSeries: [
      { label: 'Lun', valor: 42 },
      { label: 'Mar', valor: 68 },
      { label: 'Mié', valor: 54 },
      { label: 'Jue', valor: 86 },
      { label: 'Vie', valor: 74 },
      { label: 'Sáb', valor: 39 },
      { label: 'Dom', valor: 61 },
    ],
  });
});

export default router;

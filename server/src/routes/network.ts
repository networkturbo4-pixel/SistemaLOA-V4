import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.js';
import {
  parseMikroTikConnection,
  queryMikroTikRows,
  reactivatePppoeUser,
  suspendPppoeUser,
  testMikroTikConnection,
} from '../lib/mikrotik.js';
import {
  getSmartOltOlts,
  getSmartOltOnusOverview,
  getSmartOltUnconfigured,
  testSmartOltConnection,
} from '../lib/smartolt.js';
import {
  emitNetworkEvent,
  getRecentNetworkEvents,
  subscribeNetworkStream,
} from '../lib/networkEvents.js';

const router = Router();

// Stream SSE en tiempo real para eventos de Red (SmartOLT / MikroTik)
router.get(
  '/stream',
  requireAuth,
  requirePermission('red.ver', 'red.gestionar', 'api.gestionar'),
  (req: AuthRequest, res) => {
    subscribeNetworkStream(req.user!.tenantId, req, res);
  },
);

router.get(
  '/events',
  requireAuth,
  requirePermission('red.ver', 'red.gestionar', 'api.gestionar'),
  (req: AuthRequest, res) => {
    res.json({ events: getRecentNetworkEvents(req.user!.tenantId) });
  },
);

// Webhook público de SmartOLT (eventos ONU / PON en tiempo real)
router.post('/smartolt/webhook/:tenantSlug', async (req, res) => {
  const slug = String(req.params.tenantSlug || '').trim();
  const tenant = await prisma.tenant.findFirst({ where: { slug }, select: { id: true, name: true } });
  if (!tenant) {
    res.status(404).json({ error: 'Tenant no encontrado.' });
    return;
  }

  const body = (req.body || {}) as Record<string, any>;
  const rawType = String(body.event || body.type || body.action || 'smartolt.event');
  const low = rawType.toLowerCase();
  const severity: 'info' | 'warning' | 'danger' | 'success' =
    low.includes('outage') || low.includes('los') || low.includes('offline') || low.includes('down')
      ? 'danger'
      : low.includes('signal') || low.includes('power') || low.includes('warning')
      ? 'warning'
      : low.includes('online') || low.includes('authorized') || low.includes('ended')
      ? 'success'
      : 'info';

  const title =
    body.title ||
    (low.includes('outage')
      ? 'Corte / Evento PON en SmartOLT'
      : low.includes('onu')
      ? `Evento ONU: ${rawType}`
      : `SmartOLT: ${rawType}`);

  const details = [
    body.onu_name || body.name || body.sn || body.unique_external_id,
    body.status || body.new_status,
    body.olt_name || body.olt,
    body.board && body.port ? `PON ${body.board}/${body.port}` : '',
    body.signal_1310 || body.rx_power,
  ]
    .filter(Boolean)
    .join(' · ');

  const saved = emitNetworkEvent({
    tenantId: tenant.id,
    source: 'smartolt',
    type: rawType,
    title: String(title),
    details: details || JSON.stringify(body).slice(0, 160),
    severity,
    payload: body,
  });

  res.json({ ok: true, id: saved.id });
});

const ALLOWED_MIKROTIK_COMMANDS = new Set([
  '/system/resource/print',
  '/system/identity/print',
  '/ppp/active/print',
  '/ppp/secret/print',
  '/interface/print',
  '/ip/address/print',
  '/ip/hotspot/active/print',
  '/ip/arp/print',
  '/queue/simple/print',
]);

function isMikroTikConn(c: { provider?: string; name?: string }) {
  const p = (c.provider || '').toLowerCase();
  const n = (c.name || '').toLowerCase();
  return p.includes('mikrotik') || n.includes('mikrotik') || p.includes('routeros');
}

function isSmartOltConn(c: { provider?: string; name?: string; baseUrl?: string }) {
  const p = (c.provider || '').toLowerCase();
  const n = (c.name || '').toLowerCase();
  const b = (c.baseUrl || '').toLowerCase();
  return p.includes('smartolt') || n.includes('smartolt') || b.includes('smartolt.com');
}

router.get(
  '/devices',
  requireAuth,
  requirePermission('red.ver', 'red.gestionar', 'api.gestionar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const all = await prisma.apiConnection.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        provider: true,
        baseUrl: true,
        isActive: true,
        lastCheckAt: true,
        lastStatus: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const mikrotik = all.filter(isMikroTikConn);
    const smartolt = all.filter(isSmartOltConn);

    res.json({ mikrotik, smartolt });
  },
);

router.post(
  '/mikrotik/:id/test',
  requireAuth,
  requirePermission('red.ver', 'red.gestionar', 'api.gestionar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const id = String(req.params.id);
    const conn = await prisma.apiConnection.findFirst({ where: { id, tenantId } });
    if (!conn) {
      res.status(404).json({ error: 'Equipo MikroTik no encontrado.' });
      return;
    }

    const cfg = parseMikroTikConnection(conn);
    const result = await testMikroTikConnection(cfg);

    await prisma.apiConnection.update({
      where: { id: conn.id },
      data: { lastCheckAt: new Date(), lastStatus: result.message },
    });

    res.json(result);
  },
);

const querySchema = z.object({
  command: z.string().min(1),
});

router.post(
  '/mikrotik/:id/query',
  requireAuth,
  requirePermission('red.ver', 'red.gestionar', 'api.gestionar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const id = String(req.params.id);
    const parsed = querySchema.safeParse(req.body);
    if (!parsed.success || !ALLOWED_MIKROTIK_COMMANDS.has(parsed.data.command)) {
      res.status(400).json({ error: 'Comando de consulta RouterOS no permitido.' });
      return;
    }

    const conn = await prisma.apiConnection.findFirst({ where: { id, tenantId } });
    if (!conn) {
      res.status(404).json({ error: 'Equipo MikroTik no encontrado.' });
      return;
    }

    const cfg = parseMikroTikConnection(conn);
    const result = await queryMikroTikRows(cfg, [parsed.data.command], 9000);
    if (!result.success) {
      res.status(502).json({ error: result.error || 'Error consultando MikroTik.' });
      return;
    }

    res.json({ ok: true, command: parsed.data.command, count: result.rows.length, rows: result.rows });
  },
);

const pppoeActionSchema = z.object({
  username: z.string().min(1, 'Usuario PPPoE requerido'),
});

router.post(
  '/mikrotik/:id/pppoe/suspend',
  requireAuth,
  requirePermission('red.gestionar', 'api.gestionar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const id = String(req.params.id);
    const parsed = pppoeActionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
      return;
    }

    const conn = await prisma.apiConnection.findFirst({ where: { id, tenantId } });
    if (!conn) {
      res.status(404).json({ error: 'Equipo MikroTik no encontrado.' });
      return;
    }

    const result = await suspendPppoeUser(parseMikroTikConnection(conn), parsed.data.username);
    if (!result.success) {
      res.status(502).json({ ok: false, error: result.message });
      return;
    }
    res.json({ ok: true, message: result.message });
  },
);

router.post(
  '/mikrotik/:id/pppoe/reactivate',
  requireAuth,
  requirePermission('red.gestionar', 'api.gestionar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const id = String(req.params.id);
    const parsed = pppoeActionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
      return;
    }

    const conn = await prisma.apiConnection.findFirst({ where: { id, tenantId } });
    if (!conn) {
      res.status(404).json({ error: 'Equipo MikroTik no encontrado.' });
      return;
    }

    const result = await reactivatePppoeUser(parseMikroTikConnection(conn), parsed.data.username);
    if (!result.success) {
      res.status(502).json({ ok: false, error: result.message });
      return;
    }
    res.json({ ok: true, message: result.message });
  },
);

router.post(
  '/smartolt/:id/test',
  requireAuth,
  requirePermission('red.ver', 'red.gestionar', 'api.gestionar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const id = String(req.params.id);
    const conn = await prisma.apiConnection.findFirst({ where: { id, tenantId } });
    if (!conn) {
      res.status(404).json({ error: 'Conexión SmartOLT no encontrada.' });
      return;
    }

    try {
      const result = await testSmartOltConnection(conn.baseUrl, conn.apiKey);
      await prisma.apiConnection.update({
        where: { id: conn.id },
        data: { lastCheckAt: new Date(), lastStatus: result.message },
      });
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error conectando con SmartOLT.';
      await prisma.apiConnection.update({
        where: { id: conn.id },
        data: { lastCheckAt: new Date(), lastStatus: msg },
      });
      res.status(502).json({ ok: false, error: msg });
    }
  },
);

router.get(
  '/smartolt/:id/olts',
  requireAuth,
  requirePermission('red.ver', 'red.gestionar', 'api.gestionar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const id = String(req.params.id);
    const conn = await prisma.apiConnection.findFirst({ where: { id, tenantId } });
    if (!conn) {
      res.status(404).json({ error: 'Conexión SmartOLT no encontrada.' });
      return;
    }
    try {
      const olts = await getSmartOltOlts(conn.baseUrl, conn.apiKey);
      res.json({ ok: true, count: olts.length, olts });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Error obteniendo OLTs.' });
    }
  },
);

router.get(
  '/smartolt/:id/onus',
  requireAuth,
  requirePermission('red.ver', 'red.gestionar', 'api.gestionar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const id = String(req.params.id);
    const conn = await prisma.apiConnection.findFirst({ where: { id, tenantId } });
    if (!conn) {
      res.status(404).json({ error: 'Conexión SmartOLT no encontrada.' });
      return;
    }
    try {
      const data = await getSmartOltOnusOverview(conn.baseUrl, conn.apiKey);
      res.json({ ok: true, ...data });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Error obteniendo ONUs.' });
    }
  },
);

router.get(
  '/smartolt/:id/unconfigured',
  requireAuth,
  requirePermission('red.ver', 'red.gestionar', 'api.gestionar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const id = String(req.params.id);
    const conn = await prisma.apiConnection.findFirst({ where: { id, tenantId } });
    if (!conn) {
      res.status(404).json({ error: 'Conexión SmartOLT no encontrada.' });
      return;
    }
    try {
      const onus = await getSmartOltUnconfigured(conn.baseUrl, conn.apiKey);
      res.json({ ok: true, count: onus.length, onus });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Error obteniendo ONUs sin autorizar.' });
    }
  },
);

export default router;

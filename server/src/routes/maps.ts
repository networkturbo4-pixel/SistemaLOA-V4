import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.js';

const router = Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MAPS_DIR = path.resolve(__dirname, '../../data/maps');

export interface MapNode {
  id: string;
  name: string;
  type: 'olt' | 'nap' | 'mikrotik' | 'tower' | 'switch' | 'antenna' | 'pole' | 'customer' | 'custom';
  color: string;
  lat: number;
  lng: number;
  address?: string;
  capacity?: string;
  status: 'active' | 'maintenance' | 'offline';
  notes?: string;
  sourceRef?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MapLine {
  id: string;
  name: string;
  type: 'trunk' | 'distribution' | 'drop' | 'wireless_ptp' | 'copper';
  coordinates: { lat: number; lng: number }[];
  color: string;
  width: number;
  distanceMeters: number;
  cores?: number;
  notes?: string;
  createdAt: string;
}

export interface MapArea {
  id: string;
  name: string;
  coordinates: { lat: number; lng: number }[];
  fillColor: string;
  strokeColor: string;
  fillOpacity: number;
  surfaceAreaKm2: number;
  status: 'active' | 'expansion' | 'planned';
  notes?: string;
  createdAt: string;
}

interface TenantMapData {
  tenantId: string;
  nodes: MapNode[];
  lines: MapLine[];
  areas: MapArea[];
  updatedAt: string;
}

function getMapFile(tenantId: string): string {
  const safe = tenantId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(MAPS_DIR, `${safe}.json`);
}

function loadMapData(tenantId: string): TenantMapData {
  const fp = getMapFile(tenantId);
  try {
    if (fs.existsSync(fp)) {
      const parsed = JSON.parse(fs.readFileSync(fp, 'utf-8'));
      return {
        tenantId,
        nodes: Array.isArray(parsed.nodes) ? parsed.nodes : [],
        lines: Array.isArray(parsed.lines) ? parsed.lines : [],
        areas: Array.isArray(parsed.areas) ? parsed.areas : [],
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
    }
  } catch {
    // return fresh map data
  }
  return { tenantId, nodes: [], lines: [], areas: [], updatedAt: new Date().toISOString() };
}

function saveMapData(data: TenantMapData): void {
  if (!fs.existsSync(MAPS_DIR)) fs.mkdirSync(MAPS_DIR, { recursive: true });
  data.updatedAt = new Date().toISOString();
  fs.writeFileSync(getMapFile(data.tenantId), JSON.stringify(data, null, 2), 'utf-8');
}

function parseCoords(raw?: string | null): { lat: number; lng: number } | null {
  if (!raw || typeof raw !== 'string') return null;
  const m = raw.trim().match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

function haversineMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const h = s1 * s1 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * s2 * s2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function lineDistanceMeters(coords: { lat: number; lng: number }[]): number {
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += haversineMeters(coords[i - 1], coords[i]);
  }
  return Math.round(total);
}

function polygonAreaKm2(coords: { lat: number; lng: number }[]): number {
  if (coords.length < 3) return 0;
  const R = 6378137;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  let total = 0;
  for (let i = 0; i < coords.length; i++) {
    const p1 = coords[i];
    const p2 = coords[(i + 1) % coords.length];
    total += toRad(p2.lng - p1.lng) * (2 + Math.sin(toRad(p1.lat)) + Math.sin(toRad(p2.lat)));
  }
  const areaM2 = Math.abs((total * R * R) / 2);
  return Math.round((areaM2 / 1_000_000) * 1000) / 1000;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

async function getTenantClientsWithGps(tenantId: string) {
  const clients = await prisma.client.findMany({
    where: { tenantId },
    select: {
      id: true,
      name: true,
      docNumber: true,
      address: true,
      neighborhood: true,
      city: true,
      status: true,
      phonePrimary: true,
      contractData: true,
      installationActs: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { gpsCoords: true, napBox: true, port: true, powerDbm: true, code: true },
      },
    },
  });

  const out: {
    id: string;
    name: string;
    docNumber: string;
    address: string;
    district: string;
    status: string;
    phone: string;
    lat: number;
    lng: number;
    coords: string;
    napBox: string;
    port: string;
    powerDbm: string;
    actCode: string;
  }[] = [];

  for (const c of clients) {
    const cd = c.contractData && typeof c.contractData === 'object' ? (c.contractData as Record<string, any>) : {};
    const latestAct = c.installationActs[0] || null;
    const rawCoords = (typeof cd.gpsCoords === 'string' && cd.gpsCoords.trim()) || latestAct?.gpsCoords || '';
    const parsed = parseCoords(rawCoords);
    if (!parsed) continue;
    out.push({
      id: c.id,
      name: c.name,
      docNumber: c.docNumber || '',
      address: c.address || '',
      district: c.neighborhood || c.city || '',
      status: c.status,
      phone: c.phonePrimary || '',
      lat: parsed.lat,
      lng: parsed.lng,
      coords: `${parsed.lat.toFixed(6)}, ${parsed.lng.toFixed(6)}`,
      napBox: latestAct?.napBox || '',
      port: latestAct?.port || '',
      powerDbm: latestAct?.powerDbm || '',
      actCode: latestAct?.code || '',
    });
  }
  return out;
}

router.get(
  '/data',
  requireAuth,
  requirePermission('red.ver', 'red.gestionar', 'clientes.ver', 'actas.ver', 'api.gestionar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const data = loadMapData(tenantId);
    const [clients, conns] = await Promise.all([
      getTenantClientsWithGps(tenantId),
      prisma.apiConnection.findMany({
        where: { tenantId, isActive: true },
        select: { id: true, name: true, provider: true, baseUrl: true, lastStatus: true },
      }),
    ]);

    const networkDevices = conns.filter((c) => {
      const p = (c.provider || '').toLowerCase();
      const n = (c.name || '').toLowerCase();
      return p.includes('mikrotik') || n.includes('mikrotik') || p.includes('smartolt') || n.includes('smartolt');
    });

    const totalDistanceMeters = data.lines.reduce((s, l) => s + (Number(l.distanceMeters) || 0), 0);
    const totalAreaKm2 = data.areas.reduce((s, a) => s + (Number(a.surfaceAreaKm2) || 0), 0);

    res.json({
      ...data,
      clients,
      networkDevices,
      stats: {
        totalNodes: data.nodes.length,
        totalLines: data.lines.length,
        totalAreas: data.areas.length,
        totalDistanceKm: Math.round((totalDistanceMeters / 1000) * 100) / 100,
        totalAreaKm2: Math.round(totalAreaKm2 * 100) / 100,
        clientsWithGps: clients.length,
      },
    });
  },
);

const nodeSchema = z.object({
  name: z.string().min(1, 'Nombre requerido'),
  type: z.enum(['olt', 'nap', 'mikrotik', 'tower', 'switch', 'antenna', 'pole', 'customer', 'custom']).default('nap'),
  color: z.string().default('#F08106'),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  address: z.string().optional().default(''),
  capacity: z.string().optional().default(''),
  status: z.enum(['active', 'maintenance', 'offline']).default('active'),
  notes: z.string().optional().default(''),
  sourceRef: z.string().optional().default(''),
});

router.post(
  '/nodes',
  requireAuth,
  requirePermission('red.ver', 'red.gestionar', 'actas.crear', 'api.gestionar'),
  (req: AuthRequest, res) => {
    const parsed = nodeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
      return;
    }
    const data = loadMapData(req.user!.tenantId);
    const now = new Date().toISOString();
    const node: MapNode = {
      id: makeId('node'),
      ...parsed.data,
      createdAt: now,
      updatedAt: now,
    };
    data.nodes.push(node);
    saveMapData(data);
    res.status(201).json({ node });
  },
);

router.delete(
  '/nodes/:id',
  requireAuth,
  requirePermission('red.gestionar', 'api.gestionar'),
  (req: AuthRequest, res) => {
    const data = loadMapData(req.user!.tenantId);
    data.nodes = data.nodes.filter((n) => n.id !== req.params.id);
    saveMapData(data);
    res.json({ ok: true });
  },
);

const lineSchema = z.object({
  name: z.string().min(1, 'Nombre requerido'),
  type: z.enum(['trunk', 'distribution', 'drop', 'wireless_ptp', 'copper']).default('distribution'),
  coordinates: z.array(z.object({ lat: z.number(), lng: z.number() })).min(2),
  color: z.string().default('#2563EB'),
  width: z.coerce.number().min(1).max(12).default(3),
  cores: z.coerce.number().int().min(1).optional(),
  notes: z.string().optional().default(''),
});

router.post(
  '/lines',
  requireAuth,
  requirePermission('red.ver', 'red.gestionar', 'api.gestionar'),
  (req: AuthRequest, res) => {
    const parsed = lineSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
      return;
    }
    const data = loadMapData(req.user!.tenantId);
    const line: MapLine = {
      id: makeId('line'),
      ...parsed.data,
      distanceMeters: lineDistanceMeters(parsed.data.coordinates),
      createdAt: new Date().toISOString(),
    };
    data.lines.push(line);
    saveMapData(data);
    res.status(201).json({ line });
  },
);

router.delete(
  '/lines/:id',
  requireAuth,
  requirePermission('red.gestionar', 'api.gestionar'),
  (req: AuthRequest, res) => {
    const data = loadMapData(req.user!.tenantId);
    data.lines = data.lines.filter((l) => l.id !== req.params.id);
    saveMapData(data);
    res.json({ ok: true });
  },
);

const areaSchema = z.object({
  name: z.string().min(1, 'Nombre requerido'),
  coordinates: z.array(z.object({ lat: z.number(), lng: z.number() })).min(3),
  fillColor: z.string().default('#10B981'),
  strokeColor: z.string().default('#059669'),
  fillOpacity: z.coerce.number().min(0.05).max(0.9).default(0.25),
  status: z.enum(['active', 'expansion', 'planned']).default('active'),
  notes: z.string().optional().default(''),
});

router.post(
  '/areas',
  requireAuth,
  requirePermission('red.ver', 'red.gestionar', 'api.gestionar'),
  (req: AuthRequest, res) => {
    const parsed = areaSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
      return;
    }
    const data = loadMapData(req.user!.tenantId);
    const area: MapArea = {
      id: makeId('area'),
      ...parsed.data,
      surfaceAreaKm2: polygonAreaKm2(parsed.data.coordinates),
      createdAt: new Date().toISOString(),
    };
    data.areas.push(area);
    saveMapData(data);
    res.status(201).json({ area });
  },
);

router.delete(
  '/areas/:id',
  requireAuth,
  requirePermission('red.gestionar', 'api.gestionar'),
  (req: AuthRequest, res) => {
    const data = loadMapData(req.user!.tenantId);
    data.areas = data.areas.filter((a) => a.id !== req.params.id);
    saveMapData(data);
    res.json({ ok: true });
  },
);

export default router;

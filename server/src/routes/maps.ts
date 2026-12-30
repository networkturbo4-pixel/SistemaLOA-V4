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

export interface NapSlot {
  port: number;
  name: string;
  address: string;
  phone: string;
  startDate: string;
  status?: 'active' | 'empty' | 'suspended';
}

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
  napThreads?: number;
  napSlots?: NapSlot[];
  photoUrl?: string;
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
  targetCustomers?: number;
  status: 'active' | 'expansion' | 'planned';
  notes?: string;
  createdAt: string;
}

export interface MapProject {
  id: string;
  name: string;
  district?: string;
  description?: string;
  color: string;
  nodes: MapNode[];
  lines: MapLine[];
  areas: MapArea[];
  createdAt: string;
  updatedAt: string;
}

interface TenantMapStore {
  tenantId: string;
  activeMapId: string;
  maps: MapProject[];
  updatedAt: string;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function getMapFile(tenantId: string): string {
  const safe = tenantId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(MAPS_DIR, `${safe}.json`);
}

const mapStoreCache = new Map<string, TenantMapStore>();

function loadStore(tenantId: string): TenantMapStore {
  const cached = mapStoreCache.get(tenantId);
  if (cached) return cached;

  const fp = getMapFile(tenantId);
  try {
    if (fs.existsSync(fp)) {
      const parsed = JSON.parse(fs.readFileSync(fp, 'utf-8'));
      if (Array.isArray(parsed.maps) && parsed.maps.length > 0) {
        const store: TenantMapStore = {
          tenantId,
          activeMapId: parsed.activeMapId || parsed.maps[0].id,
          maps: parsed.maps,
          updatedAt: parsed.updatedAt || new Date().toISOString(),
        };
        mapStoreCache.set(tenantId, store);
        return store;
      }
      // Migrate legacy single-map format cleanly
      const legacyNodes = Array.isArray(parsed.nodes) ? parsed.nodes : [];
      const legacyLines = Array.isArray(parsed.lines) ? parsed.lines : [];
      const legacyAreas = Array.isArray(parsed.areas) ? parsed.areas : [];
      const now = new Date().toISOString();
      const migrated: MapProject = {
        id: 'map_default',
        name: 'Mapa Principal',
        district: 'Principal',
        description: 'Red FTTH principal',
        color: '#2563EB',
        nodes: legacyNodes,
        lines: legacyLines,
        areas: legacyAreas,
        createdAt: now,
        updatedAt: now,
      };
      const store: TenantMapStore = { tenantId, activeMapId: migrated.id, maps: [migrated], updatedAt: now };
      mapStoreCache.set(tenantId, store);
      return store;
    }
  } catch {
    // fresh store
  }
  const now = new Date().toISOString();
  const initial: MapProject = {
    id: makeId('map'),
    name: 'Mapa Principal',
    district: 'General',
    description: 'Mapa inicial de red FTTH',
    color: '#2563EB',
    nodes: [],
    lines: [],
    areas: [],
    createdAt: now,
    updatedAt: now,
  };
  const store: TenantMapStore = { tenantId, activeMapId: initial.id, maps: [initial], updatedAt: now };
  mapStoreCache.set(tenantId, store);
  return store;
}

function saveStore(store: TenantMapStore): void {
  store.updatedAt = new Date().toISOString();
  mapStoreCache.set(store.tenantId, store);
  const fp = getMapFile(store.tenantId);
  const payload = JSON.stringify(store);
  void fs.promises
    .mkdir(MAPS_DIR, { recursive: true })
    .then(() => fs.promises.writeFile(fp, payload, 'utf-8'))
    .catch((err) => console.error('[maps] Error guardando mapa:', err));
}

function getProject(store: TenantMapStore, mapId?: string): MapProject {
  const id = mapId || store.activeMapId;
  return store.maps.find((m) => m.id === id) || store.maps[0];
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
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function lineDistanceMeters(coords: { lat: number; lng: number }[]): number {
  let total = 0;
  for (let i = 1; i < coords.length; i++) total += haversineMeters(coords[i - 1], coords[i]);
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
  return Math.round((Math.abs((total * R * R) / 2) / 1_000_000) * 1000) / 1000;
}

function projectStats(p: MapProject) {
  const distM = p.lines.reduce((s, l) => s + (Number(l.distanceMeters) || 0), 0);
  const areaKm2 = p.areas.reduce((s, a) => s + (Number(a.surfaceAreaKm2) || 0), 0);
  return {
    id: p.id,
    name: p.name,
    district: p.district || '',
    description: p.description || '',
    color: p.color || '#2563EB',
    totalNodes: p.nodes.length,
    totalLines: p.lines.length,
    totalAreas: p.areas.length,
    totalDistanceKm: Math.round((distM / 1000) * 100) / 100,
    totalAreaKm2: Math.round(areaKm2 * 100) / 100,
    updatedAt: p.updatedAt,
  };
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

  const out: any[] = [];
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
    const requestedMapId = String(req.query.mapId || '').trim() || undefined;
    const store = loadStore(tenantId);
    const project = getProject(store, requestedMapId);
    if (requestedMapId && store.maps.some((m) => m.id === requestedMapId)) {
      store.activeMapId = requestedMapId;
      saveStore(store);
    }

    const clients = await getTenantClientsWithGps(tenantId);
    const ps = projectStats(project);

    res.json({
      activeMapId: project.id,
      project: {
        id: project.id,
        name: project.name,
        district: project.district || '',
        description: project.description || '',
        color: project.color || '#2563EB',
      },
      projects: store.maps.map(projectStats),
      nodes: project.nodes,
      lines: project.lines,
      areas: project.areas,
      clients,
      stats: {
        ...ps,
        clientsWithGps: clients.length,
      },
    });
  },
);

const projectSchema = z.object({
  name: z.string().min(2, 'Nombre del mapa requerido'),
  district: z.string().optional().default(''),
  description: z.string().optional().default(''),
  color: z.string().optional().default('#2563EB'),
});

router.post(
  '/projects',
  requireAuth,
  requirePermission('red.ver', 'red.gestionar', 'api.gestionar'),
  (req: AuthRequest, res) => {
    const parsed = projectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
      return;
    }
    const store = loadStore(req.user!.tenantId);
    const now = new Date().toISOString();
    const project: MapProject = {
      id: makeId('map'),
      ...parsed.data,
      nodes: [],
      lines: [],
      areas: [],
      createdAt: now,
      updatedAt: now,
    };
    store.maps.push(project);
    store.activeMapId = project.id;
    saveStore(store);
    res.status(201).json({ project: projectStats(project), projects: store.maps.map(projectStats) });
  },
);

router.delete(
  '/projects/:id',
  requireAuth,
  requirePermission('red.gestionar', 'api.gestionar'),
  (req: AuthRequest, res) => {
    const store = loadStore(req.user!.tenantId);
    if (store.maps.length <= 1) {
      res.status(400).json({ error: 'Debe existir al menos un mapa.' });
      return;
    }
    store.maps = store.maps.filter((m) => m.id !== req.params.id);
    if (!store.maps.some((m) => m.id === store.activeMapId)) {
      store.activeMapId = store.maps[0].id;
    }
    saveStore(store);
    res.json({ ok: true, activeMapId: store.activeMapId, projects: store.maps.map(projectStats) });
  },
);

const nodeSchema = z.object({
  mapId: z.string().optional(),
  name: z.string().min(1, 'Nombre requerido'),
  type: z.enum(['olt', 'nap', 'mikrotik', 'tower', 'switch', 'antenna', 'pole', 'customer', 'custom']).default('nap'),
  color: z.string().default('#2563EB'),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  address: z.string().optional().default(''),
  capacity: z.string().optional().default(''),
  status: z.enum(['active', 'maintenance', 'offline']).default('active'),
  notes: z.string().optional().default(''),
  napThreads: z.coerce.number().int().optional(),
  napSlots: z.array(z.any()).optional(),
  photoUrl: z.string().optional().default(''),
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
    const store = loadStore(req.user!.tenantId);
    const project = getProject(store, parsed.data.mapId);
    const now = new Date().toISOString();
    const { mapId: _m, ...rest } = parsed.data;
    const node: MapNode = { id: makeId('node'), ...rest, createdAt: now, updatedAt: now };
    project.nodes.push(node);
    project.updatedAt = now;
    saveStore(store);
    res.status(201).json({ node });
  },
);

router.delete(
  '/nodes/:id',
  requireAuth,
  requirePermission('red.gestionar', 'api.gestionar'),
  (req: AuthRequest, res) => {
    const store = loadStore(req.user!.tenantId);
    const project = getProject(store, String(req.query.mapId || '') || undefined);
    project.nodes = project.nodes.filter((n) => n.id !== req.params.id);
    project.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ ok: true });
  },
);

const lineSchema = z.object({
  mapId: z.string().optional(),
  name: z.string().min(1, 'Nombre requerido'),
  type: z.enum(['trunk', 'distribution', 'drop', 'wireless_ptp', 'copper']).default('distribution'),
  coordinates: z.array(z.object({ lat: z.number(), lng: z.number() })).min(2),
  color: z.string().default('#F08106'),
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
    const store = loadStore(req.user!.tenantId);
    const project = getProject(store, parsed.data.mapId);
    const { mapId: _m, ...rest } = parsed.data;
    const line: MapLine = {
      id: makeId('line'),
      ...rest,
      distanceMeters: lineDistanceMeters(parsed.data.coordinates),
      createdAt: new Date().toISOString(),
    };
    project.lines.push(line);
    project.updatedAt = new Date().toISOString();
    saveStore(store);
    res.status(201).json({ line });
  },
);

router.delete(
  '/lines/:id',
  requireAuth,
  requirePermission('red.gestionar', 'api.gestionar'),
  (req: AuthRequest, res) => {
    const store = loadStore(req.user!.tenantId);
    const project = getProject(store, String(req.query.mapId || '') || undefined);
    project.lines = project.lines.filter((l) => l.id !== req.params.id);
    project.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ ok: true });
  },
);

const areaSchema = z.object({
  mapId: z.string().optional(),
  name: z.string().min(1, 'Nombre requerido'),
  coordinates: z.array(z.object({ lat: z.number(), lng: z.number() })).min(3),
  fillColor: z.string().default('#2563EB'),
  strokeColor: z.string().default('#2563EB'),
  fillOpacity: z.coerce.number().min(0.05).max(0.9).default(0.2),
  targetCustomers: z.coerce.number().int().min(0).optional(),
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
    const store = loadStore(req.user!.tenantId);
    const project = getProject(store, parsed.data.mapId);
    const { mapId: _m, ...rest } = parsed.data;
    const area: MapArea = {
      id: makeId('area'),
      ...rest,
      surfaceAreaKm2: polygonAreaKm2(parsed.data.coordinates),
      createdAt: new Date().toISOString(),
    };
    project.areas.push(area);
    project.updatedAt = new Date().toISOString();
    saveStore(store);
    res.status(201).json({ area });
  },
);

router.delete(
  '/areas/:id',
  requireAuth,
  requirePermission('red.gestionar', 'api.gestionar'),
  (req: AuthRequest, res) => {
    const store = loadStore(req.user!.tenantId);
    const project = getProject(store, String(req.query.mapId || '') || undefined);
    project.areas = project.areas.filter((a) => a.id !== req.params.id);
    project.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ ok: true });
  },
);

export default router;

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Map as MapIcon,
  MapPin,
  Minus,
  Pentagon,
  Ruler,
  MousePointer2,
  Mountain,
  Layers,
  Crosshair,
  Search,
  Trash2,
  Users,
  Check,
  X,
  Loader2,
  Settings,
  RefreshCw,
} from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import { apiRequest } from '../lib/api';
import type { NavPage } from '../types';
import { CustomSelect } from '../components/CustomSelect';

declare global {
  interface Window {
    google?: any;
  }
}

type ToolMode = 'select' | 'node' | 'line' | 'area' | 'ruler';
type MapViewType = 'roadmap' | 'hybrid' | 'terrain' | '3d';

interface MapNode {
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
}

interface MapLine {
  id: string;
  name: string;
  type: 'trunk' | 'distribution' | 'drop' | 'wireless_ptp' | 'copper';
  coordinates: { lat: number; lng: number }[];
  color: string;
  width: number;
  distanceMeters: number;
  notes?: string;
}

interface MapArea {
  id: string;
  name: string;
  coordinates: { lat: number; lng: number }[];
  fillColor: string;
  strokeColor: string;
  fillOpacity: number;
  surfaceAreaKm2: number;
  status: 'active' | 'expansion' | 'planned';
  notes?: string;
}

interface GpsClient {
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
}

interface MapsDataResponse {
  nodes: MapNode[];
  lines: MapLine[];
  areas: MapArea[];
  clients: GpsClient[];
  stats: {
    totalNodes: number;
    totalLines: number;
    totalAreas: number;
    totalDistanceKm: number;
    totalAreaKm2: number;
    clientsWithGps: number;
  };
}

const NODE_COLORS: Record<MapNode['type'], { label: string; color: string }> = {
  olt: { label: 'OLT', color: '#7C3AED' },
  nap: { label: 'Caja NAP', color: '#F08106' },
  mikrotik: { label: 'MikroTik', color: '#0284C7' },
  tower: { label: 'Torre', color: '#DC2626' },
  switch: { label: 'Switch', color: '#0D9488' },
  antenna: { label: 'Antena', color: '#EA580C' },
  pole: { label: 'Poste', color: '#64748B' },
  customer: { label: 'Cliente', color: '#10B981' },
  custom: { label: 'Otro', color: '#2563EB' },
};

const LINE_TYPES: Record<MapLine['type'], { label: string; color: string; width: number }> = {
  trunk: { label: 'Fibra Troncal', color: '#DC2626', width: 4 },
  distribution: { label: 'Distribución', color: '#2563EB', width: 3 },
  drop: { label: 'Drop Cliente', color: '#10B981', width: 2 },
  wireless_ptp: { label: 'Enlace PTP', color: '#7C3AED', width: 2 },
  copper: { label: 'Cobre / UTP', color: '#F59E0B', width: 2 },
};

const AREA_COLORS: Record<MapArea['status'], { label: string; fill: string; stroke: string }> = {
  active: { label: 'Activa', fill: '#10B981', stroke: '#059669' },
  expansion: { label: 'Expansión', fill: '#F59E0B', stroke: '#D97706' },
  planned: { label: 'Planificada', fill: '#3B82F6', stroke: '#2563EB' },
};

const DEFAULT_CENTER = { lat: -12.046374, lng: -77.042793 };
const gmapsPromises = new Map<string, Promise<any>>();

function loadGoogleMaps(apiKey: string): Promise<any> {
  if (typeof window !== 'undefined' && window.google?.maps?.places) {
    return Promise.resolve(window.google.maps);
  }
  const existing = gmapsPromises.get(apiKey);
  if (existing) return existing;

  const p = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&language=es&region=PE`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.maps) resolve(window.google.maps);
      else reject(new Error('Google Maps no se inicializó.'));
    };
    script.onerror = () => {
      gmapsPromises.delete(apiKey);
      reject(new Error('No se pudo cargar Google Maps JS API.'));
    };
    document.head.appendChild(script);
  });
  gmapsPromises.set(apiKey, p);
  return p;
}

function haversineMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function calcPathMeters(pts: { lat: number; lng: number }[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += haversineMeters(pts[i - 1], pts[i]);
  return total;
}

export function MapsPage({ onNavigate }: { onNavigate?: (page: NavPage) => void }) {
  const { showToast, confirmAction, getButtonClasses } = useDesign();
  const primaryBtn = getButtonClasses();

  const mapDivRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const mapRef = useRef<any>(null);
  const overlaysRef = useRef<any[]>([]);
  const draftOverlayRef = useRef<any>(null);
  const infoWinRef = useRef<any>(null);

  const [loading, setLoading] = useState(true);
  const [noKey, setNoKey] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [mapReady, setMapReady] = useState(false);

  const [data, setData] = useState<MapsDataResponse | null>(null);
  const [tool, setTool] = useState<ToolMode>('select');
  const [viewType, setViewType] = useState<MapViewType>('hybrid');
  const [showClients, setShowClients] = useState(true);
  const [showNodes, setShowNodes] = useState(true);
  const [showLines, setShowLines] = useState(true);
  const [showAreas, setShowAreas] = useState(true);

  // Draft drawing state
  const [draftPoints, setDraftPoints] = useState<{ lat: number; lng: number }[]>([]);
  const [nodeType, setNodeType] = useState<MapNode['type']>('nap');
  const [lineType, setLineType] = useState<MapLine['type']>('distribution');
  const [areaStatus, setAreaStatus] = useState<MapArea['status']>('active');
  const [draftName, setDraftName] = useState('');
  const [saving, setSaving] = useState(false);

  const [selected, setSelected] = useState<
    | { kind: 'node'; item: MapNode }
    | { kind: 'line'; item: MapLine }
    | { kind: 'area'; item: MapArea }
    | { kind: 'client'; item: GpsClient }
    | null
  >(null);

  const toolRef = useRef<ToolMode>(tool);
  const nodeTypeRef = useRef<MapNode['type']>(nodeType);
  toolRef.current = tool;
  nodeTypeRef.current = nodeType;

  const loadMapData = useCallback(async () => {
    try {
      const res = await apiRequest<MapsDataResponse>('/maps/data');
      setData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error cargando datos del mapa', 'error');
    }
  }, [showToast]);

  // 1. Fetch API key & map data
  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    Promise.all([
      apiRequest<{ apiKey: string }>('/connections/google-maps-key').catch(() => ({ apiKey: '' })),
      apiRequest<MapsDataResponse>('/maps/data').catch(() => null),
    ])
      .then(([keyRes, mapRes]) => {
        if (cancelled) return;
        if (mapRes) setData(mapRes);
        const key = keyRes.apiKey?.trim() || '';
        setApiKey(key);
        setNoKey(!key);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Mount Google Maps once the container div is actually rendered
  useEffect(() => {
    if (loading || noKey || !apiKey || !mapDivRef.current) return;
    let cancelled = false;

    loadGoogleMaps(apiKey)
      .then((gmaps) => {
        if (cancelled || !mapDivRef.current) return;

        const firstClient = data?.clients?.[0];
        const firstNode = data?.nodes?.[0];
        const center = firstNode
          ? { lat: firstNode.lat, lng: firstNode.lng }
          : firstClient
          ? { lat: firstClient.lat, lng: firstClient.lng }
          : DEFAULT_CENTER;

        const map = new gmaps.Map(mapDivRef.current, {
          center,
          zoom: firstNode || firstClient ? 15 : 13,
          mapTypeId: 'hybrid',
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          tilt: 0,
        });

        infoWinRef.current = new gmaps.InfoWindow();

        map.addListener('click', (e: any) => {
          if (!e.latLng) return;
          const pt = { lat: e.latLng.lat(), lng: e.latLng.lng() };
          const currentTool = toolRef.current;

          if (currentTool === 'node') {
            setDraftPoints([pt]);
            setDraftName('');
          } else if (currentTool === 'line' || currentTool === 'area' || currentTool === 'ruler') {
            setDraftPoints((prev) => [...prev, pt]);
          } else {
            setSelected(null);
          }
        });

        if (searchRef.current && gmaps.places?.Autocomplete) {
          const ac = new gmaps.places.Autocomplete(searchRef.current, {
            componentRestrictions: { country: 'pe' },
            fields: ['geometry', 'formatted_address'],
          });
          ac.addListener('place_changed', () => {
            const loc = ac.getPlace()?.geometry?.location;
            if (!loc) return;
            map.panTo({ lat: loc.lat(), lng: loc.lng() });
            map.setZoom(18);
          });
        }

        mapRef.current = map;
        setMapReady(true);
      })
      .catch((err) => {
        if (!cancelled) {
          showToast(err instanceof Error ? err.message : 'No se pudo cargar Google Maps', 'error');
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, noKey, apiKey]);

  // Switch map view type / 3D tilt
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (viewType === '3d') {
      map.setMapTypeId('satellite');
      map.setTilt(45);
      map.setHeading(20);
      if ((map.getZoom() || 0) < 17) map.setZoom(18);
    } else {
      map.setMapTypeId(viewType);
      map.setTilt(0);
      map.setHeading(0);
    }
  }, [viewType]);

  // Render saved nodes, lines, areas & GPS clients
  useEffect(() => {
    const map = mapRef.current;
    const gmaps = window.google?.maps;
    if (!map || !gmaps || !mapReady || !data) return;

    overlaysRef.current.forEach((ov) => ov.setMap(null));
    overlaysRef.current = [];

    if (showAreas) {
      for (const area of data.areas) {
        const poly = new gmaps.Polygon({
          paths: area.coordinates,
          strokeColor: area.strokeColor,
          strokeOpacity: 0.9,
          strokeWeight: 2,
          fillColor: area.fillColor,
          fillOpacity: area.fillOpacity ?? 0.25,
          map,
        });
        poly.addListener('click', () => setSelected({ kind: 'area', item: area }));
        overlaysRef.current.push(poly);
      }
    }

    if (showLines) {
      for (const line of data.lines) {
        const polyline = new gmaps.Polyline({
          path: line.coordinates,
          geodesic: true,
          strokeColor: line.color,
          strokeOpacity: 0.95,
          strokeWeight: line.width || 3,
          map,
        });
        polyline.addListener('click', () => setSelected({ kind: 'line', item: line }));
        overlaysRef.current.push(polyline);
      }
    }

    if (showNodes) {
      for (const node of data.nodes) {
        const marker = new gmaps.Marker({
          position: { lat: node.lat, lng: node.lng },
          map,
          title: node.name,
          icon: {
            path: gmaps.SymbolPath.CIRCLE,
            scale: 9,
            fillColor: node.color || NODE_COLORS[node.type]?.color || '#F08106',
            fillOpacity: 1,
            strokeColor: '#FFFFFF',
            strokeWeight: 2.5,
          },
        });
        marker.addListener('click', () => setSelected({ kind: 'node', item: node }));
        overlaysRef.current.push(marker);
      }
    }

    if (showClients) {
      for (const c of data.clients) {
        const marker = new gmaps.Marker({
          position: { lat: c.lat, lng: c.lng },
          map,
          title: `${c.name}${c.napBox ? ` · NAP ${c.napBox}` : ''}`,
          icon: {
            path: gmaps.SymbolPath.CIRCLE,
            scale: 6.5,
            fillColor: c.status === 'Activo' ? '#10B981' : '#94A3B8',
            fillOpacity: 1,
            strokeColor: '#FFFFFF',
            strokeWeight: 2,
          },
        });
        marker.addListener('click', () => setSelected({ kind: 'client', item: c }));
        overlaysRef.current.push(marker);
      }
    }
  }, [data, mapReady, showAreas, showLines, showNodes, showClients]);

  // Render live draft overlay
  useEffect(() => {
    const map = mapRef.current;
    const gmaps = window.google?.maps;
    if (draftOverlayRef.current) {
      if (Array.isArray(draftOverlayRef.current)) {
        draftOverlayRef.current.forEach((o: any) => o.setMap(null));
      } else {
        draftOverlayRef.current.setMap(null);
      }
      draftOverlayRef.current = null;
    }
    if (!map || !gmaps || draftPoints.length === 0) return;

    if (tool === 'node') {
      const m = new gmaps.Marker({
        position: draftPoints[0],
        map,
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: 11,
          fillColor: NODE_COLORS[nodeType].color,
          fillOpacity: 0.9,
          strokeColor: '#FFFFFF',
          strokeWeight: 3,
        },
      });
      draftOverlayRef.current = m;
    } else if (tool === 'line' || tool === 'ruler') {
      const line = new gmaps.Polyline({
        path: draftPoints,
        geodesic: true,
        strokeColor: tool === 'ruler' ? '#F08106' : LINE_TYPES[lineType].color,
        strokeWeight: tool === 'ruler' ? 3 : LINE_TYPES[lineType].width,
        strokeOpacity: 0.9,
        map,
      });
      const dots = draftPoints.map(
        (pt) =>
          new gmaps.Marker({
            position: pt,
            map,
            icon: {
              path: gmaps.SymbolPath.CIRCLE,
              scale: 5,
              fillColor: '#FFFFFF',
              fillOpacity: 1,
              strokeColor: tool === 'ruler' ? '#F08106' : LINE_TYPES[lineType].color,
              strokeWeight: 2,
            },
          }),
      );
      draftOverlayRef.current = [line, ...dots];
    } else if (tool === 'area') {
      const cfg = AREA_COLORS[areaStatus];
      const poly = new gmaps.Polygon({
        paths: draftPoints,
        strokeColor: cfg.stroke,
        strokeWeight: 2,
        fillColor: cfg.fill,
        fillOpacity: 0.25,
        map,
      });
      draftOverlayRef.current = poly;
    }
  }, [draftPoints, tool, nodeType, lineType, areaStatus]);

  const handleSaveDraft = async () => {
    if (draftPoints.length === 0) return;
    setSaving(true);
    try {
      if (tool === 'node') {
        const meta = NODE_COLORS[nodeType];
        await apiRequest('/maps/nodes', {
          method: 'POST',
          body: JSON.stringify({
            name: draftName.trim() || `${meta.label} nuevo`,
            type: nodeType,
            color: meta.color,
            lat: draftPoints[0].lat,
            lng: draftPoints[0].lng,
          }),
        });
        showToast('Nodo guardado en el mapa', 'success');
      } else if (tool === 'line' && draftPoints.length >= 2) {
        const meta = LINE_TYPES[lineType];
        await apiRequest('/maps/lines', {
          method: 'POST',
          body: JSON.stringify({
            name: draftName.trim() || `${meta.label}`,
            type: lineType,
            coordinates: draftPoints,
            color: meta.color,
            width: meta.width,
          }),
        });
        showToast('Línea de fibra guardada', 'success');
      } else if (tool === 'area' && draftPoints.length >= 3) {
        const meta = AREA_COLORS[areaStatus];
        await apiRequest('/maps/areas', {
          method: 'POST',
          body: JSON.stringify({
            name: draftName.trim() || `Zona ${meta.label}`,
            coordinates: draftPoints,
            fillColor: meta.fill,
            strokeColor: meta.stroke,
            fillOpacity: 0.25,
            status: areaStatus,
          }),
        });
        showToast('Área de cobertura guardada', 'success');
      }
      setDraftPoints([]);
      setDraftName('');
      await loadMapData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error guardando elemento', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSelected = () => {
    if (!selected || selected.kind === 'client') return;
    confirmAction({
      title: 'Eliminar del mapa',
      description: `¿Seguro que deseas eliminar "${selected.item.name}"?`,
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        try {
          const ep =
            selected.kind === 'node'
              ? `/maps/nodes/${selected.item.id}`
              : selected.kind === 'line'
              ? `/maps/lines/${selected.item.id}`
              : `/maps/areas/${selected.item.id}`;
          await apiRequest(ep, { method: 'DELETE' });
          setSelected(null);
          showToast('Elemento eliminado', 'success');
          await loadMapData();
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'No se pudo eliminar', 'error');
        }
      },
    });
  };

  const handleGps = () => {
    if (!navigator.geolocation || !mapRef.current) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        mapRef.current.panTo({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        mapRef.current.setZoom(18);
      },
      () => showToast('No se pudo obtener tu ubicación actual.', 'warning'),
    );
  };

  const draftMeters = calcPathMeters(draftPoints);

  if (loading) {
    return (
      <div className="loa-card py-24 flex items-center justify-center">
        <Loader2 size={24} className="animate-spin text-[var(--loa-text-muted)]" />
      </div>
    );
  }

  if (noKey) {
    return (
      <div className="loa-card py-16 px-6 text-center flex flex-col items-center gap-3">
        <MapIcon size={32} className="text-[var(--loa-accent)]" />
        <h2 className="text-[16px] font-semibold">Configura Google Maps API para activar Mapas FTTH</h2>
        <p className="text-[13px] text-[var(--loa-text-muted)] max-w-md">
          El módulo de Mapas de Red (puntos, líneas de fibra, áreas, regla y vista 3D/relieve) usa exclusivamente <strong>Google Maps</strong>. Agrega tu API Key en <strong>Configuración → Conexiones API</strong>.
        </p>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className={primaryBtn.className}
            style={primaryBtn.style}
          >
            <Settings size={15} />
            Ir a Conexiones API
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* KPI + Buscador */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
          <span className="px-2.5 py-1 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] font-medium">
            Nodos: <strong>{data?.stats.totalNodes ?? 0}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] font-medium">
            Líneas: <strong>{data?.stats.totalLines ?? 0}</strong> ({data?.stats.totalDistanceKm ?? 0} km)
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] font-medium">
            Áreas: <strong>{data?.stats.totalAreas ?? 0}</strong> ({data?.stats.totalAreaKm2 ?? 0} km²)
          </span>
          <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
            <Users size={12} /> {data?.stats.clientsWithGps ?? 0} clientes GPS
          </span>
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)]" />
            <input
              ref={searchRef}
              placeholder="Buscar dirección en Google Maps..."
              className="w-full h-9 pl-8 pr-3 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] outline-none text-[12.5px]"
            />
          </div>
          <button
            type="button"
            onClick={handleGps}
            title="Mi ubicación GPS"
            className="w-9 h-9 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] flex items-center justify-center cursor-pointer"
          >
            <Crosshair size={15} />
          </button>
          <button
            type="button"
            onClick={loadMapData}
            title="Recargar capas"
            className="w-9 h-9 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] flex items-center justify-center cursor-pointer"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Herramientas y vistas */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)]">
          {(
            [
              { id: 'select', label: 'Seleccionar', icon: MousePointer2 },
              { id: 'node', label: 'Punto', icon: MapPin },
              { id: 'line', label: 'Línea', icon: Minus },
              { id: 'area', label: 'Área', icon: Pentagon },
              { id: 'ruler', label: 'Regla', icon: Ruler },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTool(t.id);
                  setDraftPoints([]);
                }}
                className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-[12px] font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)]'
                    : 'text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)]'
                }`}
              >
                <Icon size={14} />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Tipo de mapa / 3D */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)]">
            {(
              [
                { id: 'roadmap', label: 'Mapa', icon: MapIcon },
                { id: 'hybrid', label: 'Satélite', icon: Layers },
                { id: 'terrain', label: 'Relieve', icon: Mountain },
                { id: '3d', label: '3D', icon: Mountain },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setViewType(v.id)}
                className={`px-2.5 h-7 rounded-lg text-[11.5px] font-semibold cursor-pointer ${
                  viewType === v.id
                    ? 'bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)]'
                    : 'text-[var(--loa-text-muted)] hover:text-[var(--loa-text)]'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          {/* Toggles de capas */}
          <div className="inline-flex items-center gap-1 text-[11px]">
            {[
              { label: 'Clientes', on: showClients, toggle: () => setShowClients((v) => !v) },
              { label: 'Nodos', on: showNodes, toggle: () => setShowNodes((v) => !v) },
              { label: 'Líneas', on: showLines, toggle: () => setShowLines((v) => !v) },
              { label: 'Áreas', on: showAreas, toggle: () => setShowAreas((v) => !v) },
            ].map((l) => (
              <button
                key={l.label}
                type="button"
                onClick={l.toggle}
                className={`px-2.5 h-8 rounded-lg border font-medium cursor-pointer ${
                  l.on
                    ? 'border-[var(--loa-accent)]/50 bg-[var(--loa-accent-soft)]/50 text-[var(--loa-accent-text)]'
                    : 'border-[var(--loa-border)] bg-[var(--loa-surface)] text-[var(--loa-text-muted)]'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Barra contextual de dibujo */}
      {tool !== 'select' && (
        <div className="loa-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {tool === 'node' && (
              <div className="w-40">
                <CustomSelect
                  value={nodeType}
                  onChange={(v) => setNodeType(v as MapNode['type'])}
                  options={Object.entries(NODE_COLORS).map(([k, v]) => ({ value: k, label: v.label }))}
                />
              </div>
            )}
            {tool === 'line' && (
              <div className="w-44">
                <CustomSelect
                  value={lineType}
                  onChange={(v) => setLineType(v as MapLine['type'])}
                  options={Object.entries(LINE_TYPES).map(([k, v]) => ({ value: k, label: v.label }))}
                />
              </div>
            )}
            {tool === 'area' && (
              <div className="w-40">
                <CustomSelect
                  value={areaStatus}
                  onChange={(v) => setAreaStatus(v as MapArea['status'])}
                  options={Object.entries(AREA_COLORS).map(([k, v]) => ({ value: k, label: v.label }))}
                />
              </div>
            )}
            {tool !== 'ruler' && (
              <input
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Nombre (opcional)"
                className="h-9 px-3 rounded-xl bg-[var(--loa-surface-muted)]/60 border border-[var(--loa-border)] outline-none text-[12.5px]"
              />
            )}
            <span className="text-[12px] text-[var(--loa-text-muted)] font-mono">
              {tool === 'ruler'
                ? `${draftPoints.length} pt · ${draftMeters >= 1000 ? `${(draftMeters / 1000).toFixed(2)} km` : `${Math.round(draftMeters)} m`}`
                : tool === 'line'
                ? `${draftPoints.length} pt · ${Math.round(draftMeters)} m`
                : `${draftPoints.length} punto(s) marcado(s)`}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {draftPoints.length > 0 && (
              <button
                type="button"
                onClick={() => setDraftPoints([])}
                className="px-3 h-8 rounded-lg border border-[var(--loa-border)] text-[12px] cursor-pointer"
              >
                Limpiar
              </button>
            )}
            {tool !== 'ruler' &&
              ((tool === 'node' && draftPoints.length >= 1) ||
                (tool === 'line' && draftPoints.length >= 2) ||
                (tool === 'area' && draftPoints.length >= 3)) && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveDraft}
                  className={`h-8 px-3 text-[12px] ${primaryBtn.className}`}
                  style={primaryBtn.style}
                >
                  {saving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                  Guardar
                </button>
              )}
          </div>
        </div>
      )}

      {/* Contenedor del Mapa */}
      <div className="relative loa-card overflow-hidden h-[calc(100vh-235px)] min-h-[460px]">
        <div ref={mapDivRef} className="w-full h-full" />

        {/* Panel lateral de elemento seleccionado */}
        {selected && (
          <div className="absolute top-3 right-3 w-72 max-w-[calc(100%-24px)] loa-card p-3.5 shadow-xl space-y-2 z-10">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10.5px] uppercase font-bold tracking-wider text-[var(--loa-accent)]">
                  {selected.kind === 'client'
                    ? 'Cliente GPS'
                    : selected.kind === 'node'
                    ? NODE_COLORS[selected.item.type]?.label
                    : selected.kind === 'line'
                    ? LINE_TYPES[selected.item.type]?.label
                    : 'Área de cobertura'}
                </p>
                <p className="text-[13.5px] font-semibold truncate">{selected.item.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1 rounded-lg hover:bg-[var(--loa-surface-hover)] cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            {selected.kind === 'client' ? (
              <div className="text-[12px] space-y-1 text-[var(--loa-text-secondary)]">
                <p>{selected.item.address || 'Sin dirección'}</p>
                <p className="font-mono text-[11px]">{selected.item.coords}</p>
                {selected.item.napBox && (
                  <p>
                    NAP: <strong>{selected.item.napBox}</strong> {selected.item.port ? `· Puerto ${selected.item.port}` : ''}
                  </p>
                )}
                {selected.item.powerDbm && <p>Potencia: <strong>{selected.item.powerDbm} dBm</strong></p>}
              </div>
            ) : selected.kind === 'node' ? (
              <div className="text-[12px] space-y-1 text-[var(--loa-text-secondary)]">
                <p className="font-mono text-[11px]">
                  {selected.item.lat.toFixed(6)}, {selected.item.lng.toFixed(6)}
                </p>
                {selected.item.address && <p>{selected.item.address}</p>}
              </div>
            ) : selected.kind === 'line' ? (
              <p className="text-[12px] font-mono text-[var(--loa-text-secondary)]">
                Distancia: {selected.item.distanceMeters >= 1000 ? `${(selected.item.distanceMeters / 1000).toFixed(2)} km` : `${selected.item.distanceMeters} m`}
              </p>
            ) : (
              <p className="text-[12px] font-mono text-[var(--loa-text-secondary)]">
                Superficie: {selected.item.surfaceAreaKm2} km²
              </p>
            )}

            {selected.kind !== 'client' && (
              <button
                type="button"
                onClick={handleDeleteSelected}
                className="w-full h-8 rounded-lg bg-rose-500/12 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 size={13} />
                Eliminar del mapa
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

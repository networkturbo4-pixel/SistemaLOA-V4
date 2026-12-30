import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
  Check,
  X,
  Loader2,
  Settings,
  Plus,
  ArrowLeft,
  Undo2,
  BookOpen,
  Radio,
  Server,
  Box,
  Cpu,
  Wifi,
  HardDrive,
  GitBranch,
  Home,
  Sparkles,
} from 'lucide-react';
import { useDesign, getModalStyleClass } from '../context/DesignContext';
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
type NodeType = 'tower' | 'olt' | 'nap' | 'switch' | 'antenna' | 'mikrotik' | 'pole' | 'customer' | 'custom';
type LineType = 'trunk' | 'distribution' | 'drop' | 'wireless_ptp' | 'copper';
type AreaStatus = 'active' | 'expansion' | 'planned';

interface NapSlot {
  port: number;
  name: string;
  address: string;
  phone: string;
  startDate: string;
  status?: 'active' | 'empty' | 'suspended';
}

interface MapNode {
  id: string;
  name: string;
  type: NodeType;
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
}

interface MapLine {
  id: string;
  name: string;
  type: LineType;
  coordinates: { lat: number; lng: number }[];
  color: string;
  width: number;
  distanceMeters: number;
  cores?: number;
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
  targetCustomers?: number;
  status: AreaStatus;
  notes?: string;
}

interface MapProjectSummary {
  id: string;
  name: string;
  district: string;
  description: string;
  color: string;
  totalNodes: number;
  totalLines: number;
  totalAreas: number;
  totalDistanceKm: number;
  totalAreaKm2: number;
  updatedAt: string;
}

interface GpsClient {
  id: string;
  name: string;
  address: string;
  district: string;
  status: string;
  lat: number;
  lng: number;
  coords: string;
  napBox: string;
  port: string;
  powerDbm: string;
}

interface MapsDataResponse {
  activeMapId: string;
  project: { id: string; name: string; district: string; description: string; color: string };
  projects: MapProjectSummary[];
  nodes: MapNode[];
  lines: MapLine[];
  areas: MapArea[];
  clients: GpsClient[];
}

const PALETTE = ['#2563EB', '#10B981', '#7C3AED', '#F08106', '#06B6D4', '#DC2626', '#D97706', '#EC4899', '#475569'];

const NODE_TYPE_CARDS: { id: NodeType; label: string; color: string; icon: typeof MapPin }[] = [
  { id: 'tower', label: 'Torre Telecom', color: '#DC2626', icon: Radio },
  { id: 'olt', label: 'OLT Central', color: '#7C3AED', icon: Server },
  { id: 'nap', label: 'Caja NAP / Manga', color: '#2563EB', icon: Box },
  { id: 'switch', label: 'Switch / Distribución', color: '#0D9488', icon: Cpu },
  { id: 'antenna', label: 'Antena AP / Wireless', color: '#F08106', icon: Wifi },
  { id: 'mikrotik', label: 'Datacenter / MikroTik', color: '#0284C7', icon: HardDrive },
  { id: 'pole', label: 'Poste / Cruce', color: '#475569', icon: GitBranch },
  { id: 'customer', label: 'Cliente Abonado', color: '#10B981', icon: Home },
  { id: 'custom', label: 'Personalizado', color: '#EC4899', icon: Sparkles },
];

const LINE_TYPES: Record<LineType, { label: string; color: string; width: number }> = {
  trunk: { label: 'Fibra Troncal', color: '#DC2626', width: 4 },
  distribution: { label: 'Distribución', color: '#F08106', width: 3 },
  drop: { label: 'Drop Cliente', color: '#10B981', width: 2 },
  wireless_ptp: { label: 'Enlace PTP', color: '#7C3AED', width: 2 },
  copper: { label: 'Cobre / UTP', color: '#2563EB', width: 2 },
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
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places,maps3d&v=beta&language=es&region=PE&loading=async`;
    script.async = true;
    script.defer = true;
    script.onload = async () => {
      try {
        if (window.google?.maps?.importLibrary) {
          await Promise.all([
            window.google.maps.importLibrary('maps'),
            window.google.maps.importLibrary('places'),
          ]);
        }
        if (window.google?.maps) resolve(window.google.maps);
        else reject(new Error('Google Maps no se inicializó.'));
      } catch (err) {
        gmapsPromises.delete(apiKey);
        reject(err);
      }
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
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function calcPathMeters(pts: { lat: number; lng: number }[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += haversineMeters(pts[i - 1], pts[i]);
  return total;
}

function makeEmptyNapSlots(count: 8 | 16): NapSlot[] {
  return Array.from({ length: count }, (_, i) => ({
    port: i + 1,
    name: '',
    address: '',
    phone: '',
    startDate: '',
    status: 'empty',
  }));
}

export function MapsPage({ onNavigate }: { onNavigate?: (page: NavPage) => void }) {
  const { design, showToast, confirmAction, getButtonClasses } = useDesign();
  const primaryBtn = getButtonClasses();

  const mapDivRef = useRef<HTMLDivElement>(null);
  const map3dHostRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const mapRef = useRef<any>(null);
  const map3dRef = useRef<any>(null);
  const elevationRef = useRef<any>(null);
  const overlaysRef = useRef<any[]>([]);
  const draftOverlayRef = useRef<any>(null);

  const [mode, setMode] = useState<'gallery' | 'editor'>('gallery');
  const [loading, setLoading] = useState(true);
  const [apiKey, setApiKey] = useState('');
  const [noKey, setNoKey] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  const [data, setData] = useState<MapsDataResponse | null>(null);
  const [activeMapId, setActiveMapId] = useState<string>('');

  // Create project modal
  const [createProjOpen, setCreateProjOpen] = useState(false);
  const [projName, setProjName] = useState('');
  const [projDistrict, setProjDistrict] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projColor, setProjColor] = useState('#2563EB');

  // Editor states
  const [tool, setTool] = useState<ToolMode>('select');
  const [viewType, setViewType] = useState<MapViewType>('hybrid');
  const [searchOpen, setSearchOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [elevationM, setElevationM] = useState<number | null>(null);

  const [showClients, setShowClients] = useState(true);
  const [showNodes, setShowNodes] = useState(true);
  const [showLines, setShowLines] = useState(true);
  const [showAreas, setShowAreas] = useState(true);

  const [draftPoints, setDraftPoints] = useState<{ lat: number; lng: number }[]>([]);
  const [saving, setSaving] = useState(false);

  // Node Modal (Image 2)
  const [nodeModalOpen, setNodeModalOpen] = useState(false);
  const [nodeName, setNodeName] = useState('');
  const [nodeType, setNodeType] = useState<NodeType>('nap');
  const [nodeColor, setNodeColor] = useState('#2563EB');
  const [nodeLat, setNodeLat] = useState('');
  const [nodeLng, setNodeLng] = useState('');
  const [nodeCapacity, setNodeCapacity] = useState('');
  const [nodeAddress, setNodeAddress] = useState('');
  const [nodePhotoUrl, setNodePhotoUrl] = useState('');
  const [nodeNotes, setNodeNotes] = useState('');
  const [napThreads, setNapThreads] = useState<8 | 16>(8);
  const [napSlots, setNapSlots] = useState<NapSlot[]>(() => makeEmptyNapSlots(8));

  // Line Modal (Image 3)
  const [lineModalOpen, setLineModalOpen] = useState(false);
  const [lineName, setLineName] = useState('');
  const [lineType, setLineType] = useState<LineType>('distribution');
  const [lineColor, setLineColor] = useState('#F08106');
  const [lineCores, setLineCores] = useState('12');
  const [lineNotes, setLineNotes] = useState('');

  // Area Modal (Image 4)
  const [areaModalOpen, setAreaModalOpen] = useState(false);
  const [areaName, setAreaName] = useState('');
  const [areaColor, setAreaColor] = useState('#2563EB');
  const [areaOpacity, setAreaOpacity] = useState('0.2');
  const [areaTarget, setAreaTarget] = useState('250');
  const [areaStatus, setAreaStatus] = useState<AreaStatus>('active');
  const [areaNotes, setAreaNotes] = useState('');

  const [selected, setSelected] = useState<
    | { kind: 'node'; item: MapNode }
    | { kind: 'line'; item: MapLine }
    | { kind: 'area'; item: MapArea }
    | { kind: 'client'; item: GpsClient }
    | null
  >(null);

  const toolRef = useRef<ToolMode>(tool);
  toolRef.current = tool;

  const loadMapData = useCallback(async (mapId?: string) => {
    try {
      const qs = mapId ? `?mapId=${encodeURIComponent(mapId)}` : '';
      const res = await apiRequest<MapsDataResponse>(`/maps/data${qs}`);
      setData(res);
      setActiveMapId(res.activeMapId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error cargando mapas', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      apiRequest<{ apiKey: string }>('/connections/google-maps-key').catch(() => ({ apiKey: '' })),
      apiRequest<MapsDataResponse>('/maps/data').catch(() => null),
    ])
      .then(([keyRes, mapRes]) => {
        if (cancelled) return;
        if (mapRes) {
          setData(mapRes);
          setActiveMapId(mapRes.activeMapId);
        }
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

  // Mount Google Maps when entering editor mode
  useEffect(() => {
    if (mode !== 'editor' || noKey || !apiKey || !mapDivRef.current) return;
    let cancelled = false;
    setMapReady(false);

    loadGoogleMaps(apiKey)
      .then((gmaps) => {
        if (cancelled || !mapDivRef.current) return;

        const firstNode = data?.nodes?.[0];
        const firstClient = data?.clients?.[0];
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
          fullscreenControl: false,
          tilt: 0,
        });

        elevationRef.current = new gmaps.ElevationService();

        map.addListener('click', (e: any) => {
          if (!e.latLng) return;
          const pt = { lat: e.latLng.lat(), lng: e.latLng.lng() };
          const cur = toolRef.current;

          elevationRef.current?.getElevationForLocations({ locations: [pt] }, (res: any[], st: string) => {
            if (st === 'OK' && res?.[0]) setElevationM(Math.round(res[0].elevation));
          });

          if (cur === 'node') {
            setNodeLat(pt.lat.toFixed(6));
            setNodeLng(pt.lng.toFixed(6));
            setNodeName('');
            setNodeCapacity('');
            setNodeAddress('');
            setNodePhotoUrl('');
            setNodeNotes('');
            setNapSlots(makeEmptyNapSlots(napThreads));
            setNodeModalOpen(true);
          } else if (cur === 'line' || cur === 'area' || cur === 'ruler') {
            setDraftPoints((prev) => [...prev, pt]);
          } else {
            setSelected(null);
          }
        });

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
      if (mapRef.current && window.google?.maps?.event) {
        window.google.maps.event.clearInstanceListeners(mapRef.current);
      }
      if (mapDivRef.current) {
        mapDivRef.current.innerHTML = '';
      }
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, apiKey, noKey, activeMapId]);

  // Attach Places autocomplete when search bar opens
  useEffect(() => {
    if (!searchOpen || !searchRef.current || !mapRef.current || !window.google?.maps?.places) return;
    const ac = new window.google.maps.places.Autocomplete(searchRef.current, {
      componentRestrictions: { country: 'pe' },
      fields: ['geometry'],
    });
    ac.addListener('place_changed', () => {
      const loc = ac.getPlace()?.geometry?.location;
      if (!loc) return;
      mapRef.current.panTo({ lat: loc.lat(), lng: loc.lng() });
      mapRef.current.setZoom(18);
    });
    return () => {
      window.google?.maps?.event?.clearInstanceListeners(ac);
    };
  }, [searchOpen, mapReady]);

  // View type / Photorealistic 3D Map (Map3DElement)
  useEffect(() => {
    const map = mapRef.current;
    if (viewType === '3d') {
      const host = map3dHostRef.current;
      if (!host) return;
      let cancelled = false;

      const c = map?.getCenter?.();
      const firstNode = data?.nodes?.[0];
      const firstClient = data?.clients?.[0];
      const centerLat = c ? c.lat() : firstNode?.lat ?? firstClient?.lat ?? DEFAULT_CENTER.lat;
      const centerLng = c ? c.lng() : firstNode?.lng ?? firstClient?.lng ?? DEFAULT_CENTER.lng;

      (async () => {
        try {
          const gmaps = window.google?.maps;
          if (!gmaps?.importLibrary) throw new Error('maps3d no disponible');
          const lib = await gmaps.importLibrary('maps3d');
          if (cancelled || !map3dHostRef.current) return;

          map3dHostRef.current.innerHTML = '';
          const map3d = new lib.Map3DElement({
            center: { lat: centerLat, lng: centerLng, altitude: 250 },
            range: 2400,
            tilt: 67.5,
            heading: 15,
            mode: 'HYBRID',
          });
          map3d.style.width = '100%';
          map3d.style.height = '100%';
          map3d.style.display = 'block';
          map3dHostRef.current.appendChild(map3d);
          map3dRef.current = map3d;

          // Agregar nodos y clientes en la vista 3D
          if (lib.Marker3DElement) {
            if (showNodes) {
              for (const n of data?.nodes || []) {
                try {
                  const mk = new lib.Marker3DElement({
                    position: { lat: n.lat, lng: n.lng },
                    label: n.name,
                    altitudeMode: 'CLAMP_TO_GROUND',
                  });
                  map3d.appendChild(mk);
                } catch {
                  // ignore individual marker errors
                }
              }
            }
            if (showClients) {
              for (const cl of data?.clients || []) {
                try {
                  const mk = new lib.Marker3DElement({
                    position: { lat: cl.lat, lng: cl.lng },
                    label: cl.name,
                    altitudeMode: 'CLAMP_TO_GROUND',
                  });
                  map3d.appendChild(mk);
                } catch {
                  // ignore
                }
              }
            }
          }

          // Agregar líneas de fibra en 3D
          if (lib.Polyline3DElement && showLines) {
            for (const l of data?.lines || []) {
              try {
                const pl = new lib.Polyline3DElement({
                  strokeColor: l.color || '#F08106',
                  strokeWidth: Math.max(3, l.width || 3),
                  altitudeMode: 'CLAMP_TO_GROUND',
                });
                pl.coordinates = l.coordinates.map((pt) => ({ lat: pt.lat, lng: pt.lng }));
                map3d.appendChild(pl);
              } catch {
                // ignore
              }
            }
          }
        } catch {
          // Fallback: classic 2D tilt 45°
          if (map) {
            map.setMapTypeId('satellite');
            map.setTilt(45);
            map.setHeading(20);
            if ((map.getZoom() || 0) < 17) map.setZoom(18);
          }
          showToast('Activado modo satélite 3D (habilita Billing y Map Tiles API para relieve fotorrealista).', 'warning');
        }
      })();

      return () => {
        cancelled = true;
        if (map3dHostRef.current) map3dHostRef.current.innerHTML = '';
        map3dRef.current = null;
      };
    } else if (map) {
      map.setMapTypeId(viewType);
      map.setTilt(0);
      map.setHeading(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewType, mapReady]);

  // Render overlays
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
          fillOpacity: area.fillOpacity ?? 0.2,
          map,
        });
        poly.addListener('click', () => setSelected({ kind: 'area', item: area }));
        overlaysRef.current.push(poly);
      }
    }

    if (showLines) {
      for (const line of data.lines) {
        const poly = new gmaps.Polyline({
          path: line.coordinates,
          geodesic: true,
          strokeColor: line.color,
          strokeOpacity: 0.95,
          strokeWeight: line.width || 3,
          map,
        });
        poly.addListener('click', () => setSelected({ kind: 'line', item: line }));
        overlaysRef.current.push(poly);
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
            scale: 9.5,
            fillColor: node.color || '#2563EB',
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
          title: c.name,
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

  // Draft overlay
  useEffect(() => {
    const map = mapRef.current;
    const gmaps = window.google?.maps;
    if (draftOverlayRef.current) {
      if (Array.isArray(draftOverlayRef.current)) draftOverlayRef.current.forEach((o: any) => o.setMap(null));
      else draftOverlayRef.current.setMap(null);
      draftOverlayRef.current = null;
    }
    if (!map || !gmaps || draftPoints.length === 0) return;

    if (tool === 'line' || tool === 'ruler') {
      const col = tool === 'ruler' ? '#F08106' : lineColor;
      const line = new gmaps.Polyline({
        path: draftPoints,
        geodesic: true,
        strokeColor: col,
        strokeWeight: 3,
        strokeOpacity: 0.95,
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
              strokeColor: col,
              strokeWeight: 2.5,
            },
          }),
      );
      draftOverlayRef.current = [line, ...dots];
    } else if (tool === 'area') {
      draftOverlayRef.current = new gmaps.Polygon({
        paths: draftPoints,
        strokeColor: areaColor,
        strokeWeight: 2,
        fillColor: areaColor,
        fillOpacity: Number(areaOpacity) || 0.2,
        map,
      });
    }
  }, [draftPoints, tool, lineColor, areaColor, areaOpacity]);

  const handleOpenProject = async (id: string) => {
    setActiveMapId(id);
    await loadMapData(id);
    setSelected(null);
    setDraftPoints([]);
    setTool('select');
    setMode('editor');
  };

  const handleCreateProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!projName.trim()) return;
    setSaving(true);
    try {
      const res = await apiRequest<{ project: MapProjectSummary }>('/maps/projects', {
        method: 'POST',
        body: JSON.stringify({
          name: projName.trim(),
          district: projDistrict.trim(),
          description: projDesc.trim(),
          color: projColor,
        }),
      });
      setCreateProjOpen(false);
      setProjName('');
      setProjDistrict('');
      setProjDesc('');
      showToast(`Mapa "${res.project.name}" creado`, 'success');
      await handleOpenProject(res.project.id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error creando mapa', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProject = (p: MapProjectSummary) => {
    confirmAction({
      title: 'Eliminar mapa',
      description: `¿Seguro que deseas eliminar "${p.name}" y todos sus nodos, líneas y áreas?`,
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        try {
          await apiRequest(`/maps/projects/${p.id}`, { method: 'DELETE' });
          showToast('Mapa eliminado', 'success');
          await loadMapData();
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'No se pudo eliminar', 'error');
        }
      },
    });
  };

  const handleSaveNode = async (e: FormEvent) => {
    e.preventDefault();
    if (!nodeName.trim()) {
      showToast('Ingresa el nombre del punto/nodo.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/maps/nodes', {
        method: 'POST',
        body: JSON.stringify({
          mapId: activeMapId,
          name: nodeName.trim(),
          type: nodeType,
          color: nodeColor,
          lat: Number(nodeLat),
          lng: Number(nodeLng),
          address: nodeAddress.trim(),
          capacity: nodeCapacity.trim(),
          photoUrl: nodePhotoUrl.trim(),
          notes: nodeNotes.trim(),
          ...(nodeType === 'nap' ? { napThreads, napSlots } : {}),
        }),
      });
      setNodeModalOpen(false);
      showToast('Punto / Nodo guardado', 'success');
      await loadMapData(activeMapId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error guardando punto', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLine = async (e: FormEvent) => {
    e.preventDefault();
    if (draftPoints.length < 2) return;
    setSaving(true);
    try {
      await apiRequest('/maps/lines', {
        method: 'POST',
        body: JSON.stringify({
          mapId: activeMapId,
          name: lineName.trim() || `${LINE_TYPES[lineType].label}`,
          type: lineType,
          coordinates: draftPoints,
          color: lineColor,
          width: LINE_TYPES[lineType].width,
          cores: Number(lineCores) || 12,
          notes: lineNotes.trim(),
        }),
      });
      setLineModalOpen(false);
      setDraftPoints([]);
      setLineName('');
      setLineNotes('');
      showToast('Línea / Conector guardado', 'success');
      await loadMapData(activeMapId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error guardando línea', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveArea = async (e: FormEvent) => {
    e.preventDefault();
    if (draftPoints.length < 3) return;
    setSaving(true);
    try {
      await apiRequest('/maps/areas', {
        method: 'POST',
        body: JSON.stringify({
          mapId: activeMapId,
          name: areaName.trim() || 'Zona de Cobertura FTTH',
          coordinates: draftPoints,
          fillColor: areaColor,
          strokeColor: areaColor,
          fillOpacity: Math.max(0.1, Math.min(0.8, Number(areaOpacity) || 0.2)),
          targetCustomers: Number(areaTarget) || 0,
          status: areaStatus,
          notes: areaNotes.trim(),
        }),
      });
      setAreaModalOpen(false);
      setDraftPoints([]);
      setAreaName('');
      setAreaNotes('');
      showToast('Zona de cobertura guardada', 'success');
      await loadMapData(activeMapId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error guardando zona', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSelected = () => {
    if (!selected || selected.kind === 'client') return;
    confirmAction({
      title: 'Eliminar del mapa',
      description: `¿Eliminar "${selected.item.name}"?`,
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        try {
          const ep =
            selected.kind === 'node'
              ? `/maps/nodes/${selected.item.id}?mapId=${activeMapId}`
              : selected.kind === 'line'
              ? `/maps/lines/${selected.item.id}?mapId=${activeMapId}`
              : `/maps/areas/${selected.item.id}?mapId=${activeMapId}`;
          await apiRequest(ep, { method: 'DELETE' });
          setSelected(null);
          showToast('Elemento eliminado', 'success');
          await loadMapData(activeMapId);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'No se pudo eliminar', 'error');
        }
      },
    });
  };

  const draftMeters = calcPathMeters(draftPoints);
  const libCount = (data?.nodes.length || 0) + (data?.lines.length || 0) + (data?.areas.length || 0);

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
          Agrega tu API Key de Google Maps en <strong>Configuración → Conexiones API</strong>.
        </p>
        {onNavigate && (
          <button type="button" onClick={() => onNavigate('settings')} className={primaryBtn.className} style={primaryBtn.style}>
            <Settings size={15} />
            Ir a Conexiones API
          </button>
        )}
      </div>
    );
  }

  // ── VISTA 1: GALERÍA DE CARDS ("MIS MAPAS") ──
  if (mode === 'gallery') {
    const projects = data?.projects || [];
    return (
      <div key="maps-gallery" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-[12.5px] text-[var(--loa-text-muted)]">
            <span className="px-2.5 py-1 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] font-medium text-[var(--loa-text)]">
              {projects.length} mapa{projects.length === 1 ? '' : 's'}
            </span>
            <span>{data?.clients.length || 0} clientes con GPS</span>
          </div>
          <button
            type="button"
            onClick={() => setCreateProjOpen(true)}
            className={primaryBtn.className}
            style={primaryBtn.style}
          >
            <Plus size={15} />
            Nuevo mapa
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((p) => {
            const accent = p.color || '#2563EB';
            return (
              <div
                key={p.id}
                onClick={() => handleOpenProject(p.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handleOpenProject(p.id);
                }}
                className="group loa-card overflow-hidden flex flex-col text-left cursor-pointer hover:border-[var(--loa-border-strong)] hover:shadow-md transition-all"
              >
                {/* Cabecera visual limpia con patrón sutil */}
                <div
                  className="relative h-28 w-full p-4 flex flex-col justify-between overflow-hidden"
                  style={{
                    background: `linear-gradient(135deg, ${accent}22 0%, ${accent}08 100%)`,
                  }}
                >
                  <div
                    className="absolute inset-0 opacity-30 pointer-events-none"
                    style={{
                      backgroundImage:
                        'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
                      backgroundSize: '18px 18px',
                      color: accent,
                    }}
                  />
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0"
                      style={{ backgroundColor: accent }}
                    >
                      <MapIcon size={17} />
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteProject(p);
                      }}
                      className="w-8 h-8 rounded-lg bg-[var(--loa-surface)]/85 hover:bg-rose-500 hover:text-white text-[var(--loa-text-muted)] flex items-center justify-center cursor-pointer transition-colors opacity-80 group-hover:opacity-100"
                      title="Eliminar mapa"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="relative z-10 flex items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--loa-surface)]/90 border border-[var(--loa-border)] text-[11px] font-medium text-[var(--loa-text)]">
                      {p.district || 'General'}
                    </span>
                  </div>
                </div>

                {/* Cuerpo compacto */}
                <div className="p-4 flex-1 flex flex-col gap-3">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-semibold text-[var(--loa-text)] truncate">
                      {p.name}
                    </h3>
                    {p.description && (
                      <p className="text-[12px] text-[var(--loa-text-muted)] truncate mt-0.5">
                        {p.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2.5 mt-auto border-t border-[var(--loa-border)] text-[12px]">
                    <div className="flex items-center gap-3 text-[var(--loa-text-secondary)]">
                      <span>
                        <strong className="text-[var(--loa-text)] tabular-nums">{p.totalNodes}</strong> nodos
                      </span>
                      <span>
                        <strong className="text-[var(--loa-text)] tabular-nums">{p.totalDistanceKm}</strong> km
                      </span>
                      <span>
                        <strong className="text-[var(--loa-text)] tabular-nums">{p.totalAreas}</strong> zonas
                      </span>
                    </div>
                    <span
                      className="font-semibold text-[12px] group-hover:translate-x-0.5 transition-transform shrink-0"
                      style={{ color: accent }}
                    >
                      Abrir →
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Modal Nuevo Mapa */}
        <AnimatePresence>
          {createProjOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
              onClick={() => setCreateProjOpen(false)}
            >
              <motion.form
                onSubmit={handleCreateProject}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                className={`w-full max-w-md overflow-hidden ${getModalStyleClass(design.modalStyle)}`}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-5 py-4 border-b border-[var(--loa-border)] flex items-center justify-between">
                  <h3 className="text-[15.5px] font-semibold">Nuevo mapa de red</h3>
                  <button type="button" onClick={() => setCreateProjOpen(false)} className="p-1.5 rounded-lg cursor-pointer">
                    <X size={16} />
                  </button>
                </div>
                <div className="p-5 space-y-3.5">
                  <div>
                    <label className="block text-[11.5px] font-semibold mb-1">Nombre *</label>
                    <input
                      required
                      value={projName}
                      onChange={(e) => setProjName(e.target.value)}
                      placeholder="Ej: Mapa Zona Carabayllo"
                      className="w-full h-10 px-3 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] outline-none text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold mb-1">Distrito / Sector</label>
                    <input
                      value={projDistrict}
                      onChange={(e) => setProjDistrict(e.target.value)}
                      placeholder="Ej: Carabayllo"
                      className="w-full h-10 px-3 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] outline-none text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold mb-1">Color identificador</label>
                    <div className="flex flex-wrap gap-1.5">
                      {PALETTE.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setProjColor(c)}
                          className={`w-7 h-7 rounded-lg cursor-pointer ${projColor === c ? 'ring-2 ring-offset-2 ring-[var(--loa-accent)]' : ''}`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold mb-1">Descripción</label>
                    <textarea
                      rows={2}
                      value={projDesc}
                      onChange={(e) => setProjDesc(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] outline-none text-[13px]"
                    />
                  </div>
                </div>
                <div className="px-5 py-3 border-t border-[var(--loa-border)] flex justify-end gap-2">
                  <button type="button" onClick={() => setCreateProjOpen(false)} className="px-4 h-9 rounded-xl border border-[var(--loa-border)] text-[12.5px] cursor-pointer">
                    Cancelar
                  </button>
                  <button type="submit" disabled={saving} className={primaryBtn.className} style={primaryBtn.style}>
                    Crear mapa
                  </button>
                </div>
              </motion.form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // ── VISTA 2: EDITOR DEL MAPA CON BARRAS FLOTANTES ──
  return (
    <div key="maps-editor" className="relative h-[calc(100vh-48px)] min-h-[540px] rounded-2xl overflow-hidden border border-[var(--loa-border)] shadow-sm">
      <div ref={mapDivRef} className={`w-full h-full ${viewType === '3d' ? 'hidden' : 'block'}`} />
      <div ref={map3dHostRef} className={`w-full h-full ${viewType === '3d' ? 'block' : 'hidden'}`} />

      {/* Pill superior izquierda: ← Mis Mapas | Nombre */}
      <div className="absolute top-3 left-3 z-20 flex items-center gap-2 px-2 py-1.5 rounded-2xl bg-[var(--loa-surface)]/95 backdrop-blur-md border border-[var(--loa-border)] shadow-lg">
        <button
          type="button"
          onClick={() => setMode('gallery')}
          className="inline-flex items-center gap-1 px-2.5 h-7 rounded-xl hover:bg-[var(--loa-surface-hover)] text-[12px] font-semibold cursor-pointer"
        >
          <ArrowLeft size={13} />
          Mis Mapas
        </button>
        <span className="h-4 w-px bg-[var(--loa-border)]" />
        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-1 max-w-[160px] truncate">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: data?.project.color || '#10B981' }} />
          {data?.project.name}
        </span>
        <span className="hidden sm:inline px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[10px] font-semibold">
          Modo Edición
        </span>
      </div>

      {/* Pill superior centro: Herramientas */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 hidden xl:flex items-center gap-1 px-1.5 py-1.5 rounded-2xl bg-[var(--loa-surface)]/95 backdrop-blur-md border border-[var(--loa-border)] shadow-lg">
        {(
          [
            { id: 'select', label: 'Explorar', icon: MousePointer2 },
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
              className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-xl text-[12px] font-semibold cursor-pointer transition-colors ${
                active ? 'bg-blue-600 text-white' : 'text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)]'
              }`}
            >
              <Icon size={14} />
              {t.label}
            </button>
          );
        })}
        <span className="h-4 w-px bg-[var(--loa-border)] mx-0.5" />
        <button
          type="button"
          onClick={() => setLibraryOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 h-8 rounded-xl text-[12px] font-semibold text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
        >
          <BookOpen size={14} />
          Biblioteca
          <span className="px-1.5 py-0.5 rounded-full bg-[var(--loa-surface-muted)] text-[10px] font-bold">
            {libCount}
          </span>
        </button>
      </div>

      {/* Pill superior derecha: Buscar, 3D, Capas */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setSearchOpen((v) => !v)}
          className="w-9 h-9 rounded-full bg-[var(--loa-surface)]/95 border border-[var(--loa-border)] shadow-lg flex items-center justify-center cursor-pointer"
          title="Buscar dirección"
        >
          <Search size={15} />
        </button>
        <button
          type="button"
          onClick={() => setViewType((v) => (v === '3d' ? 'hybrid' : '3d'))}
          className={`px-3 h-9 rounded-full border shadow-lg text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer ${
            viewType === '3d'
              ? 'bg-emerald-600 text-white border-emerald-500'
              : 'bg-[var(--loa-surface)]/95 border-[var(--loa-border)]'
          }`}
          title="Alternar vista 3D"
        >
          <Mountain size={14} />
          3D
        </button>
        <button
          type="button"
          onClick={() => setLayersOpen((v) => !v)}
          className="w-9 h-9 rounded-full bg-[var(--loa-surface)]/95 border border-[var(--loa-border)] shadow-lg flex items-center justify-center cursor-pointer"
          title="Capas y vistas"
        >
          <Layers size={15} />
        </button>
      </div>

      {/* Buscador desplegable */}
      {searchOpen && (
        <div className="absolute top-14 right-3 z-20 w-72 max-w-[calc(100%-24px)] loa-card p-2 shadow-xl flex gap-1.5">
          <input
            ref={searchRef}
            autoFocus
            placeholder="Buscar dirección..."
            className="flex-1 h-9 px-3 rounded-xl bg-[var(--loa-surface-muted)]/60 outline-none text-[12.5px]"
          />
          <button
            type="button"
            onClick={() => {
              navigator.geolocation?.getCurrentPosition((p) => {
                mapRef.current?.panTo({ lat: p.coords.latitude, lng: p.coords.longitude });
                mapRef.current?.setZoom(18);
              });
            }}
            className="w-9 h-9 rounded-xl border border-[var(--loa-border)] flex items-center justify-center cursor-pointer"
            title="GPS"
          >
            <Crosshair size={14} />
          </button>
        </div>
      )}

      {/* Menú de capas y tipo de mapa */}
      {layersOpen && (
        <div className="absolute top-14 right-3 z-20 w-56 loa-card p-3 shadow-xl space-y-2.5 text-[12px]">
          <div className="grid grid-cols-2 gap-1">
            {(
              [
                { id: 'roadmap', label: 'Mapa' },
                { id: 'hybrid', label: 'Satélite' },
                { id: 'terrain', label: 'Relieve' },
                { id: '3d', label: '3D Tilt' },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setViewType(v.id)}
                className={`py-1.5 rounded-lg font-semibold cursor-pointer ${
                  viewType === v.id ? 'bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)]' : 'bg-[var(--loa-surface-muted)]'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <div className="pt-2 border-t border-[var(--loa-border)] space-y-1.5">
            {[
              { label: `Clientes GPS (${data?.clients.length || 0})`, on: showClients, set: () => setShowClients((x) => !x) },
              { label: `Nodos (${data?.nodes.length || 0})`, on: showNodes, set: () => setShowNodes((x) => !x) },
              { label: `Líneas (${data?.lines.length || 0})`, on: showLines, set: () => setShowLines((x) => !x) },
              { label: `Áreas (${data?.areas.length || 0})`, on: showAreas, set: () => setShowAreas((x) => !x) },
            ].map((l) => (
              <button
                key={l.label}
                type="button"
                onClick={l.set}
                className="w-full flex items-center justify-between px-2 py-1 rounded-lg hover:bg-[var(--loa-surface-hover)] cursor-pointer"
              >
                <span>{l.label}</span>
                <span className={`w-2.5 h-2.5 rounded-full ${l.on ? 'bg-emerald-500' : 'bg-slate-300'}`} />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Badge altitud inferior izquierda */}
      <div className="absolute bottom-3 left-3 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--loa-surface)]/95 border border-[var(--loa-border)] shadow-lg text-[11.5px] font-semibold">
        <Mountain size={13} className="text-emerald-600" />
        <span>{elevationM !== null ? `${elevationM} m.s.n.m.` : 'Google Maps'}</span>
        {viewType === '3d' && (
          <button
            type="button"
            onClick={() => setViewType('hybrid')}
            className="ml-1 px-1.5 py-0.5 rounded bg-[var(--loa-surface-muted)] text-[10px] cursor-pointer"
          >
            2D
          </button>
        )}
      </div>

      {/* Barra inferior flotante para Línea / Área / Regla (Imagen 3) */}
      {(tool === 'line' || tool === 'area' || tool === 'ruler') && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center gap-2 px-3.5 py-2 rounded-2xl bg-[var(--loa-surface)]/95 backdrop-blur-md border border-[var(--loa-border)] shadow-xl text-[12px]">
          <span className="font-semibold">
            {tool === 'line' ? 'Línea FO:' : tool === 'area' ? 'Zona:' : 'Regla:'}
          </span>
          <span className="font-mono font-bold">
            {draftMeters >= 1000 ? `${(draftMeters / 1000).toFixed(2)} km` : `${Math.round(draftMeters)} m`}
          </span>
          <span className="text-[var(--loa-text-muted)]">({draftPoints.length} pt)</span>
          <button
            type="button"
            onClick={() => setDraftPoints((p) => p.slice(0, -1))}
            disabled={draftPoints.length === 0}
            className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg border border-[var(--loa-border)] cursor-pointer disabled:opacity-40"
          >
            <Undo2 size={12} /> Deshacer
          </button>
          <button
            type="button"
            onClick={() => setDraftPoints([])}
            disabled={draftPoints.length === 0}
            className="px-2.5 h-7 rounded-lg border border-[var(--loa-border)] text-rose-500 cursor-pointer disabled:opacity-40"
          >
            Limpiar
          </button>
          {tool === 'line' && draftPoints.length >= 2 && (
            <button
              type="button"
              onClick={() => setLineModalOpen(true)}
              className="px-3 h-7 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer inline-flex items-center gap-1"
            >
              <Check size={13} /> Guardar Conector
            </button>
          )}
          {tool === 'area' && draftPoints.length >= 3 && (
            <button
              type="button"
              onClick={() => setAreaModalOpen(true)}
              className="px-3 h-7 rounded-lg bg-blue-600 text-white font-semibold cursor-pointer inline-flex items-center gap-1"
            >
              <Check size={13} /> Guardar Zona
            </button>
          )}
        </div>
      )}

      {/* Drawer Biblioteca */}
      {libraryOpen && (
        <div className="absolute top-14 left-3 z-20 w-72 max-h-[70%] loa-card overflow-hidden flex flex-col shadow-xl">
          <div className="px-3.5 py-2.5 border-b border-[var(--loa-border)] flex items-center justify-between">
            <span className="text-[12.5px] font-semibold">Biblioteca ({libCount})</span>
            <button type="button" onClick={() => setLibraryOpen(false)} className="p-1 cursor-pointer"><X size={14} /></button>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-[var(--loa-border)] text-[12px]">
            {(data?.nodes || []).map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  mapRef.current?.panTo({ lat: n.lat, lng: n.lng });
                  mapRef.current?.setZoom(18);
                  setSelected({ kind: 'node', item: n });
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-[var(--loa-surface-hover)] flex items-center justify-between cursor-pointer"
              >
                <span className="truncate font-medium">{n.name}</span>
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: n.color }} />
              </button>
            ))}
            {(data?.lines || []).map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setSelected({ kind: 'line', item: l })}
                className="w-full px-3.5 py-2 text-left hover:bg-[var(--loa-surface-hover)] flex items-center justify-between cursor-pointer"
              >
                <span className="truncate">{l.name}</span>
                <span className="font-mono text-[10.5px] text-[var(--loa-text-muted)]">{l.distanceMeters}m</span>
              </button>
            ))}
            {(data?.areas || []).map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelected({ kind: 'area', item: a })}
                className="w-full px-3.5 py-2 text-left hover:bg-[var(--loa-surface-hover)] flex items-center justify-between cursor-pointer"
              >
                <span className="truncate">{a.name}</span>
                <span className="font-mono text-[10.5px] text-[var(--loa-text-muted)]">{a.surfaceAreaKm2}km²</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Panel elemento seleccionado */}
      {selected && (
        <div className="absolute bottom-14 right-3 z-20 w-72 loa-card p-3.5 shadow-xl space-y-2">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13.5px] font-semibold truncate">{selected.item.name}</p>
            <button type="button" onClick={() => setSelected(null)} className="p-1 cursor-pointer"><X size={14} /></button>
          </div>
          {selected.kind === 'node' && (
            <p className="text-[11px] font-mono text-[var(--loa-text-muted)]">
              {selected.item.lat.toFixed(6)}, {selected.item.lng.toFixed(6)}
              {selected.item.napSlots ? ` · ${selected.item.napSlots.filter((s) => s.name).length}/${selected.item.napThreads || 8} hilos` : ''}
            </p>
          )}
          {selected.kind === 'line' && (
            <p className="text-[11.5px] font-mono text-[var(--loa-text-muted)]">Distancia: {selected.item.distanceMeters} m</p>
          )}
          {selected.kind === 'area' && (
            <p className="text-[11.5px] font-mono text-[var(--loa-text-muted)]">Superficie: {selected.item.surfaceAreaKm2} km²</p>
          )}
          {selected.kind === 'client' && (
            <p className="text-[11.5px] text-[var(--loa-text-muted)]">{selected.item.address} · {selected.item.coords}</p>
          )}
          {selected.kind !== 'client' && (
            <button
              type="button"
              onClick={handleDeleteSelected}
              className="w-full h-8 rounded-lg bg-rose-500/12 text-rose-600 text-[12px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Trash2 size={13} /> Eliminar
            </button>
          )}
        </div>
      )}

      {/* MODAL: CREAR NUEVO PUNTO / NODO (Imagen 2) */}
      <AnimatePresence>
        {nodeModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] flex items-center justify-center p-3 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setNodeModalOpen(false)}
          >
            <motion.form
              onSubmit={handleSaveNode}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className={`w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden ${getModalStyleClass(design.modalStyle)}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 border-b border-[var(--loa-border)] flex items-center justify-between shrink-0">
                <h3 className="text-[15.5px] font-semibold">Crear Nuevo Punto / Nodo</h3>
                <button type="button" onClick={() => setNodeModalOpen(false)} className="p-1.5 rounded-lg cursor-pointer"><X size={16} /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-[var(--loa-text-muted)] mb-1">Nombre del punto / nodo *</label>
                  <input required value={nodeName} onChange={(e) => setNodeName(e.target.value)} placeholder="Ej: Caja NAP-04, Torre Central..." className="w-full h-10 px-3 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] outline-none text-[13px]" />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-[var(--loa-text-muted)] mb-1.5">Tipo de elemento</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {NODE_TYPE_CARDS.map((card) => {
                      const Icon = card.icon;
                      const active = nodeType === card.id;
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => {
                            setNodeType(card.id);
                            setNodeColor(card.color);
                          }}
                          className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                            active ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400' : 'border-[var(--loa-border)] bg-[var(--loa-surface)]'
                          }`}
                        >
                          <Icon size={16} />
                          <span className="text-[11px] font-semibold leading-tight">{card.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {nodeType === 'nap' && (
                  <div className="p-4 rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/30 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[12.5px] font-semibold">Distribución de Hilos NAP</p>
                        <p className="text-[11px] text-[var(--loa-text-muted)]">
                          {napSlots.filter((s) => s.name.trim()).length}/{napThreads} Hilos Ocupados
                        </p>
                      </div>
                      <div className="inline-flex p-0.5 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)]">
                        {([8, 16] as const).map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => {
                              setNapThreads(cnt);
                              setNapSlots((prev) =>
                                Array.from({ length: cnt }, (_, i) => prev[i] || { port: i + 1, name: '', address: '', phone: '', startDate: '', status: 'empty' }),
                              );
                            }}
                            className={`px-3 py-1 rounded-lg text-[11.5px] font-semibold cursor-pointer ${
                              napThreads === cnt ? 'bg-blue-600 text-white' : 'text-[var(--loa-text-muted)]'
                            }`}
                          >
                            {cnt} Hilos
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                      {napSlots.map((slot, idx) => (
                        <div key={slot.port} className="p-3 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] space-y-2">
                          <span className="text-[11px] font-bold">
                            Hilo #{slot.port} · {slot.name.trim() ? 'Ocupado' : 'Libre'}
                          </span>
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              value={slot.name}
                              onChange={(e) => setNapSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, name: e.target.value, status: e.target.value.trim() ? 'active' : 'empty' } : s)))}
                              placeholder="Nombre abonado"
                              className="h-8 px-2 rounded-lg border border-[var(--loa-border)] text-[11.5px] bg-transparent outline-none"
                            />
                            <input
                              value={slot.address}
                              onChange={(e) => setNapSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, address: e.target.value } : s)))}
                              placeholder="Dirección"
                              className="h-8 px-2 rounded-lg border border-[var(--loa-border)] text-[11.5px] bg-transparent outline-none"
                            />
                            <input
                              value={slot.phone}
                              onChange={(e) => setNapSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, phone: e.target.value } : s)))}
                              placeholder="Celular"
                              className="h-8 px-2 rounded-lg border border-[var(--loa-border)] text-[11.5px] bg-transparent outline-none"
                            />
                            <input
                              type="date"
                              value={slot.startDate}
                              onChange={(e) => setNapSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, startDate: e.target.value } : s)))}
                              className="h-8 px-2 rounded-lg border border-[var(--loa-border)] text-[11.5px] bg-transparent outline-none"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-[var(--loa-text-muted)] mb-1.5">Color del marcador</label>
                  <div className="flex flex-wrap gap-1.5">
                    {PALETTE.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNodeColor(c)}
                        className={`w-7 h-7 rounded-lg cursor-pointer ${nodeColor === c ? 'ring-2 ring-offset-2 ring-blue-500' : ''}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Latitud</label>
                    <input value={nodeLat} onChange={(e) => setNodeLat(e.target.value)} className="w-full h-9 px-3 rounded-xl border border-[var(--loa-border)] font-mono text-[12px]" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Longitud</label>
                    <input value={nodeLng} onChange={(e) => setNodeLng(e.target.value)} className="w-full h-9 px-3 rounded-xl border border-[var(--loa-border)] font-mono text-[12px]" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Capacidad / Puertos</label>
                    <input value={nodeCapacity} onChange={(e) => setNodeCapacity(e.target.value)} placeholder="Ej: 16 puertos (10 libres)" className="w-full h-9 px-3 rounded-xl border border-[var(--loa-border)] text-[12.5px]" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Dirección / Referencia</label>
                    <input value={nodeAddress} onChange={(e) => setNodeAddress(e.target.value)} placeholder="Ej: Av. Rivera Navarrete 450" className="w-full h-9 px-3 rounded-xl border border-[var(--loa-border)] text-[12.5px]" />
                  </div>
                </div>
                <textarea rows={2} value={nodeNotes} onChange={(e) => setNodeNotes(e.target.value)} placeholder="Notas técnicas..." className="w-full p-2.5 rounded-xl border border-[var(--loa-border)] text-[12.5px]" />
              </div>
              <div className="px-5 py-3 border-t border-[var(--loa-border)] flex justify-end gap-2 shrink-0">
                <button type="button" onClick={() => setNodeModalOpen(false)} className="px-4 h-9 rounded-xl border border-[var(--loa-border)] text-[12.5px] cursor-pointer">Cancelar</button>
                <button type="submit" disabled={saving} className={primaryBtn.className} style={primaryBtn.style}>Guardar Punto</button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL: GUARDAR CONECTOR / LÍNEA */}
      <AnimatePresence>
        {lineModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/50" onClick={() => setLineModalOpen(false)}>
            <motion.form onSubmit={handleSaveLine} initial={{ scale: 0.96 }} animate={{ scale: 1 }} className={`w-full max-w-md overflow-hidden ${getModalStyleClass(design.modalStyle)}`} onClick={(e) => e.stopPropagation()}>
              <div className="px-5 py-3.5 border-b border-[var(--loa-border)] flex items-center justify-between">
                <h3 className="text-[15px] font-semibold">Guardar Línea / Conector FO</h3>
                <button type="button" onClick={() => setLineModalOpen(false)} className="p-1 cursor-pointer"><X size={16} /></button>
              </div>
              <div className="p-5 space-y-3">
                <input required value={lineName} onChange={(e) => setLineName(e.target.value)} placeholder="Nombre de la línea *" className="w-full h-10 px-3 rounded-xl border border-[var(--loa-border)] text-[13px]" />
                <CustomSelect
                  value={lineType}
                  onChange={(v) => {
                    const lt = v as LineType;
                    setLineType(lt);
                    setLineColor(LINE_TYPES[lt].color);
                  }}
                  options={Object.entries(LINE_TYPES).map(([k, v]) => ({ value: k, label: v.label }))}
                />
                <input type="number" min={1} value={lineCores} onChange={(e) => setLineCores(e.target.value)} placeholder="Hilos / Cores" className="w-full h-10 px-3 rounded-xl border border-[var(--loa-border)] text-[13px]" />
                <div className="flex flex-wrap gap-1.5">
                  {PALETTE.map((c) => (
                    <button key={c} type="button" onClick={() => setLineColor(c)} className={`w-6 h-6 rounded-lg cursor-pointer ${lineColor === c ? 'ring-2 ring-offset-2 ring-blue-500' : ''}`} style={{ backgroundColor: c }} />
                  ))}
                </div>
                <textarea rows={2} value={lineNotes} onChange={(e) => setLineNotes(e.target.value)} placeholder="Notas técnicas..." className="w-full p-2.5 rounded-xl border border-[var(--loa-border)] text-[12.5px]" />
              </div>
              <div className="px-5 py-3 border-t border-[var(--loa-border)] flex justify-end gap-2">
                <button type="button" onClick={() => setLineModalOpen(false)} className="px-4 h-9 rounded-xl border border-[var(--loa-border)] text-[12.5px] cursor-pointer">Cancelar</button>
                <button type="submit" disabled={saving} className={primaryBtn.className} style={primaryBtn.style}>Guardar Conector</button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL: GUARDAR ZONA DE COBERTURA (Imagen 4) */}
      <AnimatePresence>
        {areaModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/50" onClick={() => setAreaModalOpen(false)}>
            <motion.form onSubmit={handleSaveArea} initial={{ scale: 0.96 }} animate={{ scale: 1 }} className={`w-full max-w-lg overflow-hidden ${getModalStyleClass(design.modalStyle)}`} onClick={(e) => e.stopPropagation()}>
              <div className="px-5 py-3.5 border-b border-[var(--loa-border)] flex items-center justify-between">
                <h3 className="text-[15.5px] font-semibold">Guardar Zona de Cobertura</h3>
                <button type="button" onClick={() => setAreaModalOpen(false)} className="p-1 cursor-pointer"><X size={16} /></button>
              </div>
              <div className="p-5 space-y-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[var(--loa-text-muted)] mb-1">Nombre de la zona *</label>
                  <input required value={areaName} onChange={(e) => setAreaName(e.target.value)} placeholder="Zona de Cobertura FTTH" className="w-full h-10 px-3 rounded-xl border border-[var(--loa-border)] text-[13px]" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[var(--loa-text-muted)] mb-1.5">Color de relleno & borde</label>
                  <div className="flex flex-wrap gap-1.5">
                    {PALETTE.map((c) => (
                      <button key={c} type="button" onClick={() => setAreaColor(c)} className={`w-7 h-7 rounded-lg cursor-pointer ${areaColor === c ? 'ring-2 ring-offset-2 ring-blue-500' : ''}`} style={{ backgroundColor: c }} />
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[var(--loa-text-muted)] mb-1">Opacidad (0.1 - 0.8)</label>
                    <input type="number" step="0.1" min="0.1" max="0.8" value={areaOpacity} onChange={(e) => setAreaOpacity(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[var(--loa-border)] text-[13px]" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[var(--loa-text-muted)] mb-1">Abonados proyectados</label>
                    <input type="number" min="0" value={areaTarget} onChange={(e) => setAreaTarget(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[var(--loa-border)] text-[13px]" />
                  </div>
                </div>
                <CustomSelect
                  value={areaStatus}
                  onChange={(v) => setAreaStatus(v as AreaStatus)}
                  options={[
                    { value: 'active', label: 'Activa' },
                    { value: 'expansion', label: 'Expansión' },
                    { value: 'planned', label: 'Planificada' },
                  ]}
                />
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[var(--loa-text-muted)] mb-1">Notas técnicas / sector</label>
                  <textarea rows={2} value={areaNotes} onChange={(e) => setAreaNotes(e.target.value)} placeholder="Detalles de factibilidad, sector, OLT de cabecera..." className="w-full p-2.5 rounded-xl border border-[var(--loa-border)] text-[12.5px]" />
                </div>
              </div>
              <div className="px-5 py-3 border-t border-[var(--loa-border)] flex justify-end gap-2">
                <button type="button" onClick={() => setAreaModalOpen(false)} className="px-4 h-9 rounded-xl border border-[var(--loa-border)] text-[12.5px] cursor-pointer">Cancelar</button>
                <button type="submit" disabled={saving} className={primaryBtn.className} style={primaryBtn.style}>Guardar Zona</button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

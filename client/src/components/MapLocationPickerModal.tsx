import { useEffect, useRef, useState, useCallback, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  MapPin,
  Search,
  Crosshair,
  X,
  Check,
  Loader2,
  Layers,
} from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import { apiRequest } from '../lib/api';

declare global {
  interface Window {
    L?: any;
    google?: any;
  }
}

export interface PickedLocation {
  lat: number;
  lng: number;
  coords: string;
  address: string;
  neighborhood: string;
  city: string;
}

interface MapLocationPickerModalProps {
  open: boolean;
  initialCoords?: string;
  initialAddress?: string;
  initialCity?: string;
  initialNeighborhood?: string;
  onClose: () => void;
  onConfirm: (loc: PickedLocation) => void;
}

const DEFAULT_LAT = -12.046374;
const DEFAULT_LNG = -77.042793;

const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';

let leafletPromise: Promise<any> | null = null;
const gmapsPromises = new Map<string, Promise<any>>();

function loadGoogleMaps(apiKey: string): Promise<any> {
  if (typeof window !== 'undefined' && window.google?.maps?.places) {
    return Promise.resolve(window.google.maps);
  }
  const existing = gmapsPromises.get(apiKey);
  if (existing) return existing;

  const p = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&language=es&region=PE&loading=async`;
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

function loadLeaflet(): Promise<any> {
  if (typeof window !== 'undefined' && window.L) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;

  leafletPromise = new Promise((resolve, reject) => {
    if (!document.querySelector(`link[href="${LEAFLET_CSS}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = LEAFLET_CSS;
      document.head.appendChild(link);
    }

    const existing = document.querySelector(`script[src="${LEAFLET_JS}"]`) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(window.L));
      existing.addEventListener('error', () => reject(new Error('No se pudo cargar el mapa')));
      return;
    }

    const script = document.createElement('script');
    script.src = LEAFLET_JS;
    script.async = true;
    script.onload = () => {
      if (window.L) resolve(window.L);
      else reject(new Error('Leaflet no está disponible'));
    };
    script.onerror = () => reject(new Error('No se pudo cargar el mapa'));
    document.head.appendChild(script);
  });

  return leafletPromise;
}

function parseCoords(raw?: string): { lat: number; lng: number } | null {
  if (!raw) return null;
  const match = raw.trim().match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

function extractGoogleAddressParts(components: any[], formatted?: string) {
  const find = (types: string[]) =>
    components.find((c) => types.some((t) => c.types?.includes(t)))?.long_name || '';

  const route = find(['route']);
  const streetNumber = find(['street_number']);
  const streetLine = [route, streetNumber].filter(Boolean).join(' ').trim();
  const address =
    streetLine || String(formatted || '').split(',').slice(0, 2).join(', ').trim();

  const neighborhood =
    find(['sublocality_level_1', 'sublocality', 'neighborhood', 'administrative_area_level_3']) || '';
  const city =
    find(['locality', 'administrative_area_level_2', 'administrative_area_level_1']) || '';

  return { address, neighborhood, city };
}

export function MapLocationPickerModal({
  open,
  initialCoords,
  initialAddress,
  initialCity,
  initialNeighborhood,
  onClose,
  onConfirm,
}: MapLocationPickerModalProps) {
  const { showToast, getButtonClasses } = useDesign();
  const primaryBtn = getButtonClasses();

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Refs for both engines
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const geocoderRef = useRef<any>(null);
  const autocompleteRef = useRef<any>(null);

  const [engine, setEngine] = useState<'google' | 'osm' | null>(null);
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState<string | null>(null);
  const [satellite, setSatellite] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [geolocating, setGeolocating] = useState(false);
  const [reversing, setReversing] = useState(false);

  const [lat, setLat] = useState(DEFAULT_LAT);
  const [lng, setLng] = useState(DEFAULT_LNG);
  const [address, setAddress] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');

  const reverseGeocode = useCallback(
    async (nextLat: number, nextLng: number, activeEngine: 'google' | 'osm') => {
      setReversing(true);
      try {
        if (activeEngine === 'google' && geocoderRef.current) {
          geocoderRef.current.geocode(
            { location: { lat: nextLat, lng: nextLng } },
            (results: any[], status: string) => {
              if (status === 'OK' && results?.[0]) {
                const parts = extractGoogleAddressParts(
                  results[0].address_components || [],
                  results[0].formatted_address,
                );
                if (parts.address) setAddress(parts.address);
                if (parts.neighborhood) setNeighborhood(parts.neighborhood);
                if (parts.city) setCity(parts.city);
              }
              setReversing(false);
            },
          );
          return;
        }

        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${nextLat}&lon=${nextLng}&accept-language=es`,
        );
        if (!res.ok) return;
        const data = await res.json();
        const addr = data?.address || {};
        const roadLine = [addr.road, addr.house_number].filter(Boolean).join(' ').trim();
        const fallbackDisplay = String(data?.display_name || '')
          .split(',')
          .slice(0, 2)
          .join(', ')
          .trim();
        const nextAddr = roadLine || fallbackDisplay;
        const nextNeighborhood =
          addr.suburb || addr.neighbourhood || addr.city_district || addr.quarter || '';
        const nextCity =
          addr.city || addr.town || addr.village || addr.county || addr.state || '';

        if (nextAddr) setAddress(nextAddr);
        if (nextNeighborhood) setNeighborhood(nextNeighborhood);
        if (nextCity) setCity(nextCity);
      } catch {
        // silent fallback
      } finally {
        if (activeEngine !== 'google') setReversing(false);
      }
    },
    [],
  );

  const updatePin = useCallback(
    (nextLat: number, nextLng: number, activeEngine: 'google' | 'osm', pan = true, doReverse = true) => {
      setLat(nextLat);
      setLng(nextLng);

      if (activeEngine === 'google') {
        markerRef.current?.setPosition({ lat: nextLat, lng: nextLng });
        if (pan && mapRef.current) {
          mapRef.current.panTo({ lat: nextLat, lng: nextLng });
          if ((mapRef.current.getZoom() || 0) < 17) mapRef.current.setZoom(17);
        }
      } else {
        markerRef.current?.setLatLng([nextLat, nextLng]);
        if (pan && mapRef.current) {
          mapRef.current.setView([nextLat, nextLng], Math.max(mapRef.current.getZoom() || 16, 16), {
            animate: true,
          });
        }
      }

      if (doReverse) {
        reverseGeocode(nextLat, nextLng, activeEngine);
      }
    },
    [reverseGeocode],
  );

  // Reset initial state on open
  useEffect(() => {
    if (!open) return;
    const parsed = parseCoords(initialCoords);
    setLat(parsed?.lat ?? DEFAULT_LAT);
    setLng(parsed?.lng ?? DEFAULT_LNG);
    setAddress(initialAddress || '');
    setNeighborhood(initialNeighborhood || '');
    setCity(initialCity || '');
    setSearchQuery([initialAddress, initialNeighborhood, initialCity].filter(Boolean).join(', '));
    setMapError(null);
    setEngine(null);
  }, [open, initialCoords, initialAddress, initialCity, initialNeighborhood]);

  // Mount Google Maps (if API key configured) or Leaflet fallback
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setMapLoading(true);

    const parsed = parseCoords(initialCoords);
    const startLat = parsed?.lat ?? DEFAULT_LAT;
    const startLng = parsed?.lng ?? DEFAULT_LNG;

    const mountOsm = async () => {
      const L = await loadLeaflet();
      if (cancelled || !mapContainerRef.current) return;

      if (mapRef.current?.remove) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      const map = L.map(mapContainerRef.current, {
        center: [startLat, startLng],
        zoom: parsed ? 17 : 13,
        zoomControl: true,
      });

      const tileUrl = satellite
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
      tileLayerRef.current = L.tileLayer(tileUrl, {
        maxZoom: 19,
        attribution: satellite ? 'Tiles © Esri' : '© OpenStreetMap',
      }).addTo(map);

      const pinIcon = L.divIcon({
        className: 'loa-map-pin-icon',
        html: `<div style="width:34px;height:34px;border-radius:9999px;background:#F08106;border:3px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-size:16px;">●</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      });

      const marker = L.marker([startLat, startLng], { draggable: true, icon: pinIcon }).addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        setLat(pos.lat);
        setLng(pos.lng);
        reverseGeocode(pos.lat, pos.lng, 'osm');
      });
      map.on('click', (e: any) => {
        const { lat: cLat, lng: cLng } = e.latlng;
        marker.setLatLng([cLat, cLng]);
        setLat(cLat);
        setLng(cLng);
        reverseGeocode(cLat, cLng, 'osm');
      });

      mapRef.current = map;
      markerRef.current = marker;
      setEngine('osm');
      setTimeout(() => map.invalidateSize(), 120);
      setMapLoading(false);
    };

    const init = async () => {
      try {
        const keyRes = await apiRequest<{ apiKey: string }>('/connections/google-maps-key').catch(
          () => ({ apiKey: '' }),
        );
        const apiKey = keyRes.apiKey?.trim() || '';

        if (apiKey) {
          try {
            const gmaps = await loadGoogleMaps(apiKey);
            if (cancelled || !mapContainerRef.current) return;

            const map = new gmaps.Map(mapContainerRef.current, {
              center: { lat: startLat, lng: startLng },
              zoom: parsed ? 17 : 13,
              mapTypeId: satellite ? 'hybrid' : 'roadmap',
              streetViewControl: false,
              mapTypeControl: false,
              fullscreenControl: false,
            });

            const marker = new gmaps.Marker({
              position: { lat: startLat, lng: startLng },
              map,
              draggable: true,
              animation: gmaps.Animation.DROP,
            });

            const geocoder = new gmaps.Geocoder();
            geocoderRef.current = geocoder;

            marker.addListener('dragend', () => {
              const pos = marker.getPosition();
              if (!pos) return;
              const nLat = pos.lat();
              const nLng = pos.lng();
              setLat(nLat);
              setLng(nLng);
              reverseGeocode(nLat, nLng, 'google');
            });

            map.addListener('click', (e: any) => {
              if (!e.latLng) return;
              const nLat = e.latLng.lat();
              const nLng = e.latLng.lng();
              marker.setPosition({ lat: nLat, lng: nLng });
              setLat(nLat);
              setLng(nLng);
              reverseGeocode(nLat, nLng, 'google');
            });

            if (searchInputRef.current && gmaps.places?.Autocomplete) {
              const ac = new gmaps.places.Autocomplete(searchInputRef.current, {
                componentRestrictions: { country: 'pe' },
                fields: ['geometry', 'address_components', 'formatted_address', 'name'],
              });
              ac.addListener('place_changed', () => {
                const place = ac.getPlace();
                const loc = place?.geometry?.location;
                if (!loc) return;
                const nLat = loc.lat();
                const nLng = loc.lng();
                marker.setPosition({ lat: nLat, lng: nLng });
                map.panTo({ lat: nLat, lng: nLng });
                map.setZoom(18);
                setLat(nLat);
                setLng(nLng);
                const parts = extractGoogleAddressParts(
                  place.address_components || [],
                  place.formatted_address || place.name,
                );
                if (parts.address) setAddress(parts.address);
                if (parts.neighborhood) setNeighborhood(parts.neighborhood);
                if (parts.city) setCity(parts.city);
                setSearchQuery(place.formatted_address || place.name || '');
              });
              autocompleteRef.current = ac;
            }

            mapRef.current = map;
            markerRef.current = marker;
            setEngine('google');
            setMapLoading(false);
            return;
          } catch {
            // Fallback to OSM if Google Maps JS fails to load
          }
        }

        await mountOsm();
      } catch (err) {
        if (!cancelled) {
          setMapError(err instanceof Error ? err.message : 'No se pudo inicializar el mapa.');
          setMapLoading(false);
        }
      }
    };

    init();

    return () => {
      cancelled = true;
      if (autocompleteRef.current && window.google?.maps?.event) {
        window.google.maps.event.clearInstanceListeners(autocompleteRef.current);
        autocompleteRef.current = null;
      }
      if (engine === 'osm' && mapRef.current?.remove) {
        mapRef.current.remove();
      }
      mapRef.current = null;
      markerRef.current = null;
      tileLayerRef.current = null;
      geocoderRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Switch Roadmap / Satellite
  useEffect(() => {
    if (!mapRef.current) return;
    if (engine === 'google') {
      mapRef.current.setMapTypeId(satellite ? 'hybrid' : 'roadmap');
      return;
    }
    if (engine === 'osm' && window.L) {
      if (tileLayerRef.current) {
        mapRef.current.removeLayer(tileLayerRef.current);
      }
      const tileUrl = satellite
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
      tileLayerRef.current = window.L.tileLayer(tileUrl, {
        maxZoom: 19,
        attribution: satellite ? 'Tiles © Esri' : '© OpenStreetMap',
      }).addTo(mapRef.current);
    }
  }, [satellite, engine]);

  const handleSearch = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const q = searchQuery.trim();
    if (!q || !engine) return;

    const directCoords = parseCoords(q);
    if (directCoords) {
      updatePin(directCoords.lat, directCoords.lng, engine, true, true);
      return;
    }

    setSearching(true);
    try {
      if (engine === 'google' && geocoderRef.current) {
        geocoderRef.current.geocode(
          { address: q, componentRestrictions: { country: 'PE' } },
          (results: any[], status: string) => {
            setSearching(false);
            if (status === 'OK' && results?.[0]?.geometry?.location) {
              const loc = results[0].geometry.location;
              updatePin(loc.lat(), loc.lng(), 'google', true, false);
              const parts = extractGoogleAddressParts(
                results[0].address_components || [],
                results[0].formatted_address,
              );
              if (parts.address) setAddress(parts.address);
              if (parts.neighborhood) setNeighborhood(parts.neighborhood);
              if (parts.city) setCity(parts.city);
            } else {
              showToast('No se encontró esa dirección. Prueba moviendo el pin en el mapa.', 'warning');
            }
          },
        );
        return;
      }

      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=pe&accept-language=es&q=${encodeURIComponent(q)}`,
      );
      let list = res.ok ? await res.json() : [];
      if (!Array.isArray(list) || list.length === 0) {
        const globalRes = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=es&q=${encodeURIComponent(q)}`,
        );
        list = globalRes.ok ? await globalRes.json() : [];
      }
      if (!Array.isArray(list) || list.length === 0) {
        showToast('No se encontró esa dirección. Prueba moviendo el pin en el mapa.', 'warning');
        return;
      }
      updatePin(Number(list[0].lat), Number(list[0].lon), 'osm', true, true);
    } catch {
      showToast('No se pudo buscar la dirección en este momento.', 'error');
    } finally {
      if (engine !== 'google') setSearching(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation || !engine) {
      showToast('Tu navegador no soporta geolocalización.', 'warning');
      return;
    }
    setGeolocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        updatePin(pos.coords.latitude, pos.coords.longitude, engine, true, true);
        setGeolocating(false);
      },
      () => {
        showToast('No se pudo obtener tu ubicación actual.', 'warning');
        setGeolocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const coordsText = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;

  const handleConfirm = () => {
    onConfirm({
      lat,
      lng,
      coords: coordsText,
      address: address.trim(),
      neighborhood: neighborhood.trim(),
      city: city.trim(),
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[110] flex items-center justify-center p-2.5 sm:p-5 bg-black/55 backdrop-blur-[3px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="w-full max-w-3xl max-h-[92dvh] rounded-2xl sm:rounded-[24px] bg-[var(--loa-bg)] border border-[var(--loa-border)] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-4 sm:px-5 py-3.5 bg-[var(--loa-surface)] border-b border-[var(--loa-border)] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <MapPin size={18} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[15px] font-semibold text-[var(--loa-text)] truncate">
                      Seleccionar ubicación en mapa
                    </h3>
                    {engine && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                          engine === 'google'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                            : 'bg-[var(--loa-surface-muted)] text-[var(--loa-text-muted)]'
                        }`}
                      >
                        {engine === 'google' ? 'Google Maps' : 'Mapa estándar'}
                      </span>
                    )}
                  </div>
                  <p className="text-[11.5px] text-[var(--loa-text-muted)] truncate">
                    Busca la dirección o haz clic / arrastra el pin para fijar el punto exacto
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer shrink-0"
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>

            {/* Buscador + acciones */}
            <form
              onSubmit={handleSearch}
              className="px-4 sm:px-5 py-3 bg-[var(--loa-surface-muted)]/40 border-b border-[var(--loa-border)] flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0"
            >
              <div className="relative flex-1 min-w-[200px]">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)] pointer-events-none"
                />
                <input
                  ref={searchInputRef}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Escribe dirección o coordenadas (ej: Av. Larco 123, Miraflores)"
                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13px] text-[var(--loa-text)]"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="shrink-0 h-10 px-3.5 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-semibold text-[var(--loa-text)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {searching ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                Buscar
              </button>
              <button
                type="button"
                onClick={handleUseGps}
                disabled={geolocating}
                title="Usar mi ubicación GPS actual"
                className="shrink-0 h-10 px-3 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium text-[var(--loa-text)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {geolocating ? <Loader2 size={14} className="animate-spin" /> : <Crosshair size={14} />}
                <span className="hidden sm:inline">GPS</span>
              </button>
              <button
                type="button"
                onClick={() => setSatellite((s) => !s)}
                title="Alternar vista Mapa / Satélite"
                className={`shrink-0 h-10 px-3 rounded-xl border text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                  satellite
                    ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)]'
                    : 'bg-[var(--loa-surface)] border-[var(--loa-border)] text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)]'
                }`}
              >
                <Layers size={14} />
                <span className="hidden sm:inline">{satellite ? 'Satélite' : 'Mapa'}</span>
              </button>
            </form>

            {/* Contenedor del mapa */}
            <div className="relative h-[300px] sm:h-[360px] w-full bg-[var(--loa-surface-muted)] shrink-0">
              <div ref={mapContainerRef} className="w-full h-full z-0" />
              {mapLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[var(--loa-surface)]/80 z-10">
                  <Loader2 size={24} className="animate-spin text-[var(--loa-text-muted)]" />
                  <span className="text-[12.5px] text-[var(--loa-text-muted)]">Cargando mapa...</span>
                </div>
              )}
              {mapError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center bg-[var(--loa-surface)] z-10">
                  <MapPin size={26} className="text-rose-500" />
                  <p className="text-[13px] font-medium text-[var(--loa-text)]">{mapError}</p>
                </div>
              )}
            </div>

            {/* Datos detectados */}
            <div className="p-4 sm:px-5 bg-[var(--loa-surface)] border-t border-[var(--loa-border)] space-y-3 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[var(--loa-text-muted)] mb-1">
                    Dirección detectada {reversing ? '(actualizando...)' : ''}
                  </label>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Av. / Jr. / Calle / Mz. / Lt."
                    className="w-full h-9 px-3 rounded-xl bg-[var(--loa-surface-muted)]/50 border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[12.5px] text-[var(--loa-text)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--loa-text-muted)] mb-1">
                    Coordenadas GPS
                  </label>
                  <input
                    readOnly
                    value={coordsText}
                    className="w-full h-9 px-3 rounded-xl bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] font-mono text-[12px] text-[var(--loa-text)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--loa-text-muted)] mb-1">
                    Distrito / Barrio
                  </label>
                  <input
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    placeholder="Distrito"
                    className="w-full h-9 px-3 rounded-xl bg-[var(--loa-surface-muted)]/50 border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[12.5px] text-[var(--loa-text)]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[var(--loa-text-muted)] mb-1">
                    Ciudad / Provincia
                  </label>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Ciudad"
                    className="w-full h-9 px-3 rounded-xl bg-[var(--loa-surface-muted)]/50 border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[12.5px] text-[var(--loa-text)]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--loa-border)]">
                <span className="text-[11px] text-[var(--loa-text-muted)]">
                  {engine === 'google'
                    ? 'Autocompletado y geocodificación con Google Maps API'
                    : 'Configura Google Maps en Configuración → Conexiones API para autocompletado exacto.'}
                </span>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 h-9 rounded-xl border border-[var(--loa-border)] text-[12.5px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirm}
                    className={primaryBtn.className}
                    style={primaryBtn.style}
                  >
                    <Check size={14} />
                    Confirmar ubicación
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

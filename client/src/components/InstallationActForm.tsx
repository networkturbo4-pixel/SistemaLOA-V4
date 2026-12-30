import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  QrCode,
  Search,
  MapPin,
  Crosshair,
  Plus,
  Trash2,
  Image as ImageIcon,
  Briefcase,
  Wrench,
  User as UserIcon,
  Loader2,
  ScanLine,
} from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { compressImageFile } from '../lib/imageCompress';
import type {
  BackpackEntry,
  BackpackResponse,
  EquipmentEntry,
  EvidenceEntry,
  FacturaloLookupResult,
  InstallationActItem,
  MaterialEntry,
  ServiceItem,
  User,
} from '../types';
import { CustomSelect } from './CustomSelect';
import { DatePicker } from './DatePicker';
import { TimePicker } from './TimePicker';
import { GlobalCheckbox } from './GlobalCheckbox';
import { SignaturePad } from './SignaturePad';

export function createEmptyInstallationAct(): Omit<InstallationActItem, 'id'> {
  const today = new Date().toISOString().slice(0, 10);
  return {
    clientId: null,
    assignedTechId: '',
    responsibleTechId: '',
    serviceId: '',
    clientName: '',
    clientDoc: '',
    qrLabel: '',
    installAddress: '',
    district: '',
    reference: '',
    whatsappPrimary: '',
    phoneAlt: '',
    gpsCoords: '',
    saveAsNewClient: false,

    nodeCluster: '',
    napBox: '',
    port: '',
    powerDbm: '',
    spliceAttenuation: '',
    dropMeters: '',
    sealLabel: '',

    installDate: today,
    startTime: '',
    endTime: '',
    actType: 'Instalación',
    finalStatus: 'En Proceso',
    wifiSsid: '',
    wifiPassword: '',
    speedDl: '',
    speedUl: '',
    tvCount: 0,
    splitters: '',
    signalLow: '',
    vlanPppoe: '',

    equipments: [],
    materials: [],
    evidences: [],
    notes: '',

    clientSignature: '',
    clientSignerName: '',
    techSignature: '',
  };
}

interface InstallationActFormProps {
  value: Omit<InstallationActItem, 'id'>;
  onChange: (next: Omit<InstallationActItem, 'id'>) => void;
  services: ServiceItem[];
  users: User[];
  compact?: boolean;
  hideSaveClientToggle?: boolean;
}

const EVIDENCE_TAGS = ['Fachada', 'Power Meter', 'ONT / MAC', 'Test Velocidad'];
const EVIDENCE_OPTIONS = [
  'Foto Router / ONT (MAC)',
  'Foto Fachada del Domicilio',
  'Foto Power Meter / Potencia',
  'Foto Test de Velocidad',
  'Foto Precinto / NAP',
  'Otra Evidencia',
];

function SectionBadge({ num }: { num: string }) {
  return (
    <span className="w-7 h-7 rounded-full bg-rose-500/10 text-rose-500 border border-rose-500/20 text-[12px] font-bold flex items-center justify-center shrink-0">
      {num}
    </span>
  );
}

export function InstallationActForm({
  value,
  onChange,
  services,
  users,
  compact = false,
  hideSaveClientToggle = false,
}: InstallationActFormProps) {
  const { showToast } = useDesign();
  const { user: currentUser } = useAuth();
  const [lookingUp, setLookingUp] = useState(false);
  const [geolocating, setGeolocating] = useState(false);
  const [selectedEvidenceType, setSelectedEvidenceType] = useState('Foto Router / ONT (MAC)');
  const [backpackItems, setBackpackItems] = useState<BackpackEntry[]>([]);
  const [loadingBackpack, setLoadingBackpack] = useState(false);
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const techUserId = value.assignedTechId || value.responsibleTechId || users[0]?.id || '';

  const loadTechBackpack = useCallback(async () => {
    setLoadingBackpack(true);
    try {
      const isSelf = !techUserId || techUserId === currentUser?.id;
      if (isSelf) {
        const selfRes = await apiRequest<{ backpacks?: BackpackResponse['backpacks'] }>(
          '/inventory/my-backpack',
        );
        setBackpackItems(selfRes.backpacks?.[0]?.items || []);
      } else {
        const res = await apiRequest<BackpackResponse>(
          `/inventory/backpack?userId=${encodeURIComponent(techUserId)}`,
        );
        setBackpackItems(res.backpacks?.[0]?.items || []);
      }
    } catch {
      try {
        const selfRes = await apiRequest<{ backpacks?: BackpackResponse['backpacks'] }>(
          '/inventory/my-backpack',
        );
        setBackpackItems(selfRes.backpacks?.[0]?.items || []);
      } catch {
        setBackpackItems([]);
      }
    } finally {
      setLoadingBackpack(false);
    }
  }, [techUserId, currentUser?.id]);

  useEffect(() => {
    loadTechBackpack();
  }, [loadTechBackpack]);

  useEffect(() => {
    const es = new EventSource('/api/inventory/backpack/stream', { withCredentials: true });
    const onUpdated = () => loadTechBackpack();
    es.addEventListener('backpack-updated', onUpdated);
    return () => {
      es.removeEventListener('backpack-updated', onUpdated);
      es.close();
    };
  }, [loadTechBackpack]);

  const backpackEquipments = backpackItems.filter((i) => i.productType === 'SIMPLE');
  const backpackMaterials = backpackItems.filter((i) => i.productType === 'BULK' || i.productType === 'EPP');

  const addEquipmentFromBackpack = (item: BackpackEntry) => {
    const entry: EquipmentEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productId: item.productId,
      code: item.code,
      type: item.category || 'Equipo',
      brand: '',
      model: item.name,
      serial: item.serialMac || item.barcode || '',
      mac: '',
      action: 'Instalado',
    };
    patch({ equipments: [...(value.equipments || []), entry] });
    showToast(`${item.name} agregado al acta`, 'success');
  };

  const addMaterialFromBackpack = (item: BackpackEntry) => {
    const entry: MaterialEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productId: item.productId,
      code: item.code,
      name: item.variantName ? `${item.name} (${item.variantName})` : item.name,
      qty: 1,
      unit: item.unit.toLowerCase().includes('metro') ? 'm' : 'und',
    };
    patch({ materials: [...(value.materials || []), entry] });
    showToast(`${item.name} agregado al acta`, 'success');
  };

  const patch = (partial: Partial<Omit<InstallationActItem, 'id'>>) => {
    onChange({ ...value, ...partial });
  };

  const cardCls = `rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface)] ${
    compact ? 'p-3.5 space-y-3' : 'p-4 sm:p-5 space-y-4'
  }`;
  const inputCls = `w-full ${
    compact ? 'px-3 py-2 text-[12.5px]' : 'px-3.5 py-2.5 text-[13.5px]'
  } rounded-xl bg-[var(--loa-surface-muted)]/55 border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[var(--loa-text)] transition-colors`;
  const labelCls = `block ${compact ? 'text-[11px]' : 'text-[12px]'} font-semibold text-[var(--loa-text)] mb-1`;
  const pillBtnCls =
    'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[11.5px] font-medium text-[var(--loa-text)] transition-colors cursor-pointer whitespace-nowrap';

  const techOptions = [
    { value: '', label: 'Seleccionar técnico...' },
    ...users.map((u) => ({ value: u.id, label: u.name })),
  ];

  const serviceOptions = [
    { value: '', label: 'Sin plan' },
    ...services.map((s) => ({
      value: s.id,
      label: `${s.name} (${s.downloadSpeed}/${s.uploadSpeed} Mbps)`,
    })),
  ];

  const handleServiceSelect = (serviceId: string) => {
    const svc = services.find((s) => s.id === serviceId);
    patch({
      serviceId,
      speedDl: svc ? String(svc.downloadSpeed || '') : value.speedDl,
      speedUl: svc ? String(svc.uploadSpeed || '') : value.speedUl,
    });
  };

  const handleFacturaloLookup = async () => {
    const doc = (value.clientDoc || value.clientName).replace(/\D/g, '');
    if (doc.length !== 8 && doc.length !== 11) {
      showToast('Ingresa un DNI (8 dígitos) o RUC (11 dígitos) en el campo para consultar.', 'warning');
      return;
    }
    setLookingUp(true);
    try {
      const res = await apiRequest<FacturaloLookupResult>(`/facturalo/lookup?doc=${doc}`);
      patch({
        clientName: res.name || value.clientName,
        clientDoc: res.docNumber,
        installAddress: res.address || res.fullAddress || value.installAddress,
        district: res.neighborhood || res.district || value.district,
        clientSignerName: res.name || value.clientSignerName,
      });
      showToast(`${res.docType} encontrado y autocompletado`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo consultar Facturalo.pe', 'error');
    } finally {
      setLookingUp(false);
    }
  };

  const handleGenerateQr = () => {
    const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
    const docPart = value.clientDoc ? value.clientDoc.slice(-4) : 'FTTH';
    patch({ qrLabel: `LOA-${docPart}-${suffix}` });
    showToast('Código QR generado', 'success');
  };

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      showToast('Tu navegador no soporta geolocalización.', 'warning');
      return;
    }
    setGeolocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
        patch({ gpsCoords: coords });
        setGeolocating(false);
        showToast('Coordenadas GPS capturadas', 'success');
      },
      () => {
        setGeolocating(false);
        showToast('No se pudo obtener la ubicación GPS. Verifica los permisos.', 'error');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const setNowTime = (field: 'startTime' | 'endTime') => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    patch({ [field]: `${hh}:${mm}` });
  };

  const addEquipment = () => {
    const entry: EquipmentEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'ONT / Router',
      brand: '',
      model: '',
      serial: '',
      mac: '',
      action: 'Instalado',
    };
    patch({ equipments: [...(value.equipments || []), entry] });
  };

  const updateEquipment = (id: string, upd: Partial<EquipmentEntry>) => {
    patch({
      equipments: (value.equipments || []).map((eq) => (eq.id === id ? { ...eq, ...upd } : eq)),
    });
  };

  const removeEquipment = (id: string) => {
    patch({ equipments: (value.equipments || []).filter((eq) => eq.id !== id) });
  };

  const addMaterial = () => {
    const entry: MaterialEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: '',
      qty: 1,
      unit: 'm',
    };
    patch({ materials: [...(value.materials || []), entry] });
  };

  const updateMaterial = (id: string, upd: Partial<MaterialEntry>) => {
    patch({
      materials: (value.materials || []).map((m) => (m.id === id ? { ...m, ...upd } : m)),
    });
  };

  const removeMaterial = (id: string) => {
    patch({ materials: (value.materials || []).filter((m) => m.id !== id) });
  };

  const handleEvidenceFile = (files: FileList | null, tagOverride?: string) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach(async (file) => {
      if (!file.type.startsWith('image/')) return;
      if (file.size > 10 * 1024 * 1024) {
        showToast('Cada imagen debe pesar menos de 10 MB.', 'warning');
        return;
      }
      try {
        const dataUrl = await compressImageFile(file, 1280, 0.72);
        const entry: EvidenceEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          tag: tagOverride || selectedEvidenceType,
          label: file.name,
          dataUrl,
        };
        onChange({ ...value, evidences: [...(value.evidences || []), entry] });
      } catch {
        showToast('No se pudo procesar la imagen seleccionada.', 'error');
      }
    });
  };

  const removeEvidence = (id: string) => {
    patch({ evidences: (value.evidences || []).filter((ev) => ev.id !== id) });
  };

  return (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      {/* 01 DATOS DEL CLIENTE */}
      <div className={cardCls}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <SectionBadge num="01" />
            <div className="min-w-0">
              <h4 className={`${compact ? 'text-[13.5px]' : 'text-[15px]'} font-semibold text-[var(--loa-text)]`}>
                Datos del cliente
              </h4>
              <p className="text-[11.5px] text-[var(--loa-text-muted)]">
                Busca, consulta RENIEC/SUNAT o ingresa el titular y su ubicación
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => showToast('Ingresa el DNI/RUC y pulsa Sunat / Reniec para autocompletar.', 'info')}
            className={pillBtnCls}
          >
            <Camera size={13} />
            Escanear DNI
          </button>
        </div>

        {/* Box Asignar Técnico */}
        <div className="p-3 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/35 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-[12.5px] font-semibold text-[var(--loa-text)] flex items-center gap-1.5">
              <UserIcon size={13} className="text-rose-500" />
              Asignar Técnico
            </p>
            <p className="text-[11px] text-[var(--loa-text-muted)]">
              El técnico asignado verá esta orden en su apartado y podrá precargarla al crear una nueva acta.
            </p>
          </div>
          <div className="w-full sm:w-[220px] shrink-0">
            <CustomSelect
              value={value.assignedTechId || ''}
              onChange={(val) => patch({ assignedTechId: val })}
              options={techOptions}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-7">
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-[11.5px] font-semibold text-[var(--loa-text)]">
                Cliente (Buscar, Nombre Completo o DNI / RUC) *
              </label>
              <button
                type="button"
                onClick={handleFacturaloLookup}
                disabled={lookingUp}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[11px] font-medium text-[var(--loa-text)] cursor-pointer"
              >
                {lookingUp ? <Loader2 size={11} className="animate-spin" /> : <Search size={11} />}
                Sunat / Reniec
              </button>
            </div>
            <div className="relative">
              <UserIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)]" />
              <input
                value={value.clientName}
                onChange={(e) => patch({ clientName: e.target.value })}
                placeholder="Escribe nombre, DNI (8) o RUC (11)..."
                className={`${inputCls} pl-8`}
              />
            </div>
          </div>

          <div className="md:col-span-5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-[11.5px] font-semibold text-[var(--loa-text)]">Rotulado (QR)</label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => showToast('Escáner QR disponible desde cámara móvil.', 'info')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[var(--loa-border)] text-[10.5px] font-medium text-[var(--loa-text)] cursor-pointer hover:bg-[var(--loa-surface-hover)]"
                >
                  <ScanLine size={10} />
                  Escanear
                </button>
                <button
                  type="button"
                  onClick={handleGenerateQr}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[var(--loa-border)] text-[10.5px] font-medium text-[var(--loa-text)] cursor-pointer hover:bg-[var(--loa-surface-hover)]"
                >
                  <QrCode size={10} />
                  Generar
                </button>
              </div>
            </div>
            <input
              value={value.qrLabel}
              onChange={(e) => patch({ qrLabel: e.target.value })}
              placeholder="Código de rotulado / etiqueta"
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-8">
            <label className={labelCls}>Dirección de Instalación</label>
            <input
              value={value.installAddress}
              onChange={(e) => patch({ installAddress: e.target.value })}
              placeholder="Av. / Jr. / Calle / Mz. / Lt."
              className={inputCls}
            />
          </div>
          <div className="md:col-span-4">
            <label className={labelCls}>Distrito</label>
            <input
              value={value.district}
              onChange={(e) => patch({ district: e.target.value })}
              placeholder="Distrito / Zona"
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Referencia</label>
            <input
              value={value.reference}
              onChange={(e) => patch({ reference: e.target.value })}
              placeholder="Referencia de ubicación"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>WhatsApp Principal</label>
            <input
              value={value.whatsappPrimary}
              onChange={(e) => patch({ whatsappPrimary: e.target.value })}
              placeholder="Ej: 987654321"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Celular Alternativo</label>
            <input
              value={value.phoneAlt}
              onChange={(e) => patch({ phoneAlt: e.target.value })}
              placeholder="Teléfono secundario"
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
            <label className="text-[11.5px] font-semibold text-[var(--loa-text)]">Ubicación GPS</label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => showToast('Sugerencia de NAP cercana próximamente desde Mapas FTTH.', 'info')}
                className={pillBtnCls}
              >
                <MapPin size={12} />
                Sugerir NAP cercana
              </button>
              <button
                type="button"
                onClick={handleGeolocate}
                disabled={geolocating}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] text-[11.5px] font-medium cursor-pointer"
              >
                {geolocating ? <Loader2 size={12} className="animate-spin" /> : <Crosshair size={12} />}
                Geolocalizar
              </button>
            </div>
          </div>
          <div className="relative">
            <MapPin size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)]" />
            <input
              value={value.gpsCoords}
              onChange={(e) => patch({ gpsCoords: e.target.value })}
              placeholder="Pulsa Geolocalizar o pega coordenadas (ej: -12.046374, -77.042793)"
              className={`${inputCls} pl-8 font-mono`}
            />
          </div>
        </div>

        {!hideSaveClientToggle && (
          <div className="pt-1 flex items-center gap-2.5">
            <GlobalCheckbox
              checked={Boolean(value.saveAsNewClient)}
              onChange={(checked) => patch({ saveAsNewClient: checked })}
            />
            <span className="text-[12.5px] font-medium text-[var(--loa-text)]">
              Guardar también como cliente nuevo en el módulo de Clientes (si no existe)
            </span>
          </div>
        )}
      </div>

      {/* 02 PLANTA EXTERNA */}
      <div className={cardCls}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <SectionBadge num="02" />
            <h4 className={`${compact ? 'text-[13.5px]' : 'text-[15px]'} font-semibold text-[var(--loa-text)]`}>
              Planta externa
            </h4>
          </div>
          <button
            type="button"
            onClick={() => showToast('Módulo de Mapas FTTH se integrará próximamente.', 'info')}
            className={pillBtnCls}
          >
            <MapPin size={12} />
            Buscar NAP en Mapas FTTH
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Nodo/Cluster</label>
            <input
              value={value.nodeCluster}
              onChange={(e) => patch({ nodeCluster: e.target.value })}
              placeholder="Ej: NODO-SUR-01"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>NAP/Caja</label>
            <input
              value={value.napBox}
              onChange={(e) => patch({ napBox: e.target.value })}
              placeholder="Ej: NAP-04"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Puerto</label>
            <input
              value={value.port}
              onChange={(e) => patch({ port: e.target.value })}
              placeholder="Ej: Puerto 3"
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className={labelCls}>Potencia (dBm)</label>
            <input
              value={value.powerDbm}
              onChange={(e) => patch({ powerDbm: e.target.value })}
              placeholder="ej. -21.5"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Atenuación Empalme</label>
            <input
              value={value.spliceAttenuation}
              onChange={(e) => patch({ spliceAttenuation: e.target.value })}
              placeholder="Ej: 0.05"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Metros Drop</label>
            <input
              value={value.dropMeters}
              onChange={(e) => patch({ dropMeters: e.target.value })}
              placeholder="Ej: 85 m"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Precinto / Etiqueta</label>
            <input
              value={value.sealLabel}
              onChange={(e) => patch({ sealLabel: e.target.value })}
              placeholder="Código precinto"
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* 03 DETALLES DEL SERVICIO */}
      <div className={cardCls}>
        <div className="flex items-center gap-2.5">
          <SectionBadge num="03" />
          <h4 className={`${compact ? 'text-[13.5px]' : 'text-[15px]'} font-semibold text-[var(--loa-text)]`}>
            Detalles del servicio
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Fecha</label>
            <DatePicker
              value={value.installDate || ''}
              onChange={(val) => patch({ installDate: val })}
              placeholder="Seleccionar fecha"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11.5px] font-semibold text-[var(--loa-text)]">Hora Inicio</label>
              <button
                type="button"
                onClick={() => setNowTime('startTime')}
                className="text-[11px] font-semibold text-[var(--loa-accent)] hover:underline cursor-pointer"
              >
                Ahora
              </button>
            </div>
            <TimePicker
              value={value.startTime}
              onChange={(val) => patch({ startTime: val })}
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11.5px] font-semibold text-[var(--loa-text)]">Hora Fin</label>
              <button
                type="button"
                onClick={() => setNowTime('endTime')}
                className="text-[11px] font-semibold text-[var(--loa-accent)] hover:underline cursor-pointer"
              >
                Ahora
              </button>
            </div>
            <TimePicker
              value={value.endTime}
              onChange={(val) => patch({ endTime: val })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Tipo</label>
            <CustomSelect
              value={value.actType}
              onChange={(val) => patch({ actType: val })}
              options={[
                { value: 'Instalación', label: 'Instalación' },
                { value: 'Migración', label: 'Migración' },
                { value: 'Soporte Técnico', label: 'Soporte Técnico' },
                { value: 'Reconexión', label: 'Reconexión' },
                { value: 'Retiro', label: 'Retiro' },
              ]}
            />
          </div>
          <div>
            <label className={labelCls}>Estado Final</label>
            <CustomSelect
              value={value.finalStatus}
              onChange={(val) => patch({ finalStatus: val })}
              options={[
                { value: 'En Proceso', label: 'En Proceso' },
                { value: 'Completada', label: 'Completada' },
                { value: 'Pendiente', label: 'Pendiente' },
                { value: 'Observada', label: 'Observada' },
                { value: 'Cancelada', label: 'Cancelada' },
              ]}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Servicio Contratado (Autocompleta Velocidades)</label>
            <CustomSelect
              value={value.serviceId || ''}
              onChange={handleServiceSelect}
              options={serviceOptions}
            />
          </div>
          <div>
            <label className={labelCls}>Técnico Responsable (Carga Mochila)</label>
            <CustomSelect
              value={value.responsibleTechId || ''}
              onChange={(val) => patch({ responsibleTechId: val })}
              options={techOptions}
            />
          </div>
        </div>

        <div className="pt-2 border-t border-[var(--loa-border)] space-y-3">
          <p className="text-[12px] font-semibold text-[var(--loa-text)]">Configuración Red / TV</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11.5px] font-semibold text-[var(--loa-text)]">SSID (WIFI)</label>
                <span className="px-1.5 py-0.5 rounded bg-[var(--loa-accent-soft)] text-[var(--loa-accent)] text-[10px] font-semibold">
                  A OCR
                </span>
              </div>
              <input
                value={value.wifiSsid}
                onChange={(e) => patch({ wifiSsid: e.target.value })}
                placeholder="Nombre de red WiFi"
                className={inputCls}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11.5px] font-semibold text-[var(--loa-text)]">Password</label>
                <span className="px-1.5 py-0.5 rounded bg-[var(--loa-accent-soft)] text-[var(--loa-accent)] text-[10px] font-semibold">
                  A OCR
                </span>
              </div>
              <input
                value={value.wifiPassword}
                onChange={(e) => patch({ wifiPassword: e.target.value })}
                placeholder="Contraseña WiFi"
                autoComplete="off"
                data-lpignore="true"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Speed DL (Mbps)</label>
              <input
                value={value.speedDl}
                onChange={(e) => patch({ speedDl: e.target.value })}
                placeholder="Ej: 200"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Speed UL (Mbps)</label>
              <input
                value={value.speedUl}
                onChange={(e) => patch({ speedUl: e.target.value })}
                placeholder="Ej: 200"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>N° TVs</label>
              <input
                type="number"
                min="0"
                value={value.tvCount}
                onChange={(e) => patch({ tvCount: Number(e.target.value) || 0 })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <label className="text-[11.5px] font-semibold text-[var(--loa-text)]">Splitters</label>
                <div className="flex items-center gap-1">
                  {['1x2', '1x4', '1x8'].map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => patch({ splitters: sp })}
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
                        value.splitters === sp
                          ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)] text-[var(--loa-accent)]'
                          : 'border-[var(--loa-border)] text-[var(--loa-text-secondary)]'
                      }`}
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              </div>
              <input
                value={value.splitters}
                onChange={(e) => patch({ splitters: e.target.value })}
                placeholder="Ej: 1x2"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Señal Low</label>
              <input
                value={value.signalLow}
                onChange={(e) => patch({ signalLow: e.target.value })}
                placeholder="Valor dB / Estado"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>VLAN / PPPoE</label>
              <input
                value={value.vlanPppoe}
                onChange={(e) => patch({ vlanPppoe: e.target.value })}
                placeholder="Opcional"
                className={inputCls}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 04 EQUIPOS INSTALADOS Y RETIRADOS */}
      <div className={cardCls}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <SectionBadge num="04" />
            <h4 className={`${compact ? 'text-[13.5px]' : 'text-[15px]'} font-semibold text-[var(--loa-text)]`}>
              Equipos instalados y retirados
            </h4>
          </div>
          <button type="button" onClick={addEquipment} className={pillBtnCls}>
            <Plus size={12} />
            Agregar equipo
          </button>
        </div>

        <div className="p-3 rounded-xl border border-violet-500/25 bg-violet-500/5 space-y-2">
          <p className="text-[12px] font-semibold text-violet-600 dark:text-violet-400 flex items-center gap-1.5">
            <Briefcase size={13} />
            Equipos en Mochila del Técnico (Clic para instalar)
            {loadingBackpack && <Loader2 size={12} className="animate-spin ml-1" />}
          </p>
          {backpackEquipments.length === 0 ? (
            <p className="text-[11px] text-[var(--loa-text-muted)]">
              Sin equipos disponibles en la mochila del técnico seleccionado.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {backpackEquipments.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => addEquipmentFromBackpack(item)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-violet-400/40 bg-[var(--loa-surface)] hover:bg-violet-500/10 text-[11.5px] font-medium text-[var(--loa-text)] cursor-pointer transition-colors"
                >
                  <Plus size={12} className="text-violet-500 shrink-0" />
                  <span className="truncate max-w-[180px]">{item.name}</span>
                  {item.serialMac && (
                    <span className="font-mono text-[10px] text-[var(--loa-text-muted)]">
                      ({item.serialMac})
                    </span>
                  )}
                  <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-600 dark:text-violet-400 text-[10px] font-bold tabular-nums">
                    {item.quantity}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {!value.equipments || value.equipments.length === 0 ? (
          <p className="text-center text-[12px] text-[var(--loa-text-muted)] py-2">
            No hay equipos agregados. Selecciona de la mochila o haz clic en &quot;+ Agregar equipo&quot;.
          </p>
        ) : (
          <div className="space-y-2.5">
            {value.equipments.map((eq) => (
              <div
                key={eq.id}
                className="p-3 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/35 grid grid-cols-2 sm:grid-cols-12 gap-2 items-end"
              >
                <div className="sm:col-span-3">
                  <label className="text-[10.5px] font-medium text-[var(--loa-text-muted)]">Tipo</label>
                  <input
                    value={eq.type}
                    onChange={(e) => updateEquipment(eq.id, { type: e.target.value })}
                    placeholder="ONT / Router"
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[10.5px] font-medium text-[var(--loa-text-muted)]">Marca / Modelo</label>
                  <input
                    value={eq.model}
                    onChange={(e) => updateEquipment(eq.id, { model: e.target.value })}
                    placeholder="Huawei HG8145"
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="text-[10.5px] font-medium text-[var(--loa-text-muted)]">Serie / MAC</label>
                  <input
                    value={eq.serial}
                    onChange={(e) => updateEquipment(eq.id, { serial: e.target.value })}
                    placeholder="SN / MAC"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="text-[10.5px] font-medium text-[var(--loa-text-muted)]">Acción</label>
                  <CustomSelect
                    value={eq.action}
                    onChange={(val) => updateEquipment(eq.id, { action: val as 'Instalado' | 'Retirado' })}
                    options={[
                      { value: 'Instalado', label: 'Instalado' },
                      { value: 'Retirado', label: 'Retirado' },
                    ]}
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeEquipment(eq.id)}
                    className="p-2 rounded-xl text-[var(--loa-text-muted)] hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 05 MATERIALES */}
      <div className={cardCls}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <SectionBadge num="05" />
            <h4 className={`${compact ? 'text-[13.5px]' : 'text-[15px]'} font-semibold text-[var(--loa-text)]`}>
              Materiales
            </h4>
          </div>
          <button type="button" onClick={addMaterial} className={pillBtnCls}>
            <Plus size={12} />
            Agregar material
          </button>
        </div>

        <div className="p-3 rounded-xl border border-cyan-500/25 bg-cyan-500/5 space-y-2">
          <p className="text-[12px] font-semibold text-cyan-600 dark:text-cyan-400 flex items-center gap-1.5">
            <Wrench size={13} />
            Materiales en Mochila del Técnico (Clic para usar)
            {loadingBackpack && <Loader2 size={12} className="animate-spin ml-1" />}
          </p>
          {backpackMaterials.length === 0 ? (
            <p className="text-[11px] text-[var(--loa-text-muted)]">
              Sin materiales disponibles en la mochila del técnico seleccionado.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {backpackMaterials.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => addMaterialFromBackpack(item)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-cyan-400/40 bg-[var(--loa-surface)] hover:bg-cyan-500/10 text-[11.5px] font-medium text-[var(--loa-text)] cursor-pointer transition-colors"
                >
                  <Plus size={12} className="text-cyan-500 shrink-0" />
                  <span className="truncate max-w-[180px]">{item.name}</span>
                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 text-[10px] font-bold tabular-nums">
                    {item.quantity} {item.unit}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {!value.materials || value.materials.length === 0 ? (
          <p className="text-center text-[12px] text-[var(--loa-text-muted)] py-2">
            No hay materiales agregados. Selecciona de la mochila o haz clic en &quot;+ Agregar material&quot;.
          </p>
        ) : (
          <div className="space-y-2">
            {value.materials.map((m) => (
              <div
                key={m.id}
                className="p-3 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/35 grid grid-cols-12 gap-2 items-end"
              >
                <div className="col-span-6">
                  <label className="text-[10.5px] font-medium text-[var(--loa-text-muted)]">Material</label>
                  <input
                    value={m.name}
                    onChange={(e) => updateMaterial(m.id, { name: e.target.value })}
                    placeholder="Ej: Cable Drop 1 hilo, Conector SC/APC..."
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-[10.5px] font-medium text-[var(--loa-text-muted)]">Cant.</label>
                  <input
                    type="number"
                    min="1"
                    value={m.qty}
                    onChange={(e) => updateMaterial(m.id, { qty: Number(e.target.value) || 1 })}
                    className={inputCls}
                  />
                </div>
                <div className="col-span-3">
                  <label className="text-[10.5px] font-medium text-[var(--loa-text-muted)]">Unidad</label>
                  <CustomSelect
                    value={m.unit}
                    onChange={(val) => updateMaterial(m.id, { unit: val })}
                    options={[
                      { value: 'm', label: 'Metros' },
                      { value: 'und', label: 'Unidades' },
                      { value: 'rollo', label: 'Rollo' },
                      { value: 'caja', label: 'Caja' },
                    ]}
                  />
                </div>
                <div className="col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeMaterial(m.id)}
                    className="p-2 rounded-xl text-[var(--loa-text-muted)] hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 06 EVIDENCIAS Y OBSERVACIONES */}
      <div className={cardCls}>
        <div className="flex items-center gap-2.5">
          <SectionBadge num="06" />
          <h4 className={`${compact ? 'text-[13.5px]' : 'text-[15px]'} font-semibold text-[var(--loa-text)]`}>
            Evidencias y observaciones
          </h4>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {EVIDENCE_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => {
                setSelectedEvidenceType(`Foto ${tag}`);
                galleryRef.current?.click();
              }}
              className={pillBtnCls}
            >
              <Camera size={12} />
              {tag}
            </button>
          ))}
        </div>

        <div className="space-y-2.5">
          <CustomSelect
            value={selectedEvidenceType}
            onChange={setSelectedEvidenceType}
            options={EVIDENCE_OPTIONS.map((o) => ({ value: o, label: o }))}
          />
          <div className="flex items-center gap-2">
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                handleEvidenceFile(e.target.files);
                e.target.value = '';
              }}
            />
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                handleEvidenceFile(e.target.files);
                e.target.value = '';
              }}
            />
            <button type="button" onClick={() => galleryRef.current?.click()} className={pillBtnCls}>
              <ImageIcon size={13} />
              Galería
            </button>
            <button
              type="button"
              onClick={() => cameraRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--loa-accent)] text-white text-[11.5px] font-medium cursor-pointer"
            >
              <Camera size={13} />
              Cámara
            </button>
          </div>
        </div>

        {value.evidences && value.evidences.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {value.evidences.map((ev) => (
              <div
                key={ev.id}
                className="relative group rounded-xl overflow-hidden border border-[var(--loa-border)] aspect-square bg-[var(--loa-surface-muted)]"
              >
                <img src={ev.dataUrl} alt={ev.tag} className="w-full h-full object-cover" />
                <span className="absolute bottom-1 left-1 right-1 px-1.5 py-0.5 rounded-md bg-black/65 text-white text-[10px] truncate">
                  {ev.tag}
                </span>
                <button
                  type="button"
                  onClick={() => removeEvidence(ev.id)}
                  className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white opacity-90 hover:opacity-100 cursor-pointer"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div>
          <label className={labelCls}>Observaciones Técnicas</label>
          <textarea
            rows={3}
            value={value.notes}
            onChange={(e) => patch({ notes: e.target.value })}
            placeholder="Detalles adicionales de la instalación, pruebas de velocidad o novedades..."
            className={`${inputCls} resize-none`}
          />
        </div>
      </div>

      {/* 07 FIRMAS DIGITALES */}
      <div className={cardCls}>
        <div className="flex items-center gap-2.5">
          <SectionBadge num="07" />
          <h4 className={`${compact ? 'text-[13.5px]' : 'text-[15px]'} font-semibold text-[var(--loa-text)]`}>
            Firmas digitales
          </h4>
        </div>

        <div className={`grid grid-cols-1 ${compact ? '' : 'md:grid-cols-2'} gap-4`}>
          <div className="space-y-2">
            <SignaturePad
              label="Firma del Cliente"
              value={value.clientSignature}
              onChange={(dataUrl) => patch({ clientSignature: dataUrl })}
            />
            <input
              value={value.clientSignerName}
              onChange={(e) => patch({ clientSignerName: e.target.value })}
              placeholder="Nombre del firmante"
              className={inputCls}
            />
          </div>
          <div>
            <SignaturePad
              label="Firma del Técnico"
              value={value.techSignature}
              onChange={(dataUrl) => patch({ techSignature: dataUrl })}
              hint="Dibuja con el dedo o mouse en el recuadro blanco."
            />
          </div>
        </div>
      </div>
    </div>
  );
}

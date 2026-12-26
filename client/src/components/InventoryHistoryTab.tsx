import { useEffect, useState, useCallback, useRef, type FormEvent, type ChangeEvent, type DragEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  Loader2,
  Plus,
  Package,
  TrendingUp,
  FileText,
  Building2,
  UserCheck,
  X,
  RotateCcw,
  ArrowUpRight,
  ArrowDownLeft,
  AlertTriangle,
  Eye,
  ScanLine,
  Upload,
  CheckCircle2,
  ChevronDown,
} from 'lucide-react';
import { useDesign, getModalStyleClass } from '../context/DesignContext';
import { apiRequest } from '../lib/api';
import { runInvoiceOcr } from '../lib/invoiceOcr';
import type {
  InventoryHistoryResponse,
  InventoryMovementItem,
  InventoryProductItem,
  InventoryProductListResponse,
} from '../types';

type SubTab = 'timeline' | 'purchases' | 'installations' | 'assignments';
type ModalKind = 'PURCHASE' | 'INSTALLATION' | 'ASSIGNMENT' | null;

const CURRENCY_SYMBOLS: Record<string, string> = { PEN: 'S/', USD: '$', EUR: '€' };

function formatDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function InventoryHistoryTab() {
  const { design, showToast, confirmAction, getButtonClasses } = useDesign();
  const primaryBtn = getButtonClasses();

  const [query, setQuery] = useState('');
  const [samples, setSamples] = useState<InventoryProductItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<InventoryHistoryResponse | null>(null);
  const [subTab, setSubTab] = useState<SubTab>('timeline');

  // Action modal state
  const [modalKind, setModalKind] = useState<ModalKind>(null);
  const [saving, setSaving] = useState(false);
  const [qty, setQty] = useState('1');
  const [unitCost, setUnitCost] = useState('0');
  const [supplier, setSupplier] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [clientName, setClientName] = useState('');
  const [contractCode, setContractCode] = useState('');
  const [address, setAddress] = useState('');
  const [serialMac, setSerialMac] = useState('');
  const [staffName, setStaffName] = useState('');
  const [variantName, setVariantName] = useState('');
  const [notes, setNotes] = useState('');
  const [occurredAt, setOccurredAt] = useState(() => new Date().toISOString().slice(0, 10));

  // OCR Invoice state
  const ocrInputRef = useRef<HTMLInputElement>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStatus, setOcrStatus] = useState('');
  const [ocrPreviewUrl, setOcrPreviewUrl] = useState<string | null>(null);
  const [ocrRawText, setOcrRawText] = useState('');
  const [ocrConfidence, setOcrConfidence] = useState<number | null>(null);
  const [ocrDragOver, setOcrDragOver] = useState(false);
  const [ocrShowText, setOcrShowText] = useState(false);

  const consult = useCallback(
    async (term: string, silent = false) => {
      const clean = term.trim();
      if (!clean) return;
      setLoading(true);
      try {
        const res = await apiRequest<InventoryHistoryResponse>(
          `/inventory/history?q=${encodeURIComponent(clean)}`,
        );
        setData(res);
        setQuery(clean);
      } catch (err) {
        if (!silent) {
          showToast(err instanceof Error ? err.message : 'Producto no encontrado', 'error');
        }
        setData(null);
      } finally {
        setLoading(false);
      }
    },
    [showToast],
  );

  // Cargar ejemplos rápidos desde los productos reales del tenant
  useEffect(() => {
    apiRequest<InventoryProductListResponse>('/inventory/products?page=1&pageSize=5&sortBy=createdAt&sortDir=desc')
      .then((res) => {
        setSamples(res.items);
        if (res.items.length > 0) {
          consult(res.items[0].code, true);
        }
      })
      .catch(() => {});
  }, [consult]);

  const openModal = (kind: ModalKind) => {
    if (!kind || !data?.product) return;
    setModalKind(kind);
    setQty('1');
    setUnitCost(String(data.product.purchasePrice ?? 0));
    setSupplier('');
    setInvoiceNo('');
    setClientName('');
    setContractCode('');
    setAddress('');
    setSerialMac('');
    setStaffName('');
    setVariantName('');
    setNotes('');
    setOccurredAt(new Date().toISOString().slice(0, 10));
    setOcrLoading(false);
    setOcrProgress(0);
    setOcrStatus('');
    setOcrPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setOcrRawText('');
    setOcrConfidence(null);
    setOcrShowText(false);
  };

  const processInvoiceFile = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Sube una imagen válida (JPG, PNG o WEBP) de la factura, boleta o recibo.', 'warning');
      return;
    }

    const preview = URL.createObjectURL(file);
    setOcrPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return preview;
    });
    setOcrLoading(true);
    setOcrProgress(5);
    setOcrStatus('Preparando imagen...');
    setOcrRawText('');
    setOcrConfidence(null);

    try {
      const parsed = await runInvoiceOcr(file, (pct, status) => {
        setOcrProgress(pct);
        setOcrStatus(status);
      });

      setOcrRawText(parsed.rawText);
      setOcrConfidence(parsed.confidence);

      const filled: string[] = [];
      if (parsed.supplier) {
        setSupplier(parsed.supplier);
        filled.push('Proveedor');
      }
      if (parsed.invoiceNo) {
        setInvoiceNo(parsed.invoiceNo);
        filled.push('N° Factura');
      }
      if (parsed.date) {
        setOccurredAt(parsed.date);
        filled.push('Fecha');
      }
      if (parsed.quantity !== null && parsed.quantity > 0) {
        setQty(String(parsed.quantity));
        filled.push('Cantidad');
      }
      if (parsed.unitCost !== null && parsed.unitCost > 0) {
        setUnitCost(String(parsed.unitCost));
        filled.push('Costo Unit.');
      }

      const noteParts: string[] = [];
      if (parsed.ruc) noteParts.push(`RUC: ${parsed.ruc}`);
      if (parsed.total !== null) noteParts.push(`Total comprobante: ${sym} ${parsed.total.toFixed(2)}`);
      if (noteParts.length > 0) {
        setNotes(noteParts.join(' · '));
      }

      if (filled.length > 0) {
        showToast(`OCR completado: ${filled.join(', ')} autorellenado(s)`, 'success');
      } else {
        showToast('Se leyó la imagen, pero no se detectaron campos automáticos. Verifica el texto extraído.', 'warning');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? `Error OCR: ${err.message}` : 'No se pudo leer el comprobante con OCR.',
        'error',
      );
    } finally {
      setOcrLoading(false);
    }
  };

  const handleOcrFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    void processInvoiceFile(file);
  };

  const handleOcrDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setOcrDragOver(false);
    const file = e.dataTransfer.files?.[0];
    void processInvoiceFile(file);
  };

  const handleSaveMovement = async (e: FormEvent) => {
    e.preventDefault();
    if (!modalKind || !data?.product) return;
    setSaving(true);
    try {
      await apiRequest('/inventory/history', {
        method: 'POST',
        body: JSON.stringify({
          productId: data.product.id,
          kind: modalKind,
          quantity: Number(qty) || 1,
          unitCost: Number(unitCost) || 0,
          supplier,
          invoiceNo,
          clientName,
          contractCode,
          address,
          serialMac,
          staffName,
          variantName,
          notes,
          occurredAt,
        }),
      });
      showToast('Movimiento registrado correctamente', 'success');
      setModalKind(null);
      await consult(data.product.code, true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al registrar movimiento', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReturnToStock = (m: InventoryMovementItem) => {
    confirmAction({
      title: 'Devolver a Stock',
      description: `¿Confirmas la devolución de ${m.quantity} unidad(es) asignadas a ${m.staffName || 'Personal'}?`,
      confirmText: 'Devolver a Stock',
      onConfirm: async () => {
        try {
          await apiRequest(`/inventory/history/${m.id}/return`, { method: 'POST' });
          showToast('Stock devuelto correctamente', 'success');
          if (data?.product) await consult(data.product.code, true);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Error al devolver stock', 'error');
        }
      },
    });
  };

  const product = data?.product ?? null;
  const kpis = data?.kpis ?? null;
  const sym = product ? CURRENCY_SYMBOLS[product.currency] || product.currency : 'S/';

  const inputCls =
    'w-full h-10 px-3 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13px] text-[var(--loa-text)] placeholder:text-[var(--loa-text-muted)] transition-colors';
  const labelCls = 'block text-[12px] font-semibold text-[var(--loa-text-secondary)] mb-1.5';

  const KIND_META: Record<string, { label: string; color: string; icon: typeof ArrowDownLeft }> = {
    PURCHASE: { label: 'Compra / Ingreso', color: 'text-emerald-600 bg-emerald-500/12', icon: ArrowDownLeft },
    INSTALLATION: { label: 'Instalación en Cliente', color: 'text-blue-600 bg-blue-500/12', icon: Building2 },
    ASSIGNMENT: { label: 'Asignación a Personal / EPP', color: 'text-violet-600 bg-violet-500/12', icon: UserCheck },
    RETURN: { label: 'Devolución a Stock', color: 'text-amber-600 bg-amber-500/12', icon: RotateCcw },
    DAMAGED: { label: 'Malogrado / Baja', color: 'text-rose-600 bg-rose-500/12', icon: AlertTriangle },
    OBSERVATION: { label: 'En Observación', color: 'text-amber-600 bg-amber-500/12', icon: Eye },
  };

  return (
    <div className="space-y-4">
      {/* Buscador de trazabilidad */}
      <div className="loa-card p-4 sm:p-5 space-y-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            consult(query);
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1 min-w-0">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)] pointer-events-none"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="INGRESA SKU, CÓDIGO DE BARRAS O ESCANEA CON PISTOLA LÁSER (ENTER)..."
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-[var(--loa-surface-muted)]/60 border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13px] font-medium text-[var(--loa-text)] placeholder:text-[var(--loa-text-muted)] transition-colors"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className={`${primaryBtn.className} !h-11 shrink-0 whitespace-nowrap`}
            style={primaryBtn.style}
          >
            {loading && <Loader2 size={15} className="animate-spin" />}
            Consultar Trazabilidad
          </button>
        </form>

        {samples.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--loa-text-muted)]">
            <span>Ejemplos rápidos:</span>
            {samples.map((s, i) => (
              <span key={s.id} className="inline-flex items-center gap-2">
                {i > 0 && <span>·</span>}
                <button
                  type="button"
                  onClick={() => consult(s.code)}
                  className="font-mono font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  {s.code}
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {loading && !product ? (
        <div className="loa-card py-20 flex items-center justify-center">
          <Loader2 size={24} className="animate-spin text-[var(--loa-text-muted)]" />
        </div>
      ) : !product || !kpis ? (
        <div className="loa-card py-16 px-6 flex flex-col items-center text-center gap-2.5">
          <div className="w-12 h-12 rounded-2xl bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text-muted)]">
            <Search size={22} strokeWidth={1.6} />
          </div>
          <p className="text-[14.5px] font-medium text-[var(--loa-text)]">
            Consulta un producto por SKU o código de barras
          </p>
          <p className="text-[12.5px] text-[var(--loa-text-muted)] max-w-md">
            Visualiza su kardex completo, compras/facturas, instalaciones en clientes y asignaciones a personal.
          </p>
        </div>
      ) : (
        <>
          {/* Card resumen del producto */}
          <div className="loa-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              {product.photos && product.photos.length > 0 ? (
                <img
                  src={product.photos[0]}
                  alt={product.name}
                  className="w-14 h-14 rounded-2xl object-cover border border-[var(--loa-border)] shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] flex items-center justify-center text-[var(--loa-text-muted)] shrink-0">
                  <Package size={24} strokeWidth={1.6} />
                </div>
              )}
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-violet-500/12 text-violet-700 dark:text-violet-300 text-[10.5px] font-semibold uppercase tracking-wide">
                    {product.category}
                  </span>
                  <span className="text-[11.5px] font-mono text-[var(--loa-text-muted)]">
                    SKU: {product.code}
                  </span>
                </div>
                <h3 className="text-[17px] font-bold text-[var(--loa-text)] truncate">
                  {product.name}
                </h3>
                <p className="text-[12.5px] text-[var(--loa-text-secondary)]">
                  Código de Barras:{' '}
                  <strong className="font-mono text-[var(--loa-text)]">
                    {product.barcode || '—'}
                  </strong>{' '}
                  · Costo Base:{' '}
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {sym} {Number(product.purchasePrice).toFixed(2)}
                  </strong>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openModal('PURCHASE')}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-semibold cursor-pointer transition-colors"
            >
              <Plus size={15} />
              Registrar Compra
            </button>
          </div>

          {/* 6 KPI cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              {
                label: 'CANTIDAD REGISTRADO',
                value: kpis.totalRegistered,
                sub: 'Total acumulado',
                color: 'text-[var(--loa-text)]',
              },
              {
                label: 'STOCK DISPONIBLE',
                value: kpis.availableQty,
                sub: 'En almacén físico',
                color: 'text-emerald-600 dark:text-emerald-400',
              },
              {
                label: 'INSTALADOS EN CLIENTES',
                value: kpis.installedQty,
                sub: 'En abonados FTTH',
                color: 'text-blue-600 dark:text-blue-400',
              },
              {
                label: 'MALOGRADOS / BAJAS',
                value: kpis.damagedQty,
                sub: 'Desincorporados',
                color: 'text-rose-600 dark:text-rose-400',
              },
              {
                label: 'EN OBSERVACIÓN',
                value: kpis.observationQty,
                sub: 'Taller de pruebas',
                color: 'text-amber-600 dark:text-amber-400',
              },
              {
                label: 'EN PERSONAL / EPP',
                value: kpis.assignedActiveQty,
                sub: 'Cuadrillas y técnicos',
                color: 'text-violet-600 dark:text-violet-400',
              },
            ].map((k) => (
              <div key={k.label} className="loa-card p-3.5 sm:p-4 space-y-1.5">
                <p className={`text-[10px] font-bold uppercase tracking-wide ${k.color}`}>
                  {k.label}
                </p>
                <p className={`text-[24px] font-bold leading-none tabular-nums ${k.color}`}>
                  {k.value}
                </p>
                <p className="text-[11px] text-[var(--loa-text-muted)]">{k.sub}</p>
              </div>
            ))}
          </div>

          {/* Card de Sub-pestañas + Tablas */}
          <div className="loa-card overflow-hidden">
            <div className="p-3.5 sm:p-4 border-b border-[var(--loa-border)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'timeline', label: 'Línea de Tiempo & Movimientos', icon: TrendingUp },
                    {
                      id: 'purchases',
                      label: `Historial de Compras & Facturas (${data?.purchases.length ?? 0})`,
                      icon: FileText,
                    },
                    {
                      id: 'installations',
                      label: `Instalación en Clientes (${data?.installations.length ?? 0})`,
                      icon: Building2,
                    },
                    {
                      id: 'assignments',
                      label: `Asignados a Personal & EPP (${data?.assignments.length ?? 0})`,
                      icon: UserCheck,
                    },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  const active = subTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSubTab(t.id)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[12.5px] font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                        active
                          ? 'bg-[#111318] dark:bg-white text-white dark:text-[#111318]'
                          : 'text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)] hover:text-[var(--loa-text)]'
                      }`}
                    >
                      <Icon size={14} strokeWidth={1.8} />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {subTab === 'purchases' && (
                <button
                  type="button"
                  onClick={() => openModal('PURCHASE')}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-semibold cursor-pointer"
                >
                  <Plus size={14} />
                  Registrar Factura
                </button>
              )}
              {subTab === 'installations' && (
                <button
                  type="button"
                  onClick={() => openModal('INSTALLATION')}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 h-9 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[12.5px] font-semibold cursor-pointer"
                >
                  <Plus size={14} />
                  Registrar Instalación
                </button>
              )}
              {subTab === 'assignments' && (
                <button
                  type="button"
                  onClick={() => openModal('ASSIGNMENT')}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 h-9 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-[12.5px] font-semibold cursor-pointer"
                >
                  <Plus size={14} />
                  Asignar a Personal
                </button>
              )}
            </div>

            <div className="p-4 sm:p-5 overflow-x-auto">
              {subTab === 'timeline' &&
                (!data?.movements.length ? (
                  <p className="py-10 text-center text-[13px] italic text-[var(--loa-text-muted)]">
                    No hay movimientos registrados en el kardex para este producto.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {data.movements.map((m) => {
                      const meta = KIND_META[m.kind] || {
                        label: m.kind,
                        color: 'text-[var(--loa-text-secondary)] bg-[var(--loa-surface-muted)]',
                        icon: ArrowUpRight,
                      };
                      const MIcon = meta.icon;
                      return (
                        <div
                          key={m.id}
                          className="p-3.5 rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface)] flex items-start justify-between gap-3"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.color}`}>
                              <MIcon size={16} />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[13.5px] font-semibold text-[var(--loa-text)]">
                                {meta.label}{' '}
                                <span className="font-mono text-[12px] text-[var(--loa-text-muted)]">
                                  ({m.kind === 'PURCHASE' || m.kind === 'RETURN' ? '+' : '-'}
                                  {m.quantity})
                                </span>
                              </p>
                              <p className="text-[12px] text-[var(--loa-text-secondary)] truncate">
                                {[
                                  m.supplier && `Proveedor: ${m.supplier}`,
                                  m.invoiceNo && `Factura: ${m.invoiceNo}`,
                                  m.clientName && `Cliente: ${m.clientName}`,
                                  m.staffName && `Técnico: ${m.staffName}`,
                                  m.notes,
                                ]
                                  .filter(Boolean)
                                  .join(' · ') || 'Movimiento registrado'}
                              </p>
                            </div>
                          </div>
                          <span className="text-[11.5px] text-[var(--loa-text-muted)] whitespace-nowrap shrink-0">
                            {formatDateTime(m.occurredAt)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ))}

              {subTab === 'purchases' &&
                (!data?.purchases.length ? (
                  <p className="py-10 text-center text-[13px] italic text-[var(--loa-text-muted)]">
                    Aún no hay compras ni facturas registradas para este producto.
                  </p>
                ) : (
                  <table className="w-full text-left border-collapse min-w-[680px]">
                    <thead>
                      <tr className="bg-[var(--loa-surface-muted)]/60 border-b border-[var(--loa-border)] text-[11.5px] font-semibold text-[var(--loa-text-secondary)]">
                        <th className="py-2.5 px-3">Proveedor</th>
                        <th className="py-2.5 px-3">N° Factura</th>
                        <th className="py-2.5 px-3">Fecha Compra</th>
                        <th className="py-2.5 px-3">Cantidad</th>
                        <th className="py-2.5 px-3">Costo Unit. ({sym})</th>
                        <th className="py-2.5 px-3">Total ({sym})</th>
                        <th className="py-2.5 px-3">Notas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--loa-border)] text-[13px]">
                      {data.purchases.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 px-3 font-semibold text-[var(--loa-text)]">
                            {p.supplier || '—'}
                          </td>
                          <td className="py-3 px-3 font-mono font-semibold text-[var(--loa-text)]">
                            {p.invoiceNo || '—'}
                          </td>
                          <td className="py-3 px-3 text-[var(--loa-text-secondary)]">
                            {formatDate(p.occurredAt)}
                          </td>
                          <td className="py-3 px-3 font-semibold text-[var(--loa-text)] tabular-nums">
                            {p.quantity}
                          </td>
                          <td className="py-3 px-3 text-[var(--loa-text)] tabular-nums">
                            {sym} {p.unitCost.toFixed(2)}
                          </td>
                          <td className="py-3 px-3 font-bold text-[var(--loa-text)] tabular-nums">
                            {sym} {p.totalCost.toFixed(2)}
                          </td>
                          <td className="py-3 px-3 text-[var(--loa-text-secondary)]">
                            {p.notes || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ))}

              {subTab === 'installations' &&
                (!data?.installations.length ? (
                  <p className="py-10 text-center text-[13px] italic text-[var(--loa-text-muted)]">
                    Aún no hay instalaciones en clientes registradas para este producto.
                  </p>
                ) : (
                  <table className="w-full text-left border-collapse min-w-[680px]">
                    <thead>
                      <tr className="bg-[var(--loa-surface-muted)]/60 border-b border-[var(--loa-border)] text-[11.5px] font-semibold text-[var(--loa-text-secondary)]">
                        <th className="py-2.5 px-3">Cliente / Abonado</th>
                        <th className="py-2.5 px-3">Contrato</th>
                        <th className="py-2.5 px-3">Dirección</th>
                        <th className="py-2.5 px-3">Serie / MAC</th>
                        <th className="py-2.5 px-3">Técnico</th>
                        <th className="py-2.5 px-3">Fecha Instalación</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--loa-border)] text-[13px]">
                      {data.installations.map((ins) => (
                        <tr key={ins.id}>
                          <td className="py-3 px-3 font-semibold text-[var(--loa-text)]">
                            {ins.clientName || '—'}
                          </td>
                          <td className="py-3 px-3 font-mono text-[var(--loa-text-secondary)]">
                            {ins.contractCode || '—'}
                          </td>
                          <td className="py-3 px-3 text-[var(--loa-text-secondary)]">
                            {ins.address || '—'}
                          </td>
                          <td className="py-3 px-3 font-mono text-[var(--loa-text-secondary)]">
                            {ins.serialMac || '—'}
                          </td>
                          <td className="py-3 px-3 font-medium text-[var(--loa-text)]">
                            {ins.staffName || '—'}
                          </td>
                          <td className="py-3 px-3 text-[var(--loa-text-secondary)]">
                            {formatDateTime(ins.occurredAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ))}

              {subTab === 'assignments' &&
                (!data?.assignments.length ? (
                  <p className="py-10 text-center text-[13px] italic text-[var(--loa-text-muted)]">
                    Aún no hay asignaciones a personal / EPP registradas para este producto.
                  </p>
                ) : (
                  <table className="w-full text-left border-collapse min-w-[640px]">
                    <thead>
                      <tr className="bg-[var(--loa-surface-muted)]/60 border-b border-[var(--loa-border)] text-[11.5px] font-semibold text-[var(--loa-text-secondary)]">
                        <th className="py-2.5 px-3">Personal / Técnico</th>
                        <th className="py-2.5 px-3">Cantidad</th>
                        <th className="py-2.5 px-3">Variante / Talla</th>
                        <th className="py-2.5 px-3">Fecha Entrega</th>
                        <th className="py-2.5 px-3">Estado</th>
                        <th className="py-2.5 px-3 text-right">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--loa-border)] text-[13px]">
                      {data.assignments.map((a) => (
                        <tr key={a.id}>
                          <td className="py-3 px-3 font-semibold text-[var(--loa-text)]">
                            {a.staffName || '—'}
                          </td>
                          <td className="py-3 px-3 font-semibold text-[var(--loa-text)] tabular-nums">
                            {a.quantity}
                          </td>
                          <td className="py-3 px-3 text-[var(--loa-text-secondary)]">
                            {a.variantName || '—'}
                          </td>
                          <td className="py-3 px-3 text-[var(--loa-text-secondary)]">
                            {formatDateTime(a.occurredAt)}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold ${
                                a.status === 'EN_CUSTODIA'
                                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                                  : 'bg-[var(--loa-surface-muted)] text-[var(--loa-text-secondary)]'
                              }`}
                            >
                              {a.status === 'EN_CUSTODIA' ? 'En Custodia' : 'Devuelto'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right">
                            {a.status === 'EN_CUSTODIA' ? (
                              <button
                                type="button"
                                onClick={() => handleReturnToStock(a)}
                                className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-400 text-[12px] font-semibold cursor-pointer transition-colors"
                              >
                                Devolver a Stock
                              </button>
                            ) : (
                              <span className="text-[12px] text-[var(--loa-text-muted)]">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ))}
            </div>
          </div>
        </>
      )}

      {/* Modal contextual: Registrar Compra / Instalación / Asignación */}
      <AnimatePresence>
        {modalKind && product && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
            onClick={() => setModalKind(null)}
          >
            <motion.form
              onSubmit={handleSaveMovement}
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className={`w-full max-w-lg flex flex-col overflow-hidden ${getModalStyleClass(design.modalStyle)}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--loa-border)]">
                <div>
                  <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)]">
                    {modalKind === 'PURCHASE' && 'Registrar Compra / Factura'}
                    {modalKind === 'INSTALLATION' && 'Registrar Instalación en Cliente'}
                    {modalKind === 'ASSIGNMENT' && 'Asignar a Personal / EPP'}
                  </h3>
                  <p className="text-[12px] text-[var(--loa-text-muted)]">
                    {product.name} ({product.code})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalKind(null)}
                  className="p-1.5 rounded-xl text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-5 space-y-3.5 max-h-[70vh] overflow-y-auto">
                {modalKind === 'PURCHASE' && (
                  <div className="space-y-2">
                    <input
                      ref={ocrInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleOcrFileChange}
                      className="hidden"
                    />
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setOcrDragOver(true);
                      }}
                      onDragLeave={() => setOcrDragOver(false)}
                      onDrop={handleOcrDrop}
                      className={`p-3.5 rounded-2xl border border-dashed transition-colors ${
                        ocrDragOver
                          ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/30'
                          : 'border-[var(--loa-border-strong)] bg-[var(--loa-surface-muted)]/35'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {ocrPreviewUrl ? (
                          <img
                            src={ocrPreviewUrl}
                            alt="Comprobante"
                            className="w-12 h-12 rounded-xl object-cover border border-[var(--loa-border)] shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-xl bg-blue-500/12 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                            <ScanLine size={20} />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-[12.5px] font-semibold text-[var(--loa-text)]">
                            Subir Factura, Boleta o Recibo (OCR)
                          </p>
                          <p className="text-[11px] text-[var(--loa-text-muted)]">
                            {ocrLoading
                              ? `${ocrStatus} (${ocrProgress}%)`
                              : ocrConfidence !== null
                                ? `Leído con ${ocrConfidence}% de precisión · Revisa los campos`
                                : 'Arrastra una imagen JPG/PNG o selecciona para autorellenar'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={ocrLoading}
                          onClick={() => ocrInputRef.current?.click()}
                          className="shrink-0 inline-flex items-center gap-1.5 px-3 h-9 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-[12px] font-semibold cursor-pointer transition-colors"
                        >
                          {ocrLoading ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Upload size={13} />
                          )}
                          {ocrPreviewUrl ? 'Cambiar' : 'Subir'}
                        </button>
                      </div>

                      {ocrLoading && (
                        <div className="mt-2.5 h-1.5 w-full rounded-full bg-[var(--loa-border)] overflow-hidden">
                          <div
                            className="h-full bg-blue-600 transition-all duration-200"
                            style={{ width: `${ocrProgress}%` }}
                          />
                        </div>
                      )}

                      {!ocrLoading && ocrRawText && (
                        <div className="mt-2.5 pt-2 border-t border-[var(--loa-border)]/70">
                          <button
                            type="button"
                            onClick={() => setOcrShowText((v) => !v)}
                            className="w-full flex items-center justify-between text-[11.5px] font-medium text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)] cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 size={13} />
                              Ver texto extraído por OCR
                            </span>
                            <ChevronDown
                              size={14}
                              className={`transition-transform ${ocrShowText ? 'rotate-180' : ''}`}
                            />
                          </button>
                          {ocrShowText && (
                            <pre className="mt-2 max-h-28 overflow-y-auto p-2.5 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[10.5px] font-mono text-[var(--loa-text-secondary)] whitespace-pre-wrap">
                              {ocrRawText}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Cantidad *</label>
                    <input
                      required
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={qty}
                      onChange={(e) => setQty(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Fecha *</label>
                    <input
                      required
                      type="date"
                      value={occurredAt}
                      onChange={(e) => setOccurredAt(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>

                {modalKind === 'PURCHASE' && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>Proveedor *</label>
                        <input
                          required
                          value={supplier}
                          onChange={(e) => setSupplier(e.target.value)}
                          placeholder="Ej: Huawei Tech SAC"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>N° Factura</label>
                        <input
                          value={invoiceNo}
                          onChange={(e) => setInvoiceNo(e.target.value)}
                          placeholder="Ej: F001-002891"
                          className={inputCls}
                        />
                      </div>
                    </div>
                    <div>
                      <label className={labelCls}>Costo Unitario ({sym})</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={unitCost}
                        onChange={(e) => setUnitCost(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </>
                )}

                {modalKind === 'INSTALLATION' && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>Cliente / Abonado *</label>
                        <input
                          required
                          value={clientName}
                          onChange={(e) => setClientName(e.target.value)}
                          placeholder="Nombre del cliente"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Contrato</label>
                        <input
                          value={contractCode}
                          onChange={(e) => setContractCode(e.target.value)}
                          placeholder="Opcional"
                          className={inputCls}
                        />
                      </div>
                    </div>
                    <div>
                      <label className={labelCls}>Dirección</label>
                      <input
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Dirección de instalación"
                        className={inputCls}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>Serie / MAC</label>
                        <input
                          value={serialMac}
                          onChange={(e) => setSerialMac(e.target.value)}
                          placeholder="Opcional"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Técnico *</label>
                        <input
                          required
                          value={staffName}
                          onChange={(e) => setStaffName(e.target.value)}
                          placeholder="Nombre del técnico"
                          className={inputCls}
                        />
                      </div>
                    </div>
                  </>
                )}

                {modalKind === 'ASSIGNMENT' && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Personal / Técnico *</label>
                      <input
                        required
                        value={staffName}
                        onChange={(e) => setStaffName(e.target.value)}
                        placeholder="Nombre del colaborador"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Variante / Talla</label>
                      <input
                        value={variantName}
                        onChange={(e) => setVariantName(e.target.value)}
                        placeholder="Ej: Talla M"
                        className={inputCls}
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className={labelCls}>Notas</label>
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Observaciones adicionales..."
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-[var(--loa-border)] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalKind(null)}
                  className="px-4 h-10 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={primaryBtn.className}
                  style={primaryBtn.style}
                >
                  {saving && <Loader2 size={14} className="animate-spin" />}
                  Guardar Registro
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

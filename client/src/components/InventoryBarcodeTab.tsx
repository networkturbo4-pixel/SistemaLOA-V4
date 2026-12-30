import { useEffect, useState, useCallback, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  Loader2,
  Settings2,
  Printer,
  Minus,
  Plus,
  Package,
  X,
  Check,
  Barcode,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDesign, getModalStyleClass } from '../context/DesignContext';
import { apiRequest } from '../lib/api';
import type { InventoryProductItem, InventoryProductListResponse } from '../types';
import { BarcodeSvg, generateCode128SvgString } from './BarcodeSvg';
import { CustomSelect } from './CustomSelect';
import { GlobalCheckbox } from './GlobalCheckbox';

export interface BarcodeLabelSettings {
  widthMm: number;
  heightMm: number;
  columns: number;
  gapMm: number;
  showLogo: boolean;
  showName: boolean;
  showSku: boolean;
  showDate: boolean;
  showLot: boolean;
  showPrice: boolean;
}

const DEFAULT_LABEL_SETTINGS: BarcodeLabelSettings = {
  widthMm: 50,
  heightMm: 25,
  columns: 2,
  gapMm: 2,
  showLogo: true,
  showName: true,
  showSku: true,
  showDate: true,
  showLot: false,
  showPrice: false,
};

const CURRENCY_SYMBOLS: Record<string, string> = { PEN: 'S/', USD: '$', EUR: '€' };

function formatRegDate(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function InventoryBarcodeTab() {
  const { user } = useAuth();
  const { design, showToast, getButtonClasses } = useDesign();
  const primaryBtn = getButtonClasses();

  const storageKey = `loa_barcode_settings_${user?.tenantId || 'default'}`;

  const [products, setProducts] = useState<InventoryProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [search, setSearch] = useState('');

  // Map productId -> number of copies (only selected products are in map with qty >= 1)
  const [copiesMap, setCopiesMap] = useState<Record<string, number>>({});

  // Print settings persisted per tenant
  const [settings, setSettings] = useState<BarcodeLabelSettings>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return { ...DEFAULT_LABEL_SETTINGS, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return DEFAULT_LABEL_SETTINGS;
  });

  // Settings modal state
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draft, setDraft] = useState<BarcodeLabelSettings>(settings);

  const loadProducts = useCallback(async (q: string, initial = false) => {
    if (initial) setLoading(true);
    else setSearching(true);
    try {
      const params = new URLSearchParams({
        page: '1',
        pageSize: '100',
        sortBy: 'name',
        sortDir: 'asc',
      });
      if (q.trim()) params.set('q', q.trim());
      const res = await apiRequest<InventoryProductListResponse>(
        `/inventory/products?${params.toString()}`,
      );
      setProducts(res.items);
      if (initial && res.items.length > 0) {
        setCopiesMap((prev) =>
          Object.keys(prev).length === 0 ? { [res.items[0].id]: 1 } : prev,
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cargar productos', 'error');
    } finally {
      setLoading(false);
      setSearching(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadProducts('', true);
  }, [loadProducts]);

  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => {
      loadProducts(search, false);
    }, 260);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const toggleProduct = (id: string) => {
    setCopiesMap((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = 1;
      return next;
    });
  };

  const setCopies = (id: string, qty: number) => {
    const safe = Math.max(1, Math.min(99, qty));
    setCopiesMap((prev) => ({ ...prev, [id]: safe }));
  };

  const allSelected = products.length > 0 && products.every((p) => Boolean(copiesMap[p.id]));

  const toggleAllVisible = () => {
    if (allSelected) {
      setCopiesMap({});
    } else {
      const next: Record<string, number> = { ...copiesMap };
      products.forEach((p) => {
        if (!next[p.id]) next[p.id] = 1;
      });
      setCopiesMap(next);
    }
  };

  const expandedLabels = useMemo(() => {
    const out: { key: string; product: InventoryProductItem }[] = [];
    for (const p of products) {
      const count = copiesMap[p.id] || 0;
      for (let i = 0; i < count; i++) {
        out.push({ key: `${p.id}-${i}`, product: p });
      }
    }
    return out;
  }, [products, copiesMap]);

  const openSettings = () => {
    setDraft(settings);
    setSettingsOpen(true);
  };

  const saveSettings = () => {
    const normalized: BarcodeLabelSettings = {
      ...draft,
      widthMm: Math.max(20, Math.min(200, Number(draft.widthMm) || 50)),
      heightMm: Math.max(12, Math.min(150, Number(draft.heightMm) || 25)),
      columns: Math.max(1, Math.min(6, Number(draft.columns) || 2)),
      gapMm: Math.max(0, Math.min(20, Number(draft.gapMm) || 0)),
    };
    setSettings(normalized);
    try {
      localStorage.setItem(storageKey, JSON.stringify(normalized));
    } catch {
      // ignore
    }
    setSettingsOpen(false);
    showToast('Configuración de etiquetas guardada', 'success');
  };

  const companyName = user?.tenant?.name || 'LOA';
  const companyLogo = user?.tenant?.logoUrl || user?.tenant?.faviconUrl || null;

  const handlePrint = () => {
    if (expandedLabels.length === 0) {
      showToast('Selecciona al menos un producto para imprimir', 'warning');
      return;
    }

    const { widthMm, heightMm, columns, gapMm } = settings;
    const sheetWidthMm = widthMm * columns + gapMm * Math.max(0, columns - 1);

    const labelsHtml = expandedLabels
      .map(({ product }) => {
        const value = (product.barcode || product.code || 'SKU').trim();
        const svg = generateCode128SvgString(value, 38);
        const sym = CURRENCY_SYMBOLS[product.currency] || product.currency;
        const priceText = `${sym} ${Number(product.salePrice || 0).toFixed(2)}`;
        const regText = `Reg: ${formatRegDate(product.createdAt)}`;
        const lotText = `LOTE: ${product.model || product.code}`;

        return `
          <div class="label">
            ${
              settings.showLogo
                ? companyLogo && /^(https?:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i.test(companyLogo)
                  ? `<div class="logo-row"><img src="${escapeHtml(companyLogo)}" class="logo-img" alt="" /></div>`
                  : `<div class="logo-row"><span class="logo-text">${escapeHtml(companyName)}</span></div>`
                : ''
            }
            ${
              settings.showName
                ? `<div class="name">${escapeHtml(product.name.toUpperCase())}</div>`
                : ''
            }
            <div class="barcode-wrap">${svg}</div>
            ${settings.showSku ? `<div class="sku">${escapeHtml(value)}</div>` : ''}
            ${
              settings.showDate || settings.showLot || settings.showPrice
                ? `<div class="meta">
                    ${settings.showDate ? `<span>${escapeHtml(regText)}</span>` : ''}
                    ${settings.showLot ? `<span>${escapeHtml(lotText)}</span>` : ''}
                    ${settings.showPrice ? `<strong>${escapeHtml(priceText)}</strong>` : ''}
                  </div>`
                : ''
            }
          </div>
        `;
      })
      .join('');

    const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Etiquetas de Código de Barras</title>
  <style>
    @page {
      size: ${sheetWidthMm}mm auto;
      margin: 0;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: Arial, Helvetica, sans-serif;
      background: #fff;
      color: #000;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(${columns}, ${widthMm}mm);
      gap: ${gapMm}mm;
      width: ${sheetWidthMm}mm;
    }
    .label {
      width: ${widthMm}mm;
      height: ${heightMm}mm;
      padding: 1mm 2mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      gap: 0.4mm;
      overflow: hidden;
      page-break-inside: avoid;
      break-inside: avoid;
      background: #fff;
    }
    .logo-row {
      display: flex;
      align-items: center;
      justify-content: center;
      max-height: 3.6mm;
      width: 100%;
      flex-shrink: 0;
    }
    .logo-img {
      max-height: 3.4mm;
      max-width: 24mm;
      object-fit: contain;
      filter: grayscale(100%) contrast(220%);
    }
    .logo-text {
      font-size: 5.5pt;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      line-height: 1;
    }
    .name {
      font-size: 5.4pt;
      font-weight: 700;
      text-align: center;
      line-height: 1.05;
      max-width: 100%;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      flex-shrink: 0;
    }
    .barcode-wrap {
      width: 96%;
      flex: 1 1 auto;
      min-height: 5.5mm;
      display: flex;
      align-items: center;
    }
    .sku {
      font-family: 'Courier New', monospace;
      font-size: 5.6pt;
      font-weight: 700;
      letter-spacing: 0.04em;
      line-height: 1;
      flex-shrink: 0;
    }
    .meta {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.5mm;
      font-size: 4.8pt;
      line-height: 1;
      flex-shrink: 0;
    }
    @media screen {
      body { padding: 12px; background: #f3f4f6; }
      .grid { margin: 0 auto; }
      .label { border: 1px dashed #cbd5e1; border-radius: 2px; }
    }
  </style>
</head>
<body>
  <div class="grid">${labelsHtml}</div>
  <script>
    window.addEventListener('load', function () {
      setTimeout(function () { window.print(); }, 180);
    });
  </script>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=900,height=680');
    if (!win) {
      showToast('El navegador bloqueó la ventana de impresión. Permite ventanas emergentes.', 'warning');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  const labelInputCls =
    'w-full h-10 px-3 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13.5px] text-[var(--loa-text)] transition-colors';

  // Escala visual proporcional basada en mm reales (permite ver bien etiquetas anchas como 104x25mm sin recortar SKU ni fecha)
  const previewScale = settings.widthMm > 75 ? 3.2 : 4.2;
  const previewWidth = Math.round(settings.widthMm * previewScale);
  const previewMinHeight = Math.max(96, Math.round(settings.heightMm * previewScale));

  return (
    <>
      <div className="grid grid-cols-1 xl:grid-cols-[420px_1fr] gap-4 items-start">
        {/* Columna Izquierda: Lista de productos */}
        <div className="loa-card overflow-hidden flex flex-col max-h-[calc(100vh-180px)] min-h-[420px]">
          <div className="p-4 border-b border-[var(--loa-border)] space-y-3 shrink-0">
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)] pointer-events-none"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar producto por SKU, barras o nombre..."
                className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-[var(--loa-surface-muted)]/60 border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13px] text-[var(--loa-text)] transition-colors"
              />
              {searching && (
                <Loader2
                  size={14}
                  className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-[var(--loa-text-muted)]"
                />
              )}
            </div>

            <div className="flex items-center justify-between text-[12px]">
              <button
                type="button"
                onClick={toggleAllVisible}
                className="inline-flex items-center gap-2 text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)] cursor-pointer font-medium"
              >
                <GlobalCheckbox checked={allSelected} onChange={toggleAllVisible} />
                <span>{allSelected ? 'Quitar selección' : 'Seleccionar todos'}</span>
              </button>
              <span className="text-[var(--loa-text-muted)]">
                {Object.keys(copiesMap).length} / {products.length} productos
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--loa-border)]">
            {loading ? (
              <div className="py-16 flex items-center justify-center">
                <Loader2 size={22} className="animate-spin text-[var(--loa-text-muted)]" />
              </div>
            ) : products.length === 0 ? (
              <div className="py-14 px-5 text-center flex flex-col items-center gap-2">
                <Package size={24} className="text-[var(--loa-text-muted)]" strokeWidth={1.6} />
                <p className="text-[13.5px] font-medium text-[var(--loa-text)]">
                  Sin productos para mostrar
                </p>
                <p className="text-[12px] text-[var(--loa-text-muted)]">
                  Registra productos en la pestaña Catálogo para generar sus etiquetas.
                </p>
              </div>
            ) : (
              products.map((p) => {
                const qty = copiesMap[p.id] || 0;
                const checked = qty > 0;
                const codeValue = p.barcode || p.code;
                return (
                  <div
                    key={p.id}
                    className={`px-3.5 py-2.5 flex items-center gap-2.5 transition-colors ${
                      checked
                        ? 'bg-[var(--loa-accent-soft)]/30'
                        : 'hover:bg-[var(--loa-surface-hover)]/60'
                    }`}
                  >
                    <GlobalCheckbox checked={checked} onChange={() => toggleProduct(p.id)} />

                    <button
                      type="button"
                      onClick={() => toggleProduct(p.id)}
                      className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      {p.photos && p.photos.length > 0 ? (
                        <img
                          src={p.photos[0]}
                          alt={p.name}
                          className="w-9 h-9 rounded-lg object-cover border border-[var(--loa-border)] shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] flex items-center justify-center text-[var(--loa-text-muted)] shrink-0">
                          <Package size={15} strokeWidth={1.6} />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[var(--loa-text)] truncate leading-tight">
                          {p.name}
                        </p>
                        <p className="text-[11px] font-mono text-[var(--loa-text-muted)] truncate mt-0.5">
                          {codeValue} · Stock: {p.stock}
                        </p>
                      </div>
                    </button>

                    {checked && (
                      <div className="flex items-center gap-1 shrink-0 bg-[var(--loa-surface)] border border-[var(--loa-border)] rounded-lg p-0.5">
                        <button
                          type="button"
                          onClick={() => setCopies(p.id, qty - 1)}
                          className="w-6 h-6 rounded-md hover:bg-[var(--loa-surface-hover)] flex items-center justify-center text-[var(--loa-text-secondary)] cursor-pointer"
                          aria-label="Restar copia"
                        >
                          <Minus size={12} />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={99}
                          value={qty}
                          onChange={(e) => setCopies(p.id, Number(e.target.value) || 1)}
                          className="w-8 text-center text-[12px] font-semibold text-[var(--loa-text)] bg-transparent outline-none tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => setCopies(p.id, qty + 1)}
                          className="w-6 h-6 rounded-md hover:bg-[var(--loa-surface-hover)] flex items-center justify-center text-[var(--loa-text-secondary)] cursor-pointer"
                          aria-label="Sumar copia"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Columna Derecha: Previsualización en vivo de etiquetas */}
        <div className="loa-card overflow-hidden flex flex-col min-h-[420px]">
          <div className="p-4 sm:p-5 border-b border-[var(--loa-border)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-semibold text-[var(--loa-text)]">
                Vista previa de etiquetas
              </h3>
              <p className="text-[12px] text-[var(--loa-text-muted)]">
                {settings.widthMm} × {settings.heightMm} mm · {settings.columns} columna{settings.columns === 1 ? '' : 's'} · Gap {settings.gapMm} mm ·{' '}
                <strong className="text-[var(--loa-text)]">{expandedLabels.length}</strong> etiqueta{expandedLabels.length === 1 ? '' : 's'}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={openSettings}
                className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text)] cursor-pointer transition-colors"
              >
                <Settings2 size={15} />
                Ajustes
              </button>
              <button
                type="button"
                onClick={handlePrint}
                disabled={expandedLabels.length === 0}
                className={`${primaryBtn.className} disabled:opacity-45 disabled:cursor-not-allowed`}
                style={primaryBtn.style}
              >
                <Printer size={15} />
                Imprimir ({expandedLabels.length})
              </button>
            </div>
          </div>

          <div className="flex-1 p-5 sm:p-6 bg-[var(--loa-surface-muted)]/45 overflow-y-auto max-h-[calc(100vh-250px)]">
            {expandedLabels.length === 0 ? (
              <div className="py-16 flex flex-col items-center text-center gap-2.5">
                <div className="w-12 h-12 rounded-2xl bg-[var(--loa-surface)] border border-[var(--loa-border)] flex items-center justify-center text-[var(--loa-text-muted)]">
                  <Barcode size={24} strokeWidth={1.6} />
                </div>
                <p className="text-[14px] font-medium text-[var(--loa-text)]">
                  Selecciona productos a la izquierda
                </p>
                <p className="text-[12.5px] text-[var(--loa-text-muted)] max-w-xs">
                  Aquí verás la previsualización exacta de cada etiqueta antes de imprimir.
                </p>
              </div>
            ) : (
              <div
                className="mx-auto grid justify-center justify-items-center"
                style={{
                  gridTemplateColumns: `repeat(${Math.min(settings.columns, 4)}, minmax(0, ${previewWidth}px))`,
                  gap: `${Math.max(10, settings.gapMm * 4)}px`,
                }}
              >
                {expandedLabels.map(({ key, product }) => {
                  const value = (product.barcode || product.code || 'SKU').trim();
                  const sym = CURRENCY_SYMBOLS[product.currency] || product.currency;
                  return (
                    <div
                      key={key}
                      style={{ width: '100%', maxWidth: `${previewWidth}px`, minHeight: `${previewMinHeight}px` }}
                      className="bg-white text-black rounded-lg border border-dashed border-slate-300 shadow-sm px-3 py-2 flex flex-col items-center justify-between gap-1"
                    >
                      {settings.showLogo && (
                        <div className="h-4 flex items-center justify-center w-full shrink-0">
                          {companyLogo ? (
                            <img
                              src={companyLogo}
                              alt=""
                              className="max-h-3.5 max-w-[100px] object-contain grayscale contrast-200"
                            />
                          ) : (
                            <span className="text-[9.5px] font-extrabold tracking-widest uppercase text-black leading-none">
                              {companyName}
                            </span>
                          )}
                        </div>
                      )}

                      {settings.showName && (
                        <p className="text-[10px] font-bold uppercase text-center leading-tight truncate w-full shrink-0">
                          {product.name}
                        </p>
                      )}

                      <div className="w-full h-10 flex items-center shrink-0">
                        <BarcodeSvg value={value} className="w-full h-full" />
                      </div>

                      {settings.showSku && (
                        <p className="text-[10px] font-mono font-bold tracking-wider leading-none shrink-0 text-black">
                          {value}
                        </p>
                      )}

                      {(settings.showDate || settings.showLot || settings.showPrice) && (
                        <div className="w-full flex items-center justify-between gap-2 text-[9px] leading-none pt-0.5 shrink-0 text-slate-700">
                          {settings.showDate && <span>Reg: {formatRegDate(product.createdAt)}</span>}
                          {settings.showLot && <span>LOTE: {product.model || product.code}</span>}
                          {settings.showPrice && (
                            <strong className="text-black">
                              {sym} {Number(product.salePrice || 0).toFixed(2)}
                            </strong>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal: Ajustes de Impresión de Etiquetas */}
      <AnimatePresence>
        {settingsOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
            onClick={() => setSettingsOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className={`w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden ${getModalStyleClass(design.modalStyle)}`}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-[var(--loa-border)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-violet-500/12 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                    <Settings2 size={19} strokeWidth={2} />
                  </div>
                  <div>
                    <h3 className="text-[16.5px] font-semibold text-[var(--loa-text)]">
                      Ajustes de Impresión de Etiquetas
                    </h3>
                    <p className="text-[12.5px] text-[var(--loa-text-muted)]">
                      Configura dimensiones ({draft.widthMm}mm x {draft.heightMm}mm), columnas, logo y metadatos
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="p-1.5 rounded-xl text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                  aria-label="Cerrar ajustes"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Cuerpo */}
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                {/* Dimensiones & Columnas */}
                <div className="p-4 sm:p-5 rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/20 space-y-3.5">
                  <p className="text-[13px] font-semibold text-[var(--loa-text)]">
                    Dimensiones de la Etiqueta &amp; Columnas
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                        Ancho (mm)
                      </label>
                      <input
                        type="number"
                        min={20}
                        max={200}
                        value={draft.widthMm}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, widthMm: Number(e.target.value) || 0 }))
                        }
                        className={labelInputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                        Alto (mm)
                      </label>
                      <input
                        type="number"
                        min={12}
                        max={150}
                        value={draft.heightMm}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, heightMm: Number(e.target.value) || 0 }))
                        }
                        className={labelInputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                        Columnas por Fila
                      </label>
                      <CustomSelect
                        value={String(draft.columns)}
                        onChange={(v) => setDraft((d) => ({ ...d, columns: Number(v) || 2 }))}
                        options={[
                          { value: '1', label: '1 Columna (Individual)' },
                          { value: '2', label: '2 Columnas (Doble Fila / Pista)' },
                          { value: '3', label: '3 Columnas (Triple Fila)' },
                          { value: '4', label: '4 Columnas' },
                        ]}
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                        Separación (Gap mm)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        step="0.5"
                        value={draft.gapMm}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, gapMm: Number(e.target.value) }))
                        }
                        className={labelInputCls}
                      />
                    </div>
                  </div>
                </div>

                {/* Elementos Visibles en Etiqueta */}
                <div className="p-4 sm:p-5 rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/20 space-y-3.5">
                  <p className="text-[13px] font-semibold text-[var(--loa-text)]">
                    Elementos Visibles en Etiqueta ({draft.widthMm}×{draft.heightMm} mm)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(
                      [
                        {
                          key: 'showLogo',
                          title: 'Logo Térmico / Empresa',
                          desc: 'Logo nítido monocromático superior',
                        },
                        {
                          key: 'showName',
                          title: 'Nombre del Producto',
                          desc: 'En mayúsculas centrado',
                        },
                        {
                          key: 'showSku',
                          title: 'Código SKU Legible',
                          desc: 'Bajo el código de barras (monoespaciado)',
                        },
                        {
                          key: 'showDate',
                          title: 'Fecha de Registro',
                          desc: 'Reg: DD/MM/AAAA',
                        },
                        {
                          key: 'showLot',
                          title: 'Número de Lote (Opcional)',
                          desc: 'LOTE # del fabricante',
                        },
                        {
                          key: 'showPrice',
                          title: 'Precio de Salida (Opcional)',
                          desc: 'Moneda del sistema',
                        },
                      ] as const
                    ).map((opt) => (
                      <label
                        key={opt.key}
                        className="flex items-center gap-3 p-3.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:border-[var(--loa-border-strong)] cursor-pointer select-none transition-colors"
                      >
                        <GlobalCheckbox
                          checked={draft[opt.key]}
                          onChange={(checked) => setDraft((d) => ({ ...d, [opt.key]: checked }))}
                        />
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[var(--loa-text)] leading-tight">
                            {opt.title}
                          </p>
                          <p className="text-[11.5px] text-[var(--loa-text-muted)] mt-0.5">
                            {opt.desc}
                          </p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="shrink-0 flex items-center justify-end gap-2.5 px-6 py-4 border-t border-[var(--loa-border)] bg-[var(--loa-surface)]">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="px-4 h-10 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={saveSettings}
                  className={primaryBtn.className}
                  style={primaryBtn.style}
                >
                  <Check size={15} />
                  Guardar Configuración
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

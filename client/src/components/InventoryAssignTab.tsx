import { useEffect, useState, useCallback, useMemo, type FormEvent } from 'react';
import {
  ArrowRightLeft,
  ArrowUpRight,
  ArrowDownLeft,
  Box,
  Scale,
  ShieldCheck,
  Search,
  ScanLine,
  Loader2,
  AlertTriangle,
  Package,
  UserCheck,
  Check,
} from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import { apiRequest, getInitials } from '../lib/api';
import type {
  BackpackEntry,
  BackpackResponse,
  BackpackUserSummary,
  InventoryProductItem,
  InventoryProductListResponse,
} from '../types';
import { CustomSelect } from './CustomSelect';

type AssignMode = 'assign' | 'unassign' | 'transfer';
type ReturnCondition = 'BUENO' | 'DANADO' | 'EXTRAVIADO';

const CURRENCY_SYMBOLS: Record<string, string> = { PEN: 'S/', USD: '$', EUR: '€' };

const TYPE_META = {
  SIMPLE: {
    label: 'Simple',
    icon: Box,
    cls: 'text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-200 dark:border-blue-800/50',
  },
  BULK: {
    label: 'A Granel',
    icon: Scale,
    cls: 'text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-200 dark:border-violet-800/50',
  },
  EPP: {
    label: 'EPP / Seg.',
    icon: ShieldCheck,
    cls: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-200 dark:border-amber-800/50',
  },
} as const;

export function InventoryAssignTab() {
  const { showToast, getButtonClasses } = useDesign();
  const primaryBtn = getButtonClasses();

  const [mode, setMode] = useState<AssignMode>('assign');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [backpacks, setBackpacks] = useState<BackpackUserSummary[]>([]);
  const [products, setProducts] = useState<InventoryProductItem[]>([]);

  const [selectedUserId, setSelectedUserId] = useState('');
  const [targetUserId, setTargetUserId] = useState('');
  const [productQuery, setProductQuery] = useState('');
  const [scanInput, setScanInput] = useState('');

  // Assign form
  const [selectedProductId, setSelectedProductId] = useState('');
  const [qty, setQty] = useState('1');
  const [variantName, setVariantName] = useState('');
  const [serialMac, setSerialMac] = useState('');
  const [notes, setNotes] = useState('');

  // Unassign / Transfer form
  const [selectedEntryKey, setSelectedEntryKey] = useState('');
  const [condition, setCondition] = useState<ReturnCondition>('BUENO');

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [bpRes, prodRes] = await Promise.all([
        apiRequest<BackpackResponse>('/inventory/backpack'),
        apiRequest<InventoryProductListResponse>('/inventory/products?page=1&pageSize=200&sortBy=name&sortDir=asc&lite=1'),
      ]);
      setBackpacks(bpRes.backpacks || []);
      setProducts(prodRes.items || []);
      setSelectedUserId((prev) => prev || bpRes.backpacks?.[0]?.userId || '');
    } catch (err) {
      if (!silent) {
        showToast(err instanceof Error ? err.message : 'Error al cargar datos de asignación', 'error');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  // Sincronización en tiempo real mediante SSE (con debounce para evitar tormenta de recargas)
  useEffect(() => {
    const es = new EventSource('/api/inventory/backpack/stream', { withCredentials: true });
    let timer: number | null = null;
    const onUpdated = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => loadData(true), 800);
    };
    es.addEventListener('backpack-updated', onUpdated);
    return () => {
      if (timer) window.clearTimeout(timer);
      es.removeEventListener('backpack-updated', onUpdated);
      es.close();
    };
  }, [loadData]);

  const activeUser = useMemo(
    () => backpacks.find((b) => b.userId === selectedUserId) || null,
    [backpacks, selectedUserId],
  );

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || null,
    [products, selectedProductId],
  );

  const selectedEntry = useMemo<BackpackEntry | null>(
    () => activeUser?.items.find((i) => i.key === selectedEntryKey) || null,
    [activeUser, selectedEntryKey],
  );

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    const list = products.filter((p) => Number(p.stock) > 0 && p.status !== 'Inactivo');
    if (!q) return list;
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        (p.bulkConfig?.barcodes || []).some((b) => b.toLowerCase().includes(q)),
    );
  }, [products, productQuery]);

  const groupedUserItems = useMemo(() => {
    const items = activeUser?.items || [];
    return {
      SIMPLE: items.filter((i) => i.productType === 'SIMPLE'),
      BULK: items.filter((i) => i.productType === 'BULK'),
      EPP: items.filter((i) => i.productType === 'EPP'),
    };
  }, [activeUser]);

  const handleScanLookup = (raw: string) => {
    const code = raw.trim().toLowerCase();
    if (!code) return;

    if (mode === 'assign') {
      const match = products.find(
        (p) =>
          p.code.toLowerCase() === code ||
          (p.barcode || '').toLowerCase() === code ||
          (p.bulkConfig?.barcodes || []).some((b) => b.toLowerCase() === code),
      );
      if (!match) {
        showToast(`No se encontró un producto con código "${raw.trim()}"`, 'warning');
      } else {
        setSelectedProductId(match.id);
        setSerialMac(match.code.toLowerCase() === code ? '' : raw.trim());
        setQty('1');
        setVariantName(
          match.productType === 'EPP' && match.variants?.[0]?.name
            ? match.variants[0].name
            : '',
        );
        showToast(`Seleccionado: ${match.name}`, 'success');
      }
    } else if (activeUser) {
      const match = activeUser.items.find(
        (i) =>
          i.serialMac.toLowerCase() === code ||
          i.code.toLowerCase() === code ||
          i.barcode.toLowerCase() === code,
      );
      if (!match) {
        showToast(`"${raw.trim()}" no está en la mochila de ${activeUser.name}`, 'warning');
      } else {
        setSelectedEntryKey(match.key);
        setQty('1');
        showToast(`Seleccionado de mochila: ${match.name}`, 'success');
      }
    }
    setScanInput('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) {
      showToast('Selecciona un usuario', 'warning');
      return;
    }

    const numQty = Number(qty) || 0;
    if (numQty <= 0) {
      showToast('Ingresa una cantidad válida mayor a 0', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'assign') {
        if (!selectedProductId) {
          showToast('Selecciona un producto del almacén', 'warning');
          setSubmitting(false);
          return;
        }
        await apiRequest('/inventory/assign', {
          method: 'POST',
          body: JSON.stringify({
            userId: selectedUserId,
            productId: selectedProductId,
            quantity: numQty,
            variantName: variantName.trim(),
            serialMac: serialMac.trim(),
            notes: notes.trim(),
          }),
        });
        showToast('Producto asignado a la mochila', 'success');
        setSerialMac('');
        setNotes('');
        setQty('1');
      } else if (mode === 'unassign') {
        if (!selectedEntry) {
          showToast('Selecciona un ítem de la mochila del usuario', 'warning');
          setSubmitting(false);
          return;
        }
        await apiRequest('/inventory/unassign', {
          method: 'POST',
          body: JSON.stringify({
            userId: selectedUserId,
            productId: selectedEntry.productId,
            quantity: numQty,
            variantName: selectedEntry.variantName,
            serialMac: selectedEntry.serialMac,
            condition,
            notes: notes.trim(),
          }),
        });
        showToast(
          condition === 'BUENO'
            ? 'Producto devuelto al almacén'
            : 'Producto dado de baja de la mochila',
          'success',
        );
        setSelectedEntryKey('');
        setNotes('');
        setQty('1');
      } else {
        if (!selectedEntry) {
          showToast('Selecciona un ítem a transferir', 'warning');
          setSubmitting(false);
          return;
        }
        if (!targetUserId || targetUserId === selectedUserId) {
          showToast('Selecciona un usuario destino diferente', 'warning');
          setSubmitting(false);
          return;
        }
        await apiRequest('/inventory/transfer', {
          method: 'POST',
          body: JSON.stringify({
            fromUserId: selectedUserId,
            toUserId: targetUserId,
            productId: selectedEntry.productId,
            quantity: numQty,
            variantName: selectedEntry.variantName,
            serialMac: selectedEntry.serialMac,
            notes: notes.trim(),
          }),
        });
        showToast('Transferencia entre mochilas registrada', 'success');
        setSelectedEntryKey('');
        setNotes('');
        setQty('1');
      }
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo completar la operación', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full h-10 px-3 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13px] text-[var(--loa-text)] transition-colors';
  const labelCls = 'block text-[12px] font-semibold text-[var(--loa-text)] mb-1.5';

  if (loading) {
    return (
      <div className="loa-card py-20 flex items-center justify-center">
        <Loader2 size={24} className="animate-spin text-[var(--loa-text-muted)]" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_400px] gap-4 items-start">
      {/* Columna Izquierda: Operación */}
      <form onSubmit={handleSubmit} className="loa-card p-4 sm:p-5 space-y-5">
        {/* Selector de modo */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[var(--loa-surface-muted)] border border-[var(--loa-border)]">
          {(
            [
              { id: 'assign', label: 'Asignar', icon: ArrowUpRight },
              { id: 'unassign', label: 'Desasignar', icon: ArrowDownLeft },
              { id: 'transfer', label: 'Transferir', icon: ArrowRightLeft },
            ] as const
          ).map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id);
                  setSelectedEntryKey('');
                  setQty('1');
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-[13px] font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--loa-surface)] text-[var(--loa-text)] shadow-sm border border-[var(--loa-border)]'
                    : 'text-[var(--loa-text-muted)] hover:text-[var(--loa-text)]'
                }`}
              >
                <Icon size={15} />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Selector de usuario(s) */}
        <div className={`grid grid-cols-1 ${mode === 'transfer' ? 'sm:grid-cols-2' : ''} gap-3.5`}>
          <div>
            <label className={labelCls}>
              {mode === 'assign'
                ? 'Asignar al usuario'
                : mode === 'unassign'
                ? 'Devolver desde mochila de'
                : 'Técnico / Usuario origen'}
            </label>
            <CustomSelect
              value={selectedUserId}
              onChange={(v) => {
                setSelectedUserId(v);
                setSelectedEntryKey('');
              }}
              options={backpacks.map((u) => ({
                value: u.userId,
                label: `${u.name} (${u.totalItems} ítems)`,
              }))}
            />
          </div>

          {mode === 'transfer' && (
            <div>
              <label className={labelCls}>Técnico / Usuario destino</label>
              <CustomSelect
                value={targetUserId}
                onChange={setTargetUserId}
                options={backpacks
                  .filter((u) => u.userId !== selectedUserId)
                  .map((u) => ({
                    value: u.userId,
                    label: `${u.name} (${u.totalItems} ítems)`,
                  }))}
              />
            </div>
          )}
        </div>

        {/* Escáner rápido */}
        <div className="p-3.5 rounded-2xl border border-dashed border-[var(--loa-border-strong)] bg-[var(--loa-surface-muted)]/35 space-y-2">
          <label className="text-[12px] font-semibold text-[var(--loa-text)] flex items-center gap-1.5">
            <ScanLine size={14} className="text-[var(--loa-accent)]" />
            Escáner rápido (código de barras, serial o SKU)
          </label>
          <div className="flex gap-2">
            <input
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleScanLookup(scanInput);
                }
              }}
              placeholder="Escanea y presiona Enter..."
              className={`${inputCls} font-mono`}
            />
            <button
              type="button"
              onClick={() => handleScanLookup(scanInput)}
              disabled={!scanInput.trim()}
              className="shrink-0 px-4 h-10 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-semibold text-[var(--loa-text)] cursor-pointer disabled:opacity-40"
            >
              Buscar
            </button>
          </div>
        </div>

        {/* Contenido específico por modo */}
        {mode === 'assign' ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className={labelCls}>Producto disponible en almacén</label>
                <span className="text-[11.5px] text-[var(--loa-text-muted)]">
                  {filteredProducts.length} con stock
                </span>
              </div>
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)] pointer-events-none"
                />
                <input
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Filtrar por nombre, SKU o código de barras..."
                  className={`${inputCls} pl-9`}
                />
              </div>

              <div className="max-h-56 overflow-y-auto rounded-2xl border border-[var(--loa-border)] divide-y divide-[var(--loa-border)] bg-[var(--loa-surface)]">
                {filteredProducts.length === 0 ? (
                  <p className="py-8 text-center text-[12.5px] text-[var(--loa-text-muted)]">
                    No hay productos con stock disponible.
                  </p>
                ) : (
                  filteredProducts.map((p) => {
                    const meta = TYPE_META[p.productType] || TYPE_META.SIMPLE;
                    const active = selectedProductId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedProductId(p.id);
                          setVariantName(
                            p.productType === 'EPP' && p.variants?.[0]?.name
                              ? p.variants[0].name
                              : '',
                          );
                          setQty('1');
                        }}
                        className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--loa-accent-soft)]/50'
                            : 'hover:bg-[var(--loa-surface-hover)]/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-semibold text-[var(--loa-text)] truncate">
                              {p.name}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded-md border text-[10px] font-semibold shrink-0 ${meta.cls}`}>
                              {meta.label}
                            </span>
                          </div>
                          <p className="text-[11px] font-mono text-[var(--loa-text-muted)] truncate mt-0.5">
                            {p.code}
                            {p.barcode ? ` · ${p.barcode}` : ''}
                          </p>
                        </div>
                        <span className="text-[12px] font-semibold text-[var(--loa-text)] tabular-nums shrink-0">
                          {p.stock} {p.unit}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {selectedProduct && (
              <div className="p-4 rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/30 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>
                    Cantidad ({selectedProduct.unit})
                  </label>
                  <input
                    type="number"
                    min={selectedProduct.productType === 'BULK' ? 0.01 : 1}
                    max={Number(selectedProduct.stock) || 1}
                    step={selectedProduct.productType === 'BULK' && selectedProduct.bulkConfig?.allowDecimals ? '0.01' : '1'}
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className={inputCls}
                  />
                </div>

                {selectedProduct.productType === 'EPP' && Array.isArray(selectedProduct.variants) && selectedProduct.variants.length > 0 ? (
                  <div>
                    <label className={labelCls}>Talla / Variante</label>
                    <CustomSelect
                      value={variantName}
                      onChange={setVariantName}
                      options={selectedProduct.variants.map((v) => ({
                        value: v.name,
                        label: `${v.name} (${v.qty} disp.)`,
                      }))}
                    />
                  </div>
                ) : (
                  <div>
                    <label className={labelCls}>Serial / MAC / Código barras</label>
                    <input
                      value={serialMac}
                      onChange={(e) => setSerialMac(e.target.value)}
                      placeholder="Opcional"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                )}

                <div>
                  <label className={labelCls}>Nota / Observación</label>
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ej: Ruta norte"
                    className={inputCls}
                  />
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className={labelCls}>
                {mode === 'unassign'
                  ? 'Selecciona el ítem a devolver / retirar'
                  : 'Selecciona el ítem a transferir'}
              </label>
              <div className="max-h-56 overflow-y-auto rounded-2xl border border-[var(--loa-border)] divide-y divide-[var(--loa-border)] bg-[var(--loa-surface)]">
                {!activeUser || activeUser.items.length === 0 ? (
                  <p className="py-8 text-center text-[12.5px] text-[var(--loa-text-muted)]">
                    Este usuario no tiene productos en su mochila.
                  </p>
                ) : (
                  activeUser.items.map((item) => {
                    const meta = TYPE_META[item.productType];
                    const active = selectedEntryKey === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setSelectedEntryKey(item.key);
                          setQty(String(item.productType === 'BULK' ? item.quantity : 1));
                        }}
                        className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--loa-accent-soft)]/50'
                            : 'hover:bg-[var(--loa-surface-hover)]/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-semibold text-[var(--loa-text)] truncate">
                              {item.name}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded-md border text-[10px] font-semibold shrink-0 ${meta.cls}`}>
                              {meta.label}
                            </span>
                          </div>
                          <p className="text-[11px] font-mono text-[var(--loa-text-muted)] truncate mt-0.5">
                            {item.code}
                            {item.variantName ? ` · ${item.variantName}` : ''}
                            {item.serialMac ? ` · SN: ${item.serialMac}` : ''}
                          </p>
                        </div>
                        <span className="text-[12px] font-semibold text-[var(--loa-text)] tabular-nums shrink-0">
                          {item.quantity} {item.unit}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {selectedEntry && (
              <div className={`p-4 rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/30 grid grid-cols-1 ${mode === 'unassign' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
                <div>
                  <label className={labelCls}>
                    Cantidad (máx. {selectedEntry.quantity})
                  </label>
                  <input
                    type="number"
                    min={selectedEntry.productType === 'BULK' ? 0.01 : 1}
                    max={selectedEntry.quantity}
                    step={selectedEntry.productType === 'BULK' ? '0.01' : '1'}
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className={inputCls}
                  />
                </div>

                {mode === 'unassign' && (
                  <div>
                    <label className={labelCls}>Estado al devolver</label>
                    <CustomSelect
                      value={condition}
                      onChange={(v) => setCondition(v as ReturnCondition)}
                      options={[
                        { value: 'BUENO', label: 'Buen estado (vuelve a stock)' },
                        { value: 'DANADO', label: 'Dañado / Defectuoso (merma)' },
                        { value: 'EXTRAVIADO', label: 'Extraviado (incidencia)' },
                      ]}
                    />
                  </div>
                )}

                <div>
                  <label className={labelCls}>Motivo / Nota</label>
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Opcional"
                    className={inputCls}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={submitting}
            className={`${primaryBtn.className} disabled:opacity-45`}
            style={primaryBtn.style}
          >
            {submitting ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
            {mode === 'assign'
              ? 'Asignar a mochila'
              : mode === 'unassign'
              ? condition === 'BUENO'
                ? 'Devolver al almacén'
                : 'Registrar baja'
              : 'Transferir entre mochilas'}
          </button>
        </div>
      </form>

      {/* Columna Derecha: Resumen en vivo de la mochila del usuario seleccionado */}
      <div className="loa-card overflow-hidden flex flex-col max-h-[calc(100vh-200px)]">
        <div className="p-4 border-b border-[var(--loa-border)] flex items-center gap-3">
          {activeUser?.avatarUrl ? (
            <img
              src={activeUser.avatarUrl}
              alt={activeUser.name}
              className="w-10 h-10 rounded-full object-cover border border-[var(--loa-border)] shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)] font-bold text-[13px] flex items-center justify-center shrink-0">
              {getInitials(activeUser?.name || '?')}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-[var(--loa-text)] truncate">
              {activeUser?.name || 'Selecciona un usuario'}
            </p>
            <p className="text-[11.5px] text-[var(--loa-text-muted)]">
              {activeUser
                ? `${activeUser.totalItems} producto(s) · S/ ${activeUser.totalValue.toFixed(2)} en custodia`
                : 'Sin usuario seleccionado'}
            </p>
          </div>
          {activeUser && activeUser.alertsCount > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 text-[11px] font-semibold shrink-0">
              <AlertTriangle size={12} />
              {activeUser.alertsCount}
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {!activeUser || activeUser.items.length === 0 ? (
            <div className="py-12 text-center flex flex-col items-center gap-2">
              <Package size={24} className="text-[var(--loa-text-muted)]" />
              <p className="text-[13px] font-medium text-[var(--loa-text)]">Mochila vacía</p>
              <p className="text-[12px] text-[var(--loa-text-muted)]">
                Asigna productos desde el panel izquierdo.
              </p>
            </div>
          ) : (
            (['SIMPLE', 'BULK', 'EPP'] as const).map((typeKey) => {
              const list = groupedUserItems[typeKey];
              if (list.length === 0) return null;
              const meta = TYPE_META[typeKey];
              const Icon = meta.icon;
              return (
                <div key={typeKey} className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--loa-text-muted)]">
                    <Icon size={13} />
                    <span>{meta.label}</span>
                    <span>({list.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {list.map((item) => (
                      <div
                        key={item.key}
                        className="p-2.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/30 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[12.5px] font-semibold text-[var(--loa-text)] truncate">
                            {item.name}
                          </p>
                          <p className="text-[10.5px] font-mono text-[var(--loa-text-muted)] truncate">
                            {item.code}
                            {item.variantName ? ` · ${item.variantName}` : ''}
                            {item.serialMac ? ` · ${item.serialMac}` : ''}
                          </p>
                          {item.alerts.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {item.alerts.map((a, idx) => (
                                <span
                                  key={idx}
                                  className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold ${
                                    a.severity === 'danger'
                                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                                  }`}
                                >
                                  {a.label}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-[12.5px] font-bold text-[var(--loa-text)] tabular-nums">
                            {item.quantity} {item.unit}
                          </p>
                          <p className="text-[10px] text-[var(--loa-text-muted)] tabular-nums">
                            {CURRENCY_SYMBOLS[item.currency] || item.currency} {item.totalValue.toFixed(2)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/30 flex items-center gap-1.5 text-[11px] text-[var(--loa-text-muted)]">
          <UserCheck size={13} />
          <span>Todo movimiento queda trazado en Historial</span>
        </div>
      </div>
    </div>
  );
}

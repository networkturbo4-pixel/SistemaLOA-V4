import { useEffect, useState, useCallback, useMemo, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  Loader2,
  Box,
  Scale,
  ShieldCheck,
  AlertTriangle,
  ArrowDownLeft,
  ArrowRightLeft,
  Package,
  X,
  Check,
  RefreshCw,
} from 'lucide-react';
import { useDesign, getModalStyleClass } from '../context/DesignContext';
import { apiRequest, getInitials } from '../lib/api';
import type {
  BackpackEntry,
  BackpackResponse,
  BackpackUserSummary,
} from '../types';
import { CustomSelect } from '../components/CustomSelect';

type TypeFilter = 'ALL' | 'SIMPLE' | 'BULK' | 'EPP';
type ReturnCondition = 'BUENO' | 'DANADO' | 'EXTRAVIADO';

const CURRENCY_SYMBOLS: Record<string, string> = { PEN: 'S/', USD: '$', EUR: '€' };

const TYPE_META = {
  SIMPLE: {
    label: 'Simple',
    subtitle: 'Routers, ONUs, switches y equipos unitarios',
    icon: Box,
    pillCls: 'bg-blue-500/12 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/60',
  },
  BULK: {
    label: 'A Granel',
    subtitle: 'Cables, fibra, conectores y consumibles por medida',
    icon: Scale,
    pillCls: 'bg-violet-500/12 text-violet-600 dark:text-violet-400 border-violet-200 dark:border-violet-800/60',
  },
  EPP: {
    label: 'EPP / Seg.',
    subtitle: 'Cascos, arneses, botas y protección personal',
    icon: ShieldCheck,
    pillCls: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/60',
  },
} as const;

export function BackpackPage() {
  const { design, showToast, getButtonClasses } = useDesign();
  const primaryBtn = getButtonClasses();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [backpacks, setBackpacks] = useState<BackpackUserSummary[]>([]);
  const [canViewAll, setCanViewAll] = useState(false);
  const [canAssign, setCanAssign] = useState(false);

  const [userSearch, setUserSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');

  // Action modal (Devolver / Transferir)
  const [actionMode, setActionMode] = useState<'return' | 'transfer' | null>(null);
  const [actionItem, setActionItem] = useState<BackpackEntry | null>(null);
  const [actionQty, setActionQty] = useState('1');
  const [actionCondition, setActionCondition] = useState<ReturnCondition>('BUENO');
  const [actionTargetUserId, setActionTargetUserId] = useState('');
  const [actionNotes, setActionNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadBackpacks = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await apiRequest<BackpackResponse>('/inventory/backpack');
      setBackpacks(res.backpacks || []);
      setCanViewAll(Boolean(res.canViewAll));
      setCanAssign(Boolean(res.canAssign));
      setSelectedUserId((prev) =>
        prev && res.backpacks.some((b) => b.userId === prev)
          ? prev
          : res.backpacks?.[0]?.userId || '',
      );
    } catch (err) {
      if (!silent) {
        showToast(err instanceof Error ? err.message : 'Error al cargar mochilas', 'error');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadBackpacks(false);
  }, [loadBackpacks]);

  // Actualización en tiempo real mediante SSE
  useEffect(() => {
    const es = new EventSource('/api/inventory/backpack/stream', { withCredentials: true });

    const onConnected = () => setSseConnected(true);
    const onUpdated = () => {
      loadBackpacks(true);
    };
    const onError = () => setSseConnected(false);

    es.addEventListener('connected', onConnected);
    es.addEventListener('backpack-updated', onUpdated);
    es.onerror = onError;

    return () => {
      es.removeEventListener('connected', onConnected);
      es.removeEventListener('backpack-updated', onUpdated);
      es.close();
      setSseConnected(false);
    };
  }, [loadBackpacks]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return backpacks;
    return backpacks.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q),
    );
  }, [backpacks, userSearch]);

  const activeUser = useMemo(
    () => backpacks.find((u) => u.userId === selectedUserId) || null,
    [backpacks, selectedUserId],
  );

  const groupedItems = useMemo(() => {
    const list = activeUser?.items || [];
    return {
      SIMPLE: list.filter((i) => i.productType === 'SIMPLE'),
      BULK: list.filter((i) => i.productType === 'BULK'),
      EPP: list.filter((i) => i.productType === 'EPP'),
    };
  }, [activeUser]);

  const openActionModal = (mode: 'return' | 'transfer', item: BackpackEntry) => {
    setActionMode(mode);
    setActionItem(item);
    setActionQty(String(item.productType === 'BULK' ? item.quantity : 1));
    setActionCondition('BUENO');
    const firstOther = backpacks.find((u) => u.userId !== selectedUserId);
    setActionTargetUserId(firstOther?.userId || '');
    setActionNotes('');
  };

  const closeActionModal = () => {
    setActionMode(null);
    setActionItem(null);
  };

  const handleActionSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!actionMode || !actionItem || !activeUser) return;
    const qty = Number(actionQty) || 0;
    if (qty <= 0 || qty > actionItem.quantity) {
      showToast(`Cantidad inválida (máx. ${actionItem.quantity})`, 'warning');
      return;
    }

    setSubmitting(true);
    try {
      if (actionMode === 'return') {
        await apiRequest('/inventory/unassign', {
          method: 'POST',
          body: JSON.stringify({
            userId: activeUser.userId,
            productId: actionItem.productId,
            quantity: qty,
            variantName: actionItem.variantName,
            serialMac: actionItem.serialMac,
            condition: actionCondition,
            notes: actionNotes.trim(),
          }),
        });
        showToast(
          actionCondition === 'BUENO'
            ? 'Producto devuelto al almacén'
            : 'Producto retirado de la mochila',
          'success',
        );
      } else {
        if (!actionTargetUserId) {
          showToast('Selecciona un usuario destino', 'warning');
          setSubmitting(false);
          return;
        }
        await apiRequest('/inventory/transfer', {
          method: 'POST',
          body: JSON.stringify({
            fromUserId: activeUser.userId,
            toUserId: actionTargetUserId,
            productId: actionItem.productId,
            quantity: qty,
            variantName: actionItem.variantName,
            serialMac: actionItem.serialMac,
            notes: actionNotes.trim(),
          }),
        });
        showToast('Transferencia realizada con éxito', 'success');
      }
      closeActionModal();
      await loadBackpacks();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error en la operación', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const visibleSections = (['SIMPLE', 'BULK', 'EPP'] as const).filter(
    (k) => typeFilter === 'ALL' || typeFilter === k,
  );

  return (
    <div className="space-y-4">
      {!canViewAll && (
        <div className="flex items-center justify-end gap-2">
          <span
            className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--loa-text-muted)]"
            title={sseConnected ? 'Actualización en tiempo real activa' : 'Reconectando...'}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                sseConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
              }`}
            />
            {sseConnected ? 'En vivo' : 'Sin conexión live'}
          </span>
          <button
            type="button"
            onClick={() => loadBackpacks(true)}
            title="Actualizar mochila"
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium text-[var(--loa-text)] cursor-pointer"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            Actualizar
          </button>
        </div>
      )}

      {loading && backpacks.length === 0 ? (
        <div className="loa-card py-24 flex items-center justify-center">
          <Loader2 size={24} className="animate-spin text-[var(--loa-text-muted)]" />
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 gap-4 items-start ${
            canViewAll ? 'lg:grid-cols-[310px_minmax(0,1fr)]' : ''
          }`}
        >
          {/* Lista de usuarios (solo cuando puede ver todos) */}
          {canViewAll && (
            <div className="loa-card overflow-hidden flex flex-col max-h-[calc(100vh-110px)]">
              <div className="p-3 border-b border-[var(--loa-border)] flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)] pointer-events-none"
                  />
                  <input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Buscar usuario o rol..."
                    className="w-full h-9 pl-8 pr-3 rounded-xl bg-[var(--loa-surface-muted)]/60 border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[12.5px] text-[var(--loa-text)]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => loadBackpacks(true)}
                  title={
                    sseConnected
                      ? 'Actualizar (En vivo vía SSE activo)'
                      : 'Actualizar mochilas'
                  }
                  className="relative shrink-0 w-9 h-9 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] flex items-center justify-center text-[var(--loa-text-secondary)] cursor-pointer transition-colors"
                >
                  <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
                  <span
                    className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ring-2 ring-[var(--loa-surface)] ${
                      sseConnected ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-[var(--loa-border)]">
                {filteredUsers.map((u) => {
                  const active = u.userId === selectedUserId;
                  return (
                    <button
                      key={u.userId}
                      type="button"
                      onClick={() => setSelectedUserId(u.userId)}
                      className={`w-full px-3.5 py-3 flex items-center gap-3 text-left cursor-pointer transition-colors ${
                        active
                          ? 'bg-[var(--loa-accent-soft)]/55'
                          : 'hover:bg-[var(--loa-surface-hover)]/60'
                      }`}
                    >
                      {u.avatarUrl ? (
                        <img
                          src={u.avatarUrl}
                          alt={u.name}
                          className="w-9 h-9 rounded-full object-cover border border-[var(--loa-border)] shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] text-[var(--loa-text-secondary)] font-semibold text-[12px] flex items-center justify-center shrink-0">
                          {getInitials(u.name)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-[var(--loa-text)] truncate">
                          {u.name}
                        </p>
                        <p className="text-[11px] text-[var(--loa-text-muted)] truncate">
                          {u.role} · {u.totalItems} ítems
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="text-[11.5px] font-semibold text-[var(--loa-text)] tabular-nums">
                          S/ {u.totalValue.toFixed(0)}
                        </span>
                        {u.alertsCount > 0 && (
                          <span
                            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9.5px] font-bold ${
                              u.dangerAlertsCount > 0
                                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            <AlertTriangle size={9} />
                            {u.alertsCount}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Detalle de mochila seleccionada */}
          <div className="space-y-4 min-w-0">
            {activeUser ? (
              <>
                {/* KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
                  <div className="loa-card p-3.5">
                    <p className="text-[11px] text-[var(--loa-text-muted)]">Total ítems</p>
                    <p className="text-[20px] font-bold text-[var(--loa-text)] tabular-nums leading-tight mt-0.5">
                      {activeUser.totalItems}
                    </p>
                  </div>
                  <div className="loa-card p-3.5">
                    <p className="text-[11px] text-blue-600 dark:text-blue-400">Simple</p>
                    <p className="text-[20px] font-bold text-[var(--loa-text)] tabular-nums leading-tight mt-0.5">
                      {activeUser.countsByType.SIMPLE}
                    </p>
                  </div>
                  <div className="loa-card p-3.5">
                    <p className="text-[11px] text-violet-600 dark:text-violet-400">A Granel</p>
                    <p className="text-[20px] font-bold text-[var(--loa-text)] tabular-nums leading-tight mt-0.5">
                      {activeUser.countsByType.BULK}
                    </p>
                  </div>
                  <div className="loa-card p-3.5">
                    <p className="text-[11px] text-amber-600 dark:text-amber-400">EPP / Seg.</p>
                    <p className="text-[20px] font-bold text-[var(--loa-text)] tabular-nums leading-tight mt-0.5">
                      {activeUser.countsByType.EPP}
                    </p>
                  </div>
                  <div className="loa-card p-3.5">
                    <p className="text-[11px] text-[var(--loa-text-muted)]">Valor custodia</p>
                    <p className="text-[18px] font-bold text-[var(--loa-text)] tabular-nums leading-tight mt-1">
                      S/ {activeUser.totalValue.toFixed(2)}
                    </p>
                  </div>
                  <div className="loa-card p-3.5">
                    <p className="text-[11px] text-[var(--loa-text-muted)]">Alertas EPP</p>
                    <p
                      className={`text-[20px] font-bold tabular-nums leading-tight mt-0.5 ${
                        activeUser.dangerAlertsCount > 0
                          ? 'text-rose-500'
                          : activeUser.alertsCount > 0
                          ? 'text-amber-500'
                          : 'text-[var(--loa-text)]'
                      }`}
                    >
                      {activeUser.alertsCount}
                    </p>
                  </div>
                </div>

                {/* Filtros por tipo */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'ALL', label: `Todos (${activeUser.totalItems})` },
                      { id: 'SIMPLE', label: `Simple (${activeUser.countsByType.SIMPLE})` },
                      { id: 'BULK', label: `A Granel (${activeUser.countsByType.BULK})` },
                      { id: 'EPP', label: `EPP / Seg. (${activeUser.countsByType.EPP})` },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setTypeFilter(pill.id)}
                      className={`px-3 py-1.5 rounded-full text-[12px] font-medium border cursor-pointer transition-colors ${
                        typeFilter === pill.id
                          ? 'bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] border-transparent'
                          : 'bg-[var(--loa-surface)] text-[var(--loa-text-secondary)] border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)]'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                {/* Secciones separadas por tipo */}
                {activeUser.items.length === 0 ? (
                  <div className="loa-card py-16 px-4 text-center flex flex-col items-center gap-2">
                    <Package size={28} className="text-[var(--loa-text-muted)]" strokeWidth={1.6} />
                    <p className="text-[14.5px] font-semibold text-[var(--loa-text)]">
                      {activeUser.name} no tiene productos asignados
                    </p>
                    <p className="text-[12.5px] text-[var(--loa-text-muted)]">
                      Asigna equipos, materiales o EPP desde Inventario → Asignar / Desasignar.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {visibleSections.map((typeKey) => {
                      const list = groupedItems[typeKey];
                      if (list.length === 0) return null;
                      const meta = TYPE_META[typeKey];
                      const Icon = meta.icon;
                      return (
                        <div key={typeKey} className="loa-card overflow-hidden">
                          <div className="px-4 py-3 border-b border-[var(--loa-border)] flex items-center justify-between gap-2 bg-[var(--loa-surface-muted)]/30">
                            <div className="flex items-center gap-2.5">
                              <span className={`w-8 h-8 rounded-xl border flex items-center justify-center ${meta.pillCls}`}>
                                <Icon size={16} />
                              </span>
                              <div>
                                <h3 className="text-[13.5px] font-semibold text-[var(--loa-text)] leading-tight">
                                  {meta.label} ({list.length})
                                </h3>
                                <p className="text-[11px] text-[var(--loa-text-muted)]">
                                  {meta.subtitle}
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="divide-y divide-[var(--loa-border)]">
                            {list.map((item) => {
                              const sym = CURRENCY_SYMBOLS[item.currency] || item.currency;
                              return (
                                <div
                                  key={item.key}
                                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--loa-surface-hover)]/40 transition-colors"
                                >
                                  <div className="flex items-center gap-3 min-w-0 flex-1">
                                    {item.photo ? (
                                      <img
                                        src={item.photo}
                                        alt={item.name}
                                        className="w-10 h-10 rounded-xl object-cover border border-[var(--loa-border)] shrink-0"
                                      />
                                    ) : (
                                      <div className="w-10 h-10 rounded-xl bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] flex items-center justify-center text-[var(--loa-text-muted)] shrink-0">
                                        <Icon size={16} />
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <p className="text-[13.5px] font-semibold text-[var(--loa-text)] truncate">
                                        {item.name}
                                      </p>
                                      <p className="text-[11.5px] font-mono text-[var(--loa-text-muted)] truncate">
                                        {item.code}
                                        {item.variantName ? ` · Talla/Var: ${item.variantName}` : ''}
                                        {item.serialMac ? ` · SN: ${item.serialMac}` : ''}
                                      </p>
                                      {item.alerts.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mt-1">
                                          {item.alerts.map((a, idx) => (
                                            <span
                                              key={idx}
                                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                                a.severity === 'danger'
                                                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                                              }`}
                                            >
                                              <AlertTriangle size={10} />
                                              {a.label}
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-3 shrink-0">
                                    <div className="text-right">
                                      <p className="text-[13.5px] font-bold text-[var(--loa-text)] tabular-nums">
                                        {item.quantity} {item.unit}
                                      </p>
                                      <p className="text-[11px] text-[var(--loa-text-muted)] tabular-nums">
                                        {sym} {item.totalValue.toFixed(2)}
                                      </p>
                                    </div>

                                    {canAssign && (
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => openActionModal('return', item)}
                                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[11.5px] font-medium text-[var(--loa-text)] cursor-pointer"
                                          title="Devolver al almacén o dar de baja"
                                        >
                                          <ArrowDownLeft size={13} />
                                          <span className="hidden sm:inline">Devolver</span>
                                        </button>
                                        {canViewAll && backpacks.length > 1 && (
                                          <button
                                            type="button"
                                            onClick={() => openActionModal('transfer', item)}
                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[11.5px] font-medium text-[var(--loa-text)] cursor-pointer"
                                            title="Transferir a otro usuario"
                                          >
                                            <ArrowRightLeft size={13} />
                                            <span className="hidden sm:inline">Transferir</span>
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <div className="loa-card py-16 text-center text-[13px] text-[var(--loa-text-muted)]">
                No hay usuarios disponibles.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal rápido: Devolver / Transferir */}
      <AnimatePresence>
        {actionMode && actionItem && activeUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
            onClick={closeActionModal}
          >
            <motion.form
              onSubmit={handleActionSubmit}
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className={`w-full max-w-md overflow-hidden ${getModalStyleClass(design.modalStyle)}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-[var(--loa-border)] flex items-center justify-between">
                <div>
                  <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)]">
                    {actionMode === 'return' ? 'Devolver / Retirar' : 'Transferir producto'}
                  </h3>
                  <p className="text-[12px] text-[var(--loa-text-muted)] truncate">
                    {actionItem.name} · {activeUser.name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeActionModal}
                  className="p-1.5 rounded-xl text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-5 space-y-3.5">
                <div>
                  <label className="block text-[12px] font-semibold text-[var(--loa-text)] mb-1.5">
                    Cantidad (disponible: {actionItem.quantity} {actionItem.unit})
                  </label>
                  <input
                    type="number"
                    min={actionItem.productType === 'BULK' ? 0.01 : 1}
                    max={actionItem.quantity}
                    step={actionItem.productType === 'BULK' ? '0.01' : '1'}
                    value={actionQty}
                    onChange={(e) => setActionQty(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13px] text-[var(--loa-text)]"
                  />
                </div>

                {actionMode === 'return' ? (
                  <div>
                    <label className="block text-[12px] font-semibold text-[var(--loa-text)] mb-1.5">
                      Estado al devolver
                    </label>
                    <CustomSelect
                      value={actionCondition}
                      onChange={(v) => setActionCondition(v as ReturnCondition)}
                      options={[
                        { value: 'BUENO', label: 'Buen estado (vuelve a stock)' },
                        { value: 'DANADO', label: 'Dañado / Defectuoso (merma)' },
                        { value: 'EXTRAVIADO', label: 'Extraviado (incidencia)' },
                      ]}
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-[12px] font-semibold text-[var(--loa-text)] mb-1.5">
                      Usuario destino
                    </label>
                    <CustomSelect
                      value={actionTargetUserId}
                      onChange={setActionTargetUserId}
                      options={backpacks
                        .filter((u) => u.userId !== activeUser.userId)
                        .map((u) => ({ value: u.userId, label: u.name }))}
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[12px] font-semibold text-[var(--loa-text)] mb-1.5">
                    Nota (opcional)
                  </label>
                  <input
                    value={actionNotes}
                    onChange={(e) => setActionNotes(e.target.value)}
                    placeholder="Motivo o observación..."
                    className="w-full h-10 px-3 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13px] text-[var(--loa-text)]"
                  />
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-[var(--loa-border)] flex justify-end gap-2 bg-[var(--loa-surface)]">
                <button
                  type="button"
                  onClick={closeActionModal}
                  className="px-4 h-9 rounded-xl border border-[var(--loa-border)] text-[12.5px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={primaryBtn.className}
                  style={primaryBtn.style}
                >
                  {submitting ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                  Confirmar
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

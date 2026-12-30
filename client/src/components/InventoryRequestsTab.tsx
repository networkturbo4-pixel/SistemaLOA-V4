import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  X,
  Loader2,
  Package,
  ArrowUpRight,
  ArrowDownLeft,
  Image as ImageIcon,
  Video,
  ClipboardList,
  RefreshCw,
} from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import { apiRequest } from '../lib/api';

interface RequestEvidence {
  type: 'image' | 'video';
  dataUrl: string;
  name?: string;
}

interface InventoryRequestRow {
  id: string;
  kind: 'REQUEST_MORE' | 'RETURN_REQUEST';
  status: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';
  userId: string;
  userName: string;
  productId: string;
  productName: string;
  productCode: string;
  productPhoto: string | null;
  unit: string;
  variantName: string;
  serialMac: string;
  quantity: number;
  condition?: 'BUENO' | 'DANADO' | 'EXTRAVIADO';
  notes: string;
  evidences: RequestEvidence[];
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

type FilterStatus = 'ALL' | 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';

export function InventoryRequestsTab() {
  const { showToast, confirmAction } = useDesign();

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<InventoryRequestRow[]>([]);
  const [filter, setFilter] = useState<FilterStatus>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewEv, setPreviewEv] = useState<RequestEvidence | null>(null);

  const loadRequests = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiRequest<{ requests: InventoryRequestRow[] }>('/inventory/requests');
      setRows(Array.isArray(res.requests) ? res.requests : []);
    } catch (err) {
      if (!silent) showToast(err instanceof Error ? err.message : 'Error cargando solicitudes', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadRequests(false);
    const es = new EventSource('/api/inventory/backpack/stream', { withCredentials: true });
    let timer: number | null = null;
    const onUpdated = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => loadRequests(true), 800);
    };
    es.addEventListener('backpack-updated', onUpdated);
    return () => {
      if (timer) window.clearTimeout(timer);
      es.removeEventListener('backpack-updated', onUpdated);
      es.close();
    };
  }, [loadRequests]);

  const handleDecide = (row: InventoryRequestRow, decision: 'APPROVE' | 'REJECT') => {
    const isApprove = decision === 'APPROVE';
    confirmAction({
      title: isApprove
        ? row.kind === 'REQUEST_MORE'
          ? 'Aprobar entrega de material'
          : 'Aprobar devolución'
        : 'Rechazar solicitud',
      description: isApprove
        ? row.kind === 'REQUEST_MORE'
          ? `Se descontarán ${row.quantity} ${row.unit} de almacén y pasarán a la mochila de ${row.userName}.`
          : `Se retirarán ${row.quantity} ${row.unit} de la mochila de ${row.userName}.`
        : `¿Rechazar la solicitud de ${row.userName} por ${row.productName}?`,
      confirmText: isApprove ? 'Aprobar' : 'Rechazar',
      destructive: !isApprove,
      onConfirm: async () => {
        setBusyId(row.id);
        try {
          await apiRequest(`/inventory/requests/${row.id}/decide`, {
            method: 'POST',
            body: JSON.stringify({ decision }),
          });
          showToast(isApprove ? 'Solicitud aprobada y aplicada' : 'Solicitud rechazada', 'success');
          await loadRequests(true);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'No se pudo procesar la solicitud', 'error');
        } finally {
          setBusyId(null);
        }
      },
    });
  };

  const pendingCount = rows.filter((r) => r.status === 'PENDIENTE').length;
  const filtered = filter === 'ALL' ? rows : rows.filter((r) => r.status === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'ALL', label: `Todas (${rows.length})` },
              { id: 'PENDIENTE', label: `Pendientes (${pendingCount})` },
              { id: 'APROBADA', label: 'Aprobadas' },
              { id: 'RECHAZADA', label: 'Rechazadas' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-full text-[12px] font-medium border cursor-pointer transition-colors ${
                filter === f.id
                  ? 'bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] border-transparent'
                  : 'bg-[var(--loa-surface)] border-[var(--loa-border)] text-[var(--loa-text-secondary)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => loadRequests(false)}
          className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Actualizar
        </button>
      </div>

      <div className="loa-card overflow-hidden">
        {loading ? (
          <div className="py-16 flex items-center justify-center">
            <Loader2 size={22} className="animate-spin text-[var(--loa-text-muted)]" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 px-4 text-center flex flex-col items-center gap-2">
            <ClipboardList size={26} className="text-[var(--loa-text-muted)]" />
            <p className="text-[14px] font-semibold">No hay solicitudes en esta vista</p>
            <p className="text-[12.5px] text-[var(--loa-text-muted)]">
              Las solicitudes y devoluciones que envíen los técnicos desde su Mochila aparecerán aquí en tiempo real.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead className="bg-[var(--loa-surface-muted)]/50 text-[var(--loa-text-muted)] text-[11px] uppercase tracking-wide">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tipo</th>
                  <th className="px-4 py-3 font-semibold">Producto</th>
                  <th className="px-4 py-3 font-semibold">Técnico</th>
                  <th className="px-4 py-3 font-semibold">Cantidad</th>
                  <th className="px-4 py-3 font-semibold">Evidencia</th>
                  <th className="px-4 py-3 font-semibold">Nota / Fecha</th>
                  <th className="px-4 py-3 font-semibold">Estado</th>
                  <th className="px-4 py-3 font-semibold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--loa-border)]">
                {filtered.map((row) => {
                  const busy = busyId === row.id;
                  return (
                    <tr key={row.id} className="hover:bg-[var(--loa-surface-hover)]/40">
                      <td className="px-4 py-3 whitespace-nowrap">
                        {row.kind === 'REQUEST_MORE' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-500/12 text-blue-600 dark:text-blue-400 text-[11px] font-semibold">
                            <ArrowUpRight size={12} /> Solicitud
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-400 text-[11px] font-semibold">
                            <ArrowDownLeft size={12} /> Devolución
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5 min-w-[180px]">
                          {row.productPhoto ? (
                            <img
                              src={row.productPhoto}
                              alt={row.productName}
                              className="w-9 h-9 rounded-lg object-cover border border-[var(--loa-border)] shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-lg bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text-muted)] shrink-0">
                              <Package size={15} />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{row.productName}</p>
                            <p className="text-[11px] font-mono text-[var(--loa-text-muted)] truncate">
                              {row.productCode}
                              {row.variantName ? ` · ${row.variantName}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-medium">{row.userName}</td>
                      <td className="px-4 py-3 whitespace-nowrap font-bold tabular-nums">
                        {row.quantity} {row.unit}
                        {row.condition && (
                          <span className="block text-[10.5px] font-normal text-[var(--loa-text-muted)]">
                            {row.condition}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {!row.evidences || row.evidences.length === 0 ? (
                          <span className="text-[11.5px] text-[var(--loa-text-muted)]">—</span>
                        ) : (
                          <div className="flex items-center gap-1">
                            {row.evidences.map((ev, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => setPreviewEv(ev)}
                                className="w-9 h-9 rounded-lg border border-[var(--loa-border)] bg-[var(--loa-surface-muted)] overflow-hidden flex items-center justify-center cursor-pointer hover:border-[var(--loa-accent)]"
                                title={ev.type === 'video' ? 'Ver video' : 'Ver foto'}
                              >
                                {ev.type === 'image' ? (
                                  <img src={ev.dataUrl} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  <Video size={14} className="text-[var(--loa-accent)]" />
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 max-w-[200px]">
                        <p className="truncate text-[12px]">{row.notes || '—'}</p>
                        <p className="text-[10.5px] text-[var(--loa-text-muted)]">
                          {new Date(row.createdAt).toLocaleString('es-PE')}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            row.status === 'APROBADA'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                              : row.status === 'RECHAZADA'
                              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {row.status === 'PENDIENTE' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDecide(row, 'APPROVE')}
                              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11.5px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {busy ? <Loader2 size={12} className="animate-spin" /> : <Check size={13} />}
                              Aprobar
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDecide(row, 'REJECT')}
                              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-rose-500/12 text-rose-600 hover:bg-rose-500/20 text-[11.5px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <X size={13} />
                              Rechazar
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[var(--loa-text-muted)]">
                            {row.reviewedBy || 'Procesada'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal preview de evidencia foto / video */}
      <AnimatePresence>
        {previewEv && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
            onClick={() => setPreviewEv(null)}
          >
            <div className="relative max-w-2xl w-full bg-[var(--loa-surface)] rounded-2xl overflow-hidden shadow-2xl p-2" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setPreviewEv(null)}
                className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
              {previewEv.type === 'image' ? (
                <img src={previewEv.dataUrl} alt="Evidencia" className="w-full max-h-[80vh] object-contain rounded-xl" />
              ) : (
                <video src={previewEv.dataUrl} controls autoPlay className="w-full max-h-[80vh] rounded-xl bg-black" />
              )}
              <div className="px-3 py-2 text-[11.5px] text-[var(--loa-text-muted)] flex items-center gap-1.5">
                {previewEv.type === 'image' ? <ImageIcon size={13} /> : <Video size={13} />}
                <span>{previewEv.name || 'Evidencia de devolución'}</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

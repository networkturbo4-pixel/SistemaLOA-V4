import { useEffect, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  ReceiptText,
  FileSignature,
  FileCheck2,
  ExternalLink,
  Copy,
  Check,
  Loader2,
  Plus,
  History,
  Printer,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useDesign } from '../context/DesignContext';
import {
  DEFAULT_CONTRACT_CONFIG,
  DEFAULT_RECEIPT_CONFIG,
  type ClientItem,
  type ContractConfig,
  type InstallationActItem,
  type ReceiptConfig,
  type ReceiptItem,
  type ServiceItem,
  type TenantInfo,
} from '../types';
import { ContractPreview, ReceiptPreview } from './DocumentTemplates';
import { InstallationActPreview } from './InstallationActPreview';

export type ClientDocTab = 'receipt' | 'contract' | 'act';

const CURRENCY_SYM: Record<string, string> = { PEN: 'S/', USD: '$', EUR: '€' };
const STATUS_OPTIONS = ['Emitido', 'Pagado', 'Vencido', 'Anulado'] as const;
const STATUS_CLS: Record<string, string> = {
  Pagado: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  Emitido: 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300',
  Vencido: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  Anulado: 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-400',
};

interface ClientDocumentsModalProps {
  open: boolean;
  initialTab: ClientDocTab;
  client: ClientItem | null;
  tenant?: TenantInfo | null;
  receiptConfig?: Partial<ReceiptConfig>;
  contractConfig?: Partial<ContractConfig>;
  onClose: () => void;
}

export function ClientDocumentsModal({
  open,
  initialTab,
  client,
  tenant,
  receiptConfig,
  contractConfig,
  onClose,
}: ClientDocumentsModalProps) {
  const { showToast, getButtonClasses } = useDesign();
  const primaryBtn = getButtonClasses();

  const [tab, setTab] = useState<ClientDocTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [copied, setCopied] = useState(false);

  const [receipts, setReceipts] = useState<ReceiptItem[]>([]);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptItem | null>(null);
  const [acts, setActs] = useState<InstallationActItem[]>([]);
  const [activeActId, setActiveActId] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  const loadDetails = useCallback(async () => {
    if (!client) return;
    setLoading(true);
    try {
      const [recRes, cliRes] = await Promise.all([
        apiRequest<{ receipts: ReceiptItem[] }>(`/clients/${client.id}/receipts`).catch(() => ({ receipts: [] })),
        apiRequest<{ client: ClientItem & { installationActs?: InstallationActItem[] } }>(`/clients/${client.id}`),
      ]);
      const recList = recRes.receipts || [];
      setReceipts(recList);
      setActiveReceipt(recList[0] || null);

      const actList = cliRes.client?.installationActs || [];
      setActs(actList);
      setActiveActId(actList[0]?.id || null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cargar documentos', 'error');
    } finally {
      setLoading(false);
    }
  }, [client, showToast]);

  useEffect(() => {
    if (open && client) {
      loadDetails();
    }
  }, [open, client, loadDetails]);

  if (!open || !client) return null;

  const activeAct = acts.find((a) => a.id === activeActId) || acts[0] || null;

  const publicPath =
    tab === 'receipt'
      ? `/p/recibo/${client.id}`
      : tab === 'contract'
      ? `/p/contrato/${client.id}`
      : `/p/acta/${activeAct?.id || client.id}`;

  const publicUrl = `${window.location.origin}${publicPath}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      showToast('Enlace público copiado', 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('No se pudo copiar el enlace', 'error');
    }
  };

  const handleIssueReceipt = async () => {
    setIssuing(true);
    try {
      const res = await apiRequest<{ receipt: ReceiptItem }>(`/clients/${client.id}/receipts`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      if (res.receipt) {
        setReceipts((prev) => [res.receipt, ...prev]);
        setActiveReceipt(res.receipt);
      }
      showToast(`Recibo ${res.receipt?.code || ''} emitido`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo emitir el recibo', 'error');
    } finally {
      setIssuing(false);
    }
  };

  const handleChangeReceiptStatus = async (receiptId: string, status: string) => {
    try {
      const res = await apiRequest<{ receipt: ReceiptItem }>(`/clients/${client.id}/receipts/${receiptId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (res.receipt) {
        setReceipts((prev) => prev.map((r) => (r.id === receiptId ? res.receipt : r)));
        if (activeReceipt?.id === receiptId) setActiveReceipt(res.receipt);
        showToast(`Estado actualizado a ${status}`, 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo actualizar', 'error');
    }
  };

  const mergedReceiptCfg: ReceiptConfig = {
    ...DEFAULT_RECEIPT_CONFIG,
    ...(receiptConfig || {}),
    style: client.receiptStyle || receiptConfig?.style || 'minimal',
  };

  const mergedContractCfg: ContractConfig = {
    ...DEFAULT_CONTRACT_CONFIG,
    ...(contractConfig || {}),
    style: client.contractStyle || contractConfig?.style || 'minimal',
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[90] flex items-center justify-center p-2.5 sm:p-4 bg-black/50 backdrop-blur-[3px]"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, y: 6 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className="w-full max-w-4xl max-h-[92dvh] rounded-2xl sm:rounded-[24px] bg-[var(--loa-bg)] border border-[var(--loa-border)] shadow-2xl flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header responsive */}
          <div className="px-4 sm:px-6 py-3.5 bg-[var(--loa-surface)] border-b border-[var(--loa-border)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)] truncate">
                  Documentos · {client.name}
                </h3>
                <p className="text-[11.5px] text-[var(--loa-text-muted)] font-mono truncate">
                  {client.docType}: {client.docNumber || '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="sm:hidden p-1.5 rounded-xl text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer shrink-0"
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--loa-surface-muted)]">
              {(
                [
                  { key: 'receipt', label: 'Recibo', icon: ReceiptText },
                  { key: 'contract', label: 'Contrato', icon: FileSignature },
                  { key: 'act', label: 'Acta', icon: FileCheck2 },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTab(item.key)}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--loa-surface)] text-[var(--loa-text)] shadow-xs'
                        : 'text-[var(--loa-text-muted)] hover:text-[var(--loa-text)]'
                    }`}
                  >
                    <Icon size={14} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex p-1.5 rounded-xl text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer shrink-0"
              aria-label="Cerrar"
            >
              <X size={18} />
            </button>
          </div>

          {/* Barra de vista pública */}
          <div className="px-4 sm:px-6 py-2.5 bg-[var(--loa-surface-muted)]/50 border-b border-[var(--loa-border)] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <span className="text-[11.5px] font-mono text-[var(--loa-text-secondary)] truncate max-w-full sm:max-w-[55%]">
              {publicPath}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium text-[var(--loa-text)] cursor-pointer"
              >
                {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                <span>{copied ? 'Copiado' : 'Copiar link'}</span>
              </button>
              <a
                href={publicPath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium text-[var(--loa-text)]"
              >
                <ExternalLink size={13} />
                <span>Vista pública</span>
              </a>
              <button
                type="button"
                onClick={() => window.open(publicPath, '_blank', 'noopener,noreferrer')}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium text-[var(--loa-text)] cursor-pointer"
                title="Abrir para imprimir"
              >
                <Printer size={13} />
              </button>
            </div>
          </div>

          {/* Contenido scrollable */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
            {loading ? (
              <div className="py-16 flex items-center justify-center">
                <Loader2 size={24} className="animate-spin text-[var(--loa-text-muted)]" />
              </div>
            ) : tab === 'receipt' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12.5px] font-medium text-[var(--loa-text-secondary)]">
                    {activeReceipt
                      ? `Mostrando: ${activeReceipt.code} (${activeReceipt.status})`
                      : 'Vista previa del recibo actual'}
                  </span>
                  <button
                    type="button"
                    disabled={issuing}
                    onClick={handleIssueReceipt}
                    className={`py-1.5 px-3 text-[12.5px] ${primaryBtn.className}`}
                    style={primaryBtn.style}
                  >
                    {issuing ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                    Emitir recibo
                  </button>
                </div>

                <ReceiptPreview
                  config={mergedReceiptCfg}
                  tenant={tenant}
                  client={{
                    ...client,
                    autoReceiptIssueDate: activeReceipt?.issueDate || client.autoReceiptIssueDate,
                  }}
                  service={
                    activeReceipt
                      ? ({
                          ...(client.service || {}),
                          name: activeReceipt.serviceName || client.service?.name || 'Servicio',
                          price: activeReceipt.amount,
                          currency: activeReceipt.currency,
                          billingCycle: activeReceipt.billingCycle,
                        } as ServiceItem)
                      : client.service
                  }
                  receiptNumber={activeReceipt?.code || 'REC-ACTUAL'}
                />

                {/* Historial de recibos emitidos */}
                <div className="rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface)] overflow-hidden">
                  <div className="px-4 py-3 border-b border-[var(--loa-border)] flex items-center gap-2">
                    <History size={15} className="text-[var(--loa-text-muted)]" />
                    <h4 className="text-[13px] font-semibold text-[var(--loa-text)]">
                      Historial de recibos emitidos ({receipts.length})
                    </h4>
                  </div>

                  {receipts.length === 0 ? (
                    <div className="py-8 px-4 text-center text-[12.5px] text-[var(--loa-text-muted)]">
                      No hay recibos emitidos aún. Haz clic en <strong>Emitir recibo</strong> para registrar el primero.
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--loa-border)]">
                      {receipts.map((r) => {
                        const isSelected = activeReceipt?.id === r.id;
                        return (
                          <div
                            key={r.id}
                            onClick={() => setActiveReceipt(r)}
                            className={`px-4 py-3 flex flex-wrap items-center justify-between gap-2 cursor-pointer transition-colors ${
                              isSelected ? 'bg-[var(--loa-accent-soft)]/35' : 'hover:bg-[var(--loa-surface-hover)]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[12.5px] font-semibold text-[var(--loa-text)]">
                                  {r.code}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium ${
                                    STATUS_CLS[r.status] || 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {r.status}
                                </span>
                              </div>
                              <p className="text-[11.5px] text-[var(--loa-text-muted)] mt-0.5">
                                Periodo: {r.period || '—'} · Emitido: {String(r.issueDate).slice(0, 10)}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                              <span className="font-semibold text-[13px] text-[var(--loa-text)] tabular-nums">
                                {CURRENCY_SYM[r.currency] || r.currency} {Number(r.amount).toFixed(2)}
                              </span>
                              <div className="flex items-center gap-1">
                                {STATUS_OPTIONS.map((st) => (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => handleChangeReceiptStatus(r.id, st)}
                                    className={`hidden sm:inline-flex px-2 py-1 rounded-lg text-[10.5px] font-medium cursor-pointer border transition-colors ${
                                      r.status === st
                                        ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)]'
                                        : 'border-[var(--loa-border)] text-[var(--loa-text-muted)] hover:text-[var(--loa-text)]'
                                    }`}
                                  >
                                    {st}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : tab === 'contract' ? (
              <ContractPreview
                config={mergedContractCfg}
                tenant={tenant}
                client={{
                  ...client,
                  clientSignature: activeAct?.clientSignature || '',
                }}
                service={client.service}
                installAddress={activeAct?.installAddress || client.address}
              />
            ) : acts.length === 0 ? (
              <div className="py-16 px-4 text-center rounded-2xl border border-dashed border-[var(--loa-border-strong)] bg-[var(--loa-surface)]">
                <FileCheck2 size={28} className="mx-auto mb-2 text-[var(--loa-text-muted)]" />
                <p className="text-[14px] font-medium text-[var(--loa-text)]">
                  Este cliente aún no tiene actas de instalación
                </p>
                <p className="text-[12.5px] text-[var(--loa-text-muted)] mt-1">
                  Puedes registrar una desde el módulo de Actas o al editar el cliente.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {acts.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {acts.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setActiveActId(a.id)}
                        className={`shrink-0 px-3 py-1.5 rounded-full text-[12px] font-mono font-medium border cursor-pointer ${
                          activeAct?.id === a.id
                            ? 'bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] border-transparent'
                            : 'bg-[var(--loa-surface)] text-[var(--loa-text-secondary)] border-[var(--loa-border)]'
                        }`}
                      >
                        {a.code || 'ACTA'}
                      </button>
                    ))}
                  </div>
                )}
                {activeAct && <InstallationActPreview act={activeAct} tenant={tenant} />}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

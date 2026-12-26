import { useEffect, useState } from 'react';
import { Printer, Loader2, AlertCircle, History, ReceiptText } from 'lucide-react';
import {
  DEFAULT_CONTRACT_CONFIG,
  DEFAULT_RECEIPT_CONFIG,
  type ContractConfig,
  type InstallationActItem,
  type ReceiptConfig,
  type ReceiptItem,
  type ServiceItem,
  type TenantInfo,
} from '../types';
import { ContractPreview, ReceiptPreview } from '../components/DocumentTemplates';
import { InstallationActPreview } from '../components/InstallationActPreview';

const CURRENCY_SYM: Record<string, string> = { PEN: 'S/', USD: '$', EUR: '€' };

const STATUS_BADGE: Record<string, string> = {
  Pagado: 'bg-emerald-100 text-emerald-800',
  Emitido: 'bg-blue-100 text-blue-800',
  Vencido: 'bg-amber-100 text-amber-800',
  Anulado: 'bg-slate-200 text-slate-600 line-through',
};

interface PublicDocumentPageProps {
  kind: 'receipt' | 'contract' | 'act';
  id: string;
}

export function PublicDocumentPage({ kind, id }: PublicDocumentPageProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tenant, setTenant] = useState<TenantInfo | null>(null);

  // Receipt
  const [receiptCfg, setReceiptCfg] = useState<ReceiptConfig>(DEFAULT_RECEIPT_CONFIG);
  const [client, setClient] = useState<any>(null);
  const [service, setService] = useState<ServiceItem | null>(null);
  const [history, setHistory] = useState<ReceiptItem[]>([]);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptItem | null>(null);

  // Contract
  const [contractCfg, setContractCfg] = useState<ContractConfig>(DEFAULT_CONTRACT_CONFIG);
  const [installAddress, setInstallAddress] = useState('');

  // Act
  const [act, setAct] = useState<InstallationActItem | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const endpoint =
      kind === 'receipt'
        ? `/api/public/receipt/${id}`
        : kind === 'contract'
        ? `/api/public/contract/${id}`
        : `/api/public/act/${id}`;

    fetch(endpoint)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Documento no disponible.');
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        setTenant(data.tenant || null);

        if (kind === 'receipt') {
          setReceiptCfg({ ...DEFAULT_RECEIPT_CONFIG, ...(data.receiptConfig || {}) });
          setClient(data.client || null);
          setService(data.service || null);
          setHistory(Array.isArray(data.history) ? data.history : []);
          setActiveReceipt(data.currentReceipt || null);
          document.title = `Recibo · ${data.client?.name || ''} · ${data.tenant?.name || 'SISTEMA LOA'}`;
        } else if (kind === 'contract') {
          setContractCfg({ ...DEFAULT_CONTRACT_CONFIG, ...(data.contractConfig || {}) });
          setClient(data.client || null);
          setService(data.service || null);
          setInstallAddress(data.installAddress || data.client?.address || '');
          document.title = `Contrato · ${data.client?.name || ''} · ${data.tenant?.name || 'SISTEMA LOA'}`;
        } else {
          setAct(data.act || null);
          document.title = `Acta ${data.act?.code || ''} · ${data.tenant?.name || 'SISTEMA LOA'}`;
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Error al cargar el documento.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [kind, id]);

  const title =
    kind === 'receipt'
      ? 'Recibo de Servicio'
      : kind === 'contract'
      ? 'Contrato de Servicio'
      : 'Acta de Instalación';

  return (
    <div className="min-h-screen bg-[#f4f5f7] text-[#111318] py-6 px-3 sm:px-6 print:bg-white print:p-0">
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Barra pública superior */}
        <div className="print:hidden bg-white border border-slate-200 rounded-2xl px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {tenant?.logoUrl && (
              <img src={tenant.logoUrl} alt={tenant.name} className="h-7 object-contain shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold truncate">{title}</p>
              <p className="text-[11.5px] text-slate-500 truncate">{tenant?.name || 'Vista pública'}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#111318] text-white text-[13px] font-medium hover:opacity-90 cursor-pointer shrink-0"
          >
            <Printer size={15} />
            Imprimir / PDF
          </button>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 py-20 flex flex-col items-center gap-3">
            <Loader2 size={24} className="animate-spin text-slate-400" />
            <p className="text-[13px] text-slate-500">Cargando documento...</p>
          </div>
        ) : error ? (
          <div className="bg-white rounded-2xl border border-rose-200 py-16 px-6 flex flex-col items-center text-center gap-3">
            <AlertCircle size={28} className="text-rose-500" />
            <h2 className="text-[16px] font-semibold text-slate-900">Documento no disponible</h2>
            <p className="text-[13px] text-slate-500 max-w-sm">{error}</p>
          </div>
        ) : (
          <>
            {kind === 'receipt' && (
              <div className="space-y-4">
                <ReceiptPreview
                  config={receiptCfg}
                  tenant={tenant}
                  client={
                    client
                      ? {
                          ...client,
                          autoReceiptIssueDate: activeReceipt?.issueDate || client.autoReceiptIssueDate,
                        }
                      : null
                  }
                  service={
                    activeReceipt
                      ? ({
                          ...(service || {}),
                          name: activeReceipt.serviceName || service?.name || 'Servicio',
                          price: activeReceipt.amount,
                          currency: activeReceipt.currency,
                          billingCycle: activeReceipt.billingCycle,
                        } as ServiceItem)
                      : service
                  }
                  receiptNumber={activeReceipt?.code || 'REC-ACTUAL'}
                />

                {/* Historial de recibos emitidos */}
                <div className="print:hidden bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                  <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center gap-2">
                    <History size={16} className="text-slate-500" />
                    <h3 className="text-[13.5px] font-semibold text-slate-900">
                      Historial de recibos emitidos ({history.length})
                    </h3>
                  </div>

                  {history.length === 0 ? (
                    <div className="py-10 px-4 text-center text-[12.5px] text-slate-500">
                      <ReceiptText size={20} className="mx-auto mb-2 text-slate-300" />
                      Aún no se han emitido recibos registrados en el historial.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {history.map((r) => {
                        const isCurrent = activeReceipt?.id === r.id;
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setActiveReceipt(r)}
                            className={`w-full px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                              isCurrent ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[12.5px] font-semibold text-slate-900">
                                  {r.code}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium ${
                                    STATUS_BADGE[r.status] || 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {r.status}
                                </span>
                              </div>
                              <p className="text-[11.5px] text-slate-500 truncate mt-0.5">
                                Periodo: {r.period || '—'} · Emitido: {String(r.issueDate).slice(0, 10)}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-semibold text-[13.5px] text-slate-900 tabular-nums">
                                {CURRENCY_SYM[r.currency] || r.currency} {Number(r.amount).toFixed(2)}
                              </p>
                              <p className="text-[10.5px] text-slate-400">{r.billingCycle}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {kind === 'contract' && (
              <ContractPreview
                config={contractCfg}
                tenant={tenant}
                client={client}
                service={service}
                installAddress={installAddress}
              />
            )}

            {kind === 'act' && act && <InstallationActPreview act={act} tenant={tenant} />}
          </>
        )}
      </div>
    </div>
  );
}

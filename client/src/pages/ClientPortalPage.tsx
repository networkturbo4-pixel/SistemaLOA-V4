import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  LogOut,
  Wifi,
  ReceiptText,
  FileSignature,
  FileCheck2,
  ExternalLink,
  History,
  ArrowDown,
  ArrowUp,
  Home,
  CreditCard,
  MapPin,
  ChevronRight,
} from 'lucide-react';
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
import { getInitials } from '../lib/api';
import { useDesign } from '../context/DesignContext';
import { ContractPreview, ReceiptPreview } from '../components/DocumentTemplates';
import { InstallationActPreview } from '../components/InstallationActPreview';
import { PaymentMethodsList } from '../components/PaymentMethodsList';
import { InAppDocumentViewer } from '../components/InAppDocumentViewer';
import { AnimatePresence } from 'framer-motion';

export interface ClientPortalSession {
  client: ClientItem;
  tenant: TenantInfo;
  service: ServiceItem | null;
  receipts: ReceiptItem[];
  acts: InstallationActItem[];
  receiptConfig?: Partial<ReceiptConfig>;
  contractConfig?: Partial<ContractConfig>;
}

const CURRENCY_SYM: Record<string, string> = { PEN: 'S/', USD: '$', EUR: '€' };
const STATUS_CLS: Record<string, string> = {
  Pagado: 'text-emerald-600 dark:text-emerald-400',
  Emitido: 'text-[var(--loa-accent-text)]',
  Vencido: 'text-amber-600 dark:text-amber-400',
  Anulado: 'text-[var(--loa-text-muted)] line-through',
};

type PortalTab = 'summary' | 'receipts' | 'contract' | 'acts';

const NAV_ITEMS = [
  { key: 'summary', label: 'Inicio', icon: Home },
  { key: 'receipts', label: 'Recibos', icon: ReceiptText },
  { key: 'contract', label: 'Contrato', icon: FileSignature },
  { key: 'acts', label: 'Actas', icon: FileCheck2 },
] as const;

export function ClientPortalPage({
  session,
  onLogout,
}: {
  session: ClientPortalSession;
  onLogout: () => Promise<void>;
}) {
  const { getBadgeClasses } = useDesign();
  const { client, tenant, service, receipts, acts, receiptConfig, contractConfig } = session;
  const [tab, setTab] = useState<PortalTab>('summary');
  const [activeReceipt, setActiveReceipt] = useState<ReceiptItem | null>(receipts[0] || null);
  const [activeActId, setActiveActId] = useState<string | null>(acts[0]?.id || null);
  const [viewingDoc, setViewingDoc] = useState<'receipt' | 'contract' | 'act' | null>(null);

  const activeAct = acts.find((a) => a.id === activeActId) || acts[0] || null;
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

  const hasPaymentMethods = Boolean(
    mergedReceiptCfg.paymentMethods && mergedReceiptCfg.paymentMethods.length > 0,
  );

  return (
    <div className="min-h-[100dvh] w-full flex flex-col bg-[var(--loa-bg)] text-[var(--loa-text)]">
      <div className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-28 md:pb-12 space-y-5">
        {/* Greeting Header (solo en Inicio para usar altura completa en las demás pestañas) */}
        {tab === 'summary' && (
          <header className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {tenant?.logoUrl ? (
                <div className="w-11 h-11 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] flex items-center justify-center p-1.5 shrink-0">
                  <img src={tenant.logoUrl} alt={tenant.name} className="w-full h-full object-contain" />
                </div>
              ) : (
                <div className="w-11 h-11 loa-avatar bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] flex items-center justify-center font-semibold text-[14px] shrink-0">
                  {getInitials(client.name) || 'CL'}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[12px] text-[var(--loa-text-muted)] leading-tight">
                  Hola,
                </p>
                <h1 className="text-[15.5px] font-semibold tracking-tight truncate leading-snug">
                  {client.name}
                </h1>
                <p className="text-[11.5px] text-[var(--loa-text-muted)] flex items-center gap-1 truncate">
                  <MapPin size={11} className="shrink-0" />
                  <span className="truncate">
                    {client.address || `${client.docType}: ${client.docNumber}`}
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="w-10 h-10 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] flex items-center justify-center text-[var(--loa-text-secondary)] cursor-pointer transition-colors shrink-0"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <LogOut size={17} />
            </button>
          </header>
        )}

        {/* Desktop Pill Tabs */}
        <div className="hidden md:inline-flex items-center gap-1 p-1 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`relative inline-flex items-center gap-2 px-4 h-9 rounded-full text-[13px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-[var(--loa-btn-text)]' : 'text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="client-desk-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-[var(--loa-btn-bg)]"
                  />
                )}
                <Icon size={15} className="relative z-10" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* RESUMEN */}
        {tab === 'summary' && (
          <div className="space-y-5">
            {/* Hero Card usando colores globales de botón */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-[24px] p-5 sm:p-6 bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] shadow-[var(--loa-shadow-popover)] space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-[12px] opacity-75">
                    {service?.name || 'Tu Plan Actual'} · {client.docType} {client.docNumber}
                  </p>
                  <div className="text-[32px] sm:text-[36px] font-bold tracking-tight tabular-nums leading-none">
                    {service
                      ? `${CURRENCY_SYM[service.currency] || service.currency} ${Number(service.price).toFixed(2)}`
                      : 'Sin plan'}
                  </div>
                  {service && (service.downloadSpeed > 0 || service.uploadSpeed > 0) && (
                    <div className="flex items-center gap-3 text-[12px] opacity-80 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <ArrowDown size={13} />
                        {service.downloadSpeed} Mbps
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ArrowUp size={13} />
                        {service.uploadSpeed} Mbps
                      </span>
                      <span>· {service.billingCycle}</span>
                    </div>
                  )}
                </div>

                <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[var(--loa-surface)] text-[var(--loa-text)] shrink-0">
                  {client.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTab('receipts')}
                  className="h-11 rounded-full bg-[var(--loa-surface)] text-[var(--loa-text)] text-[13px] font-medium inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer transition-opacity"
                >
                  <ReceiptText size={15} />
                  Ver recibos
                </button>
                <button
                  type="button"
                  onClick={() => setTab('contract')}
                  className="h-11 rounded-full bg-[var(--loa-surface)] text-[var(--loa-text)] text-[13px] font-medium inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer transition-opacity"
                >
                  <FileSignature size={15} />
                  Mi contrato
                </button>
              </div>
            </motion.div>

            {/* Quick Actions 2x2 (referencia limpia) */}
            <div className="space-y-3">
              <h2 className="text-[14.5px] font-semibold text-[var(--loa-text)]">Accesos rápidos</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => setTab('receipts')}
                  className="loa-card p-4 text-left hover:border-[var(--loa-border-strong)] transition-colors cursor-pointer space-y-2.5"
                >
                  <div className="w-9 h-9 rounded-xl bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text)]">
                    <ReceiptText size={18} />
                  </div>
                  <div>
                    <p className="text-[13.5px] font-semibold">Recibos</p>
                    <p className="text-[11.5px] text-[var(--loa-text-muted)]">
                      {receipts.length} emitido{receipts.length === 1 ? '' : 's'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('contract')}
                  className="loa-card p-4 text-left hover:border-[var(--loa-border-strong)] transition-colors cursor-pointer space-y-2.5"
                >
                  <div className="w-9 h-9 rounded-xl bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text)]">
                    <FileSignature size={18} />
                  </div>
                  <div>
                    <p className="text-[13.5px] font-semibold">Contrato</p>
                    <p className="text-[11.5px] text-[var(--loa-text-muted)]">Condiciones vigentes</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('acts')}
                  className="loa-card p-4 text-left hover:border-[var(--loa-border-strong)] transition-colors cursor-pointer space-y-2.5"
                >
                  <div className="w-9 h-9 rounded-xl bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text)]">
                    <Wifi size={18} />
                  </div>
                  <div>
                    <p className="text-[13.5px] font-semibold">Actas</p>
                    <p className="text-[11.5px] text-[var(--loa-text-muted)]">
                      {acts.length} instalación{acts.length === 1 ? '' : 'es'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('client-payment-methods');
                    el?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="loa-card p-4 text-left hover:border-[var(--loa-border-strong)] transition-colors cursor-pointer space-y-2.5"
                >
                  <div className="w-9 h-9 rounded-xl bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text)]">
                    <CreditCard size={18} />
                  </div>
                  <div>
                    <p className="text-[13.5px] font-semibold">Pagos</p>
                    <p className="text-[11.5px] text-[var(--loa-text-muted)]">
                      {hasPaymentMethods
                        ? `${mergedReceiptCfg.paymentMethods!.length} cuenta${mergedReceiptCfg.paymentMethods!.length === 1 ? '' : 's'}`
                        : 'Cuentas y QR'}
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Métodos de pago con botón copiar */}
            {hasPaymentMethods && (
              <div id="client-payment-methods" className="loa-card p-5 space-y-3">
                <h2 className="text-[14.5px] font-semibold">Métodos de pago</h2>
                <PaymentMethodsList methods={mergedReceiptCfg.paymentMethods} />
              </div>
            )}

            {/* Historial reciente (estilo Transaction History de referencia) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[14.5px] font-semibold">Historial reciente</h2>
                <button
                  type="button"
                  onClick={() => setTab('receipts')}
                  className="text-[12.5px] font-medium text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)] inline-flex items-center gap-0.5 cursor-pointer"
                >
                  Ver todos
                  <ChevronRight size={14} />
                </button>
              </div>

              <div className="loa-card divide-y divide-[var(--loa-border)] overflow-hidden">
                {receipts.length === 0 ? (
                  <div className="py-10 px-4 text-center text-[13px] text-[var(--loa-text-muted)]">
                    Aún no hay recibos emitidos en tu historial.
                  </div>
                ) : (
                  receipts.slice(0, 4).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setActiveReceipt(r);
                        setTab('receipts');
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--loa-surface-hover)] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text-secondary)] shrink-0">
                          <ReceiptText size={16} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-semibold truncate">{r.code}</p>
                          <p className="text-[11.5px] text-[var(--loa-text-muted)] truncate">
                            {r.period || '—'} · {String(r.issueDate).slice(0, 10)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className={`text-[13.5px] font-semibold tabular-nums ${STATUS_CLS[r.status] || ''}`}>
                          {CURRENCY_SYM[r.currency] || r.currency} {Number(r.amount).toFixed(2)}
                        </p>
                        <p className="text-[11px] text-[var(--loa-text-muted)]">{r.status}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* RECIBOS */}
        {tab === 'receipts' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13.5px] font-semibold">
                {activeReceipt ? `Recibo ${activeReceipt.code}` : 'Recibo actual'}
              </p>
              <button
                type="button"
                onClick={() => setViewingDoc('receipt')}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] text-[12.5px] font-medium cursor-pointer"
              >
                <ExternalLink size={13} />
                Abrir recibo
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

            <div className="loa-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--loa-border)] flex items-center gap-2">
                <History size={15} className="text-[var(--loa-text-muted)]" />
                <h3 className="text-[13.5px] font-semibold">Historial ({receipts.length})</h3>
              </div>
              {receipts.length === 0 ? (
                <div className="py-10 text-center text-[12.5px] text-[var(--loa-text-muted)]">
                  Aún no tienes recibos emitidos.
                </div>
              ) : (
                <div className="divide-y divide-[var(--loa-border)]">
                  {receipts.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setActiveReceipt(r)}
                      className={`w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                        activeReceipt?.id === r.id
                          ? 'bg-[var(--loa-accent-soft)]/40'
                          : 'hover:bg-[var(--loa-surface-hover)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[13px] font-semibold">{r.code}</span>
                          <span className={getBadgeClasses(r.status === 'Pagado' ? 'mint' : r.status === 'Vencido' ? 'peach' : 'accent')}>
                            {r.status}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-[var(--loa-text-muted)] mt-0.5">
                          Periodo: {r.period || '—'} · Emitido: {String(r.issueDate).slice(0, 10)}
                        </p>
                      </div>
                      <span className="font-semibold text-[13.5px] tabular-nums shrink-0">
                        {CURRENCY_SYM[r.currency] || r.currency} {Number(r.amount).toFixed(2)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* CONTRATO */}
        {tab === 'contract' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-[14px] font-semibold">Mi contrato</p>
              <button
                type="button"
                onClick={() => setViewingDoc('contract')}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] text-[12.5px] font-medium cursor-pointer"
              >
                <ExternalLink size={13} />
                Abrir contrato
              </button>
            </div>
            <ContractPreview
              config={mergedContractCfg}
              tenant={tenant}
              client={{ ...client, clientSignature: activeAct?.clientSignature || '' }}
              service={service}
              installAddress={activeAct?.installAddress || client.address}
            />
          </div>
        )}

        {/* ACTAS */}
        {tab === 'acts' && (
          <div className="space-y-4">
            {acts.length === 0 ? (
              <div className="loa-card py-14 text-center px-4">
                <FileCheck2 size={26} className="mx-auto mb-2 text-[var(--loa-text-muted)]" />
                <p className="text-[14px] font-medium">Aún no tienes actas registradas</p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {acts.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setActiveActId(a.id)}
                        className={`shrink-0 h-9 px-4 rounded-full text-[12px] font-mono font-semibold cursor-pointer border transition-colors ${
                          activeAct?.id === a.id
                            ? 'bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] border-transparent'
                            : 'bg-[var(--loa-surface)] text-[var(--loa-text-secondary)] border-[var(--loa-border)]'
                        }`}
                      >
                        {a.code || 'ACTA'}
                      </button>
                    ))}
                  </div>
                  {activeAct && (
                    <button
                      type="button"
                      onClick={() => setViewingDoc('act')}
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] text-[12.5px] font-medium cursor-pointer"
                    >
                      <ExternalLink size={13} />
                      Abrir acta
                    </button>
                  )}
                </div>
                {activeAct && <InstallationActPreview act={activeAct} tenant={tenant} />}
              </>
            )}
          </div>
        )}
      </div>

      {/* Floating Pill Bottom Nav (estilo referencia 2, usando tokens globales) */}
      <div className="md:hidden fixed bottom-4 left-4 right-4 z-30 flex justify-center pointer-events-none">
        <nav className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-full bg-[var(--loa-surface)]/95 backdrop-blur-xl border border-[var(--loa-border)] shadow-[var(--loa-shadow-popover)]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`relative h-11 rounded-full inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'px-4 text-[var(--loa-btn-text)]'
                    : 'w-11 text-[var(--loa-text-muted)] hover:text-[var(--loa-text)]'
                }`}
                aria-label={item.label}
              >
                {active && (
                  <motion.span
                    layoutId="client-float-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-[var(--loa-btn-bg)]"
                  />
                )}
                <Icon size={18} strokeWidth={active ? 2 : 1.75} className="relative z-10 shrink-0" />
                {active && <span className="relative z-10 text-[12.5px] font-medium">{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>
      {/* Visor de documentos dentro del apartado */}
      <AnimatePresence>
        {viewingDoc && (
          <InAppDocumentViewer
            title={
              viewingDoc === 'receipt'
                ? activeReceipt?.code || 'Recibo de Servicio'
                : viewingDoc === 'contract'
                ? 'Contrato de Servicio'
                : activeAct?.code || 'Acta de Instalación'
            }
            subtitle={tenant?.name}
            publicPath={
              viewingDoc === 'receipt'
                ? `/p/recibo/${client.id}`
                : viewingDoc === 'contract'
                ? `/p/contrato/${client.id}`
                : `/p/acta/${activeAct?.id || client.id}`
            }
            onClose={() => setViewingDoc(null)}
          >
            {viewingDoc === 'receipt' && (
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
            )}
            {viewingDoc === 'contract' && (
              <ContractPreview
                config={mergedContractCfg}
                tenant={tenant}
                client={{ ...client, clientSignature: activeAct?.clientSignature || '' }}
                service={service}
                installAddress={activeAct?.installAddress || client.address}
              />
            )}
            {viewingDoc === 'act' && activeAct && (
              <InstallationActPreview act={activeAct} tenant={tenant} />
            )}
          </InAppDocumentViewer>
        )}
      </AnimatePresence>
    </div>
  );
}

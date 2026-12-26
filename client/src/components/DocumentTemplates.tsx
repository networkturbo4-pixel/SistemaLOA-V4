import { ArrowDown, ArrowUp, QrCode } from 'lucide-react';
import { PaymentMethodsList } from './PaymentMethodsList';
import type {
  ContractConfig,
  ContractStyleId,
  ReceiptConfig,
  ReceiptStyleId,
  ServiceItem,
  TenantInfo,
} from '../types';

export const RECEIPT_STYLES: { id: ReceiptStyleId; label: string; desc: string }[] = [
  { id: 'minimal', label: 'Minimalista', desc: 'Limpio y espacioso' },
  { id: 'corporate', label: 'Corporativo', desc: 'Cabecera sólida de marca' },
  { id: 'modern', label: 'Moderno SaaS', desc: 'Total destacado en card' },
  { id: 'thermal', label: 'Ticket 80mm', desc: 'Formato impresora térmica' },
  { id: 'grid', label: 'Cuadrícula', desc: 'Bordes estructurados' },
  { id: 'accent', label: 'Banda Acento', desc: 'Franja lateral de color' },
];

export const CONTRACT_STYLES: { id: ContractStyleId; label: string; desc: string }[] = [
  { id: 'minimal', label: 'Minimalista', desc: 'Editorial limpio' },
  { id: 'corporate', label: 'Corporativo', desc: 'Cabecera ejecutiva' },
  { id: 'modern', label: 'Moderno', desc: 'Bloques de resumen' },
  { id: 'classic', label: 'Clásico Legal', desc: 'Doble marco formal' },
  { id: 'split', label: 'Resumen Lateral', desc: 'Dos columnas ejecutivas' },
  { id: 'compact', label: 'Compacto', desc: 'Ideal una sola hoja' },
];

const CURRENCY_SYM: Record<string, string> = { PEN: 'S/', USD: '$', EUR: '€' };

export interface PreviewClientData {
  clientType?: string;
  name: string;
  docType: string;
  docNumber: string;
  email: string;
  phonePrimary: string;
  phoneSecondary?: string;
  city: string;
  neighborhood: string;
  address: string;
  reference?: string;
  autoReceiptEnabled?: boolean;
  autoReceiptIssueDate?: string | null;
  autoReceiptDueDays?: number;
  clientSignature?: string;
}

export function ReceiptPreview({
  config,
  tenant,
  client,
  service,
  receiptNumber = 'REC-2026-0001',
}: {
  config: ReceiptConfig;
  tenant?: TenantInfo | null;
  client?: PreviewClientData | null;
  service?: ServiceItem | null;
  receiptNumber?: string;
}) {
  const accent = config.accentColor || '#2563EB';
  const companyName = tenant?.name || 'MI EMPRESA ISP';
  const clientName = client?.name || 'Juan Pérez Quispe';
  const clientDoc = client?.docNumber ? `${client.docType}: ${client.docNumber}` : 'DNI: 45678912';
  const svcName = service?.name || 'Plan Fibra Home 200 Mbps';
  const sym = CURRENCY_SYM[service?.currency || 'PEN'] || 'S/';
  const price = service ? Number(service.price).toFixed(2) : '89.00';
  const cycle = service?.billingCycle || 'Mensual';
  const issueDate = client?.autoReceiptIssueDate
    ? String(client.autoReceiptIssueDate).slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  const dueDays = client?.autoReceiptDueDays ?? 10;

  const isThermal = config.style === 'thermal';
  const isCorporate = config.style === 'corporate';
  const isModern = config.style === 'modern';
  const isGrid = config.style === 'grid';
  const isAccent = config.style === 'accent';

  return (
    <div
      className={[
        'bg-white text-[#111318] transition-all text-[12px] leading-relaxed overflow-hidden',
        isThermal
          ? 'max-w-[300px] mx-auto font-mono border border-dashed border-slate-300 rounded-md p-4 shadow-sm'
          : 'w-full rounded-xl border border-slate-200 shadow-sm',
        isGrid ? 'border-2 border-slate-800 rounded-none' : '',
      ].join(' ')}
      style={isAccent ? { borderLeft: `6px solid ${accent}` } : undefined}
    >
      {/* Header */}
      <div
        className={[
          isThermal ? 'text-center pb-3 border-b border-dashed border-slate-300' : 'p-5 pb-4',
          isCorporate ? 'text-white' : '',
          isGrid ? 'border-b-2 border-slate-800' : !isThermal && !isCorporate ? 'border-b border-slate-100' : '',
        ].join(' ')}
        style={isCorporate ? { backgroundColor: accent } : undefined}
      >
        <div className={`flex ${isThermal ? 'flex-col items-center gap-1' : 'items-start justify-between gap-4'}`}>
          <div className="space-y-0.5">
            {config.showLogo && tenant?.logoUrl && (
              <img src={tenant.logoUrl} alt={companyName} className="h-7 object-contain mb-1.5" />
            )}
            <p className="font-bold text-[14px] tracking-tight">{companyName}</p>
            {config.showCompanyRuc && tenant?.ruc && (
              <p className={`text-[10.5px] ${isCorporate ? 'text-white/80' : 'text-slate-500'}`}>
                RUC: {tenant.ruc}
              </p>
            )}
            {tenant?.address && (
              <p className={`text-[10.5px] ${isCorporate ? 'text-white/80' : 'text-slate-500'}`}>
                {tenant.address}
              </p>
            )}
          </div>
          <div className={isThermal ? 'mt-2' : 'text-right shrink-0'}>
            <p
              className="text-[11px] font-bold uppercase tracking-wider"
              style={isCorporate ? { color: '#fff' } : { color: accent }}
            >
              {config.title}
            </p>
            <p className={`font-mono text-[11px] font-semibold ${isCorporate ? 'text-white/90' : 'text-slate-700'}`}>
              {receiptNumber}
            </p>
            <p className={`text-[10px] ${isCorporate ? 'text-white/75' : 'text-slate-500'}`}>
              Emisión: {issueDate} · Plazo: {dueDays} días
            </p>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className={isThermal ? 'py-3 space-y-2.5' : 'p-5 space-y-4'}>
        <div className={isGrid ? 'p-2.5 border border-slate-300' : 'space-y-0.5'}>
          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Cliente</p>
          <p className="font-semibold text-[13px]">{clientName}</p>
          {config.showClientDoc && <p className="text-[11px] text-slate-600">{clientDoc}</p>}
          {client?.address && (
            <p className="text-[11px] text-slate-500">
              {client.address}
              {client.neighborhood ? `, ${client.neighborhood}` : ''}
            </p>
          )}
        </div>

        {/* Item */}
        <div className={isGrid ? 'border border-slate-800' : 'border-t border-b border-slate-100 py-3'}>
          <div className={`flex items-start justify-between gap-3 ${isGrid ? 'p-2.5' : ''}`}>
            <div className="min-w-0">
              <p className="font-semibold text-[12.5px]">{svcName}</p>
              {config.showBillingCycle && (
                <p className="text-[10.5px] text-slate-500">Ciclo de facturación: {cycle}</p>
              )}
              {config.showSpeeds && (service?.downloadSpeed || service?.uploadSpeed || !service) && (
                <div className="flex items-center gap-2 mt-1 text-[10.5px] text-slate-600">
                  <span className="inline-flex items-center gap-0.5">
                    <ArrowDown size={10} /> {service?.downloadSpeed || 200} Mbps
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <ArrowUp size={10} /> {service?.uploadSpeed || 200} Mbps
                  </span>
                </div>
              )}
            </div>
            <p className="font-bold text-[13px] tabular-nums shrink-0">
              {sym} {price}
            </p>
          </div>
        </div>

        {/* Total */}
        <div
          className={[
            'flex items-center justify-between',
            isModern ? 'p-3.5 rounded-xl text-white' : 'pt-1',
          ].join(' ')}
          style={isModern ? { backgroundColor: accent } : undefined}
        >
          <span className={`font-semibold ${isModern ? 'text-white/90 text-[12px]' : 'text-slate-600'}`}>
            TOTAL A PAGAR
          </span>
          <span
            className={`font-bold tabular-nums ${isModern ? 'text-[19px]' : 'text-[17px]'}`}
            style={isModern ? { color: '#fff' } : { color: accent }}
          >
            {sym} {price}
          </span>
        </div>

        {/* Footer */}
        <div className={`pt-3 border-t ${isThermal ? 'border-dashed' : ''} border-slate-200 space-y-3`}>
          {config.showPaymentMethods && config.paymentMethods && config.paymentMethods.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                Métodos de pago
              </p>
              <PaymentMethodsList methods={config.paymentMethods} compact lightSurface />
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              {config.showPaymentMethods && config.paymentMethodsText && (
                <p className="text-[10px] text-slate-600 font-medium">{config.paymentMethodsText}</p>
              )}
              <p className="text-[10px] text-slate-400">{config.footerNote}</p>
            </div>
            {config.showQr && (
              <div className="w-11 h-11 rounded-lg border border-slate-200 flex items-center justify-center shrink-0 text-slate-700">
                <QrCode size={28} strokeWidth={1.5} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ContractPreview({
  config,
  tenant,
  client,
  service,
  installAddress,
  compact = false,
}: {
  config: ContractConfig;
  tenant?: TenantInfo | null;
  client?: PreviewClientData | null;
  service?: ServiceItem | null;
  installAddress?: string;
  compact?: boolean;
}) {
  const accent = config.accentColor || '#2563EB';
  const companyName = tenant?.name || 'MI EMPRESA ISP';
  const clientName = client?.name || 'Nombre del Cliente';
  const clientDoc = client?.docNumber ? `${client.docType} ${client.docNumber}` : 'DNI / RUC por completar';
  const addr = installAddress || client?.address || 'Dirección de instalación por completar';
  const svcName = service?.name || 'Sin servicio seleccionado';
  const sym = CURRENCY_SYM[service?.currency || 'PEN'] || 'S/';
  const price = service ? Number(service.price).toFixed(2) : '0.00';

  const isCorporate = config.style === 'corporate';
  const isClassic = config.style === 'classic';
  const isModern = config.style === 'modern';
  const isSplit = config.style === 'split';
  const isCompact = config.style === 'compact' || compact;

  return (
    <div
      className={[
        'bg-white text-[#111318] w-full overflow-hidden transition-all leading-relaxed',
        isClassic
          ? 'border-4 border-double border-slate-800 rounded-none p-5'
          : 'border border-slate-200 rounded-xl shadow-sm',
        isCompact ? 'text-[10.5px]' : 'text-[11.5px]',
      ].join(' ')}
    >
      {/* Header */}
      <div
        className={[
          isClassic ? 'text-center pb-3 mb-3 border-b border-slate-400' : isCompact ? 'p-3.5' : 'p-5 pb-4',
          isCorporate ? 'text-white' : !isClassic ? 'border-b border-slate-100' : '',
        ].join(' ')}
        style={isCorporate ? { backgroundColor: accent } : undefined}
      >
        <div className={`flex ${isClassic ? 'flex-col items-center' : 'items-start justify-between gap-3'}`}>
          <div>
            {config.showLogo && tenant?.logoUrl && (
              <img src={tenant.logoUrl} alt={companyName} className="h-6 object-contain mb-1.5" />
            )}
            <p
              className={`font-bold uppercase tracking-wide ${isCompact ? 'text-[12px]' : 'text-[13.5px]'}`}
              style={isCorporate ? { color: '#fff' } : { color: accent }}
            >
              {config.title}
            </p>
            <p className={isCorporate ? 'text-white/80 text-[10px]' : 'text-slate-500 text-[10px]'}>
              {config.subtitle}
            </p>
          </div>
          {config.showCompanyData && (
            <div className={isClassic ? 'mt-1 text-center' : 'text-right shrink-0'}>
              <p className="font-semibold text-[11px]">{companyName}</p>
              {tenant?.ruc && (
                <p className={`text-[9.5px] ${isCorporate ? 'text-white/75' : 'text-slate-500'}`}>
                  RUC: {tenant.ruc}
                </p>
              )}
              {tenant?.address && (
                <p className={`text-[9.5px] ${isCorporate ? 'text-white/75' : 'text-slate-500'}`}>
                  {tenant.address}
                </p>
              )}
              {(tenant?.phone || tenant?.whatsapp) && (
                <p className={`text-[9.5px] ${isCorporate ? 'text-white/75' : 'text-slate-500'}`}>
                  Tel: {tenant.phone || tenant.whatsapp}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div
        className={[
          isClassic ? 'space-y-3' : isCompact ? 'p-3.5 space-y-2.5' : 'p-5 space-y-4',
          isSplit && !isCompact ? 'grid grid-cols-12 gap-4 space-y-0' : '',
        ].join(' ')}
      >
        {/* Datos principales */}
        <div className={isSplit && !isCompact ? 'col-span-5 space-y-2.5' : 'space-y-2.5'}>
          <div
            className={[
              'grid grid-cols-2 gap-2',
              isModern || isSplit ? 'p-3 rounded-xl bg-slate-50 border border-slate-100' : 'pb-2 border-b border-slate-100',
            ].join(' ')}
          >
            <div className={isSplit && !isCompact ? 'col-span-2' : ''}>
              <p className="text-[9px] uppercase font-bold text-slate-400">Titular / Cliente</p>
              <p className="font-semibold text-slate-900">{clientName}</p>
              <p className="text-[10px] text-slate-600">{clientDoc}</p>
              <p className="text-[9.5px] text-slate-500">Tipo: {client?.clientType || 'Persona Natural'}</p>
            </div>
            <div className={isSplit && !isCompact ? 'col-span-2' : ''}>
              <p className="text-[9px] uppercase font-bold text-slate-400">Plan Contratado</p>
              <p className="font-semibold text-slate-900">{svcName}</p>
              <p className="text-[10px] font-semibold" style={{ color: accent }}>
                {sym} {price} / {service?.billingCycle || 'Mensual'}
              </p>
              {(service?.category || service?.internalCode) && (
                <p className="text-[9.5px] text-slate-500">
                  {service?.category || ''}{service?.internalCode ? ` · ${service.internalCode}` : ''}
                </p>
              )}
            </div>
            <div className={isSplit && !isCompact ? 'col-span-2' : ''}>
              <p className="text-[9px] uppercase font-bold text-slate-400">Contacto</p>
              <p className="text-[10px] text-slate-700">
                Tel: {client?.phonePrimary || '—'}
                {client?.phoneSecondary ? ` / ${client.phoneSecondary}` : ''}
              </p>
              <p className="text-[10px] text-slate-700 truncate">Correo: {client?.email || '—'}</p>
            </div>
            <div className={isSplit && !isCompact ? 'col-span-2' : ''}>
              <p className="text-[9px] uppercase font-bold text-slate-400">Ciudad / Distrito</p>
              <p className="text-[10px] text-slate-700">
                {client?.city || '—'}
                {client?.neighborhood ? ` / ${client.neighborhood}` : ''}
              </p>
            </div>
            {config.showInstallAddress && (
              <div className="col-span-2">
                <p className="text-[9px] uppercase font-bold text-slate-400">Dirección de Instalación</p>
                <p className="text-slate-700">{addr}</p>
                {client?.reference && (
                  <p className="text-[9.5px] text-slate-500">Referencia: {client.reference}</p>
                )}
              </div>
            )}
            {config.showSpeeds && service && (service.downloadSpeed > 0 || service.uploadSpeed > 0) && (
              <div className="col-span-2 flex flex-wrap items-center gap-3 text-[10px] text-slate-600">
                <span>Bajada: <strong>{service.downloadSpeed} Mbps</strong></span>
                <span>Subida: <strong>{service.uploadSpeed} Mbps</strong></span>
              </div>
            )}
            {service?.features && service.features.length > 0 && (
              <div className="col-span-2 text-[9.5px] text-slate-600">
                <span className="font-semibold text-slate-500">Incluye:</span> {service.features.join(' · ')}
              </div>
            )}
            {config.showAutoReceipt && (
              <div className="col-span-2 text-[10px] text-slate-600">
                Recibo automático:{' '}
                {client?.autoReceiptEnabled
                  ? `Activo · Emisión ${client.autoReceiptIssueDate ? String(client.autoReceiptIssueDate).slice(0, 10) : 'Mensual'} · Plazo ${client.autoReceiptDueDays ?? 10} días.`
                  : 'Manual'}
              </div>
            )}
          </div>
        </div>

        {/* Cláusulas */}
        <div className={isSplit && !isCompact ? 'col-span-7 space-y-2' : 'space-y-1.5'}>
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
            Cláusulas del Contrato
          </p>
          {(config.clauses || []).map((clause, i) => (
            <p key={i} className="text-slate-700 text-[10px] leading-snug">
              {clause}
            </p>
          ))}
        </div>
      </div>

      {/* Firmas */}
      {config.showSignatures && (
        <div className={`grid grid-cols-2 gap-6 ${isClassic ? 'pt-6 mt-4 border-t border-slate-200' : isCompact ? 'px-3.5 pb-3.5 pt-3' : 'px-5 pb-5 pt-4'}`}>
          <div className="text-center">
            <div className="h-12 flex items-end justify-center border-b border-slate-400 pb-1">
              {client?.clientSignature ? (
                <img src={client.clientSignature} alt="Firma Cliente" className="max-h-11 object-contain" />
              ) : null}
            </div>
            <p className="text-[9.5px] font-semibold mt-1 text-slate-700">EL CLIENTE</p>
            <p className="text-[8.5px] text-slate-500 truncate">{clientName}</p>
          </div>
          <div className="text-center">
            <div className="h-12 flex items-end justify-center border-b border-slate-400 pb-1" />
            <p className="text-[9.5px] font-semibold mt-1 text-slate-700">EL PROVEEDOR</p>
            <p className="text-[8.5px] text-slate-500 truncate">{companyName}</p>
          </div>
        </div>
      )}

      {config.footerNote && (
        <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 text-center text-[9px] text-slate-400">
          {config.footerNote}
        </div>
      )}
    </div>
  );
}

import { FileCheck2, MapPin, Network, Wrench, Package, Camera, PenTool } from 'lucide-react';
import type { InstallationActItem, TenantInfo } from '../types';

export function InstallationActPreview({
  act,
  tenant,
}: {
  act: InstallationActItem;
  tenant?: TenantInfo | null;
}) {
  const companyName = tenant?.name || 'MI EMPRESA ISP';
  const equipments = Array.isArray(act.equipments) ? act.equipments : [];
  const materials = Array.isArray(act.materials) ? act.materials : [];
  const evidences = Array.isArray(act.evidences) ? act.evidences : [];

  return (
    <div className="w-full bg-white text-[#111318] rounded-xl border border-slate-200 shadow-sm overflow-hidden text-[12px] leading-relaxed">
      {/* Header */}
      <div className="p-5 border-b border-slate-200 flex flex-wrap items-start justify-between gap-4 bg-slate-50/70">
        <div className="space-y-0.5">
          {tenant?.logoUrl && (
            <img src={tenant.logoUrl} alt={companyName} className="h-7 object-contain mb-1.5" />
          )}
          <p className="font-bold text-[15px] tracking-tight">{companyName}</p>
          {tenant?.ruc && <p className="text-[11px] text-slate-500">RUC: {tenant.ruc}</p>}
          {tenant?.address && <p className="text-[11px] text-slate-500">{tenant.address}</p>}
          {(tenant?.phone || tenant?.whatsapp) && (
            <p className="text-[11px] text-slate-500">Tel: {tenant.phone || tenant.whatsapp}</p>
          )}
        </div>

        <div className="text-left sm:text-right">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-600">
            <FileCheck2 size={14} />
            Acta de Instalación
          </div>
          <p className="font-mono text-[14px] font-bold text-slate-900 mt-0.5">{act.code || 'ACT-0000'}</p>
          <p className="text-[11px] text-slate-500">
            {act.actType || 'Instalación'} · Estado:{' '}
            <span className="font-semibold text-slate-800">{act.finalStatus || 'En Proceso'}</span>
          </p>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* 01 Datos del cliente */}
        <section className="space-y-2">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 border-b border-slate-100 pb-1">
            <MapPin size={13} />
            01. Datos del Cliente y Ubicación
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1.5">
            <div className="sm:col-span-2">
              <span className="text-slate-400">Cliente:</span>{' '}
              <span className="font-semibold">{act.clientName || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">Documento:</span>{' '}
              <span className="font-mono">{act.clientDoc || '—'}</span>
            </div>
            <div className="sm:col-span-2">
              <span className="text-slate-400">Dirección:</span>{' '}
              <span>{act.installAddress || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">Distrito:</span> <span>{act.district || '—'}</span>
            </div>
            <div className="sm:col-span-2">
              <span className="text-slate-400">Referencia:</span> <span>{act.reference || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">Etiqueta QR:</span>{' '}
              <span className="font-mono">{act.qrLabel || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">WhatsApp:</span> <span>{act.whatsappPrimary || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">Teléfono alt.:</span> <span>{act.phoneAlt || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">GPS:</span>{' '}
              <span className="font-mono">{act.gpsCoords || '—'}</span>
            </div>
          </div>
        </section>

        {/* 02 Planta externa */}
        <section className="space-y-2">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 border-b border-slate-100 pb-1">
            <Network size={13} />
            02. Planta Externa / FTTH
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11.5px]">
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-slate-400 block text-[10px]">Nodo / Cluster</span>
              <span className="font-semibold">{act.nodeCluster || '—'}</span>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-slate-400 block text-[10px]">Caja NAP</span>
              <span className="font-semibold">{act.napBox || '—'}</span>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-slate-400 block text-[10px]">Puerto</span>
              <span className="font-semibold">{act.port || '—'}</span>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-slate-400 block text-[10px]">Potencia (dBm)</span>
              <span className="font-semibold">{act.powerDbm || '—'}</span>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-slate-400 block text-[10px]">Atenuación empalme</span>
              <span className="font-semibold">{act.spliceAttenuation || '—'}</span>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-slate-400 block text-[10px]">Metros Drop</span>
              <span className="font-semibold">{act.dropMeters || '—'}</span>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 col-span-2">
              <span className="text-slate-400 block text-[10px]">Precinto / Sello</span>
              <span className="font-semibold">{act.sealLabel || '—'}</span>
            </div>
          </div>
        </section>

        {/* 03 Detalles del servicio */}
        <section className="space-y-2">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 border-b border-slate-100 pb-1">
            <Wrench size={13} />
            03. Detalles del Servicio
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5">
            <div>
              <span className="text-slate-400">Fecha:</span>{' '}
              <span>{act.installDate ? String(act.installDate).slice(0, 10) : '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">Hora inicio:</span> <span>{act.startTime || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">Hora fin:</span> <span>{act.endTime || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">Tipo de acta:</span> <span>{act.actType || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">Estado final:</span>{' '}
              <span className="font-medium">{act.finalStatus || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">Plan:</span>{' '}
              <span className="font-medium">{act.service?.name || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">Velocidad DL / UL:</span>{' '}
              <span>
                {act.speedDl || '0'} / {act.speedUl || '0'} Mbps
              </span>
            </div>
            <div>
              <span className="text-slate-400">WiFi SSID:</span>{' '}
              <span className="font-mono">{act.wifiSsid || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">Clave WiFi:</span>{' '}
              <span className="font-mono">{act.wifiPassword || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">N° TVs:</span> <span>{act.tvCount ?? 0}</span>
            </div>
            <div>
              <span className="text-slate-400">Splitters:</span> <span>{act.splitters || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">Señal baja:</span> <span>{act.signalLow || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">VLAN / PPPoE:</span>{' '}
              <span className="font-mono">{act.vlanPppoe || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">Técnico asignado:</span>{' '}
              <span>{act.assignedTech?.name || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">Técnico responsable:</span>{' '}
              <span>{act.responsibleTech?.name || '—'}</span>
            </div>
          </div>
        </section>

        {/* 04 Equipos y 05 Materiales (siempre visibles) */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 border-b border-slate-100 pb-1">
              <Package size={13} />
              04. Equipos ({equipments.length})
            </h4>
            {equipments.length === 0 ? (
              <p className="p-2.5 rounded-lg bg-slate-50 border border-dashed border-slate-200 text-[11px] text-slate-400">
                Sin equipos registrados
              </p>
            ) : (
              <ul className="space-y-1">
                {equipments.map((eq, i) => (
                  <li
                    key={eq.id || i}
                    className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-[11px]"
                  >
                    <span className="font-semibold">
                      {eq.type} {eq.brand} {eq.model}
                    </span>{' '}
                    <span className="text-slate-500">({eq.action})</span>
                    {(eq.serial || eq.mac) && (
                      <div className="font-mono text-[10.5px] text-slate-500">
                        {eq.serial ? `S/N: ${eq.serial}` : ''} {eq.mac ? `· MAC: ${eq.mac}` : ''}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-1.5">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 border-b border-slate-100 pb-1">
              <Package size={13} />
              05. Materiales ({materials.length})
            </h4>
            {materials.length === 0 ? (
              <p className="p-2.5 rounded-lg bg-slate-50 border border-dashed border-slate-200 text-[11px] text-slate-400">
                Sin materiales registrados
              </p>
            ) : (
              <ul className="space-y-1">
                {materials.map((m, i) => (
                  <li
                    key={m.id || i}
                    className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100 text-[11px]"
                  >
                    <span>{m.name}</span>
                    <span className="font-semibold tabular-nums">
                      {m.qty} {m.unit}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* 06 Evidencias y Observaciones (siempre visible) */}
        <section className="space-y-2">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 border-b border-slate-100 pb-1">
            <Camera size={13} />
            06. Evidencias y Observaciones
          </h4>
          <p className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-[11.5px] text-slate-700 whitespace-pre-wrap">
            {act.notes || 'Sin observaciones registradas.'}
          </p>
          {evidences.length === 0 ? (
            <p className="p-2.5 rounded-lg bg-slate-50 border border-dashed border-slate-200 text-[11px] text-slate-400">
              Sin evidencias fotográficas registradas
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {evidences.map((ev, i) => (
                <div
                  key={ev.id || i}
                  className="rounded-lg border border-slate-200 overflow-hidden bg-slate-50"
                >
                  {ev.dataUrl && (
                    <img src={ev.dataUrl} alt={ev.label || ev.tag} className="w-full h-24 object-cover" />
                  )}
                  <div className="px-2 py-1 text-[10px] font-medium text-slate-600 truncate">
                    {ev.label || ev.tag || 'Evidencia'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 07 Firmas */}
        <section className="space-y-2 pt-2">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 border-b border-slate-100 pb-1">
            <PenTool size={13} />
            07. Conformidad y Firmas
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="text-center border border-slate-200 rounded-lg p-3 bg-slate-50/40">
              <div className="h-20 flex items-center justify-center">
                {act.clientSignature ? (
                  <img
                    src={act.clientSignature}
                    alt="Firma del cliente"
                    className="max-h-18 object-contain"
                  />
                ) : (
                  <span className="text-[10.5px] text-slate-400">Sin firma registrada</span>
                )}
              </div>
              <div className="border-t border-slate-300 mt-1 pt-1">
                <p className="font-semibold text-[11px]">{act.clientSignerName || act.clientName || 'Cliente'}</p>
                <p className="text-[10px] text-slate-500">Firma del Cliente</p>
              </div>
            </div>

            <div className="text-center border border-slate-200 rounded-lg p-3 bg-slate-50/40">
              <div className="h-20 flex items-center justify-center">
                {act.techSignature ? (
                  <img
                    src={act.techSignature}
                    alt="Firma del técnico"
                    className="max-h-18 object-contain"
                  />
                ) : (
                  <span className="text-[10.5px] text-slate-400">Sin firma registrada</span>
                )}
              </div>
              <div className="border-t border-slate-300 mt-1 pt-1">
                <p className="font-semibold text-[11px]">
                  {act.responsibleTech?.name || act.assignedTech?.name || 'Técnico Responsable'}
                </p>
                <p className="text-[10px] text-slate-500">Firma del Técnico</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

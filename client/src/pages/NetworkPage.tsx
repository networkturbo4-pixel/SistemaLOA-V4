import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Router,
  Server,
  Activity,
  Loader2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Search,
  Settings,
  Cpu,
  HardDrive,
  Clock,
  Wifi,
  Terminal,
  Power,
  PowerOff,
  Copy,
  Check,
  Radio,
} from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import type { NavPage } from '../types';
import { MikroTikScriptModal } from '../components/MikroTikScriptModal';

interface NetworkDevice {
  id: string;
  name: string;
  provider: string;
  baseUrl: string;
  isActive: boolean;
  lastCheckAt?: string | null;
  lastStatus?: string | null;
}

interface MikroTikTestResult {
  success: boolean;
  status: 'online' | 'offline';
  latencyMs: number;
  message: string;
  details: {
    identity?: string;
    boardName?: string;
    version?: string;
    cpuLoad?: number;
    usedMemPct?: number;
    uptime?: string;
  };
}

interface SmartOltOlt {
  id: string;
  name: string;
  ip?: string;
  hardware_version?: string;
  uptime?: string;
  env_temp?: string;
}

interface SmartOltOnu {
  externalId: string;
  sn: string;
  name: string;
  oltName: string;
  board: string;
  port: string;
  zone: string;
  odb: string;
  status: string;
  rxPower: string;
  signalQuality: 'optimal' | 'warning' | 'critical' | 'unknown';
  signalLabel: string;
}

interface SmartOltUnconf {
  pon_type: string;
  board: string;
  port: string;
  onu: string;
  sn: string;
  onu_type_name: string;
  olt_name?: string;
}

type NetTab = 'mikrotik' | 'olt';
type MkQuery = '/ppp/active/print' | '/ppp/secret/print' | '/interface/print' | '/ip/address/print';
type OltView = 'olts' | 'onus' | 'unconfigured' | 'events';

interface LiveNetEvent {
  id: string;
  source: 'smartolt' | 'mikrotik';
  type: string;
  title: string;
  details: string;
  severity: 'info' | 'warning' | 'danger' | 'success';
  at: string;
}

export function NetworkPage({ onNavigate }: { onNavigate?: (page: NavPage) => void }) {
  const { showToast, confirmAction, getButtonClasses } = useDesign();
  const { user } = useAuth();
  const primaryBtn = getButtonClasses();

  const [tab, setTab] = useState<NetTab>('mikrotik');
  const [scriptModalOpen, setScriptModalOpen] = useState(false);
  const [pppoeActionUser, setPppoeActionUser] = useState<string | null>(null);
  const [liveEvents, setLiveEvents] = useState<LiveNetEvent[]>([]);
  const [sseOnline, setSseOnline] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mikrotiks, setMikrotiks] = useState<NetworkDevice[]>([]);
  const [smartolts, setSmartolts] = useState<NetworkDevice[]>([]);

  // MikroTik state
  const [selectedMkId, setSelectedMkId] = useState('');
  const [testingMk, setTestingMk] = useState(false);
  const [mkTest, setMkTest] = useState<MikroTikTestResult | null>(null);
  const [mkQuery, setMkQuery] = useState<MkQuery>('/ppp/active/print');
  const [mkRows, setMkRows] = useState<Array<Record<string, string>>>([]);
  const [mkLoadingRows, setMkLoadingRows] = useState(false);
  const [mkSearch, setMkSearch] = useState('');

  // SmartOLT state
  const [selectedOltId, setSelectedOltId] = useState('');
  const [oltView, setOltView] = useState<OltView>('olts');
  const [testingOlt, setTestingOlt] = useState(false);
  const [oltList, setOltList] = useState<SmartOltOlt[]>([]);
  const [onuStats, setOnuStats] = useState({ total: 0, online: 0, los: 0, powerFail: 0, offline: 0, criticalSignal: 0 });
  const [onuList, setOnuList] = useState<SmartOltOnu[]>([]);
  const [unconfList, setUnconfList] = useState<SmartOltUnconf[]>([]);
  const [oltLoading, setOltLoading] = useState(false);
  const [oltSearch, setOltSearch] = useState('');

  const loadDevices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ mikrotik: NetworkDevice[]; smartolt: NetworkDevice[] }>('/network/devices');
      setMikrotiks(res.mikrotik || []);
      setSmartolts(res.smartolt || []);
      setSelectedMkId((prev) => prev || res.mikrotik?.[0]?.id || '');
      setSelectedOltId((prev) => prev || res.smartolt?.[0]?.id || '');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error cargando equipos de red', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDevices();
    apiRequest<{ events: LiveNetEvent[] }>('/network/events')
      .then((res) => setLiveEvents(Array.isArray(res.events) ? res.events : []))
      .catch(() => {});

    const es = new EventSource('/api/network/stream', { withCredentials: true });
    const onConn = () => setSseOnline(true);
    const onEvt = (e: MessageEvent) => {
      try {
        const parsed = JSON.parse(e.data) as LiveNetEvent;
        setLiveEvents((prev) => [parsed, ...prev].slice(0, 50));
      } catch {
        // ignore
      }
    };
    es.addEventListener('connected', onConn);
    es.addEventListener('network-event', onEvt as EventListener);
    es.onerror = () => setSseOnline(false);
    return () => {
      es.removeEventListener('connected', onConn);
      es.removeEventListener('network-event', onEvt as EventListener);
      es.close();
      setSseOnline(false);
    };
  }, [loadDevices]);

  const webhookUrl = `${window.location.origin}/api/network/smartolt/webhook/${user?.tenant?.slug || 'default'}`;

  const handleCopyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhook(true);
      showToast('URL de Webhook SmartOLT copiada', 'success');
      setTimeout(() => setCopiedWebhook(false), 1800);
    } catch {
      showToast('No se pudo copiar la URL', 'error');
    }
  };

  const handleTestMikroTik = async (id: string) => {
    setTestingMk(true);
    setMkTest(null);
    try {
      const res = await apiRequest<MikroTikTestResult>(`/network/mikrotik/${id}/test`, { method: 'POST' });
      setMkTest(res);
      showToast(res.message, res.success ? 'success' : 'error');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error probando MikroTik', 'error');
    } finally {
      setTestingMk(false);
    }
  };

  const handleQueryMikroTik = async (id: string, command: MkQuery) => {
    setMkQuery(command);
    setMkLoadingRows(true);
    setMkRows([]);
    try {
      const res = await apiRequest<{ rows: Array<Record<string, string>> }>(`/network/mikrotik/${id}/query`, {
        method: 'POST',
        body: JSON.stringify({ command }),
      });
      setMkRows(res.rows || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error consultando RouterOS', 'error');
    } finally {
      setMkLoadingRows(false);
    }
  };

  const handlePppoeAction = (username: string, action: 'suspend' | 'reactivate') => {
    if (!selectedMkId || !username) return;
    const isCut = action === 'suspend';
    confirmAction({
      title: isCut ? 'Cortar servicio PPPoE' : 'Reactivar servicio PPPoE',
      description: isCut
        ? `¿Deshabilitar y desconectar inmediatamente a "${username}" en el MikroTik?`
        : `¿Reactivar el secret PPPoE de "${username}" en el MikroTik?`,
      confirmText: isCut ? 'Cortar ahora' : 'Reactivar',
      destructive: isCut,
      onConfirm: async () => {
        setPppoeActionUser(username);
        try {
          const res = await apiRequest<{ message: string }>(`/network/mikrotik/${selectedMkId}/pppoe/${action}`, {
            method: 'POST',
            body: JSON.stringify({ username }),
          });
          showToast(res.message, 'success');
          await handleQueryMikroTik(selectedMkId, mkQuery);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Error ejecutando acción en MikroTik', 'error');
        } finally {
          setPppoeActionUser(null);
        }
      },
    });
  };

  const handleTestOlt = async (id: string) => {
    setTestingOlt(true);
    try {
      const res = await apiRequest<{ message: string; olts: SmartOltOlt[] }>(`/network/smartolt/${id}/test`, {
        method: 'POST',
      });
      setOltList(res.olts || []);
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error probando SmartOLT', 'error');
    } finally {
      setTestingOlt(false);
    }
  };

  const loadOltData = async (id: string, view: OltView) => {
    setOltView(view);
    setOltLoading(true);
    try {
      if (view === 'olts') {
        const res = await apiRequest<{ olts: SmartOltOlt[] }>(`/network/smartolt/${id}/olts`);
        setOltList(res.olts || []);
      } else if (view === 'onus') {
        const res = await apiRequest<{ stats: typeof onuStats; onus: SmartOltOnu[] }>(`/network/smartolt/${id}/onus`);
        setOnuStats(res.stats);
        setOnuList(res.onus || []);
      } else {
        const res = await apiRequest<{ onus: SmartOltUnconf[] }>(`/network/smartolt/${id}/unconfigured`);
        setUnconfList(res.onus || []);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error consultando SmartOLT', 'error');
    } finally {
      setOltLoading(false);
    }
  };

  const filteredMkRows = mkRows.filter((row) => {
    const q = mkSearch.trim().toLowerCase();
    if (!q) return true;
    return Object.values(row).some((v) => String(v || '').toLowerCase().includes(q));
  });

  const filteredOnus = onuList.filter((o) => {
    const q = oltSearch.trim().toLowerCase();
    if (!q) return true;
    return `${o.name} ${o.sn} ${o.oltName} ${o.zone} ${o.odb} ${o.status}`.toLowerCase().includes(q);
  });

  const mkColumns =
    mkQuery === '/ppp/active/print'
      ? ['name', 'address', 'caller-id', 'uptime', 'service']
      : mkQuery === '/ppp/secret/print'
      ? ['name', 'profile', 'service', 'remote-address', 'disabled']
      : mkQuery === '/interface/print'
      ? ['name', 'type', 'running', 'rx-byte', 'tx-byte']
      : ['address', 'network', 'interface', 'disabled'];

  return (
    <div className="space-y-4">
      {/* Barra superior de pestañas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[var(--loa-surface)] border border-[var(--loa-border)]">
          {(
            [
              { id: 'mikrotik', label: `MikroTik (${mikrotiks.length})`, icon: Router },
              { id: 'olt', label: `OLT / SmartOLT (${smartolts.length})`, icon: Server },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative inline-flex items-center gap-2 px-4 h-9 rounded-xl text-[13px] font-medium cursor-pointer transition-colors ${
                  active ? 'text-[var(--loa-btn-text)]' : 'text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="network-tab-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-[var(--loa-btn-bg)]"
                  />
                )}
                <Icon size={15} className="relative z-10" />
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setScriptModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium cursor-pointer"
          >
            <Terminal size={14} className="text-sky-500" />
            Script Winbox
          </button>
          <button
            type="button"
            onClick={loadDevices}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Actualizar
          </button>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium cursor-pointer"
            >
              <Settings size={14} />
              Conexiones API
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="loa-card py-24 flex items-center justify-center">
          <Loader2 size={24} className="animate-spin text-[var(--loa-text-muted)]" />
        </div>
      ) : tab === 'mikrotik' ? (
        mikrotiks.length === 0 ? (
          <div className="loa-card py-16 px-6 text-center flex flex-col items-center gap-3">
            <Router size={30} className="text-[var(--loa-text-muted)]" />
            <p className="text-[15px] font-semibold">No hay routers MikroTik configurados</p>
            <p className="text-[13px] text-[var(--loa-text-muted)] max-w-md">
              Agrega tu MikroTik en <strong>Configuración → Conexiones API</strong> (URL Base: <code>IP:8728</code>, API Key: <code>usuario:contraseña</code>).
            </p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className={primaryBtn.className}
                style={primaryBtn.style}
              >
                <Settings size={15} />
                Ir a Conexiones API
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)] gap-4 items-start">
            <div className="loa-card overflow-hidden divide-y divide-[var(--loa-border)]">
              {mikrotiks.map((mk) => (
                <button
                  key={mk.id}
                  type="button"
                  onClick={() => {
                    setSelectedMkId(mk.id);
                    setMkTest(null);
                    setMkRows([]);
                  }}
                  className={`w-full p-4 text-left cursor-pointer transition-colors ${
                    selectedMkId === mk.id ? 'bg-[var(--loa-accent-soft)]/50' : 'hover:bg-[var(--loa-surface-hover)]/60'
                  }`}
                >
                  <p className="text-[13.5px] font-semibold truncate">{mk.name}</p>
                  <p className="text-[11.5px] font-mono text-[var(--loa-text-muted)] truncate mt-0.5">{mk.baseUrl}</p>
                  {mk.lastStatus && (
                    <p className="text-[11px] text-[var(--loa-text-muted)] truncate mt-1">{mk.lastStatus}</p>
                  )}
                </button>
              ))}
            </div>

            <div className="space-y-4 min-w-0">
              <div className="loa-card p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Activity size={18} className="text-sky-500" />
                  <div>
                    <p className="text-[14px] font-semibold">
                      {mikrotiks.find((m) => m.id === selectedMkId)?.name || 'MikroTik'}
                    </p>
                    <p className="text-[11.5px] font-mono text-[var(--loa-text-muted)]">
                      {mikrotiks.find((m) => m.id === selectedMkId)?.baseUrl}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={testingMk || !selectedMkId}
                  onClick={() => handleTestMikroTik(selectedMkId)}
                  className={primaryBtn.className}
                  style={primaryBtn.style}
                >
                  {testingMk ? <Loader2 size={14} className="animate-spin" /> : <Wifi size={14} />}
                  Probar conexión
                </button>
              </div>

              {mkTest && (
                <div className={`loa-card p-4 space-y-3 border ${mkTest.success ? 'border-emerald-500/40' : 'border-rose-500/40'}`}>
                  <div className="flex items-center gap-2 text-[13px] font-semibold">
                    {mkTest.success ? (
                      <CheckCircle2 size={16} className="text-emerald-500" />
                    ) : (
                      <XCircle size={16} className="text-rose-500" />
                    )}
                    <span>{mkTest.message}</span>
                  </div>
                  {mkTest.success && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[12px]">
                      <div className="p-2.5 rounded-xl bg-[var(--loa-surface-muted)]/60">
                        <span className="text-[var(--loa-text-muted)] flex items-center gap-1"><Cpu size={12} /> CPU</span>
                        <p className="font-bold text-[15px] tabular-nums">{mkTest.details.cpuLoad ?? 0}%</p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[var(--loa-surface-muted)]/60">
                        <span className="text-[var(--loa-text-muted)] flex items-center gap-1"><HardDrive size={12} /> RAM</span>
                        <p className="font-bold text-[15px] tabular-nums">{mkTest.details.usedMemPct ?? 0}%</p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[var(--loa-surface-muted)]/60">
                        <span className="text-[var(--loa-text-muted)]">RouterOS</span>
                        <p className="font-semibold font-mono truncate">{mkTest.details.version || '—'}</p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[var(--loa-surface-muted)]/60">
                        <span className="text-[var(--loa-text-muted)] flex items-center gap-1"><Clock size={12} /> Uptime</span>
                        <p className="font-semibold font-mono truncate">{mkTest.details.uptime || '—'}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Consultas RouterOS */}
              <div className="loa-card overflow-hidden">
                <div className="p-3.5 border-b border-[var(--loa-border)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { cmd: '/ppp/active/print', label: 'PPPoE Activos' },
                        { cmd: '/ppp/secret/print', label: 'Secrets' },
                        { cmd: '/interface/print', label: 'Interfaces' },
                        { cmd: '/ip/address/print', label: 'IPs' },
                      ] as const
                    ).map((btn) => (
                      <button
                        key={btn.cmd}
                        type="button"
                        onClick={() => handleQueryMikroTik(selectedMkId, btn.cmd)}
                        className={`px-3 h-8 rounded-lg text-[12px] font-medium border cursor-pointer ${
                          mkQuery === btn.cmd
                            ? 'bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] border-transparent'
                            : 'bg-[var(--loa-surface)] border-[var(--loa-border)] text-[var(--loa-text-secondary)]'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-56">
                    <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)]" />
                    <input
                      value={mkSearch}
                      onChange={(e) => setMkSearch(e.target.value)}
                      placeholder="Filtrar..."
                      className="w-full h-8 pl-8 pr-3 rounded-lg bg-[var(--loa-surface-muted)]/60 border border-[var(--loa-border)] outline-none text-[12px]"
                    />
                  </div>
                </div>

                {mkLoadingRows ? (
                  <div className="py-12 flex items-center justify-center">
                    <Loader2 size={20} className="animate-spin text-[var(--loa-text-muted)]" />
                  </div>
                ) : filteredMkRows.length === 0 ? (
                  <div className="py-10 text-center text-[12.5px] text-[var(--loa-text-muted)]">
                    Pulsa cualquiera de las consultas arriba para leer datos en vivo del MikroTik.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12px]">
                      <thead className="bg-[var(--loa-surface-muted)]/50 text-[var(--loa-text-muted)]">
                        <tr>
                          {mkColumns.map((col) => (
                            <th key={col} className="px-3.5 py-2.5 font-semibold uppercase tracking-wide text-[10.5px]">
                              {col}
                            </th>
                          ))}
                          {(mkQuery === '/ppp/active/print' || mkQuery === '/ppp/secret/print') && (
                            <th className="px-3.5 py-2.5 font-semibold uppercase tracking-wide text-[10.5px] text-right">
                              Acción
                            </th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--loa-border)]">
                        {filteredMkRows.slice(0, 150).map((row, idx) => {
                          const pppUser = row.name || '';
                          const isDisabled = row.disabled === 'true' || row.disabled === 'yes';
                          const busy = pppoeActionUser === pppUser;
                          return (
                            <tr key={idx} className="hover:bg-[var(--loa-surface-hover)]/40">
                              {mkColumns.map((col) => (
                                <td key={col} className="px-3.5 py-2 font-mono whitespace-nowrap">
                                  {row[col] || '—'}
                                </td>
                              ))}
                              {(mkQuery === '/ppp/active/print' || mkQuery === '/ppp/secret/print') && (
                                <td className="px-3.5 py-2 text-right whitespace-nowrap">
                                  {mkQuery === '/ppp/active/print' || !isDisabled ? (
                                    <button
                                      type="button"
                                      disabled={busy || !pppUser}
                                      onClick={() => handlePppoeAction(pppUser, 'suspend')}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/12 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 text-[11px] font-semibold cursor-pointer disabled:opacity-45"
                                    >
                                      {busy ? <Loader2 size={11} className="animate-spin" /> : <PowerOff size={11} />}
                                      Cortar
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={busy || !pppUser}
                                      onClick={() => handlePppoeAction(pppUser, 'reactivate')}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 text-[11px] font-semibold cursor-pointer disabled:opacity-45"
                                    >
                                      {busy ? <Loader2 size={11} className="animate-spin" /> : <Power size={11} />}
                                      Reactivar
                                    </button>
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      ) : smartolts.length === 0 ? (
        <div className="loa-card py-16 px-6 text-center flex flex-col items-center gap-3">
          <Server size={30} className="text-[var(--loa-text-muted)]" />
          <p className="text-[15px] font-semibold">No hay conexiones SmartOLT configuradas</p>
          <p className="text-[13px] text-[var(--loa-text-muted)] max-w-md">
            Agrega SmartOLT en <strong>Configuración → Conexiones API</strong> (URL Base: <code>https://tu-subdominio.smartolt.com/api</code>, API Key: <code>X-Token</code>).
          </p>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className={primaryBtn.className}
              style={primaryBtn.style}
            >
              <Settings size={15} />
              Ir a Conexiones API
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="loa-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                { id: 'olts', label: 'OLTs' },
                { id: 'onus', label: 'ONUs' },
                { id: 'unconfigured', label: 'Sin autorizar' },
                { id: 'events', label: `En vivo (${liveEvents.length})` },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => (v.id === 'events' ? setOltView('events') : loadOltData(selectedOltId, v.id))}
                  className={`px-3.5 h-9 rounded-xl text-[12.5px] font-medium border cursor-pointer ${
                    oltView === v.id
                      ? 'bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] border-transparent'
                      : 'bg-[var(--loa-surface)] border-[var(--loa-border)] text-[var(--loa-text-secondary)]'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              {oltView === 'onus' && (
                <input
                  value={oltSearch}
                  onChange={(e) => setOltSearch(e.target.value)}
                  placeholder="Buscar ONU / SN / zona..."
                  className="h-9 px-3 rounded-xl bg-[var(--loa-surface-muted)]/60 border border-[var(--loa-border)] outline-none text-[12.5px]"
                />
              )}
              <button
                type="button"
                disabled={testingOlt || !selectedOltId}
                onClick={() => handleTestOlt(selectedOltId)}
                className={primaryBtn.className}
                style={primaryBtn.style}
              >
                {testingOlt ? <Loader2 size={14} className="animate-spin" /> : <Wifi size={14} />}
                Probar SmartOLT
              </button>
            </div>
          </div>

          {oltView === 'onus' && onuStats.total > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {[
                { label: 'Total ONUs', val: onuStats.total, cls: '' },
                { label: 'Online', val: onuStats.online, cls: 'text-emerald-600 dark:text-emerald-400' },
                { label: 'LOS', val: onuStats.los, cls: 'text-rose-500' },
                { label: 'Power Fail', val: onuStats.powerFail, cls: 'text-amber-500' },
                { label: 'Offline', val: onuStats.offline, cls: 'text-slate-500' },
                { label: 'Señal crítica', val: onuStats.criticalSignal, cls: 'text-rose-500' },
              ].map((kpi) => (
                <div key={kpi.label} className="loa-card p-3.5">
                  <p className="text-[11px] text-[var(--loa-text-muted)]">{kpi.label}</p>
                  <p className={`text-[20px] font-bold tabular-nums ${kpi.cls}`}>{kpi.val}</p>
                </div>
              ))}
            </div>
          )}

          <div className="loa-card overflow-hidden">
            {oltLoading ? (
              <div className="py-16 flex items-center justify-center">
                <Loader2 size={22} className="animate-spin text-[var(--loa-text-muted)]" />
              </div>
            ) : oltView === 'olts' ? (
              oltList.length === 0 ? (
                <div className="py-12 text-center text-[13px] text-[var(--loa-text-muted)]">
                  Pulsa <strong>OLTs</strong> o <strong>Probar SmartOLT</strong> para cargar los equipos.
                </div>
              ) : (
                <div className="divide-y divide-[var(--loa-border)]">
                  {oltList.map((o) => (
                    <div key={o.id} className="p-4 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[13.5px] font-semibold">{o.name}</p>
                        <p className="text-[11.5px] font-mono text-[var(--loa-text-muted)]">
                          {o.ip || '—'} · {o.hardware_version || 'GPON OLT'}
                        </p>
                      </div>
                      <div className="text-right text-[11.5px] text-[var(--loa-text-muted)] font-mono">
                        <p>Uptime: {o.uptime || '—'}</p>
                        {o.env_temp && <p>Temp: {o.env_temp}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : oltView === 'onus' ? (
              filteredOnus.length === 0 ? (
                <div className="py-12 text-center text-[13px] text-[var(--loa-text-muted)]">
                  Sin ONUs para mostrar.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12px]">
                    <thead className="bg-[var(--loa-surface-muted)]/50 text-[var(--loa-text-muted)]">
                      <tr>
                        <th className="px-3.5 py-2.5">ONU / Cliente</th>
                        <th className="px-3.5 py-2.5">SN</th>
                        <th className="px-3.5 py-2.5">OLT / PON</th>
                        <th className="px-3.5 py-2.5">Estado</th>
                        <th className="px-3.5 py-2.5">Rx Power</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--loa-border)]">
                      {filteredOnus.map((o) => (
                        <tr key={o.externalId || o.sn}>
                          <td className="px-3.5 py-2.5 font-medium">{o.name}</td>
                          <td className="px-3.5 py-2.5 font-mono">{o.sn}</td>
                          <td className="px-3.5 py-2.5 text-[var(--loa-text-muted)]">
                            {o.oltName} · {o.board}/{o.port}
                          </td>
                          <td className="px-3.5 py-2.5">{o.status}</td>
                          <td
                            className={`px-3.5 py-2.5 font-mono font-semibold ${
                              o.signalQuality === 'critical'
                                ? 'text-rose-500'
                                : o.signalQuality === 'warning'
                                ? 'text-amber-500'
                                : o.signalQuality === 'optimal'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : ''
                            }`}
                          >
                            {o.rxPower || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : oltView === 'events' ? (
              <div className="divide-y divide-[var(--loa-border)]">
                <div className="p-4 bg-[var(--loa-surface-muted)]/35 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-[12px] font-semibold flex items-center gap-1.5">
                      <Radio size={13} className={sseOnline ? 'text-emerald-500 animate-pulse' : 'text-slate-400'} />
                      Webhook en tiempo real para SmartOLT (SSE {sseOnline ? 'conectado' : 'reconectando'})
                    </p>
                    <p className="text-[11px] font-mono text-[var(--loa-text-muted)] truncate">{webhookUrl}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyWebhook}
                    className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-[var(--loa-border)] bg-[var(--loa-surface)] text-[11.5px] font-semibold cursor-pointer shrink-0"
                  >
                    {copiedWebhook ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                    {copiedWebhook ? 'Copiado' : 'Copiar Webhook'}
                  </button>
                </div>
                {liveEvents.length === 0 ? (
                  <div className="py-12 px-4 text-center text-[13px] text-[var(--loa-text-muted)]">
                    Pega la URL del Webhook en SmartOLT → API Key → Edit para ver caídas PON y cambios de ONUs en vivo.
                  </div>
                ) : (
                  liveEvents.map((ev) => (
                    <div key={ev.id} className="px-4 py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              ev.severity === 'danger'
                                ? 'bg-rose-500'
                                : ev.severity === 'warning'
                                ? 'bg-amber-500'
                                : ev.severity === 'success'
                                ? 'bg-emerald-500'
                                : 'bg-blue-500'
                            }`}
                          />
                          <p className="text-[13px] font-semibold truncate">{ev.title}</p>
                        </div>
                        <p className="text-[11.5px] text-[var(--loa-text-muted)] truncate mt-0.5">{ev.details}</p>
                      </div>
                      <span className="text-[11px] font-mono text-[var(--loa-text-muted)] shrink-0">
                        {new Date(ev.at).toLocaleTimeString('es-PE')}
                      </span>
                    </div>
                  ))
                )}
              </div>
            ) : unconfList.length === 0 ? (
              <div className="py-12 text-center text-[13px] text-[var(--loa-text-muted)]">
                No hay ONUs sin autorizar pendientes.
              </div>
            ) : (
              <div className="divide-y divide-[var(--loa-border)]">
                {unconfList.map((u, idx) => (
                  <div key={`${u.sn}-${idx}`} className="p-4 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-[13px] font-semibold">{u.sn}</p>
                      <p className="text-[11.5px] text-[var(--loa-text-muted)]">
                        {u.olt_name || 'OLT'} · {u.pon_type} {u.board}/{u.port} · {u.onu_type_name}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 text-[11px] font-semibold">
                      Pendiente
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      <MikroTikScriptModal open={scriptModalOpen} onClose={() => setScriptModalOpen(false)} />
    </div>
  );
}

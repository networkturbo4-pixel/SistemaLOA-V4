import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Terminal, Copy, Check, X, RefreshCw, Shield } from 'lucide-react';
import { useDesign, getModalStyleClass } from '../context/DesignContext';

type ScriptMode = 'v7_wireguard' | 'v6_sstp' | 'direct_api';

function randomSecret(len = 14): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

interface MikroTikScriptModalProps {
  open: boolean;
  onClose: () => void;
}

export function MikroTikScriptModal({ open, onClose }: MikroTikScriptModalProps) {
  const { design, showToast } = useDesign();

  const [mode, setMode] = useState<ScriptMode>('v7_wireguard');
  const [apiUser, setApiUser] = useState('loa_api');
  const [apiPass, setApiPass] = useState(() => randomSecret(14));
  const [apiPort, setApiPort] = useState('8728');
  const [vpsHost, setVpsHost] = useState('vpn.tu-dominio.com');
  const [vpnPort, setVpnPort] = useState('51820');
  const [allowedApiIp, setAllowedApiIp] = useState('10.254.0.1');
  const [tunnelIp, setTunnelIp] = useState('10.254.0.10/24');
  const [wgServerPubKey, setWgServerPubKey] = useState('PEGAR_PUBLIC_KEY_DEL_VPS');
  const [sstpUser, setSstpUser] = useState('mk_nodo_01');
  const [sstpPass, setSstpPass] = useState(() => randomSecret(12));
  const [copied, setCopied] = useState(false);

  const script = useMemo(() => {
    const cleanUser = apiUser.trim() || 'loa_api';
    const cleanPass = apiPass.trim() || 'CambiarClave123';
    const cleanApiIp = allowedApiIp.trim() || '10.254.0.1';
    const cleanPort = apiPort.trim() || '8728';
    const cleanVps = vpsHost.trim() || 'vpn.tu-dominio.com';

    const lines: string[] = [
      '# ==================================================',
      '# SISTEMA LOA V4 - Script de vinculacion MikroTik',
      `# Modo: ${
        mode === 'v7_wireguard'
          ? 'RouterOS v7 (WireGuard - Recomendado)'
          : mode === 'v6_sstp'
          ? 'RouterOS v6 (SSTP fallback)'
          : 'API Directa (sin VPN)'
      }`,
      '# ==================================================',
      '',
      '# 1. Crear grupo y usuario API con permisos minimos',
      '/user group add name=loa-api-group policy=read,write,api,policy,!ssh,!telnet,!ftp,!winbox,!web,!reboot,!sensitive',
      `/user add name=${cleanUser} password="${cleanPass}" group=loa-api-group comment="API Sistema LOA V4"`,
      '',
      '# 2. Habilitar servicio API restringido solo al VPS/VPN',
      `/ip service set api disabled=no port=${cleanPort} address=${cleanApiIp}/32`,
    ];

    if (mode === 'v7_wireguard') {
      lines.push(
        '',
        '# 3. Tunel WireGuard (RouterOS v7 - ultra rapido)',
        '/interface wireguard add name=wg-loa listen-port=13231 comment="Tunel VPN Sistema LOA V4"',
        `/ip address add address=${tunnelIp.trim() || '10.254.0.10/24'} interface=wg-loa`,
        `/interface wireguard peers add interface=wg-loa public-key="${wgServerPubKey.trim() || 'PUBLIC_KEY_VPS'}" endpoint-address=${cleanVps} endpoint-port=${vpnPort.trim() || '51820'} allowed-address=${cleanApiIp}/32 persistent-keepalive=25s`,
        '',
        '# 4. Ver tu Public Key para pegarla en el VPS:',
        '/interface wireguard print detail where name=wg-loa',
      );
    } else if (mode === 'v6_sstp') {
      lines.push(
        '',
        '# 3. Cliente VPN SSTP (RouterOS v6)',
        '/ppp profile add name=loa-vpn',
        `/interface sstp-client add name=sstp-out-loa connect-to=${cleanVps}:${vpnPort.trim() || '4433'} user="${sstpUser.trim()}" password="${sstpPass.trim()}" profile=loa-vpn disabled=no comment="VPN Sistema LOA V4"`,
        '',
        '# 4. Verificar IP asignada (Local Address):',
        '/interface sstp-client print detail where name=sstp-out-loa',
      );
    } else {
      lines.push(
        '',
        '# Nota: En modo API directa, usa tu IP publica o DDNS en SISTEMA LOA V4:',
        '# /ip cloud set ddns-enabled=yes',
        '# /ip cloud print',
      );
    }

    return lines.join('\n');
  }, [mode, apiUser, apiPass, apiPort, vpsHost, vpnPort, allowedApiIp, tunnelIp, wgServerPubKey, sstpUser, sstpPass]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(script);
      setCopied(true);
      showToast('Script copiado. Pégalo en Winbox → New Terminal.', 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('No se pudo copiar el script.', 'error');
    }
  };

  const inputCls =
    'w-full h-9 px-3 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[12.5px] font-mono text-[var(--loa-text)]';
  const labelCls = 'block text-[11px] font-semibold text-[var(--loa-text-muted)] mb-1';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-black/50 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            className={`w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden ${getModalStyleClass(design.modalStyle)}`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[var(--loa-border)] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                  <Terminal size={18} />
                </div>
                <div>
                  <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)]">
                    Generador de Script Winbox (v6 / v7)
                  </h3>
                  <p className="text-[11.5px] text-[var(--loa-text-muted)]">
                    Copia y pega en Winbox → New Terminal para vincular tu MikroTik de forma segura
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Cuerpo */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Modo */}
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--loa-surface-muted)] border border-[var(--loa-border)]">
                {(
                  [
                    { id: 'v7_wireguard', label: 'v7 · WireGuard' },
                    { id: 'v6_sstp', label: 'v6 · SSTP' },
                    { id: 'direct_api', label: 'API Directa' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMode(m.id);
                      if (m.id === 'v7_wireguard') setVpnPort('51820');
                      if (m.id === 'v6_sstp') setVpnPort('4433');
                    }}
                    className={`py-2 px-2 rounded-lg text-[12px] font-semibold cursor-pointer transition-colors ${
                      mode === m.id
                        ? 'bg-[var(--loa-surface)] text-[var(--loa-text)] shadow-xs'
                        : 'text-[var(--loa-text-muted)] hover:text-[var(--loa-text)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Campos */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>Usuario API</label>
                  <input value={apiUser} onChange={(e) => setApiUser(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Contraseña API</label>
                  <div className="flex gap-1">
                    <input value={apiPass} onChange={(e) => setApiPass(e.target.value)} className={inputCls} />
                    <button
                      type="button"
                      onClick={() => setApiPass(randomSecret(14))}
                      title="Generar contraseña"
                      className="shrink-0 w-9 h-9 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] flex items-center justify-center text-[var(--loa-text-muted)] hover:text-[var(--loa-text)] cursor-pointer"
                    >
                      <RefreshCw size={13} />
                    </button>
                  </div>
                </div>
                <div>
                  <label className={labelCls}>IP permitida API</label>
                  <input value={allowedApiIp} onChange={(e) => setAllowedApiIp(e.target.value)} className={inputCls} />
                </div>

                <div>
                  <label className={labelCls}>Puerto API</label>
                  <input value={apiPort} onChange={(e) => setApiPort(e.target.value)} className={inputCls} />
                </div>

                {mode !== 'direct_api' && (
                  <>
                    <div>
                      <label className={labelCls}>Servidor VPN (VPS)</label>
                      <input value={vpsHost} onChange={(e) => setVpsHost(e.target.value)} className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Puerto VPN</label>
                      <input value={vpnPort} onChange={(e) => setVpnPort(e.target.value)} className={inputCls} />
                    </div>
                  </>
                )}

                {mode === 'v7_wireguard' && (
                  <>
                    <div>
                      <label className={labelCls}>IP del túnel</label>
                      <input value={tunnelIp} onChange={(e) => setTunnelIp(e.target.value)} className={inputCls} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>Public Key del VPS (WireGuard)</label>
                      <input
                        value={wgServerPubKey}
                        onChange={(e) => setWgServerPubKey(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </>
                )}

                {mode === 'v6_sstp' && (
                  <>
                    <div>
                      <label className={labelCls}>Usuario SSTP</label>
                      <input value={sstpUser} onChange={(e) => setSstpUser(e.target.value)} className={inputCls} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>Contraseña SSTP</label>
                      <input value={sstpPass} onChange={(e) => setSstpPass(e.target.value)} className={inputCls} />
                    </div>
                  </>
                )}
              </div>

              {/* Script generado */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-semibold text-[var(--loa-text)] flex items-center gap-1.5">
                    <Shield size={13} className="text-emerald-500" />
                    Script listo para Winbox (usuario con permisos mínimos)
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] text-[12px] font-semibold cursor-pointer"
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    {copied ? 'Copiado' : 'Copiar script'}
                  </button>
                </div>
                <pre className="p-3.5 rounded-2xl bg-[#0d1117] text-[#e6edf3] text-[11.5px] font-mono overflow-x-auto leading-relaxed border border-white/10">
                  {script}
                </pre>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

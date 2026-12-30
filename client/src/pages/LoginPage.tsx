import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  Database,
  IdCard,
  Info,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User as UserIcon,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getInitials } from '../lib/api';
import type { ClientPortalSession } from './ClientPortalPage';

interface LoginPageProps {
  onClientLogin?: (session: ClientPortalSession) => void;
}

interface PublicTenant {
  id?: string;
  name: string;
  slug: string;
  logoUrl?: string | null;
  logoDarkUrl?: string | null;
}

type PortalTab = 'staff' | 'client';

export function LoginPage({ onClientLogin }: LoginPageProps) {
  const { login, dbStatus } = useAuth();
  const { resolvedTheme } = useTheme();

  const [portalTab, setPortalTab] = useState<PortalTab>('staff');

  // Public tenants list for the left panel (desktop only, informational)
  const [tenants, setTenants] = useState<PublicTenant[]>([]);
  const [loadingTenants, setLoadingTenants] = useState(true);

  // Staff form
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Client portal form
  const [clientDoc, setClientDoc] = useState('');
  const [clientPhoneLast4, setClientPhoneLast4] = useState('');
  const [clientNotice, setClientNotice] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/tenants/public')
      .then((res) => (res.ok ? res.json() : { tenants: [] }))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.tenants)) {
          setTenants(data.tenants);
        }
      })
      .catch(() => {
        if (!cancelled) setTenants([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingTenants(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleStaffSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al iniciar sesión');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClientSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setClientNotice(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/portal/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          documentNumber: clientDoc.trim(),
          phoneLast4: clientPhoneLast4.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setClientNotice(data?.error || 'No se encontró un cliente con ese DNI o CE.');
        return;
      }
      onClientLogin?.(data as ClientPortalSession);
    } catch {
      setClientNotice('No se pudo conectar con el servidor. Intenta nuevamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const switchPortalTab = (next: PortalTab) => {
    setPortalTab(next);
    setError(null);
    setClientNotice(null);
  };

  return (
    <div
      className="fixed inset-0 h-[100dvh] md:static md:h-auto md:min-h-screen flex flex-col items-center justify-center p-5 sm:p-6 bg-[var(--loa-bg)] overflow-hidden"
      style={{
        backgroundImage: 'radial-gradient(var(--loa-border-strong) 1px, transparent 1px)',
        backgroundSize: '26px 26px',
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
        className="w-full max-w-[400px] md:max-w-[920px] grid grid-cols-1 md:grid-cols-12 relative z-10 md:bg-[var(--loa-surface)] md:border md:border-[var(--loa-border)] md:shadow-[var(--loa-shadow-popover)] md:rounded-[calc(var(--loa-radius,18px)+4px)] md:overflow-hidden"
      >
        {/* Columna izquierda (solo escritorio): Frase corta + Logos en blanco y negro */}
        <aside className="hidden md:flex md:col-span-5 bg-[var(--loa-surface-muted)]/60 border-r border-[var(--loa-border)] p-8 flex-col justify-between gap-7">
          <div>
            <div>
              <h1 className="text-[20px] font-semibold tracking-tight text-[var(--loa-text)] leading-snug">
                Todo en un solo lugar
              </h1>
              <p className="text-[12.5px] text-[var(--loa-text-muted)] mt-1">
                Gestión inteligente y minimalista
              </p>
            </div>

            <div className="mt-8">
              <span className="block text-[11.5px] font-medium text-[var(--loa-text-secondary)] mb-3">
                Empresas en el sistema
              </span>

              {loadingTenants ? (
                <div className="grid grid-cols-2 gap-3">
                  {[0, 1].map((i) => (
                    <div
                      key={i}
                      className="h-[88px] rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)]/70 animate-pulse"
                    />
                  ))}
                </div>
              ) : tenants.length > 0 ? (
                <div
                  className={`grid gap-3 ${
                    tenants.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                  }`}
                >
                  {tenants.map((t) => {
                    const logo =
                      resolvedTheme === 'dark'
                        ? t.logoDarkUrl || t.logoUrl
                        : t.logoUrl || t.logoDarkUrl;
                    return (
                      <div
                        key={t.id}
                        title={t.name}
                        className={`flex flex-col items-center justify-center gap-2 p-3.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] ${
                          tenants.length === 1 ? 'min-h-[112px]' : 'min-h-[92px]'
                        }`}
                      >
                        {logo ? (
                          <img
                            src={logo}
                            alt={t.name}
                            className={`w-auto object-contain grayscale contrast-110 opacity-85 ${
                              tenants.length === 1 ? 'max-h-14 max-w-[190px]' : 'max-h-9 max-w-[110px]'
                            }`}
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] flex items-center justify-center text-[13px] font-semibold text-[var(--loa-text)]">
                            {getInitials(t.name) || <Building2 size={16} />}
                          </div>
                        )}

                        <span className="text-[11.5px] font-medium text-[var(--loa-text-secondary)] truncate max-w-full leading-tight">
                          {t.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 py-8 px-4 rounded-xl border border-dashed border-[var(--loa-border-strong)] bg-[var(--loa-surface)]/50 text-center">
                  <Building2 size={20} className="text-[var(--loa-text-muted)]" />
                  <p className="text-[12px] text-[var(--loa-text-muted)]">
                    No hay empresas activas registradas aún.
                  </p>
                </div>
              )}
            </div>
          </div>

          <p className="text-[11.5px] text-[var(--loa-text-muted)] leading-relaxed">
            El sistema detectará automáticamente tu empresa al iniciar sesión.
          </p>
        </aside>

        {/* Columna derecha (en móvil se muestra sola, sin card, centrada y fija): Pestaña + Formulario */}
        <section className="md:col-span-7 p-0 md:p-9 flex flex-col justify-start md:justify-center min-h-[370px] md:min-h-0">
          {/* Pestañas: Personal / Portal de cliente */}
          <div className="w-full grid grid-cols-2 p-1 rounded-xl bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] mb-6">
            {(
              [
                { key: 'staff', label: 'Personal', icon: ShieldCheck },
                { key: 'client', label: 'Portal de cliente', icon: UserIcon },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = portalTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => switchPortalTab(tab.key)}
                  className={`relative flex items-center justify-center gap-1.5 sm:gap-2 py-2 px-2 sm:px-3 rounded-lg text-[12.5px] sm:text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'text-[var(--loa-text)]'
                      : 'text-[var(--loa-text-muted)] hover:text-[var(--loa-text-secondary)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="login-portal-tab"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-[var(--loa-surface)] shadow-xs border border-[var(--loa-border)]"
                    />
                  )}
                  <Icon size={15} className="relative z-10 shrink-0" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Alerta si hay problema real de conexión */}
          {dbStatus && !dbStatus.ok && (
            <div className="mb-5 flex items-start gap-2.5 p-3 rounded-xl border text-[12.5px] bg-amber-50/80 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-800 dark:text-amber-300">
              <Database size={16} className="shrink-0 mt-0.5" />
              <span>{dbStatus.message}</span>
            </div>
          )}

          <AnimatePresence mode="wait">
            {portalTab === 'staff' ? (
              <motion.div
                key="staff-login"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                <div className="mb-5">
                  <h2 className="text-[21px] font-semibold tracking-tight text-[var(--loa-text)]">
                    Bienvenido de nuevo
                  </h2>
                  <p className="text-[13.5px] text-[var(--loa-text-secondary)] mt-1">
                    Ingresa con tu cuenta para acceder al espacio de trabajo.
                  </p>
                </div>

                <AnimatePresence>
                  {error && (
                    <motion.div
                      key="login-error"
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
                      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                      transition={{ duration: 0.32 }}
                      className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-300 text-[13px]"
                    >
                      <AlertCircle size={16} className="shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <form
                  onSubmit={handleStaffSubmit}
                  autoComplete="off"
                  data-form-type="other"
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-[12.5px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Correo electrónico
                    </label>
                    <div className="relative">
                      <Mail
                        size={16}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)]"
                      />
                      <input
                        type="email"
                        required
                        name="loa-login-identity"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="off"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        data-form-type="other"
                        placeholder="tu@empresa.com"
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[14px] text-[var(--loa-text)] transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[12.5px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Contraseña
                    </label>
                    <div className="relative">
                      <Lock
                        size={16}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)]"
                      />
                      <input
                        type="password"
                        required
                        name="loa-login-secret"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="new-password"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        data-form-type="other"
                        placeholder="••••••••"
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[14px] text-[var(--loa-text)] transition-colors"
                      />
                    </div>
                  </div>

                  <motion.button
                    whileTap={{ scale: 0.985 }}
                    type="submit"
                    disabled={submitting}
                    className="w-full h-11 rounded-xl bg-[#111318] dark:bg-white text-white dark:text-[#111318] font-medium text-[14px] hover:opacity-90 transition-opacity flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'Procesando...' : 'Iniciar sesión'}
                    {!submitting && <ArrowRight size={16} />}
                  </motion.button>
                </form>
              </motion.div>
            ) : (
              <motion.div
                key="client-portal"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                <div className="mb-5">
                  <h2 className="text-[21px] font-semibold tracking-tight text-[var(--loa-text)]">
                    Portal de cliente
                  </h2>
                  <p className="text-[13.5px] text-[var(--loa-text-secondary)] mt-1">
                    Consulta tus servicios, recibos y estado de conexión.
                  </p>
                </div>

                <AnimatePresence>
                  {clientNotice && (
                    <motion.div
                      key="client-notice"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                      transition={{ duration: 0.2 }}
                      className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-300 text-[12.5px]"
                    >
                      <Info size={16} className="shrink-0 mt-0.5" />
                      <span>{clientNotice}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <form
                  onSubmit={handleClientSubmit}
                  autoComplete="off"
                  data-form-type="other"
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-[12.5px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Número de DNI o CE
                    </label>
                    <div className="relative">
                      <IdCard
                        size={16}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)]"
                      />
                      <input
                        required
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9A-Za-z]{6,20}"
                        maxLength={20}
                        name="loa-client-dni"
                        value={clientDoc}
                        onChange={(e) => setClientDoc(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())}
                        autoComplete="off"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        placeholder="Ej. 71234567 o 001234567"
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[14px] text-[var(--loa-text)] tabular-nums transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[12.5px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Últimos 4 dígitos de tu celular registrado
                    </label>
                    <div className="relative">
                      <Phone
                        size={16}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)]"
                      />
                      <input
                        required
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9]{4}"
                        maxLength={4}
                        name="loa-client-phone4"
                        value={clientPhoneLast4}
                        onChange={(e) => setClientPhoneLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        autoComplete="off"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        placeholder="Ej. 4821"
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[14px] text-[var(--loa-text)] tabular-nums transition-colors"
                      />
                    </div>
                  </div>

                  <motion.button
                    whileTap={{ scale: 0.985 }}
                    type="submit"
                    disabled={submitting}
                    className="w-full h-11 rounded-xl bg-[#111318] dark:bg-white text-white dark:text-[#111318] font-medium text-[14px] hover:opacity-90 transition-opacity flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'Ingresando...' : 'Ingresar al portal'}
                    {!submitting && <ArrowRight size={16} />}
                  </motion.button>
                </form>

                <div className="mt-5 pt-4 border-t border-[var(--loa-border)] flex items-center justify-between text-[12.5px]">
                  <span className="text-[var(--loa-text-muted)]">¿Eres parte del equipo?</span>
                  <button
                    type="button"
                    onClick={() => switchPortalTab('staff')}
                    className="font-medium text-[var(--loa-text)] hover:underline cursor-pointer"
                  >
                    Acceso personal
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </motion.div>
    </div>
  );
}

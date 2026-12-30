import { useEffect, useState, useCallback, lazy, Suspense } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LayoutDashboard, Users, Package, Boxes, FileCheck2, MessageSquare, Settings, Menu, WifiOff, RefreshCw } from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { useDesign } from './context/DesignContext';
import { apiRequest } from './lib/api';
import type { DashboardSummary, NavPage, WorkspaceSettings } from './types';
import type { ClientPortalSession } from './pages/ClientPortalPage';
import { Sidebar } from './components/Sidebar';
import { LoginPage } from './pages/LoginPage';

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ClientsPage = lazy(() => import('./pages/ClientsPage').then((m) => ({ default: m.ClientsPage })));
const ServicesPage = lazy(() => import('./pages/ServicesPage').then((m) => ({ default: m.ServicesPage })));
const InstallationsPage = lazy(() => import('./pages/InstallationsPage').then((m) => ({ default: m.InstallationsPage })));
const InventoryPage = lazy(() => import('./pages/InventoryPage').then((m) => ({ default: m.InventoryPage })));
const BackpackPage = lazy(() => import('./pages/BackpackPage').then((m) => ({ default: m.BackpackPage })));
const NetworkPage = lazy(() => import('./pages/NetworkPage').then((m) => ({ default: m.NetworkPage })));
const MapsPage = lazy(() => import('./pages/MapsPage').then((m) => ({ default: m.MapsPage })));
const MessagesPage = lazy(() => import('./pages/MessagesPage').then((m) => ({ default: m.MessagesPage })));
const AutomationPage = lazy(() => import('./pages/AutomationPage').then((m) => ({ default: m.AutomationPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const PublicDocumentPage = lazy(() => import('./pages/PublicDocumentPage').then((m) => ({ default: m.PublicDocumentPage })));
const ClientPortalPage = lazy(() => import('./pages/ClientPortalPage').then((m) => ({ default: m.ClientPortalPage })));
const TechnicianPortalPage = lazy(() => import('./pages/TechnicianPortalPage').then((m) => ({ default: m.TechnicianPortalPage })));

function PageLoader() {
  return (
    <div className="min-h-[260px] flex items-center justify-center">
      <div className="w-7 h-7 rounded-full border-2 border-[var(--loa-border-strong)] border-t-[var(--loa-text)] animate-spin" />
    </div>
  );
}

function isTechnicianRole(roleName?: string | null): boolean {
  if (!roleName) return false;
  return roleName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim() === 'tecnico';
}

function matchPublicRoute(): { kind: 'receipt' | 'contract' | 'act'; id: string } | null {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname;
  const rec = path.match(/^\/p\/recibo\/([^/]+)\/?$/);
  if (rec) return { kind: 'receipt', id: decodeURIComponent(rec[1]) };
  const con = path.match(/^\/p\/contrato\/([^/]+)\/?$/);
  if (con) return { kind: 'contract', id: decodeURIComponent(con[1]) };
  const act = path.match(/^\/p\/acta\/([^/]+)\/?$/);
  if (act) return { kind: 'act', id: decodeURIComponent(act[1]) };
  return null;
}

const VALID_PAGES = new Set<NavPage>([
  'dashboard',
  'clients',
  'services',
  'installations',
  'inventory',
  'backpack',
  'network',
  'maps',
  'messages',
  'automation',
  'settings',
]);

function readPageFromHash(): NavPage {
  if (typeof window === 'undefined') return 'dashboard';
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0] as NavPage;
  return VALID_PAGES.has(raw) ? raw : 'dashboard';
}

export function App() {
  const publicRoute = matchPublicRoute();
  const { user, loading, connectionError, logout, refreshUser, hasPermission } = useAuth();
  const { replaceDesign } = useDesign();
  const [page, setPageState] = useState<NavPage>(readPageFromHash);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const [bootError, setBootError] = useState<string | null>(null);

  const setPage = useCallback((next: NavPage) => {
    setPageState(next);
    if (typeof window !== 'undefined') {
      const targetHash = `#/${next}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash);
      }
    }
  }, []);

  useEffect(() => {
    const onHash = () => setPageState(readPageFromHash());
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onHash);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [settings, setSettings] = useState<WorkspaceSettings | null>(null);
  const [clientSession, setClientSession] = useState<ClientPortalSession | null>(null);
  const [checkingPortal, setCheckingPortal] = useState(true);

  useEffect(() => {
    if (publicRoute) {
      setCheckingPortal(false);
      return;
    }
    fetch('/api/portal/me', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : { client: null }))
      .then((data) => {
        if (data?.client) setClientSession(data as ClientPortalSession);
      })
      .catch(() => {})
      .finally(() => setCheckingPortal(false));
  }, [publicRoute]);

  const handleClientLogout = async () => {
    await fetch('/api/portal/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    setClientSession(null);
  };

  const isTechUser = Boolean(user && isTechnicianRole(user.roleDef?.name));

  const loadData = useCallback(async () => {
    if (!user || publicRoute || isTechUser) return;
    setBootError(null);
    const [sumRes, setRes] = await Promise.allSettled([
      apiRequest<DashboardSummary>('/dashboard/summary'),
      apiRequest<{ settings: WorkspaceSettings }>('/settings/boot'),
    ]);
    if (sumRes.status === 'fulfilled') {
      setSummary(sumRes.value);
    }
    if (setRes.status === 'fulfilled') {
      setSettings(setRes.value.settings);
      replaceDesign(setRes.value.settings?.designConfig);
    }
    if (sumRes.status === 'rejected' && setRes.status === 'rejected') {
      setBootError('No se pudieron cargar los datos iniciales. Verifica tu conexión.');
    }
  }, [user, publicRoute, isTechUser]);

  useEffect(() => {
    if (publicRoute || isTechUser) return;
    if (user) {
      loadData().catch(() => setBootError('Error al cargar la configuración inicial.'));
    } else {
      setSummary(null);
      setSettings(null);
      document.title = 'SISTEMA LOA';
    }
  }, [user, loadData, publicRoute, isTechUser]);

  // Actualizar título de pestaña y favicon dinámicamente con el tenant
  useEffect(() => {
    if (publicRoute) return;
    const title = settings?.name || user?.tenant?.name;
    document.title = title ? `${title} · SISTEMA LOA` : 'SISTEMA LOA';

    const faviconUrl = user?.tenant?.faviconUrl;
    if (faviconUrl) {
      let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = faviconUrl;
    }
  }, [settings?.name, user?.tenant?.name, user?.tenant?.faviconUrl, publicRoute]);

  if (publicRoute) {
    return (
      <Suspense fallback={<PageLoader />}>
        <PublicDocumentPage kind={publicRoute.kind} id={publicRoute.id} />
      </Suspense>
    );
  }

  if (loading || checkingPortal) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--loa-bg)]">
        <div className="w-8 h-8 rounded-full border-2 border-[var(--loa-border-strong)] border-t-[var(--loa-text)] animate-spin" />
      </div>
    );
  }

  if (clientSession) {
    return (
      <Suspense fallback={<PageLoader />}>
        <ClientPortalPage session={clientSession} onLogout={handleClientLogout} />
      </Suspense>
    );
  }

  if (!user) {
    return <LoginPage onClientLogin={setClientSession} />;
  }

  if (isTechUser) {
    return (
      <Suspense fallback={<PageLoader />}>
        <TechnicianPortalPage user={user} onLogout={logout} />
      </Suspense>
    );
  }

  const handleToggleAway = async () => {
    await apiRequest('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify({ isAway: !user.isAway }),
    });
    await refreshUser();
  };

  const handleSaveSettings = async (patch: Partial<WorkspaceSettings>) => {
    const res = await apiRequest<{ settings: WorkspaceSettings }>('/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setSettings(res.settings);
    if (res.settings?.designConfig) {
      replaceDesign(res.settings.designConfig);
    }
  };

  const handleToggleNotifications = async () => {
    await handleSaveSettings({ pauseNotifications: !settings?.pauseNotifications });
  };

  const canViewSettings =
    hasPermission('config.ver') ||
    hasPermission('config.empresa') ||
    hasPermission('config.personalizacion') ||
    hasPermission('usuarios.ver') ||
    hasPermission('roles.gestionar') ||
    hasPermission('api.gestionar') ||
    hasPermission('backups.gestionar');

  const mobileNavItems = (
    [
      { key: 'dashboard', label: 'Inicio', icon: LayoutDashboard, show: true },
      {
        key: 'messages',
        label: 'Mensajes',
        icon: MessageSquare,
        show:
          hasPermission('mensajes.ver') ||
          hasPermission('mensajes.enviar') ||
          hasPermission('mensajes.gestionar') ||
          hasPermission('api.gestionar'),
      },
      {
        key: 'clients',
        label: 'Clientes',
        icon: Users,
        show: hasPermission('clientes.ver') || hasPermission('clientes.crear'),
      },
      {
        key: 'services',
        label: 'Servicios',
        icon: Package,
        show: hasPermission('servicios.ver') || hasPermission('servicios.crear'),
      },
      {
        key: 'installations',
        label: 'Actas',
        icon: FileCheck2,
        show: hasPermission('actas.ver') || hasPermission('actas.crear'),
      },
      {
        key: 'inventory',
        label: 'Inventario',
        icon: Boxes,
        show: hasPermission('inventario.ver') || hasPermission('inventario.crear'),
      },
      { key: 'settings', label: 'Config', icon: Settings, show: canViewSettings },
    ] as const
  )
    .filter((item) => item.show)
    .slice(0, 4);

  return (
    <div className="h-[100dvh] flex bg-[var(--loa-bg)] overflow-hidden">
      <Sidebar
        page={page}
        user={user}
        settings={settings}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={setPage}
        onToggleAway={handleToggleAway}
        onToggleNotifications={handleToggleNotifications}
        onLogout={logout}
      />

      {/* Sin cabecera superior ni botón hamburguesa arriba; contenido directo arriba */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative">
        {(isOffline || connectionError || bootError) && (
          <div
            role="alert"
            className="px-4 py-2 bg-amber-500/15 border-b border-amber-500/30 text-amber-800 dark:text-amber-200 text-[12.5px] flex items-center justify-between gap-3"
          >
            <span className="flex items-center gap-2">
              <WifiOff size={15} className="shrink-0" />
              {isOffline
                ? 'Sin conexión a internet. Algunas funciones pueden no estar disponibles.'
                : connectionError || bootError}
            </span>
            <button
              type="button"
              onClick={() => {
                refreshUser();
                loadData();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[12px] font-medium hover:bg-amber-700 cursor-pointer shrink-0"
            >
              <RefreshCw size={12} />
              Reintentar
            </button>
          </div>
        )}
        <main className="flex-1 overflow-y-auto overflow-x-hidden px-4 pt-4 pb-24 lg:px-7 lg:py-4 lg:pb-6">
          <div className="w-full max-w-[1680px] mx-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={page}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                <Suspense fallback={<PageLoader />}>
                  {page === 'dashboard' && <DashboardPage key={user.tenantId} summary={summary} />}
                  {page === 'clients' && (
                    <ClientsPage
                      key={user.tenantId}
                      settings={settings}
                      onSaveSettings={handleSaveSettings}
                    />
                  )}
                  {page === 'services' && <ServicesPage key={user.tenantId} />}
                  {page === 'installations' && <InstallationsPage key={user.tenantId} />}
                  {page === 'inventory' && <InventoryPage key={user.tenantId} />}
                  {page === 'backpack' && <BackpackPage key={user.tenantId} />}
                  {page === 'network' && <NetworkPage key={user.tenantId} onNavigate={setPage} />}
                  {page === 'maps' && <MapsPage key={user.tenantId} onNavigate={setPage} />}
                  {page === 'messages' && (
                    <MessagesPage
                      key={user.tenantId}
                      onGoToSettings={() => setPage('settings')}
                    />
                  )}
                  {page === 'automation' && (
                    <AutomationPage key={user.tenantId} />
                  )}
                  {page === 'settings' && (
                    <SettingsPage key={user.tenantId} settings={settings} onSave={handleSaveSettings} />
                  )}
                </Suspense>
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        {/* Navbar móvil inferior tipo cápsula flotante + botón menú a la derecha */}
        <div
          className="lg:hidden fixed left-4 right-4 z-30 flex items-center justify-between gap-3 pointer-events-none"
          style={{ bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
        >
          <nav className="pointer-events-auto flex-1 max-w-[360px] flex items-center gap-1 p-1.5 rounded-full bg-[var(--loa-surface)]/95 backdrop-blur-xl border border-[var(--loa-border)] shadow-[var(--loa-shadow-popover)]">
            {mobileNavItems.map((item) => {
              const Icon = item.icon;
              const active = page === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setPage(item.key)}
                  className={`relative flex-1 flex items-center justify-center p-2.5 rounded-full transition-colors cursor-pointer ${
                    active ? 'text-[var(--loa-text)]' : 'text-[var(--loa-text-muted)]'
                  }`}
                  aria-label={item.label}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-pill-nav"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 rounded-full bg-[var(--loa-surface-muted)]"
                    />
                  )}
                  <Icon size={18} strokeWidth={1.75} className="relative z-10" />
                </button>
              );
            })}
          </nav>

          <motion.button
            whileTap={{ scale: 0.92 }}
            onClick={() => setMobileMenuOpen((o) => !o)}
            className="pointer-events-auto w-13 h-13 rounded-full bg-[#111318] dark:bg-white text-white dark:text-[#111318] shadow-[var(--loa-shadow-popover)] flex items-center justify-center cursor-pointer"
            aria-label="Abrir menú de módulos"
            title="Más módulos"
          >
            <Menu size={20} strokeWidth={2.2} />
          </motion.button>
        </div>
      </div>
    </div>
  );
}

export default App;

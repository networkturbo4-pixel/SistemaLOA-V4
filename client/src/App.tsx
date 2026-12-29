import { useEffect, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LayoutDashboard, Users, Package, Boxes, FileCheck2, MessageSquare, Settings, Plus } from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { useDesign } from './context/DesignContext';
import { apiRequest } from './lib/api';
import type { DashboardSummary, NavPage, WorkspaceSettings } from './types';
import { Sidebar } from './components/Sidebar';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ClientsPage } from './pages/ClientsPage';
import { ServicesPage } from './pages/ServicesPage';
import { InstallationsPage } from './pages/InstallationsPage';
import { InventoryPage } from './pages/InventoryPage';
import { BackpackPage } from './pages/BackpackPage';
import { NetworkPage } from './pages/NetworkPage';
import { MapsPage } from './pages/MapsPage';
import { MessagesPage } from './pages/MessagesPage';
import { AutomationPage } from './pages/AutomationPage';
import { SettingsPage } from './pages/SettingsPage';
import { PublicDocumentPage } from './pages/PublicDocumentPage';
import { ClientPortalPage, type ClientPortalSession } from './pages/ClientPortalPage';
import { TechnicianPortalPage } from './pages/TechnicianPortalPage';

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

export function App() {
  const publicRoute = matchPublicRoute();
  const { user, loading, logout, refreshUser, hasPermission } = useAuth();
  const { replaceDesign } = useDesign();
  const [page, setPage] = useState<NavPage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
    const [sumRes, setRes] = await Promise.all([
      apiRequest<DashboardSummary>('/dashboard/summary'),
      apiRequest<{ settings: WorkspaceSettings }>('/settings'),
    ]);
    setSummary(sumRes);
    setSettings(setRes.settings);
    replaceDesign(setRes.settings?.designConfig);
  }, [user, publicRoute, isTechUser]);

  useEffect(() => {
    if (publicRoute || isTechUser) return;
    if (user) {
      loadData().catch(console.error);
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
    return <PublicDocumentPage kind={publicRoute.kind} id={publicRoute.id} />;
  }

  if (loading || checkingPortal) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--loa-bg)]">
        <div className="w-8 h-8 rounded-full border-2 border-[var(--loa-border-strong)] border-t-[var(--loa-text)] animate-spin" />
      </div>
    );
  }

  if (clientSession) {
    return <ClientPortalPage session={clientSession} onLogout={handleClientLogout} />;
  }

  if (!user) {
    return <LoginPage onClientLogin={setClientSession} />;
  }

  if (isTechUser) {
    return <TechnicianPortalPage user={user} onLogout={logout} />;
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
    await loadData();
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
    <div className="h-screen flex bg-[var(--loa-bg)] overflow-hidden">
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
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        {/* Navbar móvil inferior tipo cápsula flotante + botón + flotante a la derecha */}
        <div className="lg:hidden fixed bottom-4 left-4 right-4 z-30 flex items-center justify-between gap-3 pointer-events-none">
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
            aria-label="Abrir menú lateral"
          >
            <motion.span
              animate={{ rotate: mobileMenuOpen ? 45 : 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="flex items-center justify-center"
            >
              <Plus size={22} strokeWidth={2.2} />
            </motion.span>
          </motion.button>
        </div>
      </div>
    </div>
  );
}

export default App;

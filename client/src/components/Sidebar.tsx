import { useState, useRef, useEffect, type FormEvent, type ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard,
  Users,
  Package,
  Boxes,
  Backpack,
  Router,
  MapPin,
  FileCheck2,
  MessageSquare,
  Workflow,
  Settings,
  ChevronsUpDown,
  Moon,
  BellOff,
  LogOut,
  X,
  Check,
  Building2,
  Plus,
  Pencil,
  UserCog,
  Upload,
  Save,
} from 'lucide-react';
import type { NavPage, TenantInfo, User, WorkspaceSettings } from '../types';
import { useTheme } from '../context/ThemeContext';
import { useDesign } from '../context/DesignContext';
import { useAuth } from '../context/AuthContext';
import { apiRequest, getInitials } from '../lib/api';
import { ThemeSwitcher } from './ThemeSwitcher';

interface SidebarProps {
  page: NavPage;
  user: User;
  settings: WorkspaceSettings | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (page: NavPage) => void;
  onToggleAway: () => void;
  onToggleNotifications: () => void;
  onLogout: () => void;
}

type TenantListItem = TenantInfo & { myRole?: string; _count?: { users: number } };

export function Sidebar({
  page,
  user,
  settings,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onToggleAway,
  onToggleNotifications,
  onLogout,
}: SidebarProps) {
  const { resolvedTheme } = useTheme();
  const { design, showToast, getButtonClasses } = useDesign();
  const { refreshUser, setSessionUser, hasPermission } = useAuth();
  const canViewSettings =
    hasPermission('config.ver') ||
    hasPermission('config.empresa') ||
    hasPermission('config.personalizacion') ||
    hasPermission('usuarios.ver') ||
    hasPermission('roles.gestionar') ||
    hasPermission('api.gestionar') ||
    hasPermission('backups.gestionar');
  const [profileOpen, setProfileOpen] = useState(false);
  const [tenantOpen, setTenantOpen] = useState(false);
  const [tenantModal, setTenantModal] = useState(false);
  const [tenants, setTenants] = useState<TenantListItem[]>([]);
  const [newTenantName, setNewTenantName] = useState('');
  const [newTenantRuc, setNewTenantRuc] = useState('');
  const [creatingTenant, setCreatingTenant] = useState(false);

  // Edit Tenant inline state
  const [editingTenantId, setEditingTenantId] = useState<string | null>(null);
  const [editTenantName, setEditTenantName] = useState('');
  const [editTenantRuc, setEditTenantRuc] = useState('');
  const [savingTenant, setSavingTenant] = useState(false);

  // Edit Profile Right Off-Canvas Drawer state
  const [profileDrawerOpen, setProfileDrawerOpen] = useState(false);
  const [pName, setPName] = useState(user.name);
  const [pEmail, setPEmail] = useState(user.email);
  const [pTitle, setPTitle] = useState(user.title);
  const [pAvatar, setPAvatar] = useState<string | null>(user.avatarUrl || null);
  const [pCurrentPass, setPCurrentPass] = useState('');
  const [pNewPass, setPNewPass] = useState('');
  const [draggingAvatar, setDraggingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const tenantRef = useRef<HTMLDivElement>(null);

  const loadTenants = async () => {
    try {
      const res = await apiRequest<{ activeTenantId: string; tenants: TenantListItem[] }>('/tenants');
      setTenants(res.tenants);
    } catch {
      // Silencioso si no hay conexión
    }
  };

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (tenantRef.current && !tenantRef.current.contains(e.target as Node)) {
        setTenantOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // Precargar la lista de tenants una vez al iniciar sesión para que el menú abra al instante
  useEffect(() => {
    loadTenants();
  }, [user.id, user.tenantId]);

  useEffect(() => {
    if ((tenantOpen || tenantModal) && tenants.length === 0) {
      loadTenants();
    }
  }, [tenantOpen, tenantModal]);

  useEffect(() => {
    if (profileDrawerOpen) {
      setPName(user.name);
      setPEmail(user.email);
      setPTitle(user.title);
      setPAvatar(user.avatarUrl || null);
      setPCurrentPass('');
      setPNewPass('');
    }
  }, [profileDrawerOpen, user]);

  const [switchingTenantId, setSwitchingTenantId] = useState<string | null>(null);

  const handleSwitchTenant = async (targetId: string) => {
    if (targetId === user.tenantId || switchingTenantId) {
      setTenantOpen(false);
      return;
    }
    setSwitchingTenantId(targetId);
    try {
      const res = await apiRequest<{ user?: typeof user }>(`/tenants/switch/${targetId}`, {
        method: 'POST',
      });
      if (res?.user) {
        setSessionUser(res.user);
      } else {
        await refreshUser();
      }
      setTenantOpen(false);
      setTenantModal(false);
      showToast('Tenant cambiado correctamente', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo cambiar de tenant', 'error');
    } finally {
      setSwitchingTenantId(null);
    }
  };

  const handleCreateTenant = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingTenant(true);
    try {
      const res = await apiRequest<{ tenant: TenantInfo }>('/tenants', {
        method: 'POST',
        body: JSON.stringify({ name: newTenantName, ruc: newTenantRuc }),
      });
      setNewTenantName('');
      setNewTenantRuc('');
      showToast(`Tenant "${res.tenant.name}" creado`, 'success');
      await loadTenants();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al crear tenant', 'error');
    } finally {
      setCreatingTenant(false);
    }
  };

  const startEditTenant = (t: TenantListItem) => {
    setEditingTenantId(t.id);
    setEditTenantName(t.name);
    setEditTenantRuc(t.ruc || '');
  };

  const handleSaveTenantEdit = async (e: FormEvent, id: string) => {
    e.preventDefault();
    setSavingTenant(true);
    try {
      await apiRequest(`/tenants/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: editTenantName, ruc: editTenantRuc }),
      });
      setEditingTenantId(null);
      await loadTenants();
      if (id === user.tenantId) {
        await refreshUser();
      }
      showToast('Tenant actualizado correctamente', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al actualizar tenant', 'error');
    } finally {
      setSavingTenant(false);
    }
  };

  const processAvatarFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Selecciona una imagen válida', 'warning');
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      showToast('La imagen debe pesar menos de 1.5 MB', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPAvatar(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const body: Record<string, unknown> = {
        name: pName.trim(),
        email: pEmail.trim(),
        title: pTitle.trim(),
        avatarUrl: pAvatar,
      };
      if (pNewPass.trim()) {
        body.currentPassword = pCurrentPass;
        body.newPassword = pNewPass.trim();
      }
      await apiRequest('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      await refreshUser();
      setProfileDrawerOpen(false);
      showToast('Perfil actualizado correctamente', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al actualizar perfil', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const navTo = (target: NavPage) => {
    onNavigate(target);
    onCloseMobile();
  };

  const tenantName = settings?.name || user.tenant?.name || 'LOA Workspace';
  const tenantSlug = user.tenant?.slug || 'loa-workspace';
  const activeLogoUrl =
    user.tenant?.faviconUrl ||
    (resolvedTheme === 'dark'
      ? user.tenant?.logoDarkUrl || user.tenant?.logoUrl
      : user.tenant?.logoUrl);

  const isCompact = design.sidebarStyle === 'compact';
  const primaryBtn = getButtonClasses();
  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13.5px] text-[var(--loa-text)] transition-colors';

  const asideClasses: Record<typeof design.sidebarStyle, string> = {
    floating: 'w-[256px] bg-[var(--loa-surface)] border border-[var(--loa-border)] rounded-[22px] shadow-[var(--loa-shadow-card)]',
    classic: 'w-[252px] bg-[var(--loa-surface)] border-r border-[var(--loa-border)] rounded-none lg:rounded-r-[22px]',
    compact: 'w-[216px] bg-[var(--loa-surface)] border border-[var(--loa-border)] rounded-[20px] shadow-[var(--loa-shadow-card)]',
    bordered: 'w-[256px] bg-[var(--loa-surface)] border-2 border-[var(--loa-text)]/15 rounded-[22px]',
    tinted: 'w-[256px] bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] rounded-[22px]',
    minimal: 'w-[248px] bg-transparent border border-transparent rounded-[22px]',
  };

  const TenantAvatar = ({
    name = tenantName,
    logo = activeLogoUrl,
    size = 'w-9 h-9 text-[12px]',
  }: {
    name?: string;
    logo?: string | null;
    size?: string;
  }) =>
    logo ? (
      <img
        src={logo}
        alt={name}
        className={`${size} loa-avatar object-cover border border-[var(--loa-border)] shrink-0`}
      />
    ) : (
      <div
        className={`${size} loa-avatar bg-gradient-to-br from-[#2563eb] to-[#111318] text-white font-semibold flex items-center justify-center shrink-0`}
      >
        {getInitials(name)}
      </div>
    );

  const UserAvatar = ({ size = 'w-9 h-9 text-[12px]', dot = 'w-2.5 h-2.5' }: { size?: string; dot?: string }) => (
    <div className={`relative ${size} loa-avatar shrink-0`}>
      {user.avatarUrl ? (
        <img
          src={user.avatarUrl}
          alt={user.name}
          className={`${size} loa-avatar object-cover border border-[var(--loa-border)]`}
        />
      ) : (
        <div
          className={`${size} loa-avatar bg-gradient-to-br from-orange-500 to-rose-600 text-white font-semibold flex items-center justify-center`}
        >
          {getInitials(user.name)}
        </div>
      )}
      <span
        className={`absolute -bottom-0.5 -right-0.5 ${dot} rounded-full border-2 border-[var(--loa-surface)] ${
          user.isAway ? 'bg-amber-400' : 'bg-emerald-500'
        }`}
      />
    </div>
  );

  const sidebarContent = (
    <aside className={`flex flex-col h-full select-none transition-all ${asideClasses[design.sidebarStyle]}`}>
      {/* Tenant Switcher Header + Floating Card */}
      <div className="relative p-3.5 border-b border-[var(--loa-border)]" ref={tenantRef}>
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => {
              setTenantOpen(!tenantOpen);
              setProfileOpen(false);
            }}
            className="flex-1 flex items-center gap-3 p-1.5 rounded-xl hover:bg-[var(--loa-surface-hover)] transition-colors min-w-0 text-left cursor-pointer"
          >
            <TenantAvatar />
            <div className="flex-1 min-w-0">
              <p className="text-[14px] font-semibold text-[var(--loa-text)] truncate leading-tight">
                {tenantName}
              </p>
              <p className="text-[11.5px] text-[var(--loa-text-muted)] truncate mt-0.5">
                {tenantSlug}
              </p>
            </div>
            <ChevronsUpDown size={14} className="text-[var(--loa-text-muted)] shrink-0" />
          </button>

          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)]"
            aria-label="Cerrar menú"
          >
            <X size={18} />
          </button>
        </div>

        {/* Floating Tenant Switcher Card */}
        <AnimatePresence>
          {tenantOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.94, x: -6 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.95, x: -4, transition: { duration: 0.13 } }}
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
              className="loa-popover absolute top-[calc(100%+8px)] left-2 right-2 lg:top-1 lg:left-[calc(100%+12px)] lg:right-auto lg:w-[284px] p-3.5 z-50 origin-top lg:origin-top-left"
            >
              <div className="flex items-center gap-2 px-1.5 pb-2.5 mb-2 border-b border-[var(--loa-border)]">
                <Building2 size={15} className="text-[var(--loa-text-muted)]" />
                <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--loa-text-muted)]">
                  Tus tenants
                </span>
              </div>

              <div className="space-y-1 max-h-56 overflow-y-auto">
                {(tenants.length > 0
                  ? tenants
                  : [{ id: user.tenantId, name: tenantName, slug: tenantSlug, logoUrl: activeLogoUrl, faviconUrl: user.tenant?.faviconUrl, planName: '' }]
                ).map((t) => {
                  const isActive = t.id === user.tenantId;
                  const tLogo =
                    (t as TenantListItem).faviconUrl ||
                    (resolvedTheme === 'dark'
                      ? (t as TenantListItem).logoDarkUrl || t.logoUrl
                      : t.logoUrl);
                  return (
                    <button
                      key={t.id}
                      onClick={() => handleSwitchTenant(t.id)}
                      className={`w-full flex items-center gap-3 p-2 rounded-xl text-left cursor-pointer transition-colors ${
                        isActive ? 'bg-[var(--loa-surface-muted)]' : 'hover:bg-[var(--loa-surface-hover)]'
                      }`}
                    >
                      <TenantAvatar name={t.name} logo={tLogo} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[13.5px] font-semibold text-[var(--loa-text)] truncate">
                          {t.name}
                        </p>
                        <p className="text-[11.5px] text-[var(--loa-text-muted)] truncate">
                          {t.slug}
                        </p>
                      </div>
                      {isActive && <Check size={16} className="text-[var(--loa-accent)] shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 pt-2.5 border-t border-[var(--loa-border)]">
                <button
                  onClick={() => {
                    setTenantOpen(false);
                    setTenantModal(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] font-medium text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] transition-colors cursor-pointer"
                >
                  <Plus size={15} strokeWidth={2} />
                  <span>Administrar tenant</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Navigation Links */}
      <nav className={`flex-1 overflow-y-auto px-3 ${isCompact ? 'py-2.5 space-y-0.5' : 'py-4 space-y-1'}`}>
        {(
          [
            { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
            { key: 'messages', label: 'Mensajes', icon: MessageSquare, show: hasPermission('mensajes.ver') || hasPermission('mensajes.enviar') || hasPermission('mensajes.gestionar') || hasPermission('api.gestionar') },
            { key: 'automation', label: 'Automatización', icon: Workflow, show: hasPermission('mensajes.ver') || hasPermission('mensajes.gestionar') || hasPermission('api.gestionar') || canViewSettings },
            { key: 'clients', label: 'Clientes', icon: Users, show: hasPermission('clientes.ver') || hasPermission('clientes.crear') },
            { key: 'services', label: 'Servicios', icon: Package, show: hasPermission('servicios.ver') || hasPermission('servicios.crear') },
            { key: 'installations', label: 'Actas', icon: FileCheck2, show: hasPermission('actas.ver') || hasPermission('actas.crear') },
            { key: 'inventory', label: 'Inventario', icon: Boxes, show: hasPermission('inventario.ver') || hasPermission('inventario.crear') },
            {
              key: 'backpack',
              label: 'Mochila',
              icon: Backpack,
              show:
                hasPermission('mochila.ver') ||
                hasPermission('mochila.ver_todos') ||
                hasPermission('inventario.ver') ||
                hasPermission('inventario.asignar'),
            },
            {
              key: 'network',
              label: 'Red',
              icon: Router,
              show:
                hasPermission('red.ver') ||
                hasPermission('red.gestionar') ||
                hasPermission('api.gestionar'),
            },
            {
              key: 'maps',
              label: 'Mapas',
              icon: MapPin,
              show:
                hasPermission('red.ver') ||
                hasPermission('red.gestionar') ||
                hasPermission('clientes.ver') ||
                hasPermission('actas.ver') ||
                hasPermission('api.gestionar'),
            },
            { key: 'settings', label: 'Configuración', icon: Settings, show: canViewSettings },
          ] as const
        )
          .filter((i) => i.show)
          .map((item) => {
          const Icon = item.icon;
          const active = page === item.key;
          return (
            <button
              key={item.key}
              onClick={() => navTo(item.key)}
              className={`relative w-full flex items-center gap-3 px-3 ${isCompact ? 'py-2 text-[13px]' : 'py-2.5 text-[14px]'} rounded-xl transition-colors cursor-pointer ${
                active
                  ? 'text-[var(--loa-text)] font-medium'
                  : 'text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="sidebar-active-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  className="absolute inset-0 rounded-xl bg-[var(--loa-surface-muted)]"
                />
              )}
              <Icon size={isCompact ? 16 : 18} strokeWidth={1.65} className="relative z-10" />
              <span className="relative z-10 flex-1 text-left">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom User Profile Trigger + Floating Card */}
      <div className="relative p-3 border-t border-[var(--loa-border)]" ref={profileRef}>
        <AnimatePresence>
          {profileOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.94, x: -6 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.95, x: -4, transition: { duration: 0.13 } }}
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
              className="loa-popover absolute bottom-[calc(100%+10px)] left-2 right-2 lg:bottom-1 lg:left-[calc(100%+12px)] lg:right-auto lg:w-[276px] p-4 z-50 origin-bottom lg:origin-bottom-left"
            >
              <div className="flex items-center gap-3 pb-3 border-b border-[var(--loa-border)]">
                <UserAvatar size="w-10 h-10 text-[13px]" dot="w-3 h-3" />
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-[var(--loa-text)] truncate">
                    {user.name}
                  </p>
                  <p className="text-[12px] text-[var(--loa-text-muted)] truncate">
                    {user.title}
                  </p>
                </div>
              </div>

              <div className="py-2 space-y-0.5 border-b border-[var(--loa-border)]">
                <button
                  onClick={() => {
                    setProfileOpen(false);
                    setProfileDrawerOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13.5px] text-left text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <UserCog size={16} strokeWidth={1.65} className="text-[var(--loa-text-secondary)] shrink-0" />
                  <span>Editar perfil</span>
                </button>
                <button
                  onClick={onToggleAway}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-[13.5px] text-left text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    <Moon size={16} strokeWidth={1.65} className="text-[var(--loa-text-secondary)] shrink-0" />
                    <span>{user.isAway ? 'Disponible' : 'Ponerse ausente'}</span>
                  </span>
                  {user.isAway && <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />}
                </button>
                <button
                  onClick={onToggleNotifications}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-[13.5px] text-left text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    <BellOff size={16} strokeWidth={1.65} className="text-[var(--loa-text-secondary)] shrink-0" />
                    <span>
                      {settings?.pauseNotifications
                        ? 'Reanudar alertas'
                        : 'Pausar notificaciones'}
                    </span>
                  </span>
                  {settings?.pauseNotifications && (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--loa-surface-muted)] text-[var(--loa-text-muted)] shrink-0">
                      ON
                    </span>
                  )}
                </button>
              </div>

              <div className="py-2 space-y-2 border-b border-[var(--loa-border)]">
                <button
                  onClick={() => {
                    navTo('settings');
                    setProfileOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13.5px] text-left text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Settings size={16} strokeWidth={1.65} className="text-[var(--loa-text-secondary)] shrink-0" />
                  <span>Configuración</span>
                </button>

                <div className="w-full">
                  <ThemeSwitcher layoutKey="sidebar" />
                </div>
              </div>

              <button
                onClick={onLogout}
                className="w-full flex items-center gap-2.5 px-2.5 pt-2.5 pb-1 text-[13.5px] text-left text-[var(--loa-text-secondary)] hover:text-rose-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut size={16} strokeWidth={1.65} className="shrink-0" />
                <span>Cerrar sesión</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          onClick={() => {
            setProfileOpen(!profileOpen);
            setTenantOpen(false);
          }}
          className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-[var(--loa-surface-hover)] transition-colors cursor-pointer"
        >
          <UserAvatar />
          <div className="flex-1 min-w-0 text-left">
            <p className="text-[13.5px] font-medium text-[var(--loa-text)] truncate">
              {user.name}
            </p>
            <p className="text-[11.5px] text-[var(--loa-text-muted)] truncate">
              {user.title}
            </p>
          </div>
          <ChevronsUpDown size={14} className="text-[var(--loa-text-muted)] shrink-0" />
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div
        className={`hidden lg:block h-full shrink-0 ${
          design.sidebarStyle === 'classic' ? 'p-0' : 'p-3.5 pr-0'
        }`}
      >
        {sidebarContent}
      </div>

      {/* Off-canvas móvil SIEMPRE sólido con bordes redondeados */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 lg:hidden flex p-3"
          >
            <div
              className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
              onClick={onCloseMobile}
            />
            <motion.div
              initial={{ x: '-100%', opacity: 0.7 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '-100%', opacity: 0.7 }}
              transition={{ type: 'spring', stiffness: 400, damping: 34 }}
              className="relative z-50 h-full rounded-[22px] bg-[var(--loa-surface)] border border-[var(--loa-border)] shadow-2xl"
            >
              {sidebarContent}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Administrar Tenants (con edición inline) */}
      <AnimatePresence>
        {tenantModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
            onClick={() => {
              setTenantModal(false);
              setEditingTenantId(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.14 } }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className="loa-popover w-full max-w-lg p-6 space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-[17px] font-semibold text-[var(--loa-text)]">
                    Administrar tenants
                  </h3>
                  <p className="text-[12.5px] text-[var(--loa-text-muted)]">
                    Edita, cambia o crea un espacio completamente aislado.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setTenantModal(false);
                    setEditingTenantId(null);
                  }}
                  className="p-1.5 rounded-lg text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Lista de tenants con edición */}
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {tenants.map((t) => {
                  const active = t.id === user.tenantId;
                  const isEditing = editingTenantId === t.id;
                  const tLogo =
                    t.faviconUrl ||
                    (resolvedTheme === 'dark' ? t.logoDarkUrl || t.logoUrl : t.logoUrl);

                  return (
                    <div
                      key={t.id}
                      className={`p-3 rounded-2xl border transition-colors ${
                        active
                          ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/30'
                          : 'border-[var(--loa-border)]'
                      }`}
                    >
                      {isEditing ? (
                        <form
                          onSubmit={(e) => handleSaveTenantEdit(e, t.id)}
                          className="space-y-2.5"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              required
                              value={editTenantName}
                              onChange={(e) => setEditTenantName(e.target.value)}
                              placeholder="Nombre del tenant"
                              className={inputCls}
                            />
                            <input
                              value={editTenantRuc}
                              onChange={(e) => setEditTenantRuc(e.target.value)}
                              placeholder="RUC (opcional)"
                              className={inputCls}
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingTenantId(null)}
                              className="px-3 py-1.5 rounded-xl border border-[var(--loa-border)] text-[12px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              disabled={savingTenant}
                              className="px-3 py-1.5 rounded-xl bg-[var(--loa-accent)] text-white text-[12px] font-medium cursor-pointer"
                            >
                              {savingTenant ? 'Guardando...' : 'Guardar'}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <TenantAvatar name={t.name} logo={tLogo} />
                            <div className="min-w-0">
                              <p className="text-[14px] font-semibold text-[var(--loa-text)] truncate">
                                {t.name}
                              </p>
                              <p className="text-[12px] text-[var(--loa-text-muted)] truncate">
                                {t.slug} · {t._count?.users ?? 1} usuario(s)
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => startEditTenant(t)}
                              title="Editar tenant"
                              className="p-1.5 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] cursor-pointer"
                            >
                              <Pencil size={13} />
                            </button>
                            {active ? (
                              <span className="px-2.5 py-1 rounded-lg bg-[var(--loa-mint-bg)] text-[var(--loa-mint-text)] text-[11.5px] font-semibold">
                                Activo
                              </span>
                            ) : (
                              <button
                                onClick={() => handleSwitchTenant(t.id)}
                                className="px-3 py-1.5 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium text-[var(--loa-text)] cursor-pointer"
                              >
                                Entrar
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Crear nuevo tenant */}
              <form onSubmit={handleCreateTenant} autoComplete="off" className="pt-4 border-t border-[var(--loa-border)] space-y-3">
                <p className="text-[13px] font-semibold text-[var(--loa-text)]">
                  Crear nuevo tenant
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    value={newTenantName}
                    onChange={(e) => setNewTenantName(e.target.value)}
                    placeholder="Nombre de empresa"
                    className={inputCls}
                  />
                  <input
                    value={newTenantRuc}
                    onChange={(e) => setNewTenantRuc(e.target.value)}
                    placeholder="RUC (opcional)"
                    className={inputCls}
                  />
                </div>
                <button
                  type="submit"
                  disabled={creatingTenant}
                  className={`w-full ${primaryBtn.className}`}
                  style={primaryBtn.style}
                >
                  <Plus size={15} />
                  {creatingTenant ? 'Creando...' : 'Crear tenant aislado'}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Off-Canvas Derecho: Editar Perfil */}
      <AnimatePresence>
        {profileDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[95] flex justify-end p-3 bg-black/40 backdrop-blur-[2px]"
            onClick={() => setProfileDrawerOpen(false)}
          >
            <motion.div
              initial={{ x: '100%', opacity: 0.6 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '100%', opacity: 0.6 }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
              className="w-full max-w-[380px] h-full bg-[var(--loa-surface)] border border-[var(--loa-border)] rounded-[22px] shadow-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--loa-border)]">
                <h3 className="text-[16px] font-semibold text-[var(--loa-text)]">
                  Editar perfil
                </h3>
                <button
                  onClick={() => setProfileDrawerOpen(false)}
                  className="p-1.5 rounded-xl text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                  aria-label="Cerrar panel"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Body */}
              <form
                onSubmit={handleSaveProfile}
                autoComplete="off"
                className="flex-1 overflow-y-auto p-6 flex flex-col gap-5"
              >
                {/* Avatar Drag & Drop */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDraggingAvatar(true);
                  }}
                  onDragLeave={() => setDraggingAvatar(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDraggingAvatar(false);
                    processAvatarFile(e.dataTransfer.files?.[0]);
                  }}
                  className={`flex flex-col items-center gap-3 p-5 rounded-2xl border border-dashed transition-colors ${
                    draggingAvatar
                      ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/30'
                      : 'border-[var(--loa-border-strong)]'
                  }`}
                >
                  <label className="relative group cursor-pointer">
                    {pAvatar ? (
                      <img
                        src={pAvatar}
                        alt={pName}
                        className="w-24 h-24 rounded-full object-cover border border-[var(--loa-border)]"
                      />
                    ) : (
                      <div className="w-24 h-24 rounded-full bg-gradient-to-br from-orange-500 to-rose-600 text-white text-[26px] font-semibold flex items-center justify-center">
                        {getInitials(pName || 'U')}
                      </div>
                    )}
                    <div className="absolute inset-0 rounded-full bg-black/45 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Upload size={20} />
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e: ChangeEvent<HTMLInputElement>) => {
                        processAvatarFile(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>

                  <div className="flex items-center gap-3">
                    <label className="text-[12.5px] font-medium text-[var(--loa-accent)] hover:underline cursor-pointer">
                      Cambiar foto
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e: ChangeEvent<HTMLInputElement>) => {
                          processAvatarFile(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                    {pAvatar && (
                      <button
                        type="button"
                        onClick={() => setPAvatar(null)}
                        className="text-[12.5px] font-medium text-rose-600 hover:underline cursor-pointer"
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-[12.5px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Nombre de usuario
                    </label>
                    <input
                      required
                      value={pName}
                      onChange={(e) => setPName(e.target.value)}
                      autoComplete="off"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-[12.5px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Correo electrónico
                    </label>
                    <input
                      required
                      type="email"
                      value={pEmail}
                      onChange={(e) => setPEmail(e.target.value)}
                      autoComplete="off"
                      data-lpignore="true"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-[12.5px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Cargo
                    </label>
                    <input
                      value={pTitle}
                      onChange={(e) => setPTitle(e.target.value)}
                      autoComplete="off"
                      className={inputCls}
                    />
                  </div>

                  {/* Cambio de contraseña opcional */}
                  <div className="pt-4 mt-2 border-t border-[var(--loa-border)] space-y-3">
                    <p className="text-[12.5px] font-semibold text-[var(--loa-text)]">
                      Cambiar contraseña (opcional)
                    </p>
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1">
                        Contraseña actual
                      </label>
                      <input
                        type="password"
                        value={pCurrentPass}
                        onChange={(e) => setPCurrentPass(e.target.value)}
                        autoComplete="new-password"
                        data-lpignore="true"
                        placeholder="Solo si deseas cambiarla"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1">
                        Nueva contraseña
                      </label>
                      <input
                        type="password"
                        minLength={6}
                        value={pNewPass}
                        onChange={(e) => setPNewPass(e.target.value)}
                        autoComplete="new-password"
                        data-lpignore="true"
                        placeholder="Mínimo 6 caracteres"
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-auto pt-4 border-t border-[var(--loa-border)] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setProfileDrawerOpen(false)}
                    className="px-4 h-10 rounded-xl border border-[var(--loa-border)] text-[13px] font-medium text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className={primaryBtn.className}
                    style={primaryBtn.style}
                  >
                    <Save size={15} />
                    {savingProfile ? 'Guardando...' : 'Guardar perfil'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

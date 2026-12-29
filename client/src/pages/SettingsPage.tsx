import { useState, useEffect, useCallback, type FormEvent, type ChangeEvent } from 'react';
import { motion } from 'framer-motion';
import {
  Building2,
  Palette,
  Users,
  ShieldCheck,
  Plug,
  DatabaseBackup,
  Upload,
  Trash2,
  Save,
  Plus,
  Download,
  RefreshCw,
  X,
  Activity,
  RotateCcw,
  Bell,
  Layers,
  Sun,
  Moon,
  Search,
  Loader2,
  Pencil,
  CreditCard,
  MessageSquare,
  Globe,
  Mail,
  Webhook,
  Power,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Play,
  RotateCw,
} from 'lucide-react';
import type {
  ApiConnection,
  BackupLog,
  ButtonStyleId,
  CalendarStyleId,
  ModalPositionId,
  ModalStyleId,
  PaymentMethod,
  PermissionItem,
  RoleDefinition,
  SelectStyleId,
  SidebarStyleId,
  TableStyleId,
  TenantInfo,
  ThemeSwitcherStyleId,
  ToastPositionId,
  ToastStyleId,
  User,
  WorkspaceSettings,
} from '../types';
import { apiRequest, getInitials } from '../lib/api';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useDesign } from '../context/DesignContext';
import {
  ChatStyleCardsGrid,
  GlobalCalendarPreview,
  ResponsiveTablePreview,
} from '../components/DesignPreviews';
import { ColorPicker } from '../components/ColorPicker';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { UserFormModal } from '../components/UserFormModal';
import { CustomSelect } from '../components/CustomSelect';
import { RoleFormModal } from '../components/RoleFormModal';
import { GlobalCheckbox } from '../components/GlobalCheckbox';

type SettingsTab = 'company' | 'branding' | 'users' | 'roles' | 'api' | 'backup';

const CURRENCIES = [
  { code: 'USD', label: 'USD — Dólar estadounidense ($)' },
  { code: 'PEN', label: 'PEN — Sol peruano (S/)' },
  { code: 'EUR', label: 'EUR — Euro (€)' },
  { code: 'MXN', label: 'MXN — Peso mexicano ($)' },
  { code: 'COP', label: 'COP — Peso colombiano ($)' },
  { code: 'CLP', label: 'CLP — Peso chileno ($)' },
  { code: 'ARS', label: 'ARS — Peso argentino ($)' },
  { code: 'BRL', label: 'BRL — Real brasileño (R$)' },
];

const FONTS = ['Inter', 'Plus Jakarta Sans', 'DM Sans', 'Manrope', 'Space Grotesk'];
const FONT_SIZES = [
  { value: 13, label: '13px · Compacto' },
  { value: 14, label: '14px · Estándar' },
  { value: 15, label: '15px · Cómodo' },
  { value: 16, label: '16px · Amplio' },
];

const BUTTON_STYLES: { id: ButtonStyleId; label: string }[] = [
  { id: 'solid', label: 'Sólido' },
  { id: 'soft', label: 'Suave' },
  { id: 'outline', label: 'Borde fino' },
  { id: 'ghost', label: 'Ghost' },
  { id: 'pill', label: 'Cápsula' },
  { id: 'elevated', label: 'Elevado' },
];

const MODAL_STYLES: { id: ModalStyleId; label: string }[] = [
  { id: 'minimal', label: 'Minimalista' },
  { id: 'glass', label: 'Glass' },
  { id: 'bordered', label: 'Borde fuerte' },
  { id: 'centered-icon', label: 'Ícono centrado' },
  { id: 'split', label: 'Footer dividido' },
  { id: 'dark-card', label: 'Oscuro' },
];

const MODAL_POSITIONS: { id: ModalPositionId; label: string }[] = [
  { id: 'center', label: 'Centro' },
  { id: 'top', label: 'Superior' },
  { id: 'bottom', label: 'Inferior' },
];

const TOAST_STYLES: { id: ToastStyleId; label: string }[] = [
  { id: 'minimal', label: 'Minimal' },
  { id: 'pill', label: 'Cápsula' },
  { id: 'glass', label: 'Glass' },
  { id: 'accent-bar', label: 'Barra lateral' },
  { id: 'dark-solid', label: 'Oscuro sólido' },
  { id: 'soft-card', label: 'Suave acento' },
];

const TOAST_POSITIONS: { id: ToastPositionId; label: string }[] = [
  { id: 'top-left', label: 'Arriba izq.' },
  { id: 'top-center', label: 'Arriba centro' },
  { id: 'top-right', label: 'Arriba der.' },
  { id: 'bottom-left', label: 'Abajo izq.' },
  { id: 'bottom-center', label: 'Abajo centro' },
  { id: 'bottom-right', label: 'Abajo der.' },
];

const TABLE_STYLES: { id: TableStyleId; label: string }[] = [
  { id: 'sleek', label: 'Sleek' },
  { id: 'striped', label: 'Alternada' },
  { id: 'bordered', label: 'Bordeada' },
  { id: 'floating', label: 'Filas flotantes' },
  { id: 'compact', label: 'Compacta' },
  { id: 'cards', label: 'Tarjetas' },
];

const CALENDAR_STYLES: { id: CalendarStyleId; label: string }[] = [
  { id: 'minimal', label: 'Minimalista' },
  { id: 'pill', label: 'Cápsula' },
  { id: 'grid-border', label: 'Cuadrícula' },
  { id: 'dark-header', label: 'Header oscuro' },
  { id: 'soft-accent', label: 'Acento suave' },
  { id: 'compact', label: 'Compacto' },
];

const SIDEBAR_STYLES: { id: SidebarStyleId; label: string }[] = [
  { id: 'floating', label: 'Flotante' },
  { id: 'classic', label: 'Clásico' },
  { id: 'compact', label: 'Compacto' },
  { id: 'bordered', label: 'Bordeado' },
  { id: 'tinted', label: 'Tinte suave' },
  { id: 'minimal', label: 'Minimal' },
];

const SELECT_STYLES: { id: SelectStyleId; label: string }[] = [
  { id: 'sleek', label: 'Sleek' },
  { id: 'filled', label: 'Suave relleno' },
  { id: 'pill', label: 'Cápsula' },
  { id: 'minimal', label: 'Minimal línea' },
];

const SWITCHER_STYLES: { id: ThemeSwitcherStyleId; label: string }[] = [
  { id: 'segmented', label: 'Segmentado' },
  { id: 'icons', label: 'Solo íconos' },
  { id: 'toggle', label: 'Toggle deslizante' },
  { id: 'dropdown', label: 'Desplegable' },
];

interface SettingsPageProps {
  settings: WorkspaceSettings | null;
  onSave: (patch: Partial<WorkspaceSettings>) => Promise<void>;
}

export function SettingsPage({ settings, onSave }: SettingsPageProps) {
  const { theme, setTheme } = useTheme();
  const { user: currentUser, dbStatus, checkHealth, refreshUser, hasPermission } = useAuth();
  const canCompany = hasPermission('config.empresa');
  const canBranding = hasPermission('config.personalizacion');
  const canUsers = hasPermission('usuarios.ver');
  const canCreateUser = hasPermission('usuarios.crear');
  const canEditUser = hasPermission('usuarios.editar');
  const canDeleteUser = hasPermission('usuarios.eliminar');
  const canRoles = hasPermission('roles.gestionar');
  const canApi = hasPermission('api.gestionar');
  const canBackups = hasPermission('backups.gestionar');
  const {
    design,
    activePalette,
    setDesign,
    setPaletteColor,
    resetDesign,
    showToast,
    confirmAction,
    getButtonClasses,
    getBadgeClasses,
    getCardGridClass,
  } = useDesign();

  const [tab, setTab] = useState<SettingsTab>('company');
  const [loadingData, setLoadingData] = useState(true);

  // Company / Tenant state
  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [compName, setCompName] = useState('');
  const [compLogo, setCompLogo] = useState<string | null>(null);
  const [compLogoDark, setCompLogoDark] = useState<string | null>(null);
  const [compFavicon, setCompFavicon] = useState<string | null>(null);
  const [draggingSlot, setDraggingSlot] = useState<'light' | 'dark' | 'favicon' | null>(null);
  const [compRuc, setCompRuc] = useState('');
  const [compAddress, setCompAddress] = useState('');
  const [compPhone, setCompPhone] = useState('');
  const [compWhatsapp, setCompWhatsapp] = useState('');
  const [compCurrency, setCompCurrency] = useState('USD');
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [savingCompany, setSavingCompany] = useState(false);

  // Branding state
  const [tagline, setTagline] = useState('');
  const [savingBranding, setSavingBranding] = useState(false);

  // Users state
  const [users, setUsers] = useState<User[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [userModal, setUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  // Roles RBAC state
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [catalog, setCatalog] = useState<PermissionItem[]>([]);
  const [roleModal, setRoleModal] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleDefinition | null>(null);

  // API connections state
  const [connections, setConnections] = useState<ApiConnection[]>([]);
  const [apiModal, setApiModal] = useState(false);
  const [editingApiId, setEditingApiId] = useState<string | null>(null);
  const [cName, setCName] = useState('');
  const [cProvider, setCProvider] = useState('Octuvia');
  const [cUrl, setCUrl] = useState('');
  const [cKey, setCKey] = useState('');
  const [cWebhookSecret, setCWebhookSecret] = useState('');
  const [testingApiId, setTestingApiId] = useState<string | null>(null);
  const [testingDraftApi, setTestingDraftApi] = useState(false);
  const [draftTestStatus, setDraftTestStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingApi, setSavingApi] = useState(false);
  const [copiedWebhookId, setCopiedWebhookId] = useState<string | null>(null);
  const [octuviaWhModal, setOctuviaWhModal] = useState(false);
  const [octuviaWhList, setOctuviaWhList] = useState<any[]>([]);
  const [loadingOctuviaWh, setLoadingOctuviaWh] = useState(false);
  const [newWhDesc, setNewWhDesc] = useState('SISTEMA LOA');
  const [newWhEvents, setNewWhEvents] = useState('message.*,account.*,whatsapp.*');
  const [createdWhSecret, setCreatedWhSecret] = useState('');

  // Backup & updates state
  const [version, setVersion] = useState('4.0.0');
  const [backupLogs, setBackupLogs] = useState<BackupLog[]>([]);
  const [backupSubTab, setBackupSubTab] = useState<'changelog' | 'backups'>('changelog');
  const [changelog, setChangelog] = useState<
    { shortHash: string; hash: string; message: string; author: string; date: string | null; url: string }[]
  >([]);
  const [changelogLoading, setChangelogLoading] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [applyingUpdate, setApplyingUpdate] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [updateStage, setUpdateStage] = useState(0); // 0..4 en curso, 5 completado
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [updateDoneMsg, setUpdateDoneMsg] = useState<string | null>(null);
  const [updateInfo, setUpdateInfo] = useState<{
    repo: string;
    branch: string;
    localCommit: string | null;
    localMessage?: string;
    localAuthor?: string;
    localDate?: string | null;
    remoteCommit?: string | null;
    remoteMessage?: string;
    remoteAuthor?: string;
    remoteDate?: string | null;
    updateAvailable?: boolean;
    compareUrl?: string;
    commitUrl?: string;
    checkedAt?: string;
  } | null>(null);

  const loadSettingsData = useCallback(async () => {
    try {
      const [setRes, usrRes, roleRes, apiRes, bkpRes] = await Promise.all([
        canCompany || canBranding || hasPermission('config.ver')
          ? apiRequest<{ settings: WorkspaceSettings; tenant: TenantInfo }>('/settings')
          : Promise.resolve(null),
        canUsers ? apiRequest<{ users: User[] }>('/users') : Promise.resolve(null),
        canRoles || canUsers || canCreateUser
          ? apiRequest<{ roles: RoleDefinition[]; catalog: PermissionItem[] }>('/roles')
          : Promise.resolve(null),
        canApi ? apiRequest<{ connections: ApiConnection[] }>('/connections') : Promise.resolve(null),
        canBackups
          ? apiRequest<{
              version: string;
              repo?: string;
              branch?: string;
              localCommit?: string | null;
              logs: BackupLog[];
            }>('/backups')
          : Promise.resolve(null),
      ]);

      if (setRes) {
        setTenant(setRes.tenant);
        setCompName(setRes.tenant?.name || '');
        setCompLogo(setRes.tenant?.logoUrl || null);
        setCompLogoDark(setRes.tenant?.logoDarkUrl || null);
        setCompFavicon(setRes.tenant?.faviconUrl || null);
        setCompRuc(setRes.tenant?.ruc || '');
        setCompAddress(setRes.tenant?.address || '');
        setCompPhone(setRes.tenant?.phone || '');
        setCompWhatsapp(setRes.tenant?.whatsapp || '');
        setCompCurrency(setRes.tenant?.currency || 'USD');
        const savedPm = setRes.settings?.receiptConfig?.paymentMethods;
        setPaymentMethods(Array.isArray(savedPm) ? savedPm : []);
        setTagline(setRes.settings?.tagline || '');
      }
      if (usrRes) setUsers(usrRes.users);
      if (roleRes) {
        setRoles(roleRes.roles);
        setCatalog(roleRes.catalog);
      }
      if (apiRes) setConnections(apiRes.connections);
      if (bkpRes) {
        setVersion(bkpRes.version);
        setBackupLogs(bkpRes.logs);
        setUpdateInfo((prev) => ({
          ...prev,
          repo: bkpRes.repo || 'networkturbo4-pixel/SistemaLOA-V4',
          branch: bkpRes.branch || 'main',
          localCommit: bkpRes.localCommit ?? null,
          localMessage: (bkpRes as any).localMessage || '',
          localAuthor: (bkpRes as any).localAuthor || '',
          localDate: (bkpRes as any).localDate || null,
        }));
        setChangelogLoading(true);
        apiRequest<{ commits: typeof changelog }>('/backups/changelog')
          .then((cl) => setChangelog(Array.isArray(cl.commits) ? cl.commits : []))
          .catch(() => setChangelog([]))
          .finally(() => setChangelogLoading(false));
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error cargando configuración', 'error');
    } finally {
      setLoadingData(false);
    }
  }, [canCompany, canBranding, canUsers, canCreateUser, canRoles, canApi, canBackups]);

  useEffect(() => {
    setLoadingData(true);
    loadSettingsData();
  }, [loadSettingsData, currentUser?.tenantId]);

  // Búsqueda AJAX de usuarios con debounce contra PostgreSQL (aislada por tenant)
  useEffect(() => {
    if (tab !== 'users' || loadingData) return;
    const timer = setTimeout(async () => {
      setSearchingUsers(true);
      try {
        const qs = userSearch.trim() ? `?q=${encodeURIComponent(userSearch.trim())}` : '';
        const res = await apiRequest<{ users: User[] }>(`/users${qs}`);
        setUsers(res.users);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Error buscando usuarios', 'error');
      } finally {
        setSearchingUsers(false);
      }
    }, 240);
    return () => clearTimeout(timer);
  }, [userSearch, tab, currentUser?.tenantId, loadingData]);

  // Keep tagline synced when parent updates settings
  useEffect(() => {
    if (settings?.tagline) setTagline(settings.tagline);
  }, [settings?.tagline]);

  const processImageFile = (file: File | undefined, slot: 'light' | 'dark' | 'favicon') => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Selecciona un archivo de imagen válido', 'warning');
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      showToast('La imagen debe pesar menos de 1.5 MB', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      if (slot === 'light') setCompLogo(dataUrl);
      else if (slot === 'dark') setCompLogoDark(dataUrl);
      else setCompFavicon(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCompany = async (e: FormEvent) => {
    e.preventDefault();
    setSavingCompany(true);
    try {
      await apiRequest('/settings/company', {
        method: 'PATCH',
        body: JSON.stringify({
          name: compName,
          logoUrl: compLogo,
          logoDarkUrl: compLogoDark,
          faviconUrl: compFavicon,
          ruc: compRuc,
          address: compAddress,
          phone: compPhone,
          whatsapp: compWhatsapp,
          currency: compCurrency,
          paymentMethods,
        }),
      });
      await refreshUser();
      await loadSettingsData();
      showToast('Datos empresariales guardados', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo guardar', 'error');
    } finally {
      setSavingCompany(false);
    }
  };

  const handleSaveBranding = async (e?: FormEvent) => {
    e?.preventDefault();
    setSavingBranding(true);
    try {
      await onSave({
        tagline,
        theme,
        accentColor: activePalette.accentColor,
        designConfig: design,
      });
      showToast('Personalización guardada en todo el tenant', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar diseño', 'error');
    } finally {
      setSavingBranding(false);
    }
  };

  const openCreateUser = () => {
    setEditingUser(null);
    setUserModal(true);
  };

  const openEditUser = (u: User) => {
    setEditingUser(u);
    setUserModal(true);
  };

  const handleSaveUserPayload = async (
    payload: Record<string, unknown>,
    editingId: string | null,
  ) => {
    try {
      if (editingId) {
        await apiRequest(`/users/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        if (editingId === currentUser?.id) {
          await refreshUser();
        }
        showToast('Usuario actualizado correctamente', 'success');
      } else {
        await apiRequest('/users', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Usuario creado correctamente', 'success');
      }
      setEditingUser(null);
      setUserModal(false);
      await loadSettingsData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar usuario', 'error');
    }
  };

  const handleDeleteUser = (u: User) => {
    confirmAction({
      title: '¿Eliminar usuario?',
      description: `Se revocará el acceso de ${u.name} (${u.email}) de forma permanente.`,
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        await apiRequest(`/users/${u.id}`, { method: 'DELETE' });
        await loadSettingsData();
        showToast('Usuario eliminado', 'success');
      },
    });
  };

  const handleToggleUserActive = async (u: User) => {
    await apiRequest(`/users/${u.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    await loadSettingsData();
    showToast(u.isActive ? 'Usuario desactivado' : 'Usuario activado', 'info');
  };

  const openNewRole = () => {
    setEditingRole(null);
    setRoleModal(true);
  };

  const openEditRole = (role: RoleDefinition) => {
    setEditingRole(role);
    setRoleModal(true);
  };

  const handleSaveRolePayload = async (
    payload: { name: string; description: string; permissions: string[] },
    id: string | null,
  ) => {
    try {
      if (id) {
        await apiRequest(`/roles/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast('Rol actualizado', 'success');
      } else {
        await apiRequest('/roles', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Rol creado', 'success');
      }
      setRoleModal(false);
      await loadSettingsData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar rol', 'error');
    }
  };

  const handleDeleteRole = (role: RoleDefinition) => {
    confirmAction({
      title: `¿Eliminar rol "${role.name}"?`,
      description: 'Esta acción no se puede deshacer.',
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        try {
          await apiRequest(`/roles/${role.id}`, { method: 'DELETE' });
          await loadSettingsData();
          showToast('Rol eliminado', 'success');
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'No se pudo eliminar', 'error');
        }
      },
    });
  };

  const openCreateApi = (preset?: { name: string; provider: string; baseUrl: string }) => {
    setEditingApiId(null);
    setCName(preset?.name ?? '');
    setCProvider(preset?.provider ?? 'Octuvia');
    setCUrl(preset?.baseUrl ?? '');
    setCKey('');
    setCWebhookSecret('');
    setDraftTestStatus(null);
    setApiModal(true);
  };

  const openEditApi = (conn: ApiConnection) => {
    setEditingApiId(conn.id);
    setCName(conn.name);
    setCProvider(conn.provider);
    setCUrl(conn.baseUrl || '');
    setCKey('');
    setCWebhookSecret('');
    setDraftTestStatus(null);
    setApiModal(true);
  };

  const handleTestDraftApi = async () => {
    setTestingDraftApi(true);
    setDraftTestStatus(null);
    try {
      const res = await apiRequest<{ ok: boolean; status: string }>('/connections/test-draft', {
        method: 'POST',
        body: JSON.stringify({
          id: editingApiId || undefined,
          provider: cProvider,
          baseUrl: cUrl.trim(),
          apiKey: cKey.trim(),
        }),
      });
      setDraftTestStatus({ ok: res.ok, text: res.status });
      showToast(res.status, res.ok ? 'success' : 'warning');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al probar conexión';
      setDraftTestStatus({ ok: false, text: msg });
      showToast(msg, 'error');
    } finally {
      setTestingDraftApi(false);
    }
  };

  const getOctuviaWebhookUrl = () => {
    const slug = tenant?.slug || currentUser?.tenant?.slug || '';
    if (!slug || typeof window === 'undefined') return '';
    return `${window.location.origin}/api/octuvia/webhook/${slug}`;
  };

  const handleCopyWebhook = async (url: string, tag: string) => {
    if (!url) return;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedWebhookId(tag);
    showToast('URL de webhook copiada', 'success');
    setTimeout(() => setCopiedWebhookId(null), 1800);
  };

  const openOctuviaWebhooksModal = async () => {
    setOctuviaWhModal(true);
    setCreatedWhSecret('');
    setLoadingOctuviaWh(true);
    try {
      const res = await apiRequest<any>('/octuvia/webhook-endpoints');
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : Array.isArray(res?.endpoints) ? res.endpoints : [];
      setOctuviaWhList(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cargar webhooks de Octuvia', 'error');
      setOctuviaWhList([]);
    } finally {
      setLoadingOctuviaWh(false);
    }
  };

  const handleRegisterOctuviaWebhook = async (e: FormEvent) => {
    e.preventDefault();
    const webhookUrl = getOctuviaWebhookUrl();
    if (!webhookUrl) {
      showToast('No se encontró la URL webhook del tenant', 'warning');
      return;
    }
    try {
      const res = await apiRequest<any>('/octuvia/webhook-endpoints', {
        method: 'POST',
        body: JSON.stringify({
          url: webhookUrl,
          description: newWhDesc.trim() || 'SISTEMA LOA',
          events: newWhEvents.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      });
      const secret = res?.secret || res?.signing_secret || res?.data?.secret || '';
      if (secret) setCreatedWhSecret(secret);
      showToast('Webhook registrado en Octuvia', 'success');
      await openOctuviaWebhooksModal();
      if (secret) setCreatedWhSecret(secret);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al registrar webhook', 'error');
    }
  };

  const handleSaveApi = async (e: FormEvent) => {
    e.preventDefault();
    setSavingApi(true);
    try {
      if (editingApiId) {
        const payload: Record<string, unknown> = {
          name: cName.trim(),
          provider: cProvider,
          baseUrl: cUrl.trim(),
        };
        if (cKey.trim()) payload.apiKey = cKey.trim();
        if (cWebhookSecret.trim()) payload.webhookSecret = cWebhookSecret.trim();
        await apiRequest(`/connections/${editingApiId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast('Conexión API actualizada', 'success');
      } else {
        await apiRequest('/connections', {
          method: 'POST',
          body: JSON.stringify({
            name: cName.trim(),
            provider: cProvider,
            baseUrl: cUrl.trim(),
            apiKey: cKey.trim(),
            webhookSecret: cWebhookSecret.trim(),
          }),
        });
        showToast('Conexión API registrada', 'success');
      }
      setEditingApiId(null);
      setCName('');
      setCUrl('');
      setCKey('');
      setCWebhookSecret('');
      setApiModal(false);
      await loadSettingsData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar API', 'error');
    } finally {
      setSavingApi(false);
    }
  };

  const handleToggleApi = async (conn: ApiConnection) => {
    try {
      await apiRequest(`/connections/${conn.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !conn.isActive }),
      });
      await loadSettingsData();
      showToast(conn.isActive ? 'Conexión pausada' : 'Conexión activada', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo actualizar el estado', 'error');
    }
  };

  const handleTestApi = async (id: string) => {
    setTestingApiId(id);
    try {
      const res = await apiRequest<{ connection: ApiConnection }>(`/connections/${id}/test`, { method: 'POST' });
      await loadSettingsData();
      showToast(res.connection?.lastStatus || 'Prueba de conexión ejecutada', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al probar conexión', 'error');
    } finally {
      setTestingApiId(null);
    }
  };

  const handleDeleteApi = (conn: ApiConnection) => {
    confirmAction({
      title: '¿Eliminar conexión API?',
      description: `Se eliminará "${conn.name}" (${conn.provider}).`,
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        await apiRequest(`/connections/${conn.id}`, { method: 'DELETE' });
        await loadSettingsData();
        showToast('Conexión eliminada', 'success');
      },
    });
  };

  const handleDeleteBackup = (id: string, filename: string) => {
    confirmAction({
      title: 'Eliminar registro de backup',
      description: `¿Seguro que deseas eliminar "${filename}" del historial de backups?`,
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        try {
          await apiRequest(`/backups/${id}`, { method: 'DELETE' });
          setBackupLogs((prev) => prev.filter((b) => b.id !== id));
          showToast('Backup eliminado del historial', 'success');
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'No se pudo eliminar el backup', 'error');
        }
      },
    });
  };

  const handleExportBackup = async () => {
    const res = await apiRequest<{ filename: string; payload: any }>('/backups/export', {
      method: 'POST',
    });
    const blob = new Blob([JSON.stringify(res.payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = res.filename;
    a.click();
    URL.revokeObjectURL(url);
    await loadSettingsData();
    showToast('Backup exportado correctamente', 'success');
  };

  const handleRestoreBackup = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      await apiRequest('/backups/restore', {
        method: 'POST',
        body: JSON.stringify({ filename: file.name, payload }),
      });
      await refreshUser();
      await loadSettingsData();
      showToast('Backup restaurado correctamente', 'success');
    } catch {
      showToast('El archivo JSON no es válido', 'error');
    }
    e.target.value = '';
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    try {
      await checkHealth();
      const res = await apiRequest<{
        version: string;
        repo: string;
        branch: string;
        localCommit: string | null;
        remoteCommit: string | null;
        remoteMessage: string;
        remoteDate: string | null;
        updateAvailable: boolean;
        compareUrl: string;
        checkedAt: string;
      }>('/backups/check-update', { method: 'POST' });
      setVersion(res.version);
      setUpdateInfo(res);
      if (res.updateAvailable) {
        showToast('Nueva actualización disponible en GitHub', 'info');
      } else {
        showToast(`Sistema al día (v${res.version})`, 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error verificando GitHub', 'error');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const UPDATE_STEPS = [
    { label: 'Descargando cambios desde GitHub', detail: 'git fetch & pull' },
    { label: 'Instalando dependencias', detail: 'npm ci (servidor y cliente)' },
    { label: 'Actualizando base de datos', detail: 'Prisma generate & db push' },
    { label: 'Compilando aplicación', detail: 'Build de TypeScript y Vite' },
    { label: 'Reiniciando servidor Node.js', detail: 'Passenger / recarga automática' },
  ];

  const startUpdateFlow = async () => {
    setApplyingUpdate(true);
    setUpdateModalOpen(true);
    setUpdateError(null);
    setUpdateDoneMsg(null);
    setUpdateStage(0);

    // Avanzar etapas visualmente mientras corre scripts/update-production.sh
    const t1 = window.setTimeout(() => setUpdateStage((s) => (s < 1 ? 1 : s)), 3000);
    const t2 = window.setTimeout(() => setUpdateStage((s) => (s < 2 ? 2 : s)), 12000);
    const t3 = window.setTimeout(() => setUpdateStage((s) => (s < 3 ? 3 : s)), 20000);
    const t4 = window.setTimeout(() => setUpdateStage((s) => (s < 4 ? 4 : s)), 32000);

    try {
      const res = await apiRequest<{ ok: boolean; message: string }>('/backups/apply-update', {
        method: 'POST',
      });
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
      setUpdateStage(5);
      setUpdateDoneMsg(res.message || 'Actualización aplicada correctamente.');
      showToast('Sistema actualizado. Recargando...', 'success');
      window.setTimeout(() => {
        window.location.reload();
      }, 2800);
    } catch (err) {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
      const msg = err instanceof Error ? err.message : 'No se pudo aplicar la actualización';
      setUpdateError(msg);
      showToast(msg, 'error');
    } finally {
      setApplyingUpdate(false);
    }
  };

  const handleApplyUpdate = () => {
    confirmAction({
      title: 'Actualizar sistema ahora',
      description:
        'Se descargará el último commit de GitHub, se aplicarán los cambios de base de datos sin borrar tus datos, se recompilará y se reiniciará Node.js automáticamente.',
      confirmText: 'Actualizar ahora',
      onConfirm: () => {
        void startUpdateFlow();
      },
    });
  };

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] focus:ring-2 focus:ring-[var(--loa-accent)]/15 outline-none text-[14px] text-[var(--loa-text)] transition-all';

  const primaryBtn = getButtonClasses();

  const tabs: { key: SettingsTab; label: string; icon: typeof Building2 }[] = (
    [
      { key: 'company' as const, label: 'Datos empresariales', icon: Building2, allowed: canCompany },
      { key: 'branding' as const, label: 'Personalización', icon: Palette, allowed: canBranding },
      { key: 'users' as const, label: 'Usuarios', icon: Users, allowed: canUsers },
      { key: 'roles' as const, label: 'Roles y RBAC', icon: ShieldCheck, allowed: canRoles },
      { key: 'api' as const, label: 'Conexiones API', icon: Plug, allowed: canApi },
      { key: 'backup' as const, label: 'Actualización y Backup', icon: DatabaseBackup, allowed: canBackups },
    ]
  ).filter((t) => t.allowed);

  // Si la pestaña activa no está permitida para este rol, saltar a la primera disponible
  useEffect(() => {
    if (tabs.length > 0 && !tabs.some((t) => t.key === tab)) {
      setTab(tabs[0].key);
    }
  }, [tabs, tab]);

  return (
    <div className="space-y-5 w-full min-w-0 animate-sleek-in pb-24">
      {/* STICKY TOP TABS BAR (soporta 4 estilos globales: pill, underline, bordered, minimal) */}
      <div className="sticky top-0 z-20 pt-0.5 pb-1">
        <div
          className={`p-1.5 flex flex-nowrap lg:flex-wrap overflow-x-auto no-scrollbar items-center gap-1 ${
            design.tabStyle === 'underline'
              ? 'bg-[var(--loa-surface)] rounded-2xl border-b border-[var(--loa-border)] px-2 pb-0'
              : design.tabStyle === 'minimal'
              ? 'bg-transparent'
              : 'bg-[var(--loa-surface)] border border-[var(--loa-border)] rounded-2xl shadow-xs'
          }`}
        >
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`relative flex items-center gap-2 px-3.5 py-2 text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  design.tabStyle === 'underline'
                    ? `pb-3 ${active ? 'text-[var(--loa-accent)]' : 'text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)]'}`
                    : design.tabStyle === 'bordered'
                    ? `rounded-xl border ${active ? 'border-[var(--loa-accent)] text-[var(--loa-accent-text)] bg-[var(--loa-accent-soft)]/50' : 'border-transparent text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)]'}`
                    : `rounded-xl ${active ? 'text-[var(--loa-text)]' : 'text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)]'}`
                }`}
              >
                {active && design.tabStyle === 'pill' && (
                  <motion.span
                    layoutId="settings-tab-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-[var(--loa-surface-muted)]"
                  />
                )}
                {active && design.tabStyle === 'underline' && (
                  <motion.span
                    layoutId="settings-tab-underline"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute left-2 right-2 bottom-0 h-[2.5px] rounded-full bg-[var(--loa-accent)]"
                  />
                )}
                <Icon size={15} strokeWidth={1.65} className="relative z-10" />
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SKELETON LOADING */}
      {loadingData ? (
        <div className="loa-card p-6 space-y-4">
          <div className="h-16 w-48 rounded-2xl bg-[var(--loa-surface-muted)] animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-[var(--loa-surface-muted)] animate-pulse" />
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* TAB 1: DATOS EMPRESARIALES */}
          {tab === 'company' && (
            <form onSubmit={handleSaveCompany} autoComplete="off" className="space-y-4">
              <div className="loa-card p-6 space-y-6">
                {/* 3 Cards modernas de identidad visual: Favicon, Logo Claro y Logo Oscuro */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(
                    [
                      {
                        slot: 'favicon' as const,
                        title: 'Favicon',
                        hint: 'Ícono de la pestaña (32×32 / PNG)',
                        value: compFavicon,
                        surface: 'bg-[var(--loa-surface-muted)]',
                        clear: () => setCompFavicon(null),
                      },
                      {
                        slot: 'light' as const,
                        title: 'Logo modo claro',
                        hint: 'Se muestra sobre fondos claros',
                        value: compLogo,
                        surface: 'bg-[#F8F9FA]',
                        clear: () => setCompLogo(null),
                      },
                      {
                        slot: 'dark' as const,
                        title: 'Logo modo oscuro',
                        hint: 'Se muestra sobre fondos oscuros',
                        value: compLogoDark,
                        surface: 'bg-[#111318]',
                        clear: () => setCompLogoDark(null),
                      },
                    ]
                  ).map((item) => (
                    <div
                      key={item.slot}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDraggingSlot(item.slot);
                      }}
                      onDragLeave={() => setDraggingSlot(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDraggingSlot(null);
                        processImageFile(e.dataTransfer.files?.[0], item.slot);
                      }}
                      className={`rounded-2xl border p-4 flex flex-col gap-3 transition-all ${
                        draggingSlot === item.slot
                          ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/30'
                          : 'border-[var(--loa-border)] bg-[var(--loa-surface)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[13.5px] font-semibold text-[var(--loa-text)]">
                            {item.title}
                          </p>
                          <p className="text-[11.5px] text-[var(--loa-text-muted)]">{item.hint}</p>
                        </div>
                        {item.value && (
                          <button
                            type="button"
                            onClick={item.clear}
                            className="text-[11.5px] font-medium text-rose-600 hover:underline cursor-pointer"
                          >
                            Quitar
                          </button>
                        )}
                      </div>

                      <label
                        className={`relative group h-28 rounded-xl border border-dashed border-[var(--loa-border-strong)] ${item.surface} flex items-center justify-center cursor-pointer overflow-hidden`}
                      >
                        {item.value ? (
                          <img
                            src={item.value}
                            alt={item.title}
                            className={item.slot === 'favicon' ? 'w-12 h-12 rounded-xl object-contain' : 'max-h-16 max-w-[80%] object-contain'}
                          />
                        ) : (
                          <div className={`flex flex-col items-center gap-1.5 ${item.slot === 'dark' ? 'text-white/60' : 'text-[var(--loa-text-muted)]'}`}>
                            <Upload size={18} />
                            <span className="text-[11.5px]">Arrastra o clic</span>
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/45 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-[12px] font-medium">
                          <Upload size={15} />
                          <span>Cambiar</span>
                        </div>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            processImageFile(e.target.files?.[0], item.slot);
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 min-w-0">
                  <div>
                    <label className="block text-[12.5px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Nombre de la empresa
                    </label>
                    <input required value={compName} onChange={(e) => setCompName(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      RUC / Identificación fiscal
                    </label>
                    <input value={compRuc} onChange={(e) => setCompRuc(e.target.value)} placeholder="20601234567" className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Moneda del tenant
                    </label>
                    <CustomSelect
                      value={compCurrency}
                      onChange={setCompCurrency}
                      options={CURRENCIES.map((c) => ({ value: c.code, label: c.label }))}
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Teléfono
                    </label>
                    <input value={compPhone} onChange={(e) => setCompPhone(e.target.value)} placeholder="+51 1 442 8890" className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      WhatsApp
                    </label>
                    <input value={compWhatsapp} onChange={(e) => setCompWhatsapp(e.target.value)} placeholder="+51 999 888 777" className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Dirección
                    </label>
                    <input value={compAddress} onChange={(e) => setCompAddress(e.target.value)} placeholder="Av. Principal 123" className={inputCls} />
                  </div>
                </div>
              </div>

              {/* Métodos de pago del tenant */}
              <div className="loa-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--loa-border)]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)] flex items-center justify-center shrink-0">
                      <CreditCard size={16} />
                    </div>
                    <div>
                      <h3 className="text-[14.5px] font-semibold text-[var(--loa-text)]">Métodos de pago</h3>
                      <p className="text-[12px] text-[var(--loa-text-muted)]">
                        Agrega foto/QR, número de cuenta y titular. Se muestran con botón para copiar en recibos y portal de clientes.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setPaymentMethods((prev) => [
                        ...prev,
                        {
                          id: `pm-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                          label: '',
                          accountNumber: '',
                          holderName: '',
                          imageUrl: null,
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium text-[var(--loa-text)] cursor-pointer shrink-0"
                  >
                    <Plus size={14} />
                    Agregar método
                  </button>
                </div>

                {paymentMethods.length === 0 ? (
                  <div className="py-8 px-4 rounded-xl border border-dashed border-[var(--loa-border-strong)] bg-[var(--loa-surface-muted)]/30 text-center">
                    <CreditCard size={22} className="mx-auto mb-2 text-[var(--loa-text-muted)]" />
                    <p className="text-[13px] font-medium text-[var(--loa-text)]">Aún no hay métodos de pago</p>
                    <p className="text-[12px] text-[var(--loa-text-muted)] mt-0.5">
                      Ejemplo: Yape, Plin, BCP, Interbank o BBVA.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {paymentMethods.map((pm, idx) => (
                      <div
                        key={pm.id}
                        className="p-4 rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/25 space-y-3"
                      >
                        <div className="flex items-start gap-3">
                          {/* Foto / Logo / QR */}
                          <label className="relative w-18 h-18 rounded-xl border border-dashed border-[var(--loa-border-strong)] bg-[var(--loa-surface)] flex flex-col items-center justify-center overflow-hidden cursor-pointer shrink-0 hover:border-[var(--loa-accent)] transition-colors">
                            {pm.imageUrl ? (
                              <img src={pm.imageUrl} alt={pm.label || 'Pago'} className="w-full h-full object-cover" />
                            ) : (
                              <>
                                <Upload size={16} className="text-[var(--loa-text-muted)]" />
                                <span className="text-[10px] text-[var(--loa-text-muted)] mt-0.5">Foto</span>
                              </>
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                if (file.size > 1.5 * 1024 * 1024) {
                                  showToast('La imagen debe pesar menos de 1.5 MB', 'warning');
                                  return;
                                }
                                const reader = new FileReader();
                                reader.onload = () => {
                                  const url = String(reader.result);
                                  setPaymentMethods((prev) =>
                                    prev.map((item) => (item.id === pm.id ? { ...item, imageUrl: url } : item)),
                                  );
                                };
                                reader.readAsDataURL(file);
                                e.target.value = '';
                              }}
                            />
                          </label>

                          <div className="flex-1 min-w-0 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11.5px] font-semibold text-[var(--loa-text-secondary)]">
                                Método #{idx + 1}
                              </span>
                              <div className="flex items-center gap-1">
                                {pm.imageUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPaymentMethods((prev) =>
                                        prev.map((item) => (item.id === pm.id ? { ...item, imageUrl: null } : item)),
                                      )
                                    }
                                    className="px-2 py-1 rounded-lg text-[11px] text-[var(--loa-text-muted)] hover:text-[var(--loa-text)] cursor-pointer"
                                  >
                                    Quitar foto
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setPaymentMethods((prev) => prev.filter((item) => item.id !== pm.id))}
                                  className="p-1.5 rounded-lg text-[var(--loa-text-muted)] hover:text-rose-600 cursor-pointer"
                                  title="Eliminar método de pago"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>

                            <input
                              value={pm.label || ''}
                              onChange={(e) =>
                                setPaymentMethods((prev) =>
                                  prev.map((item) => (item.id === pm.id ? { ...item, label: e.target.value } : item)),
                                )
                              }
                              placeholder="Nombre / Banco (ej. Yape, BCP)"
                              className={inputCls}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11.5px] font-medium text-[var(--loa-text-secondary)] mb-1">
                              Número de cuenta / celular
                            </label>
                            <input
                              inputMode="numeric"
                              value={pm.accountNumber}
                              onChange={(e) =>
                                setPaymentMethods((prev) =>
                                  prev.map((item) =>
                                    item.id === pm.id ? { ...item, accountNumber: e.target.value } : item,
                                  ),
                                )
                              }
                              placeholder="Ej. 191-12345678-0-99"
                              className={`${inputCls} font-mono`}
                            />
                          </div>
                          <div>
                            <label className="block text-[11.5px] font-medium text-[var(--loa-text-secondary)] mb-1">
                              A nombre de
                            </label>
                            <input
                              value={pm.holderName}
                              onChange={(e) =>
                                setPaymentMethods((prev) =>
                                  prev.map((item) =>
                                    item.id === pm.id ? { ...item, holderName: e.target.value } : item,
                                  ),
                                )
                              }
                              placeholder="Titular de la cuenta"
                              className={inputCls}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bottom save bar (inline en móvil para no tapar contenido, sticky en escritorio) */}
              <div className="lg:sticky lg:bottom-3 z-20 bg-[var(--loa-surface)] border border-[var(--loa-border)] rounded-2xl px-4 py-2.5 shadow-sm flex items-center justify-between gap-3">
                <span className="hidden sm:inline text-[12.5px] text-[var(--loa-text-muted)]">
                  Slug del tenant: <strong className="text-[var(--loa-text)]">{tenant?.slug}</strong>
                </span>
                <button
                  type="submit"
                  disabled={savingCompany}
                  className={`${primaryBtn.className} w-full sm:w-auto`}
                  style={primaryBtn.style}
                >
                  <Save size={15} />
                  {savingCompany ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: PERSONALIZACIÓN COMPLETA */}
          {tab === 'branding' && (
            <form onSubmit={handleSaveBranding} className="space-y-5">
              {/* Paletas independientes Modo Claro y Modo Oscuro (MD3 Color Picker) */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                {/* Modo Claro */}
                <div className="loa-card p-6 space-y-4">
                  <div className="flex items-center gap-2.5 pb-3 border-b border-[var(--loa-border)]">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                      <Sun size={16} />
                    </div>
                    <span className="text-[14.5px] font-semibold text-[var(--loa-text)]">
                      Modo claro
                    </span>
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                    <ColorPicker
                      label="Color de botones"
                      value={design.light.buttonColor}
                      placeholder="#111318"
                      onChange={(c) => setPaletteColor('light', { buttonColor: c })}
                    />
                    <ColorPicker
                      label="Texto del botón"
                      value={design.light.buttonTextColor}
                      placeholder="#FFFFFF"
                      onChange={(c) => setPaletteColor('light', { buttonTextColor: c })}
                    />
                    <ColorPicker
                      label="Color de texto"
                      value={design.light.textColor}
                      placeholder="#111318"
                      onChange={(c) => setPaletteColor('light', { textColor: c })}
                    />
                    <ColorPicker
                      label="Fondo general"
                      value={design.light.bgColor}
                      placeholder="#F6F6F7"
                      onChange={(c) => setPaletteColor('light', { bgColor: c })}
                    />
                    <ColorPicker
                      label="Fondo de cards"
                      value={design.light.cardBg}
                      placeholder="#FFFFFF"
                      onChange={(c) => setPaletteColor('light', { cardBg: c })}
                    />
                    <ColorPicker
                      label="Color de acento"
                      value={design.light.accentColor}
                      placeholder="#2563EB"
                      onChange={(c) => setPaletteColor('light', { accentColor: c })}
                    />
                    <ColorPicker
                      label="Borde de cards"
                      value={design.light.cardBorderColor}
                      placeholder="#EAECF0"
                      onChange={(c) => setPaletteColor('light', { cardBorderColor: c })}
                    />
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                        Estilo de borde
                      </label>
                    <CustomSelect
                      value={design.light.cardBorderStyle}
                      onChange={(val) => setPaletteColor('light', { cardBorderStyle: val as any })}
                      options={[
                        { value: 'solid', label: 'Sólido' },
                        { value: 'dashed', label: 'Discontinuo' },
                        { value: 'dotted', label: 'Punteado' },
                        { value: 'none', label: 'Sin borde' },
                      ]}
                    />
                    </div>
                  </div>
                </div>

                {/* Modo Oscuro */}
                <div className="loa-card p-6 space-y-4">
                  <div className="flex items-center gap-2.5 pb-3 border-b border-[var(--loa-border)]">
                    <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
                      <Moon size={16} />
                    </div>
                    <span className="text-[14.5px] font-semibold text-[var(--loa-text)]">
                      Modo oscuro
                    </span>
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                    <ColorPicker
                      label="Color de botones"
                      value={design.dark.buttonColor}
                      placeholder="#FFFFFF"
                      onChange={(c) => setPaletteColor('dark', { buttonColor: c })}
                    />
                    <ColorPicker
                      label="Texto del botón"
                      value={design.dark.buttonTextColor}
                      placeholder="#111318"
                      onChange={(c) => setPaletteColor('dark', { buttonTextColor: c })}
                    />
                    <ColorPicker
                      label="Color de texto"
                      value={design.dark.textColor}
                      placeholder="#F3F4F6"
                      onChange={(c) => setPaletteColor('dark', { textColor: c })}
                    />
                    <ColorPicker
                      label="Fondo general"
                      value={design.dark.bgColor}
                      placeholder="#0B0D12"
                      onChange={(c) => setPaletteColor('dark', { bgColor: c })}
                    />
                    <ColorPicker
                      label="Fondo de cards"
                      value={design.dark.cardBg}
                      placeholder="#12151D"
                      onChange={(c) => setPaletteColor('dark', { cardBg: c })}
                    />
                    <ColorPicker
                      label="Color de acento"
                      value={design.dark.accentColor}
                      placeholder="#3B82F6"
                      onChange={(c) => setPaletteColor('dark', { accentColor: c })}
                    />
                    <ColorPicker
                      label="Borde de cards"
                      value={design.dark.cardBorderColor}
                      placeholder="#262B36"
                      onChange={(c) => setPaletteColor('dark', { cardBorderColor: c })}
                    />
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                        Estilo de borde
                      </label>
                    <CustomSelect
                      value={design.dark.cardBorderStyle}
                      onChange={(val) => setPaletteColor('dark', { cardBorderStyle: val as any })}
                      options={[
                        { value: 'solid', label: 'Sólido' },
                        { value: 'dashed', label: 'Discontinuo' },
                        { value: 'dotted', label: 'Punteado' },
                        { value: 'none', label: 'Sin borde' },
                      ]}
                    />
                    </div>
                  </div>
                </div>
              </div>

              {/* Tema y Tipografía */}
              <div className="loa-card p-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Tema
                    </label>
                    <div className="p-1 rounded-xl bg-[var(--loa-surface-muted)] grid grid-cols-3 gap-1">
                      {(['dark', 'light', 'system'] as const).map((m) => (
                        <button
                          type="button"
                          key={m}
                          onClick={() => setTheme(m)}
                          className={`py-1.5 rounded-lg text-[12px] font-medium cursor-pointer transition-all ${
                            theme === m
                              ? 'bg-[var(--loa-surface)] text-[var(--loa-text)] shadow-xs'
                              : 'text-[var(--loa-text-muted)]'
                          }`}
                        >
                          {m === 'dark' ? 'Oscuro' : m === 'light' ? 'Claro' : 'Sistema'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Tipografía global
                    </label>
                    <CustomSelect
                      value={design.fontFamily}
                      onChange={(val) => setDesign({ fontFamily: val })}
                      options={FONTS.map((f) => ({ value: f, label: f }))}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Tamaño de texto
                    </label>
                    <CustomSelect
                      value={String(design.fontSize)}
                      onChange={(val) => setDesign({ fontSize: Number(val) })}
                      options={FONT_SIZES.map((s) => ({ value: String(s.value), label: s.label }))}
                    />
                  </div>
                </div>
              </div>

              {/* Radio, Inputs, Badges, Tabs, Densidad, Avatares y Animaciones */}
              <div className="loa-card p-6 space-y-5">
                <p className="text-[14px] font-semibold text-[var(--loa-text)]">
                  Sistema de forma, densidad y movimiento
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Radio de bordes global
                    </label>
                    <CustomSelect
                      value={design.borderRadius}
                      onChange={(v) => setDesign({ borderRadius: v as any })}
                      options={[
                        { value: 'sharp', label: 'Recto (6px)' },
                        { value: 'soft', label: 'Suave (12px)' },
                        { value: 'rounded', label: 'Redondeado (18px)' },
                        { value: 'pill', label: 'Muy redondeado (24px)' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Estilos de inputs (4)
                    </label>
                    <CustomSelect
                      value={design.inputStyle}
                      onChange={(v) => setDesign({ inputStyle: v as any })}
                      options={[
                        { value: 'sleek', label: 'Borde fino' },
                        { value: 'filled', label: 'Relleno suave' },
                        { value: 'underline', label: 'Línea inferior' },
                        { value: 'pill', label: 'Cápsula' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Estilos de pestañas (4)
                    </label>
                    <CustomSelect
                      value={design.tabStyle}
                      onChange={(v) => setDesign({ tabStyle: v as any })}
                      options={[
                        { value: 'pill', label: 'Pill deslizante' },
                        { value: 'underline', label: 'Línea inferior' },
                        { value: 'bordered', label: 'Bordeado' },
                        { value: 'minimal', label: 'Minimal' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Estilos de badges (4)
                    </label>
                    <CustomSelect
                      value={design.badgeStyle}
                      onChange={(v) => setDesign({ badgeStyle: v as any })}
                      options={[
                        { value: 'soft', label: 'Pastel suave' },
                        { value: 'solid', label: 'Sólido' },
                        { value: 'outline', label: 'Bordeado' },
                        { value: 'dot', label: 'Con punto indicador' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Densidad de la interfaz
                    </label>
                    <CustomSelect
                      value={design.density}
                      onChange={(v) => setDesign({ density: v as any })}
                      options={[
                        { value: 'compact', label: 'Compacta' },
                        { value: 'standard', label: 'Estándar' },
                        { value: 'spacious', label: 'Espaciosa' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Forma de avatares
                    </label>
                    <CustomSelect
                      value={design.avatarShape}
                      onChange={(v) => setDesign({ avatarShape: v as any })}
                      options={[
                        { value: 'circle', label: 'Circular' },
                        { value: 'squircle', label: 'Squircle' },
                        { value: 'square', label: 'Cuadrado suave' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Animaciones
                    </label>
                    <CustomSelect
                      value={design.motionPreset}
                      onChange={(v) => setDesign({ motionPreset: v as any })}
                      options={[
                        { value: 'spring', label: 'Fluida (spring)' },
                        { value: 'fast', label: 'Rápida' },
                        { value: 'none', label: 'Desactivadas' },
                      ]}
                    />
                  </div>
                  <div className="flex flex-col justify-end gap-1.5">
                    <span className="text-[11px] text-[var(--loa-text-muted)]">Vista previa badges</span>
                    <div className="flex flex-wrap gap-1.5">
                      <span className={getBadgeClasses('accent')}>Admin</span>
                      <span className={getBadgeClasses('mint')}>Activo</span>
                      <span className={getBadgeClasses('peach')}>Alerta</span>
                    </div>
                  </div>
                </div>

                {/* Checkbox (4), Estilo de Cards (4) y Columnas por dispositivo */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-4 border-t border-[var(--loa-border)]">
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Estilo de checkboxes (4)
                    </label>
                    <CustomSelect
                      value={design.checkboxStyle}
                      onChange={(v) => setDesign({ checkboxStyle: v as any })}
                      options={[
                        { value: 'check', label: 'Cuadrado check' },
                        { value: 'round', label: 'Circular' },
                        { value: 'switch', label: 'Switch deslizante' },
                        { value: 'soft', label: 'Suave minimal' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Estilo de cards (4)
                    </label>
                    <CustomSelect
                      value={design.cardStyle}
                      onChange={(v) => setDesign({ cardStyle: v as any })}
                      options={[
                        { value: 'default', label: 'Estándar' },
                        { value: 'flat', label: 'Plano (sin sombra)' },
                        { value: 'elevated', label: 'Elevado' },
                        { value: 'glass', label: 'Glass translúcido' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Columnas cards (PC)
                    </label>
                    <CustomSelect
                      value={String(design.cardColsDesktop)}
                      onChange={(v) => setDesign({ cardColsDesktop: Number(v) })}
                      options={[
                        { value: '2', label: '2 columnas' },
                        { value: '3', label: '3 columnas' },
                        { value: '4', label: '4 columnas' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Columnas cards (Tablet)
                    </label>
                    <CustomSelect
                      value={String(design.cardColsTablet)}
                      onChange={(v) => setDesign({ cardColsTablet: Number(v) })}
                      options={[
                        { value: '1', label: '1 columna' },
                        { value: '2', label: '2 columnas' },
                        { value: '3', label: '3 columnas' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
                      Columnas cards (Móvil)
                    </label>
                    <CustomSelect
                      value={String(design.cardColsMobile)}
                      onChange={(v) => setDesign({ cardColsMobile: Number(v) })}
                      options={[
                        { value: '1', label: '1 columna' },
                        { value: '2', label: '2 columnas' },
                      ]}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <span className="text-[11.5px] text-[var(--loa-text-muted)]">Vista previa checkbox:</span>
                  <GlobalCheckbox checked={true} label="Activo" />
                  <GlobalCheckbox checked={false} label="Inactivo" />
                </div>
              </div>

              {/* 4 Estilos de Selectores global */}
              <div className="loa-card p-6 space-y-4">
                <p className="text-[14px] font-semibold text-[var(--loa-text)]">
                  Estilos de selectores global (4)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {SELECT_STYLES.map((sel) => {
                    const active = design.selectStyle === sel.id;
                    return (
                      <div
                        key={sel.id}
                        onClick={() => setDesign({ selectStyle: sel.id })}
                        className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col gap-2.5 ${
                          active
                            ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/40'
                            : 'border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)]'
                        }`}
                      >
                        <div className="pointer-events-none">
                          <CustomSelect
                            styleOverride={sel.id}
                            value="opt1"
                            onChange={() => {}}
                            options={[{ value: 'opt1', label: 'Opción ejemplo' }]}
                          />
                        </div>
                        <span className="text-[12px] font-medium text-[var(--loa-text-secondary)]">
                          {sel.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 4 Estilos de Switcher de Modo Claro / Oscuro */}
              <div className="loa-card p-6 space-y-4">
                <p className="text-[14px] font-semibold text-[var(--loa-text)]">
                  Estilos del selector de tema (4)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {SWITCHER_STYLES.map((sw) => {
                    const active = design.themeSwitcherStyle === sw.id;
                    return (
                      <div
                        key={sw.id}
                        onClick={() => setDesign({ themeSwitcherStyle: sw.id })}
                        className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col items-center justify-between gap-3 ${
                          active
                            ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/40'
                            : 'border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)]'
                        }`}
                      >
                        <div className="pointer-events-none w-full flex justify-center">
                          <ThemeSwitcher styleOverride={sw.id} layoutKey={`preview-${sw.id}`} />
                        </div>
                        <span className="text-[12px] font-medium text-[var(--loa-text-secondary)]">
                          {sw.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 6 Estilos de Botones */}
              <div className="loa-card p-6 space-y-4">
                <p className="text-[14px] font-semibold text-[var(--loa-text)]">Estilos de botones (6)</p>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                  {BUTTON_STYLES.map((b) => {
                    const preview = getButtonClasses(b.id);
                    const active = design.buttonStyle === b.id;
                    return (
                      <div
                        key={b.id}
                        onClick={() => setDesign({ buttonStyle: b.id })}
                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col items-center gap-2.5 ${
                          active
                            ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/40'
                            : 'border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)]'
                        }`}
                      >
                        <span className={preview.className} style={preview.style}>
                          Botón
                        </span>
                        <span className="text-[12px] font-medium text-[var(--loa-text-secondary)]">
                          {b.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 6 Estilos de Sidebar (en vivo) */}
              <div className="loa-card p-6 space-y-4">
                <p className="text-[14px] font-semibold text-[var(--loa-text)]">
                  Estilos de sidebar (6 — cambia en vivo)
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                  {SIDEBAR_STYLES.map((s) => {
                    const active = design.sidebarStyle === s.id;
                    return (
                      <button
                        type="button"
                        key={s.id}
                        onClick={() => setDesign({ sidebarStyle: s.id })}
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer space-y-2 ${
                          active
                            ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/40'
                            : 'border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)]'
                        }`}
                      >
                        <div className="h-12 rounded-xl bg-[var(--loa-surface-muted)] p-1.5 flex gap-1.5">
                          <div
                            className={`h-full rounded-lg bg-[var(--loa-surface)] ${
                              s.id === 'compact' ? 'w-3' : 'w-6'
                            } ${s.id === 'bordered' ? 'border border-[var(--loa-text)]/40' : ''}`}
                          />
                          <div className="flex-1 rounded-lg bg-[var(--loa-surface)]/40" />
                        </div>
                        <span className="block text-[12px] font-medium text-[var(--loa-text)]">
                          {s.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 6 Estilos de Modal + Posición */}
              <div className="loa-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[14px] font-semibold text-[var(--loa-text)]">
                    Modales de confirmación (6 estilos + posición)
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      confirmAction({
                        title: 'Vista previa de confirmación',
                        description: 'Este modal usa el estilo y posición seleccionados globalmente.',
                        confirmText: 'Entendido',
                        onConfirm: () => {},
                      })
                    }
                    className="px-3 py-1.5 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium text-[var(--loa-text)] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Layers size={14} />
                    Probar modal
                  </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {MODAL_STYLES.map((m) => (
                    <button
                      type="button"
                      key={m.id}
                      onClick={() => setDesign({ modalStyle: m.id })}
                      className={`px-3 py-2.5 rounded-xl border text-[12.5px] font-medium transition-all cursor-pointer ${
                        design.modalStyle === m.id
                          ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)]'
                          : 'border-[var(--loa-border)] text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[12px] text-[var(--loa-text-muted)] mr-1">Posición:</span>
                  {MODAL_POSITIONS.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setDesign({ modalPosition: p.id })}
                      className={`px-3 py-1.5 rounded-lg text-[12px] font-medium cursor-pointer transition-colors ${
                        design.modalPosition === p.id
                          ? 'bg-[var(--loa-surface-muted)] text-[var(--loa-text)]'
                          : 'text-[var(--loa-text-muted)] hover:text-[var(--loa-text)]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 6 Estilos de Toast + Posición */}
              <div className="loa-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[14px] font-semibold text-[var(--loa-text)]">
                    Toasts modernos (6 estilos + posición)
                  </p>
                  <button
                    type="button"
                    onClick={() => showToast('Vista previa de notificación moderna', 'success')}
                    className="px-3 py-1.5 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium text-[var(--loa-text)] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Bell size={14} />
                    Probar toast
                  </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {TOAST_STYLES.map((ts) => (
                    <button
                      type="button"
                      key={ts.id}
                      onClick={() => {
                        setDesign({ toastStyle: ts.id });
                      }}
                      className={`px-3 py-2.5 rounded-xl border text-[12.5px] font-medium transition-all cursor-pointer ${
                        design.toastStyle === ts.id
                          ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)]'
                          : 'border-[var(--loa-border)] text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)]'
                      }`}
                    >
                      {ts.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[12px] text-[var(--loa-text-muted)] mr-1">Posición:</span>
                  {TOAST_POSITIONS.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setDesign({ toastPosition: p.id })}
                      className={`px-3 py-1.5 rounded-lg text-[12px] font-medium cursor-pointer transition-colors ${
                        design.toastPosition === p.id
                          ? 'bg-[var(--loa-surface-muted)] text-[var(--loa-text)]'
                          : 'text-[var(--loa-text-muted)] hover:text-[var(--loa-text)]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 6 Estilos de Tabla responsive en card + 6 Calendarios */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                <div className="loa-card p-6 space-y-4">
                  <p className="text-[14px] font-semibold text-[var(--loa-text)]">
                    Tablas responsive en card (6)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {TABLE_STYLES.map((tb) => (
                      <button
                        type="button"
                        key={tb.id}
                        onClick={() => setDesign({ tableStyle: tb.id })}
                        className={`px-3 py-2 rounded-xl border text-[12px] font-medium cursor-pointer transition-all ${
                          design.tableStyle === tb.id
                            ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)]'
                            : 'border-[var(--loa-border)] text-[var(--loa-text-secondary)]'
                        }`}
                      >
                        {tb.label}
                      </button>
                    ))}
                  </div>
                  <ResponsiveTablePreview styleId={design.tableStyle} />
                </div>

                <div className="loa-card p-6 space-y-4">
                  <p className="text-[14px] font-semibold text-[var(--loa-text)]">
                    Calendario y fechas global (6)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {CALENDAR_STYLES.map((cal) => (
                      <button
                        type="button"
                        key={cal.id}
                        onClick={() => setDesign({ calendarStyle: cal.id })}
                        className={`px-3 py-2 rounded-xl border text-[12px] font-medium cursor-pointer transition-all ${
                          design.calendarStyle === cal.id
                            ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)]'
                            : 'border-[var(--loa-border)] text-[var(--loa-text-secondary)]'
                        }`}
                      >
                        {cal.label}
                      </button>
                    ))}
                  </div>
                  <GlobalCalendarPreview styleId={design.calendarStyle} />
                </div>
              </div>

              {/* 6 Estilos de Chat global en Cards */}
              <div className="loa-card p-6 space-y-4">
                <p className="text-[14px] font-semibold text-[var(--loa-text)]">
                  Estilos de chat global (6)
                </p>
                <ChatStyleCardsGrid
                  selected={design.chatStyle}
                  onSelect={(chatStyle) => setDesign({ chatStyle })}
                />
              </div>

              {/* Bottom save bar (inline en móvil para no tapar contenido, sticky en escritorio) */}
              <div className="lg:sticky lg:bottom-3 z-20 bg-[var(--loa-surface)] border border-[var(--loa-border)] rounded-2xl px-4 py-2.5 shadow-sm flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    resetDesign();
                    showToast('Valores restaurados (recuerda guardar)', 'info');
                  }}
                  className="px-3.5 h-10 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium text-[var(--loa-text-secondary)] flex items-center justify-center gap-1.5 cursor-pointer flex-1 sm:flex-none"
                >
                  <RotateCcw size={14} />
                  Restaurar
                </button>
                <button
                  type="submit"
                  disabled={savingBranding}
                  className={`${primaryBtn.className} flex-1 sm:flex-none whitespace-nowrap`}
                  style={primaryBtn.style}
                >
                  <Save size={15} />
                  {savingBranding ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: USUARIOS (buscador AJAX + botón dentro + estilo global de tabla) */}
          {tab === 'users' && (
            <div
              className={
                design.tableStyle === 'floating'
                  ? 'space-y-3'
                  : `loa-card overflow-hidden ${
                      design.tableStyle === 'bordered' ? '!border-[var(--loa-border-strong)]' : ''
                    }`
              }
            >
              {/* Toolbar interna de la tabla: Buscador AJAX + Botón Crear usuario */}
              <div
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 ${
                  design.tableStyle === 'floating'
                    ? 'loa-card'
                    : 'border-b border-[var(--loa-border)]'
                }`}
              >
                <div className="relative w-full sm:max-w-xs">
                  {searchingUsers ? (
                    <Loader2
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--loa-accent)] animate-spin"
                    />
                  ) : (
                    <Search
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)]"
                    />
                  )}
                  <input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Buscar por nombre, correo o cargo..."
                    autoComplete="off"
                    className="w-full pl-9 pr-8 py-2 rounded-xl bg-[var(--loa-surface-muted)]/60 border border-[var(--loa-border)] focus:border-[var(--loa-accent)] focus:bg-[var(--loa-surface)] outline-none text-[13.5px] text-[var(--loa-text)] transition-all"
                  />
                  {userSearch && (
                    <button
                      type="button"
                      onClick={() => setUserSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)] hover:text-[var(--loa-text)] cursor-pointer"
                      aria-label="Limpiar búsqueda"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {canCreateUser && (
                  <button
                    onClick={openCreateUser}
                    className={`${primaryBtn.className} shrink-0`}
                    style={primaryBtn.style}
                  >
                    <Plus size={15} />
                    Crear usuario
                  </button>
                )}
              </div>

              {/* Contenido según estilo de tabla global en Personalización */}
              {users.length === 0 ? (
                <div className={`py-14 px-6 text-center ${design.tableStyle === 'floating' ? 'loa-card' : ''}`}>
                  <p className="text-[13.5px] font-medium text-[var(--loa-text)]">
                    No se encontraron usuarios
                  </p>
                  <p className="text-[12.5px] text-[var(--loa-text-muted)] mt-1">
                    {userSearch
                      ? `Sin resultados para "${userSearch}".`
                      : 'Crea el primer usuario para este tenant.'}
                  </p>
                </div>
              ) : design.tableStyle === 'cards' ? (
                <div className={`p-5 ${getCardGridClass()}`}>
                  {users.map((u) => (
                    <div
                      key={u.id}
                      className="rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface)] p-4 flex flex-col gap-3 hover:border-[var(--loa-border-strong)] transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 loa-avatar bg-gradient-to-br from-slate-700 to-slate-900 text-white text-[12px] font-semibold flex items-center justify-center shrink-0">
                            {getInitials(u.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[14px] font-semibold text-[var(--loa-text)] truncate">{u.name}</p>
                            <p className="text-[12px] text-[var(--loa-text-muted)] truncate">{u.email}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {canEditUser && (
                            <button
                              onClick={() => openEditUser(u)}
                              className="p-1.5 rounded-lg text-[var(--loa-text-muted)] hover:text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                              title="Editar usuario"
                            >
                              <Pencil size={14} />
                            </button>
                          )}
                          {canDeleteUser && u.id !== currentUser?.id && (
                            <button
                              onClick={() => handleDeleteUser(u)}
                              className="p-1.5 rounded-lg text-[var(--loa-text-muted)] hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                              title="Eliminar usuario"
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-[13px] text-[var(--loa-text-secondary)]">{u.title}</p>
                      <div className="pt-2 border-t border-[var(--loa-border)] flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)] text-[12px] font-medium">
                          {u.roleDef?.name || u.role}
                        </span>
                        <button
                          onClick={() => handleToggleUserActive(u)}
                          className={`px-2 py-0.5 rounded-md text-[11.5px] font-medium cursor-pointer ${
                            u.isActive
                              ? 'bg-[var(--loa-mint-bg)] text-[var(--loa-mint-text)]'
                              : 'bg-[var(--loa-surface-muted)] text-[var(--loa-text-muted)]'
                          }`}
                        >
                          {u.isActive ? 'Activo' : 'Inactivo'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  {design.tableStyle !== 'floating' && (
                    <div
                      className={`hidden md:grid grid-cols-12 gap-4 px-5 border-b border-[var(--loa-border)] text-[12px] font-medium text-[var(--loa-text-muted)] ${
                        design.tableStyle === 'compact' ? 'py-2' : 'py-3'
                      }`}
                    >
                      <div className="col-span-4">Usuario</div>
                      <div className="col-span-3">Cargo</div>
                      <div className="col-span-2">Rol RBAC</div>
                      <div className="col-span-1">Estado</div>
                      <div className="col-span-2 text-right">Acciones</div>
                    </div>
                  )}
                  <div
                    className={
                      design.tableStyle === 'floating'
                        ? 'space-y-2'
                        : 'divide-y divide-[var(--loa-border)]'
                    }
                  >
                    {users.map((u, idx) => (
                      <div
                        key={u.id}
                        className={`grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 px-5 items-center transition-colors ${
                          design.tableStyle === 'compact' ? 'py-2' : 'py-3.5'
                        } ${
                          design.tableStyle === 'striped' && idx % 2 === 1
                            ? 'bg-[var(--loa-surface-muted)]/55'
                            : 'hover:bg-[var(--loa-surface-hover)]'
                        } ${
                          design.tableStyle === 'floating'
                            ? 'loa-card hover:border-[var(--loa-border-strong)]'
                            : ''
                        }`}
                      >
                        <div className="md:col-span-4 flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 loa-avatar bg-gradient-to-br from-slate-700 to-slate-900 text-white text-[12px] font-semibold flex items-center justify-center shrink-0">
                            {getInitials(u.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[14px] font-medium text-[var(--loa-text)] truncate">{u.name}</p>
                            <p className="text-[12px] text-[var(--loa-text-muted)] truncate">{u.email}</p>
                          </div>
                        </div>
                        <div className="md:col-span-3 text-[13.5px] text-[var(--loa-text-secondary)]">{u.title}</div>
                        <div className="md:col-span-2">
                          <span className={getBadgeClasses('accent')}>
                            {u.roleDef?.name || u.role}
                          </span>
                        </div>
                        <div className="md:col-span-1">
                          <button
                            onClick={() => handleToggleUserActive(u)}
                            className={`cursor-pointer ${getBadgeClasses(u.isActive ? 'mint' : 'neutral')}`}
                          >
                            {u.isActive ? 'Activo' : 'Inactivo'}
                          </button>
                        </div>
                        <div className="md:col-span-2 flex md:justify-end items-center gap-1">
                          {canEditUser && (
                            <button
                              onClick={() => openEditUser(u)}
                              className="p-1.5 rounded-lg text-[var(--loa-text-muted)] hover:text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                              title="Editar usuario"
                            >
                              <Pencil size={14} />
                            </button>
                          )}
                          {canDeleteUser && u.id !== currentUser?.id && (
                            <button
                              onClick={() => handleDeleteUser(u)}
                              className="p-1.5 rounded-lg text-[var(--loa-text-muted)] hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                              title="Eliminar usuario"
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 4: ROLES Y PERMISOS RBAC (rediseñado con barra visual de cobertura) */}
          {tab === 'roles' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button onClick={openNewRole} className={primaryBtn.className} style={primaryBtn.style}>
                  <Plus size={15} />
                  Crear rol
                </button>
              </div>

              <div className={getCardGridClass()}>
                {roles.map((role) => {
                  const rolePerms = Array.isArray(role.permissions) ? role.permissions : [];
                  const pct = catalog.length > 0 ? Math.round((rolePerms.length / catalog.length) * 100) : 0;
                  const modules = Array.from(
                    new Set(
                      catalog
                        .filter((c) => rolePerms.includes(c.key))
                        .map((c) => c.module),
                    ),
                  );

                  return (
                    <div key={role.id} className="loa-card p-5 flex flex-col gap-4 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-[15px] font-semibold text-[var(--loa-text)] truncate">{role.name}</h3>
                          <p className="text-[12.5px] text-[var(--loa-text-muted)] mt-0.5 line-clamp-2">
                            {role.description || 'Sin descripción'}
                          </p>
                        </div>
                        {role.isSystem && (
                          <span className="px-2 py-0.5 rounded-md bg-[var(--loa-surface-muted)] text-[11px] font-medium text-[var(--loa-text-muted)] shrink-0">
                            Sistema
                          </span>
                        )}
                      </div>

                      {/* Cobertura visual de permisos */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="text-[var(--loa-text-muted)]">Permisos activos</span>
                          <span className="font-semibold text-[var(--loa-text)] tabular-nums">
                            {rolePerms.length} / {catalog.length}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[var(--loa-surface-muted)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--loa-accent)] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      {/* Módulos habilitados */}
                      <div className="flex flex-wrap gap-1.5 flex-1 content-start">
                        {modules.length === 0 ? (
                          <span className="text-[12px] text-[var(--loa-text-muted)]">Sin módulos asignados</span>
                        ) : (
                          modules.map((mod) => (
                            <span
                              key={mod}
                              className="px-2.5 py-0.5 rounded-lg bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)] text-[11.5px] font-medium"
                            >
                              {mod}
                            </span>
                          ))
                        )}
                      </div>

                      <div className="pt-3 border-t border-[var(--loa-border)] flex items-center justify-between">
                        <span className="text-[12px] text-[var(--loa-text-muted)]">
                          {role._count?.users ?? 0} usuario(s)
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => openEditRole(role)}
                            className="px-3 py-1.5 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium text-[var(--loa-text)] flex items-center gap-1.5 cursor-pointer"
                          >
                            <Pencil size={13} />
                            Editar permisos
                          </button>
                          {!role.isSystem && (
                            <button
                              onClick={() => handleDeleteRole(role)}
                              className="p-1.5 rounded-xl text-[var(--loa-text-muted)] hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                              title="Eliminar rol"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 5: CONEXIONES API */}
          {tab === 'api' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() =>
                    openCreateApi({
                      name: 'Octuvia (Mensajería Omnicanal)',
                      provider: 'Octuvia',
                      baseUrl: 'https://api.octuvia.com/v1',
                    })
                  }
                  className="px-3.5 py-2 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text)] flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare size={14} className="text-violet-500" />
                  Configurar Octuvia
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openCreateApi({
                      name: 'MikroTik Core',
                      provider: 'MikroTik',
                      baseUrl: '192.168.88.1:8728',
                    })
                  }
                  className="px-3.5 py-2 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text)] flex items-center gap-1.5 cursor-pointer"
                >
                  <Plug size={14} className="text-sky-500" />
                  MikroTik
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openCreateApi({
                      name: 'SmartOLT (GPON / OLT)',
                      provider: 'SmartOLT',
                      baseUrl: 'https://tu-subdominio.smartolt.com/api',
                    })
                  }
                  className="px-3.5 py-2 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text)] flex items-center gap-1.5 cursor-pointer"
                >
                  <Plug size={14} className="text-amber-500" />
                  SmartOLT
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openCreateApi({
                      name: 'Google Maps (Mapas y Places)',
                      provider: 'Google Maps',
                      baseUrl: 'https://maps.googleapis.com',
                    })
                  }
                  className="px-3.5 py-2 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text)] flex items-center gap-1.5 cursor-pointer"
                >
                  <Plug size={14} className="text-emerald-500" />
                  Google Maps
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openCreateApi({
                      name: 'Facturalo.pe (DNI / RUC)',
                      provider: 'Facturalo.pe',
                      baseUrl: 'https://api.facturalo.pe/api/v3',
                    })
                  }
                  className="px-3.5 py-2 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text)] flex items-center gap-1.5 cursor-pointer"
                >
                  <Plug size={14} className="text-[var(--loa-accent)]" />
                  Configurar Facturalo.pe
                </button>
                <button
                  type="button"
                  onClick={() => openCreateApi()}
                  className={primaryBtn.className}
                  style={primaryBtn.style}
                >
                  <Plus size={15} />
                  Nueva conexión
                </button>
              </div>

              {connections.length === 0 ? (
                <div className="loa-card py-14 px-6 flex flex-col items-center text-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text-muted)]">
                    <Plug size={22} strokeWidth={1.65} />
                  </div>
                  <p className="text-[14px] font-medium text-[var(--loa-text)]">
                    Sin conexiones API configuradas
                  </p>
                  <p className="text-[12.5px] text-[var(--loa-text-muted)] max-w-sm">
                    Conecta Octuvia (WhatsApp, Messenger, Instagram, TikTok), Facturalo.pe (DNI/RUC), pasarelas de pago o webhooks externos.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        openCreateApi({
                          name: 'Octuvia (Mensajería Omnicanal)',
                          provider: 'Octuvia',
                          baseUrl: 'https://api.octuvia.com/v1',
                        })
                      }
                      className={primaryBtn.className}
                      style={primaryBtn.style}
                    >
                      <MessageSquare size={15} />
                      Conectar Octuvia
                    </button>
                    <button
                      type="button"
                      onClick={() => openCreateApi()}
                      className="px-3.5 py-2 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text)] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus size={15} />
                      Otra conexión
                    </button>
                  </div>
                </div>
              ) : (
                <div className={`grid gap-4 ${getCardGridClass()}`}>
                  {connections.map((conn) => {
                    const isOctuvia = /octuvia/i.test(conn.provider) || /octuvia\.com/i.test(conn.baseUrl || '');
                    const isFacturalo = /facturalo/i.test(conn.provider) || /facturalo\.pe/i.test(conn.baseUrl || '');
                    const isSmtp = /smtp|correo|mail/i.test(conn.provider);
                    const isWebhook = /webhook/i.test(conn.provider);
                    const isStripe = /stripe/i.test(conn.provider);

                    const ProviderIcon = isOctuvia
                      ? MessageSquare
                      : isFacturalo
                        ? Plug
                        : isSmtp
                          ? Mail
                          : isWebhook
                            ? Webhook
                            : isStripe
                              ? CreditCard
                              : Globe;

                    const iconBg = isOctuvia
                      ? 'bg-violet-500/12 text-violet-600 dark:text-violet-400'
                      : isFacturalo
                        ? 'bg-blue-500/12 text-blue-600 dark:text-blue-400'
                        : isStripe
                          ? 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400'
                          : isSmtp
                            ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
                            : 'bg-[var(--loa-surface-muted)] text-[var(--loa-text-secondary)]';

                    const statusOk = /conectado|configurada|200|201|204/i.test(conn.lastStatus || '');
                    const statusErr = /error|sin respuesta|falta|401|403|404|500/i.test(conn.lastStatus || '');

                    return (
                      <div
                        key={conn.id}
                        className="loa-card p-5 flex flex-col justify-between gap-4 min-w-0 transition-colors"
                      >
                        <div className="space-y-3.5 min-w-0">
                          {/* Header del card */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
                                <ProviderIcon size={18} strokeWidth={1.85} />
                              </div>
                              <div className="min-w-0">
                                <h4 className="text-[14.5px] font-semibold text-[var(--loa-text)] break-words leading-snug">
                                  {conn.name}
                                </h4>
                                <span className="inline-flex items-center mt-1 px-2 py-0.5 rounded-md bg-[var(--loa-surface-muted)] text-[11px] font-medium text-[var(--loa-text-secondary)]">
                                  {conn.provider}
                                </span>
                              </div>
                            </div>
                            <span className={getBadgeClasses(conn.isActive ? 'mint' : 'neutral')}>
                              {conn.isActive ? 'Activa' : 'Pausada'}
                            </span>
                          </div>

                          {/* Detalles de configuración */}
                          <div className="space-y-2 pt-2 border-t border-[var(--loa-border)]">
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-[var(--loa-text-muted)]">
                                Endpoint / URL Base
                              </p>
                              <p className="text-[12.5px] font-mono text-[var(--loa-text-secondary)] truncate mt-0.5" title={conn.baseUrl || ''}>
                                {conn.baseUrl || 'Sin endpoint definido'}
                              </p>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-[11px] font-medium text-[var(--loa-text-muted)]">
                                  API Key / Token
                                </p>
                                <p className="text-[12px] font-mono text-[var(--loa-text-secondary)] truncate mt-0.5">
                                  {conn.apiKey || 'No configurada'}
                                </p>
                              </div>
                              {conn.apiKey && (
                                <span className="shrink-0 text-[10.5px] px-1.5 py-0.5 rounded bg-[var(--loa-surface-muted)] text-[var(--loa-text-muted)]">
                                  Protegida
                                </span>
                              )}
                            </div>

                            {isOctuvia && (
                              <div className="pt-2 mt-2 border-t border-[var(--loa-border)] space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-[11px] font-medium text-[var(--loa-text-muted)]">
                                    Webhook URL (Octuvia)
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyWebhook(getOctuviaWebhookUrl(), conn.id)}
                                    className="text-[11px] font-medium text-[var(--loa-accent)] hover:underline flex items-center gap-1 cursor-pointer"
                                  >
                                    {copiedWebhookId === conn.id ? <Check size={11} /> : <Copy size={11} />}
                                    {copiedWebhookId === conn.id ? 'Copiada' : 'Copiar'}
                                  </button>
                                </div>
                                <p className="text-[11px] font-mono text-[var(--loa-text-secondary)] truncate bg-[var(--loa-surface-muted)] px-2.5 py-1.5 rounded-lg" title={getOctuviaWebhookUrl()}>
                                  {getOctuviaWebhookUrl() || 'Sin slug de tenant'}
                                </p>
                                <div className="flex items-center justify-between gap-2 pt-1">
                                  <div className="min-w-0">
                                    <p className="text-[11px] font-medium text-[var(--loa-text-muted)]">
                                      Webhook Secret (whsec)
                                    </p>
                                    <p className="text-[11.5px] font-mono text-[var(--loa-text-secondary)] truncate mt-0.5">
                                      {conn.webhookSecret || 'No configurado'}
                                    </p>
                                  </div>
                                  <span className={getBadgeClasses(conn.hasWebhookSecret ? 'mint' : 'neutral')}>
                                    {conn.hasWebhookSecret ? 'Firmado' : 'Sin whsec'}
                                  </span>
                                </div>
                              </div>
                            )}

                            <div className="flex items-center gap-1.5 pt-1 text-[12px]">
                              {statusOk ? (
                                <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                              ) : statusErr ? (
                                <AlertCircle size={14} className="text-rose-500 shrink-0" />
                              ) : (
                                <Activity size={14} className="text-[var(--loa-text-muted)] shrink-0" />
                              )}
                              <span className="text-[var(--loa-text-secondary)] truncate">
                                {conn.lastStatus || 'Sin probar'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Acciones del card */}
                        <div className="pt-3 border-t border-[var(--loa-border)] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleTestApi(conn.id)}
                              disabled={testingApiId === conn.id}
                              className="px-3 py-1.5 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium text-[var(--loa-text)] flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              {testingApiId === conn.id ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : (
                                <Activity size={13} />
                              )}
                              Probar conexión
                            </button>
                            {isOctuvia && (
                              <button
                                type="button"
                                onClick={openOctuviaWebhooksModal}
                                className="px-3 py-1.5 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium text-violet-600 dark:text-violet-400 flex items-center gap-1.5 cursor-pointer"
                              >
                                <Webhook size={13} />
                                Webhooks
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditApi(conn)}
                              className="px-3 py-1.5 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium text-[var(--loa-text)] flex items-center gap-1.5 cursor-pointer"
                            >
                              <Pencil size={13} />
                              Editar
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleToggleApi(conn)}
                              title={conn.isActive ? 'Pausar conexión' : 'Activar conexión'}
                              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                                conn.isActive
                                  ? 'text-emerald-600 hover:bg-emerald-500/10'
                                  : 'text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)]'
                              }`}
                            >
                              <Power size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteApi(conn)}
                              title="Eliminar conexión"
                              className="p-2 rounded-xl text-[var(--loa-text-muted)] hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 6: ACTUALIZACIÓN Y BACKUP */}
          {tab === 'backup' && (
            <div className="space-y-4">
              {/* Panel principal moderno de versión, commit, rama y acciones */}
              <div className="loa-card p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[24px] font-bold tracking-tight text-[var(--loa-text)] tabular-nums leading-none">
                        v{version}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] text-[var(--loa-text-secondary)]">
                        {dbStatus?.message || 'Base de datos activa'}
                      </span>
                      {updateInfo?.checkedAt && (
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            updateInfo.updateAvailable
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {updateInfo.updateAvailable ? 'Actualización disponible' : 'Sistema al día'}
                        </span>
                      )}
                    </div>
                    <p className="text-[12.5px] text-[var(--loa-text-muted)] truncate">
                      {updateInfo?.repo || 'networkturbo4-pixel/SistemaLOA-V4'}
                    </p>
                  </div>

                  {/* Botones compactos: Verificar, Actualizar, Exportar JSON, Restaurar */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCheckUpdate}
                      disabled={checkingUpdate}
                      className="h-9 px-3.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium text-[var(--loa-text)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw size={14} className={checkingUpdate ? 'animate-spin' : ''} />
                      Verificar
                    </button>
                    {updateInfo?.updateAvailable && (
                      <button
                        type="button"
                        onClick={handleApplyUpdate}
                        disabled={applyingUpdate}
                        className={`!h-9 !px-3.5 !text-[12.5px] ${primaryBtn.className}`}
                        style={primaryBtn.style}
                      >
                        <Download size={14} className={applyingUpdate ? 'animate-bounce' : ''} />
                        {applyingUpdate ? 'Actualizando...' : 'Actualizar ahora'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleExportBackup}
                      className="h-9 px-3.5 rounded-xl bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] hover:opacity-90 text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download size={14} />
                      Exportar JSON
                    </button>
                    <label className="h-9 px-3.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium text-[var(--loa-text)] inline-flex items-center gap-1.5 cursor-pointer">
                      <Upload size={14} />
                      Restaurar
                      <input type="file" accept="application/json" onChange={handleRestoreBackup} className="hidden" />
                    </label>
                  </div>
                </div>

                {/* Grid de metadatos: Rama, Commit Local, Commit GitHub */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/35">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--loa-text-muted)]">
                      Rama activa
                    </p>
                    <p className="text-[13.5px] font-mono font-semibold text-[var(--loa-text)] mt-1">
                      {updateInfo?.branch || 'main'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/35">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--loa-text-muted)]">
                      Commit local
                    </p>
                    <p className="text-[13.5px] font-mono font-semibold text-[var(--loa-text)] mt-1">
                      {updateInfo?.localCommit ? updateInfo.localCommit.slice(0, 7) : 'N/A'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/35">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--loa-text-muted)]">
                      Commit en GitHub
                    </p>
                    <p className="text-[13.5px] font-mono font-semibold text-[var(--loa-text)] mt-1">
                      {updateInfo?.remoteCommit ? updateInfo.remoteCommit.slice(0, 7) : 'Sin verificar'}
                    </p>
                  </div>
                </div>

                {/* Detalle de la actualización / último commit */}
                {(updateInfo?.remoteMessage || updateInfo?.localMessage) && (
                  <div
                    className={`p-4 rounded-xl border space-y-1.5 ${
                      updateInfo.updateAvailable
                        ? 'border-amber-500/35 bg-amber-500/5'
                        : 'border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/25'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--loa-text-muted)]">
                        {updateInfo.updateAvailable
                          ? '¿Qué incluye esta actualización?'
                          : 'Último cambio instalado'}
                      </p>
                      {(updateInfo.compareUrl || updateInfo.commitUrl) && (
                        <a
                          href={updateInfo.compareUrl || updateInfo.commitUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[12px] font-medium text-[var(--loa-accent)] hover:underline"
                        >
                          Ver cambios en GitHub
                        </a>
                      )}
                    </div>
                    <p className="text-[13.5px] font-medium text-[var(--loa-text)] leading-snug">
                      {updateInfo.remoteMessage || updateInfo.localMessage}
                    </p>
                    {(updateInfo.remoteAuthor || updateInfo.remoteDate || updateInfo.localAuthor || updateInfo.localDate) && (
                      <p className="text-[11.5px] text-[var(--loa-text-muted)]">
                        {updateInfo.remoteAuthor || updateInfo.localAuthor}
                        {(updateInfo.remoteDate || updateInfo.localDate)
                          ? ` · ${new Date(updateInfo.remoteDate || updateInfo.localDate || '').toLocaleString('es-PE')}`
                          : ''}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Pestañas: Historial de cambios / Historial de backups */}
              <div className="loa-card overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[var(--loa-border)] flex flex-wrap items-center justify-between gap-2 bg-[var(--loa-surface-muted)]/25">
                  <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-[var(--loa-surface-muted)] border border-[var(--loa-border)]">
                    <button
                      type="button"
                      onClick={() => setBackupSubTab('changelog')}
                      className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer transition-colors ${
                        backupSubTab === 'changelog'
                          ? 'bg-[var(--loa-surface)] text-[var(--loa-text)] shadow-xs'
                          : 'text-[var(--loa-text-muted)] hover:text-[var(--loa-text)]'
                      }`}
                    >
                      Historial de cambios ({changelog.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBackupSubTab('backups')}
                      className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer transition-colors ${
                        backupSubTab === 'backups'
                          ? 'bg-[var(--loa-surface)] text-[var(--loa-text)] shadow-xs'
                          : 'text-[var(--loa-text-muted)] hover:text-[var(--loa-text)]'
                      }`}
                    >
                      Historial de backups ({backupLogs.length})
                    </button>
                  </div>
                </div>

                {backupSubTab === 'changelog' ? (
                  changelogLoading ? (
                    <div className="py-12 flex items-center justify-center">
                      <Loader2 size={20} className="animate-spin text-[var(--loa-text-muted)]" />
                    </div>
                  ) : changelog.length === 0 ? (
                    <div className="py-12 px-6 text-center text-[13px] text-[var(--loa-text-muted)]">
                      No hay commits disponibles para mostrar.
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--loa-border)]">
                      {changelog.map((c, idx) => (
                        <div
                          key={c.hash || idx}
                          className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--loa-surface-hover)]/40 transition-colors"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] font-mono text-[11px] font-semibold text-[var(--loa-text)]">
                                {c.shortHash}
                              </span>
                              {idx === 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[10px] font-semibold">
                                  Actual
                                </span>
                              )}
                              <p className="text-[13px] font-medium text-[var(--loa-text)] truncate">
                                {c.message}
                              </p>
                            </div>
                            <p className="text-[11.5px] text-[var(--loa-text-muted)]">
                              {c.author}
                              {c.date ? ` · ${new Date(c.date).toLocaleString('es-PE')}` : ''}
                            </p>
                          </div>
                          {c.url && (
                            <a
                              href={c.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[12px] font-medium text-[var(--loa-accent)] hover:underline shrink-0"
                            >
                              Ver commit
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )
                ) : backupLogs.length === 0 ? (
                  <div className="py-12 px-6 flex flex-col items-center text-center gap-2.5">
                    <div className="w-11 h-11 rounded-2xl bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text-muted)]">
                      <DatabaseBackup size={20} strokeWidth={1.65} />
                    </div>
                    <p className="text-[13.5px] font-medium text-[var(--loa-text)]">
                      Aún no tienes backups registrados
                    </p>
                    <p className="text-[12px] text-[var(--loa-text-muted)]">
                      Pulsa <strong>Exportar JSON</strong> arriba para crear tu primera copia de seguridad.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--loa-border)]">
                    {backupLogs.map((b) => (
                      <div
                        key={b.id}
                        className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--loa-surface-hover)]/40 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-[13.5px] font-medium text-[var(--loa-text)] truncate">
                              {b.filename}
                            </p>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                                b.type === 'RESTORE'
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                                  : 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                              }`}
                            >
                              {b.type}
                            </span>
                          </div>
                          <p className="text-[11.5px] text-[var(--loa-text-muted)] mt-0.5">
                            {(b.sizeBytes / 1024).toFixed(1)} KB · {b.createdBy} ·{' '}
                            {new Date(b.createdAt).toLocaleString('es-PE')}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteBackup(b.id, b.filename)}
                          className="p-2 rounded-xl text-[var(--loa-text-muted)] hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer shrink-0 transition-colors"
                          title="Eliminar backup"
                          aria-label={`Eliminar ${b.filename}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* MODAL: CREAR / EDITAR USUARIO COMPLETO (3 SECCIONES) */}
      <UserFormModal
        open={userModal}
        editingUser={editingUser}
        tenant={tenant}
        roles={roles}
        onClose={() => {
          setUserModal(false);
          setEditingUser(null);
        }}
        onSubmit={handleSaveUserPayload}
      />

      {/* MODAL: CREAR / EDITAR ROL RBAC (rediseñado) */}
      <RoleFormModal
        open={roleModal}
        editingRole={editingRole}
        catalog={catalog}
        onClose={() => setRoleModal(false)}
        onSubmit={handleSaveRolePayload}
      />

      {/* MODAL: CONEXIÓN API */}
      {apiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/35 backdrop-blur-[2px]">
          <div className="loa-popover w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden animate-sleek-in">
            <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-3 border-b border-[var(--loa-border)] flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-[15.5px] sm:text-[16px] font-semibold text-[var(--loa-text)] truncate">
                {editingApiId ? 'Editar conexión API' : 'Nueva conexión API'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setApiModal(false);
                  setEditingApiId(null);
                }}
                className="p-1 text-[var(--loa-text-muted)] cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveApi} autoComplete="off" className="p-4 sm:p-6 space-y-3.5 overflow-y-auto min-h-0">
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[var(--loa-text-secondary)]">Nombre</label>
                <input
                  required
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  placeholder="Ej. Octuvia Principal"
                  className={inputCls}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[var(--loa-text-secondary)]">Proveedor</label>
                <CustomSelect
                  value={cProvider}
                  onChange={(val) => {
                    setCProvider(val);
                    if (val === 'Octuvia' && (!cUrl || cUrl.includes('facturalo.pe') || cUrl.includes('googleapis.com'))) {
                      setCUrl('https://api.octuvia.com/v1');
                    } else if (val === 'Facturalo.pe' && (!cUrl || cUrl.includes('octuvia.com') || cUrl.includes('googleapis.com'))) {
                      setCUrl('https://api.facturalo.pe/api/v3');
                    } else if (val === 'Google Maps') {
                      setCUrl('https://maps.googleapis.com');
                    } else if (val === 'MikroTik') {
                      setCUrl('192.168.88.1:8728');
                    } else if (val === 'SmartOLT') {
                      setCUrl('https://tu-subdominio.smartolt.com/api');
                    }
                  }}
                  options={[
                    { value: 'Octuvia', label: 'Octuvia (WhatsApp / IG / Messenger / TikTok)' },
                    { value: 'Facturalo.pe', label: 'Facturalo.pe (RENIEC / SUNAT)' },
                    { value: 'Google Maps', label: 'Google Maps (Mapas, Places y Geocoding)' },
                    { value: 'MikroTik', label: 'MikroTik (RouterOS API)' },
                    { value: 'SmartOLT', label: 'SmartOLT (OLT / GPON)' },
                    { value: 'WhatsApp API', label: 'WhatsApp API' },
                    { value: 'Stripe', label: 'Stripe' },
                    { value: 'SMTP', label: 'SMTP / Correo' },
                    { value: 'Webhook', label: 'Webhook externo' },
                    { value: 'Otro', label: 'Otro' },
                  ]}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[var(--loa-text-secondary)]">URL Base</label>
                <input
                  value={cUrl}
                  onChange={(e) => setCUrl(e.target.value)}
                  placeholder={cProvider === 'Octuvia' ? 'https://api.octuvia.com/v1' : 'https://api.facturalo.pe/api/v3'}
                  className={inputCls}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[var(--loa-text-secondary)]">
                  API Key / Token {editingApiId ? '(dejar vacío para conservar actual)' : ''}
                </label>
                <input
                  type="password"
                  value={cKey}
                  onChange={(e) => setCKey(e.target.value)}
                  autoComplete="new-password"
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-form-type="other"
                  placeholder={cProvider === 'Octuvia' ? 'octuvia_live_...' : 'API Key / Token'}
                  className={inputCls}
                />
              </div>
              {cProvider === 'Octuvia' && (
                <>
                  <div className="space-y-1">
                    <label className="text-[12px] font-medium text-[var(--loa-text-secondary)]">
                      Webhook Signing Secret (whsec_...) {editingApiId ? '(dejar vacío para conservar actual)' : ''}
                    </label>
                    <input
                      type="password"
                      value={cWebhookSecret}
                      onChange={(e) => setCWebhookSecret(e.target.value)}
                      autoComplete="new-password"
                      data-lpignore="true"
                      data-1p-ignore="true"
                      data-form-type="other"
                      placeholder="whsec_..."
                      className={inputCls}
                    />
                    <p className="text-[11px] text-[var(--loa-text-muted)]">
                      Se usa para verificar la firma HMAC-SHA256 (<code className="font-mono">X-Octuvia-Signature</code>).
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-medium text-[var(--loa-text-secondary)]">Webhook URL (pegar en Octuvia)</span>
                      <button
                        type="button"
                        onClick={() => handleCopyWebhook(getOctuviaWebhookUrl(), 'modal-wh')}
                        className="text-[11.5px] font-medium text-[var(--loa-accent)] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        {copiedWebhookId === 'modal-wh' ? <Check size={12} /> : <Copy size={12} />}
                        {copiedWebhookId === 'modal-wh' ? 'Copiada' : 'Copiar'}
                      </button>
                    </div>
                    <p className="text-[11.5px] font-mono text-[var(--loa-text)] break-all">
                      {getOctuviaWebhookUrl() || 'Se generará según el slug del tenant'}
                    </p>
                  </div>
                </>
              )}
              {draftTestStatus && (
                <div
                  className={`px-3 py-2 rounded-xl text-[12px] flex items-center gap-1.5 ${
                    draftTestStatus.ok
                      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {draftTestStatus.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                  <span>{draftTestStatus.text}</span>
                </div>
              )}
              <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
                <button
                  type="button"
                  onClick={handleTestDraftApi}
                  disabled={testingDraftApi}
                  className="w-full sm:w-auto justify-center px-3.5 py-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text)] flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {testingDraftApi ? <Loader2 size={14} className="animate-spin" /> : <Activity size={14} />}
                  Probar conexión
                </button>
                <div className="flex flex-col-reverse sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setApiModal(false);
                      setEditingApiId(null);
                    }}
                    className="w-full sm:w-auto justify-center px-4 py-2 rounded-xl border border-[var(--loa-border)] text-[13px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingApi}
                    className={`w-full sm:w-auto justify-center ${primaryBtn.className}`}
                    style={primaryBtn.style}
                  >
                    {savingApi ? 'Guardando...' : editingApiId ? 'Guardar cambios' : 'Guardar conexión'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: WEBHOOKS DE OCTUVIA */}
      {octuviaWhModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/35 backdrop-blur-[2px]">
          <div className="loa-popover w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden animate-sleek-in">
            <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-3 border-b border-[var(--loa-border)] flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-[15.5px] sm:text-[16px] font-semibold text-[var(--loa-text)] truncate flex items-center gap-2">
                <Webhook size={16} className="text-violet-500" />
                Webhooks de Octuvia
              </h3>
              <button
                type="button"
                onClick={() => setOctuviaWhModal(false)}
                className="p-1 text-[var(--loa-text-muted)] cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 sm:p-6 space-y-4 overflow-y-auto min-h-0">
              <div className="p-3 rounded-xl bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-medium text-[var(--loa-text-secondary)]">URL receptora de este tenant</span>
                  <button
                    type="button"
                    onClick={() => handleCopyWebhook(getOctuviaWebhookUrl(), 'wh-modal-url')}
                    className="text-[11.5px] font-medium text-[var(--loa-accent)] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {copiedWebhookId === 'wh-modal-url' ? <Check size={12} /> : <Copy size={12} />}
                    {copiedWebhookId === 'wh-modal-url' ? 'Copiada' : 'Copiar URL'}
                  </button>
                </div>
                <p className="text-[12px] font-mono text-[var(--loa-text)] break-all">{getOctuviaWebhookUrl()}</p>
              </div>

              {createdWhSecret && (
                <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-500/30 space-y-1">
                  <p className="text-[11.5px] font-semibold text-amber-700 dark:text-amber-300">
                    Webhook Secret generado (guárdalo ahora):
                  </p>
                  <p className="text-[12px] font-mono break-all text-[var(--loa-text)]">{createdWhSecret}</p>
                </div>
              )}

              <form onSubmit={handleRegisterOctuviaWebhook} className="space-y-2.5 pt-2 border-t border-[var(--loa-border)]">
                <p className="text-[12.5px] font-semibold text-[var(--loa-text)]">Registrar endpoint en Octuvia</p>
                <input
                  value={newWhDesc}
                  onChange={(e) => setNewWhDesc(e.target.value)}
                  placeholder="Descripción (ej. SISTEMA LOA)"
                  className={inputCls}
                />
                <input
                  value={newWhEvents}
                  onChange={(e) => setNewWhEvents(e.target.value)}
                  placeholder="message.*,account.*,whatsapp.*"
                  className={inputCls}
                />
                <button type="submit" className={`w-full justify-center ${primaryBtn.className}`} style={primaryBtn.style}>
                  <Plus size={14} />
                  Crear webhook en Octuvia
                </button>
              </form>

              <div className="space-y-2 pt-2 border-t border-[var(--loa-border)]">
                <p className="text-[12.5px] font-semibold text-[var(--loa-text)]">Endpoints registrados</p>
                {loadingOctuviaWh ? (
                  <div className="py-6 flex justify-center">
                    <Loader2 size={18} className="animate-spin text-[var(--loa-text-muted)]" />
                  </div>
                ) : octuviaWhList.length === 0 ? (
                  <p className="text-[12.5px] text-[var(--loa-text-muted)] py-3 text-center">
                    No hay webhooks registrados aún.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {octuviaWhList.map((ep: any) => (
                      <div key={ep.id} className="p-3 rounded-xl border border-[var(--loa-border)] space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-[var(--loa-text)] truncate">{ep.description || ep.url}</p>
                            <p className="text-[11px] font-mono text-[var(--loa-text-muted)] truncate">{ep.url}</p>
                          </div>
                          <span className={getBadgeClasses(ep.status === 'enabled' ? 'mint' : 'neutral')}>
                            {ep.status || 'enabled'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/octuvia/webhook-endpoints/${encodeURIComponent(ep.id)}/test`, { method: 'POST' }).catch(() => {});
                              showToast('Webhook de prueba enviado', 'success');
                            }}
                            className="px-2.5 py-1 rounded-lg border border-[var(--loa-border)] text-[11.5px] flex items-center gap-1 cursor-pointer"
                          >
                            <Play size={11} />
                            Probar
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const r = await apiRequest<any>(`/octuvia/webhook-endpoints/${encodeURIComponent(ep.id)}/rotate-secret`, { method: 'POST' }).catch(() => null);
                              const sec = r?.secret || r?.signing_secret || r?.data?.secret || '';
                              if (sec) setCreatedWhSecret(sec);
                              showToast('Secreto rotado', 'info');
                            }}
                            className="px-2.5 py-1 rounded-lg border border-[var(--loa-border)] text-[11.5px] flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCw size={11} />
                            Rotar secreto
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/octuvia/webhook-endpoints/${encodeURIComponent(ep.id)}`, { method: 'DELETE' }).catch(() => {});
                              showToast('Webhook eliminado', 'success');
                              await openOctuviaWebhooksModal();
                            }}
                            className="px-2.5 py-1 rounded-lg text-[11.5px] text-rose-600 hover:bg-rose-500/10 flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 size={11} />
                            Eliminar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* MODAL: PROGRESO DE ACTUALIZACIÓN */}
      {updateModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/45 backdrop-blur-sm">
          <div className="loa-popover w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden animate-sleek-in p-5 sm:p-6 space-y-5">
            {/* Header con spinner moderno */}
            <div className="flex flex-col items-center text-center space-y-3">
              {updateError ? (
                <div className="w-16 h-16 rounded-full bg-rose-500/12 border border-rose-500/30 flex items-center justify-center text-rose-500">
                  <AlertCircle size={30} />
                </div>
              ) : updateStage >= 5 ? (
                <div className="w-16 h-16 rounded-full bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-500">
                  <CheckCircle2 size={30} />
                </div>
              ) : (
                <div className="relative w-16 h-16 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-4 border-[var(--loa-border)]" />
                  <div
                    className="absolute inset-0 rounded-full border-4 border-transparent animate-spin"
                    style={{ borderTopColor: 'var(--loa-accent)', borderRightColor: 'var(--loa-accent)' }}
                  />
                  <RefreshCw size={22} className="text-[var(--loa-accent)] animate-pulse" />
                </div>
              )}

              <div className="space-y-1">
                <h3 className="text-[16.5px] font-semibold text-[var(--loa-text)]">
                  {updateError
                    ? 'Error al actualizar'
                    : updateStage >= 5
                      ? '¡Actualización completada!'
                      : 'Actualizando sistema...'}
                </h3>
                <p className="text-[12.5px] text-[var(--loa-text-muted)]">
                  {updateError
                    ? updateError
                    : updateStage >= 5
                      ? `${updateDoneMsg || 'Cambios aplicados.'} Recargando en unos segundos...`
                      : UPDATE_STEPS[Math.min(updateStage, UPDATE_STEPS.length - 1)]?.label}
                </p>
              </div>
            </div>

            {/* Barra de progreso */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11.5px] font-medium text-[var(--loa-text-muted)]">
                <span>Progreso</span>
                <span className="font-mono text-[var(--loa-text)]">
                  {updateError
                    ? `${Math.min(95, (updateStage + 1) * 18)}%`
                    : updateStage >= 5
                      ? '100%'
                      : `${Math.min(92, (updateStage + 1) * 18)}%`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--loa-surface-muted)] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ease-out ${
                    updateError
                      ? 'bg-rose-500'
                      : updateStage >= 5
                        ? 'bg-emerald-500'
                        : 'bg-[var(--loa-accent)]'
                  }`}
                  style={{
                    width: updateStage >= 5 ? '100%' : `${Math.min(92, (updateStage + 1) * 18)}%`,
                  }}
                />
              </div>
            </div>

            {/* Lista de pasos */}
            <div className="space-y-2">
              {UPDATE_STEPS.map((st, idx) => {
                const done = updateStage > idx || updateStage >= 5;
                const active = !updateError && updateStage === idx && updateStage < 5;
                const failed = Boolean(updateError) && updateStage === idx;
                return (
                  <div
                    key={st.label}
                    className={`px-3 py-2.5 rounded-xl border flex items-center gap-3 transition-colors ${
                      active
                        ? 'border-[var(--loa-accent)]/40 bg-[var(--loa-accent-soft)]/35'
                        : done
                          ? 'border-emerald-500/20 bg-emerald-500/5'
                          : failed
                            ? 'border-rose-500/30 bg-rose-500/8'
                            : 'border-[var(--loa-border)] bg-[var(--loa-surface)] opacity-60'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                    ) : active ? (
                      <Loader2 size={16} className="text-[var(--loa-accent)] animate-spin shrink-0" />
                    ) : failed ? (
                      <AlertCircle size={16} className="text-rose-500 shrink-0" />
                    ) : (
                      <span className="w-4 h-4 rounded-full border-2 border-[var(--loa-border-strong)] shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-medium text-[var(--loa-text)] truncate">{st.label}</p>
                      <p className="text-[11px] text-[var(--loa-text-muted)] truncate">{st.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {updateError && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setUpdateModalOpen(false)}
                  className={primaryBtn.className}
                  style={primaryBtn.style}
                >
                  Cerrar
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

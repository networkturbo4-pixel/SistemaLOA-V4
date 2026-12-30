import { useEffect, useState, useCallback, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Plus,
  Search,
  Loader2,
  Pencil,
  Trash2,
  X,
  Users,
  ReceiptText,
  FileSignature,
  Globe,
  UserPlus,
  Save,
  CalendarClock,
  Check,
  Sparkles,
  FileCheck2,
  MapPin,
} from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import {
  DEFAULT_CONTRACT_CONFIG,
  DEFAULT_RECEIPT_CONFIG,
  type ClientItem,
  type ContractConfig,
  type ContractStyleId,
  type FacturaloLookupResult,
  type InstallationActItem,
  type ReceiptConfig,
  type ReceiptStyleId,
  type ServiceItem,
  type User,
  type WorkspaceSettings,
} from '../types';
import { CustomSelect } from '../components/CustomSelect';
import { MobileCollapsibleCard } from '../components/MobileCollapsibleCard';
import { TableSelectionBar } from '../components/TableSelectionBar';
import { ClientDocumentsModal, type ClientDocTab } from '../components/ClientDocumentsModal';
import { MapLocationPickerModal } from '../components/MapLocationPickerModal';
import { DatePicker } from '../components/DatePicker';
import { GlobalCheckbox } from '../components/GlobalCheckbox';
import { ColorPicker } from '../components/ColorPicker';
import {
  InstallationActForm,
  createEmptyInstallationAct,
} from '../components/InstallationActForm';
import {
  CONTRACT_STYLES,
  ContractPreview,
  RECEIPT_STYLES,
  ReceiptPreview,
} from '../components/DocumentTemplates';

type ClientsTab = 'list' | 'receipt-builder' | 'contract-builder';
type ModalColTab = 'client' | 'act' | 'contract';

interface ClientFormState {
  clientType: 'Persona Natural' | 'Empresa';
  status: 'Activo' | 'Prospecto' | 'Suspendido' | 'Inactivo';
  name: string;
  docType: 'DNI' | 'RUC' | 'CE' | 'Pasaporte';
  docNumber: string;
  email: string;
  phonePrimary: string;
  phoneSecondary: string;
  city: string;
  neighborhood: string;
  address: string;
  reference: string;
  serviceId: string;
  autoReceiptEnabled: boolean;
  autoReceiptIssueDate: string;
  autoReceiptDueDays: string;
  contractStyle: ContractStyleId;
  receiptStyle: ReceiptStyleId;
}

const EMPTY_CLIENT_FORM: ClientFormState = {
  clientType: 'Persona Natural',
  status: 'Activo',
  name: '',
  docType: 'DNI',
  docNumber: '',
  email: '',
  phonePrimary: '',
  phoneSecondary: '',
  city: '',
  neighborhood: '',
  address: '',
  reference: '',
  serviceId: '',
  autoReceiptEnabled: true,
  autoReceiptIssueDate: new Date().toISOString().slice(0, 10),
  autoReceiptDueDays: '10',
  contractStyle: 'minimal',
  receiptStyle: 'minimal',
};

interface ClientsPageProps {
  settings: WorkspaceSettings | null;
  onSaveSettings: (patch: Partial<WorkspaceSettings>) => Promise<void>;
}

export function ClientsPage({ settings, onSaveSettings }: ClientsPageProps) {
  const { design, showToast, confirmAction, getButtonClasses, getBadgeClasses } = useDesign();
  const { user, hasPermission } = useAuth();
  const canCreate = hasPermission('clientes.crear');
  const canEdit = hasPermission('clientes.editar');
  const canDelete = hasPermission('clientes.eliminar');

  const [tab, setTab] = useState<ClientsTab>('list');
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [docModalClient, setDocModalClient] = useState<ClientItem | null>(null);
  const [docModalTab, setDocModalTab] = useState<ClientDocTab>('receipt');
  const [mapPickerOpen, setMapPickerOpen] = useState(false);

  const openClientDoc = (client: ClientItem, docTab: ClientDocTab) => {
    setDocModalClient(client);
    setDocModalTab(docTab);
  };

  // Receipt & Contract Builder configs
  const [receiptCfg, setReceiptCfg] = useState<ReceiptConfig>({
    ...DEFAULT_RECEIPT_CONFIG,
    ...(settings?.receiptConfig || {}),
  });
  const [contractCfg, setContractCfg] = useState<ContractConfig>({
    ...DEFAULT_CONTRACT_CONFIG,
    ...(settings?.contractConfig || {}),
  });
  const [newClause, setNewClause] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  // Super Modal 95vh state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalColTab, setModalColTab] = useState<ModalColTab>('client');
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [entryMode, setEntryMode] = useState<'online' | 'manual'>('online');
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [form, setForm] = useState<ClientFormState>(EMPTY_CLIENT_FORM);
  const [actForm, setActForm] = useState<Omit<InstallationActItem, 'id'>>(createEmptyInstallationAct());
  const [savingClient, setSavingClient] = useState(false);

  const primaryBtn = getButtonClasses();
  const inputCls =
    'w-full px-3 py-2 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13px] text-[var(--loa-text)] transition-colors';
  const labelCls = 'block text-[11.5px] font-medium text-[var(--loa-text-secondary)] mb-1';

  useEffect(() => {
    if (settings?.receiptConfig) {
      setReceiptCfg({ ...DEFAULT_RECEIPT_CONFIG, ...settings.receiptConfig });
    }
    if (settings?.contractConfig) {
      setContractCfg({ ...DEFAULT_CONTRACT_CONFIG, ...settings.contractConfig });
    }
  }, [settings?.receiptConfig, settings?.contractConfig]);

  const loadLookups = useCallback(async () => {
    const [svcRes, usrRes] = await Promise.all([
      apiRequest<{ services: ServiceItem[] }>('/services').catch(() => ({ services: [] })),
      apiRequest<{ users: User[] }>('/users').catch(() => ({ users: [] })),
    ]);
    setServices(svcRes.services || []);
    setUsers(usrRes.users || []);
  }, []);

  const fetchClients = useCallback(async (q: string, st: string, initial = false) => {
    if (initial) setLoading(true);
    else setSearching(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (st && st !== 'Todos') params.set('status', st);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await apiRequest<{ clients: ClientItem[] }>(`/clients${qs}`);
      setClients(res.clients || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cargar clientes', 'error');
    } finally {
      setLoading(false);
      setSearching(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchClients('', 'Todos', true);
    loadLookups();
  }, [fetchClients, loadLookups]);

  useEffect(() => {
    if (loading || tab !== 'list') return;
    const t = setTimeout(() => {
      setSelectedIds([]);
      fetchClients(search, statusFilter, false);
    }, 280);
    return () => clearTimeout(t);
  }, [search, statusFilter, loading, tab, fetchClients]);

  const allSelected = clients.length > 0 && selectedIds.length === clients.length;
  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const toggleSelectAll = () =>
    setSelectedIds((prev) => (prev.length === clients.length ? [] : clients.map((c) => c.id)));

  const handleBulkDeleteClients = () => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    confirmAction({
      title: count === 1 ? 'Eliminar cliente' : `Eliminar ${count} clientes`,
      description:
        count === 1
          ? '¿Seguro que deseas eliminar el cliente seleccionado?'
          : `¿Seguro que deseas eliminar los ${count} clientes seleccionados?`,
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        try {
          await apiRequest('/clients/bulk-delete', {
            method: 'POST',
            body: JSON.stringify({ ids: selectedIds }),
          });
          showToast(count === 1 ? 'Cliente eliminado' : `${count} clientes eliminados`, 'success');
          setSelectedIds([]);
          await fetchClients(search, statusFilter, false);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'No se pudo eliminar', 'error');
        }
      },
    });
  };

  const handleEditSelectedClient = () => {
    if (selectedIds.length !== 1) return;
    const client = clients.find((c) => c.id === selectedIds[0]);
    if (client) openEditModal(client);
  };

  const syncActWithClient = (nextClient: ClientFormState) => {
    const svc = services.find((s) => s.id === nextClient.serviceId);
    setActForm((prev) => ({
      ...prev,
      clientName: nextClient.name,
      clientDoc: nextClient.docNumber,
      installAddress: prev.installAddress || nextClient.address,
      district: prev.district || nextClient.neighborhood,
      reference: prev.reference || nextClient.reference,
      whatsappPrimary: prev.whatsappPrimary || nextClient.phonePrimary,
      phoneAlt: prev.phoneAlt || nextClient.phoneSecondary,
      clientSignerName: nextClient.name,
      serviceId: nextClient.serviceId || prev.serviceId,
      speedDl: svc ? String(svc.downloadSpeed || '') : prev.speedDl,
      speedUl: svc ? String(svc.uploadSpeed || '') : prev.speedUl,
    }));
  };

  const updateFormField = <K extends keyof ClientFormState>(key: K, value: ClientFormState[K]) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (
        ['name', 'docNumber', 'address', 'neighborhood', 'phonePrimary', 'phoneSecondary', 'reference', 'serviceId'].includes(
          key,
        )
      ) {
        const svc = key === 'serviceId' ? services.find((s) => s.id === value) : undefined;
        setActForm((act) => ({
          ...act,
          ...(key === 'name' ? { clientName: String(value), clientSignerName: String(value) } : {}),
          ...(key === 'docNumber' ? { clientDoc: String(value) } : {}),
          ...(key === 'address' ? { installAddress: String(value) } : {}),
          ...(key === 'neighborhood' ? { district: String(value) } : {}),
          ...(key === 'phonePrimary' ? { whatsappPrimary: String(value) } : {}),
          ...(key === 'phoneSecondary' ? { phoneAlt: String(value) } : {}),
          ...(key === 'reference' ? { reference: String(value) } : {}),
          ...(key === 'serviceId'
            ? {
                serviceId: String(value),
                speedDl: svc ? String(svc.downloadSpeed || '') : act.speedDl,
                speedUl: svc ? String(svc.uploadSpeed || '') : act.speedUl,
              }
            : {}),
        }));
      }
      return next;
    });
  };

  const openCreateModal = () => {
    setEditingClientId(null);
    setEntryMode('online');
    setLookupQuery('');
    setForm({
      ...EMPTY_CLIENT_FORM,
      contractStyle: contractCfg.style,
      receiptStyle: receiptCfg.style,
    });
    setActForm(createEmptyInstallationAct());
    setModalColTab('client');
    setModalOpen(true);
  };

  const openEditModal = (c: ClientItem) => {
    setEditingClientId(c.id);
    setEntryMode('manual');
    setLookupQuery(c.docNumber || '');
    const nextForm: ClientFormState = {
      clientType: c.clientType,
      status: c.status,
      name: c.name,
      docType: c.docType,
      docNumber: c.docNumber || '',
      email: c.email || '',
      phonePrimary: c.phonePrimary || '',
      phoneSecondary: c.phoneSecondary || '',
      city: c.city || '',
      neighborhood: c.neighborhood || '',
      address: c.address || '',
      reference: c.reference || '',
      serviceId: c.serviceId || '',
      autoReceiptEnabled: Boolean(c.autoReceiptEnabled),
      autoReceiptIssueDate: c.autoReceiptIssueDate
        ? String(c.autoReceiptIssueDate).slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      autoReceiptDueDays: String(c.autoReceiptDueDays ?? 10),
      contractStyle: (c.contractStyle || contractCfg.style) as ContractStyleId,
      receiptStyle: (c.receiptStyle || receiptCfg.style) as ReceiptStyleId,
    };
    const existingContractData =
      c.contractData && typeof c.contractData === 'object' ? (c.contractData as Record<string, any>) : {};
    const savedGpsCoords = typeof existingContractData.gpsCoords === 'string' ? existingContractData.gpsCoords : '';
    setForm(nextForm);
    setActForm({
      ...createEmptyInstallationAct(),
      clientId: c.id,
      gpsCoords: savedGpsCoords,
    });
    syncActWithClient(nextForm);
    setModalColTab('client');
    setModalOpen(true);

    // Si el cliente aún no tiene gpsCoords en contractData, intentar cargarlo de su última acta
    if (!savedGpsCoords) {
      apiRequest<{ client?: { installationActs?: { gpsCoords?: string }[] } }>(`/clients/${c.id}`)
        .then((res) => {
          const latestGps = res.client?.installationActs?.[0]?.gpsCoords || '';
          if (latestGps) {
            setActForm((prev) => (prev.clientId === c.id && !prev.gpsCoords ? { ...prev, gpsCoords: latestGps } : prev));
          }
        })
        .catch(() => {});
    }
  };

  const handleFacturaloLookup = async () => {
    const raw = (lookupQuery || form.docNumber).replace(/\D/g, '');
    if (raw.length !== 8 && raw.length !== 11) {
      showToast('Ingresa un DNI de 8 dígitos o RUC de 11 dígitos para buscar en Facturalo.pe.', 'warning');
      return;
    }
    setLookingUp(true);
    try {
      const res = await apiRequest<FacturaloLookupResult>(`/facturalo/lookup?doc=${raw}`);
      const next: ClientFormState = {
        ...form,
        clientType: res.clientType,
        docType: res.docType,
        docNumber: res.docNumber,
        name: res.name || form.name,
        city: res.city || form.city,
        neighborhood: res.neighborhood || res.district || form.neighborhood,
        address: res.address || res.fullAddress || form.address,
      };
      setForm(next);
      syncActWithClient(next);
      showToast(`${res.docType} consultado correctamente (incluyendo dirección).`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error consultando Facturalo.pe', 'error');
    } finally {
      setLookingUp(false);
    }
  };

  const handleSaveSuperModal = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setModalColTab('client');
      showToast('Ingresa el nombre del cliente.', 'warning');
      return;
    }
    setSavingClient(true);
    try {
      const currentClient = editingClientId ? clients.find((c) => c.id === editingClientId) : null;
      const existingContractData =
        currentClient?.contractData && typeof currentClient.contractData === 'object'
          ? (currentClient.contractData as Record<string, any>)
          : {};
      const payload = {
        ...form,
        serviceId: form.serviceId || null,
        autoReceiptDueDays: Number(form.autoReceiptDueDays) || 10,
        contractData: {
          ...existingContractData,
          gpsCoords: actForm.gpsCoords || '',
        },
      };
      let savedClient: ClientItem;
      if (editingClientId) {
        const res = await apiRequest<{ client: ClientItem }>(`/clients/${editingClientId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        savedClient = res.client;
      } else {
        const res = await apiRequest<{ client: ClientItem }>('/clients', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        savedClient = res.client;
      }

      // Si es nuevo cliente o el usuario llenó datos relevantes en el Acta de Instalación, la guardamos también
      const hasActData =
        !editingClientId ||
        actForm.gpsCoords ||
        actForm.napBox ||
        actForm.nodeCluster ||
        actForm.wifiSsid ||
        actForm.powerDbm ||
        actForm.notes ||
        actForm.clientSignature ||
        actForm.techSignature ||
        (actForm.equipments?.length ?? 0) > 0 ||
        (actForm.materials?.length ?? 0) > 0;

      if (hasActData && savedClient?.id) {
        await apiRequest('/installations', {
          method: 'POST',
          body: JSON.stringify({
            ...actForm,
            clientId: savedClient.id,
            clientName: actForm.clientName || savedClient.name,
            clientDoc: actForm.clientDoc || savedClient.docNumber,
            installAddress: actForm.installAddress || savedClient.address,
            district: actForm.district || savedClient.neighborhood,
            whatsappPrimary: actForm.whatsappPrimary || savedClient.phonePrimary,
            serviceId: actForm.serviceId || savedClient.serviceId || null,
          }),
        }).catch(() => {
          // No bloquear el guardado del cliente si el acta no tiene permiso
        });
      }

      showToast(
        editingClientId
          ? 'Cliente actualizado correctamente'
          : 'Cliente, acta de instalación y contrato registrados',
        'success',
      );
      setModalOpen(false);
      await fetchClients(search, statusFilter, false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar cliente', 'error');
    } finally {
      setSavingClient(false);
    }
  };

  const handleDeleteClient = (c: ClientItem) => {
    confirmAction({
      title: 'Eliminar cliente',
      description: `¿Seguro que deseas eliminar a "${c.name}"?`,
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        try {
          await apiRequest(`/clients/${c.id}`, { method: 'DELETE' });
          showToast('Cliente eliminado', 'success');
          await fetchClients(search, statusFilter, false);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'No se pudo eliminar', 'error');
        }
      },
    });
  };

  const handleSaveReceiptBuilder = async () => {
    setSavingConfig(true);
    try {
      await onSaveSettings({ receiptConfig: receiptCfg });
      showToast('Diseño de recibo guardado', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar recibo', 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveContractBuilder = async () => {
    setSavingConfig(true);
    try {
      await onSaveSettings({ contractConfig: contractCfg });
      showToast('Diseño de contrato guardado', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar contrato', 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  const selectedService = services.find((s) => s.id === form.serviceId) || null;
  const statusTone = (status: string): 'mint' | 'peach' | 'accent' | 'neutral' => {
    if (status === 'Activo') return 'mint';
    if (status === 'Prospecto') return 'accent';
    if (status === 'Suspendido') return 'peach';
    return 'neutral';
  };

  const isCardsTable = design.tableStyle === 'cards';
  const isFloating = design.tableStyle === 'floating';
  const isBordered = design.tableStyle === 'bordered';
  const isStriped = design.tableStyle === 'striped';
  const isCompact = design.tableStyle === 'compact';

  return (
    <div className="space-y-4">
      {/* Barra de pestañas horizontal deslizable en móvil */}
      <div className="flex items-center gap-2 flex-nowrap overflow-x-auto no-scrollbar lg:flex-wrap pb-1">
        {(
          [
            { key: 'list', label: 'Clientes', icon: Users },
            { key: 'receipt-builder', label: 'Constructor de Recibos', icon: ReceiptText },
            { key: 'contract-builder', label: 'Constructor de Contratos', icon: FileSignature },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              onClick={() => setTab(item.key)}
              className={`shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-medium transition-all cursor-pointer border ${
                active
                  ? 'bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] border-transparent shadow-sm'
                  : 'bg-[var(--loa-surface)] text-[var(--loa-text-secondary)] border-[var(--loa-border)] hover:text-[var(--loa-text)]'
              }`}
            >
              <Icon size={15} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: LISTA DE CLIENTES */}
      {tab === 'list' && (
        <div className="loa-card overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[var(--loa-border)] flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
            <div className="relative flex-1 min-w-0">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)] pointer-events-none"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cliente por nombre, DNI/RUC, correo, teléfono..."
                className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-[var(--loa-surface-muted)]/60 border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13.5px] text-[var(--loa-text)] transition-colors"
              />
              {searching && (
                <Loader2
                  size={15}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-[var(--loa-text-muted)]"
                />
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              <div className="flex-1 min-w-0 sm:w-[175px]">
                <CustomSelect
                  value={statusFilter}
                  onChange={setStatusFilter}
                  searchPlaceholder="Buscar estado..."
                  options={[
                    { value: 'Todos', label: 'Todos los estados' },
                    { value: 'Activo', label: 'Activo' },
                    { value: 'Prospecto', label: 'Prospecto' },
                    { value: 'Suspendido', label: 'Suspendido' },
                    { value: 'Inactivo', label: 'Inactivo' },
                  ]}
                />
              </div>

              {canCreate && (
                <button
                  onClick={openCreateModal}
                  className={`shrink-0 whitespace-nowrap ${primaryBtn.className}`}
                  style={primaryBtn.style}
                >
                  <Plus size={15} />
                  Nuevo cliente
                </button>
              )}
            </div>
          </div>

          <TableSelectionBar
            selectedCount={selectedIds.length}
            totalCount={clients.length}
            allSelected={allSelected}
            onToggleAll={toggleSelectAll}
            onClear={() => setSelectedIds([])}
            onEdit={handleEditSelectedClient}
            onDelete={handleBulkDeleteClients}
            canEdit={canEdit}
            canDelete={canDelete}
          />

          {loading ? (
            <div className="py-16 flex items-center justify-center">
              <Loader2 size={24} className="animate-spin text-[var(--loa-text-muted)]" />
            </div>
          ) : clients.length === 0 ? (
            <div className="py-16 px-6 flex flex-col items-center text-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text-muted)]">
                <Users size={22} strokeWidth={1.6} />
              </div>
              <p className="text-[14.5px] font-medium text-[var(--loa-text)]">
                {search || statusFilter !== 'Todos'
                  ? 'Sin clientes que coincidan'
                  : 'Aún no hay clientes registrados'}
              </p>
              <p className="text-[12.5px] text-[var(--loa-text-muted)] max-w-sm">
                Crea tu primer cliente con autocompletado de Facturalo.pe, acta de instalación y contrato en un solo paso.
              </p>
              {canCreate && !search && statusFilter === 'Todos' && (
                <button onClick={openCreateModal} className={primaryBtn.className} style={primaryBtn.style}>
                  <Plus size={15} />
                  Crear primer cliente
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Móvil: cards colapsables para TODOS los estilos de tabla */}
              <div className="md:hidden p-3 space-y-2.5">
                {clients.map((c) => (
                  <MobileCollapsibleCard
                    key={c.id}
                    selected={selectedIds.includes(c.id)}
                    leading={
                      <GlobalCheckbox
                        checked={selectedIds.includes(c.id)}
                        onChange={() => toggleSelect(c.id)}
                      />
                    }
                    header={
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-semibold text-[var(--loa-text)] truncate">
                          {c.name}
                        </div>
                        <p className="text-[11.5px] text-[var(--loa-text-muted)] font-mono truncate mt-0.5">
                          {c.docType}: {c.docNumber || '—'} · {c.clientType}
                        </p>
                      </div>
                    }
                    badge={<span className={getBadgeClasses(statusTone(c.status))}>{c.status}</span>}
                  >
                    <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
                      <div>
                        <span className="text-[var(--loa-text-muted)] block">Contacto</span>
                        <span className="font-medium text-[var(--loa-text)] truncate block">
                          {c.phonePrimary || c.email || '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--loa-text-muted)] block">Recibo Auto</span>
                        <span className="font-medium text-[var(--loa-text)]">
                          {c.autoReceiptEnabled ? `Activo · ${c.autoReceiptDueDays}d` : 'Manual'}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-[var(--loa-text-muted)] block">Servicio</span>
                        <span className="font-medium text-[var(--loa-text)]">
                          {c.service ? `${c.service.name} (${c.service.downloadSpeed}/${c.service.uploadSpeed} Mbps)` : 'Sin servicio'}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-[var(--loa-text-muted)] block">Ubicación</span>
                        <span className="font-medium text-[var(--loa-text)]">
                          {c.address || c.city || 'Sin dirección'} {c.neighborhood ? `· ${c.neighborhood}` : ''}
                        </span>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-[var(--loa-border)] flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          onClick={() => openClientDoc(c, 'receipt')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] text-[12px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                          title="Recibo actual e historial"
                        >
                          <ReceiptText size={13} />
                          Recibo
                        </button>
                        <button
                          onClick={() => openClientDoc(c, 'contract')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] text-[12px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                          title="Contrato"
                        >
                          <FileSignature size={13} />
                          Contrato
                        </button>
                        <button
                          onClick={() => openClientDoc(c, 'act')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] text-[12px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                          title="Acta de instalación"
                        >
                          <FileCheck2 size={13} />
                          Acta
                        </button>
                      </div>
                      {(canEdit || canDelete) && (
                        <div className="flex items-center gap-1.5">
                          {canEdit && (
                            <button
                              onClick={() => openEditModal(c)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] text-[12px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                            >
                              <Pencil size={13} />
                              Editar
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => handleDeleteClient(c)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] text-[12px] font-medium text-rose-600 cursor-pointer"
                            >
                              <Trash2 size={13} />
                              Eliminar
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </MobileCollapsibleCard>
                ))}
              </div>

              {/* Escritorio */}
              <div className="hidden md:block">
                {isCardsTable ? (
                  <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {clients.map((c) => (
                      <div
                        key={c.id}
                        className={`p-4 rounded-2xl border flex flex-col gap-2.5 transition-colors ${
                          selectedIds.includes(c.id)
                            ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/25'
                            : 'border-[var(--loa-border)] bg-[var(--loa-surface)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="pt-0.5 shrink-0">
                              <GlobalCheckbox
                                checked={selectedIds.includes(c.id)}
                                onChange={() => toggleSelect(c.id)}
                              />
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-[14.5px] font-semibold text-[var(--loa-text)] truncate">{c.name}</h4>
                              <p className="text-[12px] text-[var(--loa-text-muted)] font-mono">
                                {c.docType}: {c.docNumber || '—'}
                              </p>
                            </div>
                          </div>
                          <span className={getBadgeClasses(statusTone(c.status))}>{c.status}</span>
                        </div>
                        <p className="text-[12.5px] text-[var(--loa-text-secondary)] truncate">
                          {c.service?.name || 'Sin servicio'}
                        </p>
                        <p className="text-[12px] text-[var(--loa-text-muted)] truncate">
                          {c.address || 'Sin dirección'} {c.neighborhood ? `· ${c.neighborhood}` : ''}
                        </p>
                        <div className="pt-2 mt-auto border-t border-[var(--loa-border)] flex items-center justify-between">
                          <span className="text-[11px] text-[var(--loa-text-muted)]">
                            {c.autoReceiptEnabled ? 'Recibo auto ON' : 'Manual'}
                          </span>
                          <div className="flex gap-1">
                            <button
                              onClick={() => openClientDoc(c, 'receipt')}
                              className="p-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] cursor-pointer"
                              title="Ver recibo e historial"
                            >
                              <ReceiptText size={14} />
                            </button>
                            <button
                              onClick={() => openClientDoc(c, 'contract')}
                              className="p-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] cursor-pointer"
                              title="Ver contrato"
                            >
                              <FileSignature size={14} />
                            </button>
                            <button
                              onClick={() => openClientDoc(c, 'act')}
                              className="p-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] cursor-pointer"
                              title="Ver acta de instalación"
                            >
                              <FileCheck2 size={14} />
                            </button>
                            {canEdit && (
                              <button
                                onClick={() => openEditModal(c)}
                                className="p-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] cursor-pointer"
                                title="Editar cliente"
                              >
                                <Pencil size={14} />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                onClick={() => handleDeleteClient(c)}
                                className="p-2 rounded-xl border border-[var(--loa-border)] hover:text-rose-600 text-[var(--loa-text-muted)] cursor-pointer"
                                title="Eliminar cliente"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className={`w-full text-left ${isFloating ? 'border-separate border-spacing-y-2 px-3 pb-3' : 'border-collapse'}`}>
                      <thead>
                        <tr className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--loa-text-muted)] border-b border-[var(--loa-border)]">
                          <th className={`${isCompact ? 'pl-4 pr-2 py-2.5' : 'pl-5 pr-2 py-3.5'} w-10`}>
                            <GlobalCheckbox checked={allSelected} onChange={toggleSelectAll} />
                          </th>
                          <th className={isCompact ? 'px-4 py-2.5' : 'px-5 py-3.5'}>Cliente</th>
                          <th className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>Contacto / Ubicación</th>
                          <th className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>Servicio</th>
                          <th className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>Recibo Auto</th>
                          <th className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>Estado</th>
                          <th className={`${isCompact ? 'px-4 py-2.5' : 'px-5 py-3.5'} text-right`}>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clients.map((c, idx) => (
                          <tr
                            key={c.id}
                            className={[
                              'transition-colors text-[13.5px]',
                              selectedIds.includes(c.id)
                                ? 'bg-[var(--loa-accent-soft)]/35'
                                : isFloating
                                ? 'bg-[var(--loa-surface-muted)]/40 hover:bg-[var(--loa-surface-hover)] rounded-xl'
                                : 'hover:bg-[var(--loa-surface-hover)]/70',
                              isBordered ? 'border-b border-[var(--loa-border)]' : !isFloating ? 'border-b border-[var(--loa-border)]/70' : '',
                              isStriped && idx % 2 === 1 && !selectedIds.includes(c.id) ? 'bg-[var(--loa-surface-muted)]/35' : '',
                            ].join(' ')}
                          >
                            <td className={`${isCompact ? 'pl-4 pr-2 py-2.5' : 'pl-5 pr-2 py-3.5'} w-10`}>
                              <GlobalCheckbox
                                checked={selectedIds.includes(c.id)}
                                onChange={() => toggleSelect(c.id)}
                              />
                            </td>
                            <td className={isCompact ? 'px-4 py-2.5' : 'px-5 py-3.5'}>
                              <div className="font-semibold text-[var(--loa-text)] truncate">{c.name}</div>
                              <div className="text-[11.5px] text-[var(--loa-text-muted)] font-mono">
                                {c.docType}: {c.docNumber || '—'} · {c.clientType}
                              </div>
                            </td>
                            <td className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>
                              <div className="text-[12.5px] text-[var(--loa-text)]">{c.phonePrimary || c.email || '—'}</div>
                              <div className="text-[11.5px] text-[var(--loa-text-muted)] truncate max-w-[220px]">
                                {c.address || c.city || 'Sin dirección'}
                              </div>
                            </td>
                            <td className={`${isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'} text-[var(--loa-text-secondary)]`}>
                              {c.service ? (
                                <div>
                                  <div className="font-medium text-[var(--loa-text)]">{c.service.name}</div>
                                  <div className="text-[11px] text-[var(--loa-text-muted)]">
                                    {c.service.downloadSpeed}/{c.service.uploadSpeed} Mbps
                                  </div>
                                </div>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>
                              {c.autoReceiptEnabled ? (
                                <span className={getBadgeClasses('accent')}>
                                  Activo · {c.autoReceiptDueDays}d
                                </span>
                              ) : (
                                <span className="text-[12px] text-[var(--loa-text-muted)]">Manual</span>
                              )}
                            </td>
                            <td className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>
                              <span className={getBadgeClasses(statusTone(c.status))}>{c.status}</span>
                            </td>
                            <td className={`${isCompact ? 'px-4 py-2.5' : 'px-5 py-3.5'} text-right`}>
                              <div className="inline-flex items-center gap-0.5">
                                <button
                                  onClick={() => openClientDoc(c, 'receipt')}
                                  className="p-2 rounded-xl text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                                  title="Ver recibo e historial"
                                >
                                  <ReceiptText size={15} />
                                </button>
                                <button
                                  onClick={() => openClientDoc(c, 'contract')}
                                  className="p-2 rounded-xl text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                                  title="Ver contrato"
                                >
                                  <FileSignature size={15} />
                                </button>
                                <button
                                  onClick={() => openClientDoc(c, 'act')}
                                  className="p-2 rounded-xl text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                                  title="Ver acta de instalación"
                                >
                                  <FileCheck2 size={15} />
                                </button>
                                {canEdit && (
                                  <button
                                    onClick={() => openEditModal(c)}
                                    className="p-2 rounded-xl text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                                    title="Editar cliente"
                                  >
                                    <Pencil size={15} />
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    onClick={() => handleDeleteClient(c)}
                                    className="p-2 rounded-xl text-[var(--loa-text-muted)] hover:text-rose-600 cursor-pointer"
                                    title="Eliminar cliente"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: CONSTRUCTOR DE RECIBOS (6 ESTILOS) */}
      {tab === 'receipt-builder' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div className="xl:col-span-6 loa-card p-5 space-y-5">
            <div>
              <h3 className="text-[14.5px] font-semibold text-[var(--loa-text)] mb-3">
                Selecciona el estilo de recibo (6 estilos)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {RECEIPT_STYLES.map((st) => {
                  const active = receiptCfg.style === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setReceiptCfg((p) => ({ ...p, style: st.id }))}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/50'
                          : 'border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[13px] font-semibold text-[var(--loa-text)]">{st.label}</span>
                        {active && <Check size={14} className="text-[var(--loa-accent)] shrink-0" />}
                      </div>
                      <p className="text-[11px] text-[var(--loa-text-muted)] mt-0.5">{st.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Título del recibo</label>
                <input
                  value={receiptCfg.title}
                  onChange={(e) => setReceiptCfg((p) => ({ ...p, title: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Color de acento</label>
                <ColorPicker
                  label="Color de acento"
                  value={receiptCfg.accentColor}
                  onChange={(c) => setReceiptCfg((p) => ({ ...p, accentColor: c }))}
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-[12.5px] font-semibold text-[var(--loa-text)]">Opciones visibles</p>
              <div className="grid grid-cols-2 gap-2.5 text-[12.5px]">
                {(
                  [
                    ['showLogo', 'Mostrar logo'],
                    ['showCompanyRuc', 'Mostrar RUC empresa'],
                    ['showClientDoc', 'Mostrar DNI/RUC cliente'],
                    ['showSpeeds', 'Mostrar velocidades'],
                    ['showBillingCycle', 'Mostrar ciclo'],
                    ['showQr', 'Mostrar código QR'],
                    ['showPaymentMethods', 'Medios de pago'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="flex items-center gap-2">
                    <GlobalCheckbox
                      checked={Boolean(receiptCfg[key])}
                      onChange={(checked) => setReceiptCfg((p) => ({ ...p, [key]: checked }))}
                    />
                    <span className="text-[var(--loa-text-secondary)]">{label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className={labelCls}>Texto de medios de pago</label>
              <input
                value={receiptCfg.paymentMethodsText}
                onChange={(e) => setReceiptCfg((p) => ({ ...p, paymentMethodsText: e.target.value }))}
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Nota al pie</label>
              <input
                value={receiptCfg.footerNote}
                onChange={(e) => setReceiptCfg((p) => ({ ...p, footerNote: e.target.value }))}
                className={inputCls}
              />
            </div>

            <button
              type="button"
              onClick={handleSaveReceiptBuilder}
              disabled={savingConfig}
              className={`w-full ${primaryBtn.className}`}
              style={primaryBtn.style}
            >
              {savingConfig ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              Guardar configuración de recibos
            </button>
          </div>

          <div className="xl:col-span-6 loa-card p-5 bg-[var(--loa-surface-muted)]/40">
            <p className="text-[12px] font-semibold text-[var(--loa-text-muted)] uppercase tracking-wider mb-3">
              Vista previa en vivo
            </p>
            <ReceiptPreview
              config={receiptCfg}
              tenant={user?.tenant}
              service={services[0] || null}
            />
          </div>
        </div>
      )}

      {/* TAB 3: CONSTRUCTOR DE CONTRATOS (6 ESTILOS) */}
      {tab === 'contract-builder' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div className="xl:col-span-6 loa-card p-5 space-y-5">
            <div>
              <h3 className="text-[14.5px] font-semibold text-[var(--loa-text)] mb-3">
                Selecciona el estilo de contrato (6 estilos)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {CONTRACT_STYLES.map((st) => {
                  const active = contractCfg.style === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setContractCfg((p) => ({ ...p, style: st.id }))}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/50'
                          : 'border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[13px] font-semibold text-[var(--loa-text)]">{st.label}</span>
                        {active && <Check size={14} className="text-[var(--loa-accent)] shrink-0" />}
                      </div>
                      <p className="text-[11px] text-[var(--loa-text-muted)] mt-0.5">{st.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Título del contrato</label>
                <input
                  value={contractCfg.title}
                  onChange={(e) => setContractCfg((p) => ({ ...p, title: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Color de acento</label>
                <ColorPicker
                  label="Color de acento"
                  value={contractCfg.accentColor}
                  onChange={(c) => setContractCfg((p) => ({ ...p, accentColor: c }))}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Subtítulo</label>
              <input
                value={contractCfg.subtitle}
                onChange={(e) => setContractCfg((p) => ({ ...p, subtitle: e.target.value }))}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-[12.5px]">
              {(
                [
                  ['showLogo', 'Mostrar logo'],
                  ['showCompanyData', 'Datos de empresa'],
                  ['showSpeeds', 'Mostrar velocidades'],
                  ['showInstallAddress', 'Dirección de instalación'],
                  ['showAutoReceipt', 'Detalle recibo automático'],
                  ['showSignatures', 'Bloque de firmas'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="flex items-center gap-2">
                  <GlobalCheckbox
                    checked={Boolean(contractCfg[key])}
                    onChange={(checked) => setContractCfg((p) => ({ ...p, [key]: checked }))}
                  />
                  <span className="text-[var(--loa-text-secondary)]">{label}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <label className={labelCls}>Cláusulas del contrato</label>
              {contractCfg.clauses.map((cl, i) => (
                <div key={i} className="flex gap-2 items-start">
                  <textarea
                    rows={2}
                    value={cl}
                    onChange={(e) => {
                      const next = [...contractCfg.clauses];
                      next[i] = e.target.value;
                      setContractCfg((p) => ({ ...p, clauses: next }));
                    }}
                    className={`${inputCls} resize-none text-[12px]`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setContractCfg((p) => ({
                        ...p,
                        clauses: p.clauses.filter((_, idx) => idx !== i),
                      }))
                    }
                    className="p-2 text-[var(--loa-text-muted)] hover:text-rose-600 cursor-pointer shrink-0"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <input
                  value={newClause}
                  onChange={(e) => setNewClause(e.target.value)}
                  placeholder="Agregar nueva cláusula..."
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newClause.trim()) return;
                    setContractCfg((p) => ({ ...p, clauses: [...p.clauses, newClause.trim()] }));
                    setNewClause('');
                  }}
                  className="px-3.5 py-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium text-[var(--loa-text)] shrink-0 cursor-pointer"
                >
                  Agregar
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveContractBuilder}
              disabled={savingConfig}
              className={`w-full ${primaryBtn.className}`}
              style={primaryBtn.style}
            >
              {savingConfig ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              Guardar configuración de contratos
            </button>
          </div>

          <div className="xl:col-span-6 loa-card p-5 bg-[var(--loa-surface-muted)]/40">
            <p className="text-[12px] font-semibold text-[var(--loa-text-muted)] uppercase tracking-wider mb-3">
              Vista previa en vivo
            </p>
            <ContractPreview
              config={contractCfg}
              tenant={user?.tenant}
              service={services[0] || null}
            />
          </div>
        </div>
      )}

      {/* SUPER MODAL 95vh DE 3 COLUMNAS */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Formulario de cliente"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[85] flex items-center justify-center p-2 sm:p-4 bg-black/50 backdrop-blur-[3px]"
          >
            <motion.form
              onSubmit={handleSaveSuperModal}
              autoComplete="off"
              initial={{ opacity: 0, scale: 0.97, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 6 }}
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              className="w-full max-w-[1620px] h-[92dvh] max-h-[92dvh] xl:h-[95vh] xl:max-h-[95vh] rounded-2xl xl:rounded-[22px] bg-[var(--loa-bg)] border border-[var(--loa-border)] shadow-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header compacto del super modal */}
              <div className="px-4 sm:px-5 py-3 bg-[var(--loa-surface)] border-b border-[var(--loa-border)] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2.5 shrink-0">
                <div className="flex items-center justify-between gap-3 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles size={18} className="text-[var(--loa-accent)] shrink-0" />
                    <h3 className="text-[15px] sm:text-[15.5px] font-semibold text-[var(--loa-text)] truncate">
                      {editingClientId ? 'Editar cliente' : 'Nuevo cliente'}
                      <span className="hidden sm:inline"> · Datos, Acta y Contrato</span>
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="xl:hidden p-1.5 rounded-xl text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer shrink-0"
                    aria-label="Cerrar"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Selector de columna solo en pantallas < xl */}
                <div className="grid grid-cols-3 xl:hidden items-center gap-1 p-1 rounded-xl bg-[var(--loa-surface-muted)]">
                  {(
                    [
                      ['client', 'Datos'],
                      ['act', 'Acta'],
                      ['contract', 'Contrato'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setModalColTab(k)}
                      className={`px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium cursor-pointer text-center transition-colors ${
                        modalColTab === k
                          ? 'bg-[var(--loa-surface)] text-[var(--loa-text)] shadow-sm'
                          : 'text-[var(--loa-text-muted)]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="hidden xl:inline-flex p-1.5 rounded-xl text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer shrink-0"
                  aria-label="Cerrar"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Cuerpo de 3 columnas */}
              <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-[var(--loa-border)] overflow-hidden">
                {/* COLUMNA 1: DATOS DEL CLIENTE */}
                <div
                  className={`xl:col-span-4 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[var(--loa-surface)] ${
                    modalColTab === 'client' ? 'block' : 'hidden xl:block'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12px] font-bold uppercase tracking-wider text-[var(--loa-accent)]">
                      1. Datos del cliente
                    </span>
                    <div className="inline-flex p-0.5 rounded-lg bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] text-[11px]">
                      <button
                        type="button"
                        onClick={() => setEntryMode('online')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                          entryMode === 'online'
                            ? 'bg-[var(--loa-surface)] text-[var(--loa-text)] shadow-sm'
                            : 'text-[var(--loa-text-muted)]'
                        }`}
                      >
                        <Globe size={11} />
                        Facturalo.pe
                      </button>
                      <button
                        type="button"
                        onClick={() => setEntryMode('manual')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                          entryMode === 'manual'
                            ? 'bg-[var(--loa-surface)] text-[var(--loa-text)] shadow-sm'
                            : 'text-[var(--loa-text-muted)]'
                        }`}
                      >
                        <UserPlus size={11} />
                        Manual
                      </button>
                    </div>
                  </div>

                  {/* Buscador online Facturalo.pe */}
                  {entryMode === 'online' && (
                    <div className="p-3 rounded-xl border border-[var(--loa-accent)]/25 bg-[var(--loa-accent-soft)]/35 space-y-2">
                      <p className="text-[11.5px] font-semibold text-[var(--loa-text)]">
                        Búsqueda automática DNI / RUC (Facturalo.pe)
                      </p>
                      <div className="flex gap-2">
                        <input
                          inputMode="numeric"
                          value={lookupQuery}
                          onChange={(e) => setLookupQuery(e.target.value.replace(/\D/g, '').slice(0, 11))}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleFacturaloLookup();
                            }
                          }}
                          placeholder="DNI (8) o RUC (11)..."
                          className={`${inputCls} font-mono`}
                        />
                        <button
                          type="button"
                          onClick={handleFacturaloLookup}
                          disabled={lookingUp}
                          className="px-3.5 py-2 rounded-xl bg-[var(--loa-accent)] text-white text-[12px] font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          {lookingUp ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}
                          Buscar
                        </button>
                      </div>
                      <p className="text-[10.5px] text-[var(--loa-text-muted)]">
                        Autocompleta nombre, ciudad, distrito y dirección incluso para DNI.
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Tipo</label>
                      <CustomSelect
                        value={form.clientType}
                        onChange={(val) =>
                          updateFormField('clientType', val as ClientFormState['clientType'])
                        }
                        options={[
                          { value: 'Persona Natural', label: 'Persona Natural' },
                          { value: 'Empresa', label: 'Empresa' },
                        ]}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Estado</label>
                      <CustomSelect
                        value={form.status}
                        onChange={(val) => updateFormField('status', val as ClientFormState['status'])}
                        options={[
                          { value: 'Activo', label: 'Activo' },
                          { value: 'Prospecto', label: 'Prospecto' },
                          { value: 'Suspendido', label: 'Suspendido' },
                          { value: 'Inactivo', label: 'Inactivo' },
                        ]}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Nombre del cliente / Razón social *</label>
                    <input
                      required
                      value={form.name}
                      onChange={(e) => updateFormField('name', e.target.value)}
                      placeholder="Nombre completo o razón social"
                      className={inputCls}
                    />
                  </div>

                  <div className="grid grid-cols-5 gap-2.5">
                    <div className="col-span-2">
                      <label className={labelCls}>Tipo doc.</label>
                      <CustomSelect
                        value={form.docType}
                        onChange={(val) => updateFormField('docType', val as ClientFormState['docType'])}
                        options={[
                          { value: 'DNI', label: 'DNI' },
                          { value: 'RUC', label: 'RUC' },
                          { value: 'CE', label: 'CE' },
                          { value: 'Pasaporte', label: 'Pasaporte' },
                        ]}
                      />
                    </div>
                    <div className="col-span-3">
                      <label className={labelCls}>N° Documento</label>
                      <input
                        value={form.docNumber}
                        onChange={(e) => updateFormField('docNumber', e.target.value)}
                        placeholder="Ej: 45678912"
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Correo electrónico</label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => updateFormField('email', e.target.value)}
                      placeholder="cliente@correo.com"
                      className={inputCls}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Teléfono principal</label>
                      <input
                        inputMode="numeric"
                        value={form.phonePrimary}
                        onChange={(e) => updateFormField('phonePrimary', e.target.value)}
                        placeholder="987654321"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Teléfono secundario</label>
                      <input
                        inputMode="numeric"
                        value={form.phoneSecondary}
                        onChange={(e) => updateFormField('phoneSecondary', e.target.value)}
                        placeholder="Opcional"
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Ciudad</label>
                      <input
                        value={form.city}
                        onChange={(e) => updateFormField('city', e.target.value)}
                        placeholder="Lima / Provincia"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Barrio / Distrito</label>
                      <input
                        value={form.neighborhood}
                        onChange={(e) => updateFormField('neighborhood', e.target.value)}
                        placeholder="Distrito o barrio"
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Dirección</label>
                    <input
                      value={form.address}
                      onChange={(e) => updateFormField('address', e.target.value)}
                      placeholder="Av. / Jr. / Calle / Mz. / Lt."
                      className={inputCls}
                    />
                  </div>

                  {/* Card Ubicación en Mapa */}
                  <button
                    type="button"
                    onClick={() => setMapPickerOpen(true)}
                    className="w-full p-3 rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/45 hover:bg-[var(--loa-surface-hover)] hover:border-[var(--loa-accent)]/60 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                        <MapPin size={17} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-semibold text-[var(--loa-text)] truncate">
                          Ubicación exacta en mapa
                        </p>
                        <p className="text-[11px] text-[var(--loa-text-muted)] font-mono truncate">
                          {actForm.gpsCoords || 'Buscar dirección o colocar pin GPS'}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 px-2.5 py-1 rounded-lg bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[11px] font-semibold text-[var(--loa-accent)]">
                      {actForm.gpsCoords ? 'Cambiar pin' : 'Abrir mapa'}
                    </span>
                  </button>

                  <div>
                    <label className={labelCls}>Servicio contratado</label>
                    <CustomSelect
                      value={form.serviceId}
                      onChange={(val) => updateFormField('serviceId', val)}
                      options={[
                        { value: '', label: 'Seleccionar servicio...' },
                        ...services.map((s) => ({
                          value: s.id,
                          label: `${s.name} — ${s.currency} ${Number(s.price).toFixed(2)}/${s.billingCycle}`,
                        })),
                      ]}
                    />
                  </div>

                  {/* Card Recibo Automático */}
                  <div className="p-3.5 rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/45 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <CalendarClock size={16} className="text-[var(--loa-accent)]" />
                        <div>
                          <p className="text-[12.5px] font-semibold text-[var(--loa-text)]">
                            Recibo automático
                          </p>
                          <p className="text-[11px] text-[var(--loa-text-muted)]">
                            Activar emisión recurrente
                          </p>
                        </div>
                      </div>
                      <GlobalCheckbox
                        checked={form.autoReceiptEnabled}
                        onChange={(checked) => updateFormField('autoReceiptEnabled', checked)}
                      />
                    </div>

                    {form.autoReceiptEnabled && (
                      <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-[var(--loa-border)]">
                        <div>
                          <label className={labelCls}>Fecha de emisión</label>
                          <DatePicker
                            value={form.autoReceiptIssueDate}
                            onChange={(val) => updateFormField('autoReceiptIssueDate', val)}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Plazo (días)</label>
                          <input
                            type="number"
                            min="1"
                            max="365"
                            value={form.autoReceiptDueDays}
                            onChange={(e) => updateFormField('autoReceiptDueDays', e.target.value)}
                            className={inputCls}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* COLUMNA 2: ACTA DE INSTALACIÓN */}
                <div
                  className={`xl:col-span-5 overflow-y-auto p-4 sm:p-5 space-y-3 bg-[var(--loa-bg)] ${
                    modalColTab === 'act' ? 'block' : 'hidden xl:block'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileCheck2 size={15} className="text-[var(--loa-accent)]" />
                    <span className="text-[12px] font-bold uppercase tracking-wider text-[var(--loa-accent)]">
                      2. Acta de instalación
                    </span>
                  </div>
                  <InstallationActForm
                    value={actForm}
                    onChange={setActForm}
                    services={services}
                    users={users}
                    compact
                    hideSaveClientToggle
                  />
                </div>

                {/* COLUMNA 3: CONTRATO EN VIVO */}
                <div
                  className={`xl:col-span-3 overflow-y-auto p-4 space-y-3 bg-[var(--loa-surface-muted)]/35 ${
                    modalColTab === 'contract' ? 'block' : 'hidden xl:block'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12px] font-bold uppercase tracking-wider text-[var(--loa-accent)]">
                      3. Contrato
                    </span>
                  </div>
                  <CustomSelect
                    value={form.contractStyle}
                    onChange={(val) => updateFormField('contractStyle', val as ContractStyleId)}
                    options={CONTRACT_STYLES.map((s) => ({
                      value: s.id,
                      label: `Estilo: ${s.label}`,
                    }))}
                  />
                  <ContractPreview
                    config={{ ...contractCfg, style: form.contractStyle }}
                    tenant={user?.tenant}
                    service={selectedService}
                    installAddress={actForm.installAddress || form.address}
                    compact
                    client={{
                      name: form.name,
                      docType: form.docType,
                      docNumber: form.docNumber,
                      email: form.email,
                      phonePrimary: form.phonePrimary,
                      city: form.city,
                      neighborhood: form.neighborhood,
                      address: form.address,
                      autoReceiptEnabled: form.autoReceiptEnabled,
                      autoReceiptIssueDate: form.autoReceiptIssueDate,
                      autoReceiptDueDays: Number(form.autoReceiptDueDays) || 10,
                      clientSignature: actForm.clientSignature,
                    }}
                  />
                </div>
              </div>

              {/* Footer del super modal */}
              <div className="px-4 sm:px-5 py-3 bg-[var(--loa-surface)] border-t border-[var(--loa-border)] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingClient}
                  className={`w-full sm:w-auto justify-center whitespace-nowrap ${primaryBtn.className}`}
                  style={primaryBtn.style}
                >
                  {savingClient ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                  <span className="sm:hidden">
                    {editingClientId ? 'Guardar cambios' : 'Guardar todo'}
                  </span>
                  <span className="hidden sm:inline">
                    {editingClientId ? 'Guardar cambios' : 'Guardar cliente, acta y contrato'}
                  </span>
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
      <ClientDocumentsModal
        open={Boolean(docModalClient)}
        initialTab={docModalTab}
        client={docModalClient}
        tenant={user?.tenant}
        receiptConfig={receiptCfg}
        contractConfig={contractCfg}
        onClose={() => setDocModalClient(null)}
      />
      <MapLocationPickerModal
        open={mapPickerOpen}
        initialCoords={actForm.gpsCoords}
        initialAddress={form.address || actForm.installAddress}
        initialCity={form.city}
        initialNeighborhood={form.neighborhood || actForm.district}
        onClose={() => setMapPickerOpen(false)}
        onConfirm={(loc) => {
          const nextForm = {
            ...form,
            address: loc.address || form.address,
            neighborhood: loc.neighborhood || form.neighborhood,
            city: loc.city || form.city,
          };
          setForm(nextForm);
          setActForm((prev) => ({
            ...prev,
            installAddress: loc.address || prev.installAddress,
            district: loc.neighborhood || prev.district,
            gpsCoords: loc.coords,
          }));
          showToast(`Ubicación fijada: ${loc.coords}`, 'success');
        }}
      />
    </div>
  );
}

import { useEffect, useState, useCallback, type FormEvent } from 'react';
import {
  Plus,
  Search,
  Loader2,
  Pencil,
  Trash2,
  ArrowLeft,
  Save,
  FileCheck2,
  ExternalLink,
} from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import type { InstallationActItem, ServiceItem, User } from '../types';
import { CustomSelect } from '../components/CustomSelect';
import { GlobalCheckbox } from '../components/GlobalCheckbox';
import { MobileCollapsibleCard } from '../components/MobileCollapsibleCard';
import { TableSelectionBar } from '../components/TableSelectionBar';
import {
  InstallationActForm,
  createEmptyInstallationAct,
} from '../components/InstallationActForm';

export function InstallationsPage() {
  const { design, showToast, confirmAction, getButtonClasses, getBadgeClasses } = useDesign();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('actas.crear');
  const canEdit = hasPermission('actas.editar');
  const canDelete = hasPermission('actas.eliminar');

  const [mode, setMode] = useState<'list' | 'form'>('list');
  const [acts, setActs] = useState<InstallationActItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingCode, setEditingCode] = useState<string>('');
  const [form, setForm] = useState<Omit<InstallationActItem, 'id'>>(createEmptyInstallationAct());
  const [saving, setSaving] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const primaryBtn = getButtonClasses();

  const loadLookups = useCallback(async () => {
    try {
      const [svcRes, usrRes] = await Promise.all([
        apiRequest<{ services: ServiceItem[] }>('/services').catch(() => ({ services: [] })),
        apiRequest<{ users: User[] }>('/users').catch(() => ({ users: [] })),
      ]);
      setServices(svcRes.services || []);
      setUsers(usrRes.users || []);
    } catch {
      // Silencioso si no tiene permisos para usuarios
    }
  }, []);

  const fetchActs = useCallback(async (q: string, st: string, initial = false) => {
    if (initial) setLoading(true);
    else setSearching(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (st && st !== 'Todos') params.set('status', st);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await apiRequest<{ acts: InstallationActItem[] }>(`/installations${qs}`);
      setActs(res.acts || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cargar actas', 'error');
    } finally {
      setLoading(false);
      setSearching(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchActs('', 'Todos', true);
    loadLookups();
  }, [fetchActs, loadLookups]);

  useEffect(() => {
    if (loading || mode !== 'list') return;
    const t = setTimeout(() => {
      setSelectedIds([]);
      fetchActs(search, statusFilter, false);
    }, 280);
    return () => clearTimeout(t);
  }, [search, statusFilter, loading, mode, fetchActs]);

  const allSelected = acts.length > 0 && selectedIds.length === acts.length;
  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const toggleSelectAll = () =>
    setSelectedIds((prev) => (prev.length === acts.length ? [] : acts.map((a) => a.id)));

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    confirmAction({
      title: count === 1 ? 'Eliminar acta de instalación' : `Eliminar ${count} actas`,
      description:
        count === 1
          ? '¿Seguro que deseas eliminar el acta seleccionada?'
          : `¿Seguro que deseas eliminar las ${count} actas seleccionadas?`,
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        try {
          await Promise.all(selectedIds.map((id) => apiRequest(`/installations/${id}`, { method: 'DELETE' })));
          showToast(count === 1 ? 'Acta eliminada' : `${count} actas eliminadas`, 'success');
          setSelectedIds([]);
          await fetchActs(search, statusFilter, false);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'No se pudo eliminar', 'error');
        }
      },
    });
  };

  const handleEditSelected = () => {
    if (selectedIds.length !== 1) return;
    const act = acts.find((a) => a.id === selectedIds[0]);
    if (act) openEditAct(act);
  };

  const openNewAct = () => {
    setEditingId(null);
    setEditingCode('');
    setForm(createEmptyInstallationAct());
    setMode('form');
  };

  const openEditAct = async (act: InstallationActItem) => {
    setEditingId(act.id);
    setEditingCode(act.code || '');
    // Cargar el acta completa (incluyendo evidencias y firmas) bajo demanda
    let fullAct = act;
    try {
      const res = await apiRequest<{ act: InstallationActItem }>(`/installations/${act.id}`);
      if (res?.act) fullAct = res.act;
    } catch {
      // Continuar con los datos ya cargados en el listado si falla
    }
    setForm({
      ...createEmptyInstallationAct(),
      ...fullAct,
      installDate: fullAct.installDate ? String(fullAct.installDate).slice(0, 10) : new Date().toISOString().slice(0, 10),
      assignedTechId: fullAct.assignedTechId || '',
      responsibleTechId: fullAct.responsibleTechId || '',
      serviceId: fullAct.serviceId || '',
      equipments: Array.isArray(fullAct.equipments) ? fullAct.equipments : [],
      materials: Array.isArray(fullAct.materials) ? fullAct.materials : [],
      evidences: Array.isArray(fullAct.evidences) ? fullAct.evidences : [],
      saveAsNewClient: false,
    });
    setMode('form');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.clientName.trim()) {
      showToast('Ingresa el nombre o razón social del cliente.', 'warning');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await apiRequest(`/installations/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(form),
        });
        showToast('Acta actualizada correctamente', 'success');
      } else {
        await apiRequest('/installations', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        showToast(
          form.saveAsNewClient
            ? 'Acta registrada y cliente guardado en el módulo de Clientes'
            : 'Acta de instalación registrada',
          'success',
        );
      }
      setMode('list');
      await fetchActs(search, statusFilter, false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar el acta', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (act: InstallationActItem) => {
    confirmAction({
      title: 'Eliminar acta de instalación',
      description: `¿Seguro que deseas eliminar el acta ${act.code || ''} de "${act.clientName}"?`,
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        try {
          await apiRequest(`/installations/${act.id}`, { method: 'DELETE' });
          showToast('Acta eliminada', 'success');
          await fetchActs(search, statusFilter, false);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'No se pudo eliminar', 'error');
        }
      },
    });
  };

  const statusTone = (status: string): 'mint' | 'peach' | 'accent' | 'neutral' => {
    if (status === 'Completada') return 'mint';
    if (status === 'En Proceso') return 'accent';
    if (status === 'Pendiente' || status === 'Observada') return 'peach';
    return 'neutral';
  };

  // Apartado de Nueva / Editar Acta
  if (mode === 'form') {
    return (
      <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setMode('list')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text)] cursor-pointer"
          >
            <ArrowLeft size={15} />
            Volver a actas
          </button>

          {editingCode && (
            <span className="px-3 py-1 rounded-full bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] text-[12px] font-mono font-semibold text-[var(--loa-text)]">
              {editingCode}
            </span>
          )}
        </div>

        <InstallationActForm
          value={form}
          onChange={setForm}
          services={services}
          users={users}
        />

        {/* Barra de acción: inline en móvil, sticky en escritorio */}
        <div className="lg:sticky lg:bottom-3 p-3.5 rounded-2xl bg-[var(--loa-surface)] border border-[var(--loa-border)] shadow-[var(--loa-shadow-card)] flex flex-col sm:flex-row sm:items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setMode('list')}
            className="px-4 py-2.5 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[13.5px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
          >
            Cancelar
          </button>
          <button type="submit" disabled={saving} className={primaryBtn.className} style={primaryBtn.style}>
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            {editingId ? 'Guardar cambios del acta' : 'Registrar acta de instalación'}
          </button>
        </div>
      </form>
    );
  }

  const isCardsTable = design.tableStyle === 'cards';
  const isFloating = design.tableStyle === 'floating';
  const isBordered = design.tableStyle === 'bordered';
  const isStriped = design.tableStyle === 'striped';
  const isCompact = design.tableStyle === 'compact';

  return (
    <div className="space-y-4">
      <div className="loa-card overflow-hidden">
        {/* Barra superior interna del card de tabla */}
        <div className="p-4 sm:p-5 border-b border-[var(--loa-border)] flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <div className="relative flex-1 min-w-0">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)] pointer-events-none"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar acta por código, cliente, DNI/RUC, NAP, dirección..."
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
            <div className="flex-1 min-w-0 sm:w-[180px]">
              <CustomSelect
                value={statusFilter}
                onChange={setStatusFilter}
                searchPlaceholder="Buscar estado..."
                options={[
                  { value: 'Todos', label: 'Todos los estados' },
                  { value: 'En Proceso', label: 'En Proceso' },
                  { value: 'Completada', label: 'Completada' },
                  { value: 'Pendiente', label: 'Pendiente' },
                  { value: 'Observada', label: 'Observada' },
                  { value: 'Cancelada', label: 'Cancelada' },
                ]}
              />
            </div>

            {canCreate && (
              <button
                onClick={openNewAct}
                className={`shrink-0 whitespace-nowrap ${primaryBtn.className}`}
                style={primaryBtn.style}
              >
                <Plus size={15} />
                Nueva acta
              </button>
            )}
          </div>
        </div>

        <TableSelectionBar
          selectedCount={selectedIds.length}
          totalCount={acts.length}
          allSelected={allSelected}
          onToggleAll={toggleSelectAll}
          onClear={() => setSelectedIds([])}
          onEdit={handleEditSelected}
          onDelete={handleBulkDelete}
          canEdit={canEdit}
          canDelete={canDelete}
        />

        {loading ? (
          <div className="py-16 flex items-center justify-center">
            <Loader2 size={24} className="animate-spin text-[var(--loa-text-muted)]" />
          </div>
        ) : acts.length === 0 ? (
          <div className="py-16 px-6 flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text-muted)]">
              <FileCheck2 size={22} strokeWidth={1.6} />
            </div>
            <p className="text-[14.5px] font-medium text-[var(--loa-text)]">
              {search || statusFilter !== 'Todos'
                ? 'Sin actas que coincidan con la búsqueda'
                : 'Aún no hay actas de instalación registradas'}
            </p>
            <p className="text-[12.5px] text-[var(--loa-text-muted)] max-w-sm">
              Registra instalaciones FTTH con planta externa, equipos, materiales, evidencias y firmas digitales.
            </p>
            {canCreate && !search && statusFilter === 'Todos' && (
              <button onClick={openNewAct} className={primaryBtn.className} style={primaryBtn.style}>
                <Plus size={15} />
                Crear primera acta
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Móvil: cards colapsables para TODOS los estilos de tabla */}
            <div className="md:hidden p-3 space-y-2.5">
              {acts.map((act) => (
                <MobileCollapsibleCard
                  key={act.id}
                  selected={selectedIds.includes(act.id)}
                  leading={
                    <GlobalCheckbox
                      checked={selectedIds.includes(act.id)}
                      onChange={() => toggleSelect(act.id)}
                    />
                  }
                  header={
                    <div className="min-w-0 space-y-1">
                      <span className="inline-block text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-[var(--loa-surface-muted)] text-[var(--loa-text-secondary)]">
                        {act.code}
                      </span>
                      <div className="text-[13.5px] font-semibold text-[var(--loa-text)] leading-snug break-words">
                        {act.clientName}
                      </div>
                      <p className="text-[12px] text-[var(--loa-text-muted)] leading-snug">
                        {act.installAddress || 'Sin dirección'} {act.district ? `· ${act.district}` : ''}
                      </p>
                    </div>
                  }
                  badge={<span className={getBadgeClasses(statusTone(act.finalStatus))}>{act.finalStatus}</span>}
                >
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
                    <div>
                      <span className="text-[var(--loa-text-muted)] block">Tipo</span>
                      <span className="font-medium text-[var(--loa-text)]">{act.actType}</span>
                    </div>
                    <div>
                      <span className="text-[var(--loa-text-muted)] block">Fecha</span>
                      <span className="font-medium text-[var(--loa-text)]">
                        {act.installDate ? String(act.installDate).slice(0, 10) : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--loa-text-muted)] block">NAP / Planta</span>
                      <span className="font-medium text-[var(--loa-text)]">
                        {act.napBox || act.nodeCluster ? `${act.napBox || '—'}${act.port ? ` · ${act.port}` : ''}` : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--loa-text-muted)] block">Técnico</span>
                      <span className="font-medium text-[var(--loa-text)] truncate block">
                        {act.responsibleTech?.name || act.assignedTech?.name || 'Sin asignar'}
                      </span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-[var(--loa-border)] flex flex-wrap items-center justify-between gap-1.5">
                    <a
                      href={`/p/acta/${act.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] text-[12.5px] font-medium text-[var(--loa-text-secondary)]"
                    >
                      <ExternalLink size={13} />
                      Vista pública
                    </a>
                    {(canEdit || canDelete) && (
                      <div className="flex justify-end gap-1.5">
                        {canEdit && (
                          <button
                            onClick={() => openEditAct(act)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] text-[12.5px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                          >
                            <Pencil size={13} />
                            Editar
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => handleDelete(act)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] text-[12.5px] font-medium text-rose-600 cursor-pointer"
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
                  {acts.map((act) => (
                    <div
                      key={act.id}
                      className={`p-4 rounded-2xl border flex flex-col gap-2.5 transition-colors ${
                        selectedIds.includes(act.id)
                          ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/25'
                          : 'border-[var(--loa-border)] bg-[var(--loa-surface)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="pt-0.5 shrink-0">
                            <GlobalCheckbox
                              checked={selectedIds.includes(act.id)}
                              onChange={() => toggleSelect(act.id)}
                            />
                          </div>
                          <div className="min-w-0">
                            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[var(--loa-surface-muted)] text-[var(--loa-text-secondary)]">
                              {act.code}
                            </span>
                            <h4 className="text-[14.5px] font-semibold text-[var(--loa-text)] mt-1 truncate">
                              {act.clientName}
                            </h4>
                            <p className="text-[12px] text-[var(--loa-text-muted)] truncate">
                              {act.installAddress || 'Sin dirección'} {act.district ? `· ${act.district}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className={getBadgeClasses(statusTone(act.finalStatus))}>{act.finalStatus}</span>
                      </div>
                      <div className="flex flex-wrap gap-2 text-[11.5px] text-[var(--loa-text-secondary)]">
                        <span>{act.actType}</span>
                        {act.napBox && <span>· NAP: {act.napBox}</span>}
                        {act.installDate && <span>· {String(act.installDate).slice(0, 10)}</span>}
                      </div>
                      <div className="pt-2 mt-auto border-t border-[var(--loa-border)] flex justify-end gap-1.5">
                        <a
                          href={`/p/acta/${act.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)]"
                          title="Abrir vista pública"
                        >
                          <ExternalLink size={14} />
                        </a>
                        {canEdit && (
                          <button
                            onClick={() => openEditAct(act)}
                            className="p-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] cursor-pointer"
                          >
                            <Pencil size={14} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => handleDelete(act)}
                            className="p-2 rounded-xl border border-[var(--loa-border)] hover:text-rose-600 text-[var(--loa-text-muted)] cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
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
                        <th className={isCompact ? 'px-4 py-2.5' : 'px-5 py-3.5'}>Código / Cliente</th>
                        <th className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>Tipo / Fecha</th>
                        <th className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>NAP / Planta</th>
                        <th className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>Técnico</th>
                        <th className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>Estado</th>
                        <th className={`${isCompact ? 'px-4 py-2.5' : 'px-5 py-3.5'} text-right`}>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {acts.map((act, idx) => (
                        <tr
                          key={act.id}
                          className={[
                            'transition-colors text-[13.5px]',
                            selectedIds.includes(act.id)
                              ? 'bg-[var(--loa-accent-soft)]/35'
                              : isFloating
                              ? 'bg-[var(--loa-surface-muted)]/40 hover:bg-[var(--loa-surface-hover)] rounded-xl'
                              : 'hover:bg-[var(--loa-surface-hover)]/70',
                            isBordered ? 'border-b border-[var(--loa-border)]' : !isFloating ? 'border-b border-[var(--loa-border)]/70' : '',
                            isStriped && idx % 2 === 1 && !selectedIds.includes(act.id) ? 'bg-[var(--loa-surface-muted)]/35' : '',
                          ].join(' ')}
                        >
                          <td className={`${isCompact ? 'pl-4 pr-2 py-2.5' : 'pl-5 pr-2 py-3.5'} w-10`}>
                            <GlobalCheckbox
                              checked={selectedIds.includes(act.id)}
                              onChange={() => toggleSelect(act.id)}
                            />
                          </td>
                          <td className={isCompact ? 'px-4 py-2.5' : 'px-5 py-3.5'}>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[var(--loa-surface-muted)] text-[var(--loa-text-secondary)]">
                                {act.code}
                              </span>
                              <span className="font-semibold text-[var(--loa-text)] truncate">{act.clientName}</span>
                            </div>
                            <p className="text-[12px] text-[var(--loa-text-muted)] truncate mt-0.5">
                              {act.installAddress || 'Sin dirección'} {act.district ? `· ${act.district}` : ''}
                            </p>
                          </td>
                          <td className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>
                            <div className="text-[var(--loa-text)] font-medium">{act.actType}</div>
                            <div className="text-[11.5px] text-[var(--loa-text-muted)]">
                              {act.installDate ? String(act.installDate).slice(0, 10) : '—'}
                            </div>
                          </td>
                          <td className={`${isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'} text-[var(--loa-text-secondary)]`}>
                            {act.napBox || act.nodeCluster ? (
                              <div>
                                <div className="text-[12.5px] font-medium text-[var(--loa-text)]">
                                  {act.napBox || '—'} {act.port ? `· ${act.port}` : ''}
                                </div>
                                <div className="text-[11.5px] text-[var(--loa-text-muted)]">{act.powerDbm || act.nodeCluster || ''}</div>
                              </div>
                            ) : (
                              <span className="text-[12px] text-[var(--loa-text-muted)]">—</span>
                            )}
                          </td>
                          <td className={`${isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'} text-[var(--loa-text-secondary)]`}>
                            {act.responsibleTech?.name || act.assignedTech?.name || 'Sin asignar'}
                          </td>
                          <td className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>
                            <span className={getBadgeClasses(statusTone(act.finalStatus))}>{act.finalStatus}</span>
                          </td>
                          <td className={`${isCompact ? 'px-4 py-2.5' : 'px-5 py-3.5'} text-right`}>
                            <div className="inline-flex items-center gap-1">
                              <a
                                href={`/p/acta/${act.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-2 rounded-xl text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)]"
                                title="Abrir vista pública"
                              >
                                <ExternalLink size={15} />
                              </a>
                              {canEdit && (
                                <button
                                  onClick={() => openEditAct(act)}
                                  className="p-2 rounded-xl text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                                  title="Editar acta"
                                >
                                  <Pencil size={15} />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  onClick={() => handleDelete(act)}
                                  className="p-2 rounded-xl text-[var(--loa-text-muted)] hover:text-rose-600 cursor-pointer"
                                  title="Eliminar acta"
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
    </div>
  );
}

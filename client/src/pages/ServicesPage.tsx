import { useEffect, useState, useCallback, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Plus,
  Search,
  Loader2,
  Pencil,
  Trash2,
  Star,
  ArrowDown,
  ArrowUp,
  X,
  Check,
  Package,
} from 'lucide-react';
import { useDesign, getModalStyleClass } from '../context/DesignContext';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import type { ServiceItem } from '../types';
import { CustomSelect } from '../components/CustomSelect';
import { MobileCollapsibleCard } from '../components/MobileCollapsibleCard';
import { TableSelectionBar } from '../components/TableSelectionBar';
import { GlobalCheckbox } from '../components/GlobalCheckbox';

const CATEGORIES = ['Internet Fibra', 'TV Cable', 'Dúo (Internet + TV)', 'Empresarial', 'Streaming', 'Otros'];
const CURRENCY_SYMBOLS: Record<string, string> = { PEN: 'S/', USD: '$', EUR: '€' };

interface ServiceFormState {
  category: string;
  status: 'Activo' | 'Inactivo' | 'Pausado';
  name: string;
  internalCode: string;
  description: string;
  price: string;
  currency: 'PEN' | 'USD' | 'EUR';
  billingCycle: 'Mensual' | 'Trimestral' | 'Semestral' | 'Anual' | 'Único';
  downloadSpeed: string;
  uploadSpeed: string;
  features: string[];
  isFeatured: boolean;
}

const EMPTY_FORM: ServiceFormState = {
  category: 'Internet Fibra',
  status: 'Activo',
  name: '',
  internalCode: '',
  description: '',
  price: '80',
  currency: 'PEN',
  billingCycle: 'Mensual',
  downloadSpeed: '100',
  uploadSpeed: '100',
  features: [],
  isFeatured: false,
};

export function ServicesPage() {
  const { design, showToast, confirmAction, getButtonClasses, getBadgeClasses } = useDesign();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('servicios.crear');
  const canEdit = hasPermission('servicios.editar');
  const canDelete = hasPermission('servicios.eliminar');

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Todos');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ServiceFormState>(EMPTY_FORM);
  const [featureInput, setFeatureInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const primaryBtn = getButtonClasses();
  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13.5px] text-[var(--loa-text)] transition-colors';
  const labelCls = 'block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5';

  const fetchServices = useCallback(async (q: string, cat: string, initial = false) => {
    if (initial) setLoading(true);
    else setSearching(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (cat && cat !== 'Todos') params.set('category', cat);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await apiRequest<{ services: ServiceItem[] }>(`/services${qs}`);
      setServices(res.services);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cargar servicios', 'error');
    } finally {
      setLoading(false);
      setSearching(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchServices('', 'Todos', true);
  }, [fetchServices]);

  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => {
      setSelectedIds([]);
      fetchServices(search, categoryFilter, false);
    }, 280);
    return () => clearTimeout(t);
  }, [search, categoryFilter, loading, fetchServices]);

  const allSelected = services.length > 0 && selectedIds.length === services.length;
  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const toggleSelectAll = () =>
    setSelectedIds((prev) => (prev.length === services.length ? [] : services.map((s) => s.id)));

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    confirmAction({
      title: count === 1 ? 'Eliminar servicio' : `Eliminar ${count} servicios`,
      description:
        count === 1
          ? '¿Seguro que deseas eliminar el servicio seleccionado?'
          : `¿Seguro que deseas eliminar los ${count} servicios seleccionados?`,
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        try {
          await Promise.all(selectedIds.map((id) => apiRequest(`/services/${id}`, { method: 'DELETE' })));
          showToast(count === 1 ? 'Servicio eliminado' : `${count} servicios eliminados`, 'success');
          setSelectedIds([]);
          await fetchServices(search, categoryFilter, false);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'No se pudo eliminar', 'error');
        }
      },
    });
  };

  const handleEditSelected = () => {
    if (selectedIds.length !== 1) return;
    const svc = services.find((s) => s.id === selectedIds[0]);
    if (svc) openEdit(svc);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFeatureInput('');
    setModalOpen(true);
  };

  const openEdit = (svc: ServiceItem) => {
    setEditingId(svc.id);
    setForm({
      category: svc.category,
      status: svc.status,
      name: svc.name,
      internalCode: svc.internalCode,
      description: svc.description || '',
      price: String(svc.price),
      currency: svc.currency,
      billingCycle: svc.billingCycle,
      downloadSpeed: String(svc.downloadSpeed || 0),
      uploadSpeed: String(svc.uploadSpeed || 0),
      features: Array.isArray(svc.features) ? svc.features : [],
      isFeatured: Boolean(svc.isFeatured),
    });
    setFeatureInput('');
    setModalOpen(true);
  };

  const addFeature = () => {
    const val = featureInput.trim();
    if (!val) return;
    if (form.features.includes(val)) {
      setFeatureInput('');
      return;
    }
    setForm((prev) => ({ ...prev, features: [...prev.features, val] }));
    setFeatureInput('');
  };

  const removeFeature = (idx: number) => {
    setForm((prev) => ({ ...prev, features: prev.features.filter((_, i) => i !== idx) }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price) || 0,
        downloadSpeed: Number(form.downloadSpeed) || 0,
        uploadSpeed: Number(form.uploadSpeed) || 0,
      };
      if (editingId) {
        await apiRequest(`/services/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast('Servicio actualizado correctamente', 'success');
      } else {
        await apiRequest('/services', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Servicio creado correctamente', 'success');
      }
      setModalOpen(false);
      await fetchServices(search, categoryFilter, false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar servicio', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (svc: ServiceItem) => {
    confirmAction({
      title: 'Eliminar servicio',
      description: `¿Seguro que deseas eliminar "${svc.name}" (${svc.internalCode})?`,
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        try {
          await apiRequest(`/services/${svc.id}`, { method: 'DELETE' });
          showToast('Servicio eliminado', 'success');
          await fetchServices(search, categoryFilter, false);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'No se pudo eliminar', 'error');
        }
      },
    });
  };

  const statusTone = (status: string): 'mint' | 'peach' | 'neutral' => {
    if (status === 'Activo') return 'mint';
    if (status === 'Pausado') return 'peach';
    return 'neutral';
  };

  const isCardsTable = design.tableStyle === 'cards';
  const isFloating = design.tableStyle === 'floating';
  const isBordered = design.tableStyle === 'bordered';
  const isStriped = design.tableStyle === 'striped';
  const isCompact = design.tableStyle === 'compact';

  return (
    <div className="space-y-4">
      <div className="loa-card overflow-hidden">
        {/* Barra superior interna del card de tabla: Buscador AJAX + Filtro + Botón Crear */}
        <div className="p-4 sm:p-5 border-b border-[var(--loa-border)] flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <div className="relative flex-1 min-w-0">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)] pointer-events-none"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar servicio por nombre, código o categoría..."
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
            <div className="flex-1 min-w-0 sm:w-[200px]">
              <CustomSelect
                value={categoryFilter}
                onChange={setCategoryFilter}
                searchPlaceholder="Buscar categoría..."
                options={[
                  { value: 'Todos', label: 'Todas las categorías' },
                  ...CATEGORIES.map((c) => ({ value: c, label: c })),
                ]}
              />
            </div>

            {canCreate && (
              <button
                onClick={openCreate}
                className={`shrink-0 whitespace-nowrap ${primaryBtn.className}`}
                style={primaryBtn.style}
              >
                <Plus size={15} />
                Nuevo servicio
              </button>
            )}
          </div>
        </div>

        <TableSelectionBar
          selectedCount={selectedIds.length}
          totalCount={services.length}
          allSelected={allSelected}
          onToggleAll={toggleSelectAll}
          onClear={() => setSelectedIds([])}
          onEdit={handleEditSelected}
          onDelete={handleBulkDelete}
          canEdit={canEdit}
          canDelete={canDelete}
        />

        {/* Contenido */}
        {loading ? (
          <div className="py-16 flex items-center justify-center">
            <Loader2 size={24} className="animate-spin text-[var(--loa-text-muted)]" />
          </div>
        ) : services.length === 0 ? (
          <div className="py-16 px-6 flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text-muted)]">
              <Package size={22} strokeWidth={1.6} />
            </div>
            <p className="text-[14.5px] font-medium text-[var(--loa-text)]">
              {search || categoryFilter !== 'Todos'
                ? 'Sin servicios que coincidan con la búsqueda'
                : 'Aún no hay servicios registrados'}
            </p>
            <p className="text-[12.5px] text-[var(--loa-text-muted)] max-w-sm">
              Crea tus planes de internet, TV o servicios empresariales para asignarlos en Clientes y Actas.
            </p>
            {canCreate && !search && categoryFilter === 'Todos' && (
              <button onClick={openCreate} className={primaryBtn.className} style={primaryBtn.style}>
                <Plus size={15} />
                Crear primer servicio
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Móvil: cards colapsables para TODOS los estilos de tabla */}
            <div className="md:hidden p-3 space-y-2.5">
              {services.map((svc) => (
                <MobileCollapsibleCard
                  key={svc.id}
                  selected={selectedIds.includes(svc.id)}
                  leading={
                    <GlobalCheckbox
                      checked={selectedIds.includes(svc.id)}
                      onChange={() => toggleSelect(svc.id)}
                    />
                  }
                  header={
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13.5px] font-semibold text-[var(--loa-text)] truncate">
                          {svc.name}
                        </span>
                        {svc.isFeatured && (
                          <Star size={12} fill="currentColor" className="text-amber-500 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11.5px] text-[var(--loa-text-muted)] font-mono truncate mt-0.5">
                        {svc.internalCode} · {CURRENCY_SYMBOLS[svc.currency] || svc.currency}{' '}
                        {Number(svc.price).toFixed(2)} / {svc.billingCycle}
                      </p>
                    </div>
                  }
                  badge={<span className={getBadgeClasses(statusTone(svc.status))}>{svc.status}</span>}
                >
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
                    <div>
                      <span className="text-[var(--loa-text-muted)] block">Categoría</span>
                      <span className="font-medium text-[var(--loa-text)]">{svc.category}</span>
                    </div>
                    <div>
                      <span className="text-[var(--loa-text-muted)] block">Velocidad</span>
                      <span className="font-medium text-[var(--loa-text)] tabular-nums">
                        {svc.downloadSpeed > 0 || svc.uploadSpeed > 0
                          ? `↓${svc.downloadSpeed} / ↑${svc.uploadSpeed} Mbps`
                          : '—'}
                      </span>
                    </div>
                    {svc.features?.length > 0 && (
                      <div className="col-span-2">
                        <span className="text-[var(--loa-text-muted)] block mb-1">Características</span>
                        <ul className="space-y-0.5 text-[11.5px] text-[var(--loa-text-secondary)]">
                          {svc.features.slice(0, 4).map((f, i) => (
                            <li key={i} className="flex items-center gap-1.5">
                              <Check size={11} className="text-[var(--loa-accent)] shrink-0" />
                              <span className="truncate">{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                  {(canEdit || canDelete) && (
                    <div className="pt-2 border-t border-[var(--loa-border)] flex justify-end gap-1.5">
                      {canEdit && (
                        <button
                          onClick={() => openEdit(svc)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] text-[12.5px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                        >
                          <Pencil size={13} />
                          Editar
                        </button>
                      )}
                      {canDelete && (
                        <button
                          onClick={() => handleDelete(svc)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] text-[12.5px] font-medium text-rose-600 cursor-pointer"
                        >
                          <Trash2 size={13} />
                          Eliminar
                        </button>
                      )}
                    </div>
                  )}
                </MobileCollapsibleCard>
              ))}
            </div>

            {/* Escritorio */}
            <div className="hidden md:block">
              {isCardsTable ? (
                <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {services.map((svc) => (
                    <div
                      key={svc.id}
                      className={`p-4 rounded-2xl border flex flex-col gap-3 transition-colors ${
                        selectedIds.includes(svc.id)
                          ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/25'
                          : 'border-[var(--loa-border)] bg-[var(--loa-surface)] hover:border-[var(--loa-accent)]/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="pt-0.5 shrink-0">
                            <GlobalCheckbox
                              checked={selectedIds.includes(svc.id)}
                              onChange={() => toggleSelect(svc.id)}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[var(--loa-surface-muted)] text-[var(--loa-text-secondary)]">
                                {svc.internalCode}
                              </span>
                              {svc.isFeatured && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                                  <Star size={12} fill="currentColor" />
                                  Destacado
                                </span>
                              )}
                            </div>
                            <h4 className="text-[15px] font-semibold text-[var(--loa-text)] mt-1.5 truncate">
                              {svc.name}
                            </h4>
                            <p className="text-[12px] text-[var(--loa-text-muted)]">{svc.category}</p>
                          </div>
                        </div>
                        <span className={getBadgeClasses(statusTone(svc.status))}>{svc.status}</span>
                      </div>

                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[22px] font-bold text-[var(--loa-text)] tabular-nums">
                          {CURRENCY_SYMBOLS[svc.currency] || svc.currency} {Number(svc.price).toFixed(2)}
                        </span>
                        <span className="text-[12px] text-[var(--loa-text-muted)]">/ {svc.billingCycle}</span>
                      </div>

                      {(svc.downloadSpeed > 0 || svc.uploadSpeed > 0) && (
                        <div className="flex items-center gap-3 text-[12px] text-[var(--loa-text-secondary)]">
                          <span className="inline-flex items-center gap-1">
                            <ArrowDown size={13} className="text-emerald-500" />
                            {svc.downloadSpeed} Mbps
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <ArrowUp size={13} className="text-sky-500" />
                            {svc.uploadSpeed} Mbps
                          </span>
                        </div>
                      )}

                      {svc.features?.length > 0 && (
                        <ul className="space-y-1 text-[12px] text-[var(--loa-text-secondary)]">
                          {svc.features.slice(0, 4).map((f, i) => (
                            <li key={i} className="flex items-center gap-1.5">
                              <Check size={12} className="text-[var(--loa-accent)] shrink-0" />
                              <span className="truncate">{f}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="pt-2 mt-auto border-t border-[var(--loa-border)] flex justify-end gap-1.5">
                        {canEdit && (
                          <button
                            onClick={() => openEdit(svc)}
                            className="p-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] cursor-pointer"
                          >
                            <Pencil size={14} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => handleDelete(svc)}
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
                        <th className={isCompact ? 'px-4 py-2.5' : 'px-5 py-3.5'}>Servicio</th>
                        <th className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>Categoría</th>
                        <th className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>Precio / Ciclo</th>
                        <th className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>Velocidad</th>
                        <th className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>Estado</th>
                        <th className={`${isCompact ? 'px-4 py-2.5' : 'px-5 py-3.5'} text-right`}>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {services.map((svc, idx) => (
                        <tr
                          key={svc.id}
                          className={[
                            'transition-colors text-[13.5px]',
                            selectedIds.includes(svc.id)
                              ? 'bg-[var(--loa-accent-soft)]/35'
                              : isFloating
                              ? 'bg-[var(--loa-surface-muted)]/40 hover:bg-[var(--loa-surface-hover)] rounded-xl'
                              : 'hover:bg-[var(--loa-surface-hover)]/70',
                            isBordered ? 'border-b border-[var(--loa-border)]' : !isFloating ? 'border-b border-[var(--loa-border)]/70' : '',
                            isStriped && idx % 2 === 1 && !selectedIds.includes(svc.id) ? 'bg-[var(--loa-surface-muted)]/35' : '',
                          ].join(' ')}
                        >
                          <td className={`${isCompact ? 'pl-4 pr-2 py-2.5' : 'pl-5 pr-2 py-3.5'} w-10`}>
                            <GlobalCheckbox
                              checked={selectedIds.includes(svc.id)}
                              onChange={() => toggleSelect(svc.id)}
                            />
                          </td>
                          <td className={isCompact ? 'px-4 py-2.5' : 'px-5 py-3.5'}>
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold text-[var(--loa-text)] truncate">{svc.name}</span>
                                  {svc.isFeatured && (
                                    <Star size={13} fill="currentColor" className="text-amber-500 shrink-0" />
                                  )}
                                </div>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-[11px] font-mono text-[var(--loa-text-muted)]">{svc.internalCode}</span>
                                  {svc.features?.length > 0 && (
                                    <span className="text-[11px] text-[var(--loa-text-muted)]">
                                      · {svc.features.length} característica{svc.features.length === 1 ? '' : 's'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className={`${isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'} text-[var(--loa-text-secondary)]`}>
                            {svc.category}
                          </td>
                          <td className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>
                            <div className="font-semibold text-[var(--loa-text)] tabular-nums">
                              {CURRENCY_SYMBOLS[svc.currency] || svc.currency} {Number(svc.price).toFixed(2)}
                            </div>
                            <div className="text-[11.5px] text-[var(--loa-text-muted)]">{svc.billingCycle}</div>
                          </td>
                          <td className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>
                            {svc.downloadSpeed > 0 || svc.uploadSpeed > 0 ? (
                              <div className="flex items-center gap-2.5 text-[12.5px] text-[var(--loa-text-secondary)] tabular-nums">
                                <span className="inline-flex items-center gap-0.5">
                                  <ArrowDown size={12} className="text-emerald-500" />
                                  {svc.downloadSpeed}
                                </span>
                                <span className="inline-flex items-center gap-0.5">
                                  <ArrowUp size={12} className="text-sky-500" />
                                  {svc.uploadSpeed}
                                </span>
                                <span className="text-[11px] text-[var(--loa-text-muted)]">Mbps</span>
                              </div>
                            ) : (
                              <span className="text-[12px] text-[var(--loa-text-muted)]">—</span>
                            )}
                          </td>
                          <td className={isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'}>
                            <span className={getBadgeClasses(statusTone(svc.status))}>{svc.status}</span>
                          </td>
                          <td className={`${isCompact ? 'px-4 py-2.5' : 'px-5 py-3.5'} text-right`}>
                            <div className="inline-flex items-center gap-1">
                              {canEdit && (
                                <button
                                  onClick={() => openEdit(svc)}
                                  className="p-2 rounded-xl text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                                  title="Editar servicio"
                                >
                                  <Pencil size={15} />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  onClick={() => handleDelete(svc)}
                                  className="p-2 rounded-xl text-[var(--loa-text-muted)] hover:text-rose-600 cursor-pointer"
                                  title="Eliminar servicio"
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

      {/* Modal Crear / Editar Servicio */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[85] flex items-center justify-center p-2.5 sm:p-4 bg-black/45 backdrop-blur-[2px]"
            onClick={() => setModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className={`${getModalStyleClass(design.modalStyle)} w-full max-w-2xl max-h-[92dvh] sm:max-h-[92vh] flex flex-col overflow-hidden text-left`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--loa-border)] flex items-center justify-between gap-2 shrink-0">
                <h3 className="text-[15.5px] sm:text-[16px] font-semibold text-[var(--loa-text)] truncate">
                  {editingId ? 'Editar servicio' : 'Nuevo servicio'}
                </h3>
                <button
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-xl text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmit} autoComplete="off" className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className={labelCls}>Categoría</label>
                    <CustomSelect
                      value={form.category}
                      onChange={(val) => setForm((p) => ({ ...p, category: val }))}
                      options={CATEGORIES.map((c) => ({ value: c, label: c }))}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Estado</label>
                    <CustomSelect
                      value={form.status}
                      onChange={(val) => setForm((p) => ({ ...p, status: val as ServiceFormState['status'] }))}
                      options={[
                        { value: 'Activo', label: 'Activo' },
                        { value: 'Inactivo', label: 'Inactivo' },
                        { value: 'Pausado', label: 'Pausado' },
                      ]}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Nombre del servicio *</label>
                    <input
                      required
                      value={form.name}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder="Ej: Plan Fibra Home 200 Mbps"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Código interno *</label>
                    <input
                      required
                      value={form.internalCode}
                      onChange={(e) => setForm((p) => ({ ...p, internalCode: e.target.value.toUpperCase() }))}
                      placeholder="Ej: FIB-200"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Descripción</label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Detalles comerciales o técnicos del plan..."
                    className={`${inputCls} resize-none`}
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>Precio *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={form.price}
                      onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Moneda</label>
                    <CustomSelect
                      value={form.currency}
                      onChange={(val) => setForm((p) => ({ ...p, currency: val as ServiceFormState['currency'] }))}
                      options={[
                        { value: 'PEN', label: 'PEN (S/)' },
                        { value: 'USD', label: 'USD ($)' },
                        { value: 'EUR', label: 'EUR (€)' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Ciclo</label>
                    <CustomSelect
                      value={form.billingCycle}
                      onChange={(val) =>
                        setForm((p) => ({ ...p, billingCycle: val as ServiceFormState['billingCycle'] }))
                      }
                      options={[
                        { value: 'Mensual', label: 'Mensual' },
                        { value: 'Trimestral', label: 'Trimestral' },
                        { value: 'Semestral', label: 'Semestral' },
                        { value: 'Anual', label: 'Anual' },
                        { value: 'Único', label: 'Único' },
                      ]}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className={labelCls}>Velocidad de bajada (Mbps)</label>
                    <input
                      type="number"
                      min="0"
                      value={form.downloadSpeed}
                      onChange={(e) => setForm((p) => ({ ...p, downloadSpeed: e.target.value }))}
                      placeholder="Ej: 200"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Velocidad de subida (Mbps)</label>
                    <input
                      type="number"
                      min="0"
                      value={form.uploadSpeed}
                      onChange={(e) => setForm((p) => ({ ...p, uploadSpeed: e.target.value }))}
                      placeholder="Ej: 200"
                      className={inputCls}
                    />
                  </div>
                </div>

                {/* Características incluidas tipo lista */}
                <div className="space-y-2">
                  <label className={labelCls}>Características incluidas</label>
                  <div className="flex gap-2">
                    <input
                      value={featureInput}
                      onChange={(e) => setFeatureInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addFeature();
                        }
                      }}
                      placeholder="Ej: Router WiFi 6 en comodato, IP dinámica..."
                      className={inputCls}
                    />
                    <button
                      type="button"
                      onClick={addFeature}
                      className="px-4 py-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text)] shrink-0 cursor-pointer"
                    >
                      Agregar
                    </button>
                  </div>
                  {form.features.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {form.features.map((feat, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--loa-surface-muted)]/60 border border-[var(--loa-border)] text-[13px] text-[var(--loa-text)]"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Check size={14} className="text-[var(--loa-accent)] shrink-0" />
                            <span className="truncate">{feat}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => removeFeature(idx)}
                            className="p-1 text-[var(--loa-text-muted)] hover:text-rose-600 cursor-pointer shrink-0"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Producto destacado */}
                <div className="p-3.5 rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/35 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13.5px] font-medium text-[var(--loa-text)] flex items-center gap-1.5">
                      <Star size={14} className="text-amber-500" />
                      Producto destacado
                    </p>
                    <p className="text-[12px] text-[var(--loa-text-muted)]">
                      Aparece primero en el catálogo y al elegir servicio para nuevos clientes.
                    </p>
                  </div>
                  <GlobalCheckbox
                    checked={form.isFeatured}
                    onChange={(checked) => setForm((p) => ({ ...p, isFeatured: checked }))}
                  />
                </div>

                <div className="pt-3 border-t border-[var(--loa-border)] flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-2.5">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[13.5px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button type="submit" disabled={saving} className={`w-full sm:w-auto justify-center ${primaryBtn.className}`} style={primaryBtn.style}>
                    {saving ? <Loader2 size={15} className="animate-spin" /> : null}
                    {editingId ? 'Guardar cambios' : 'Crear servicio'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

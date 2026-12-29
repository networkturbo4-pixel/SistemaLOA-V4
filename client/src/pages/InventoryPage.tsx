import { useEffect, useState, useCallback, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Boxes,
  Barcode,
  Building2,
  History,
  ClipboardList,
  ArrowRightLeft,
  Plus,
  Search,
  Loader2,
  Pencil,
  Trash2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  FilterX,
  Package,
  X,
  ZoomIn,
  Tag,
  SlidersHorizontal,
} from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import type {
  InventoryCategoryItem,
  InventoryProductItem,
  InventoryProductListResponse,
} from '../types';
import { CustomSelect } from '../components/CustomSelect';
import { MobileCollapsibleCard } from '../components/MobileCollapsibleCard';
import { TableSelectionBar } from '../components/TableSelectionBar';
import { GlobalCheckbox } from '../components/GlobalCheckbox';
import { InventoryProductModal } from '../components/InventoryProductModal';
import { InventoryCategoriesDrawer } from '../components/InventoryCategoriesDrawer';
import { InventoryBarcodeTab } from '../components/InventoryBarcodeTab';
import { InventoryHistoryTab } from '../components/InventoryHistoryTab';
import { InventoryAssignTab } from '../components/InventoryAssignTab';
import { InventoryRequestsTab } from '../components/InventoryRequestsTab';

type InventoryTab = 'catalog' | 'barcodes' | 'assign' | 'fixed-assets' | 'history' | 'requests';

const TABS: { id: InventoryTab; label: string; icon: typeof Boxes; description: string }[] = [
  {
    id: 'catalog',
    label: 'Catálogo',
    icon: Boxes,
    description: 'Listado general de productos, stock, precios y ubicación.',
  },
  {
    id: 'barcodes',
    label: 'Código de barras',
    icon: Barcode,
    description: 'Generación, impresión y escaneo de etiquetas con código de barras.',
  },
  {
    id: 'assign',
    label: 'Asignar / Desasignar',
    icon: ArrowRightLeft,
    description: 'Asigna, devuelve o transfiere productos entre almacén y mochilas del personal.',
  },
  {
    id: 'fixed-assets',
    label: 'Activos fijos',
    icon: Building2,
    description: 'Control de equipos, herramientas y activos asignados a la empresa.',
  },
  {
    id: 'history',
    label: 'Historial',
    icon: History,
    description: 'Trazabilidad completa de entradas, salidas, compras, instalaciones y asignaciones.',
  },
  {
    id: 'requests',
    label: 'Solicitudes',
    icon: ClipboardList,
    description: 'Requerimientos de materiales y equipos enviados por técnicos y áreas.',
  },
];

const CATEGORIES = [
  'Equipos ONT',
  'Routers',
  'Cables',
  'Fibra Óptica',
  'Accesorios',
  'Herramientas',
  'Activos Fijos',
  'General',
  'Otros',
];

const STATUSES: InventoryProductItem['status'][] = ['Activo', 'Bajo stock', 'Agotado', 'Inactivo'];
const CURRENCY_SYMBOLS: Record<string, string> = { PEN: 'S/', USD: '$', EUR: '€' };
const PAGE_SIZES = [10, 25, 50];
const PRODUCT_TYPE_LABELS: Record<string, { label: string; cls: string }> = {
  SIMPLE: { label: 'Simple', cls: 'text-blue-600 dark:text-blue-400' },
  BULK: { label: 'A Granel', cls: 'text-violet-600 dark:text-violet-400' },
  EPP: { label: 'EPP', cls: 'text-amber-600 dark:text-amber-400' },
};

interface ColumnFilters {
  code: string;
  name: string;
  category: string;
  brand: string;
  barcode: string;
  location: string;
  stockFilter: string;
  priceMax: string;
  status: string;
}

const EMPTY_FILTERS: ColumnFilters = {
  code: '',
  name: '',
  category: 'Todos',
  brand: '',
  barcode: '',
  location: '',
  stockFilter: 'all',
  priceMax: '',
  status: 'Todos',
};

type SortField =
  | 'code'
  | 'name'
  | 'category'
  | 'brand'
  | 'barcode'
  | 'location'
  | 'stock'
  | 'salePrice'
  | 'status'
  | 'createdAt';

export function InventoryPage() {
  const { design, showToast, confirmAction, getButtonClasses, getBadgeClasses } = useDesign();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('inventario.crear');
  const canEdit = hasPermission('inventario.editar');
  const canDelete = hasPermission('inventario.eliminar');

  const [activeTab, setActiveTab] = useState<InventoryTab>('catalog');

  // Catalog state
  const [items, setItems] = useState<InventoryProductItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<ColumnFilters>(EMPTY_FILTERS);
  const [sortBy, setSortBy] = useState<SortField>('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryProductItem | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [categories, setCategories] = useState<InventoryCategoryItem[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [viewer, setViewer] = useState<{
    name: string;
    code: string;
    photos: string[];
    index: number;
  } | null>(null);

  useEffect(() => {
    if (!viewer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewer(null);
      if (e.key === 'ArrowRight') {
        setViewer((v) => (v ? { ...v, index: (v.index + 1) % v.photos.length } : null));
      }
      if (e.key === 'ArrowLeft') {
        setViewer((v) =>
          v ? { ...v, index: (v.index - 1 + v.photos.length) % v.photos.length } : null,
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewer]);

  const openImageViewer = (item: InventoryProductItem, startIdx = 0) => {
    if (!item.photos || item.photos.length === 0) return;
    setViewer({
      name: item.name,
      code: item.code,
      photos: item.photos,
      index: startIdx,
    });
  };

  const initializedRef = useRef(false);
  const primaryBtn = getButtonClasses();
  const colFilterCls =
    'w-full h-8 px-2.5 rounded-lg bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[12px] text-[var(--loa-text)] placeholder:text-[var(--loa-text-muted)] transition-colors';

  const activeColumnFilterCount =
    (filters.code.trim() !== '' ? 1 : 0) +
    (filters.name.trim() !== '' ? 1 : 0) +
    (filters.category !== 'Todos' ? 1 : 0) +
    (filters.brand.trim() !== '' ? 1 : 0) +
    (filters.barcode.trim() !== '' ? 1 : 0) +
    (filters.location.trim() !== '' ? 1 : 0) +
    (filters.stockFilter !== 'all' ? 1 : 0) +
    (filters.priceMax.trim() !== '' ? 1 : 0) +
    (filters.status !== 'Todos' ? 1 : 0);

  const hasActiveFilters = search.trim() !== '' || activeColumnFilterCount > 0;

  const fetchCategories = useCallback(async () => {
    try {
      const res = await apiRequest<{ categories: InventoryCategoryItem[] }>('/inventory/categories');
      setCategories(res.categories);
    } catch {
      // fallback a lista local si falla temporalmente
    }
  }, []);

  const fetchProducts = useCallback(
    async (
      targetPage: number,
      targetPageSize: number,
      q: string,
      f: ColumnFilters,
      sort: SortField,
      dir: 'asc' | 'desc',
      isInitial = false,
    ) => {
      if (isInitial) setLoading(true);
      else setFetching(true);

      try {
        const params = new URLSearchParams();
        params.set('page', String(targetPage));
        params.set('pageSize', String(targetPageSize));
        params.set('sortBy', sort);
        params.set('sortDir', dir);
        if (q.trim()) params.set('q', q.trim());
        if (f.code.trim()) params.set('code', f.code.trim());
        if (f.name.trim()) params.set('name', f.name.trim());
        if (f.category && f.category !== 'Todos') params.set('category', f.category);
        if (f.brand.trim()) params.set('brand', f.brand.trim());
        if (f.barcode.trim()) params.set('barcode', f.barcode.trim());
        if (f.location.trim()) params.set('location', f.location.trim());
        if (f.stockFilter && f.stockFilter !== 'all') params.set('stockFilter', f.stockFilter);
        if (f.priceMax.trim()) params.set('priceMax', f.priceMax.trim());
        if (f.status && f.status !== 'Todos') params.set('status', f.status);

        const res = await apiRequest<InventoryProductListResponse>(
          `/inventory/products?${params.toString()}`,
        );
        setItems(res.items);
        setTotal(res.total);
        setPage(res.page);
        setTotalPages(res.totalPages);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Error al cargar inventario', 'error');
      } finally {
        setLoading(false);
        setFetching(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    fetchProducts(1, pageSize, '', EMPTY_FILTERS, 'createdAt', 'desc', true);
    fetchCategories();
    initializedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced AJAX reload when search or column filters change (resets to page 1)
  useEffect(() => {
    if (!initializedRef.current) return;
    const t = setTimeout(() => {
      setSelectedIds([]);
      fetchProducts(1, pageSize, search, filters, sortBy, sortDir, false);
    }, 280);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, filters]);

  const handleSort = (field: SortField) => {
    const nextDir: 'asc' | 'desc' = sortBy === field && sortDir === 'asc' ? 'desc' : 'asc';
    setSortBy(field);
    setSortDir(nextDir);
    fetchProducts(page, pageSize, search, filters, field, nextDir, false);
  };

  const goToPage = (target: number) => {
    const clamped = Math.max(1, Math.min(totalPages, target));
    if (clamped === page) return;
    setSelectedIds([]);
    fetchProducts(clamped, pageSize, search, filters, sortBy, sortDir, false);
  };

  const handlePageSizeChange = (val: string) => {
    const next = Number(val) || 10;
    setPageSize(next);
    setSelectedIds([]);
    fetchProducts(1, next, search, filters, sortBy, sortDir, false);
  };

  const updateFilter = <K extends keyof ColumnFilters>(key: K, value: ColumnFilters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const clearAllFilters = () => {
    setSearch('');
    setFilters(EMPTY_FILTERS);
  };

  const allSelected = items.length > 0 && selectedIds.length === items.length;
  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const toggleSelectAll = () =>
    setSelectedIds((prev) => (prev.length === items.length ? [] : items.map((i) => i.id)));

  const openCreate = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const openEdit = (item: InventoryProductItem) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleEditSelected = () => {
    if (selectedIds.length !== 1) return;
    const item = items.find((i) => i.id === selectedIds[0]);
    if (item) openEdit(item);
  };

  const handleDelete = (item: InventoryProductItem) => {
    confirmAction({
      title: 'Eliminar producto',
      description: `¿Seguro que deseas eliminar "${item.name}" (${item.code})?`,
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        try {
          await apiRequest(`/inventory/products/${item.id}`, { method: 'DELETE' });
          showToast('Producto eliminado', 'success');
          setSelectedIds((prev) => prev.filter((id) => id !== item.id));
          await fetchProducts(page, pageSize, search, filters, sortBy, sortDir, false);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'No se pudo eliminar', 'error');
        }
      },
    });
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    confirmAction({
      title: count === 1 ? 'Eliminar producto' : `Eliminar ${count} productos`,
      description:
        count === 1
          ? '¿Seguro que deseas eliminar el producto seleccionado?'
          : `¿Seguro que deseas eliminar los ${count} productos seleccionados?`,
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        try {
          await Promise.all(
            selectedIds.map((id) => apiRequest(`/inventory/products/${id}`, { method: 'DELETE' })),
          );
          showToast(count === 1 ? 'Producto eliminado' : `${count} productos eliminados`, 'success');
          setSelectedIds([]);
          await fetchProducts(page, pageSize, search, filters, sortBy, sortDir, false);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'No se pudo eliminar', 'error');
        }
      },
    });
  };

  const statusTone = (status: string): 'mint' | 'peach' | 'neutral' => {
    if (status === 'Activo') return 'mint';
    if (status === 'Bajo stock' || status === 'Agotado') return 'peach';
    return 'neutral';
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortBy !== field) return <ArrowUpDown size={12} className="opacity-45 shrink-0" />;
    return sortDir === 'asc' ? (
      <ArrowUp size={12} className="text-[var(--loa-accent)] shrink-0" />
    ) : (
      <ArrowDown size={12} className="text-[var(--loa-accent)] shrink-0" />
    );
  };

  const isFloating = design.tableStyle === 'floating';
  const isBordered = design.tableStyle === 'bordered';
  const isStriped = design.tableStyle === 'striped';
  const isCompact = design.tableStyle === 'compact';

  const startIdx = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(total, page * pageSize);

  const pageNumbers: number[] = [];
  const maxVisible = 5;
  let pStart = Math.max(1, page - Math.floor(maxVisible / 2));
  const pEnd = Math.min(totalPages, pStart + maxVisible - 1);
  if (pEnd - pStart + 1 < maxVisible) pStart = Math.max(1, pEnd - maxVisible + 1);
  for (let i = pStart; i <= pEnd; i++) pageNumbers.push(i);

  const activeTabMeta = TABS.find((t) => t.id === activeTab)!;

  return (
    <div className="space-y-4">
      {/* Navegación por pestañas del módulo Inventario */}
      <div className="loa-card p-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  active
                    ? 'text-[var(--loa-text)]'
                    : 'text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="inventory-tab-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-[var(--loa-surface-muted)] border border-[var(--loa-border)]"
                  />
                )}
                <Icon size={15} strokeWidth={1.8} className="relative z-10 shrink-0" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'catalog' ? (
          <motion.div
            key="catalog"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="loa-card overflow-hidden"
          >
            {/* Barra superior: Buscador global AJAX + Filtros + Categorías en UNA fila + Nuevo producto */}
            <div className="p-4 sm:p-5 border-b border-[var(--loa-border)] flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <div className="relative flex-1 min-w-0">
                  <Search
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)] pointer-events-none"
                  />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar producto..."
                    className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-[var(--loa-surface-muted)]/60 border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13.5px] text-[var(--loa-text)] transition-colors"
                  />
                  {fetching && (
                    <Loader2
                      size={15}
                      className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-[var(--loa-text-muted)]"
                    />
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowFilters((v) => !v)}
                  title="Mostrar u ocultar filtros"
                  aria-label="Filtros"
                  className={`relative shrink-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 h-10 rounded-xl border text-[12.5px] font-medium cursor-pointer whitespace-nowrap transition-colors ${
                    showFilters || activeColumnFilterCount > 0
                      ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/50 text-[var(--loa-accent)]'
                      : 'border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)]'
                  }`}
                >
                  <SlidersHorizontal size={15} />
                  <span className="hidden sm:inline">Filtros</span>
                  {activeColumnFilterCount > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--loa-accent)] text-white text-[10.5px] font-semibold inline-flex items-center justify-center">
                      {activeColumnFilterCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setCategoriesOpen(true)}
                  title="Administrar categorías"
                  aria-label="Categorías"
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 h-10 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text)] cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Tag size={15} />
                  <span className="hidden sm:inline">Categorías</span>
                </button>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="hidden sm:inline-flex items-center gap-1.5 px-3 h-10 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium text-[var(--loa-text-secondary)] cursor-pointer whitespace-nowrap"
                  >
                    <FilterX size={14} />
                    Limpiar
                  </button>
                )}

                {canCreate && (
                  <button
                    onClick={openCreate}
                    className={`w-full sm:w-auto shrink-0 whitespace-nowrap ${primaryBtn.className}`}
                    style={primaryBtn.style}
                  >
                    <Plus size={15} />
                    Nuevo producto
                  </button>
                )}
              </div>
            </div>

            <TableSelectionBar
              selectedCount={selectedIds.length}
              totalCount={items.length}
              allSelected={allSelected}
              onToggleAll={toggleSelectAll}
              onClear={() => setSelectedIds([])}
              onEdit={handleEditSelected}
              onDelete={handleBulkDelete}
              canEdit={canEdit}
              canDelete={canDelete}
            />

            {/* Móvil: panel desplegable de filtros + cards colapsables */}
            <div className="md:hidden">
              <AnimatePresence initial={false}>
                {showFilters && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden border-b border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/30"
                  >
                    <div className="p-3.5 space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={filters.code}
                          onChange={(e) => updateFilter('code', e.target.value)}
                          placeholder="SKU..."
                          className={colFilterCls}
                        />
                        <input
                          value={filters.name}
                          onChange={(e) => updateFilter('name', e.target.value)}
                          placeholder="Nombre..."
                          className={colFilterCls}
                        />
                        <CustomSelect
                          compact
                          value={filters.category}
                          onChange={(v) => updateFilter('category', v)}
                          placeholder="Categoría"
                          options={[
                            { value: 'Todos', label: 'Todas las categorías' },
                            ...(categories.length > 0
                              ? categories.map((c) => c.name)
                              : CATEGORIES
                            ).map((c) => ({ value: c, label: c })),
                          ]}
                        />
                        <input
                          value={filters.brand}
                          onChange={(e) => updateFilter('brand', e.target.value)}
                          placeholder="Marca / modelo..."
                          className={colFilterCls}
                        />
                        <input
                          value={filters.barcode}
                          onChange={(e) => updateFilter('barcode', e.target.value)}
                          placeholder="Cód. barras..."
                          className={colFilterCls}
                        />
                        <input
                          value={filters.location}
                          onChange={(e) => updateFilter('location', e.target.value)}
                          placeholder="Ubicación..."
                          className={colFilterCls}
                        />
                        <CustomSelect
                          compact
                          value={filters.stockFilter}
                          onChange={(v) => updateFilter('stockFilter', v)}
                          placeholder="Stock"
                          options={[
                            { value: 'all', label: 'Stock: Todos' },
                            { value: 'ok', label: 'Con stock' },
                            { value: 'low', label: 'Bajo' },
                            { value: 'out', label: 'Agotado' },
                          ]}
                        />
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={filters.priceMax}
                          onChange={(e) => updateFilter('priceMax', e.target.value)}
                          placeholder="Precio máx..."
                          className={colFilterCls}
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <CustomSelect
                            compact
                            value={filters.status}
                            onChange={(v) => updateFilter('status', v)}
                            placeholder="Estado"
                            options={[
                              { value: 'Todos', label: 'Estado: Todos' },
                              ...STATUSES.map((s) => ({ value: s, label: s })),
                            ]}
                          />
                        </div>
                        {hasActiveFilters && (
                          <button
                            type="button"
                            onClick={clearAllFilters}
                            className="shrink-0 inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-[var(--loa-border)] bg-[var(--loa-surface)] text-[12px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                          >
                            <FilterX size={13} />
                            Limpiar
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {loading ? (
                <div className="py-16 flex items-center justify-center">
                  <Loader2 size={24} className="animate-spin text-[var(--loa-text-muted)]" />
                </div>
              ) : items.length === 0 ? (
                <div className="py-14 px-6 flex flex-col items-center text-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text-muted)]">
                    <Package size={22} strokeWidth={1.6} />
                  </div>
                  <p className="text-[14.5px] font-medium text-[var(--loa-text)]">
                    {hasActiveFilters
                      ? 'Sin productos que coincidan con los filtros'
                      : 'Aún no hay productos en el catálogo'}
                  </p>
                  {canCreate && !hasActiveFilters && (
                    <button onClick={openCreate} className={primaryBtn.className} style={primaryBtn.style}>
                      <Plus size={15} />
                      Registrar primer producto
                    </button>
                  )}
                </div>
              ) : (
                <div className="p-3 space-y-2.5">
                  {items.map((item) => (
                    <MobileCollapsibleCard
                      key={item.id}
                      selected={selectedIds.includes(item.id)}
                      leading={
                        <GlobalCheckbox
                          checked={selectedIds.includes(item.id)}
                          onChange={() => toggleSelect(item.id)}
                        />
                      }
                      header={
                        <div className="flex items-center gap-2.5 min-w-0">
                          {item.photos && item.photos.length > 0 ? (
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.stopPropagation();
                                openImageViewer(item, 0);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  openImageViewer(item, 0);
                                }
                              }}
                              className="group relative w-10 h-10 rounded-lg overflow-hidden border border-[var(--loa-border)] shrink-0 cursor-pointer block"
                              title="Ver imagen"
                            >
                              <img
                                src={item.photos[0]}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                                <ZoomIn size={13} />
                              </span>
                            </span>
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] flex items-center justify-center text-[var(--loa-text-muted)] shrink-0">
                              <Package size={16} strokeWidth={1.6} />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-semibold text-[var(--loa-text)] truncate">
                              {item.name}
                            </p>
                            <p className="text-[11.5px] text-[var(--loa-text-muted)] font-mono truncate mt-0.5">
                              {item.code} · Stock: {item.stock} {item.unit}
                            </p>
                          </div>
                        </div>
                      }
                      badge={<span className={getBadgeClasses(statusTone(item.status))}>{item.status}</span>}
                    >
                      <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
                        <div>
                          <span className="text-[var(--loa-text-muted)] block">Categoría</span>
                          <span className="font-medium text-[var(--loa-text)]">{item.category}</span>
                        </div>
                        <div>
                          <span className="text-[var(--loa-text-muted)] block">Marca / Modelo</span>
                          <span className="font-medium text-[var(--loa-text)]">
                            {[item.brand, item.model].filter(Boolean).join(' ') || '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[var(--loa-text-muted)] block">Cód. Barras</span>
                          <span className="font-mono text-[var(--loa-text)]">{item.barcode || '—'}</span>
                        </div>
                        <div>
                          <span className="text-[var(--loa-text-muted)] block">Ubicación</span>
                          <span className="font-medium text-[var(--loa-text)]">{item.location || '—'}</span>
                        </div>
                        <div>
                          <span className="text-[var(--loa-text-muted)] block">Precio venta</span>
                          <span className="font-semibold text-[var(--loa-text)] tabular-nums">
                            {CURRENCY_SYMBOLS[item.currency] || item.currency} {Number(item.salePrice).toFixed(2)}
                          </span>
                        </div>
                      </div>
                      {(canEdit || canDelete) && (
                        <div className="pt-2 border-t border-[var(--loa-border)] flex justify-end gap-1.5">
                          {canEdit && (
                            <button
                              onClick={() => openEdit(item)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] text-[12.5px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                            >
                              <Pencil size={13} />
                              Editar
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => handleDelete(item)}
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
              )}
            </div>

            {/* Escritorio: tabla con filtros por cada columna + ordenamiento */}
            <div className="hidden md:block overflow-x-auto">
              <table
                className={`w-full text-left border-collapse ${
                  isFloating ? 'border-separate border-spacing-y-1.5 px-2' : ''
                }`}
              >
                <thead>
                  {/* Fila de encabezados con ordenamiento */}
                  <tr className="bg-[var(--loa-surface-muted)]/60 border-b border-[var(--loa-border)] text-[11.5px] font-semibold uppercase tracking-wide text-[var(--loa-text-secondary)]">
                    <th className={`w-10 ${isCompact ? 'py-2 px-3' : 'py-3 px-4'}`}>
                      <GlobalCheckbox checked={allSelected} onChange={toggleSelectAll} />
                    </th>
                    <th className={isCompact ? 'py-2 px-2.5' : 'py-3 px-3'}>
                      <button
                        type="button"
                        onClick={() => handleSort('code')}
                        className="inline-flex items-center gap-1 hover:text-[var(--loa-text)] cursor-pointer whitespace-nowrap"
                      >
                        Código <SortIcon field="code" />
                      </button>
                    </th>
                    <th className={isCompact ? 'py-2 px-2.5' : 'py-3 px-3'}>
                      <button
                        type="button"
                        onClick={() => handleSort('name')}
                        className="inline-flex items-center gap-1 hover:text-[var(--loa-text)] cursor-pointer whitespace-nowrap"
                      >
                        Producto <SortIcon field="name" />
                      </button>
                    </th>
                    <th className={isCompact ? 'py-2 px-2.5' : 'py-3 px-3'}>
                      <button
                        type="button"
                        onClick={() => handleSort('category')}
                        className="inline-flex items-center gap-1 hover:text-[var(--loa-text)] cursor-pointer whitespace-nowrap"
                      >
                        Categoría <SortIcon field="category" />
                      </button>
                    </th>
                    <th className={isCompact ? 'py-2 px-2.5' : 'py-3 px-3'}>
                      <button
                        type="button"
                        onClick={() => handleSort('brand')}
                        className="inline-flex items-center gap-1 hover:text-[var(--loa-text)] cursor-pointer whitespace-nowrap"
                      >
                        Marca / Modelo <SortIcon field="brand" />
                      </button>
                    </th>
                    <th className={isCompact ? 'py-2 px-2.5' : 'py-3 px-3'}>
                      <button
                        type="button"
                        onClick={() => handleSort('barcode')}
                        className="inline-flex items-center gap-1 hover:text-[var(--loa-text)] cursor-pointer whitespace-nowrap"
                      >
                        Cód. Barras <SortIcon field="barcode" />
                      </button>
                    </th>
                    <th className={isCompact ? 'py-2 px-2.5' : 'py-3 px-3'}>
                      <button
                        type="button"
                        onClick={() => handleSort('location')}
                        className="inline-flex items-center gap-1 hover:text-[var(--loa-text)] cursor-pointer whitespace-nowrap"
                      >
                        Ubicación <SortIcon field="location" />
                      </button>
                    </th>
                    <th className={isCompact ? 'py-2 px-2.5' : 'py-3 px-3'}>
                      <button
                        type="button"
                        onClick={() => handleSort('stock')}
                        className="inline-flex items-center gap-1 hover:text-[var(--loa-text)] cursor-pointer whitespace-nowrap"
                      >
                        Stock <SortIcon field="stock" />
                      </button>
                    </th>
                    <th className={isCompact ? 'py-2 px-2.5' : 'py-3 px-3'}>
                      <button
                        type="button"
                        onClick={() => handleSort('salePrice')}
                        className="inline-flex items-center gap-1 hover:text-[var(--loa-text)] cursor-pointer whitespace-nowrap"
                      >
                        Precio <SortIcon field="salePrice" />
                      </button>
                    </th>
                    <th className={isCompact ? 'py-2 px-2.5' : 'py-3 px-3'}>
                      <button
                        type="button"
                        onClick={() => handleSort('status')}
                        className="inline-flex items-center gap-1 hover:text-[var(--loa-text)] cursor-pointer whitespace-nowrap"
                      >
                        Estado <SortIcon field="status" />
                      </button>
                    </th>
                    {(canEdit || canDelete) && (
                      <th className={`text-right ${isCompact ? 'py-2 px-3' : 'py-3 px-4'}`}>Acciones</th>
                    )}
                  </tr>

                  {/* Fila de filtros de búsqueda por cada columna (visible al activar "Filtros") */}
                  {showFilters && (
                  <tr className="bg-[var(--loa-surface-muted)]/30 border-b border-[var(--loa-border)]">
                    <th className="py-2 px-4" />
                    <th className="py-2 px-2.5">
                      <input
                        value={filters.code}
                        onChange={(e) => updateFilter('code', e.target.value)}
                        placeholder="SKU..."
                        className={`${colFilterCls} min-w-[82px]`}
                      />
                    </th>
                    <th className="py-2 px-2.5">
                      <input
                        value={filters.name}
                        onChange={(e) => updateFilter('name', e.target.value)}
                        placeholder="Nombre..."
                        className={`${colFilterCls} min-w-[120px]`}
                      />
                    </th>
                    <th className="py-2 px-2.5 min-w-[130px]">
                      <CustomSelect
                        compact
                        value={filters.category}
                        onChange={(v) => updateFilter('category', v)}
                        options={[
                          { value: 'Todos', label: 'Todas' },
                          ...(categories.length > 0
                            ? categories.map((c) => c.name)
                            : CATEGORIES
                          ).map((c) => ({ value: c, label: c })),
                        ]}
                      />
                    </th>
                    <th className="py-2 px-2.5">
                      <input
                        value={filters.brand}
                        onChange={(e) => updateFilter('brand', e.target.value)}
                        placeholder="Marca / mod..."
                        className={`${colFilterCls} min-w-[100px]`}
                      />
                    </th>
                    <th className="py-2 px-2.5">
                      <input
                        value={filters.barcode}
                        onChange={(e) => updateFilter('barcode', e.target.value)}
                        placeholder="Barras..."
                        className={`${colFilterCls} min-w-[96px]`}
                      />
                    </th>
                    <th className="py-2 px-2.5">
                      <input
                        value={filters.location}
                        onChange={(e) => updateFilter('location', e.target.value)}
                        placeholder="Almacén..."
                        className={`${colFilterCls} min-w-[96px]`}
                      />
                    </th>
                    <th className="py-2 px-2.5 min-w-[104px]">
                      <CustomSelect
                        compact
                        value={filters.stockFilter}
                        onChange={(v) => updateFilter('stockFilter', v)}
                        options={[
                          { value: 'all', label: 'Todos' },
                          { value: 'ok', label: 'Con stock' },
                          { value: 'low', label: 'Bajo' },
                          { value: 'out', label: 'Agotado' },
                        ]}
                      />
                    </th>
                    <th className="py-2 px-2.5">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={filters.priceMax}
                        onChange={(e) => updateFilter('priceMax', e.target.value)}
                        placeholder="Máx..."
                        className={`${colFilterCls} min-w-[78px]`}
                      />
                    </th>
                    <th className="py-2 px-2.5 min-w-[112px]">
                      <CustomSelect
                        compact
                        value={filters.status}
                        onChange={(v) => updateFilter('status', v)}
                        options={[
                          { value: 'Todos', label: 'Todos' },
                          ...STATUSES.map((s) => ({ value: s, label: s })),
                        ]}
                      />
                    </th>
                    {(canEdit || canDelete) && (
                      <th className="py-2 px-4 text-right">
                        {hasActiveFilters && (
                          <button
                            type="button"
                            onClick={clearAllFilters}
                            title="Limpiar filtros"
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-muted)] cursor-pointer"
                          >
                            <FilterX size={13} />
                          </button>
                        )}
                      </th>
                    )}
                  </tr>
                  )}
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={canEdit || canDelete ? 11 : 10} className="py-16 text-center">
                        <Loader2 size={22} className="animate-spin text-[var(--loa-text-muted)] mx-auto" />
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={canEdit || canDelete ? 11 : 10} className="py-16 px-6 text-center">
                        <div className="flex flex-col items-center gap-2.5">
                          <div className="w-12 h-12 rounded-2xl bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text-muted)]">
                            <Package size={22} strokeWidth={1.6} />
                          </div>
                          <p className="text-[14.5px] font-medium text-[var(--loa-text)]">
                            {hasActiveFilters
                              ? 'Sin productos que coincidan con la búsqueda o filtros'
                              : 'Aún no hay productos registrados'}
                          </p>
                          <p className="text-[12.5px] text-[var(--loa-text-muted)] max-w-sm">
                            {hasActiveFilters
                              ? 'Prueba limpiando los filtros de columna o cambiando el término de búsqueda.'
                              : 'Agrega equipos, materiales y productos para controlar tu inventario.'}
                          </p>
                          {canCreate && !hasActiveFilters && (
                            <button onClick={openCreate} className={primaryBtn.className} style={primaryBtn.style}>
                              <Plus size={15} />
                              Crear primer producto
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    items.map((item, idx) => {
                      const selected = selectedIds.includes(item.id);
                      const rowBg = selected
                        ? 'bg-[var(--loa-accent-soft)]/35'
                        : isStriped && idx % 2 === 1
                          ? 'bg-[var(--loa-surface-muted)]/35'
                          : 'bg-[var(--loa-surface)]';
                      const cellBorder = isBordered
                        ? 'border border-[var(--loa-border)]'
                        : 'border-b border-[var(--loa-border)]';
                      const pad = isCompact ? 'py-2 px-2.5' : 'py-3 px-3';

                      return (
                        <tr
                          key={item.id}
                          className={`${rowBg} hover:bg-[var(--loa-surface-hover)]/70 transition-colors ${
                            fetching ? 'opacity-65' : ''
                          }`}
                        >
                          <td className={`${cellBorder} ${isCompact ? 'py-2 px-3' : 'py-3 px-4'}`}>
                            <GlobalCheckbox checked={selected} onChange={() => toggleSelect(item.id)} />
                          </td>
                          <td className={`${cellBorder} ${pad} font-mono text-[12px] font-semibold text-[var(--loa-text)] whitespace-nowrap`}>
                            {item.code}
                          </td>
                          <td className={`${cellBorder} ${pad} min-w-[200px]`}>
                            <div className="flex items-center gap-2.5">
                              {item.photos && item.photos.length > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => openImageViewer(item, 0)}
                                  title="Ver imagen en visor"
                                  className="group relative w-9 h-9 rounded-lg overflow-hidden border border-[var(--loa-border)] shrink-0 cursor-pointer bg-[var(--loa-surface-muted)]"
                                >
                                  <img
                                    src={item.photos[0]}
                                    alt={item.name}
                                    className="w-full h-full object-cover"
                                  />
                                  <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                                    <ZoomIn size={13} />
                                  </span>
                                  {item.photos.length > 1 && (
                                    <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/65 text-white text-[9px] font-semibold leading-tight">
                                      +{item.photos.length - 1}
                                    </span>
                                  )}
                                </button>
                              ) : (
                                <div className="w-9 h-9 rounded-lg bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] flex items-center justify-center text-[var(--loa-text-muted)] shrink-0">
                                  <Package size={15} strokeWidth={1.6} />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="text-[13.5px] font-medium text-[var(--loa-text)] leading-tight truncate">
                                  {item.name}
                                </p>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span
                                    className={`text-[10.5px] font-semibold ${
                                      PRODUCT_TYPE_LABELS[item.productType || 'SIMPLE']?.cls ||
                                      'text-[var(--loa-text-muted)]'
                                    }`}
                                  >
                                    {PRODUCT_TYPE_LABELS[item.productType || 'SIMPLE']?.label || 'Simple'}
                                  </span>
                                  {item.isFixedAsset && (
                                    <span className="text-[10.5px] font-medium text-[var(--loa-accent)]">
                                      · Activo fijo
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className={`${cellBorder} ${pad} text-[12.5px] text-[var(--loa-text-secondary)] whitespace-nowrap`}>
                            {item.category}
                          </td>
                          <td className={`${cellBorder} ${pad} text-[12.5px] text-[var(--loa-text-secondary)]`}>
                            {[item.brand, item.model].filter(Boolean).join(' · ') || '—'}
                          </td>
                          <td className={`${cellBorder} ${pad} font-mono text-[12px] text-[var(--loa-text-secondary)] whitespace-nowrap`}>
                            {item.barcode || '—'}
                          </td>
                          <td className={`${cellBorder} ${pad} text-[12.5px] text-[var(--loa-text-secondary)] whitespace-nowrap`}>
                            {item.location || '—'}
                          </td>
                          <td className={`${cellBorder} ${pad} text-[13px] font-semibold tabular-nums whitespace-nowrap`}>
                            <span
                              className={
                                item.stock <= 0
                                  ? 'text-rose-600'
                                  : item.minStock > 0 && item.stock <= item.minStock
                                    ? 'text-amber-600'
                                    : 'text-[var(--loa-text)]'
                              }
                            >
                              {item.stock}
                            </span>{' '}
                            <span className="text-[11px] font-normal text-[var(--loa-text-muted)]">
                              {item.unit}
                            </span>
                          </td>
                          <td className={`${cellBorder} ${pad} text-[13px] font-semibold text-[var(--loa-text)] tabular-nums whitespace-nowrap`}>
                            {CURRENCY_SYMBOLS[item.currency] || item.currency} {Number(item.salePrice).toFixed(2)}
                          </td>
                          <td className={`${cellBorder} ${pad} whitespace-nowrap`}>
                            <span className={getBadgeClasses(statusTone(item.status))}>{item.status}</span>
                          </td>
                          {(canEdit || canDelete) && (
                            <td className={`${cellBorder} ${isCompact ? 'py-2 px-3' : 'py-3 px-4'} text-right whitespace-nowrap`}>
                              <div className="inline-flex items-center gap-1">
                                {canEdit && (
                                  <button
                                    onClick={() => openEdit(item)}
                                    title="Editar producto"
                                    className="p-1.5 rounded-lg border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] cursor-pointer"
                                  >
                                    <Pencil size={13} />
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    onClick={() => handleDelete(item)}
                                    title="Eliminar producto"
                                    className="p-1.5 rounded-lg border border-[var(--loa-border)] hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 cursor-pointer"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Paginación */}
            <div className="px-4 sm:px-5 py-3.5 border-t border-[var(--loa-border)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-[var(--loa-surface-muted)]/20">
              <div className="flex items-center gap-3 text-[12.5px] text-[var(--loa-text-secondary)]">
                <span>
                  Mostrando <strong className="text-[var(--loa-text)]">{startIdx}</strong>–
                  <strong className="text-[var(--loa-text)]">{endIdx}</strong> de{' '}
                  <strong className="text-[var(--loa-text)]">{total}</strong> producto{total === 1 ? '' : 's'}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="hidden sm:inline text-[var(--loa-text-muted)]">Filas:</span>
                  <div className="w-[72px]">
                    <CustomSelect
                      compact
                      value={String(pageSize)}
                      onChange={handlePageSizeChange}
                      options={PAGE_SIZES.map((s) => ({ value: String(s), label: String(s) }))}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 self-end sm:self-auto">
                <button
                  onClick={() => goToPage(1)}
                  disabled={page <= 1 || fetching}
                  className="w-8 h-8 rounded-lg border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-[var(--loa-text-secondary)] cursor-pointer"
                  aria-label="Primera página"
                >
                  <ChevronsLeft size={14} />
                </button>
                <button
                  onClick={() => goToPage(page - 1)}
                  disabled={page <= 1 || fetching}
                  className="w-8 h-8 rounded-lg border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-[var(--loa-text-secondary)] cursor-pointer"
                  aria-label="Página anterior"
                >
                  <ChevronLeft size={14} />
                </button>

                {pageNumbers.map((num) => (
                  <button
                    key={num}
                    onClick={() => goToPage(num)}
                    disabled={fetching}
                    className={`min-w-8 h-8 px-2 rounded-lg text-[12.5px] font-medium transition-colors cursor-pointer ${
                      num === page
                        ? 'bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)]'
                        : 'border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)]'
                    }`}
                  >
                    {num}
                  </button>
                ))}

                <button
                  onClick={() => goToPage(page + 1)}
                  disabled={page >= totalPages || fetching}
                  className="w-8 h-8 rounded-lg border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-[var(--loa-text-secondary)] cursor-pointer"
                  aria-label="Página siguiente"
                >
                  <ChevronRight size={14} />
                </button>
                <button
                  onClick={() => goToPage(totalPages)}
                  disabled={page >= totalPages || fetching}
                  className="w-8 h-8 rounded-lg border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-[var(--loa-text-secondary)] cursor-pointer"
                  aria-label="Última página"
                >
                  <ChevronsRight size={14} />
                </button>
              </div>
            </div>
          </motion.div>
        ) : activeTab === 'barcodes' ? (
          <motion.div
            key="barcodes"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
          >
            <InventoryBarcodeTab />
          </motion.div>
        ) : activeTab === 'assign' ? (
          <motion.div
            key="assign"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
          >
            <InventoryAssignTab />
          </motion.div>
        ) : activeTab === 'history' ? (
          <motion.div
            key="history"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
          >
            <InventoryHistoryTab />
          </motion.div>
        ) : activeTab === 'requests' ? (
          <motion.div
            key="requests"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
          >
            <InventoryRequestsTab />
          </motion.div>
        ) : (
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="loa-card py-20 px-6 flex flex-col items-center text-center gap-3"
          >
            <div className="w-14 h-14 rounded-2xl bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text-muted)]">
              <activeTabMeta.icon size={26} strokeWidth={1.6} />
            </div>
            <h3 className="text-[16px] font-semibold text-[var(--loa-text)]">
              {activeTabMeta.label}
            </h3>
            <p className="text-[13px] text-[var(--loa-text-muted)] max-w-md">
              {activeTabMeta.description}
            </p>
            <span className="mt-1 px-3 py-1 rounded-full bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] text-[11.5px] font-medium text-[var(--loa-text-secondary)]">
              Módulo listo para la siguiente fase
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <InventoryProductModal
        open={modalOpen}
        editingItem={editingItem}
        categories={categories}
        onClose={() => setModalOpen(false)}
        onSaved={() => fetchProducts(page, pageSize, search, filters, sortBy, sortDir, false)}
      />

      <InventoryCategoriesDrawer
        open={categoriesOpen}
        categories={categories}
        onClose={() => setCategoriesOpen(false)}
        onChanged={async () => {
          await fetchCategories();
          await fetchProducts(page, pageSize, search, filters, sortBy, sortDir, false);
        }}
        canEdit={canEdit || canCreate}
        canDelete={canDelete}
      />

      {/* Visor de Imágenes (Lightbox) */}
      <AnimatePresence>
        {viewer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-4"
            onClick={() => setViewer(null)}
          >
            {/* Header superior */}
            <div
              className="w-full max-w-4xl flex items-center justify-between gap-3 mb-3 text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="min-w-0">
                <p className="text-[15px] font-semibold truncate">{viewer.name}</p>
                <p className="text-[12px] text-white/70 font-mono">
                  {viewer.code} · {viewer.index + 1} / {viewer.photos.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewer(null)}
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                aria-label="Cerrar visor"
              >
                <X size={18} />
              </button>
            </div>

            {/* Imagen principal con flechas */}
            <div
              className="relative w-full max-w-4xl flex-1 max-h-[70vh] flex items-center justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              {viewer.photos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setViewer((v) =>
                      v ? { ...v, index: (v.index - 1 + v.photos.length) % v.photos.length } : null,
                    )
                  }
                  className="absolute left-2 sm:left-4 z-10 w-10 h-10 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer transition-colors"
                  aria-label="Imagen anterior"
                >
                  <ChevronLeft size={20} />
                </button>
              )}

              <motion.img
                key={viewer.photos[viewer.index]}
                initial={{ opacity: 0.4, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.16 }}
                src={viewer.photos[viewer.index]}
                alt={`${viewer.name} ${viewer.index + 1}`}
                className="max-w-full max-h-[70vh] object-contain rounded-2xl shadow-2xl bg-black/20"
              />

              {viewer.photos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setViewer((v) => (v ? { ...v, index: (v.index + 1) % v.photos.length } : null))
                  }
                  className="absolute right-2 sm:right-4 z-10 w-10 h-10 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer transition-colors"
                  aria-label="Siguiente imagen"
                >
                  <ChevronRight size={20} />
                </button>
              )}
            </div>

            {/* Tira de miniaturas si hay más de 1 foto */}
            {viewer.photos.length > 1 && (
              <div
                className="mt-4 flex items-center gap-2 overflow-x-auto max-w-full p-1"
                onClick={(e) => e.stopPropagation()}
              >
                {viewer.photos.map((src, idx) => (
                  <button
                    key={`${idx}-${src.slice(0, 12)}`}
                    type="button"
                    onClick={() => setViewer((v) => (v ? { ...v, index: idx } : null))}
                    className={`w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                      idx === viewer.index
                        ? 'border-white scale-105'
                        : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={src} alt={`Miniatura ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
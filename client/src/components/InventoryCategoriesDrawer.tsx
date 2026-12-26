import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Plus, Pencil, Trash2, Check, Tag, Loader2 } from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import { apiRequest } from '../lib/api';
import type { InventoryCategoryItem } from '../types';

const PRESET_COLORS = [
  '#2563EB',
  '#7C3AED',
  '#0891B2',
  '#059669',
  '#D97706',
  '#DC2626',
  '#4F46E5',
  '#64748B',
];

interface InventoryCategoriesDrawerProps {
  open: boolean;
  categories: InventoryCategoryItem[];
  onClose: () => void;
  onChanged: () => void | Promise<void>;
  canEdit?: boolean;
  canDelete?: boolean;
}

export function InventoryCategoriesDrawer({
  open,
  categories,
  onClose,
  onChanged,
  canEdit = true,
  canDelete = true,
}: InventoryCategoriesDrawerProps) {
  const { showToast, confirmAction, getButtonClasses } = useDesign();
  const primaryBtn = getButtonClasses();

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newColor, setNewColor] = useState(PRESET_COLORS[0]);
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editColor, setEditColor] = useState(PRESET_COLORS[0]);
  const [savingEdit, setSavingEdit] = useState(false);

  const inputCls =
    'w-full h-9 px-3 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13px] text-[var(--loa-text)] placeholder:text-[var(--loa-text-muted)] transition-colors';

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      await apiRequest('/inventory/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc.trim(),
          color: newColor,
        }),
      });
      setNewName('');
      setNewDesc('');
      setNewColor(PRESET_COLORS[0]);
      showToast('Categoría creada', 'success');
      await onChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al crear categoría', 'error');
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (cat: InventoryCategoryItem) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditDesc(cat.description || '');
    setEditColor(cat.color || PRESET_COLORS[0]);
  };

  const handleSaveEdit = async (e: FormEvent, id: string) => {
    e.preventDefault();
    if (!editName.trim()) return;
    setSavingEdit(true);
    try {
      await apiRequest(`/inventory/categories/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editName.trim(),
          description: editDesc.trim(),
          color: editColor,
        }),
      });
      setEditingId(null);
      showToast('Categoría actualizada', 'success');
      await onChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al actualizar categoría', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = (cat: InventoryCategoryItem) => {
    confirmAction({
      title: 'Eliminar categoría',
      description: `¿Seguro que deseas eliminar "${cat.name}"? Los productos que la tengan asignada conservarán el texto.`,
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        try {
          await apiRequest(`/inventory/categories/${cat.id}`, { method: 'DELETE' });
          showToast('Categoría eliminada', 'success');
          await onChanged();
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Error al eliminar', 'error');
        }
      },
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[95] flex justify-end p-3 bg-black/40 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ x: '100%', opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.6 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            className="w-full max-w-[400px] h-full bg-[var(--loa-surface)] border border-[var(--loa-border)] rounded-[22px] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-[var(--loa-border)]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text)]">
                  <Tag size={15} />
                </div>
                <div>
                  <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)] leading-tight">
                    Categorías
                  </h3>
                  <p className="text-[11.5px] text-[var(--loa-text-muted)]">
                    {categories.length} registrada{categories.length === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                aria-label="Cerrar panel"
              >
                <X size={18} />
              </button>
            </div>

            {/* Formulario Crear nueva categoría */}
            {canEdit && (
              <form
                onSubmit={handleCreate}
                className="shrink-0 p-4 border-b border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/30 space-y-2.5"
              >
                <p className="text-[12px] font-semibold text-[var(--loa-text)]">
                  Nueva categoría
                </p>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nombre (ej. Conectores SC/APC)"
                  className={inputCls}
                />
                <input
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Descripción breve (opcional)"
                  className={inputCls}
                />
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-1.5">
                    {PRESET_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNewColor(c)}
                        style={{ backgroundColor: c }}
                        className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                          newColor === c
                            ? 'ring-2 ring-offset-2 ring-[var(--loa-text)] scale-110'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                        aria-label={`Color ${c}`}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={creating}
                    className={`${primaryBtn.className} !h-9 !px-3.5 !text-[12.5px] shrink-0`}
                    style={primaryBtn.style}
                  >
                    {creating ? <Loader2 size={13} className="animate-spin" /> : <Plus size={14} />}
                    Crear
                  </button>
                </div>
              </form>
            )}

            {/* Lista de categorías */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
              {categories.length === 0 ? (
                <div className="py-14 text-center text-[13px] text-[var(--loa-text-muted)]">
                  No hay categorías todavía.
                </div>
              ) : (
                categories.map((cat) => {
                  const isEditing = editingId === cat.id;
                  return (
                    <div
                      key={cat.id}
                      className="p-3 rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:border-[var(--loa-border-strong)] transition-colors"
                    >
                      {isEditing ? (
                        <form
                          onSubmit={(e) => handleSaveEdit(e, cat.id)}
                          className="space-y-2"
                        >
                          <input
                            required
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            placeholder="Nombre de categoría"
                            className={inputCls}
                          />
                          <input
                            value={editDesc}
                            onChange={(e) => setEditDesc(e.target.value)}
                            placeholder="Descripción (opcional)"
                            className={inputCls}
                          />
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <div className="flex items-center gap-1.5">
                              {PRESET_COLORS.map((c) => (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() => setEditColor(c)}
                                  style={{ backgroundColor: c }}
                                  className={`w-4 h-4 rounded-full cursor-pointer ${
                                    editColor === c ? 'ring-2 ring-offset-1 ring-[var(--loa-text)]' : 'opacity-65'
                                  }`}
                                />
                              ))}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="px-2.5 h-8 rounded-lg border border-[var(--loa-border)] text-[12px] text-[var(--loa-text-secondary)] cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="submit"
                                disabled={savingEdit}
                                className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-[var(--loa-accent)] text-white text-[12px] font-medium cursor-pointer"
                              >
                                {savingEdit ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                                Guardar
                              </button>
                            </div>
                          </div>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: cat.color || '#2563EB' }}
                            />
                            <div className="min-w-0">
                              <p className="text-[13.5px] font-semibold text-[var(--loa-text)] truncate">
                                {cat.name}
                              </p>
                              {cat.description && (
                                <p className="text-[11.5px] text-[var(--loa-text-muted)] truncate">
                                  {cat.description}
                                </p>
                              )}
                            </div>
                          </div>
                          {(canEdit || canDelete) && (
                            <div className="flex items-center gap-1 shrink-0">
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => startEdit(cat)}
                                  title="Editar categoría"
                                  className="p-1.5 rounded-lg border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] cursor-pointer"
                                >
                                  <Pencil size={13} />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => handleDelete(cat)}
                                  title="Eliminar categoría"
                                  className="p-1.5 rounded-lg border border-[var(--loa-border)] hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 cursor-pointer"
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

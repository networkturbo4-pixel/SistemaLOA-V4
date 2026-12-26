import { useState, useEffect, useMemo, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, ShieldCheck, X, Save } from 'lucide-react';
import type { PermissionItem, RoleDefinition } from '../types';
import { useDesign } from '../context/DesignContext';
import { GlobalCheckbox } from './GlobalCheckbox';

interface RoleFormModalProps {
  open: boolean;
  editingRole: RoleDefinition | null;
  catalog: PermissionItem[];
  onClose: () => void;
  onSubmit: (payload: { name: string; description: string; permissions: string[] }, id: string | null) => Promise<void>;
}

export function RoleFormModal({
  open,
  editingRole,
  catalog,
  onClose,
  onSubmit,
}: RoleFormModalProps) {
  const { getButtonClasses } = useDesign();
  const primaryBtn = getButtonClasses();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [perms, setPerms] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSearch('');
    if (editingRole) {
      setName(editingRole.name);
      setDescription(editingRole.description || '');
      setPerms(Array.isArray(editingRole.permissions) ? editingRole.permissions : []);
    } else {
      setName('');
      setDescription('');
      setPerms(['dashboard.ver']);
    }
  }, [open, editingRole]);

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = new Map<string, PermissionItem[]>();
    for (const item of catalog) {
      if (
        q &&
        !item.label.toLowerCase().includes(q) &&
        !item.module.toLowerCase().includes(q) &&
        !item.key.toLowerCase().includes(q)
      ) {
        continue;
      }
      const list = map.get(item.module) || [];
      list.push(item);
      map.set(item.module, list);
    }
    return Array.from(map.entries());
  }, [catalog, search]);

  const togglePerm = (key: string) => {
    setPerms((prev) => (prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]));
  };

  const toggleGroup = (items: PermissionItem[]) => {
    const keys = items.map((i) => i.key);
    const allChecked = keys.every((k) => perms.includes(k));
    if (allChecked) {
      setPerms((prev) => prev.filter((k) => !keys.includes(k)));
    } else {
      setPerms((prev) => Array.from(new Set([...prev, ...keys])));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit(
        { name: name.trim(), description: description.trim(), permissions: perms },
        editingRole?.id || null,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13.5px] text-[var(--loa-text)] transition-colors';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[90] flex items-center justify-center p-2.5 sm:p-5 bg-black/45 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            className="w-full max-w-2xl max-h-[92dvh] sm:max-h-[90vh] bg-[var(--loa-bg)] border border-[var(--loa-border)] rounded-2xl sm:rounded-[24px] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="shrink-0 flex items-center justify-between gap-2 px-4 sm:px-6 py-3.5 sm:py-4 bg-[var(--loa-surface)] border-b border-[var(--loa-border)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)] flex items-center justify-center shrink-0">
                  <ShieldCheck size={18} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[16px] font-semibold text-[var(--loa-text)] truncate">
                    {editingRole ? `Editar rol: ${editingRole.name}` : 'Crear nuevo rol'}
                  </h3>
                  <p className="text-[12px] text-[var(--loa-text-muted)]">
                    {perms.length} de {catalog.length} permisos activos
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                aria-label="Cerrar modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <form
              id="loa-role-form"
              onSubmit={handleSubmit}
              autoComplete="off"
              className="flex-1 overflow-y-auto p-5 space-y-4"
            >
              {/* Datos básicos */}
              <div className="loa-card p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[12px] font-semibold text-[var(--loa-text)] mb-1.5">
                    Nombre del rol *
                  </label>
                  <input
                    required
                    disabled={editingRole?.isSystem}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej: Analista Comercial"
                    className={`${inputCls} disabled:opacity-60`}
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[var(--loa-text)] mb-1.5">
                    Descripción breve
                  </label>
                  <input
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ej: Acceso a reportes y usuarios"
                    className={inputCls}
                  />
                </div>
              </div>

              {/* Barra rápida de permisos */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)]" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filtrar permisos..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13px] text-[var(--loa-text)]"
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPerms(catalog.map((c) => c.key))}
                    className="px-3 py-2 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium text-[var(--loa-text)] cursor-pointer"
                  >
                    Marcar todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setPerms([])}
                    className="px-3 py-2 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                  >
                    Limpiar
                  </button>
                </div>
              </div>

              {/* Matriz agrupada por módulo */}
              <div className="space-y-3">
                {grouped.map(([moduleName, items]) => {
                  const activeCount = items.filter((i) => perms.includes(i.key)).length;
                  const allChecked = activeCount === items.length;
                  return (
                    <div key={moduleName} className="loa-card overflow-hidden">
                      <div className="px-4 py-2.5 border-b border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/40 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-semibold text-[var(--loa-text)]">
                            {moduleName}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-md bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[10.5px] font-medium text-[var(--loa-text-muted)] tabular-nums">
                            {activeCount}/{items.length}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleGroup(items)}
                          className="text-[11.5px] font-medium text-[var(--loa-accent)] hover:underline cursor-pointer"
                        >
                          {allChecked ? 'Quitar módulo' : 'Activar módulo'}
                        </button>
                      </div>

                      <div className="divide-y divide-[var(--loa-border)]">
                        {items.map((perm) => {
                          const checked = perms.includes(perm.key);
                          return (
                            <button
                              type="button"
                              key={perm.key}
                              onClick={() => togglePerm(perm.key)}
                              className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--loa-surface-hover)] transition-colors cursor-pointer"
                            >
                              <div className="min-w-0">
                                <p className="text-[13.5px] font-medium text-[var(--loa-text)]">
                                  {perm.label}
                                </p>
                                <p className="text-[11px] font-mono text-[var(--loa-text-muted)]">
                                  {perm.key}
                                </p>
                              </div>
                              <GlobalCheckbox checked={checked} />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </form>

            {/* Footer fijo */}
            <div className="shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-2.5 px-4 sm:px-6 py-3.5 sm:py-4 bg-[var(--loa-surface)] border-t border-[var(--loa-border)]">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-4 h-10 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="loa-role-form"
                disabled={submitting}
                className={`w-full sm:w-auto justify-center ${primaryBtn.className}`}
                style={primaryBtn.style}
              >
                <Save size={15} />
                {submitting ? 'Guardando...' : editingRole ? 'Guardar cambios' : 'Crear rol'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

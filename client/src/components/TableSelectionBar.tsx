import { AnimatePresence, motion } from 'framer-motion';
import { Pencil, Trash2, X, CheckSquare } from 'lucide-react';
import { GlobalCheckbox } from './GlobalCheckbox';

interface TableSelectionBarProps {
  selectedCount: number;
  totalCount: number;
  allSelected: boolean;
  onToggleAll: () => void;
  onClear: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  canEdit?: boolean;
  canDelete?: boolean;
}

export function TableSelectionBar({
  selectedCount,
  totalCount,
  allSelected,
  onToggleAll,
  onClear,
  onEdit,
  onDelete,
  canEdit = true,
  canDelete = true,
}: TableSelectionBarProps) {
  return (
    <AnimatePresence initial={false}>
      {selectedCount > 0 && (
        <motion.div
          key="table-selection-bar"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="overflow-hidden sticky top-0 z-20"
        >
          <div className="px-4 sm:px-5 py-2.5 bg-[var(--loa-accent-soft)]/95 backdrop-blur-md border-b border-[var(--loa-accent)]/25 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <GlobalCheckbox checked={allSelected} onChange={onToggleAll} />
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--loa-text)] tabular-nums">
                <CheckSquare size={14} className="text-[var(--loa-accent)] shrink-0" />
                {selectedCount} de {totalCount} seleccionado{selectedCount === 1 ? '' : 's'}
              </span>
              <button
                type="button"
                onClick={onToggleAll}
                className="text-[12px] font-medium text-[var(--loa-accent-text)] hover:underline cursor-pointer whitespace-nowrap"
              >
                {allSelected ? 'Deseleccionar' : 'Seleccionar todo'}
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {canEdit && onEdit && selectedCount === 1 && (
                <button
                  type="button"
                  onClick={onEdit}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium text-[var(--loa-text)] cursor-pointer transition-colors"
                >
                  <Pencil size={13} />
                  <span>Editar</span>
                </button>
              )}

              {canDelete && onDelete && (
                <button
                  type="button"
                  onClick={onDelete}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[12.5px] font-medium cursor-pointer transition-colors"
                >
                  <Trash2 size={13} />
                  <span>Eliminar{selectedCount > 1 ? ` (${selectedCount})` : ''}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClear}
                className="p-1.5 rounded-xl hover:bg-[var(--loa-surface)]/80 text-[var(--loa-text-secondary)] cursor-pointer transition-colors"
                aria-label="Limpiar selección"
                title="Limpiar selección"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

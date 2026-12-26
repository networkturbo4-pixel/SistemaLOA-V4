import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';

interface MobileCollapsibleCardProps {
  header: ReactNode;
  leading?: ReactNode;
  badge?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  selected?: boolean;
}

export function MobileCollapsibleCard({
  header,
  leading,
  badge,
  children,
  defaultOpen = false,
  selected = false,
}: MobileCollapsibleCardProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div
      className={`rounded-2xl border overflow-hidden transition-colors ${
        selected
          ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/25'
          : 'border-[var(--loa-border)] bg-[var(--loa-surface)]'
      }`}
    >
      <div className="px-4 py-3.5 flex items-start gap-2.5">
        {leading && <div className="pt-0.5 shrink-0">{leading}</div>}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex-1 min-w-0 flex items-start justify-between gap-3 text-left cursor-pointer"
        >
          <div className="min-w-0 flex-1">{header}</div>
          <div className="flex items-center gap-2 shrink-0">
            {badge}
            <ChevronDown
              size={16}
              className={`text-[var(--loa-text-muted)] transition-transform duration-200 ${
                open ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-3.5 pt-2.5 border-t border-[var(--loa-border)]/80 space-y-3 bg-[var(--loa-surface-muted)]/30">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

import { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Loader2, Search, X } from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import type { SelectStyleId } from '../types';

export interface SelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  value: string;
  options: SelectOption[];
  placeholder?: string;
  onChange: (value: string) => void;
  styleOverride?: SelectStyleId;
  className?: string;
  searchPlaceholder?: string;
  onSearchChange?: (query: string) => void;
  searching?: boolean;
  compact?: boolean;
}

function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < breakpoint : false,
  );
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [breakpoint]);
  return isMobile;
}

export function CustomSelect({
  value,
  options,
  placeholder = 'Seleccionar...',
  onChange,
  styleOverride,
  className = '',
  searchPlaceholder = 'Buscar opción...',
  onSearchChange,
  searching = false,
  compact = false,
}: CustomSelectProps) {
  const { design } = useDesign();
  const isMobile = useIsMobile(768);
  const mode = styleOverride || design.selectStyle || 'sleek';
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [coords, setCoords] = useState<{
    left: number;
    width: number;
    top?: number;
    bottom?: number;
    openUp: boolean;
  }>({ left: 0, width: 200, top: 0, openUp: false });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || onSearchChange) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query, onSearchChange]);

  const handleClose = () => {
    setOpen(false);
    setQuery('');
    if (onSearchChange) onSearchChange('');
  };

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUp = spaceBelow < 240 && spaceAbove > spaceBelow;

    setCoords({
      left: rect.left,
      width: rect.width,
      openUp,
      ...(openUp
        ? { bottom: window.innerHeight - rect.top + 6, top: undefined }
        : { top: rect.bottom + 6, bottom: undefined }),
    });
  };

  useEffect(() => {
    if (!open || isMobile) return;
    updatePosition();

    const onOut = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onScrollOrResize = () => updatePosition();

    document.addEventListener('mousedown', onOut);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', onOut);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open, isMobile]);

  useEffect(() => {
    if (!open || !isMobile) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, isMobile]);

  const triggerClass =
    mode === 'filled'
      ? `rounded-xl bg-[var(--loa-surface-muted)] border border-transparent ${
          open ? 'border-[var(--loa-accent)] bg-[var(--loa-surface)]' : 'hover:bg-[var(--loa-surface-hover)]'
        }`
      : mode === 'pill'
      ? `rounded-full bg-[var(--loa-surface)] border ${
          open ? 'border-[var(--loa-accent)]' : 'border-[var(--loa-border)] hover:border-[var(--loa-border-strong)]'
        }`
      : mode === 'minimal'
      ? `rounded-none bg-transparent border-b ${
          open ? 'border-[var(--loa-accent)]' : 'border-[var(--loa-border-strong)] hover:border-[var(--loa-text)]'
        }`
      : `rounded-xl bg-[var(--loa-surface)] border ${
          open ? 'border-[var(--loa-accent)]' : 'border-[var(--loa-border)] hover:border-[var(--loa-border-strong)]'
        }`;

  return (
    <div className={`relative w-full ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? handleClose() : setOpen(true))}
        className={`w-full flex items-center justify-between gap-1.5 transition-all cursor-pointer outline-none ${
          compact ? 'h-8 px-2.5 text-[12px]' : 'px-3.5 py-2.5 text-[13.5px]'
        } ${triggerClass}`}
      >
        <span className={`truncate text-left ${selected ? 'text-[var(--loa-text)]' : 'text-[var(--loa-text-muted)]'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          size={compact ? 13 : 15}
          className={`text-[var(--loa-text-muted)] shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open &&
              (isMobile ? (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    onClick={handleClose}
                    className="fixed inset-0 bg-black/40 backdrop-blur-md"
                  />

                  <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 12 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="loa-popover relative z-10 w-full max-w-sm max-h-[75vh] flex flex-col overflow-hidden"
                  >
                    {/* Header */}
                    <div className="px-4 py-3 border-b border-[var(--loa-border)] flex items-center justify-between gap-2">
                      <span className="text-[14px] font-semibold text-[var(--loa-text)] truncate">
                        {selected?.label || placeholder}
                      </span>
                      <button
                        type="button"
                        onClick={handleClose}
                        className="p-1.5 rounded-full hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-muted)] cursor-pointer"
                        aria-label="Cerrar"
                      >
                        <X size={16} />
                      </button>
                    </div>

                    {/* Buscador AJAX / instantáneo */}
                    <div className="p-3 border-b border-[var(--loa-border)]">
                      <div className="relative">
                        <Search
                          size={15}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)] pointer-events-none"
                        />
                        <input
                          autoFocus
                          value={query}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuery(val);
                            onSearchChange?.(val);
                          }}
                          placeholder={searchPlaceholder}
                          className="w-full pl-9 pr-9 py-2 rounded-xl bg-[var(--loa-surface-muted)]/70 border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13.5px] text-[var(--loa-text)]"
                        />
                        {searching && (
                          <Loader2
                            size={14}
                            className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-[var(--loa-text-muted)]"
                          />
                        )}
                      </div>
                    </div>

                    {/* Opciones */}
                    <div className="overflow-y-auto p-2 space-y-1 flex-1">
                      {filteredOptions.length === 0 ? (
                        <div className="py-8 text-center text-[13px] text-[var(--loa-text-muted)]">
                          Sin resultados para “{query}”
                        </div>
                      ) : (
                        filteredOptions.map((opt) => {
                          const active = opt.value === value;
                          return (
                            <button
                              type="button"
                              key={opt.value}
                              onClick={() => {
                                onChange(opt.value);
                                handleClose();
                              }}
                              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-[13.5px] text-left cursor-pointer transition-colors rounded-xl ${
                                active
                                  ? 'bg-[var(--loa-surface-muted)] text-[var(--loa-text)] font-medium'
                                  : 'text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)] hover:text-[var(--loa-text)]'
                              }`}
                            >
                              <span className="truncate">{opt.label}</span>
                              {active && <Check size={15} className="text-[var(--loa-accent)] shrink-0" />}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </motion.div>
                </div>
              ) : (
                <motion.div
                  ref={menuRef}
                  initial={{ opacity: 0, scale: 0.97, y: coords.openUp ? 4 : -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, y: coords.openUp ? 4 : -4, transition: { duration: 0.12 } }}
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  style={{
                    position: 'fixed',
                    left: coords.left,
                    width: compact ? Math.max(coords.width, 148) : coords.width,
                    top: coords.top,
                    bottom: coords.bottom,
                    zIndex: 9999,
                  }}
                  className="loa-popover max-h-60 overflow-y-auto p-1.5 space-y-0.5"
                >
                  {options.map((opt) => {
                    const active = opt.value === value;
                    return (
                      <button
                        type="button"
                        key={opt.value}
                        onClick={() => {
                          onChange(opt.value);
                          setOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-[13px] text-left cursor-pointer transition-colors ${
                          mode === 'pill' ? 'rounded-full' : 'rounded-xl'
                        } ${
                          active
                            ? 'bg-[var(--loa-surface-muted)] text-[var(--loa-text)] font-medium'
                            : 'text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)] hover:text-[var(--loa-text)]'
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        {active && <Check size={14} className="text-[var(--loa-accent)] shrink-0" />}
                      </button>
                    );
                  })}
                </motion.div>
              ))}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}

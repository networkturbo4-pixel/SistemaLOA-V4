import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock } from 'lucide-react';

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];
const QUICK_TIMES = ['07:00', '08:00', '08:30', '09:00', '13:00', '17:00', '18:00', '20:00'];

interface TimePickerProps {
  value: string; // HH:mm
  onChange: (value: string) => void;
}

export function TimePicker({ value, onChange }: TimePickerProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    left: number;
    top?: number;
    bottom?: number;
    openUp: boolean;
  }>({ left: 0, top: 0, openUp: false });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [hour = '08', minute = '00'] = (value || '08:00').split(':');

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 290 && rect.top > spaceBelow;
    const maxLeft = Math.max(12, window.innerWidth - 268 - 12);

    setCoords({
      left: Math.min(rect.left, maxLeft),
      openUp,
      ...(openUp
        ? { bottom: window.innerHeight - rect.top + 6, top: undefined }
        : { top: rect.bottom + 6, bottom: undefined }),
    });
  };

  useEffect(() => {
    if (!open) return;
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
  }, [open]);

  return (
    <div className="relative w-full">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--loa-surface)] border transition-colors text-[13.5px] cursor-pointer outline-none ${
          open
            ? 'border-[var(--loa-accent)]'
            : 'border-[var(--loa-border)] hover:border-[var(--loa-border-strong)]'
        }`}
      >
        <span className="font-medium text-[var(--loa-text)] tabular-nums">
          {hour}:{minute}
        </span>
        <Clock size={15} className="text-[var(--loa-text-muted)] shrink-0" />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={menuRef}
                initial={{ opacity: 0, scale: 0.96, y: coords.openUp ? 4 : -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: coords.openUp ? 4 : -4, transition: { duration: 0.12 } }}
                transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                style={{
                  position: 'fixed',
                  left: coords.left,
                  top: coords.top,
                  bottom: coords.bottom,
                  width: 268,
                  zIndex: 9999,
                }}
                className="loa-popover p-3 space-y-3"
              >
                {/* Header con hora actual */}
                <div className="flex items-center justify-between pb-2 border-b border-[var(--loa-border)]">
                  <span className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--loa-text-muted)]">
                    <Clock size={13} />
                    Seleccionar hora
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)] text-[12.5px] font-bold tabular-nums">
                    {hour}:{minute}
                  </span>
                </div>

                {/* Columnas Hora / Minuto */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--loa-text-muted)] text-center mb-1.5">
                      Hora
                    </p>
                    <div className="h-44 overflow-y-auto pr-1 space-y-0.5">
                      {HOURS.map((h) => {
                        const active = h === hour;
                        return (
                          <button
                            type="button"
                            key={h}
                            onClick={() => onChange(`${h}:${minute}`)}
                            className={`w-full py-1.5 rounded-lg text-[13px] tabular-nums cursor-pointer transition-colors ${
                              active
                                ? 'bg-[var(--loa-accent)] text-white font-semibold'
                                : 'text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)] hover:text-[var(--loa-text)]'
                            }`}
                          >
                            {h}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--loa-text-muted)] text-center mb-1.5">
                      Minutos
                    </p>
                    <div className="h-44 overflow-y-auto pr-1 space-y-0.5">
                      {MINUTES.map((m) => {
                        const active = m === minute;
                        return (
                          <button
                            type="button"
                            key={m}
                            onClick={() => {
                              onChange(`${hour}:${m}`);
                              setOpen(false);
                            }}
                            className={`w-full py-1.5 rounded-lg text-[13px] tabular-nums cursor-pointer transition-colors ${
                              active
                                ? 'bg-[var(--loa-accent)] text-white font-semibold'
                                : 'text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)] hover:text-[var(--loa-text)]'
                            }`}
                          >
                            {m}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Atajos rápidos */}
                <div className="pt-2 border-t border-[var(--loa-border)] flex flex-wrap gap-1">
                  {QUICK_TIMES.map((qt) => (
                    <button
                      type="button"
                      key={qt}
                      onClick={() => {
                        onChange(qt);
                        setOpen(false);
                      }}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium tabular-nums cursor-pointer transition-colors ${
                        value === qt
                          ? 'bg-[var(--loa-surface-muted)] text-[var(--loa-text)] font-semibold'
                          : 'text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] hover:text-[var(--loa-text)]'
                      }`}
                    >
                      {qt}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}

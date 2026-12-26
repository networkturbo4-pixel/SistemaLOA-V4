import { useState, useRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar as CalIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useDesign } from '../context/DesignContext';

const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

interface DatePickerProps {
  value: string; // YYYY-MM-DD
  placeholder?: string;
  onChange: (value: string) => void;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDisplay(val: string): string {
  if (!val) return '';
  const [y, m, d] = val.split('-');
  if (!y || !m || !d) return val;
  return `${d}/${m}/${y}`;
}

export function DatePicker({ value, placeholder = 'dd/mm/aaaa', onChange }: DatePickerProps) {
  const { design } = useDesign();
  const styleId = design.calendarStyle || 'minimal';
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const initialDate = value ? new Date(`${value}T00:00:00`) : new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  useEffect(() => {
    if (value) {
      const d = new Date(`${value}T00:00:00`);
      if (!Number.isNaN(d.getTime())) {
        setViewYear(d.getFullYear());
        setViewMonth(d.getMonth());
      }
    }
  }, [value]);

  useEffect(() => {
    const onOut = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onOut);
    return () => document.removeEventListener('mousedown', onOut);
  }, []);

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
  // Convert Sunday=0..Saturday=6 to Monday=0..Sunday=6
  const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectDay = (day: number) => {
    onChange(`${viewYear}-${pad(viewMonth + 1)}-${pad(day)}`);
    setOpen(false);
  };

  const selectToday = () => {
    const now = new Date();
    onChange(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`);
    setOpen(false);
  };

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--loa-surface)] border transition-colors text-[13.5px] cursor-pointer ${
          open
            ? 'border-[var(--loa-accent)]'
            : 'border-[var(--loa-border)] hover:border-[var(--loa-border-strong)]'
        }`}
      >
        <span className={value ? 'text-[var(--loa-text)] tabular-nums' : 'text-[var(--loa-text-muted)]'}>
          {value ? formatDisplay(value) : placeholder}
        </span>
        <span className="flex items-center gap-1.5 text-[var(--loa-text-muted)]">
          {value && (
            <span
              role="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="hover:text-[var(--loa-text)]"
              title="Limpiar fecha"
            >
              <X size={13} />
            </span>
          )}
          <CalIcon size={15} />
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 4, transition: { duration: 0.12 } }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className={`absolute bottom-[calc(100%+8px)] left-0 w-[280px] z-[99] overflow-hidden rounded-2xl border shadow-[var(--loa-shadow-popover)] bg-[var(--loa-surface)] ${
              styleId === 'grid-border'
                ? 'border-[var(--loa-border-strong)]'
                : 'border-[var(--loa-border)]'
            }`}
          >
            {/* Header según estilo global */}
            <div
              className={`flex items-center justify-between px-3.5 py-2.5 ${
                styleId === 'dark-header'
                  ? 'bg-[#111318] text-white'
                  : styleId === 'soft-accent'
                  ? 'bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)]'
                  : 'border-b border-[var(--loa-border)] text-[var(--loa-text)]'
              }`}
            >
              <button
                type="button"
                onClick={prevMonth}
                className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
              >
                <ChevronLeft size={15} />
              </button>
              <span className="text-[13px] font-semibold">
                {MONTHS[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={nextMonth}
                className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
              >
                <ChevronRight size={15} />
              </button>
            </div>

            {/* Grid de días */}
            <div className={styleId === 'compact' ? 'p-2' : 'p-3'}>
              <div className="grid grid-cols-7 gap-1 mb-1">
                {WEEKDAYS.map((w) => (
                  <span
                    key={w}
                    className="text-center text-[10.5px] font-medium text-[var(--loa-text-muted)]"
                  >
                    {w}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {cells.map((day, idx) => {
                  if (!day) return <span key={`empty-${idx}`} />;
                  const iso = `${viewYear}-${pad(viewMonth + 1)}-${pad(day)}`;
                  const isSel = iso === value;
                  const isToday = iso === todayStr;

                  return (
                    <button
                      type="button"
                      key={iso}
                      onClick={() => selectDay(day)}
                      className={`text-[12px] tabular-nums cursor-pointer transition-colors ${
                        styleId === 'compact' ? 'py-1' : 'py-1.5'
                      } ${
                        styleId === 'grid-border'
                          ? 'border border-[var(--loa-border)] rounded-md'
                          : ''
                      } ${
                        isSel
                          ? styleId === 'pill'
                            ? 'rounded-full bg-[var(--loa-accent)] text-white font-semibold'
                            : styleId === 'soft-accent'
                            ? 'rounded-lg bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)] font-semibold'
                            : 'rounded-lg bg-[#111318] dark:bg-white text-white dark:text-[#111318] font-semibold'
                          : isToday
                          ? 'rounded-lg font-semibold text-[var(--loa-accent)] hover:bg-[var(--loa-surface-hover)]'
                          : 'rounded-lg text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)]'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer rápido */}
            <div className="px-3 py-2 border-t border-[var(--loa-border)] flex items-center justify-between text-[11.5px]">
              <button
                type="button"
                onClick={selectToday}
                className="font-medium text-[var(--loa-accent)] hover:underline cursor-pointer"
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="text-[var(--loa-text-muted)] hover:text-[var(--loa-text)] cursor-pointer"
              >
                Limpiar
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

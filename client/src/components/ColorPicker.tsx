import { useState, useRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, RotateCcw, Pipette } from 'lucide-react';

// Paletas tonales estilo Material Design 3
const MD3_TONAL_ROWS = [
  { name: 'Neutral', tones: ['#111318', '#2E3138', '#5E626E', '#9CA3AF', '#E5E7EB', '#F6F6F7', '#FFFFFF'] },
  { name: 'Blue', tones: ['#0B3D91', '#1D4ED8', '#2563EB', '#3B82F6', '#60A5FA', '#BFDBFE', '#EFF6FF'] },
  { name: 'Indigo', tones: ['#312E81', '#4338CA', '#4F46E5', '#6366F1', '#818CF8', '#C7D2FE', '#EEF2FF'] },
  { name: 'Teal', tones: ['#134E4A', '#0F766E', '#0D9488', '#14B8A6', '#2DD4BF', '#99F6E4', '#F0FDFA'] },
  { name: 'Green', tones: ['#14532D', '#15803D', '#16A34A', '#22C55E', '#4ADE80', '#BBF7D0', '#F0FDF4'] },
  { name: 'Amber', tones: ['#78350F', '#B45309', '#D97706', '#F59E0B', '#FBBF24', '#FDE68A', '#FFFBEB'] },
  { name: 'Rose', tones: ['#881337', '#BE123C', '#E11D48', '#F43F5E', '#FB7185', '#FECDD3', '#FFF1F2'] },
];

interface ColorPickerProps {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (color: string) => void;
}

export function ColorPicker({ label, value, placeholder = '#111318', onChange }: ColorPickerProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const displayColor = value || placeholder;

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <label className="block text-[12px] font-medium text-[var(--loa-text-secondary)] mb-1.5">
        {label}
      </label>

      <div className="flex items-center gap-2.5 p-1.5 pl-2 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] focus-within:border-[var(--loa-accent)] transition-colors">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="w-7 h-7 rounded-full border border-black/15 dark:border-white/20 shrink-0 cursor-pointer transition-transform hover:scale-105 shadow-xs"
          style={{ backgroundColor: displayColor }}
          aria-label={`Elegir ${label}`}
        />
        <input
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="w-full min-w-0 bg-transparent text-[12.5px] font-mono uppercase text-[var(--loa-text)] outline-none placeholder:text-[var(--loa-text-muted)]"
        />
      </div>

      <AnimatePresence>
        {open && (
          <>
            {/* Backdrop sutil solo en móvil */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 bg-black/30 backdrop-blur-[1px] z-[88] sm:hidden"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6, transition: { duration: 0.12 } }}
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
              className="loa-popover fixed inset-x-4 bottom-24 mx-auto max-w-[300px] sm:mx-0 sm:max-w-none sm:bottom-auto sm:inset-x-auto sm:absolute sm:top-[calc(100%+8px)] sm:left-0 sm:w-[264px] p-3.5 z-[89] space-y-3 origin-bottom sm:origin-top-left"
            >
            {/* Header MD3 */}
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--loa-border)]">
              <div className="flex items-center gap-2">
                <span
                  className="w-5 h-5 rounded-full border border-black/10 dark:border-white/15"
                  style={{ backgroundColor: displayColor }}
                />
                <span className="text-[12px] font-semibold text-[var(--loa-text)]">
                  Paleta tonal
                </span>
              </div>
              <span className="text-[11px] font-mono uppercase text-[var(--loa-text-muted)]">
                {displayColor}
              </span>
            </div>

            {/* MD3 Tonal Swatches Grid */}
            <div className="space-y-1.5">
              {MD3_TONAL_ROWS.map((row) => (
                <div key={row.name} className="grid grid-cols-7 gap-1.5" title={row.name}>
                  {row.tones.map((hex) => {
                    const selected = displayColor.toLowerCase() === hex.toLowerCase();
                    const isLight =
                      hex === '#FFFFFF' ||
                      hex === '#F6F6F7' ||
                      hex === '#E5E7EB' ||
                      hex === '#EFF6FF' ||
                      hex === '#EEF2FF' ||
                      hex === '#F0FDFA' ||
                      hex === '#F0FDF4' ||
                      hex === '#FFFBEB' ||
                      hex === '#FFF1F2' ||
                      hex === '#BFDBFE' ||
                      hex === '#C7D2FE' ||
                      hex === '#99F6E4' ||
                      hex === '#BBF7D0' ||
                      hex === '#FDE68A' ||
                      hex === '#FECDD3';
                    return (
                      <button
                        type="button"
                        key={hex}
                        onClick={() => {
                          onChange(hex);
                          setOpen(false);
                        }}
                        className={`w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer transition-transform hover:scale-110 ${
                          selected ? 'ring-2 ring-offset-1 ring-[var(--loa-accent)]' : ''
                        } ${isLight ? 'border-slate-300/80' : 'border-black/10'}`}
                        style={{ backgroundColor: hex }}
                        title={`${row.name} ${hex}`}
                      >
                        {selected && (
                          <Check
                            size={12}
                            strokeWidth={2.5}
                            className={isLight ? 'text-slate-900' : 'text-white'}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Footer Actions */}
            <div className="pt-2.5 border-t border-[var(--loa-border)] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="flex items-center gap-1 text-[11.5px] font-medium text-[var(--loa-text-muted)] hover:text-[var(--loa-text)] cursor-pointer"
              >
                <RotateCcw size={12} />
                Auto
              </button>

              <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--loa-surface-muted)] hover:opacity-90 text-[11.5px] font-medium text-[var(--loa-text)] cursor-pointer">
                <Pipette size={12} />
                Personalizado
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(displayColor) ? displayColor : '#2563EB'}
                  onChange={(e) => onChange(e.target.value)}
                  className="sr-only"
                />
              </label>
            </div>
          </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

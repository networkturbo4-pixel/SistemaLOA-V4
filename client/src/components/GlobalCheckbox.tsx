import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import type { CheckboxStyleId } from '../types';

interface GlobalCheckboxProps {
  checked: boolean;
  onChange?: (checked: boolean) => void;
  styleOverride?: CheckboxStyleId;
  label?: string;
}

export function GlobalCheckbox({
  checked,
  onChange,
  styleOverride,
  label,
}: GlobalCheckboxProps) {
  const { design } = useDesign();
  const mode = styleOverride || design.checkboxStyle || 'check';

  const control =
    mode === 'switch' ? (
      <span
        className={`inline-flex items-center w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
          checked
            ? 'bg-[var(--loa-accent)] justify-end'
            : 'bg-[var(--loa-surface-muted)] border border-[var(--loa-border-strong)] justify-start'
        }`}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 520, damping: 32 }}
          className="w-4.5 h-4.5 rounded-full bg-white shadow-xs"
        />
      </span>
    ) : mode === 'round' ? (
      <span
        className={`w-5.5 h-5.5 rounded-full border flex items-center justify-center shrink-0 transition-all ${
          checked
            ? 'bg-[var(--loa-accent)] border-[var(--loa-accent)] text-white'
            : 'border-[var(--loa-border-strong)] bg-[var(--loa-surface)]'
        }`}
      >
        {checked && <Check size={13} strokeWidth={2.6} />}
      </span>
    ) : mode === 'soft' ? (
      <span
        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-all ${
          checked
            ? 'bg-[var(--loa-accent-soft)] text-[var(--loa-accent)]'
            : 'bg-[var(--loa-surface-muted)] text-transparent'
        }`}
      >
        <Check size={14} strokeWidth={2.6} />
      </span>
    ) : (
      <span
        className={`w-5.5 h-5.5 rounded-md border flex items-center justify-center shrink-0 transition-all ${
          checked
            ? 'bg-[var(--loa-accent)] border-[var(--loa-accent)] text-white'
            : 'border-[var(--loa-border-strong)] bg-[var(--loa-surface)]'
        }`}
      >
        {checked && <Check size={13} strokeWidth={2.6} />}
      </span>
    );

  if (!label) {
    if (!onChange) return control;
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onChange(!checked);
        }}
        className="inline-flex items-center justify-center cursor-pointer"
        aria-pressed={checked}
      >
        {control}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onChange?.(!checked)}
      className="inline-flex items-center gap-2.5 text-[13px] text-[var(--loa-text)] cursor-pointer"
    >
      {control}
      <span>{label}</span>
    </button>
  );
}

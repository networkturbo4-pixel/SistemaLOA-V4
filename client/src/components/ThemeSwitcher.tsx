import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Moon, Sun, Monitor, ChevronDown } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useDesign } from '../context/DesignContext';
import type { ThemeMode, ThemeSwitcherStyleId } from '../types';

interface ThemeSwitcherProps {
  styleOverride?: ThemeSwitcherStyleId;
  layoutKey?: string;
}

const MODES: { key: ThemeMode; label: string; icon: typeof Moon }[] = [
  { key: 'dark', label: 'Oscuro', icon: Moon },
  { key: 'light', label: 'Claro', icon: Sun },
  { key: 'system', label: 'Sistema', icon: Monitor },
];

export function ThemeSwitcher({ styleOverride, layoutKey = 'global' }: ThemeSwitcherProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const { design } = useDesign();
  const mode = styleOverride || design.themeSwitcherStyle || 'segmented';
  const [open, setOpen] = useState(false);
  const dropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOut = (e: MouseEvent) => {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onOut);
    return () => document.removeEventListener('mousedown', onOut);
  }, []);

  if (mode === 'icons') {
    return (
      <div className="w-full grid grid-cols-3 gap-1 p-1 rounded-full bg-[var(--loa-surface-muted)] border border-[var(--loa-border)]">
        {MODES.map((m) => {
          const Icon = m.icon;
          const active = theme === m.key;
          return (
            <button
              type="button"
              key={m.key}
              onClick={() => setTheme(m.key)}
              title={m.label}
              className={`relative h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                active ? 'text-[var(--loa-text)]' : 'text-[var(--loa-text-muted)] hover:text-[var(--loa-text)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={`theme-icons-${layoutKey}`}
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-[var(--loa-surface)] shadow-xs"
                />
              )}
              <Icon size={15} className="relative z-10" />
            </button>
          );
        })}
      </div>
    );
  }

  if (mode === 'toggle') {
    const isDark = resolvedTheme === 'dark';
    return (
      <button
        type="button"
        onClick={() => setTheme(isDark ? 'light' : 'dark')}
        className="w-full h-10 rounded-xl px-3 bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
        aria-label="Alternar modo claro u oscuro"
      >
        <span className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--loa-text)]">
          {isDark ? <Moon size={14} /> : <Sun size={14} />}
          {isDark ? 'Modo oscuro' : 'Modo claro'}
        </span>
        <span
          className={`w-11 h-6 rounded-full p-0.5 flex items-center transition-colors ${
            isDark ? 'bg-[#111318] justify-end' : 'bg-white border border-[var(--loa-border)] justify-start'
          }`}
        >
          <motion.span
            layout
            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            className={`w-5 h-5 rounded-full shadow-xs ${isDark ? 'bg-white' : 'bg-[#111318]'}`}
          />
        </span>
      </button>
    );
  }

  if (mode === 'dropdown') {
    const current = MODES.find((m) => m.key === theme) || MODES[1];
    const CurrentIcon = current.icon;
    return (
      <div className="relative w-full" ref={dropRef}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="w-full inline-flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text)] cursor-pointer transition-colors"
        >
          <span className="flex items-center gap-2">
            <CurrentIcon size={15} />
            <span>{current.label}</span>
          </span>
          <ChevronDown size={14} className="text-[var(--loa-text-muted)]" />
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.12 } }}
              className="loa-popover absolute bottom-[calc(100%+6px)] left-0 right-0 p-1.5 z-50 space-y-0.5"
            >
              {MODES.map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    type="button"
                    key={m.key}
                    onClick={() => {
                      setTheme(m.key);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] cursor-pointer ${
                      theme === m.key
                        ? 'bg-[var(--loa-surface-muted)] text-[var(--loa-text)] font-medium'
                        : 'text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)]'
                    }`}
                  >
                    <Icon size={14} />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // Default: segmented
  return (
    <div className="p-1 rounded-xl bg-[var(--loa-surface-muted)] grid grid-cols-3 gap-1 w-full">
      {MODES.map((m) => {
        const active = theme === m.key;
        return (
          <button
            type="button"
            key={m.key}
            onClick={() => setTheme(m.key)}
            className={`relative py-1.5 px-2 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
              active
                ? 'text-[var(--loa-text)]'
                : 'text-[var(--loa-text-muted)] hover:text-[var(--loa-text)]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`theme-seg-${layoutKey}`}
                transition={{ type: 'spring', stiffness: 480, damping: 35 }}
                className="absolute inset-0 rounded-lg bg-[var(--loa-surface)] shadow-xs"
              />
            )}
            <span className="relative z-10">{m.label}</span>
          </button>
        );
      })}
    </div>
  );
}

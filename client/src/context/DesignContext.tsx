import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useTheme } from './ThemeContext';
import {
  DEFAULT_DARK_PALETTE,
  DEFAULT_DESIGN_CONFIG,
  DEFAULT_LIGHT_PALETTE,
  type ButtonStyleId,
  type DesignConfig,
  type ModalPositionId,
  type ModalStyleId,
  type ThemePalette,
  type ToastPositionId,
  type ToastStyleId,
} from '../types';

export type ToastKind = 'success' | 'error' | 'info' | 'warning';

interface ToastItem {
  id: string;
  message: string;
  kind: ToastKind;
}

interface ConfirmOptions {
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
}

interface DesignContextValue {
  design: DesignConfig;
  activePalette: ThemePalette;
  setDesign: (patch: Partial<DesignConfig>) => void;
  setPaletteColor: (mode: 'light' | 'dark', patch: Partial<ThemePalette>) => void;
  replaceDesign: (next: Partial<DesignConfig> | undefined) => void;
  resetDesign: () => void;
  showToast: (message: string, kind?: ToastKind) => void;
  confirmAction: (opts: ConfirmOptions) => void;
  getButtonClasses: (styleOverride?: ButtonStyleId) => { className: string; style: React.CSSProperties };
  getBadgeClasses: (tone?: 'accent' | 'mint' | 'peach' | 'neutral') => string;
  getCardGridClass: () => string;
}

const DesignContext = createContext<DesignContextValue | null>(null);

const TOAST_POSITIONS: Record<ToastPositionId, string> = {
  'top-right': 'top-5 right-5 items-end',
  'top-left': 'top-5 left-5 items-start',
  'top-center': 'top-5 left-1/2 -translate-x-1/2 items-center',
  'bottom-right': 'bottom-24 lg:bottom-5 right-4 lg:right-5 items-end',
  'bottom-left': 'bottom-24 lg:bottom-5 left-4 lg:left-5 items-start',
  'bottom-center': 'bottom-24 lg:bottom-5 left-1/2 -translate-x-1/2 items-center',
};

const MODAL_POSITIONS: Record<ModalPositionId, string> = {
  center: 'items-center',
  top: 'items-start pt-14',
  bottom: 'items-end pb-10',
};

export function getToastStyleClass(style: ToastStyleId): string {
  switch (style) {
    case 'pill':
      return 'rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] shadow-lg px-5 py-2.5';
    case 'glass':
      return 'rounded-2xl bg-[var(--loa-surface)]/80 backdrop-blur-xl border border-white/25 dark:border-white/10 shadow-xl px-4 py-3';
    case 'accent-bar':
      return 'rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] border-l-4 border-l-[var(--loa-accent)] shadow-lg px-4 py-3';
    case 'dark-solid':
      return 'rounded-2xl bg-[#111318] text-white border border-white/10 shadow-2xl px-4 py-3';
    case 'soft-card':
      return 'rounded-2xl bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)] border border-[var(--loa-accent)]/20 shadow-md px-4 py-3';
    case 'minimal':
    default:
      return 'rounded-2xl bg-[var(--loa-surface)] border border-[var(--loa-border)] shadow-[var(--loa-shadow-popover)] px-4 py-3';
  }
}

export function getModalStyleClass(style: ModalStyleId): string {
  switch (style) {
    case 'glass':
      return 'rounded-[24px] bg-[var(--loa-surface)]/85 backdrop-blur-2xl border border-white/25 dark:border-white/15 shadow-2xl';
    case 'bordered':
      return 'rounded-2xl bg-[var(--loa-surface)] border-2 border-[var(--loa-text)] shadow-2xl';
    case 'centered-icon':
      return 'rounded-[24px] bg-[var(--loa-surface)] border border-[var(--loa-border)] shadow-[var(--loa-shadow-popover)] text-center';
    case 'split':
      return 'rounded-[22px] bg-[var(--loa-surface)] border border-[var(--loa-border)] shadow-2xl overflow-hidden';
    case 'dark-card':
      return 'rounded-[22px] bg-[#111318] text-white border border-white/10 shadow-2xl';
    case 'minimal':
    default:
      return 'rounded-[22px] bg-[var(--loa-surface)] border border-[var(--loa-border)] shadow-[var(--loa-shadow-popover)]';
  }
}

export function DesignProvider({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useTheme();
  const [design, setDesignState] = useState<DesignConfig>(DEFAULT_DESIGN_CONFIG);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const activePalette: ThemePalette = resolvedTheme === 'dark' ? design.dark : design.light;

  // Aplicar variables CSS globales según modo claro/oscuro activo
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--loa-accent', activePalette.accentColor || (resolvedTheme === 'dark' ? '#3B82F6' : '#2563EB'));
    root.style.setProperty('--loa-btn-bg', activePalette.buttonColor || (resolvedTheme === 'dark' ? '#FFFFFF' : '#111318'));
    root.style.setProperty('--loa-btn-text', activePalette.buttonTextColor || (resolvedTheme === 'dark' ? '#111318' : '#FFFFFF'));
    root.style.setProperty('--loa-font', `'${design.fontFamily || 'Inter'}', -apple-system, BlinkMacSystemFont, sans-serif`);
    root.style.setProperty('--loa-font-size', `${design.fontSize || 14}px`);

    if (activePalette.textColor) {
      root.style.setProperty('--loa-text', activePalette.textColor);
    } else {
      root.style.removeProperty('--loa-text');
    }

    if (activePalette.bgColor) {
      root.style.setProperty('--loa-bg', activePalette.bgColor);
    } else {
      root.style.removeProperty('--loa-bg');
    }

    if (activePalette.cardBg) {
      root.style.setProperty('--loa-surface', activePalette.cardBg);
    } else {
      root.style.removeProperty('--loa-surface');
    }

    if (activePalette.cardBorderColor) {
      root.style.setProperty('--loa-border', activePalette.cardBorderColor);
    } else {
      root.style.removeProperty('--loa-border');
    }

    root.style.setProperty('--loa-card-border-style', activePalette.cardBorderStyle || 'solid');

    // Radio global
    const radiusMap = { sharp: '6px', soft: '12px', rounded: '18px', pill: '24px' };
    root.style.setProperty('--loa-radius', radiusMap[design.borderRadius] || '18px');

    // Forma global de avatares
    const avatarMap = { circle: '9999px', squircle: '14px', square: '6px' };
    root.style.setProperty('--loa-avatar-radius', avatarMap[design.avatarShape] || '9999px');

    // Atributos globales para inputs, densidad y cards
    root.setAttribute('data-input-style', design.inputStyle || 'sleek');
    root.setAttribute('data-density', design.density || 'standard');
    root.setAttribute('data-card-style', design.cardStyle || 'default');
  }, [design, activePalette, resolvedTheme]);

  const setDesign = (patch: Partial<DesignConfig>) => {
    setDesignState((prev) => ({ ...prev, ...patch }));
  };

  const setPaletteColor = (mode: 'light' | 'dark', patch: Partial<ThemePalette>) => {
    setDesignState((prev) => ({
      ...prev,
      [mode]: { ...prev[mode], ...patch },
    }));
  };

  const replaceDesign = (next: Partial<DesignConfig> | undefined) => {
    setDesignState({
      ...DEFAULT_DESIGN_CONFIG,
      ...(next || {}),
      light: { ...DEFAULT_LIGHT_PALETTE, ...(next?.light || {}) },
      dark: { ...DEFAULT_DARK_PALETTE, ...(next?.dark || {}) },
    });
  };

  const resetDesign = () => setDesignState(DEFAULT_DESIGN_CONFIG);

  const showToast = (message: string, kind: ToastKind = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const duration = kind === 'error' || kind === 'warning' ? 6500 : 3500;
    setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  };

  useEffect(() => {
    if (!confirmState) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !confirmBusy) {
        setConfirmState(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmState, confirmBusy]);

  const confirmAction = (opts: ConfirmOptions) => {
    setConfirmState(opts);
  };

  const getButtonClasses = (styleOverride?: ButtonStyleId) => {
    const mode = styleOverride || design.buttonStyle;
    const base = 'inline-flex items-center justify-center gap-2 font-medium text-[13.5px] transition-all cursor-pointer px-4 h-10';
    switch (mode) {
      case 'soft':
        return {
          className: `${base} rounded-xl`,
          style: { backgroundColor: `${activePalette.buttonColor}1F`, color: activePalette.buttonColor },
        };
      case 'outline':
        return {
          className: `${base} rounded-xl border-2 bg-transparent`,
          style: { borderColor: activePalette.buttonColor, color: activePalette.buttonColor },
        };
      case 'ghost':
        return {
          className: `${base} rounded-xl bg-transparent hover:bg-[var(--loa-surface-hover)]`,
          style: { color: activePalette.buttonColor },
        };
      case 'pill':
        return {
          className: `${base} rounded-full hover:opacity-90`,
          style: { backgroundColor: activePalette.buttonColor, color: activePalette.buttonTextColor },
        };
      case 'elevated':
        return {
          className: `${base} rounded-xl shadow-lg hover:-translate-y-0.5`,
          style: { backgroundColor: activePalette.buttonColor, color: activePalette.buttonTextColor },
        };
      case 'solid':
      default:
        return {
          className: `${base} rounded-xl hover:opacity-90`,
          style: { backgroundColor: activePalette.buttonColor, color: activePalette.buttonTextColor },
        };
    }
  };

  const toastIcon = (kind: ToastKind) => {
    if (kind === 'error') return <XCircle size={17} className="text-rose-500 shrink-0" />;
    if (kind === 'warning') return <AlertTriangle size={17} className="text-amber-500 shrink-0" />;
    if (kind === 'info') return <Info size={17} className="text-blue-500 shrink-0" />;
    return <CheckCircle2 size={17} className="text-emerald-500 shrink-0" />;
  };

  const getBadgeClasses = (tone: 'accent' | 'mint' | 'peach' | 'neutral' = 'accent') => {
    const base = 'inline-flex items-center gap-1.5 text-[11.5px] font-medium px-2.5 py-0.5 rounded-lg';
    const colors = {
      accent: {
        soft: 'bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)]',
        solid: 'bg-[var(--loa-accent)] text-white',
        outline: 'border border-[var(--loa-accent)] text-[var(--loa-accent)] bg-transparent',
        dot: 'bg-[var(--loa-surface-muted)] text-[var(--loa-text)] before:content-[""] before:w-1.5 before:h-1.5 before:rounded-full before:bg-[var(--loa-accent)]',
      },
      mint: {
        soft: 'bg-[var(--loa-mint-bg)] text-[var(--loa-mint-text)]',
        solid: 'bg-emerald-600 text-white',
        outline: 'border border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-transparent',
        dot: 'bg-[var(--loa-surface-muted)] text-[var(--loa-text)] before:content-[""] before:w-1.5 before:h-1.5 before:rounded-full before:bg-emerald-500',
      },
      peach: {
        soft: 'bg-[var(--loa-peach-bg)] text-[var(--loa-peach-text)]',
        solid: 'bg-amber-500 text-white',
        outline: 'border border-amber-500 text-amber-600 dark:text-amber-400 bg-transparent',
        dot: 'bg-[var(--loa-surface-muted)] text-[var(--loa-text)] before:content-[""] before:w-1.5 before:h-1.5 before:rounded-full before:bg-amber-500',
      },
      neutral: {
        soft: 'bg-[var(--loa-surface-muted)] text-[var(--loa-text-secondary)]',
        solid: 'bg-[#111318] dark:bg-white text-white dark:text-[#111318]',
        outline: 'border border-[var(--loa-border-strong)] text-[var(--loa-text-secondary)] bg-transparent',
        dot: 'bg-[var(--loa-surface-muted)] text-[var(--loa-text)] before:content-[""] before:w-1.5 before:h-1.5 before:rounded-full before:bg-[var(--loa-text-muted)]',
      },
    };
    return `${base} ${colors[tone][design.badgeStyle || 'soft']}`;
  };

  const getCardGridClass = () => {
    const mobile = design.cardColsMobile === 2 ? 'grid-cols-2' : 'grid-cols-1';
    const tablet =
      design.cardColsTablet === 1
        ? 'md:grid-cols-1'
        : design.cardColsTablet === 3
        ? 'md:grid-cols-3'
        : 'md:grid-cols-2';
    const desktop =
      design.cardColsDesktop === 2
        ? 'lg:grid-cols-2'
        : design.cardColsDesktop === 4
        ? 'lg:grid-cols-4'
        : 'lg:grid-cols-3';
    return `grid ${mobile} ${tablet} ${desktop} gap-4`;
  };

  const motionTransition =
    design.motionPreset === 'fast'
      ? { duration: 0.1 }
      : { type: 'spring' as const, stiffness: 420, damping: 32 };

  return (
    <MotionConfig
      reducedMotion={design.motionPreset === 'none' ? 'always' : 'user'}
      transition={motionTransition}
    >
    <DesignContext.Provider
      value={{
        design,
        activePalette,
        setDesign,
        setPaletteColor,
        replaceDesign,
        resetDesign,
        showToast,
        confirmAction,
        getButtonClasses,
        getBadgeClasses,
        getCardGridClass,
      }}
    >
      {children}

      {/* Global Toasts por encima de todos los modales (z-[200]) y accesibles */}
      <div
        role="region"
        aria-label="Notificaciones"
        aria-live="polite"
        className={`fixed z-[200] flex flex-col gap-2 pointer-events-none max-w-sm w-full px-3 ${TOAST_POSITIONS[design.toastPosition]}`}
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              role={t.kind === 'error' ? 'alert' : 'status'}
              layout
              initial={{ opacity: 0, y: design.toastPosition.startsWith('top') ? -14 : 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.16 } }}
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
              className={`pointer-events-auto flex items-center gap-2.5 ${getToastStyleClass(design.toastStyle)}`}
            >
              {toastIcon(t.kind)}
              <span className="text-[13.5px] font-medium flex-1">{t.message}</span>
              <button
                onClick={() => setToasts((p) => p.filter((x) => x.id !== t.id))}
                className="opacity-60 hover:opacity-100 cursor-pointer"
                aria-label="Cerrar aviso"
              >
                <X size={14} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Global Confirm Modal con AnimatePresence */}
      <AnimatePresence>
        {confirmState && (
          <motion.div
            key="confirm-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={confirmState.title}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className={`fixed inset-0 z-[150] flex justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-[2px] ${MODAL_POSITIONS[design.modalPosition]}`}
            onClick={() => !confirmBusy && setConfirmState(null)}
          >
            <motion.div
              key="confirm-card"
              initial={{ opacity: 0, scale: 0.95, y: design.modalPosition === 'top' ? -12 : design.modalPosition === 'bottom' ? 12 : 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className={`w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden ${getModalStyleClass(design.modalStyle)}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-5 sm:p-6 overflow-y-auto min-h-0">
                {design.modalStyle === 'centered-icon' && (
                  <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
                    <AlertTriangle size={22} />
                  </div>
                )}
                <h3 className="text-[17px] font-semibold tracking-tight">{confirmState.title}</h3>
                <p
                  className={`text-[13.5px] mt-1.5 ${
                    design.modalStyle === 'dark-card' ? 'text-white/70' : 'text-[var(--loa-text-secondary)]'
                  }`}
                >
                  {confirmState.description}
                </p>
              </div>

              <div
                className={`flex items-center gap-2.5 px-6 pb-5 ${
                  design.modalStyle === 'centered-icon'
                    ? 'justify-center'
                    : design.modalStyle === 'split'
                    ? 'pt-4 border-t border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/60 justify-end'
                    : 'justify-end'
                }`}
              >
                <button
                  type="button"
                  disabled={confirmBusy}
                  onClick={() => setConfirmState(null)}
                  className={`px-4 h-9 rounded-xl text-[13px] font-medium border cursor-pointer transition-colors ${
                    design.modalStyle === 'dark-card'
                      ? 'border-white/20 text-white/80 hover:bg-white/10'
                      : 'border-[var(--loa-border)] text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)]'
                  }`}
                >
                  {confirmState.cancelText || 'Cancelar'}
                </button>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  disabled={confirmBusy}
                  onClick={async () => {
                    setConfirmBusy(true);
                    try {
                      await confirmState.onConfirm();
                    } finally {
                      setConfirmBusy(false);
                      setConfirmState(null);
                    }
                  }}
                  className={`px-4 h-9 rounded-xl text-[13px] font-medium text-white cursor-pointer transition-opacity hover:opacity-90 ${
                    confirmState.destructive ? 'bg-rose-600' : ''
                  }`}
                  style={
                    !confirmState.destructive
                      ? { backgroundColor: activePalette.buttonColor, color: activePalette.buttonTextColor }
                      : undefined
                  }
                >
                  {confirmBusy ? 'Procesando...' : confirmState.confirmText || 'Confirmar'}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </DesignContext.Provider>
    </MotionConfig>
  );
}

export function useDesign() {
  const ctx = useContext(DesignContext);
  if (!ctx) throw new Error('useDesign debe usarse dentro de DesignProvider');
  return ctx;
}

import { useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, Copy, Printer } from 'lucide-react';

interface InAppDocumentViewerProps {
  title: string;
  subtitle?: string;
  publicPath: string;
  onClose: () => void;
  extraAction?: ReactNode;
  children: ReactNode;
}

export function InAppDocumentViewer({
  title,
  subtitle,
  publicPath,
  onClose,
  extraAction,
  children,
}: InAppDocumentViewerProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${publicPath}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignorar si clipboard no está disponible
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="fixed inset-0 z-[80] bg-[var(--loa-bg)] flex flex-col overflow-hidden print:static print:bg-white print:overflow-visible"
    >
      {/* Top App Bar */}
      <div className="print:hidden shrink-0 bg-[var(--loa-surface)] border-b border-[var(--loa-border)] pt-[env(safe-area-inset-top)]">
        <div className="max-w-5xl mx-auto px-4 h-15 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-[var(--loa-surface-muted)] hover:bg-[var(--loa-surface-hover)] flex items-center justify-center text-[var(--loa-text)] cursor-pointer shrink-0 transition-colors"
              aria-label="Volver"
            >
              <ArrowLeft size={17} />
            </button>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold truncate">{title}</p>
              {subtitle && (
                <p className="text-[11px] text-[var(--loa-text-muted)] truncate">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {extraAction}
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
              title="Copiar enlace público"
            >
              {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
              <span className="hidden sm:inline">{copied ? 'Copiado' : 'Copiar link'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] text-[12px] font-medium cursor-pointer"
            >
              <Printer size={13} />
              <span className="hidden sm:inline">Imprimir / PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable full-screen app body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 pb-[max(2rem,env(safe-area-inset-bottom))] print:p-0 print:overflow-visible">
        <div className="max-w-4xl mx-auto">{children}</div>
      </div>
    </motion.div>
  );
}

import { useState } from 'react';
import { Check, Copy, CreditCard } from 'lucide-react';
import type { PaymentMethod } from '../types';

export function PaymentMethodsList({
  methods,
  compact = false,
  lightSurface = false,
}: {
  methods?: PaymentMethod[];
  compact?: boolean;
  lightSurface?: boolean;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const valid = (methods || []).filter((m) => m.accountNumber?.trim() || m.holderName?.trim() || m.imageUrl);

  if (valid.length === 0) return null;

  const handleCopy = async (id: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Fallback silencioso si clipboard no está disponible
    }
  };

  return (
    <div className={`grid gap-2.5 ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
      {valid.map((pm) => {
        const isCopied = copiedId === pm.id;
        return (
          <div
            key={pm.id}
            className={`flex items-center gap-3 rounded-xl border ${
              compact ? 'p-2.5' : 'p-3'
            } ${
              lightSurface
                ? 'bg-slate-50 border-slate-200 text-[#111318]'
                : 'bg-[var(--loa-surface-muted)]/50 border-[var(--loa-border)] text-[var(--loa-text)]'
            }`}
          >
            {pm.imageUrl ? (
              <img
                src={pm.imageUrl}
                alt={pm.label || pm.holderName || 'Método de pago'}
                className={`${compact ? 'w-10 h-10' : 'w-12 h-12'} rounded-lg object-cover border ${
                  lightSurface ? 'border-slate-200 bg-white' : 'border-[var(--loa-border)] bg-[var(--loa-surface)]'
                } shrink-0`}
              />
            ) : (
              <div
                className={`${compact ? 'w-10 h-10' : 'w-12 h-12'} rounded-lg border flex items-center justify-center shrink-0 ${
                  lightSurface
                    ? 'bg-white border-slate-200 text-slate-400'
                    : 'bg-[var(--loa-surface)] border-[var(--loa-border)] text-[var(--loa-text-muted)]'
                }`}
              >
                <CreditCard size={compact ? 16 : 18} />
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-0.5">
              {pm.label && (
                <p
                  className={`font-semibold truncate ${compact ? 'text-[10.5px]' : 'text-[12px]'} ${
                    lightSurface ? 'text-slate-800' : 'text-[var(--loa-text)]'
                  }`}
                >
                  {pm.label}
                </p>
              )}
              {pm.holderName && (
                <p
                  className={`truncate ${compact ? 'text-[10px] text-slate-500' : 'text-[11.5px] text-[var(--loa-text-muted)]'}`}
                >
                  A nombre de: <span className={lightSurface ? 'text-slate-700 font-medium' : 'text-[var(--loa-text-secondary)] font-medium'}>{pm.holderName}</span>
                </p>
              )}
              {pm.accountNumber && (
                <div className="flex items-center gap-1.5 pt-0.5">
                  <span
                    className={`font-mono font-semibold tabular-nums truncate ${
                      compact ? 'text-[10.5px] text-slate-900' : 'text-[12.5px] text-[var(--loa-text)]'
                    }`}
                  >
                    {pm.accountNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(pm.id, pm.accountNumber)}
                    className={`print:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-medium cursor-pointer transition-colors shrink-0 ${
                      isCopied
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : lightSurface
                        ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                        : 'bg-[var(--loa-surface)] border-[var(--loa-border)] text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)]'
                    }`}
                    title="Copiar número de cuenta"
                  >
                    {isCopied ? <Check size={11} /> : <Copy size={11} />}
                    <span>{isCopied ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

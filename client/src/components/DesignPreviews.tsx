import { ArrowUp, Calendar as CalIcon, Check, CheckCheck, ChevronLeft, ChevronRight, Send } from 'lucide-react';
import type { CalendarStyleId, ChatStyleId, TableStyleId } from '../types';

const SAMPLE_ROWS = [
  { name: 'Sofía Williams', role: 'Directora General', status: 'Activo', date: '23 Dic' },
  { name: 'Mateo Silva', role: 'Supervisor', status: 'Activo', date: '21 Dic' },
  { name: 'Camila Torres', role: 'Operador', status: 'Pendiente', date: '19 Dic' },
];

export function ResponsiveTablePreview({ styleId }: { styleId: TableStyleId }) {
  if (styleId === 'cards') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {SAMPLE_ROWS.map((r) => (
          <div key={r.name} className="rounded-xl border border-[var(--loa-border)] p-3 bg-[var(--loa-surface)]">
            <p className="text-[12.5px] font-semibold text-[var(--loa-text)]">{r.name}</p>
            <p className="text-[11px] text-[var(--loa-text-muted)]">{r.role}</p>
            <span className="inline-block mt-2 px-2 py-0.5 rounded-md text-[10.5px] bg-[var(--loa-mint-bg)] text-[var(--loa-mint-text)]">
              {r.status}
            </span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className={`overflow-hidden ${
        styleId === 'bordered'
          ? 'rounded-xl border border-[var(--loa-border-strong)]'
          : styleId === 'floating'
          ? 'space-y-1.5'
          : 'rounded-xl border border-[var(--loa-border)]'
      }`}
    >
      {styleId !== 'floating' && (
        <div className="grid grid-cols-3 gap-2 px-3 py-2 text-[11px] font-medium text-[var(--loa-text-muted)] bg-[var(--loa-surface-muted)]/60 border-b border-[var(--loa-border)]">
          <span>Usuario</span>
          <span>Cargo</span>
          <span className="text-right">Estado</span>
        </div>
      )}
      {SAMPLE_ROWS.map((r, idx) => (
        <div
          key={r.name}
          className={`grid grid-cols-3 gap-2 items-center text-[12px] ${
            styleId === 'compact' ? 'px-3 py-1.5' : 'px-3 py-2.5'
          } ${
            styleId === 'striped' && idx % 2 === 1
              ? 'bg-[var(--loa-surface-muted)]/60'
              : 'bg-[var(--loa-surface)]'
          } ${
            styleId === 'floating'
              ? 'rounded-xl border border-[var(--loa-border)] shadow-xs'
              : idx < SAMPLE_ROWS.length - 1
              ? 'border-b border-[var(--loa-border)]'
              : ''
          }`}
        >
          <span className="font-medium text-[var(--loa-text)] truncate">{r.name}</span>
          <span className="text-[var(--loa-text-secondary)] truncate">{r.role}</span>
          <span className="text-right">
            <span className="inline-block px-2 py-0.5 rounded-md text-[10.5px] bg-[var(--loa-mint-bg)] text-[var(--loa-mint-text)]">
              {r.status}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

interface ChatCardMeta {
  id: ChatStyleId;
  name: string;
  badge: string;
  subtitle: string;
  description: string;
  tags: string[];
}

export const CHAT_STYLE_CARDS: ChatCardMeta[] = [
  {
    id: 'ios',
    name: 'iOS',
    badge: 'Apple UI',
    subtitle: 'Estilo iMessage minimalista',
    description:
      'Burbujas azul cristalino, cabecera y barra inferior translúcidas con desenfoque y tipografía limpia sobre lienzo puro.',
    tags: ['Burbujas #007AFF', 'Barras translúcidas', 'Recibo de lectura sutil'],
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    badge: 'Popular',
    subtitle: 'Clásico con tapiz y doble check',
    description:
      'Fondo cálido con trama sutil, burbujas verde menta con hora integrada, doble check azul y barra de redacción familiar.',
    tags: ['Fondo arena / oscuro WA', 'Doble check azul', 'Botón circular verde'],
  },
  {
    id: 'modern-saas',
    name: 'Moderno SaaS',
    badge: 'Marca ERP',
    subtitle: 'Editorial adaptable a tu marca',
    description:
      'Superficie neutra de alto contraste con burbujas salientes pintadas con el color principal de tu sistema y tarjetas limpias.',
    tags: ['Usa tu color de marca', 'Bordes definidos', 'Compositor flotante'],
  },
  {
    id: 'telegram',
    name: 'Telegram',
    badge: 'Ultra fluido',
    subtitle: 'Aéreo, rápido y con tapiz celeste',
    description:
      'Burbujas azul cielo / menta suave con hora integrada, fondo texturizado ligero y sensación ultrarrápida para atención continua.',
    tags: ['Tapiz celeste / noche TG', 'Doble check celeste', 'Burbujas suaves'],
  },
  {
    id: 'messenger',
    name: 'Messenger',
    badge: 'Gradiente',
    subtitle: 'Gradiente vibrante azul-violeta',
    description:
      'Lienzo limpio de alto contraste con burbujas salientes en degradado eléctrico azul a violeta y geometría tipo píldora.',
    tags: ['Gradiente azul-violeta', 'Burbujas píldora', 'Lienzo ultra limpio'],
  },
  {
    id: 'workspace',
    name: 'Workspace',
    badge: 'Editorial Pro',
    subtitle: 'Estructura editorial tipo Slack / Linear',
    description:
      'Mensajes en tarjetas estructuradas con acento lateral, marcas de tiempo monoespaciadas y máxima legibilidad para soporte pro.',
    tags: ['Tarjetas con borde guía', 'Hora monoespaciada', 'Lectura corporativa'],
  },
];

function ChatMiniPreview({ styleId }: { styleId: ChatStyleId }) {
  const isIos = styleId === 'ios';
  const isWa = styleId === 'whatsapp';
  const isSaas = styleId === 'modern-saas';
  const isTg = styleId === 'telegram';
  const isMs = styleId === 'messenger';
  const isWs = styleId === 'workspace';

  const avatarBg = isIos
    ? 'bg-[#007AFF] text-white'
    : isWa
    ? 'bg-[#16A34A] text-white'
    : isSaas
    ? 'bg-[var(--loa-accent)] text-white'
    : isTg
    ? 'bg-[#2AABEE] text-white'
    : isMs
    ? 'bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white'
    : 'bg-[#3B2645] text-white rounded-lg';

  const statusText = isIos
    ? 'iMessage'
    : isWa
    ? 'en línea'
    : isSaas
    ? 'Canal directo'
    : isTg
    ? 'últ. vez reciente'
    : isMs
    ? 'Activa ahora'
    : 'ticket · activo';

  const dotColor = isIos
    ? 'bg-[#007AFF]'
    : isWa
    ? 'bg-[#22C55E]'
    : isSaas
    ? 'bg-[var(--loa-accent)]'
    : isTg
    ? 'bg-[#2AABEE]'
    : isMs
    ? 'bg-[#7C3AED]'
    : 'bg-[#3B2645] rounded-xs';

  const bodyStyle: React.CSSProperties | undefined = isWa
    ? {
        backgroundColor: '#EFEAE2',
        backgroundImage: 'radial-gradient(rgba(120,113,108,0.12) 1px, transparent 1px)',
        backgroundSize: '14px 14px',
      }
    : isTg
    ? {
        backgroundColor: '#DCEEF8',
        backgroundImage: 'radial-gradient(rgba(42,171,238,0.18) 1px, transparent 1px)',
        backgroundSize: '16px 16px',
      }
    : undefined;

  return (
    <div className="rounded-xl border border-[var(--loa-border)] overflow-hidden bg-[var(--loa-surface)]">
      {/* Header */}
      <div className="px-3 py-2 flex items-center justify-between border-b border-[var(--loa-border)] bg-[var(--loa-surface)]">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-7 h-7 ${isWs ? 'rounded-lg' : 'rounded-full'} text-[10px] font-bold flex items-center justify-center shrink-0 ${avatarBg}`}
          >
            {isWs ? '#' : 'CM'}
          </div>
          <div className="leading-tight min-w-0">
            <p className="text-[11.5px] font-semibold text-[var(--loa-text)] truncate">
              Camila Mendoza
            </p>
            <p
              className={`text-[9.5px] ${
                isWa
                  ? 'text-emerald-600'
                  : isTg
                  ? 'text-[#0284C7]'
                  : isMs
                  ? 'text-[#7C3AED]'
                  : 'text-[var(--loa-text-muted)]'
              }`}
            >
              {statusText}
            </p>
          </div>
        </div>
        <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
      </div>

      {/* Messages area */}
      <div
        style={bodyStyle}
        className={`p-2.5 space-y-2 min-h-[82px] ${
          isSaas || isWs ? 'bg-[var(--loa-bg)]' : isIos || isMs ? 'bg-white dark:bg-[#111318]' : ''
        }`}
      >
        {isWs ? (
          <>
            <div className="rounded-lg bg-[var(--loa-surface)] border border-[var(--loa-border)] border-l-[3px] border-l-slate-300 px-2.5 py-1.5">
              <div className="flex justify-between text-[9.5px] text-[var(--loa-text-muted)]">
                <span className="font-semibold text-[var(--loa-text)]">Cliente</span>
                <span className="font-mono">12:04</span>
              </div>
              <p className="text-[11px] text-[var(--loa-text)]">¿Ya salió mi pedido?</p>
            </div>
            <div className="rounded-lg bg-[var(--loa-surface)] border border-[var(--loa-border)] border-l-[3px] border-l-[#4C1D95] px-2.5 py-1.5">
              <div className="flex justify-between text-[9.5px] text-[var(--loa-text-muted)]">
                <span className="font-semibold text-[var(--loa-text)]">Agente</span>
                <span className="font-mono">12:05</span>
              </div>
              <p className="text-[11px] text-[var(--loa-text)]">¡Listo! Va saliendo en 5 min.</p>
            </div>
          </>
        ) : (
          <>
            <div className="flex justify-start">
              <div
                className={`px-2.5 py-1.5 text-[11px] max-w-[82%] ${
                  isWa || isTg
                    ? 'bg-white text-slate-800 rounded-xl rounded-tl-xs shadow-xs'
                    : isSaas
                    ? 'bg-[var(--loa-surface)] text-[var(--loa-text)] border border-[var(--loa-border)] rounded-xl'
                    : 'bg-[#F2F2F7] dark:bg-[#1E222B] text-[var(--loa-text)] rounded-2xl rounded-bl-xs'
                }`}
              >
                ¿Ya salió mi pedido?
                {isWa && <span className="text-[9px] text-slate-400 ml-1.5">12:04</span>}
              </div>
            </div>

            <div className="flex flex-col items-end">
              <div
                className={`px-2.5 py-1.5 text-[11px] max-w-[86%] inline-flex items-center gap-1 ${
                  isIos
                    ? 'bg-[#007AFF] text-white rounded-2xl rounded-br-xs'
                    : isWa
                    ? 'bg-[#D9FDD3] text-slate-900 rounded-xl rounded-tr-xs shadow-xs'
                    : isSaas
                    ? 'bg-[var(--loa-accent)] text-white rounded-xl'
                    : isTg
                    ? 'bg-[#EEFFDE] text-slate-900 rounded-xl rounded-br-xs shadow-xs'
                    : 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white rounded-full px-3'
                }`}
              >
                <span>{isTg ? '¡Listo! Va saliendo.' : '¡Listo! Va saliendo en 5 min.'}</span>
                {isWa && (
                  <span className="text-[8.5px] text-slate-500 inline-flex items-center gap-0.5 ml-0.5">
                    12:05 <CheckCheck size={10} className="text-sky-500" />
                  </span>
                )}
                {isTg && <CheckCheck size={11} className="text-[#2AABEE]" />}
              </div>
              {isIos && <span className="text-[8.5px] text-[var(--loa-text-muted)] mt-0.5">Leído 12:05</span>}
              {isSaas && <span className="text-[8.5px] text-[var(--loa-text-muted)] mt-0.5">12:05 · Visto</span>}
            </div>
          </>
        )}
      </div>

      {/* Composer */}
      <div className="px-2.5 py-2 flex items-center gap-2 border-t border-[var(--loa-border)] bg-[var(--loa-surface)]">
        <div className={`flex-1 px-2.5 py-1 text-[10.5px] text-[var(--loa-text-muted)] border border-[var(--loa-border)] ${isWs ? 'rounded-md' : 'rounded-full'} bg-[var(--loa-surface-muted)]/40`}>
          {isWa ? 'Escribe un mensaje' : isSaas ? 'Responder...' : isMs ? 'Aa' : isWs ? 'Escribir respuesta...' : 'Mensaje...'}
        </div>
        <span
          className={`w-6 h-6 ${isWs ? 'rounded-md' : 'rounded-full'} flex items-center justify-center text-white shrink-0 ${
            isIos
              ? 'bg-[#007AFF]'
              : isWa
              ? 'bg-[#22C55E]'
              : isSaas
              ? 'bg-[var(--loa-accent)]'
              : isTg
              ? 'bg-[#2AABEE]'
              : isMs
              ? 'bg-gradient-to-br from-[#2563EB] to-[#7C3AED]'
              : 'bg-[#3B2645]'
          }`}
        >
          {isIos ? <ArrowUp size={12} strokeWidth={2.5} /> : <Send size={10} />}
        </span>
      </div>
    </div>
  );
}

export function ChatStyleCardsGrid({
  selected,
  onSelect,
}: {
  selected: ChatStyleId;
  onSelect: (id: ChatStyleId) => void;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {CHAT_STYLE_CARDS.map((card) => {
        const active = selected === card.id;
        return (
          <button
            type="button"
            key={card.id}
            onClick={() => onSelect(card.id)}
            className={`text-left rounded-2xl p-4 flex flex-col gap-3 transition-all cursor-pointer border-2 bg-[var(--loa-surface)] ${
              active
                ? 'border-[var(--loa-accent)] shadow-sm'
                : 'border-[var(--loa-border)] hover:border-[var(--loa-border-strong)]'
            }`}
          >
            {/* Card header */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[14px] font-semibold text-[var(--loa-text)]">
                    {card.name}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--loa-surface-muted)] text-[10.5px] font-medium text-[var(--loa-text-secondary)]">
                    {card.badge}
                  </span>
                </div>
                <p className="text-[11.5px] text-[var(--loa-text-muted)] mt-0.5">
                  {card.subtitle}
                </p>
              </div>
              <span
                className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                  active
                    ? 'bg-[var(--loa-accent)] border-[var(--loa-accent)] text-white'
                    : 'border-[var(--loa-border-strong)]'
                }`}
              >
                {active && <Check size={12} strokeWidth={2.8} />}
              </span>
            </div>

            {/* Live mini chat mockup */}
            <ChatMiniPreview styleId={card.id} />

            {/* Description */}
            <p className="text-[12px] text-[var(--loa-text-secondary)] leading-relaxed flex-1">
              {card.description}
            </p>

            {/* Feature tags */}
            <div className="flex flex-wrap gap-1.5">
              {card.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-md border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/40 text-[10.5px] font-medium text-[var(--loa-text-secondary)]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function GlobalCalendarPreview({ styleId }: { styleId: CalendarStyleId }) {
  const days = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const nums = [14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27];
  const selected = 23;

  return (
    <div
      className={`overflow-hidden rounded-2xl border ${
        styleId === 'grid-border' ? 'border-[var(--loa-border-strong)]' : 'border-[var(--loa-border)]'
      } bg-[var(--loa-surface)]`}
    >
      <div
        className={`flex items-center justify-between px-3 py-2 ${
          styleId === 'dark-header'
            ? 'bg-[#111318] text-white'
            : styleId === 'soft-accent'
            ? 'bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)]'
            : 'border-b border-[var(--loa-border)] text-[var(--loa-text)]'
        }`}
      >
        <span className="flex items-center gap-1.5 text-[12px] font-semibold">
          <CalIcon size={13} />
          Diciembre 2026
        </span>
        <span className="flex items-center gap-1 opacity-75">
          <ChevronLeft size={13} />
          <ChevronRight size={13} />
        </span>
      </div>
      <div className={styleId === 'compact' ? 'p-2' : 'p-3'}>
        <div className="grid grid-cols-7 gap-1 mb-1">
          {days.map((d) => (
            <span key={d} className="text-center text-[10px] font-medium text-[var(--loa-text-muted)]">
              {d}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {nums.map((n) => {
            const isSel = n === selected;
            return (
              <span
                key={n}
                className={`text-center text-[11px] tabular-nums ${
                  styleId === 'compact' ? 'py-0.5' : 'py-1'
                } ${
                  styleId === 'grid-border' ? 'border border-[var(--loa-border)] rounded-md' : ''
                } ${
                  isSel
                    ? styleId === 'pill'
                      ? 'rounded-full bg-[var(--loa-accent)] text-white font-semibold'
                      : styleId === 'soft-accent'
                      ? 'rounded-lg bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)] font-semibold'
                      : 'rounded-lg bg-[#111318] dark:bg-white text-white dark:text-[#111318] font-semibold'
                    : 'text-[var(--loa-text-secondary)]'
                }`}
              >
                {n}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

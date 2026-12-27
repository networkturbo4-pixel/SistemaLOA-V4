import { useState, useRef, useEffect, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Workflow,
  Bot,
  Receipt,
  Plus,
  Trash2,
  Save,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  MessageSquare,
  List,
  ExternalLink,
  Image as ImageIcon,
  MapPin,
  FileText,
  UserCheck,
  Webhook,
  Sparkles,
  Send,
  X,
  CheckCircle2,
  FileCheck2,
  ScrollText,
  Play,
  GripVertical,
  MousePointerClick,
  Zap,
} from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import { useAuth } from '../context/AuthContext';
import { CustomSelect } from '../components/CustomSelect';

type AutoTab = 'flow' | 'trainer' | 'processes';

type FlowNodeKind =
  | 'trigger'
  | 'buttons'
  | 'list'
  | 'cta'
  | 'media'
  | 'location'
  | 'template'
  | 'handoff'
  | 'webhook';

interface FlowNode {
  id: string;
  kind: FlowNodeKind;
  title: string;
  subtitle: string;
  body: string;
  x: number;
  y: number;
  channel?: string;
  buttons?: string[];
  listTitle?: string;
  listItems?: string[];
  ctaLabel?: string;
  ctaUrl?: string;
  mediaKind?: 'image' | 'video' | 'document' | 'sticker';
  nextIds?: string[];
}

interface TrainerRule {
  id: string;
  category: 'Ventas' | 'Soporte' | 'Pagos' | 'Instalación';
  triggers: string;
  response: string;
  active: boolean;
}

interface TrainerConfig {
  botName: string;
  tone: string;
  hours: string;
  welcomeMessage: string;
  fallbackMessage: string;
  escalationKeywords: string;
  rules: TrainerRule[];
}

interface ProcessAutomationItem {
  id: string;
  group: 'receipts' | 'acts' | 'contracts';
  title: string;
  description: string;
  enabled: boolean;
  channel: 'whatsapp' | 'whatsapp_2';
  timing: string;
  template: string;
  variables: string[];
}

const NODE_META: Record<
  FlowNodeKind,
  { label: string; icon: typeof Workflow; color: string; softBg: string; border: string }
> = {
  trigger: {
    label: 'Trigger',
    icon: Zap,
    color: 'text-emerald-600 dark:text-emerald-400',
    softBg: 'bg-emerald-500/12',
    border: 'border-emerald-500/40',
  },
  buttons: {
    label: 'Botones (3)',
    icon: MousePointerClick,
    color: 'text-blue-600 dark:text-blue-400',
    softBg: 'bg-blue-500/12',
    border: 'border-blue-500/40',
  },
  list: {
    label: 'Lista',
    icon: List,
    color: 'text-violet-600 dark:text-violet-400',
    softBg: 'bg-violet-500/12',
    border: 'border-violet-500/40',
  },
  cta: {
    label: 'CTA URL',
    icon: ExternalLink,
    color: 'text-sky-600 dark:text-sky-400',
    softBg: 'bg-sky-500/12',
    border: 'border-sky-500/40',
  },
  media: {
    label: 'Media / Sticker',
    icon: ImageIcon,
    color: 'text-fuchsia-600 dark:text-fuchsia-400',
    softBg: 'bg-fuchsia-500/12',
    border: 'border-fuchsia-500/40',
  },
  location: {
    label: 'Ubicación',
    icon: MapPin,
    color: 'text-amber-600 dark:text-amber-400',
    softBg: 'bg-amber-500/12',
    border: 'border-amber-500/40',
  },
  template: {
    label: 'Plantilla / Flow',
    icon: FileText,
    color: 'text-teal-600 dark:text-teal-400',
    softBg: 'bg-teal-500/12',
    border: 'border-teal-500/40',
  },
  handoff: {
    label: 'Agente Humano',
    icon: UserCheck,
    color: 'text-rose-600 dark:text-rose-400',
    softBg: 'bg-rose-500/12',
    border: 'border-rose-500/40',
  },
  webhook: {
    label: 'Webhook CRM',
    icon: Webhook,
    color: 'text-indigo-600 dark:text-indigo-400',
    softBg: 'bg-indigo-500/12',
    border: 'border-indigo-500/40',
  },
};

const DEFAULT_FLOW_NODES: FlowNode[] = [
  {
    id: 'n-trigger',
    kind: 'trigger',
    title: 'Mensaje entrante',
    subtitle: 'WhatsApp · IG · FB · TikTok',
    body: 'Se activa cuando el cliente escribe por cualquier canal conectado en Octuvia.',
    x: 40,
    y: 160,
    channel: 'all',
    nextIds: ['n-buttons'],
  },
  {
    id: 'n-buttons',
    kind: 'buttons',
    title: 'Menú de Bienvenida',
    subtitle: 'Botones interactivos',
    body: '¡Hola! Bienvenido a LOA Network. ¿En qué podemos ayudarte hoy?',
    x: 340,
    y: 60,
    buttons: ['Ver Planes', 'Mis Pagos', 'Soporte'],
    nextIds: ['n-list', 'n-cta', 'n-handoff'],
  },
  {
    id: 'n-list',
    kind: 'list',
    title: 'Catálogo de Planes',
    subtitle: 'Lista interactiva',
    body: 'Selecciona el plan de fibra óptica que te interesa conocer:',
    x: 680,
    y: 20,
    listTitle: 'Planes disponibles',
    listItems: ['Plan 100 Mbps · S/ 59', 'Plan 200 Mbps · S/ 79', 'Plan 400 Mbps · S/ 109'],
    nextIds: ['n-media'],
  },
  {
    id: 'n-cta',
    kind: 'cta',
    title: 'Portal de Pagos',
    subtitle: 'Botón CTA URL',
    body: 'Consulta tus recibos pendientes, historial de pagos y contratos firmados.',
    x: 680,
    y: 215,
    ctaLabel: 'Abrir Portal',
    ctaUrl: 'https://vps.turboperu.com',
    nextIds: ['n-template'],
  },
  {
    id: 'n-handoff',
    kind: 'handoff',
    title: 'Derivar a Asesor',
    subtitle: 'Cambia Bot → Usuario',
    body: 'Notifica al equipo de soporte y desbloquea la escritura manual en el chat.',
    x: 680,
    y: 390,
    nextIds: ['n-webhook'],
  },
  {
    id: 'n-media',
    kind: 'media',
    title: 'Enviar Brochure / Sticker',
    subtitle: 'Documento + Imagen',
    body: 'Adjunta la ficha comercial en PDF o sticker de bienvenida.',
    x: 1010,
    y: 20,
    mediaKind: 'document',
    nextIds: ['n-location'],
  },
  {
    id: 'n-template',
    kind: 'template',
    title: 'Recordatorio Recibo',
    subtitle: 'Plantilla Meta / Flow',
    body: 'Envía plantilla aprobada fuera de la ventana de 24 horas.',
    x: 1010,
    y: 215,
    nextIds: ['n-webhook'],
  },
  {
    id: 'n-location',
    kind: 'location',
    title: 'Cobertura / GPS',
    subtitle: 'Ubicación interactiva',
    body: 'Solicita o envía la ubicación exacta de la instalación.',
    x: 1320,
    y: 20,
    nextIds: [],
  },
  {
    id: 'n-webhook',
    kind: 'webhook',
    title: 'Sincronizar CRM',
    subtitle: 'Webhook / Evento LOA',
    body: 'Registra el lead, estado de acta o pago en tiempo real.',
    x: 1320,
    y: 260,
    nextIds: [],
  },
];

const DEFAULT_TRAINER: TrainerConfig = {
  botName: 'LOA Asistente',
  tone: 'Cercano y profesional',
  hours: 'Lun - Sáb · 08:00 - 20:00',
  welcomeMessage: '¡Hola! Soy el asistente virtual de LOA Network. ¿Te ayudo con planes, recibos o tu instalación?',
  fallbackMessage: 'No entendí bien tu consulta. ¿Quieres que te comunique con un asesor?',
  escalationKeywords: 'asesor, humano, reclamo, urgente, cancelar',
  rules: [
    {
      id: 'r-1',
      category: 'Ventas',
      triggers: 'plan, planes, precio, internet, fibra, megas',
      response: 'Contamos con planes de fibra simétrica: 100 Mbps (S/ 59), 200 Mbps (S/ 79) y 400 Mbps (S/ 109). ¿Te comparto cobertura?',
      active: true,
    },
    {
      id: 'r-2',
      category: 'Pagos',
      triggers: 'recibo, pago, pagar, deuda, factura, vencimiento',
      response: 'Puedes revisar tus recibos y pagar en línea desde tu portal de cliente. Si necesitas tu PDF, indícame tu DNI o RUC.',
      active: true,
    },
    {
      id: 'r-3',
      category: 'Instalación',
      triggers: 'acta, instalacion, tecnico, cuando llegan, visita',
      response: 'Nuestro equipo técnico coordina las visitas por WhatsApp y te enviará el estado de tu acta junto al PDF firmado.',
      active: true,
    },
    {
      id: 'r-4',
      category: 'Soporte',
      triggers: 'sin internet, lento, router, wifi, corte, falla',
      response: 'Lamentamos el inconveniente. Por favor reinicia tu router 30 segundos o envíame tu DNI para derivarte con un técnico.',
      active: true,
    },
  ],
};

const DEFAULT_PROCESSES: ProcessAutomationItem[] = [
  {
    id: 'p-rec-emit',
    group: 'receipts',
    title: 'Al emitir un nuevo recibo',
    description: 'Envía automáticamente el resumen del recibo y su enlace PDF cuando se genera.',
    enabled: true,
    channel: 'whatsapp',
    timing: 'inmediato',
    template: 'Hola {cliente}, se ha emitido tu recibo *{codigo}* por *{monto}* con vencimiento el {vencimiento}. Descárgalo aquí: {link_pdf}',
    variables: ['{cliente}', '{codigo}', '{monto}', '{vencimiento}', '{link_pdf}'],
  },
  {
    id: 'p-rec-remind',
    group: 'receipts',
    title: 'Recordatorio antes de vencer',
    description: 'Avisa preventivamente al cliente antes de la fecha límite de pago.',
    enabled: true,
    channel: 'whatsapp',
    timing: '2_dias_antes',
    template: 'Hola {cliente}, te recordamos que tu recibo *{codigo}* por *{monto}* vence el {vencimiento}. Paga a tiempo para evitar cortes: {link_pdf}',
    variables: ['{cliente}', '{codigo}', '{monto}', '{vencimiento}', '{link_pdf}'],
  },
  {
    id: 'p-rec-overdue',
    group: 'receipts',
    title: 'Aviso de recibo vencido',
    description: 'Notifica automáticamente cuando un recibo pasa a estado vencido.',
    enabled: false,
    channel: 'whatsapp',
    timing: '1_dia_despues',
    template: 'Hola {cliente}, tu recibo *{codigo}* por *{monto}* se encuentra vencido desde el {vencimiento}. Regularízalo aquí: {link_pdf}',
    variables: ['{cliente}', '{codigo}', '{monto}', '{vencimiento}', '{link_pdf}'],
  },
  {
    id: 'p-act-created',
    group: 'acts',
    title: 'Acta creada / agendada',
    description: 'Informa al cliente el código de acta, fecha y técnico asignado.',
    enabled: true,
    channel: 'whatsapp',
    timing: 'inmediato',
    template: 'Hola {cliente}, tu acta *{acta}* ha sido agendada. Técnico asignado: {tecnico}. Estado actual: *{estado}*.',
    variables: ['{cliente}', '{acta}', '{tecnico}', '{estado}'],
  },
  {
    id: 'p-act-done',
    group: 'acts',
    title: 'Acta completada + PDF firmado',
    description: 'Envía el acta digital firmada cuando el técnico cambia el estado a Completada.',
    enabled: true,
    channel: 'whatsapp',
    timing: 'inmediato',
    template: '¡Listo {cliente}! Tu instalación (Acta *{acta}*) fue completada por {tecnico}. Descarga tu copia firmada: {link_pdf}',
    variables: ['{cliente}', '{acta}', '{tecnico}', '{estado}', '{link_pdf}'],
  },
  {
    id: 'p-act-obs',
    group: 'acts',
    title: 'Acta observada o reprogramada',
    description: 'Avisa al cliente cuando un acta requiere atención o nueva visita.',
    enabled: false,
    channel: 'whatsapp',
    timing: 'inmediato',
    template: 'Hola {cliente}, tu acta *{acta}* pasó al estado *{estado}*. Pronto nuestro equipo se comunicará para reprogramar la visita.',
    variables: ['{cliente}', '{acta}', '{tecnico}', '{estado}'],
  },
  {
    id: 'p-con-ready',
    group: 'contracts',
    title: 'Envío de contrato para firma',
    description: 'Envía el enlace público del contrato al registrar o activar un servicio.',
    enabled: true,
    channel: 'whatsapp',
    timing: 'inmediato',
    template: 'Hola {cliente}, tu contrato de *{servicio}* ya está disponible para revisión y descarga: {link_contrato}',
    variables: ['{cliente}', '{servicio}', '{link_contrato}'],
  },
  {
    id: 'p-con-signed',
    group: 'contracts',
    title: 'Confirmación de contrato firmado',
    description: 'Entrega la copia final cuando el contrato queda validado y activo.',
    enabled: false,
    channel: 'whatsapp_2',
    timing: 'inmediato',
    template: 'Gracias {cliente}, confirmamos que tu contrato de *{servicio}* ha sido firmado y activado. Copia digital: {link_contrato}',
    variables: ['{cliente}', '{servicio}', '{link_contrato}'],
  },
];

const CARD_W = 246;
const CARD_H = 122;

export function AutomationPage() {
  const { showToast, confirmAction, getButtonClasses, getBadgeClasses, getCardGridClass } = useDesign();
  const { user } = useAuth();
  const storageSuffix = user?.tenantId || 'default';

  const [tab, setTab] = useState<AutoTab>('flow');

  // --- TAB 1: FLOW ---
  const [nodes, setNodes] = useState<FlowNode[]>(() => {
    try {
      const raw = localStorage.getItem(`loa_auto_flow_${storageSuffix}`);
      return raw ? JSON.parse(raw) : DEFAULT_FLOW_NODES;
    } catch {
      return DEFAULT_FLOW_NODES;
    }
  });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.88);
  const [dragging, setDragging] = useState<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [addNodeMenuOpen, setAddNodeMenuOpen] = useState(false);
  const addNodeRef = useRef<HTMLDivElement>(null);

  // --- TAB 2: TRAINER ---
  const [trainer, setTrainer] = useState<TrainerConfig>(() => {
    try {
      const raw = localStorage.getItem(`loa_auto_trainer_${storageSuffix}`);
      return raw ? JSON.parse(raw) : DEFAULT_TRAINER;
    } catch {
      return DEFAULT_TRAINER;
    }
  });
  const [simInput, setSimInput] = useState('');
  const [simMessages, setSimMessages] = useState<{ from: 'bot' | 'user'; text: string; tag?: string }[]>([
    { from: 'bot', text: DEFAULT_TRAINER.welcomeMessage, tag: 'Bienvenida' },
  ]);

  // --- TAB 3: PROCESSES ---
  const [processes, setProcesses] = useState<ProcessAutomationItem[]>(() => {
    try {
      const raw = localStorage.getItem(`loa_auto_processes_${storageSuffix}`);
      return raw ? JSON.parse(raw) : DEFAULT_PROCESSES;
    } catch {
      return DEFAULT_PROCESSES;
    }
  });

  const primaryBtn = getButtonClasses();
  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13.5px] text-[var(--loa-text)] transition-colors';

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (addNodeRef.current && !addNodeRef.current.contains(e.target as Node)) {
        setAddNodeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Dragging logic for canvas nodes
  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      const dx = (e.clientX - dragging.startX) / zoom;
      const dy = (e.clientY - dragging.startY) / zoom;
      setNodes((prev) =>
        prev.map((n) =>
          n.id === dragging.id
            ? { ...n, x: Math.max(12, Math.round(dragging.origX + dx)), y: Math.max(12, Math.round(dragging.origY + dy)) }
            : n,
        ),
      );
    };
    const onUp = () => setDragging(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragging, zoom]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;

  const saveFlow = () => {
    try {
      localStorage.setItem(`loa_auto_flow_${storageSuffix}`, JSON.stringify(nodes));
    } catch {}
    showToast('Flujo de automatización guardado', 'success');
  };

  const resetFlow = () => {
    confirmAction({
      title: 'Restablecer flujo',
      description: 'Se restaurarán las tarjetas y conexiones de ejemplo de Octuvia.',
      confirmText: 'Restablecer',
      destructive: true,
      onConfirm: async () => {
        setNodes(DEFAULT_FLOW_NODES);
        setSelectedNodeId(null);
        setZoom(0.88);
        try {
          localStorage.setItem(`loa_auto_flow_${storageSuffix}`, JSON.stringify(DEFAULT_FLOW_NODES));
        } catch {}
        showToast('Flujo restablecido', 'info');
      },
    });
  };

  const addFlowNode = (kind: FlowNodeKind) => {
    const meta = NODE_META[kind];
    const id = `n-${Date.now()}`;
    const newNode: FlowNode = {
      id,
      kind,
      title: meta.label,
      subtitle: 'Octuvia API',
      body: 'Edita el mensaje o configuración desde el panel derecho.',
      x: 120 + (nodes.length % 4) * 90,
      y: 80 + (nodes.length % 3) * 110,
      buttons: kind === 'buttons' ? ['Opción 1', 'Opción 2'] : undefined,
      listTitle: kind === 'list' ? 'Opciones' : undefined,
      listItems: kind === 'list' ? ['Item 1', 'Item 2'] : undefined,
      ctaLabel: kind === 'cta' ? 'Abrir enlace' : undefined,
      ctaUrl: kind === 'cta' ? 'https://' : undefined,
      mediaKind: kind === 'media' ? 'image' : undefined,
      nextIds: [],
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(id);
    setAddNodeMenuOpen(false);
  };

  const updateSelectedNode = (patch: Partial<FlowNode>) => {
    if (!selectedNodeId) return;
    setNodes((prev) => prev.map((n) => (n.id === selectedNodeId ? { ...n, ...patch } : n)));
  };

  const deleteSelectedNode = () => {
    if (!selectedNodeId) return;
    setNodes((prev) =>
      prev
        .filter((n) => n.id !== selectedNodeId)
        .map((n) => ({ ...n, nextIds: (n.nextIds || []).filter((id) => id !== selectedNodeId) })),
    );
    setSelectedNodeId(null);
    showToast('Tarjeta eliminada del flujo', 'info');
  };

  // --- Trainer helpers ---
  const saveTrainer = () => {
    try {
      localStorage.setItem(`loa_auto_trainer_${storageSuffix}`, JSON.stringify(trainer));
    } catch {}
    showToast('Entrenamiento del bot guardado', 'success');
  };

  const addTrainerRule = () => {
    setTrainer((prev) => ({
      ...prev,
      rules: [
        {
          id: `r-${Date.now()}`,
          category: 'Ventas',
          triggers: '',
          response: '',
          active: true,
        },
        ...prev.rules,
      ],
    }));
  };

  const handleSimulateBot = (e?: FormEvent, preset?: string) => {
    if (e) e.preventDefault();
    const txt = (preset ?? simInput).trim();
    if (!txt) return;
    const lower = txt.toLowerCase();
    const escWords = trainer.escalationKeywords
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    let reply = trainer.fallbackMessage;
    let tag = 'Fallback';

    if (escWords.some((w) => w && lower.includes(w))) {
      reply = 'Te estoy derivando con un asesor humano. Se desbloqueó el modo Usuario en la bandeja.';
      tag = 'Escalamiento';
    } else {
      const matched = trainer.rules.find(
        (r) =>
          r.active &&
          r.triggers
            .split(',')
            .map((k) => k.trim().toLowerCase())
            .filter(Boolean)
            .some((k) => lower.includes(k)),
      );
      if (matched) {
        reply = matched.response || trainer.fallbackMessage;
        tag = matched.category;
      }
    }

    setSimMessages((prev) => [...prev, { from: 'user', text: txt }, { from: 'bot', text: reply, tag }]);
    if (!preset) setSimInput('');
  };

  // --- Processes helpers ---
  const saveProcesses = () => {
    try {
      localStorage.setItem(`loa_auto_processes_${storageSuffix}`, JSON.stringify(processes));
    } catch {}
    showToast('Automatizaciones de pagos y procesos guardadas', 'success');
  };

  const updateProcess = (id: string, patch: Partial<ProcessAutomationItem>) => {
    setProcesses((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const tabs: { key: AutoTab; label: string; icon: typeof Workflow }[] = [
    { key: 'flow', label: 'Flujo', icon: Workflow },
    { key: 'trainer', label: 'Entrenador', icon: Bot },
    { key: 'processes', label: 'Pagos y procesos', icon: Receipt },
  ];

  // Compute SVG connectors
  const edges: { key: string; d: string; color: string }[] = [];
  for (const from of nodes) {
    for (const toId of from.nextIds || []) {
      const to = nodes.find((n) => n.id === toId);
      if (!to) continue;
      const x1 = from.x + CARD_W;
      const y1 = from.y + CARD_H / 2;
      const x2 = to.x;
      const y2 = to.y + CARD_H / 2;
      const dx = Math.max(55, Math.abs(x2 - x1) * 0.5);
      edges.push({
        key: `${from.id}-${to.id}`,
        d: `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`,
        color: selectedNodeId === from.id || selectedNodeId === to.id ? 'var(--loa-accent)' : 'var(--loa-border-strong)',
      });
    }
  }

  return (
    <div className="space-y-4">
      {/* Pestañas horizontales deslizables en móvil */}
      <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto no-scrollbar lg:flex-wrap pb-0.5">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`relative shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl text-[13.5px] font-medium transition-colors cursor-pointer ${
                active ? 'text-[var(--loa-text)]' : 'text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="automation-tab-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  className="absolute inset-0 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] shadow-xs"
                />
              )}
              <Icon size={15} className="relative z-10" />
              <span className="relative z-10 whitespace-nowrap">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* =====================================================
          TAB 1: FLUJO (Canvas visual de cards Octuvia)
          ===================================================== */}
      {tab === 'flow' && (
        <div className="loa-card overflow-hidden flex flex-col h-[calc(100dvh-168px)] lg:h-[calc(100dvh-96px)] min-h-[520px]">
          {/* Toolbar del canvas */}
          <div className="p-3 border-b border-[var(--loa-border)] bg-[var(--loa-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <div className="relative" ref={addNodeRef}>
                <button
                  type="button"
                  onClick={() => setAddNodeMenuOpen((o) => !o)}
                  className={primaryBtn.className}
                  style={primaryBtn.style}
                >
                  <Plus size={15} />
                  Agregar tarjeta
                </button>
                <AnimatePresence>
                  {addNodeMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.96 }}
                      className="loa-popover absolute top-[calc(100%+8px)] left-0 w-60 p-1.5 z-40 grid grid-cols-1 gap-0.5"
                    >
                      {(Object.keys(NODE_META) as FlowNodeKind[]).map((kind) => {
                        const meta = NODE_META[kind];
                        const Icon = meta.icon;
                        return (
                          <button
                            key={kind}
                            type="button"
                            onClick={() => addFlowNode(kind)}
                            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] font-medium text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] cursor-pointer text-left"
                          >
                            <span className={`w-7 h-7 rounded-lg ${meta.softBg} ${meta.color} flex items-center justify-center shrink-0`}>
                              <Icon size={14} />
                            </span>
                            {meta.label}
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <span className={getBadgeClasses('neutral')}>
                {nodes.length} nodos · Octuvia
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
                className="w-9 h-9 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] flex items-center justify-center cursor-pointer"
                title="Alejar"
              >
                <ZoomOut size={15} />
              </button>
              <span className="text-[12px] font-mono text-[var(--loa-text-muted)] w-11 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))}
                className="w-9 h-9 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] flex items-center justify-center cursor-pointer"
                title="Acercar"
              >
                <ZoomIn size={15} />
              </button>
              <button
                type="button"
                onClick={resetFlow}
                className="w-9 h-9 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] flex items-center justify-center cursor-pointer"
                title="Restablecer flujo"
              >
                <RotateCcw size={15} />
              </button>
              <button
                type="button"
                onClick={saveFlow}
                className="px-3.5 h-9 rounded-xl bg-[var(--loa-text)] text-[var(--loa-surface)] text-[12.5px] font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Save size={14} />
                Guardar
              </button>
            </div>
          </div>

          {/* Área de Canvas + Inspector derecho */}
          <div className="flex-1 min-h-0 flex overflow-hidden relative">
            <div
              className="flex-1 overflow-auto relative bg-[var(--loa-bg)]"
              style={{
                backgroundImage: 'radial-gradient(color-mix(in srgb, var(--loa-text-muted) 28%, transparent) 1.2px, transparent 1.2px)',
                backgroundSize: '22px 22px',
              }}
              onClick={() => setSelectedNodeId(null)}
            >
              <div
                style={{
                  width: 1700,
                  height: 760,
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                }}
                className="relative"
              >
                {/* Conectores SVG */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none" overflow="visible">
                  {edges.map((edge) => (
                    <path
                      key={edge.key}
                      d={edge.d}
                      fill="none"
                      stroke={edge.color}
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      className="transition-colors"
                    />
                  ))}
                </svg>

                {/* Tarjetas arrastrables */}
                {nodes.map((node) => {
                  const meta = NODE_META[node.kind];
                  const Icon = meta.icon;
                  const selected = selectedNodeId === node.id;

                  return (
                    <div
                      key={node.id}
                      style={{ left: node.x, top: node.y, width: CARD_W }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedNodeId(node.id);
                      }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedNodeId(node.id);
                        setDragging({
                          id: node.id,
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: node.x,
                          origY: node.y,
                        });
                      }}
                      className={`absolute rounded-2xl bg-[var(--loa-surface)] border-2 p-3.5 select-none cursor-grab active:cursor-grabbing transition-shadow ${
                        selected
                          ? `${meta.border} shadow-lg`
                          : 'border-[var(--loa-border)] shadow-xs hover:shadow-md'
                      }`}
                    >
                      {/* Puertos laterales */}
                      <span className="absolute -left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[var(--loa-surface)] border-2 border-[var(--loa-border-strong)]" />
                      <span className="absolute -right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[var(--loa-surface)] border-2 border-[var(--loa-accent)]" />

                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-8 h-8 rounded-xl ${meta.softBg} ${meta.color} flex items-center justify-center shrink-0`}>
                            <Icon size={15} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-[var(--loa-text)] truncate leading-tight">
                              {node.title}
                            </p>
                            <p className="text-[10.5px] text-[var(--loa-text-muted)] truncate">
                              {node.subtitle}
                            </p>
                          </div>
                        </div>
                        <GripVertical size={14} className="text-[var(--loa-text-muted)] shrink-0 opacity-60" />
                      </div>

                      <p className="text-[11.5px] text-[var(--loa-text-secondary)] line-clamp-2 leading-snug">
                        {node.body}
                      </p>

                      {node.buttons && node.buttons.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1">
                          {node.buttons.slice(0, 3).map((b, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] font-semibold"
                            >
                              {b}
                            </span>
                          ))}
                        </div>
                      )}

                      {node.listItems && node.listItems.length > 0 && (
                        <div className="mt-2 text-[10px] font-medium text-violet-600 dark:text-violet-400">
                          {node.listItems.length} opciones en lista
                        </div>
                      )}

                      {node.ctaLabel && (
                        <div className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                          <ExternalLink size={10} />
                          {node.ctaLabel}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Inspector lateral de tarjeta seleccionada */}
            <AnimatePresence>
              {selectedNode && (
                <motion.aside
                  initial={{ x: '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '100%' }}
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="w-full sm:w-[320px] absolute sm:relative right-0 top-0 bottom-0 bg-[var(--loa-surface)] border-l border-[var(--loa-border)] flex flex-col z-20 shadow-xl sm:shadow-none"
                >
                  <div className="px-4 py-3 border-b border-[var(--loa-border)] flex items-center justify-between">
                    <span className="text-[13.5px] font-semibold text-[var(--loa-text)]">
                      Editar tarjeta
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedNodeId(null)}
                      className="p-1.5 rounded-lg hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-muted)] cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    <div>
                      <label className="text-[11.5px] font-medium text-[var(--loa-text-muted)] mb-1 block">Título</label>
                      <input
                        value={selectedNode.title}
                        onChange={(e) => updateSelectedNode({ title: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="text-[11.5px] font-medium text-[var(--loa-text-muted)] mb-1 block">Subtítulo / Canal</label>
                      <input
                        value={selectedNode.subtitle}
                        onChange={(e) => updateSelectedNode({ subtitle: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="text-[11.5px] font-medium text-[var(--loa-text-muted)] mb-1 block">Mensaje / Descripción</label>
                      <textarea
                        rows={3}
                        value={selectedNode.body}
                        onChange={(e) => updateSelectedNode({ body: e.target.value })}
                        className={inputCls}
                      />
                    </div>

                    {selectedNode.kind === 'buttons' && (
                      <div className="space-y-2">
                        <label className="text-[11.5px] font-medium text-[var(--loa-text-muted)] block">
                          Botones rápidos (máx. 3)
                        </label>
                        {(selectedNode.buttons || []).map((btn, idx) => (
                          <div key={idx} className="flex items-center gap-1.5">
                            <input
                              value={btn}
                              onChange={(e) => {
                                const next = [...(selectedNode.buttons || [])];
                                next[idx] = e.target.value;
                                updateSelectedNode({ buttons: next });
                              }}
                              className={`${inputCls} !py-2 text-[12.5px]`}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedNode({
                                  buttons: (selectedNode.buttons || []).filter((_, i) => i !== idx),
                                })
                              }
                              className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                        {(selectedNode.buttons || []).length < 3 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedNode({
                                buttons: [...(selectedNode.buttons || []), 'Nuevo botón'],
                              })
                            }
                            className="w-full py-1.5 rounded-xl border border-dashed border-[var(--loa-border-strong)] text-[12px] font-medium text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                          >
                            + Añadir botón
                          </button>
                        )}
                      </div>
                    )}

                    {selectedNode.kind === 'list' && (
                      <div className="space-y-2">
                        <label className="text-[11.5px] font-medium text-[var(--loa-text-muted)] block">
                          Opciones de lista (una por línea)
                        </label>
                        <textarea
                          rows={4}
                          value={(selectedNode.listItems || []).join('\n')}
                          onChange={(e) =>
                            updateSelectedNode({
                              listItems: e.target.value.split('\n').filter(Boolean),
                            })
                          }
                          className={inputCls}
                        />
                      </div>
                    )}

                    {selectedNode.kind === 'cta' && (
                      <div className="space-y-2">
                        <div>
                          <label className="text-[11.5px] font-medium text-[var(--loa-text-muted)] mb-1 block">Texto del botón CTA</label>
                          <input
                            value={selectedNode.ctaLabel || ''}
                            onChange={(e) => updateSelectedNode({ ctaLabel: e.target.value })}
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="text-[11.5px] font-medium text-[var(--loa-text-muted)] mb-1 block">URL destino</label>
                          <input
                            value={selectedNode.ctaUrl || ''}
                            onChange={(e) => updateSelectedNode({ ctaUrl: e.target.value })}
                            className={inputCls}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="p-3 border-t border-[var(--loa-border)] flex items-center gap-2">
                    <button
                      type="button"
                      onClick={deleteSelectedNode}
                      className="flex-1 py-2 rounded-xl border border-rose-500/30 text-rose-600 hover:bg-rose-500/10 text-[12.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 size={14} />
                      Eliminar
                    </button>
                  </div>
                </motion.aside>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* =====================================================
          TAB 2: ENTRENADOR DEL BOT
          ===================================================== */}
      {tab === 'trainer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Columna izquierda: Configuración + Reglas Q&A */}
          <div className="lg:col-span-7 space-y-4">
            <div className="loa-card p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                  <Sparkles size={17} />
                </span>
                <div>
                  <h3 className="text-[15px] font-semibold text-[var(--loa-text)]">Identidad y reglas del bot</h3>
                  <p className="text-[12px] text-[var(--loa-text-muted)]">Define cómo responde el asistente antes de derivar a un usuario.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[12px] font-medium text-[var(--loa-text-muted)] mb-1 block">Nombre del bot</label>
                  <input
                    value={trainer.botName}
                    onChange={(e) => setTrainer({ ...trainer, botName: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[12px] font-medium text-[var(--loa-text-muted)] mb-1 block">Tono de conversación</label>
                  <CustomSelect
                    value={trainer.tone}
                    onChange={(v) => setTrainer({ ...trainer, tone: v })}
                    options={[
                      { value: 'Cercano y profesional', label: 'Cercano y profesional' },
                      { value: 'Formal y corporativo', label: 'Formal y corporativo' },
                      { value: 'Breve y directo', label: 'Breve y directo' },
                      { value: 'Amigable y juvenil', label: 'Amigable y juvenil' },
                    ]}
                  />
                </div>
              </div>

              <div>
                <label className="text-[12px] font-medium text-[var(--loa-text-muted)] mb-1 block">Mensaje de bienvenida</label>
                <textarea
                  rows={2}
                  value={trainer.welcomeMessage}
                  onChange={(e) => setTrainer({ ...trainer, welcomeMessage: e.target.value })}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[12px] font-medium text-[var(--loa-text-muted)] mb-1 block">Mensaje de respaldo</label>
                  <input
                    value={trainer.fallbackMessage}
                    onChange={(e) => setTrainer({ ...trainer, fallbackMessage: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[12px] font-medium text-[var(--loa-text-muted)] mb-1 block">Palabras de escalamiento a humano</label>
                  <input
                    value={trainer.escalationKeywords}
                    onChange={(e) => setTrainer({ ...trainer, escalationKeywords: e.target.value })}
                    placeholder="asesor, reclamo, urgente..."
                    className={inputCls}
                  />
                </div>
              </div>
            </div>

            {/* Base de conocimiento / Respuestas entrenadas */}
            <div className="loa-card p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[15px] font-semibold text-[var(--loa-text)]">Respuestas entrenadas ({trainer.rules.length})</h3>
                  <p className="text-[12px] text-[var(--loa-text-muted)]">Palabras clave separadas por coma → respuesta automática.</p>
                </div>
                <button type="button" onClick={addTrainerRule} className={primaryBtn.className} style={primaryBtn.style}>
                  <Plus size={14} />
                  Nueva regla
                </button>
              </div>

              <div className="space-y-3">
                {trainer.rules.map((rule) => (
                  <div key={rule.id} className="p-3.5 rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-bg)]/40 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-36">
                        <CustomSelect
                          value={rule.category}
                          onChange={(v) =>
                            setTrainer((prev) => ({
                              ...prev,
                              rules: prev.rules.map((r) => (r.id === rule.id ? { ...r, category: v as TrainerRule['category'] } : r)),
                            }))
                          }
                          options={[
                            { value: 'Ventas', label: 'Ventas' },
                            { value: 'Pagos', label: 'Pagos' },
                            { value: 'Instalación', label: 'Instalación' },
                            { value: 'Soporte', label: 'Soporte' },
                          ]}
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setTrainer((prev) => ({
                              ...prev,
                              rules: prev.rules.map((r) => (r.id === rule.id ? { ...r, active: !r.active } : r)),
                            }))
                          }
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                            rule.active
                              ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                              : 'bg-[var(--loa-surface-muted)] text-[var(--loa-text-muted)]'
                          }`}
                        >
                          {rule.active ? 'Activa' : 'Pausada'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setTrainer((prev) => ({
                              ...prev,
                              rules: prev.rules.filter((r) => r.id !== rule.id),
                            }))
                          }
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <input
                      value={rule.triggers}
                      onChange={(e) =>
                        setTrainer((prev) => ({
                          ...prev,
                          rules: prev.rules.map((r) => (r.id === rule.id ? { ...r, triggers: e.target.value } : r)),
                        }))
                      }
                      placeholder="Palabras clave (ej. plan, precio, fibra)"
                      className={`${inputCls} !py-2 text-[12.5px]`}
                    />
                    <textarea
                      rows={2}
                      value={rule.response}
                      onChange={(e) =>
                        setTrainer((prev) => ({
                          ...prev,
                          rules: prev.rules.map((r) => (r.id === rule.id ? { ...r, response: e.target.value } : r)),
                        }))
                      }
                      placeholder="Respuesta del bot..."
                      className={`${inputCls} !py-2 text-[12.5px]`}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Barra guardar: inline en móvil, sticky sólida en desktop */}
            <div className="loa-card p-3.5 flex items-center justify-between gap-3 bg-[var(--loa-surface)] lg:sticky lg:bottom-3 shadow-sm">
              <span className="text-[12.5px] text-[var(--loa-text-muted)]">
                Guarda los cambios para aplicar el entrenamiento.
              </span>
              <button type="button" onClick={saveTrainer} className={primaryBtn.className} style={primaryBtn.style}>
                <Save size={14} />
                Guardar entrenamiento
              </button>
            </div>
          </div>

          {/* Columna derecha: Simulador en vivo */}
          <div className="lg:col-span-5 loa-card overflow-hidden flex flex-col h-[540px] lg:sticky lg:top-4">
            <div className="px-4 py-3 border-b border-[var(--loa-border)] flex items-center justify-between bg-[var(--loa-surface)]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-500 via-violet-500 to-fuchsia-500 text-white flex items-center justify-center">
                  <Bot size={17} />
                </div>
                <div>
                  <p className="text-[13.5px] font-semibold text-[var(--loa-text)]">{trainer.botName}</p>
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400">Simulador en vivo</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSimMessages([{ from: 'bot', text: trainer.welcomeMessage, tag: 'Bienvenida' }])}
                className="p-1.5 rounded-lg hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-muted)] cursor-pointer"
                title="Reiniciar chat"
              >
                <RotateCcw size={14} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-[var(--loa-bg)]/45">
              {simMessages.map((m, i) => (
                <div key={i} className={`flex ${m.from === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] px-3.5 py-2 rounded-2xl text-[13px] space-y-1 ${
                      m.from === 'user'
                        ? 'bg-[var(--loa-text)] text-[var(--loa-surface)] rounded-br-sm'
                        : 'bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[var(--loa-text)] rounded-bl-sm'
                    }`}
                  >
                    <p className="leading-relaxed">{m.text}</p>
                    {m.tag && (
                      <span className="inline-block text-[10px] font-semibold text-[var(--loa-accent)]">
                        {m.tag}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="px-3 pt-2 flex gap-1.5 overflow-x-auto no-scrollbar bg-[var(--loa-surface)] border-t border-[var(--loa-border)]">
              {['Ver planes', 'Mi recibo', 'Estado acta', 'Hablar con asesor'].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleSimulateBot(undefined, q)}
                  className="shrink-0 px-2.5 py-1 rounded-full bg-[var(--loa-surface-muted)] hover:bg-[var(--loa-surface-hover)] text-[11px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>

            <form onSubmit={handleSimulateBot} className="p-3 bg-[var(--loa-surface)] flex items-center gap-2">
              <input
                value={simInput}
                onChange={(e) => setSimInput(e.target.value)}
                placeholder="Escribe un mensaje de prueba..."
                className={`${inputCls} !py-2 flex-1`}
              />
              <button type="submit" className="w-9.5 h-9.5 rounded-xl bg-[var(--loa-text)] text-[var(--loa-surface)] flex items-center justify-center shrink-0 cursor-pointer">
                <Send size={15} />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================
          TAB 3: PAGOS Y PROCESOS
          ===================================================== */}
      {tab === 'processes' && (
        <div className="space-y-6">
          {(
            [
              { key: 'receipts', title: 'Automatización de Recibos y Pagos', icon: Receipt, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500/12' },
              { key: 'acts', title: 'Estados de Actas de Instalación', icon: FileCheck2, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-500/12' },
              { key: 'contracts', title: 'Envío de Contratos', icon: ScrollText, color: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-500/12' },
            ] as const
          ).map((section) => {
            const Icon = section.icon;
            const items = processes.filter((p) => p.group === section.key);

            return (
              <div key={section.key} className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className={`w-9 h-9 rounded-xl ${section.bg} ${section.color} flex items-center justify-center`}>
                    <Icon size={17} />
                  </span>
                  <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)]">{section.title}</h3>
                </div>

                <div className={getCardGridClass()}>
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className={`loa-card p-4 flex flex-col gap-3 transition-opacity ${item.enabled ? '' : 'opacity-75'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-[var(--loa-text)]">{item.title}</p>
                          <p className="text-[12px] text-[var(--loa-text-muted)] mt-0.5 leading-snug">{item.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => updateProcess(item.id, { enabled: !item.enabled })}
                          className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                            item.enabled ? 'bg-emerald-500' : 'bg-[var(--loa-border-strong)]'
                          }`}
                          aria-label={item.enabled ? 'Desactivar automatización' : 'Activar automatización'}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                              item.enabled ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <CustomSelect
                          value={item.channel}
                          onChange={(v) => updateProcess(item.id, { channel: v as 'whatsapp' | 'whatsapp_2' })}
                          options={[
                            { value: 'whatsapp', label: 'WhatsApp' },
                            { value: 'whatsapp_2', label: 'WhatsApp 2' },
                          ]}
                        />
                        <CustomSelect
                          value={item.timing}
                          onChange={(v) => updateProcess(item.id, { timing: v })}
                          options={[
                            { value: 'inmediato', label: 'Inmediato' },
                            { value: '2_dias_antes', label: '2 días antes' },
                            { value: '1_dia_antes', label: '1 día antes' },
                            { value: '1_dia_despues', label: '1 día después' },
                          ]}
                        />
                      </div>

                      <textarea
                        rows={3}
                        value={item.template}
                        onChange={(e) => updateProcess(item.id, { template: e.target.value })}
                        className={`${inputCls} !py-2 text-[12.5px] leading-relaxed`}
                      />

                      <div className="flex flex-wrap gap-1">
                        {item.variables.map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => updateProcess(item.id, { template: `${item.template} ${v}` })}
                            className="px-1.5 py-0.5 rounded-md bg-[var(--loa-surface-muted)] hover:bg-[var(--loa-accent-soft)] text-[10.5px] font-mono text-[var(--loa-text-secondary)] hover:text-[var(--loa-accent-text)] cursor-pointer"
                            title="Insertar variable"
                          >
                            {v}
                          </button>
                        ))}
                      </div>

                      <div className="pt-1 mt-auto flex items-center justify-between gap-2 border-t border-[var(--loa-border)]">
                        <span className="inline-flex items-center gap-1 text-[11.5px] text-[var(--loa-text-muted)]">
                          <CheckCircle2 size={13} className={item.enabled ? 'text-emerald-500' : 'opacity-40'} />
                          {item.enabled ? 'Activo' : 'Pausado'}
                        </span>
                        <button
                          type="button"
                          onClick={() => showToast(`Simulación de "${item.title}" enviada`, 'info')}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium text-[var(--loa-text)] flex items-center gap-1 cursor-pointer"
                        >
                          <Play size={12} />
                          Probar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          <div className="loa-card p-3.5 flex items-center justify-between gap-3 bg-[var(--loa-surface)] lg:sticky lg:bottom-3 shadow-sm">
            <span className="text-[12.5px] text-[var(--loa-text-muted)] flex items-center gap-1.5">
              <MessageSquare size={14} />
              {processes.filter((p) => p.enabled).length} automatizaciones activas
            </span>
            <button type="button" onClick={saveProcesses} className={primaryBtn.className} style={primaryBtn.style}>
              <Save size={14} />
              Guardar automatizaciones
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

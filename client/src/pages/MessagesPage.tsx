import { useState, useEffect, useCallback, useRef, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  MessageSquare,
  Send,
  RefreshCw,
  Plus,
  Trash2,
  CheckCheck,
  X,
  Loader2,
  Link2,
  KeyRound,
  FileText,
  Workflow,
  MessageCircle,
  AtSign,
  Users,
  TrendingUp,
  Share2,
  CalendarClock,
  Webhook,
  Activity,
  Search,
  Settings2,
  EyeOff,
  Eye,
  Heart,
  Pin,
  RotateCw,
  Play,
  Plug,
  Sparkles,
  Copy,
  Check,
  Lock,
  Unlock,
  Paperclip,
  ArrowLeft,
  User as UserIcon,
  Inbox,
  MoreVertical,
  Forward,
  Download,
  CheckSquare,
  SmilePlus,
  MapPin,
  Bell,
  BellOff,
  ExternalLink,
  List as ListIcon,
} from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import { useAuth } from '../context/AuthContext';
import { CustomSelect } from '../components/CustomSelect';
import { GlobalCheckbox } from '../components/GlobalCheckbox';
import { ChatComposer, type ChatComposerMode } from '../components/octuvia/ChatComposer';
import {
  octuviaApi,
  extractList,
  type OctuviaAccount,
  type OctuviaConversation,
  type OctuviaMessage,
  type OctuviaStatus,
} from '../components/octuvia/OctuviaApi';

type MsgTab = 'inbox' | 'accounts' | 'templates' | 'social' | 'leads' | 'posts' | 'webhooks';
type ChannelFilter = 'all' | 'whatsapp' | 'whatsapp_2' | 'facebook' | 'instagram' | 'tiktok';

const AVATAR_GRADIENTS = [
  'from-emerald-500 to-teal-600',
  'from-sky-500 to-blue-600',
  'from-violet-500 to-purple-600',
  'from-rose-500 to-pink-600',
  'from-amber-500 to-orange-600',
  'from-indigo-500 to-cyan-600',
];

function getAvatarGradient(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

function normalizePlatformKey(p?: string): 'whatsapp' | 'facebook' | 'instagram' | 'tiktok' | 'other' {
  const s = (p || '').toLowerCase();
  if (s.includes('whatsapp')) return 'whatsapp';
  if (s.includes('instagram')) return 'instagram';
  if (s.includes('facebook') || s.includes('messenger')) return 'facebook';
  if (s.includes('tiktok')) return 'tiktok';
  return 'other';
}

function ChannelIcon({ channel, size = 14 }: { channel: ChannelFilter | 'other'; size?: number }) {
  if (channel === 'whatsapp' || channel === 'whatsapp_2') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.82 14.07c-.24.68-1.42 1.3-1.96 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.38-.14-.2-1.18-1.57-1.18-2.99 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.75 1.24 1.61 2 1.1.98 2.03 1.29 2.32 1.43.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.69-.17 1.37z" />
      </svg>
    );
  }
  if (channel === 'facebook') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.99 3.66 9.12 8.44 9.88v-6.99H7.9V12h2.54V9.8c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.24.19 2.24.19v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99C18.34 21.12 22 16.99 22 12z" />
      </svg>
    );
  }
  if (channel === 'instagram') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6zm9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25zM12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5zm0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z" />
      </svg>
    );
  }
  if (channel === 'tiktok') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.3 6.34 6.34 0 0 0 9.49 21.6a6.34 6.34 0 0 0 6.34-6.34V8.81a8.21 8.21 0 0 0 4.76 1.52v-3.4a4.85 4.85 0 0 1-1-.24z" />
      </svg>
    );
  }
  return <Inbox size={size} />;
}

function getChannelBadgeStyle(p?: string): string {
  const key = normalizePlatformKey(p);
  if (key === 'whatsapp') return 'bg-[#25D366] text-white';
  if (key === 'facebook') return 'bg-[#1877F2] text-white';
  if (key === 'instagram') return 'bg-gradient-to-br from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white';
  if (key === 'tiktok') return 'bg-[#111318] text-white dark:bg-white dark:text-[#111318]';
  return 'bg-[var(--loa-accent)] text-white';
}

interface MessagesPageProps {
  onGoToSettings?: () => void;
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(blob);
  });
}

function getDocBadgeMeta(filename?: string): { ext: string; cls: string } {
  const ext = (filename || '').split('.').pop()?.toUpperCase().slice(0, 4) || 'DOC';
  if (ext === 'PDF') return { ext, cls: 'bg-rose-500/12 text-rose-600 dark:text-rose-400' };
  if (['XLS', 'XLSX', 'CSV'].includes(ext)) return { ext, cls: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400' };
  if (['DOC', 'DOCX', 'TXT'].includes(ext)) return { ext, cls: 'bg-blue-500/12 text-blue-600 dark:text-blue-400' };
  if (['ZIP', 'RAR', '7Z'].includes(ext)) return { ext, cls: 'bg-amber-500/12 text-amber-600 dark:text-amber-400' };
  return { ext, cls: 'bg-violet-500/12 text-violet-600 dark:text-violet-400' };
}

function getMessageMediaInfo(m: OctuviaMessage): {
  kind: 'image' | 'video' | 'audio' | 'document' | 'sticker' | 'location' | null;
  url?: string;
  mediaId?: string;
  filename?: string;
  lat?: number;
  lng?: number;
  locationName?: string;
  locationAddress?: string;
} {
  const t = (m.type || '').toLowerCase();
  if (t === 'location' || m.location) {
    return {
      kind: 'location',
      lat: Number(m.location?.latitude ?? m.latitude),
      lng: Number(m.location?.longitude ?? m.longitude),
      locationName: m.location?.name,
      locationAddress: m.location?.address,
    };
  }
  const mediaObj = m.sticker || m.image || m.video || m.audio || m.document || m.media || {};
  const mediaId = mediaObj?.id || m.media_id || undefined;
  const url =
    m.media_url ||
    mediaObj?.url ||
    mediaObj?.link ||
    (mediaId ? `/api/octuvia/media/${encodeURIComponent(String(mediaId))}` : undefined);
  const filename = mediaObj?.filename || m.filename || undefined;

  if (t === 'sticker' || m.sticker) return { kind: 'sticker', url, mediaId, filename: filename || 'sticker.webp' };
  if (t === 'image' || m.image) return { kind: 'image', url, mediaId, filename: filename || 'imagen.jpg' };
  if (t === 'video' || m.video) return { kind: 'video', url, mediaId, filename: filename || 'video.mp4' };
  if (t === 'audio' || t === 'voice' || m.audio) return { kind: 'audio', url, mediaId, filename: filename || 'audio.ogg' };
  if (t === 'document' || m.document) return { kind: 'document', url, mediaId, filename: filename || 'documento' };
  if (url) return { kind: 'document', url, mediaId, filename: filename || 'archivo' };
  return { kind: null };
}

function getServerReactions(m: OctuviaMessage): string[] {
  if (!Array.isArray(m.reactions)) return [];
  return m.reactions
    .map((r: any) => (typeof r === 'string' ? r : r?.emoji || r?.value || ''))
    .filter(Boolean);
}

function getConvDisplayName(c: OctuviaConversation): string {
  const anyC = c as Record<string, any>;
  return (
    c.contact_name ||
    anyC.contact?.name ||
    anyC.contact?.display_name ||
    anyC.contact?.profile_name ||
    anyC.contact?.username ||
    anyC.customer?.name ||
    anyC.participant?.name ||
    c.contact_phone ||
    anyC.contact?.phone ||
    anyC.contact?.phone_number ||
    c.contact_username ||
    c.id
  );
}

function getConvTarget(c: OctuviaConversation): string {
  const anyC = c as Record<string, any>;
  return (
    c.contact_phone ||
    anyC.contact?.phone ||
    anyC.contact?.phone_number ||
    anyC.contact?.wa_id ||
    anyC.contact?.external_id ||
    anyC.recipient_id ||
    c.contact_id ||
    anyC.contact?.id ||
    ''
  );
}

function getConvPreview(c: OctuviaConversation): string {
  const anyC = c as Record<string, any>;
  if (typeof c.last_message_preview === 'string' && c.last_message_preview.trim()) {
    return c.last_message_preview;
  }
  const last = anyC.last_message || anyC.latest_message;
  if (typeof last === 'string' && last.trim()) return last;
  if (last && typeof last === 'object') {
    const txt = getMessageText(last as OctuviaMessage);
    if (txt) return txt;
  }
  return 'Sin mensajes recientes';
}

function getInteractiveMeta(m: OctuviaMessage): {
  buttons: { id: string; title: string }[];
  listButton?: string;
  listRows: { id: string; title: string; description?: string }[];
  ctaUrl?: { displayText: string; url: string };
} | null {
  const anyM = m as Record<string, any>;
  const inter = anyM.interactive || anyM.payload?.interactive;
  if (!inter || typeof inter !== 'object') return null;

  const buttons: { id: string; title: string }[] = Array.isArray(inter.action?.buttons)
    ? inter.action.buttons
        .map((b: any, i: number) => ({
          id: String(b?.reply?.id || b?.id || i),
          title: String(b?.reply?.title || b?.title || '').trim(),
        }))
        .filter((b: { title: string }) => b.title)
    : [];

  const listRows: { id: string; title: string; description?: string }[] = [];
  if (Array.isArray(inter.action?.sections)) {
    for (const sec of inter.action.sections) {
      if (!Array.isArray(sec?.rows)) continue;
      for (const row of sec.rows) {
        if (!row?.title) continue;
        listRows.push({
          id: String(row.id || row.title),
          title: String(row.title),
          description: row.description ? String(row.description) : undefined,
        });
      }
    }
  }

  let ctaUrl: { displayText: string; url: string } | undefined;
  if (inter.type === 'cta_url' && inter.action?.parameters?.url) {
    ctaUrl = {
      displayText: String(inter.action.parameters.display_text || 'Abrir enlace'),
      url: String(inter.action.parameters.url),
    };
  }

  if (buttons.length === 0 && listRows.length === 0 && !ctaUrl) return null;
  return {
    buttons,
    listButton: inter.action?.button ? String(inter.action.button) : undefined,
    listRows,
    ctaUrl,
  };
}

function getMessageText(m: OctuviaMessage): string {
  const anyM = m as Record<string, any>;
  if (typeof m.text === 'string' && m.text.trim()) return m.text;
  if (m.text && typeof m.text === 'object' && m.text.body) return m.text.body;
  if (typeof m.body === 'string' && m.body.trim()) return m.body;
  if (typeof m.content === 'string' && m.content.trim()) return m.content;
  if (anyM.content && typeof anyM.content === 'object') {
    if (typeof anyM.content.text === 'string' && anyM.content.text.trim()) return anyM.content.text;
    if (typeof anyM.content.body === 'string' && anyM.content.body.trim()) return anyM.content.body;
    if (typeof anyM.content.caption === 'string' && anyM.content.caption.trim()) return anyM.content.caption;
  }
  if (anyM.payload && typeof anyM.payload === 'object') {
    if (typeof anyM.payload.text === 'string' && anyM.payload.text.trim()) return anyM.payload.text;
    if (typeof anyM.payload.body === 'string' && anyM.payload.body.trim()) return anyM.payload.body;
    if (anyM.payload.interactive?.body?.text) return String(anyM.payload.interactive.body.text);
    if (anyM.payload.button_reply?.title) return String(anyM.payload.button_reply.title);
    if (anyM.payload.list_reply?.title) return String(anyM.payload.list_reply.title);
  }
  if (anyM.interactive && typeof anyM.interactive === 'object') {
    if (anyM.interactive.body?.text) return String(anyM.interactive.body.text);
    if (anyM.interactive.button_reply?.title) return String(anyM.interactive.button_reply.title);
    if (anyM.interactive.list_reply?.title) return String(anyM.interactive.list_reply.title);
  }
  if (typeof anyM.caption === 'string' && anyM.caption.trim()) return anyM.caption;
  if (typeof anyM.message === 'string' && anyM.message.trim()) return anyM.message;
  if (m.type === 'template') return `[Plantilla] ${anyM.template?.name || ''}`.trim();
  if (m.type && m.type !== 'text') return `[${m.type}]`;
  return '';
}

function formatShortTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('es-PE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function platformLabel(p?: string): string {
  const s = (p || '').toLowerCase();
  if (s.includes('whatsapp')) return 'WhatsApp';
  if (s.includes('instagram')) return 'Instagram';
  if (s.includes('facebook') || s.includes('messenger')) return 'Messenger';
  if (s.includes('tiktok')) return 'TikTok';
  return p || 'Canal';
}

export function MessagesPage({ onGoToSettings }: MessagesPageProps) {
  const { design, showToast, confirmAction, getButtonClasses, getBadgeClasses, getCardGridClass } = useDesign();
  const { hasPermission } = useAuth();
  const canSend = hasPermission('mensajes.enviar') || hasPermission('mensajes.gestionar') || hasPermission('api.gestionar');
  const canManage = hasPermission('mensajes.gestionar') || hasPermission('api.gestionar');

  const [tab] = useState<MsgTab>('inbox');
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('all');
  const [status, setStatus] = useState<OctuviaStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // Shared Accounts
  const [accounts, setAccounts] = useState<OctuviaAccount[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [loadingAccounts, setLoadingAccounts] = useState(false);

  // Tab 1: Inbox
  const [conversations, setConversations] = useState<OctuviaConversation[]>([]);
  const [loadingConvs, setLoadingConvs] = useState(false);
  const [convStatusFilter, setConvStatusFilter] = useState('');
  const [convSearch, setConvSearch] = useState('');
  const [activeConv, setActiveConv] = useState<OctuviaConversation | null>(null);
  const [threadMessages, setThreadMessages] = useState<OctuviaMessage[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [composerMode, setComposerMode] = useState<ChatComposerMode>('user');
  const [contextMenu, setContextMenu] = useState<{ msg: OctuviaMessage; x: number; y: number } | null>(null);
  const [reactPickerId, setReactPickerId] = useState<string | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState<string[]>([]);
  const [pinnedByConv, setPinnedByConv] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem('loa_octuvia_pinned');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [hiddenMsgIds, setHiddenMsgIds] = useState<Record<string, boolean>>({});
  const [forwardMsg, setForwardMsg] = useState<OctuviaMessage | null>(null);
  const [forwardTo, setForwardTo] = useState('');
  const [forwarding, setForwarding] = useState(false);
  const [localReactions, setLocalReactions] = useState<Record<string, string[]>>({});
  const msgRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const threadScrollRef = useRef<HTMLDivElement | null>(null);
  const [browserNotifEnabled, setBrowserNotifEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('loa_msg_browser_notif') === '1';
    } catch {
      return false;
    }
  });
  const seenConvTimesRef = useRef<Record<string, string> | null>(null);
  const [directModal, setDirectModal] = useState(false);
  const [dmTo, setDmTo] = useState('');
  const [dmType, setDmType] = useState('text');
  const [dmText, setDmText] = useState('');
  const [dmTemplateName, setDmTemplateName] = useState('');
  const [dmTemplateLang, setDmTemplateLang] = useState('es');
  const [dmMediaUrl, setDmMediaUrl] = useState('');
  const [sendingDm, setSendingDm] = useState(false);
  const [attributions, setAttributions] = useState<any[] | null>(null);

  // Tab 2: Accounts / Platforms / Connect Links / WA Settings
  const [platforms, setPlatforms] = useState<any[]>([]);
  const [connectModal, setConnectModal] = useState(false);
  const [clPlatform, setClPlatform] = useState('whatsapp');
  const [clOnboarding, setClOnboarding] = useState('cloud_api');
  const [clResultUrl, setClResultUrl] = useState('');
  const [credModal, setCredModal] = useState(false);
  const [waWabaId, setWaWabaId] = useState('');
  const [waPhoneId, setWaPhoneId] = useState('');
  const [waToken, setWaToken] = useState('');
  const [waSecret, setWaSecret] = useState('');
  const [waPin, setWaPin] = useState('');
  const [waProfileModal, setWaProfileModal] = useState<OctuviaAccount | null>(null);
  const [waAbout, setWaAbout] = useState('');
  const [waDesc, setWaDesc] = useState('');
  const [waEmail, setWaEmail] = useState('');
  const [waTimezone, setWaTimezone] = useState('America/Lima');

  // Tab 3: Templates & Flows
  const [templates, setTemplates] = useState<any[]>([]);
  const [flows, setFlows] = useState<any[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [tplModal, setTplModal] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplLang, setTplLang] = useState('es');
  const [tplCategory, setTplCategory] = useState('UTILITY');
  const [tplBody, setTplBody] = useState('');

  // Tab 4: Comments & Mentions
  const [socialSub, setSocialSub] = useState<'comments' | 'mentions'>('comments');
  const [comments, setComments] = useState<any[]>([]);
  const [mentions, setMentions] = useState<any[]>([]);
  const [loadingSocial, setLoadingSocial] = useState(false);
  const [replySocialModal, setReplySocialModal] = useState<{ kind: 'comment' | 'private' | 'mention'; id: string; label: string } | null>(null);
  const [replySocialText, setReplySocialText] = useState('');

  // Tab 5: Leads & Conversions
  const [leadsSub, setLeadsSub] = useState<'leads' | 'forms' | 'conversions'>('leads');
  const [leads, setLeads] = useState<any[]>([]);
  const [leadForms, setLeadForms] = useState<any[]>([]);
  const [conversions, setConversions] = useState<any[]>([]);
  const [loadingLeads, setLoadingLeads] = useState(false);
  const [convModal, setConvModal] = useState(false);
  const [cvConvId, setCvConvId] = useState('');
  const [cvPhone, setCvPhone] = useState('');
  const [cvEvent, setCvEvent] = useState('Purchase');
  const [cvValue, setCvValue] = useState('');
  const [cvCurrency, setCvCurrency] = useState('PEN');

  // Tab 6: Posts & Queues
  const [postsSub, setPostsSub] = useState<'posts' | 'queues'>('posts');
  const [posts, setPosts] = useState<any[]>([]);
  const [queues, setQueues] = useState<any[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [postModal, setPostModal] = useState(false);
  const [postContent, setPostContent] = useState('');
  const [postPublishMode, setPostPublishMode] = useState('draft');
  const [postMediaUrl, setPostMediaUrl] = useState('');
  const [queueModal, setQueueModal] = useState(false);
  const [queueName, setQueueName] = useState('');
  const [queueTz, setQueueTz] = useState('America/Lima');

  // Tab 7: Webhooks & Diagnostics
  const [whSub, setWhSub] = useState<'endpoints' | 'events' | 'diagnostics'>('endpoints');
  const [whEndpoints, setWhEndpoints] = useState<any[]>([]);
  const [whEvents, setWhEvents] = useState<any[]>([]);
  const [diagRequests, setDiagRequests] = useState<any[]>([]);
  const [loadingWh, setLoadingWh] = useState(false);
  const [whModal, setWhModal] = useState(false);
  const [whUrl, setWhUrl] = useState('');
  const [whDesc, setWhDesc] = useState('');
  const [whEventsInput, setWhEventsInput] = useState('message.*,account.*,whatsapp.*');
  const [traceMsgId, setTraceMsgId] = useState('');
  const [traceResult, setTraceResult] = useState<any>(null);

  const primaryBtn = getButtonClasses();
  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13.5px] text-[var(--loa-text)] transition-colors';

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const s = await octuviaApi.status();
      setStatus(s);
    } catch {
      setStatus({ configured: false, baseUrl: 'https://api.octuvia.com/v1', webhookUrl: '' });
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  const loadAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    try {
      const [accRes, platRes] = await Promise.all([
        octuviaApi.listAccounts({ limit: 50 }).catch(() => null),
        octuviaApi.listPlatforms().catch(() => null),
      ]);
      const list = extractList<OctuviaAccount>(accRes);
      setAccounts(list);
      if (list.length > 0 && !selectedAccountId) {
        setSelectedAccountId(list[0].id);
      }
      setPlatforms(extractList(platRes));
    } finally {
      setLoadingAccounts(false);
    }
  }, [selectedAccountId]);

  const loadConversations = useCallback(async () => {
    setLoadingConvs(true);
    try {
      const res = await octuviaApi.listConversations({
        account_id: selectedAccountId || undefined,
        status: convStatusFilter || undefined,
        limit: 50,
      });
      setConversations(extractList<OctuviaConversation>(res));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cargar conversaciones', 'error');
    } finally {
      setLoadingConvs(false);
    }
  }, [selectedAccountId, convStatusFilter, showToast]);

  const loadThread = useCallback(async (conv: OctuviaConversation) => {
    setActiveConv(conv);
    setAttributions(null);
    setLoadingThread(true);
    try {
      const res = await octuviaApi.listConversationMessages(conv.id, { limit: 60 });
      setThreadMessages(extractList<OctuviaMessage>(res));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cargar mensajes', 'error');
    } finally {
      setLoadingThread(false);
    }
  }, [showToast]);

  const loadTemplatesAndFlows = useCallback(async (accId: string) => {
    if (!accId) return;
    setLoadingTemplates(true);
    try {
      const [tRes, fRes] = await Promise.all([
        octuviaApi.listTemplates(accId).catch(() => null),
        octuviaApi.listFlows(accId).catch(() => null),
      ]);
      setTemplates(extractList(tRes));
      setFlows(extractList(fRes));
    } finally {
      setLoadingTemplates(false);
    }
  }, []);

  const loadSocial = useCallback(async () => {
    setLoadingSocial(true);
    try {
      if (socialSub === 'comments') {
        const res = await octuviaApi.listComments({ limit: 50 });
        setComments(extractList(res));
      } else {
        const res = await octuviaApi.listMentions({ limit: 50 });
        setMentions(extractList(res));
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cargar social', 'error');
    } finally {
      setLoadingSocial(false);
    }
  }, [socialSub, showToast]);

  const loadLeadsAndConversions = useCallback(async () => {
    setLoadingLeads(true);
    try {
      if (leadsSub === 'leads') {
        const res = await octuviaApi.listLeads({ limit: 50 });
        setLeads(extractList(res));
      } else if (leadsSub === 'forms') {
        const res = await octuviaApi.listLeadForms({ limit: 50 });
        setLeadForms(extractList(res));
      } else {
        const res = await octuviaApi.listConversions({ limit: 50 });
        setConversions(extractList(res));
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cargar leads/conversiones', 'error');
    } finally {
      setLoadingLeads(false);
    }
  }, [leadsSub, showToast]);

  const loadPostsAndQueues = useCallback(async () => {
    setLoadingPosts(true);
    try {
      if (postsSub === 'posts') {
        const res = await octuviaApi.listPosts({ limit: 50 });
        setPosts(extractList(res));
      } else {
        const res = await octuviaApi.listQueues();
        setQueues(extractList(res));
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cargar publicaciones/colas', 'error');
    } finally {
      setLoadingPosts(false);
    }
  }, [postsSub, showToast]);

  const loadWebhooksAndDiag = useCallback(async () => {
    setLoadingWh(true);
    try {
      if (whSub === 'endpoints') {
        const res = await octuviaApi.listWebhookEndpoints();
        setWhEndpoints(extractList(res));
      } else if (whSub === 'events') {
        const res = await octuviaApi.listEvents({ limit: 50 });
        setWhEvents(extractList(res));
      } else {
        const res = await octuviaApi.listDiagnosticRequests({ limit: 50 });
        setDiagRequests(extractList(res));
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cargar webhooks/diagnóstico', 'error');
    } finally {
      setLoadingWh(false);
    }
  }, [whSub, showToast]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (!status?.configured) return;
    loadAccounts();
  }, [status?.configured, loadAccounts]);

  useEffect(() => {
    if (!status?.configured) return;
    if (tab === 'inbox') loadConversations();
    if (tab === 'templates' && selectedAccountId) loadTemplatesAndFlows(selectedAccountId);
    if (tab === 'social') loadSocial();
    if (tab === 'leads') loadLeadsAndConversions();
    if (tab === 'posts') loadPostsAndQueues();
    if (tab === 'webhooks') loadWebhooksAndDiag();
  }, [status?.configured, tab, selectedAccountId, loadConversations, loadTemplatesAndFlows, loadSocial, loadLeadsAndConversions, loadPostsAndQueues, loadWebhooksAndDiag]);

  const sendTextReply = async () => {
    if (!activeConv || !replyText.trim() || composerMode === 'bot') return;
    setSendingReply(true);
    try {
      const accountId = activeConv.account_id || selectedAccountId;
      const to = getConvTarget(activeConv);
      await octuviaApi.sendMessage({
        account_id: accountId,
        to,
        type: 'text',
        text: { body: replyText.trim() },
      });
      setReplyText('');
      showToast('Mensaje enviado', 'success');
      await loadThread(activeConv);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo enviar el mensaje', 'error');
    } finally {
      setSendingReply(false);
    }
  };

  const toggleBrowserNotif = async () => {
    if (browserNotifEnabled) {
      setBrowserNotifEnabled(false);
      try {
        localStorage.setItem('loa_msg_browser_notif', '0');
      } catch {}
      showToast('Notificaciones del navegador desactivadas', 'info');
      return;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Tu navegador no soporta notificaciones de escritorio', 'warning');
      return;
    }
    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
    }
    if (perm !== 'granted') {
      showToast('Permiso de notificaciones denegado en el navegador', 'warning');
      return;
    }
    setBrowserNotifEnabled(true);
    try {
      localStorage.setItem('loa_msg_browser_notif', '1');
    } catch {}
    showToast('Notificaciones del navegador activadas', 'success');
  };

  useEffect(() => {
    if (!status?.configured || !browserNotifEnabled) return;
    if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
      return;
    }

    const checkIncoming = async () => {
      try {
        const res = await octuviaApi.listConversations({ limit: 50 });
        const list = extractList<OctuviaConversation>(res);
        const nextMap: Record<string, string> = {};
        for (const c of list) {
          nextMap[c.id] = c.last_message_at || c.updated_at || '';
        }

        if (seenConvTimesRef.current === null) {
          seenConvTimesRef.current = nextMap;
          return;
        }

        for (const c of list) {
          const prevTs = seenConvTimesRef.current[c.id];
          const currTs = nextMap[c.id];
          const isNewer = currTs && currTs !== prevTs;
          const isUnread = typeof c.unread_count === 'number' && c.unread_count > 0;
          if (isNewer && (isUnread || document.hidden || activeConv?.id !== c.id)) {
            const title = getConvDisplayName(c);
            const body = getConvPreview(c);
            try {
              const n = new Notification(title, {
                body,
                tag: `octuvia-${c.id}`,
              });
              n.onclick = () => {
                window.focus();
                void loadThread(c);
              };
            } catch {}
          }
        }
        seenConvTimesRef.current = nextMap;
      } catch {}
    };

    void checkIncoming();
    const interval = window.setInterval(() => {
      if (document.hidden && !browserNotifEnabled) return;
      void checkIncoming();
    }, 15000);
    return () => window.clearInterval(interval);
  }, [status?.configured, browserNotifEnabled, activeConv?.id, loadThread]);

  const handleSendFile = async (file: File, kind: 'document' | 'image' | 'video' | 'sticker') => {
    if (!activeConv || composerMode === 'bot') return;
    try {
      const fileBase64 = await blobToBase64(file);
      const uploaded = await octuviaApi.uploadMedia({
        fileBase64,
        mimeType: file.type || (kind === 'sticker' ? 'image/webp' : 'application/octet-stream'),
        filename: file.name,
      });
      const mediaId = uploaded?.id || uploaded?.data?.id || uploaded?.media_id;
      const mediaLink = uploaded?.url || uploaded?.data?.url;
      const accountId = activeConv.account_id || selectedAccountId;
      const to = getConvTarget(activeConv);
      const mediaPayload = mediaId
        ? { id: mediaId, ...(kind === 'document' ? { filename: file.name } : {}) }
        : mediaLink
        ? { link: mediaLink, ...(kind === 'document' ? { filename: file.name } : {}) }
        : null;
      if (!mediaPayload) {
        throw new Error('Octuvia no devolvió ID ni URL del archivo subido.');
      }
      await octuviaApi.sendMessage({
        account_id: accountId,
        to,
        type: kind,
        [kind]: mediaPayload,
      });
      const label =
        kind === 'document'
          ? 'Documento'
          : kind === 'video'
          ? 'Video'
          : kind === 'sticker'
          ? 'Sticker'
          : 'Imagen';
      showToast(`${label} enviado`, 'success');
      await loadThread(activeConv);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo enviar el archivo', 'error');
    }
  };

  const handleSendAudio = async (blob: Blob) => {
    if (!activeConv || composerMode === 'bot') return;
    try {
      const fileBase64 = await blobToBase64(blob);
      const ext = blob.type.includes('ogg') ? 'ogg' : blob.type.includes('mp4') ? 'm4a' : 'webm';
      const uploaded = await octuviaApi.uploadMedia({
        fileBase64,
        mimeType: blob.type || 'audio/webm',
        filename: `nota-voz-${Date.now()}.${ext}`,
      });
      const mediaId = uploaded?.id || uploaded?.data?.id || uploaded?.media_id;
      const mediaLink = uploaded?.url || uploaded?.data?.url;
      const accountId = activeConv.account_id || selectedAccountId;
      const to = activeConv.contact_phone || activeConv.contact_id || '';
      if (!mediaId && !mediaLink) {
        throw new Error('Octuvia no devolvió ID ni URL del audio subido.');
      }
      await octuviaApi.sendMessage({
        account_id: accountId,
        to,
        type: 'audio',
        audio: mediaId ? { id: mediaId } : { link: mediaLink },
      });
      showToast('Audio enviado', 'success');
      await loadThread(activeConv);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo enviar el audio', 'error');
    }
  };

  const handleSendLocation = async (loc: { latitude: number; longitude: number; name?: string; address?: string }) => {
    if (!activeConv || composerMode === 'bot') return;
    try {
      const accountId = activeConv.account_id || selectedAccountId;
      const to = activeConv.contact_phone || activeConv.contact_id || '';
      await octuviaApi.sendMessage({
        account_id: accountId,
        to,
        type: 'location',
        location: loc,
      });
      showToast('Ubicación enviada', 'success');
      await loadThread(activeConv);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo enviar la ubicación', 'error');
    }
  };

  const handleReactMessage = async (msgId: string, emoji: string) => {
    setReactPickerId(null);
    setContextMenu(null);
    setLocalReactions((prev) => {
      const existing = prev[msgId] || [];
      if (existing.includes(emoji)) return prev;
      return { ...prev, [msgId]: [...existing, emoji] };
    });
    try {
      await octuviaApi.reactToMessage(msgId, emoji);
      showToast(`Reacción ${emoji} enviada`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo enviar la reacción', 'error');
    }
  };

  const handleRemoveReaction = async (msgId: string, emoji: string) => {
    setLocalReactions((prev) => ({
      ...prev,
      [msgId]: (prev[msgId] || []).filter((e) => e !== emoji),
    }));
    await octuviaApi.removeReaction(msgId).catch(() => {});
  };

  const handleTogglePinMessage = (msg: OctuviaMessage) => {
    if (!activeConv) return;
    setContextMenu(null);
    setPinnedByConv((prev) => {
      const next = { ...prev };
      if (next[activeConv.id] === msg.id) {
        delete next[activeConv.id];
        showToast('Mensaje desfijado', 'info');
      } else {
        next[activeConv.id] = msg.id;
        showToast('Mensaje fijado', 'success');
      }
      try {
        localStorage.setItem('loa_octuvia_pinned', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const scrollToPinnedMessage = (msgId: string) => {
    const el = msgRefs.current[msgId];
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMsgId(msgId);
    window.setTimeout(() => {
      setHighlightedMsgId((cur) => (cur === msgId ? null : cur));
    }, 2200);
  };

  const handleCopyMessage = async (msg: OctuviaMessage) => {
    setContextMenu(null);
    const txt = getMessageText(msg);
    await navigator.clipboard.writeText(txt).catch(() => {});
    showToast('Mensaje copiado', 'success');
  };

  const handleDownloadMedia = (msg: OctuviaMessage) => {
    setContextMenu(null);
    const media = getMessageMediaInfo(msg);
    if (!media.url) {
      showToast('No hay archivo disponible para descargar', 'warning');
      return;
    }
    const a = document.createElement('a');
    a.href = media.url;
    a.download = media.filename || 'archivo';
    a.target = '_blank';
    a.rel = 'noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('Descarga iniciada', 'info');
  };

  const handleDeleteMessage = (msg: OctuviaMessage) => {
    setContextMenu(null);
    confirmAction({
      title: 'Eliminar mensaje',
      description: '¿Deseas quitar este mensaje de la vista actual?',
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        setHiddenMsgIds((prev) => ({ ...prev, [msg.id]: true }));
        if (activeConv && pinnedByConv[activeConv.id] === msg.id) {
          handleTogglePinMessage(msg);
        }
        showToast('Mensaje eliminado', 'success');
      },
    });
  };

  const handleForwardSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!forwardMsg || !forwardTo.trim() || !activeConv) return;
    setForwarding(true);
    try {
      const accountId = activeConv.account_id || selectedAccountId;
      const media = getMessageMediaInfo(forwardMsg);
      const payload: Record<string, any> = {
        account_id: accountId,
        to: forwardTo.trim(),
      };
      if (media.kind && media.kind !== 'location' && (media.mediaId || media.url)) {
        payload.type = media.kind;
        payload[media.kind] = media.mediaId ? { id: media.mediaId } : { link: media.url };
      } else {
        payload.type = 'text';
        payload.text = { body: getMessageText(forwardMsg) };
      }
      await octuviaApi.sendMessage(payload);
      setForwardMsg(null);
      setForwardTo('');
      showToast('Mensaje reenviado', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo reenviar el mensaje', 'error');
    } finally {
      setForwarding(false);
    }
  };

  const openBubbleContextMenu = (e: React.MouseEvent, msg: OctuviaMessage) => {
    e.preventDefault();
    const menuW = 216;
    const menuH = 290;
    const x = Math.min(e.clientX, window.innerWidth - menuW - 12);
    const y = Math.min(e.clientY, window.innerHeight - menuH - 12);
    setContextMenu({ msg, x: Math.max(8, x), y: Math.max(8, y) });
    setReactPickerId(null);
  };

  useEffect(() => {
    const closeAll = () => {
      setContextMenu(null);
      setReactPickerId(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (contextMenu) {
        setContextMenu(null);
      } else if (reactPickerId) {
        setReactPickerId(null);
      } else if (forwardMsg) {
        setForwardMsg(null);
      } else if (selectionMode) {
        setSelectionMode(false);
        setSelectedMsgIds([]);
      } else if (activeConv) {
        setActiveConv(null);
      }
    };
    window.addEventListener('click', closeAll);
    window.addEventListener('scroll', closeAll, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('click', closeAll);
      window.removeEventListener('scroll', closeAll, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [contextMenu, reactPickerId, forwardMsg, selectionMode, activeConv]);

  // Siempre desplazar al último mensaje al abrir un chat o cargar mensajes
  useEffect(() => {
    if (!activeConv || loadingThread) return;
    const raf = window.requestAnimationFrame(() => {
      const el = threadScrollRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activeConv?.id, loadingThread, threadMessages.length]);

  const handleSendReply = async (e: FormEvent) => {
    e.preventDefault();
    await sendTextReply();
  };

  const handleSendDirectMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedAccountId || !dmTo.trim()) return;
    setSendingDm(true);
    try {
      const payload: Record<string, any> = {
        account_id: selectedAccountId,
        to: dmTo.trim(),
        type: dmType,
      };
      if (dmType === 'text') {
        payload.text = { body: dmText.trim() };
      } else if (dmType === 'template') {
        payload.template = { name: dmTemplateName.trim(), language: { code: dmTemplateLang } };
      } else if (['image', 'video', 'audio', 'document'].includes(dmType)) {
        payload[dmType] = { link: dmMediaUrl.trim() };
      }
      await octuviaApi.sendMessage(payload);
      setDirectModal(false);
      setDmTo('');
      setDmText('');
      setDmMediaUrl('');
      showToast('Mensaje enviado correctamente', 'success');
      await loadConversations();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al enviar mensaje', 'error');
    } finally {
      setSendingDm(false);
    }
  };

  const handleCreateConnectLink = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await octuviaApi.createConnectLink({
        platform: clPlatform,
        onboarding: clPlatform === 'whatsapp' ? clOnboarding : undefined,
      });
      const url = res?.url || res?.connect_url || res?.data?.url || '';
      setClResultUrl(url);
      showToast('Connect Link generado', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al generar Connect Link', 'error');
    }
  };

  const handleConnectCredentials = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await octuviaApi.connectWhatsappCredentials({
        waba_id: waWabaId.trim(),
        phone_number_id: waPhoneId.trim(),
        access_token: waToken.trim(),
        app_secret: waSecret.trim() || undefined,
        pin: waPin.trim() || undefined,
      });
      setCredModal(false);
      setWaWabaId('');
      setWaPhoneId('');
      setWaToken('');
      setWaSecret('');
      setWaPin('');
      showToast('Cuenta WhatsApp conectada', 'success');
      await loadAccounts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al conectar credenciales', 'error');
    }
  };

  const handleSaveWaProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!waProfileModal) return;
    try {
      await octuviaApi.updateWhatsappProfile(waProfileModal.id, {
        about: waAbout.trim() || undefined,
        description: waDesc.trim() || undefined,
        email: waEmail.trim() || undefined,
      });
      if (waTimezone) {
        await octuviaApi.updateWhatsappTimezone(waProfileModal.id, waTimezone);
      }
      setWaProfileModal(null);
      showToast('Perfil de WhatsApp actualizado', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al actualizar perfil', 'error');
    }
  };

  const handleCreateTemplate = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedAccountId) return;
    try {
      await octuviaApi.createTemplate(selectedAccountId, {
        name: tplName.trim().toLowerCase().replace(/\s+/g, '_'),
        language: tplLang,
        category: tplCategory,
        components: [{ type: 'BODY', text: tplBody.trim() }],
      });
      setTplModal(false);
      setTplName('');
      setTplBody('');
      showToast('Plantilla enviada a revisión', 'success');
      await loadTemplatesAndFlows(selectedAccountId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al crear plantilla', 'error');
    }
  };

  const handleDeleteTemplate = (tplId: string, name: string) => {
    confirmAction({
      title: '¿Eliminar plantilla?',
      description: `Se eliminará la plantilla "${name}".`,
      confirmText: 'Eliminar',
      destructive: true,
      onConfirm: async () => {
        await octuviaApi.deleteTemplate(selectedAccountId, tplId);
        showToast('Plantilla eliminada', 'success');
        await loadTemplatesAndFlows(selectedAccountId);
      },
    });
  };

  const handleSocialReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!replySocialModal || !replySocialText.trim()) return;
    try {
      if (replySocialModal.kind === 'comment') {
        await octuviaApi.replyComment(replySocialModal.id, replySocialText.trim());
      } else if (replySocialModal.kind === 'private') {
        await octuviaApi.privateReplyComment(replySocialModal.id, replySocialText.trim());
      } else {
        await octuviaApi.replyMention(replySocialModal.id, replySocialText.trim());
      }
      setReplySocialModal(null);
      setReplySocialText('');
      showToast('Respuesta enviada', 'success');
      await loadSocial();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al responder', 'error');
    }
  };

  const handleCreateConversion = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await octuviaApi.createConversion({
        conversation_id: cvConvId.trim() || undefined,
        account_id: !cvConvId.trim() ? selectedAccountId : undefined,
        contact_phone: cvPhone.trim() || undefined,
        event_name: cvEvent,
        value: cvValue ? Number(cvValue) : undefined,
        currency: cvCurrency,
      });
      setConvModal(false);
      setCvConvId('');
      setCvPhone('');
      setCvValue('');
      showToast('Conversión enviada a Meta', 'success');
      await loadLeadsAndConversions();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al enviar conversión', 'error');
    }
  };

  const handleCreatePost = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedAccountId) return;
    try {
      const payload: Record<string, any> = {
        account_ids: [selectedAccountId],
        publish: postPublishMode,
        content: postContent.trim(),
      };
      if (postMediaUrl.trim()) {
        payload.media = [{ url: postMediaUrl.trim() }];
      }
      await octuviaApi.createPost(payload);
      setPostModal(false);
      setPostContent('');
      setPostMediaUrl('');
      showToast('Publicación creada', 'success');
      await loadPostsAndQueues();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al crear publicación', 'error');
    }
  };

  const handleCreateQueue = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await octuviaApi.createQueue({
        name: queueName.trim(),
        timezone: queueTz,
        slots: [{ day: 'mon', time: '09:00' }, { day: 'wed', time: '15:00' }],
      });
      setQueueModal(false);
      setQueueName('');
      showToast('Cola creada', 'success');
      await loadPostsAndQueues();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al crear cola', 'error');
    }
  };

  const handleCreateWebhook = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await octuviaApi.createWebhookEndpoint({
        url: whUrl.trim(),
        description: whDesc.trim(),
        events: whEventsInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setWhModal(false);
      setWhUrl('');
      setWhDesc('');
      showToast('Endpoint webhook creado', 'success');
      await loadWebhooksAndDiag();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al crear webhook', 'error');
    }
  };

  const handleTraceMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!traceMsgId.trim()) return;
    try {
      const res = await octuviaApi.getMessageTrace(traceMsgId.trim());
      setTraceResult(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se encontró la traza', 'error');
    }
  };

  const copyWebhookUrl = async () => {
    const full = `${window.location.origin}${status?.webhookUrl || ''}`;
    await navigator.clipboard.writeText(full).catch(() => {});
    setCopiedWebhook(true);
    showToast('URL de webhook copiada', 'success');
    setTimeout(() => setCopiedWebhook(false), 1800);
  };

  // Estilos dinámicos de burbujas según design.chatStyle
  const getBubbleClasses = (isOutbound: boolean) => {
    switch (design.chatStyle) {
      case 'ios':
        return isOutbound
          ? 'bg-[#007AFF] text-white rounded-[18px] rounded-br-[4px]'
          : 'bg-[var(--loa-surface-muted)] text-[var(--loa-text)] rounded-[18px] rounded-bl-[4px]';
      case 'telegram':
        return isOutbound
          ? 'bg-[#2AABEE] text-white rounded-2xl rounded-br-sm'
          : 'bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[var(--loa-text)] rounded-2xl rounded-bl-sm';
      case 'messenger':
        return isOutbound
          ? 'bg-gradient-to-br from-[#0084FF] to-[#A033FF] text-white rounded-full px-4'
          : 'bg-[var(--loa-surface-muted)] text-[var(--loa-text)] rounded-full px-4';
      case 'modern-saas':
        return isOutbound
          ? 'bg-[var(--loa-text)] text-[var(--loa-surface)] rounded-xl'
          : 'bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[var(--loa-text)] rounded-xl';
      case 'workspace':
        return isOutbound
          ? 'bg-[var(--loa-accent-soft)] text-[var(--loa-text)] border border-[var(--loa-accent)]/25 rounded-xl'
          : 'bg-[var(--loa-surface-muted)] text-[var(--loa-text)] rounded-xl';
      case 'whatsapp':
      default:
        return isOutbound
          ? 'bg-[#D9FDD3] dark:bg-[#005C4B] text-[#111B21] dark:text-[#E9EDEF] rounded-xl rounded-tr-none shadow-sm'
          : 'bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[var(--loa-text)] rounded-xl rounded-tl-none shadow-sm';
    }
  };

  if (loadingStatus) {
    return (
      <div className="loa-card py-20 flex items-center justify-center gap-2.5 text-[var(--loa-text-muted)]">
        <Loader2 size={18} className="animate-spin" />
        <span className="text-[13.5px]">Cargando módulo de mensajería...</span>
      </div>
    );
  }

  if (!status?.configured) {
    return (
      <div className="loa-card py-16 px-6 flex flex-col items-center text-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-violet-500/12 text-violet-600 dark:text-violet-400 flex items-center justify-center">
          <MessageSquare size={26} strokeWidth={1.75} />
        </div>
        <div className="space-y-1.5 max-w-md">
          <h3 className="text-[16px] font-semibold text-[var(--loa-text)]">
            Conecta Octuvia para activar Mensajes
          </h3>
          <p className="text-[13px] text-[var(--loa-text-muted)] leading-relaxed">
            Este módulo integra la API completa de <strong>Octuvia</strong> (<code className="font-mono text-[12px]">https://api.octuvia.com/v1</code>): WhatsApp, Messenger, Instagram DM, TikTok, plantillas, comentarios, menciones, leads, conversiones, publicaciones, colas, webhooks y diagnóstico.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          {onGoToSettings && (
            <button type="button" onClick={onGoToSettings} className={primaryBtn.className} style={primaryBtn.style}>
              <Plug size={15} />
              Ir a Conexiones API
            </button>
          )}
          <button
            type="button"
            onClick={loadStatus}
            className="px-4 py-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text)] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={14} />
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  // Estilos dinámicos de tarjetas de chat, avatares y fondo según design.chatStyle
  const isWorkspaceStyle = design.chatStyle === 'workspace';
  const isIosStyle = design.chatStyle === 'ios';
  const isWhatsappStyle = design.chatStyle === 'whatsapp';
  const isTelegramStyle = design.chatStyle === 'telegram';
  const isMessengerStyle = design.chatStyle === 'messenger';
  const isModernSaasStyle = design.chatStyle === 'modern-saas';

  const avatarShapeClass = isWorkspaceStyle ? 'rounded-xl' : 'rounded-full';

  const getChatCardClasses = (selected: boolean) => {
    if (isWorkspaceStyle) {
      return selected
        ? 'bg-[var(--loa-surface)] border border-[var(--loa-border)] border-l-[3px] border-l-[#4C1D95] shadow-sm'
        : 'bg-[var(--loa-surface)] border border-[var(--loa-border)] border-l-[3px] border-l-transparent hover:border-l-[var(--loa-border-strong)] hover:bg-[var(--loa-surface-hover)]';
    }
    if (isIosStyle) {
      return selected
        ? 'bg-[#007AFF]/12 border border-[#007AFF]/35 shadow-sm rounded-[18px]'
        : 'bg-[var(--loa-surface)] border border-[var(--loa-border)] hover:bg-[var(--loa-surface-muted)]/70 rounded-[18px]';
    }
    if (isTelegramStyle) {
      return selected
        ? 'bg-[#2AABEE]/14 border border-[#2AABEE]/40 shadow-sm rounded-2xl'
        : 'bg-[var(--loa-surface)] border border-[var(--loa-border)] hover:bg-[#2AABEE]/5 rounded-2xl';
    }
    if (isMessengerStyle) {
      return selected
        ? 'bg-gradient-to-r from-[#0084FF]/12 to-[#A033FF]/12 border border-[#7C3AED]/30 shadow-sm rounded-2xl'
        : 'bg-[var(--loa-surface)] border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] rounded-2xl';
    }
    if (isModernSaasStyle) {
      return selected
        ? 'bg-[var(--loa-surface-muted)] border border-[var(--loa-text)]/20 shadow-xs rounded-xl'
        : 'bg-[var(--loa-surface)] border border-[var(--loa-border)] hover:border-[var(--loa-border-strong)] rounded-xl';
    }
    // whatsapp (default)
    return selected
      ? 'bg-[#25D366]/12 border border-[#25D366]/40 shadow-sm rounded-2xl'
      : 'bg-[var(--loa-surface)] border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] rounded-2xl';
  };

  const threadSurfaceStyle: React.CSSProperties | undefined = isWhatsappStyle
    ? {
        backgroundImage: 'radial-gradient(rgba(120,113,108,0.12) 1px, transparent 1px)',
        backgroundSize: '16px 16px',
      }
    : isTelegramStyle
    ? {
        backgroundImage: 'radial-gradient(rgba(42,171,238,0.16) 1px, transparent 1px)',
        backgroundSize: '18px 18px',
      }
    : undefined;

  const waAccounts = accounts.filter((a) => normalizePlatformKey(a.platform) === 'whatsapp');

  const channelTabs: { key: ChannelFilter; label: string; activeColor: string; iconColor: string }[] = [
    { key: 'all', label: 'Todos', activeColor: 'bg-[var(--loa-text)] text-[var(--loa-surface)]', iconColor: 'text-[var(--loa-text-secondary)]' },
    { key: 'whatsapp', label: 'WhatsApp', activeColor: 'bg-[#25D366] text-white', iconColor: 'text-[#25D366]' },
    { key: 'whatsapp_2', label: 'WhatsApp 2', activeColor: 'bg-[#128C7E] text-white', iconColor: 'text-[#128C7E]' },
    { key: 'facebook', label: 'Facebook', activeColor: 'bg-[#1877F2] text-white', iconColor: 'text-[#1877F2]' },
    { key: 'instagram', label: 'Instagram', activeColor: 'bg-gradient-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white', iconColor: 'text-[#E1306C]' },
    { key: 'tiktok', label: 'TikTok', activeColor: 'bg-[#111318] text-white dark:bg-white dark:text-[#111318]', iconColor: 'text-[var(--loa-text)]' },
  ];

  const filteredConvs = conversations.filter((c) => {
    const pKey = normalizePlatformKey(c.platform);
    if (channelFilter === 'whatsapp') {
      if (pKey !== 'whatsapp') return false;
      if (waAccounts.length >= 2 && c.account_id && c.account_id !== waAccounts[0].id) return false;
    } else if (channelFilter === 'whatsapp_2') {
      if (pKey !== 'whatsapp') return false;
      if (waAccounts.length >= 2) {
        if (c.account_id !== waAccounts[1].id) return false;
      } else {
        // Sin segundo canal de WhatsApp conectado todavía
        return false;
      }
    } else if (channelFilter !== 'all' && pKey !== channelFilter) {
      return false;
    }

    if (!convSearch.trim()) return true;
    const q = convSearch.toLowerCase();
    return (
      (c.contact_name || '').toLowerCase().includes(q) ||
      (c.contact_phone || '').toLowerCase().includes(q) ||
      (c.last_message_preview || '').toLowerCase().includes(q) ||
      c.id.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      {/* =========================================
          TAB 1: BANDEJA / CONVERSACIONES (sin pestañas arriba)
          ========================================= */}
      {tab === 'inbox' && (
        <div className="loa-card overflow-hidden flex flex-col lg:flex-row h-[calc(100dvh-112px)] lg:h-[calc(100dvh-40px)] min-h-0">
          {/* Columna izquierda más angosta: canales/redes + toolbar en 1 línea + cards modernos */}
          <div className={`lg:w-[320px] xl:w-[340px] lg:shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--loa-border)] flex flex-col min-w-0 min-h-0 h-full bg-[var(--loa-bg)]/35 ${activeConv ? 'hidden lg:flex' : 'flex'}`}>
            {/* Pestañas de redes / canales (solo íconos) */}
            <div className="px-3 py-2.5 border-b border-[var(--loa-border)] bg-[var(--loa-surface)] shrink-0">
              <div className="grid grid-cols-6 gap-1.5">
                {channelTabs.map((ch) => {
                  const active = channelFilter === ch.key;
                  return (
                    <button
                      key={ch.key}
                      type="button"
                      onClick={() => setChannelFilter(ch.key)}
                      title={ch.label}
                      aria-label={ch.label}
                      className={`relative h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer border ${
                        active
                          ? `${ch.activeColor} border-transparent shadow-xs`
                          : 'bg-[var(--loa-surface-muted)]/60 border-[var(--loa-border)] text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)]'
                      }`}
                    >
                      <span className={`relative flex items-center justify-center ${active ? 'text-current' : ch.iconColor}`}>
                        <ChannelIcon channel={ch.key} size={16} />
                        {ch.key === 'whatsapp_2' && (
                          <span
                            className={`absolute -top-1.5 -right-2 text-[8.5px] font-bold leading-none px-1 py-0.5 rounded-full ${
                              active
                                ? 'bg-white text-[#128C7E]'
                                : 'bg-[#128C7E] text-white'
                            }`}
                          >
                            2
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Buscador + desplegable + actualizar + nuevo en UNA sola línea */}
            <div className="p-2.5 border-b border-[var(--loa-border)] bg-[var(--loa-surface)] shrink-0">
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)]" />
                  <input
                    value={convSearch}
                    onChange={(e) => setConvSearch(e.target.value)}
                    placeholder="Buscar..."
                    className={`${inputCls} !pl-8 !pr-2.5 !py-2 text-[12.5px] h-9`}
                  />
                </div>
                <div className="w-[104px] shrink-0">
                  <CustomSelect
                    value={convStatusFilter}
                    onChange={setConvStatusFilter}
                    options={[
                      { value: '', label: 'Todos' },
                      { value: 'open', label: 'Abiertas' },
                      { value: 'closed', label: 'Cerradas' },
                    ]}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void toggleBrowserNotif()}
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                    browserNotifEnabled
                      ? 'border-[var(--loa-accent)]/40 bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)]'
                      : 'border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)]'
                  }`}
                  title={browserNotifEnabled ? 'Desactivar notificaciones del navegador' : 'Activar notificaciones del navegador'}
                  aria-label={browserNotifEnabled ? 'Desactivar notificaciones del navegador' : 'Activar notificaciones del navegador'}
                >
                  {browserNotifEnabled ? <Bell size={15} /> : <BellOff size={15} />}
                </button>
                <button
                  type="button"
                  onClick={loadConversations}
                  className="w-9 h-9 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] flex items-center justify-center cursor-pointer shrink-0"
                  title="Actualizar"
                  aria-label="Actualizar"
                >
                  <RefreshCw size={15} className={loadingConvs ? 'animate-spin' : ''} />
                </button>
                {canSend && (
                  <button
                    type="button"
                    onClick={() => setDirectModal(true)}
                    className={`w-9 h-9 shrink-0 ${primaryBtn.className} !p-0 flex items-center justify-center`}
                    style={primaryBtn.style}
                    title="Nuevo mensaje"
                    aria-label="Nuevo mensaje"
                  >
                    <Plus size={16} />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2">
              {loadingConvs && conversations.length === 0 ? (
                <div className="py-12 flex items-center justify-center text-[var(--loa-text-muted)]">
                  <Loader2 size={18} className="animate-spin" />
                </div>
              ) : filteredConvs.length === 0 ? (
                <div className="loa-card py-10 px-4 text-center space-y-1.5 border-dashed">
                  <div className="w-10 h-10 rounded-full bg-[var(--loa-surface-muted)] flex items-center justify-center mx-auto text-[var(--loa-text-muted)]">
                    <ChannelIcon channel={channelFilter} size={18} />
                  </div>
                  <p className="text-[13px] font-medium text-[var(--loa-text)]">
                    Sin conversaciones{channelFilter !== 'all' ? ` en ${channelTabs.find((x) => x.key === channelFilter)?.label}` : ''}
                  </p>
                  <p className="text-[12px] text-[var(--loa-text-muted)]">
                    {channelFilter === 'whatsapp_2'
                      ? 'Conecta un segundo número de WhatsApp o cambia de canal.'
                      : 'Conecta este canal o inicia un nuevo chat.'}
                  </p>
                </div>
              ) : (
                filteredConvs.map((c) => {
                  const selected = activeConv?.id === c.id;
                  const displayName = getConvDisplayName(c);
                  const previewText = getConvPreview(c);
                  const grad = getAvatarGradient(displayName);
                  const pKey = normalizePlatformKey(c.platform);
                  return (
                    <motion.button
                      key={c.id}
                      type="button"
                      whileTap={{ scale: 0.99 }}
                      onClick={() => loadThread(c)}
                      className={`w-full p-3 text-left transition-all cursor-pointer flex items-center gap-3 ${getChatCardClasses(selected)}`}
                    >
                      {/* Avatar genérico moderno + badge de red */}
                      <div className="relative shrink-0">
                        <div
                          className={`w-11 h-11 ${avatarShapeClass} bg-gradient-to-br ${grad} text-white flex items-center justify-center shadow-xs border border-white/20`}
                        >
                          <UserIcon size={20} strokeWidth={2} />
                        </div>
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-4.5 h-4.5 rounded-full flex items-center justify-center ring-2 ring-[var(--loa-surface)] ${getChannelBadgeStyle(c.platform)}`}
                          title={platformLabel(c.platform)}
                        >
                          <ChannelIcon channel={pKey === 'other' ? 'all' : pKey} size={9} />
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13.5px] font-semibold text-[var(--loa-text)] truncate">
                            {displayName}
                          </span>
                          <span className="text-[10.5px] text-[var(--loa-text-muted)] shrink-0">
                            {formatShortTime(c.last_message_at || c.updated_at)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[12px] text-[var(--loa-text-muted)] truncate">
                            {previewText}
                          </p>
                          <div className="flex items-center gap-1 shrink-0">
                            {typeof c.unread_count === 'number' && c.unread_count > 0 && (
                              <span
                                className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center text-white ${
                                  isIosStyle
                                    ? 'bg-[#007AFF]'
                                    : isTelegramStyle
                                    ? 'bg-[#2AABEE]'
                                    : isMessengerStyle
                                    ? 'bg-[#7C3AED]'
                                    : 'bg-[#25D366]'
                                }`}
                              >
                                {c.unread_count}
                              </span>
                            )}
                            {c.status === 'closed' && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[var(--loa-surface-muted)] text-[var(--loa-text-muted)] font-medium">
                                Cerrada
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.button>
                  );
                })
              )}
            </div>
          </div>

          {/* Hilo activo */}
          <div className={`flex-1 flex flex-col min-w-0 min-h-0 h-full ${activeConv ? 'flex' : 'hidden lg:flex'}`}>
            {!activeConv ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-2 text-[var(--loa-text-muted)]" style={threadSurfaceStyle}>
                <MessageSquare size={28} strokeWidth={1.5} />
                <p className="text-[14px] font-medium text-[var(--loa-text)]">Selecciona una conversación</p>
                <p className="text-[12.5px] max-w-xs">
                  Elige un chat de la lista para leer mensajes, enviar respuestas, plantillas, multimedia o reacciones.
                </p>
              </div>
            ) : (
              <>
                <div className="p-3.5 border-b border-[var(--loa-border)] flex flex-wrap items-center justify-between gap-2 bg-[var(--loa-surface)] shrink-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setActiveConv(null)}
                      className="lg:hidden p-1.5 rounded-lg hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] cursor-pointer"
                    >
                      <ArrowLeft size={16} />
                    </button>
                    <div className="relative shrink-0">
                      <div
                        className={`w-9.5 h-9.5 ${avatarShapeClass} bg-gradient-to-br ${getAvatarGradient(activeConv.contact_name || activeConv.id)} text-white flex items-center justify-center shadow-xs`}
                      >
                        <UserIcon size={17} strokeWidth={2} />
                      </div>
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-[var(--loa-surface)] ${getChannelBadgeStyle(activeConv.platform)}`}
                      >
                        <ChannelIcon channel={normalizePlatformKey(activeConv.platform) === 'other' ? 'all' : normalizePlatformKey(activeConv.platform) as ChannelFilter} size={8} />
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[var(--loa-text)] truncate">
                        {getConvDisplayName(activeConv)}
                      </p>
                      <p className="text-[11.5px] text-[var(--loa-text-muted)] truncate">
                        {platformLabel(activeConv.platform)} · {getConvTarget(activeConv) || activeConv.id}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await octuviaApi.markConversationRead(activeConv.id).catch(() => {});
                        showToast('Marcada como leída', 'info');
                      }}
                      title="Marcar como leído"
                      className="p-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] cursor-pointer"
                    >
                      <CheckCheck size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await octuviaApi.sendTypingIndicator(activeConv.id).catch(() => {});
                        showToast('Indicador «escribiendo…» enviado', 'info');
                      }}
                      title="Mostrar escribiendo…"
                      className="p-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] cursor-pointer"
                    >
                      <Sparkles size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await octuviaApi.getConversationAttributions(activeConv.id);
                          setAttributions(extractList(res));
                          showToast('Atribuciones cargadas', 'info');
                        } catch {
                          showToast('Sin atribuciones de anuncios', 'info');
                        }
                      }}
                      title="Anuncios del contacto"
                      className="p-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] cursor-pointer"
                    >
                      <TrendingUp size={14} />
                    </button>
                    {canSend && (
                      <button
                        type="button"
                        onClick={async () => {
                          const next = activeConv.status === 'closed' ? 'open' : 'closed';
                          await octuviaApi.patchConversation(activeConv.id, { status: next });
                          setActiveConv({ ...activeConv, status: next });
                          showToast(next === 'closed' ? 'Conversación cerrada' : 'Conversación reabierta', 'success');
                          await loadConversations();
                        }}
                        className="px-2.5 py-1.5 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium text-[var(--loa-text)] flex items-center gap-1 cursor-pointer"
                      >
                        {activeConv.status === 'closed' ? <Unlock size={13} /> : <Lock size={13} />}
                        {activeConv.status === 'closed' ? 'Reabrir' : 'Cerrar'}
                      </button>
                    )}
                  </div>
                </div>

                {attributions && attributions.length > 0 && (
                  <div className="px-4 py-2 bg-[var(--loa-accent-soft)]/50 border-b border-[var(--loa-border)] text-[12px] text-[var(--loa-text)] flex items-center justify-between gap-2">
                    <span>Anuncio de origen: {JSON.stringify(attributions[0]).slice(0, 120)}</span>
                    <button type="button" onClick={() => setAttributions(null)} className="cursor-pointer">
                      <X size={14} />
                    </button>
                  </div>
                )}

                {/* Banner de mensaje fijado (clic para ir y resaltar) */}
                {(() => {
                  const pinnedId = activeConv ? pinnedByConv[activeConv.id] : undefined;
                  const pinnedMsg = pinnedId ? threadMessages.find((m) => m.id === pinnedId && !hiddenMsgIds[m.id]) : undefined;
                  if (!pinnedMsg) return null;
                  return (
                    <div className="px-3.5 py-2 bg-[var(--loa-accent-soft)]/70 border-b border-[var(--loa-accent)]/25 flex items-center justify-between gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => scrollToPinnedMessage(pinnedMsg.id)}
                        className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer group"
                        title="Ver mensaje fijado"
                      >
                        <Pin size={14} className="text-[var(--loa-accent)] shrink-0 rotate-45" />
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-[var(--loa-accent-text)] leading-tight">
                            Mensaje fijado
                          </p>
                          <p className="text-[12px] text-[var(--loa-text)] truncate group-hover:underline">
                            {getMessageText(pinnedMsg) || '[Multimedia]'}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTogglePinMessage(pinnedMsg)}
                        className="p-1 rounded-lg hover:bg-[var(--loa-surface)]/70 text-[var(--loa-text-muted)] cursor-pointer shrink-0"
                        title="Desfijar mensaje"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  );
                })()}

                {/* Barra de selección múltiple de mensajes */}
                {selectionMode && (
                  <div className="px-3.5 py-2 bg-[var(--loa-surface)] border-b border-[var(--loa-border)] flex items-center justify-between gap-2 shrink-0">
                    <span className="text-[12.5px] font-semibold text-[var(--loa-text)]">
                      {selectedMsgIds.length} seleccionado(s)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={selectedMsgIds.length === 0}
                        onClick={async () => {
                          const combined = threadMessages
                            .filter((m) => selectedMsgIds.includes(m.id))
                            .map((m) => getMessageText(m))
                            .join('\n');
                          await navigator.clipboard.writeText(combined).catch(() => {});
                          showToast('Mensajes copiados', 'success');
                          setSelectionMode(false);
                          setSelectedMsgIds([]);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Copy size={12} />
                        Copiar
                      </button>
                      <button
                        type="button"
                        disabled={selectedMsgIds.length === 0}
                        onClick={() => {
                          confirmAction({
                            title: 'Eliminar seleccionados',
                            description: `¿Quitar ${selectedMsgIds.length} mensaje(s) de la vista actual?`,
                            confirmText: 'Eliminar',
                            destructive: true,
                            onConfirm: async () => {
                              setHiddenMsgIds((prev) => {
                                const next = { ...prev };
                                selectedMsgIds.forEach((id) => {
                                  next[id] = true;
                                });
                                return next;
                              });
                              setSelectionMode(false);
                              setSelectedMsgIds([]);
                              showToast('Mensajes eliminados', 'success');
                            },
                          });
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-rose-500/30 text-rose-600 hover:bg-rose-500/10 text-[12px] font-medium flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Trash2 size={12} />
                        Eliminar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectionMode(false);
                          setSelectedMsgIds([]);
                        }}
                        className="p-1.5 rounded-lg hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-muted)] cursor-pointer"
                        title="Cancelar selección"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                )}

                <div
                  ref={threadScrollRef}
                  className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 bg-[var(--loa-bg)]/40"
                  style={threadSurfaceStyle}
                >
                  {loadingThread ? (
                    <div className="py-12 flex items-center justify-center text-[var(--loa-text-muted)]">
                      <Loader2 size={18} className="animate-spin" />
                    </div>
                  ) : threadMessages.filter((m) => !hiddenMsgIds[m.id]).length === 0 ? (
                    <p className="text-center text-[12.5px] text-[var(--loa-text-muted)] py-10">
                      No hay mensajes en este hilo todavía.
                    </p>
                  ) : (
                    threadMessages
                      .filter((m) => !hiddenMsgIds[m.id])
                      .map((m) => {
                        const isOut = m.direction === 'outbound' || m.direction === 'out' || m.from_me === true;
                        const isPinned = activeConv ? pinnedByConv[activeConv.id] === m.id : false;
                        const isHighlighted = highlightedMsgId === m.id;
                        const isChecked = selectedMsgIds.includes(m.id);
                        const media = getMessageMediaInfo(m);
                        const mergedReactions = Array.from(
                          new Set([...getServerReactions(m), ...(localReactions[m.id] || [])]),
                        );

                        return (
                          <div
                            key={m.id}
                            ref={(el) => {
                              msgRefs.current[m.id] = el;
                            }}
                            onContextMenu={(e) => openBubbleContextMenu(e, m)}
                            className={`group flex items-end gap-2 transition-all rounded-2xl ${
                              isOut ? 'justify-end' : 'justify-start'
                            } ${
                              isHighlighted
                                ? 'ring-2 ring-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/50 p-1.5 -m-1.5'
                                : ''
                            }`}
                          >
                            {selectionMode && !isOut && (
                              <div className="mb-1 shrink-0">
                                <GlobalCheckbox
                                  checked={isChecked}
                                  onChange={() =>
                                    setSelectedMsgIds((prev) =>
                                      prev.includes(m.id) ? prev.filter((id) => id !== m.id) : [...prev, m.id],
                                    )
                                  }
                                />
                              </div>
                            )}

                            {/* Botones hover para mensajes salientes */}
                            {isOut && !selectionMode && (
                              <div className="relative flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity mb-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setReactPickerId((cur) => (cur === m.id ? null : m.id));
                                    setContextMenu(null);
                                  }}
                                  className="w-7 h-7 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] flex items-center justify-center cursor-pointer shadow-xs"
                                  title="Reaccionar"
                                >
                                  <SmilePlus size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openBubbleContextMenu(e, m);
                                  }}
                                  className="w-7 h-7 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] flex items-center justify-center cursor-pointer shadow-xs"
                                  title="Opciones"
                                >
                                  <MoreVertical size={13} />
                                </button>

                                {reactPickerId === m.id && (
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="loa-popover absolute bottom-8 right-0 flex items-center gap-1 px-2 py-1.5 z-40 rounded-full"
                                  >
                                    {QUICK_REACTIONS.map((emoji) => (
                                      <button
                                        key={emoji}
                                        type="button"
                                        onClick={() => handleReactMessage(m.id, emoji)}
                                        className="text-[16px] hover:scale-125 transition-transform px-0.5 cursor-pointer"
                                      >
                                        {emoji}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Contenido suelto (imagen/video/sticker/documento en card moderno) o burbuja solo para texto/audio/ubicación */}
                            {(() => {
                              const rawTxt = getMessageText(m);
                              const isPlaceholder =
                                !rawTxt || /^\[(image|video|document|sticker|audio|voice)\]$/i.test(rawTxt.trim());
                              const isStandalone =
                                (media.kind === 'image' && Boolean(media.url)) ||
                                (media.kind === 'video' && Boolean(media.url)) ||
                                (media.kind === 'sticker' && Boolean(media.url)) ||
                                media.kind === 'document';
                              const docMeta = getDocBadgeMeta(media.filename);

                              return (
                                <div className={`relative max-w-[78%] flex flex-col gap-1.5 ${isOut ? 'items-end' : 'items-start'}`}>
                                  {/* STICKER suelto sin fondo ni borde */}
                                  {media.kind === 'sticker' && media.url && (
                                    <div className="relative flex flex-col gap-1">
                                      <img
                                        src={media.url}
                                        alt="Sticker"
                                        className="max-w-[164px] max-h-[164px] object-contain drop-shadow-sm select-none"
                                      />
                                      <div className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-[var(--loa-surface)]/85 border border-[var(--loa-border)] text-[var(--loa-text-muted)] w-fit ${isOut ? 'self-end' : 'self-start'}`}>
                                        {isPinned && <Pin size={9} className="rotate-45 text-[var(--loa-accent)]" />}
                                        <span>{formatShortTime(m.created_at)}</span>
                                        {isOut && <CheckCheck size={11} className="opacity-80" />}
                                      </div>
                                    </div>
                                  )}

                                  {/* IMAGEN suelta fuera de la burbuja */}
                                  {media.kind === 'image' && media.url && (
                                    <a
                                      href={media.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="relative block rounded-2xl overflow-hidden border border-[var(--loa-border)] shadow-sm bg-[var(--loa-surface)]"
                                    >
                                      <img
                                        src={media.url}
                                        alt={media.filename || 'imagen'}
                                        className="max-h-72 max-w-[300px] w-auto object-cover block"
                                      />
                                      {isPlaceholder && (
                                        <span className="absolute bottom-2 right-2 flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-xs text-white">
                                          {isPinned && <Pin size={9} className="rotate-45 text-amber-300" />}
                                          <span>{formatShortTime(m.created_at)}</span>
                                          {isOut && <CheckCheck size={11} />}
                                        </span>
                                      )}
                                    </a>
                                  )}

                                  {/* VIDEO suelto fuera de la burbuja */}
                                  {media.kind === 'video' && media.url && (
                                    <div className="relative rounded-2xl overflow-hidden border border-[var(--loa-border)] shadow-sm bg-black max-w-[320px]">
                                      <video controls src={media.url} className="max-h-72 w-full block" />
                                      {isPlaceholder && (
                                        <div className="flex items-center justify-end gap-1 text-[10px] px-2.5 py-1 bg-[var(--loa-surface)] text-[var(--loa-text-muted)] border-t border-[var(--loa-border)]">
                                          {isPinned && <Pin size={9} className="rotate-45 text-[var(--loa-accent)]" />}
                                          <span>{formatShortTime(m.created_at)}</span>
                                          {isOut && <CheckCheck size={11} />}
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {/* DOCUMENTO en card moderno suelto */}
                                  {media.kind === 'document' && (
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadMedia(m)}
                                      className="min-w-[235px] max-w-[305px] p-3 rounded-2xl bg-[var(--loa-surface)] border border-[var(--loa-border)] shadow-xs hover:shadow-md hover:border-[var(--loa-border-strong)] transition-all flex items-center gap-3 text-left cursor-pointer"
                                    >
                                      <div className={`w-11 h-11 rounded-xl shrink-0 flex flex-col items-center justify-center ${docMeta.cls}`}>
                                        <FileText size={16} strokeWidth={1.85} />
                                        <span className="text-[8.5px] font-bold tracking-wide leading-none mt-0.5">
                                          {docMeta.ext}
                                        </span>
                                      </div>
                                      <div className="min-w-0 flex-1 space-y-0.5">
                                        <p className="text-[13px] font-semibold text-[var(--loa-text)] truncate">
                                          {media.filename || 'Documento'}
                                        </p>
                                        <div className="flex items-center gap-1.5 text-[10.5px] text-[var(--loa-text-muted)]">
                                          <span>{docMeta.ext}</span>
                                          <span>·</span>
                                          <span>{formatShortTime(m.created_at)}</span>
                                          {isPinned && <Pin size={9} className="rotate-45 text-[var(--loa-accent)]" />}
                                        </div>
                                      </div>
                                      <span className="w-8 h-8 rounded-full bg-[var(--loa-surface-muted)] hover:bg-[var(--loa-accent-soft)] text-[var(--loa-text-secondary)] hover:text-[var(--loa-accent)] flex items-center justify-center shrink-0 transition-colors">
                                        <Download size={14} />
                                      </span>
                                    </button>
                                  )}

                                  {/* Burbuja solo para texto, audio, ubicación o caption real */}
                                  {(!isStandalone || !isPlaceholder) && (
                                    <div className={`px-3.5 py-2 text-[13.5px] space-y-1.5 ${getBubbleClasses(isOut)}`}>
                                      {media.kind === 'audio' && media.url && (
                                        <audio controls src={media.url} className="max-w-[240px] h-9" />
                                      )}
                                      {media.kind === 'location' && (
                                        <a
                                          href={`https://maps.google.com/?q=${media.lat || 0},${media.lng || 0}`}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-black/5 dark:bg-white/10 hover:bg-black/10 transition-colors"
                                        >
                                          <MapPin size={16} className="text-amber-500 shrink-0" />
                                          <div className="min-w-0">
                                            <p className="text-[12.5px] font-semibold truncate">{media.locationName || 'Ubicación compartida'}</p>
                                            <p className="text-[11px] opacity-75 truncate">{media.locationAddress || `${media.lat}, ${media.lng}`}</p>
                                          </div>
                                        </a>
                                      )}

                                      {!isPlaceholder && (
                                        <p className="whitespace-pre-wrap break-words leading-relaxed">{rawTxt}</p>
                                      )}

                                      <div className="flex items-center justify-end gap-1.5 text-[10.5px] opacity-75">
                                        {isPinned && <Pin size={10} className="rotate-45 text-[var(--loa-accent)]" />}
                                        <span>{formatShortTime(m.created_at)}</span>
                                        {isOut && <CheckCheck size={12} className="opacity-80" />}
                                      </div>
                                    </div>
                                  )}

                                  {/* Botones interactivos / Lista / CTA URL */}
                                  {(() => {
                                    const inter = getInteractiveMeta(m);
                                    if (!inter) return null;
                                    return (
                                      <div className="flex flex-col gap-1.5 w-full min-w-[210px] max-w-[300px]">
                                        {inter.buttons.length > 0 && (
                                          <div className="flex flex-col gap-1">
                                            {inter.buttons.map((btn) => (
                                              <div
                                                key={btn.id}
                                                className="px-3 py-2 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] text-center text-[12.5px] font-semibold text-[var(--loa-accent)] shadow-xs"
                                              >
                                                {btn.title}
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                        {inter.listRows.length > 0 && (
                                          <div className="rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] shadow-xs overflow-hidden divide-y divide-[var(--loa-border)]">
                                            {inter.listButton && (
                                              <div className="px-3 py-2 bg-[var(--loa-surface-muted)]/60 flex items-center justify-center gap-1.5 text-[12px] font-semibold text-[var(--loa-accent)]">
                                                <ListIcon size={13} />
                                                {inter.listButton}
                                              </div>
                                            )}
                                            {inter.listRows.slice(0, 6).map((row) => (
                                              <div key={row.id} className="px-3 py-2 text-left">
                                                <p className="text-[12.5px] font-medium text-[var(--loa-text)] truncate">{row.title}</p>
                                                {row.description && (
                                                  <p className="text-[11px] text-[var(--loa-text-muted)] truncate">{row.description}</p>
                                                )}
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                        {inter.ctaUrl && (
                                          <a
                                            href={inter.ctaUrl.url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="px-3 py-2 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] flex items-center justify-center gap-1.5 text-[12.5px] font-semibold text-[var(--loa-accent)] shadow-xs"
                                          >
                                            <ExternalLink size={13} />
                                            {inter.ctaUrl.displayText}
                                          </a>
                                        )}
                                      </div>
                                    );
                                  })()}

                                  {/* Reacciones debajo del contenido */}
                                  {mergedReactions.length > 0 && (
                                    <div className={`flex flex-wrap gap-1 -mt-2 z-10 ${isOut ? 'justify-end pr-2' : 'justify-start pl-2'}`}>
                                      {mergedReactions.map((emoji) => (
                                        <button
                                          key={emoji}
                                          type="button"
                                          onClick={() => handleRemoveReaction(m.id, emoji)}
                                          className="px-1.5 py-0.5 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] shadow-xs text-[12px] leading-none hover:scale-110 transition-transform cursor-pointer"
                                          title="Quitar reacción"
                                        >
                                          {emoji}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                            {/* Botones hover para mensajes entrantes */}
                            {!isOut && !selectionMode && (
                              <div className="relative flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity mb-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setReactPickerId((cur) => (cur === m.id ? null : m.id));
                                    setContextMenu(null);
                                  }}
                                  className="w-7 h-7 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] flex items-center justify-center cursor-pointer shadow-xs"
                                  title="Reaccionar"
                                >
                                  <SmilePlus size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openBubbleContextMenu(e, m);
                                  }}
                                  className="w-7 h-7 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] flex items-center justify-center cursor-pointer shadow-xs"
                                  title="Opciones"
                                >
                                  <MoreVertical size={13} />
                                </button>

                                {reactPickerId === m.id && (
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="loa-popover absolute bottom-8 left-0 flex items-center gap-1 px-2 py-1.5 z-40 rounded-full"
                                  >
                                    {QUICK_REACTIONS.map((emoji) => (
                                      <button
                                        key={emoji}
                                        type="button"
                                        onClick={() => handleReactMessage(m.id, emoji)}
                                        className="text-[16px] hover:scale-125 transition-transform px-0.5 cursor-pointer"
                                      >
                                        {emoji}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                            {selectionMode && isOut && (
                              <div className="mb-1 shrink-0">
                                <GlobalCheckbox
                                  checked={isChecked}
                                  onChange={() =>
                                    setSelectedMsgIds((prev) =>
                                      prev.includes(m.id) ? prev.filter((id) => id !== m.id) : [...prev, m.id],
                                    )
                                  }
                                />
                              </div>
                            )}
                          </div>
                        );
                      })
                  )}
                </div>

                {canSend && (
                  <ChatComposer
                    value={replyText}
                    onChange={setReplyText}
                    mode={composerMode}
                    onModeChange={setComposerMode}
                    sending={sendingReply}
                    onSendText={() => void sendTextReply()}
                    onSendFile={handleSendFile}
                    onSendAudio={handleSendAudio}
                    onSendLocation={handleSendLocation}
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* =========================================
          TAB 2: CUENTAS & CONEXIÓN
          ========================================= */}
      {tab === 'accounts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-end gap-2">
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setClResultUrl('');
                    setConnectModal(true);
                  }}
                  className="px-3.5 py-2 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text)] flex items-center gap-1.5 cursor-pointer"
                >
                  <Link2 size={14} />
                  Crear Connect Link
                </button>
                <button
                  type="button"
                  onClick={() => setCredModal(true)}
                  className={primaryBtn.className}
                  style={primaryBtn.style}
                >
                  <KeyRound size={14} />
                  Conectar WhatsApp Cloud API
                </button>
              </>
            )}
          </div>

          {loadingAccounts ? (
            <div className="loa-card py-12 flex justify-center">
              <Loader2 size={18} className="animate-spin text-[var(--loa-text-muted)]" />
            </div>
          ) : accounts.length === 0 ? (
            <div className="loa-card py-12 px-6 text-center space-y-2">
              <p className="text-[14px] font-medium text-[var(--loa-text)]">No hay canales conectados en Octuvia</p>
              <p className="text-[12.5px] text-[var(--loa-text-muted)]">
                Genera un Connect Link para WhatsApp, Messenger, Instagram o TikTok, o conecta WhatsApp con credenciales.
              </p>
            </div>
          ) : (
            <div className={`grid gap-4 ${getCardGridClass()}`}>
              {accounts.map((acc) => (
                <div key={acc.id} className="loa-card p-5 space-y-3 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-semibold text-[var(--loa-text)] truncate">
                        {acc.display_name || acc.name || acc.phone_number || acc.id}
                      </p>
                      <p className="text-[12px] text-[var(--loa-text-muted)] truncate font-mono">{acc.id}</p>
                    </div>
                    <span className={getBadgeClasses(acc.status === 'connected' || acc.status === 'active' ? 'mint' : 'neutral')}>
                      {acc.status || 'Activa'}
                    </span>
                  </div>
                  <div className="text-[12.5px] text-[var(--loa-text-secondary)] space-y-1 pt-2 border-t border-[var(--loa-border)]">
                    <p>Canal: <strong>{platformLabel(acc.platform)}</strong></p>
                    {acc.phone_number && <p>Número: <span className="font-mono">{acc.phone_number}</span></p>}
                    {acc.quality_rating && <p>Calidad: {acc.quality_rating}</p>}
                  </div>
                  {canManage && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--loa-border)]">
                      <button
                        type="button"
                        onClick={async () => {
                          await octuviaApi.reconnectAccount(acc.id).catch(() => {});
                          showToast('Reconexión solicitada', 'info');
                        }}
                        className="px-3 py-1.5 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCw size={12} />
                        Reconectar
                      </button>
                      {(acc.platform || '').toLowerCase().includes('whatsapp') && (
                        <button
                          type="button"
                          onClick={() => setWaProfileModal(acc)}
                          className="px-3 py-1.5 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium flex items-center gap-1 cursor-pointer"
                        >
                          <Settings2 size={12} />
                          Perfil WA
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {platforms.length > 0 && (
            <div className="loa-card p-5 space-y-3">
              <p className="text-[13px] font-semibold text-[var(--loa-text)]">Plataformas disponibles en Octuvia</p>
              <div className="flex flex-wrap gap-2">
                {platforms.map((p: any, idx: number) => (
                  <span key={p.slug || p.id || idx} className="px-3 py-1.5 rounded-xl bg-[var(--loa-surface-muted)] text-[12.5px] font-medium text-[var(--loa-text)]">
                    {p.name || p.slug}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================
          TAB 3: PLANTILLAS & FLOWS
          ========================================= */}
      {tab === 'templates' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => loadTemplatesAndFlows(selectedAccountId)}
              className="px-3.5 py-2 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text)] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={14} className={loadingTemplates ? 'animate-spin' : ''} />
              Actualizar
            </button>
            {canManage && selectedAccountId && (
              <button type="button" onClick={() => setTplModal(true)} className={primaryBtn.className} style={primaryBtn.style}>
                <Plus size={14} />
                Nueva plantilla
              </button>
            )}
          </div>

          {!selectedAccountId ? (
            <div className="loa-card py-12 px-6 text-center text-[13px] text-[var(--loa-text-muted)]">
              Selecciona una cuenta de WhatsApp arriba para ver sus plantillas y Flows.
            </div>
          ) : (
            <div className="space-y-4">
              <div className={`grid gap-4 ${getCardGridClass()}`}>
                {templates.length === 0 ? (
                  <div className="loa-card p-8 col-span-full text-center text-[13px] text-[var(--loa-text-muted)]">
                    No hay plantillas en esta cuenta.
                  </div>
                ) : (
                  templates.map((t: any) => (
                    <div key={t.id || t.name} className="loa-card p-5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[14px] font-semibold text-[var(--loa-text)] font-mono break-all">{t.name}</p>
                        <span className={getBadgeClasses(t.status === 'APPROVED' ? 'mint' : 'neutral')}>
                          {t.status || 'PENDING'}
                        </span>
                      </div>
                      <p className="text-[12px] text-[var(--loa-text-muted)]">
                        {t.category} · {t.language}
                      </p>
                      {canManage && t.id && (
                        <div className="pt-2 border-t border-[var(--loa-border)] flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleDeleteTemplate(t.id, t.name)}
                            className="p-1.5 rounded-lg text-[var(--loa-text-muted)] hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {flows.length > 0 && (
                <div className="loa-card p-5 space-y-2.5">
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--loa-text)]">
                    <Workflow size={15} />
                    WhatsApp Flows ({flows.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {flows.map((f: any) => (
                      <span key={f.id} className="px-3 py-1.5 rounded-xl bg-[var(--loa-surface-muted)] text-[12.5px]">
                        {f.name || f.id} · {f.status || ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =========================================
          TAB 4: COMENTARIOS & MENCIONES
          ========================================= */}
      {tab === 'social' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSocialSub('comments')}
              className={`px-3.5 py-1.5 rounded-xl text-[13px] font-medium cursor-pointer ${
                socialSub === 'comments' ? 'bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[var(--loa-text)]' : 'text-[var(--loa-text-secondary)]'
              }`}
            >
              <MessageCircle size={13} className="inline mr-1.5" />
              Comentarios
            </button>
            <button
              type="button"
              onClick={() => setSocialSub('mentions')}
              className={`px-3.5 py-1.5 rounded-xl text-[13px] font-medium cursor-pointer ${
                socialSub === 'mentions' ? 'bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[var(--loa-text)]' : 'text-[var(--loa-text-secondary)]'
              }`}
            >
              <AtSign size={13} className="inline mr-1.5" />
              Menciones
            </button>
          </div>

          <div className="loa-card divide-y divide-[var(--loa-border)]">
            {loadingSocial ? (
              <div className="py-12 flex justify-center"><Loader2 size={18} className="animate-spin text-[var(--loa-text-muted)]" /></div>
            ) : socialSub === 'comments' ? (
              comments.length === 0 ? (
                <div className="py-12 text-center text-[13px] text-[var(--loa-text-muted)]">Sin comentarios registrados.</div>
              ) : (
                comments.map((c: any) => (
                  <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-[13.5px] font-semibold text-[var(--loa-text)]">{c.author_name || c.from?.name || 'Usuario'}</p>
                      <p className="text-[13px] text-[var(--loa-text-secondary)] break-words">{c.text || c.message}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button type="button" onClick={() => setReplySocialModal({ kind: 'comment', id: c.id, label: 'Responder en público' })} className="px-2.5 py-1.5 rounded-lg border border-[var(--loa-border)] text-[12px] cursor-pointer">Responder</button>
                      <button type="button" onClick={() => setReplySocialModal({ kind: 'private', id: c.id, label: 'Responder por DM privado' })} className="px-2.5 py-1.5 rounded-lg border border-[var(--loa-border)] text-[12px] cursor-pointer">DM</button>
                      <button type="button" onClick={async () => { await octuviaApi.likeComment(c.id).catch(() => {}); showToast('Me gusta aplicado', 'success'); }} className="p-1.5 rounded-lg hover:bg-[var(--loa-surface-hover)] cursor-pointer"><Heart size={14} /></button>
                      <button type="button" onClick={async () => { await (c.is_hidden ? octuviaApi.unhideComment(c.id) : octuviaApi.hideComment(c.id)).catch(() => {}); showToast('Visibilidad actualizada', 'info'); loadSocial(); }} className="p-1.5 rounded-lg hover:bg-[var(--loa-surface-hover)] cursor-pointer">{c.is_hidden ? <Eye size={14} /> : <EyeOff size={14} />}</button>
                      <button type="button" onClick={() => confirmAction({ title: '¿Borrar comentario?', description: 'Esta acción no se puede deshacer.', confirmText: 'Borrar', destructive: true, onConfirm: async () => { await octuviaApi.deleteComment(c.id); loadSocial(); } })} className="p-1.5 rounded-lg text-[var(--loa-text-muted)] hover:text-rose-600 cursor-pointer"><Trash2 size={14} /></button>
                    </div>
                  </div>
                ))
              )
            ) : mentions.length === 0 ? (
              <div className="py-12 text-center text-[13px] text-[var(--loa-text-muted)]">Sin menciones registradas.</div>
            ) : (
              mentions.map((m: any) => (
                <div key={m.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-[var(--loa-text)]">{m.author_name || m.username || m.id}</p>
                    <p className="text-[13px] text-[var(--loa-text-secondary)]">{m.text || m.caption || ''}</p>
                  </div>
                  <button type="button" onClick={() => setReplySocialModal({ kind: 'mention', id: m.id, label: 'Responder mención' })} className="px-3 py-1.5 rounded-lg border border-[var(--loa-border)] text-[12px] cursor-pointer shrink-0">Responder</button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* =========================================
          TAB 5: LEADS & CONVERSIONES
          ========================================= */}
      {tab === 'leads' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {(
                [
                  { k: 'leads', l: 'Leads', i: Users },
                  { k: 'forms', l: 'Formularios', i: FileText },
                  { k: 'conversions', l: 'Conversiones CAPI', i: TrendingUp },
                ] as const
              ).map((s) => (
                <button
                  key={s.k}
                  type="button"
                  onClick={() => setLeadsSub(s.k)}
                  className={`px-3.5 py-1.5 rounded-xl text-[13px] font-medium cursor-pointer flex items-center gap-1.5 ${
                    leadsSub === s.k ? 'bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[var(--loa-text)]' : 'text-[var(--loa-text-secondary)]'
                  }`}
                >
                  <s.i size={13} />
                  {s.l}
                </button>
              ))}
            </div>
            {leadsSub === 'conversions' && canSend && (
              <button type="button" onClick={() => setConvModal(true)} className={primaryBtn.className} style={primaryBtn.style}>
                <Plus size={14} />
                Enviar conversión
              </button>
            )}
          </div>

          <div className="loa-card divide-y divide-[var(--loa-border)]">
            {loadingLeads ? (
              <div className="py-12 flex justify-center"><Loader2 size={18} className="animate-spin text-[var(--loa-text-muted)]" /></div>
            ) : leadsSub === 'leads' ? (
              leads.length === 0 ? (
                <div className="py-12 text-center text-[13px] text-[var(--loa-text-muted)]">Sin leads registrados.</div>
              ) : (
                leads.map((l: any) => (
                  <div key={l.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-[var(--loa-text)]">{l.full_name || l.name || l.id}</p>
                      <p className="text-[12px] text-[var(--loa-text-muted)]">{l.email || l.phone || ''}</p>
                    </div>
                    <span className="text-[11px] text-[var(--loa-text-muted)]">{formatShortTime(l.created_at)}</span>
                  </div>
                ))
              )
            ) : leadsSub === 'forms' ? (
              leadForms.length === 0 ? (
                <div className="py-12 text-center text-[13px] text-[var(--loa-text-muted)]">Sin formularios de leads.</div>
              ) : (
                leadForms.map((f: any) => (
                  <div key={f.id} className="p-4 flex items-center justify-between gap-3">
                    <p className="text-[13.5px] font-semibold text-[var(--loa-text)]">{f.name || f.id}</p>
                    <span className={getBadgeClasses('neutral')}>{f.status || 'Activo'}</span>
                  </div>
                ))
              )
            ) : conversions.length === 0 ? (
              <div className="py-12 text-center text-[13px] text-[var(--loa-text-muted)]">Sin conversiones enviadas.</div>
            ) : (
              conversions.map((cv: any) => (
                <div key={cv.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13.5px] font-semibold text-[var(--loa-text)]">{cv.event_name}</p>
                    <p className="text-[12px] text-[var(--loa-text-muted)]">{cv.contact_phone || cv.conversation_id || cv.id}</p>
                  </div>
                  <span className={getBadgeClasses('mint')}>{cv.value ? `${cv.currency || 'PEN'} ${cv.value}` : cv.status || 'OK'}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* =========================================
          TAB 6: PUBLICACIONES & COLAS
          ========================================= */}
      {tab === 'posts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPostsSub('posts')}
                className={`px-3.5 py-1.5 rounded-xl text-[13px] font-medium cursor-pointer flex items-center gap-1.5 ${
                  postsSub === 'posts' ? 'bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[var(--loa-text)]' : 'text-[var(--loa-text-secondary)]'
                }`}
              >
                <Share2 size={13} />
                Publicaciones
              </button>
              <button
                type="button"
                onClick={() => setPostsSub('queues')}
                className={`px-3.5 py-1.5 rounded-xl text-[13px] font-medium cursor-pointer flex items-center gap-1.5 ${
                  postsSub === 'queues' ? 'bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[var(--loa-text)]' : 'text-[var(--loa-text-secondary)]'
                }`}
              >
                <CalendarClock size={13} />
                Colas
              </button>
            </div>
            {canManage && (
              <button
                type="button"
                onClick={() => (postsSub === 'posts' ? setPostModal(true) : setQueueModal(true))}
                className={primaryBtn.className}
                style={primaryBtn.style}
              >
                <Plus size={14} />
                {postsSub === 'posts' ? 'Nueva publicación' : 'Nueva cola'}
              </button>
            )}
          </div>

          <div className="loa-card divide-y divide-[var(--loa-border)]">
            {loadingPosts ? (
              <div className="py-12 flex justify-center"><Loader2 size={18} className="animate-spin text-[var(--loa-text-muted)]" /></div>
            ) : postsSub === 'posts' ? (
              posts.length === 0 ? (
                <div className="py-12 text-center text-[13px] text-[var(--loa-text-muted)]">Sin publicaciones en Facebook / Instagram.</div>
              ) : (
                posts.map((p: any) => (
                  <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-[13.5px] font-medium text-[var(--loa-text)] line-clamp-2">{p.content || p.caption || p.id}</p>
                      <span className={getBadgeClasses('neutral')}>{p.status || 'draft'}</span>
                    </div>
                    {canManage && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button type="button" onClick={async () => { await octuviaApi.pinPost(p.id).catch(() => {}); showToast('Publicación fijada', 'success'); }} className="p-1.5 rounded-lg hover:bg-[var(--loa-surface-hover)] cursor-pointer" title="Fijar"><Pin size={14} /></button>
                        <button type="button" onClick={async () => { await octuviaApi.retryPost(p.id).catch(() => {}); showToast('Reintento enviado', 'info'); }} className="p-1.5 rounded-lg hover:bg-[var(--loa-surface-hover)] cursor-pointer" title="Reintentar"><RotateCw size={14} /></button>
                        <button type="button" onClick={() => confirmAction({ title: '¿Borrar publicación?', description: 'Se eliminará la publicación.', confirmText: 'Borrar', destructive: true, onConfirm: async () => { await octuviaApi.deletePost(p.id); loadPostsAndQueues(); } })} className="p-1.5 rounded-lg text-[var(--loa-text-muted)] hover:text-rose-600 cursor-pointer"><Trash2 size={14} /></button>
                      </div>
                    )}
                  </div>
                ))
              )
            ) : queues.length === 0 ? (
              <div className="py-12 text-center text-[13px] text-[var(--loa-text-muted)]">Sin colas de publicación configuradas.</div>
            ) : (
              queues.map((q: any) => (
                <div key={q.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13.5px] font-semibold text-[var(--loa-text)]">{q.name}</p>
                    <p className="text-[12px] text-[var(--loa-text-muted)]">{q.timezone}</p>
                  </div>
                  {canManage && (
                    <button type="button" onClick={() => confirmAction({ title: '¿Borrar cola?', description: `Se eliminará "${q.name}".`, confirmText: 'Borrar', destructive: true, onConfirm: async () => { await octuviaApi.deleteQueue(q.id); loadPostsAndQueues(); } })} className="p-1.5 rounded-lg text-[var(--loa-text-muted)] hover:text-rose-600 cursor-pointer"><Trash2 size={14} /></button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* =========================================
          TAB 7: WEBHOOKS & DIAGNÓSTICO
          ========================================= */}
      {tab === 'webhooks' && (
        <div className="space-y-4">
          {/* Receptor local de webhooks del tenant */}
          <div className="loa-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-[var(--loa-text-muted)]">URL receptora de este tenant</p>
              <p className="text-[12.5px] font-mono text-[var(--loa-text)] truncate mt-0.5">
                {`${window.location.origin}${status.webhookUrl}`}
              </p>
            </div>
            <button
              type="button"
              onClick={copyWebhookUrl}
              className="px-3.5 py-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {copiedWebhook ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
              {copiedWebhook ? 'Copiada' : 'Copiar URL'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {(
                [
                  { k: 'endpoints', l: 'Endpoints', i: Webhook },
                  { k: 'events', l: 'Eventos', i: Activity },
                  { k: 'diagnostics', l: 'Diagnóstico', i: Search },
                ] as const
              ).map((s) => (
                <button
                  key={s.k}
                  type="button"
                  onClick={() => setWhSub(s.k)}
                  className={`px-3.5 py-1.5 rounded-xl text-[13px] font-medium cursor-pointer flex items-center gap-1.5 ${
                    whSub === s.k ? 'bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[var(--loa-text)]' : 'text-[var(--loa-text-secondary)]'
                  }`}
                >
                  <s.i size={13} />
                  {s.l}
                </button>
              ))}
            </div>
            {whSub === 'endpoints' && canManage && (
              <button type="button" onClick={() => setWhModal(true)} className={primaryBtn.className} style={primaryBtn.style}>
                <Plus size={14} />
                Nuevo endpoint
              </button>
            )}
          </div>

          {whSub === 'diagnostics' && (
            <form onSubmit={handleTraceMessage} className="loa-card p-4 flex flex-col sm:flex-row gap-2">
              <input
                value={traceMsgId}
                onChange={(e) => setTraceMsgId(e.target.value)}
                placeholder="Trazar mensaje por ID (ej. msg_01J8...)"
                className={`${inputCls} flex-1`}
              />
              <button type="submit" className={primaryBtn.className} style={primaryBtn.style}>
                <Search size={14} />
                Trazar
              </button>
            </form>
          )}

          {traceResult && whSub === 'diagnostics' && (
            <pre className="loa-card p-4 text-[12px] font-mono overflow-x-auto max-h-60 text-[var(--loa-text-secondary)]">
              {JSON.stringify(traceResult, null, 2)}
            </pre>
          )}

          <div className="loa-card divide-y divide-[var(--loa-border)]">
            {loadingWh ? (
              <div className="py-12 flex justify-center"><Loader2 size={18} className="animate-spin text-[var(--loa-text-muted)]" /></div>
            ) : whSub === 'endpoints' ? (
              whEndpoints.length === 0 ? (
                <div className="py-12 text-center text-[13px] text-[var(--loa-text-muted)]">Sin endpoints webhook registrados.</div>
              ) : (
                whEndpoints.map((ep: any) => (
                  <div key={ep.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-[var(--loa-text)] truncate">{ep.description || ep.url}</p>
                      <p className="text-[12px] font-mono text-[var(--loa-text-muted)] truncate">{ep.url}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button type="button" onClick={async () => { await octuviaApi.testWebhookEndpoint(ep.id); showToast('Evento de prueba enviado', 'success'); }} className="px-2.5 py-1.5 rounded-lg border border-[var(--loa-border)] text-[12px] flex items-center gap-1 cursor-pointer"><Play size={12} />Probar</button>
                      <button type="button" onClick={async () => { await octuviaApi.rotateWebhookSecret(ep.id); showToast('Secreto rotado', 'info'); }} className="px-2.5 py-1.5 rounded-lg border border-[var(--loa-border)] text-[12px] cursor-pointer">Rotar</button>
                      <button type="button" onClick={() => confirmAction({ title: '¿Eliminar webhook?', description: ep.url, confirmText: 'Eliminar', destructive: true, onConfirm: async () => { await octuviaApi.deleteWebhookEndpoint(ep.id); loadWebhooksAndDiag(); } })} className="p-1.5 rounded-lg text-[var(--loa-text-muted)] hover:text-rose-600 cursor-pointer"><Trash2 size={14} /></button>
                    </div>
                  </div>
                ))
              )
            ) : whSub === 'events' ? (
              whEvents.length === 0 ? (
                <div className="py-12 text-center text-[13px] text-[var(--loa-text-muted)]">Sin eventos recientes.</div>
              ) : (
                whEvents.map((ev: any) => (
                  <div key={ev.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13px] font-mono font-semibold text-[var(--loa-text)]">{ev.type || ev.event}</p>
                      <p className="text-[11.5px] text-[var(--loa-text-muted)]">{ev.id}</p>
                    </div>
                    <span className="text-[11px] text-[var(--loa-text-muted)]">{formatShortTime(ev.created_at)}</span>
                  </div>
                ))
              )
            ) : diagRequests.length === 0 ? (
              <div className="py-12 text-center text-[13px] text-[var(--loa-text-muted)]">Sin peticiones de diagnóstico.</div>
            ) : (
              diagRequests.map((r: any) => (
                <div key={r.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-mono text-[var(--loa-text)]">{r.method} {r.path || r.endpoint}</p>
                    <p className="text-[11.5px] text-[var(--loa-text-muted)]">{r.id}</p>
                  </div>
                  <span className={getBadgeClasses(Number(r.status_code || r.status) < 400 ? 'mint' : 'neutral')}>
                    HTTP {r.status_code || r.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* =========================================
          MODALES
          ========================================= */}
      {directModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/35 backdrop-blur-[2px]">
          <div className="loa-popover w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--loa-border)] flex items-center justify-between">
              <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)]">Nuevo mensaje</h3>
              <button type="button" onClick={() => setDirectModal(false)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleSendDirectMessage} className="p-5 space-y-3 overflow-y-auto">
              <input required value={dmTo} onChange={(e) => setDmTo(e.target.value)} placeholder="Destino E.164 (ej. +51987654321)" className={inputCls} />
              <CustomSelect
                value={dmType}
                onChange={setDmType}
                options={[
                  { value: 'text', label: 'Texto' },
                  { value: 'template', label: 'Plantilla (Template)' },
                  { value: 'image', label: 'Imagen (URL)' },
                  { value: 'document', label: 'Documento (URL)' },
                  { value: 'video', label: 'Video (URL)' },
                  { value: 'audio', label: 'Audio (URL)' },
                ]}
              />
              {dmType === 'text' && (
                <textarea required rows={3} value={dmText} onChange={(e) => setDmText(e.target.value)} placeholder="Escribe el mensaje..." className={inputCls} />
              )}
              {dmType === 'template' && (
                <div className="grid grid-cols-2 gap-2">
                  <input required value={dmTemplateName} onChange={(e) => setDmTemplateName(e.target.value)} placeholder="nombre_plantilla" className={inputCls} />
                  <input value={dmTemplateLang} onChange={(e) => setDmTemplateLang(e.target.value)} placeholder="es" className={inputCls} />
                </div>
              )}
              {['image', 'video', 'audio', 'document'].includes(dmType) && (
                <div className="flex items-center gap-2">
                  <Paperclip size={14} className="text-[var(--loa-text-muted)] shrink-0" />
                  <input required value={dmMediaUrl} onChange={(e) => setDmMediaUrl(e.target.value)} placeholder="https://..." className={inputCls} />
                </div>
              )}
              <button type="submit" disabled={sendingDm} className={`w-full justify-center ${primaryBtn.className}`} style={primaryBtn.style}>
                {sendingDm ? 'Enviando...' : 'Enviar mensaje'}
              </button>
            </form>
          </div>
        </div>
      )}

      {connectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/35 backdrop-blur-[2px]">
          <div className="loa-popover w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--loa-border)] flex items-center justify-between">
              <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)]">Generar Connect Link</h3>
              <button type="button" onClick={() => setConnectModal(false)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateConnectLink} className="p-5 space-y-3">
              <CustomSelect
                value={clPlatform}
                onChange={setClPlatform}
                options={[
                  { value: 'whatsapp', label: 'WhatsApp' },
                  { value: 'facebook', label: 'Messenger (Facebook)' },
                  { value: 'instagram', label: 'Instagram DM' },
                  { value: 'tiktok', label: 'TikTok' },
                ]}
              />
              {clPlatform === 'whatsapp' && (
                <CustomSelect
                  value={clOnboarding}
                  onChange={setClOnboarding}
                  options={[
                    { value: 'cloud_api', label: 'Solo Cloud API' },
                    { value: 'business_app', label: 'Coexistencia WhatsApp Business App' },
                  ]}
                />
              )}
              <button type="submit" className={`w-full justify-center ${primaryBtn.className}`} style={primaryBtn.style}>Generar enlace</button>
              {clResultUrl && (
                <a href={clResultUrl} target="_blank" rel="noreferrer" className="block p-3 rounded-xl bg-[var(--loa-surface-muted)] text-[12px] font-mono break-all text-[var(--loa-accent)]">
                  {clResultUrl}
                </a>
              )}
            </form>
          </div>
        </div>
      )}

      {credModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/35 backdrop-blur-[2px]">
          <div className="loa-popover w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--loa-border)] flex items-center justify-between">
              <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)]">WhatsApp Cloud API</h3>
              <button type="button" onClick={() => setCredModal(false)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleConnectCredentials} autoComplete="off" className="p-5 space-y-3 overflow-y-auto">
              <input required value={waWabaId} onChange={(e) => setWaWabaId(e.target.value)} placeholder="WABA ID" className={inputCls} />
              <input required value={waPhoneId} onChange={(e) => setWaPhoneId(e.target.value)} placeholder="Phone Number ID" className={inputCls} />
              <input required type="password" value={waToken} onChange={(e) => setWaToken(e.target.value)} placeholder="System User Access Token" autoComplete="new-password" className={inputCls} />
              <input type="password" value={waSecret} onChange={(e) => setWaSecret(e.target.value)} placeholder="App Secret (opcional)" autoComplete="new-password" className={inputCls} />
              <input value={waPin} onChange={(e) => setWaPin(e.target.value)} placeholder="PIN 6 dígitos (opcional)" className={inputCls} />
              <button type="submit" className={`w-full justify-center ${primaryBtn.className}`} style={primaryBtn.style}>Conectar número</button>
            </form>
          </div>
        </div>
      )}

      {waProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/35 backdrop-blur-[2px]">
          <div className="loa-popover w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--loa-border)] flex items-center justify-between">
              <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)]">Perfil WhatsApp</h3>
              <button type="button" onClick={() => setWaProfileModal(null)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveWaProfile} className="p-5 space-y-3">
              <input value={waAbout} onChange={(e) => setWaAbout(e.target.value)} placeholder="Info / About (máx 139 caracteres)" className={inputCls} />
              <textarea rows={3} value={waDesc} onChange={(e) => setWaDesc(e.target.value)} placeholder="Descripción del negocio" className={inputCls} />
              <input value={waEmail} onChange={(e) => setWaEmail(e.target.value)} placeholder="Email de contacto" className={inputCls} />
              <input value={waTimezone} onChange={(e) => setWaTimezone(e.target.value)} placeholder="Zona horaria (ej. America/Lima)" className={inputCls} />
              <button type="submit" className={`w-full justify-center ${primaryBtn.className}`} style={primaryBtn.style}>Guardar perfil</button>
            </form>
          </div>
        </div>
      )}

      {tplModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/35 backdrop-blur-[2px]">
          <div className="loa-popover w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--loa-border)] flex items-center justify-between">
              <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)]">Nueva plantilla WhatsApp</h3>
              <button type="button" onClick={() => setTplModal(false)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateTemplate} className="p-5 space-y-3">
              <input required value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="nombre_en_snake_case" className={inputCls} />
              <div className="grid grid-cols-2 gap-2">
                <input value={tplLang} onChange={(e) => setTplLang(e.target.value)} placeholder="es" className={inputCls} />
                <CustomSelect value={tplCategory} onChange={setTplCategory} options={[{ value: 'UTILITY', label: 'UTILITY' }, { value: 'MARKETING', label: 'MARKETING' }, { value: 'AUTHENTICATION', label: 'AUTHENTICATION' }]} />
              </div>
              <textarea required rows={3} value={tplBody} onChange={(e) => setTplBody(e.target.value)} placeholder="Hola {{1}}, tu pedido está listo." className={inputCls} />
              <button type="submit" className={`w-full justify-center ${primaryBtn.className}`} style={primaryBtn.style}>Crear plantilla</button>
            </form>
          </div>
        </div>
      )}

      {replySocialModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/35 backdrop-blur-[2px]">
          <div className="loa-popover w-full max-w-md flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--loa-border)] flex items-center justify-between">
              <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)]">{replySocialModal.label}</h3>
              <button type="button" onClick={() => setReplySocialModal(null)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleSocialReply} className="p-5 space-y-3">
              <textarea required rows={3} value={replySocialText} onChange={(e) => setReplySocialText(e.target.value)} placeholder="Escribe tu respuesta..." className={inputCls} />
              <button type="submit" className={`w-full justify-center ${primaryBtn.className}`} style={primaryBtn.style}>Enviar</button>
            </form>
          </div>
        </div>
      )}

      {convModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/35 backdrop-blur-[2px]">
          <div className="loa-popover w-full max-w-md flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--loa-border)] flex items-center justify-between">
              <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)]">Enviar conversión CAPI</h3>
              <button type="button" onClick={() => setConvModal(false)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateConversion} className="p-5 space-y-3">
              <CustomSelect value={cvEvent} onChange={setCvEvent} options={[{ value: 'Purchase', label: 'Purchase' }, { value: 'LeadSubmitted', label: 'LeadSubmitted' }, { value: 'QualifiedLead', label: 'QualifiedLead' }, { value: 'OrderCreated', label: 'OrderCreated' }]} />
              <input value={cvConvId} onChange={(e) => setCvConvId(e.target.value)} placeholder="conversation_id (opcional)" className={inputCls} />
              <input value={cvPhone} onChange={(e) => setCvPhone(e.target.value)} placeholder="Teléfono E.164 (opcional)" className={inputCls} />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" step="0.01" value={cvValue} onChange={(e) => setCvValue(e.target.value)} placeholder="Monto" className={inputCls} />
                <CustomSelect value={cvCurrency} onChange={setCvCurrency} options={[{ value: 'PEN', label: 'PEN' }, { value: 'USD', label: 'USD' }]} />
              </div>
              <button type="submit" className={`w-full justify-center ${primaryBtn.className}`} style={primaryBtn.style}>Enviar conversión</button>
            </form>
          </div>
        </div>
      )}

      {postModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/35 backdrop-blur-[2px]">
          <div className="loa-popover w-full max-w-md flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--loa-border)] flex items-center justify-between">
              <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)]">Nueva publicación</h3>
              <button type="button" onClick={() => setPostModal(false)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleCreatePost} className="p-5 space-y-3">
              <CustomSelect value={postPublishMode} onChange={setPostPublishMode} options={[{ value: 'draft', label: 'Borrador' }, { value: 'now', label: 'Publicar ahora' }, { value: 'queue', label: 'Agregar a cola' }]} />
              <textarea required rows={3} value={postContent} onChange={(e) => setPostContent(e.target.value)} placeholder="Texto o leyenda..." className={inputCls} />
              <input value={postMediaUrl} onChange={(e) => setPostMediaUrl(e.target.value)} placeholder="URL de imagen/video (opcional)" className={inputCls} />
              <button type="submit" className={`w-full justify-center ${primaryBtn.className}`} style={primaryBtn.style}>Guardar publicación</button>
            </form>
          </div>
        </div>
      )}

      {queueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/35 backdrop-blur-[2px]">
          <div className="loa-popover w-full max-w-md flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--loa-border)] flex items-center justify-between">
              <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)]">Nueva cola de publicación</h3>
              <button type="button" onClick={() => setQueueModal(false)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateQueue} className="p-5 space-y-3">
              <input required value={queueName} onChange={(e) => setQueueName(e.target.value)} placeholder="Nombre (ej. Horario de semana)" className={inputCls} />
              <input required value={queueTz} onChange={(e) => setQueueTz(e.target.value)} placeholder="America/Lima" className={inputCls} />
              <button type="submit" className={`w-full justify-center ${primaryBtn.className}`} style={primaryBtn.style}>Crear cola</button>
            </form>
          </div>
        </div>
      )}

      {whModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/35 backdrop-blur-[2px]">
          <div className="loa-popover w-full max-w-md flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--loa-border)] flex items-center justify-between">
              <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)]">Nuevo endpoint webhook</h3>
              <button type="button" onClick={() => setWhModal(false)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateWebhook} className="p-5 space-y-3">
              <input required type="url" value={whUrl} onChange={(e) => setWhUrl(e.target.value)} placeholder="https://tu-dominio.com/api/octuvia/webhook/..." className={inputCls} />
              <input value={whDesc} onChange={(e) => setWhDesc(e.target.value)} placeholder="Etiqueta (ej. Producción)" className={inputCls} />
              <input value={whEventsInput} onChange={(e) => setWhEventsInput(e.target.value)} placeholder="message.*,account.*,whatsapp.*" className={inputCls} />
              <button type="submit" className={`w-full justify-center ${primaryBtn.className}`} style={primaryBtn.style}>Crear endpoint</button>
            </form>
          </div>
        </div>
      )}
      {/* Menú contextual de burbuja */}
      <AnimatePresence>
        {contextMenu && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.1 } }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            style={{ top: contextMenu.y, left: contextMenu.x }}
            onClick={(e) => e.stopPropagation()}
            className="loa-popover fixed z-[90] w-52 p-1.5 space-y-0.5"
          >
            {/* Reacciones rápidas */}
            <div className="flex items-center justify-between px-1.5 py-1.5 border-b border-[var(--loa-border)] mb-1">
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleReactMessage(contextMenu.msg.id, emoji)}
                  className="text-[17px] hover:scale-125 transition-transform cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                const id = contextMenu.msg.id;
                setSelectionMode(true);
                setSelectedMsgIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
                setContextMenu(null);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] cursor-pointer text-left"
            >
              <CheckSquare size={14} className="text-[var(--loa-text-secondary)]" />
              Seleccionar
            </button>

            <button
              type="button"
              onClick={() => void handleCopyMessage(contextMenu.msg)}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] cursor-pointer text-left"
            >
              <Copy size={14} className="text-[var(--loa-text-secondary)]" />
              Copiar
            </button>

            {canSend && (
              <button
                type="button"
                onClick={() => {
                  setForwardMsg(contextMenu.msg);
                  setForwardTo('');
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] cursor-pointer text-left"
              >
                <Forward size={14} className="text-[var(--loa-text-secondary)]" />
                Reenviar
              </button>
            )}

            {['image', 'document', 'video', 'audio', 'sticker'].includes(getMessageMediaInfo(contextMenu.msg).kind || '') && (
              <button
                type="button"
                onClick={() => handleDownloadMedia(contextMenu.msg)}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] cursor-pointer text-left"
              >
                <Download size={14} className="text-[var(--loa-text-secondary)]" />
                Guardar archivo
              </button>
            )}

            <button
              type="button"
              onClick={() => handleTogglePinMessage(contextMenu.msg)}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] cursor-pointer text-left"
            >
              <Pin size={14} className="text-[var(--loa-accent)] rotate-45" />
              {activeConv && pinnedByConv[activeConv.id] === contextMenu.msg.id ? 'Desfijar mensaje' : 'Fijar mensaje'}
            </button>

            <div className="my-1 border-t border-[var(--loa-border)]" />

            <button
              type="button"
              onClick={() => handleDeleteMessage(contextMenu.msg)}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] text-rose-600 hover:bg-rose-500/10 cursor-pointer text-left"
            >
              <Trash2 size={14} />
              Eliminar
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Reenviar mensaje */}
      <AnimatePresence>
        {forwardMsg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setForwardMsg(null)}
            className="fixed inset-0 z-[95] flex items-center justify-center p-3 bg-black/40 backdrop-blur-[2px]"
          >
            <motion.form
              onSubmit={handleForwardSubmit}
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="loa-popover w-full max-w-md p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[15.5px] font-semibold text-[var(--loa-text)] flex items-center gap-2">
                  <Forward size={16} />
                  Reenviar mensaje
                </h3>
                <button type="button" onClick={() => setForwardMsg(null)} className="cursor-pointer text-[var(--loa-text-muted)]">
                  <X size={18} />
                </button>
              </div>
              <div className="p-3 rounded-xl bg-[var(--loa-surface-muted)] text-[12.5px] text-[var(--loa-text)] line-clamp-3">
                {getMessageText(forwardMsg) || '[Archivo multimedia]'}
              </div>
              <input
                required
                value={forwardTo}
                onChange={(e) => setForwardTo(e.target.value)}
                placeholder="Teléfono destino (ej. 51999888777)"
                className={inputCls}
              />
              {conversations.length > 0 && (
                <div className="max-h-36 overflow-y-auto space-y-1 border border-[var(--loa-border)] rounded-xl p-1.5">
                  {conversations.slice(0, 8).map((c) => {
                    const target = c.contact_phone || c.contact_id || '';
                    if (!target) return null;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setForwardTo(target)}
                        className="w-full px-2.5 py-1.5 rounded-lg text-left text-[12.5px] hover:bg-[var(--loa-surface-hover)] flex items-center justify-between cursor-pointer"
                      >
                        <span className="truncate font-medium text-[var(--loa-text)]">
                          {c.contact_name || c.contact_phone || c.id}
                        </span>
                        <span className="text-[11px] text-[var(--loa-text-muted)] shrink-0">{target}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <button
                type="submit"
                disabled={forwarding || !forwardTo.trim()}
                className={`w-full justify-center ${primaryBtn.className}`}
                style={primaryBtn.style}
              >
                {forwarding ? <Loader2 size={15} className="animate-spin" /> : <Send size={14} />}
                Reenviar
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

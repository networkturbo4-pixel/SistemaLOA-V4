import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.js';

const router = Router();

const DEFAULT_OCTUVIA_BASE_URL = 'https://api.octuvia.com/v1';

const VIEW_PERMS = ['mensajes.ver', 'mensajes.enviar', 'mensajes.gestionar', 'api.gestionar'];
const SEND_PERMS = ['mensajes.enviar', 'mensajes.gestionar', 'api.gestionar'];
const MANAGE_PERMS = ['mensajes.gestionar', 'api.gestionar'];

const octuviaConnCache = new Map<string, { conn: any; expiresAt: number }>();

async function getOctuviaConnection(tenantId: string) {
  const cached = octuviaConnCache.get(tenantId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.conn;
  }
  const conn = await prisma.apiConnection.findFirst({
    where: {
      tenantId,
      isActive: true,
      OR: [
        { provider: { contains: 'octuvia', mode: 'insensitive' } },
        { name: { contains: 'octuvia', mode: 'insensitive' } },
        { baseUrl: { contains: 'octuvia.com', mode: 'insensitive' } },
      ],
    },
    orderBy: { updatedAt: 'desc' },
  });
  octuviaConnCache.set(tenantId, { conn, expiresAt: Date.now() + 60_000 });
  return conn;
}

function buildAuthHeader(rawKey: string): string {
  const token = rawKey.trim();
  return token.startsWith('Bearer ') ? token : `Bearer ${token}`;
}

function normalizeBaseUrl(raw?: string | null): string {
  const base = (raw || DEFAULT_OCTUVIA_BASE_URL).trim().replace(/\/+$/, '');
  return base || DEFAULT_OCTUVIA_BASE_URL;
}

function maskApiKey(key?: string | null): string {
  if (!key) return '';
  if (key.length <= 6) return '••••••';
  const prefix = key.length > 14 ? key.slice(0, 8) : key.slice(0, 3);
  return `${prefix}••••${key.slice(-4)}`;
}

async function forwardToOctuvia(
  req: AuthRequest,
  res: Response,
  method: string,
  remotePath: string,
  options?: { isBinary?: boolean },
) {
  const tenantId = req.user!.tenantId;
  const conn = await getOctuviaConnection(tenantId);

  if (!conn || !conn.apiKey) {
    res.status(400).json({
      error:
        'No hay una conexión activa de Octuvia con API Key configurada. Ve a Configuración → Conexiones API y agrega tu llave de Octuvia.',
      code: 'MISSING_OCTUVIA_CONFIG',
    });
    return;
  }

  const baseUrl = normalizeBaseUrl(conn.baseUrl);
  const url = new URL(`${baseUrl}${remotePath}`);

  // Forward query parameters (except internal cache busters)
  for (const [k, v] of Object.entries(req.query)) {
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v)) {
      v.forEach((item) => url.searchParams.append(k, String(item)));
    } else {
      url.searchParams.set(k, String(v));
    }
  }

  const headers: Record<string, string> = {
    Authorization: buildAuthHeader(conn.apiKey),
    Accept: options?.isBinary ? '*/*' : 'application/json',
  };

  const idempotencyKey = req.header('Idempotency-Key');
  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }

  let body: BodyInit | undefined;
  if (['POST', 'PATCH', 'PUT'].includes(method) && req.body !== undefined) {
    // Support JSON bodies containing base64 file uploads for /media and /profile-picture
    if (
      (remotePath === '/media' || remotePath.endsWith('/whatsapp/profile-picture')) &&
      req.body &&
      typeof req.body === 'object' &&
      typeof req.body.fileBase64 === 'string'
    ) {
      const form = new FormData();
      const base64Clean = req.body.fileBase64.includes(',')
        ? req.body.fileBase64.split(',')[1]
        : req.body.fileBase64;
      const buffer = Buffer.from(base64Clean, 'base64');
      const mimeType = typeof req.body.mimeType === 'string' ? req.body.mimeType : 'application/octet-stream';
      const filename = typeof req.body.filename === 'string' ? req.body.filename : 'archivo';
      const blob = new Blob([buffer], { type: mimeType });
      const fieldName = remotePath.endsWith('/profile-picture') ? 'file' : 'file';
      form.append(fieldName, blob, filename);
      if (typeof req.body.profile_id === 'string' && req.body.profile_id.trim()) {
        form.append('profile_id', req.body.profile_id.trim());
      }
      body = form;
    } else {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(req.body);
    }
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const response = await fetch(url.toString(), {
      method,
      headers,
      body,
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const contentType = response.headers.get('content-type') || '';
    if (options?.isBinary && response.ok && !contentType.includes('application/json')) {
      const arrayBuf = await response.arrayBuffer();
      res.setHeader('Content-Type', contentType || 'application/octet-stream');
      res.status(response.status).send(Buffer.from(arrayBuf));
      return;
    }
    if (contentType.includes('application/json')) {
      const json = await response.json().catch(() => ({}));
      res.status(response.status).json(json);
      return;
    }

    const text = await response.text().catch(() => '');
    res.status(response.status).send(text);
  } catch (err) {
    res.status(504).json({
      error:
        err instanceof Error && err.name === 'AbortError'
          ? 'Tiempo de espera agotado al conectar con Octuvia API.'
          : 'No se pudo conectar con Octuvia API. Verifica la URL base y tu conexión a internet.',
    });
  }
}

function register(
  method: 'get' | 'post' | 'patch' | 'delete',
  localPath: string,
  buildRemote: (req: Request) => string,
  perms: string[],
  options?: { isBinary?: boolean },
) {
  router[method](
    localPath,
    requireAuth,
    requirePermission(...perms),
    (req: AuthRequest, res: Response) => {
      void forwardToOctuvia(req, res, method.toUpperCase(), buildRemote(req), options);
    },
  );
}

const enc = (val: unknown) => encodeURIComponent(String(val ?? ''));

// ==========================================
// Estado de integración & Webhook receptor
// ==========================================
router.get('/status', requireAuth, requirePermission(...VIEW_PERMS), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const conn = await getOctuviaConnection(tenantId);
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { slug: true } });

  if (!conn) {
    res.json({
      configured: false,
      baseUrl: DEFAULT_OCTUVIA_BASE_URL,
      webhookUrl: tenant ? `/api/octuvia/webhook/${tenant.slug}` : '',
    });
    return;
  }

  res.json({
    configured: Boolean(conn.apiKey),
    id: conn.id,
    name: conn.name,
    provider: conn.provider,
    baseUrl: normalizeBaseUrl(conn.baseUrl),
    maskedKey: maskApiKey(conn.apiKey),
    lastStatus: conn.lastStatus,
    lastCheckAt: conn.lastCheckAt,
    webhookUrl: tenant ? `/api/octuvia/webhook/${tenant.slug}` : '',
  });
});

// Receptor público de webhooks por tenant (cada tenant tiene su slug único)
router.post('/webhook/:tenantSlug', async (req: Request & { rawBody?: string }, res: Response) => {
  const slug = String(req.params.tenantSlug);
  const tenant = await prisma.tenant.findUnique({ where: { slug }, select: { id: true } });
  if (!tenant) {
    res.status(404).json({ ok: false, error: 'Tenant no encontrado' });
    return;
  }

  const conn = await getOctuviaConnection(tenant.id);
  const secret = (conn?.webhookSecret || '').trim();
  let signatureVerified = false;

  if (!secret) {
    res.status(401).json({ ok: false, error: 'Webhook secret de Octuvia no configurado para este tenant.' });
    return;
  }

  const ts = req.header('X-Octuvia-Timestamp') || '';
  const sigHeader = req.header('X-Octuvia-Signature') || '';
  const rawBody = typeof req.rawBody === 'string' ? req.rawBody : JSON.stringify(req.body ?? {});

  if (!ts || !sigHeader) {
    res.status(401).json({ ok: false, error: 'Faltan headers de firma X-Octuvia-Timestamp o X-Octuvia-Signature' });
    return;
  }

  const tsNum = Number(ts);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - (tsNum > 1e12 ? Math.floor(tsNum / 1000) : tsNum)) > 300) {
    res.status(401).json({ ok: false, error: 'Timestamp del webhook expirado o inválido.' });
    return;
  }

  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(`${ts}.${rawBody}`)
    .digest('hex');
  const providedHex = sigHeader.startsWith('v1=') ? sigHeader.slice(3).trim() : sigHeader.trim();

  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const providedBuf = Buffer.from(providedHex, 'utf8');
  const valid =
    expectedBuf.length === providedBuf.length &&
    crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!valid) {
    res.status(401).json({ ok: false, error: 'Firma webhook inválida' });
    return;
  }
  signatureVerified = true;

  const eventType = req.body?.type || req.body?.event || 'unknown';
  console.log(`[OCTUVIA WEBHOOK] tenant=${slug} event=${eventType} verified=${signatureVerified}`);
  res.status(200).json({ ok: true, received: true, event: eventType, signatureVerified });
});

// ==========================================
// 1. Accounts (13 endpoints)
// ==========================================
register('get', '/accounts', () => '/accounts', VIEW_PERMS);
register('post', '/accounts/whatsapp/credentials', () => '/accounts/whatsapp/credentials', MANAGE_PERMS);
register('get', '/accounts/:accountId', (req) => `/accounts/${enc(req.params.accountId)}`, VIEW_PERMS);
register('post', '/accounts/:accountId/reconnect', (req) => `/accounts/${enc(req.params.accountId)}/reconnect`, MANAGE_PERMS);
register('get', '/accounts/:accountId/flows', (req) => `/accounts/${enc(req.params.accountId)}/flows`, VIEW_PERMS);
register('get', '/accounts/:accountId/templates', (req) => `/accounts/${enc(req.params.accountId)}/templates`, VIEW_PERMS);
register('post', '/accounts/:accountId/templates', (req) => `/accounts/${enc(req.params.accountId)}/templates`, MANAGE_PERMS);
register('get', '/accounts/:accountId/templates/:templateId', (req) => `/accounts/${enc(req.params.accountId)}/templates/${enc(req.params.templateId)}`, VIEW_PERMS);
register('delete', '/accounts/:accountId/templates/:templateId', (req) => `/accounts/${enc(req.params.accountId)}/templates/${enc(req.params.templateId)}`, MANAGE_PERMS);
register('get', '/accounts/:accountId/whatsapp/settings', (req) => `/accounts/${enc(req.params.accountId)}/whatsapp/settings`, VIEW_PERMS);
register('post', '/accounts/:accountId/whatsapp/profile', (req) => `/accounts/${enc(req.params.accountId)}/whatsapp/profile`, MANAGE_PERMS);
register('post', '/accounts/:accountId/whatsapp/profile-picture', (req) => `/accounts/${enc(req.params.accountId)}/whatsapp/profile-picture`, MANAGE_PERMS);
register('post', '/accounts/:accountId/whatsapp/timezone', (req) => `/accounts/${enc(req.params.accountId)}/whatsapp/timezone`, MANAGE_PERMS);

// ==========================================
// 2. Platforms & Connect Links (4 endpoints)
// ==========================================
register('get', '/platforms', () => '/platforms', VIEW_PERMS);
register('get', '/platforms/:slug', (req) => `/platforms/${enc(req.params.slug)}`, VIEW_PERMS);
register('post', '/connect-links', () => '/connect-links', MANAGE_PERMS);
register('get', '/connect-links/:connectLinkId', (req) => `/connect-links/${enc(req.params.connectLinkId)}`, VIEW_PERMS);

// ==========================================
// 3. Conversations (8 endpoints)
// ==========================================
register('get', '/conversations', () => '/conversations', VIEW_PERMS);
register('get', '/conversations/:conversationId', (req) => `/conversations/${enc(req.params.conversationId)}`, VIEW_PERMS);
register('patch', '/conversations/:conversationId', (req) => `/conversations/${enc(req.params.conversationId)}`, SEND_PERMS);
register('get', '/conversations/:conversationId/attributions', (req) => `/conversations/${enc(req.params.conversationId)}/attributions`, VIEW_PERMS);
register('get', '/conversations/:conversationId/messages', (req) => `/conversations/${enc(req.params.conversationId)}/messages`, VIEW_PERMS);
register('post', '/conversations/:conversationId/messages', (req) => `/conversations/${enc(req.params.conversationId)}/messages`, SEND_PERMS);
register('post', '/conversations/:conversationId/read', (req) => `/conversations/${enc(req.params.conversationId)}/read`, SEND_PERMS);
register('post', '/conversations/:conversationId/typing', (req) => `/conversations/${enc(req.params.conversationId)}/typing`, SEND_PERMS);

// ==========================================
// 4. Messages & Media (5 endpoints)
// ==========================================
register('post', '/messages', () => '/messages', SEND_PERMS);
register('post', '/messages/:messageId/reactions', (req) => `/messages/${enc(req.params.messageId)}/reactions`, SEND_PERMS);
register('delete', '/messages/:messageId/reactions', (req) => `/messages/${enc(req.params.messageId)}/reactions`, SEND_PERMS);
register('post', '/media', () => '/media', SEND_PERMS);
register('get', '/media/:mediaId', (req) => `/media/${enc(req.params.mediaId)}`, VIEW_PERMS, { isBinary: true });

// ==========================================
// 5. Conversions (3 endpoints)
// ==========================================
register('get', '/conversions', () => '/conversions', VIEW_PERMS);
register('post', '/conversions', () => '/conversions', SEND_PERMS);
register('get', '/conversions/:conversionId', (req) => `/conversions/${enc(req.params.conversionId)}`, VIEW_PERMS);

// ==========================================
// 6. Comments (13 endpoints)
// ==========================================
register('get', '/comments', () => '/comments', VIEW_PERMS);
register('get', '/comments/posts', () => '/comments/posts', VIEW_PERMS);
register('get', '/comments/posts/:postId', (req) => `/comments/posts/${enc(req.params.postId)}`, VIEW_PERMS);
register('get', '/comments/posts/:postId/comments', (req) => `/comments/posts/${enc(req.params.postId)}/comments`, VIEW_PERMS);
register('get', '/comments/:commentId', (req) => `/comments/${enc(req.params.commentId)}`, VIEW_PERMS);
register('delete', '/comments/:commentId', (req) => `/comments/${enc(req.params.commentId)}`, MANAGE_PERMS);
register('get', '/comments/:commentId/replies', (req) => `/comments/${enc(req.params.commentId)}/replies`, VIEW_PERMS);
register('post', '/comments/:commentId/replies', (req) => `/comments/${enc(req.params.commentId)}/replies`, SEND_PERMS);
register('post', '/comments/:commentId/private-reply', (req) => `/comments/${enc(req.params.commentId)}/private-reply`, SEND_PERMS);
register('post', '/comments/:commentId/hide', (req) => `/comments/${enc(req.params.commentId)}/hide`, MANAGE_PERMS);
register('post', '/comments/:commentId/unhide', (req) => `/comments/${enc(req.params.commentId)}/unhide`, MANAGE_PERMS);
register('post', '/comments/:commentId/like', (req) => `/comments/${enc(req.params.commentId)}/like`, SEND_PERMS);
register('post', '/comments/:commentId/unlike', (req) => `/comments/${enc(req.params.commentId)}/unlike`, SEND_PERMS);

// ==========================================
// 7. Mentions (3 endpoints)
// ==========================================
register('get', '/mentions', () => '/mentions', VIEW_PERMS);
register('get', '/mentions/:mentionId', (req) => `/mentions/${enc(req.params.mentionId)}`, VIEW_PERMS);
register('post', '/mentions/:mentionId/replies', (req) => `/mentions/${enc(req.params.mentionId)}/replies`, SEND_PERMS);

// ==========================================
// 8. Leads (5 endpoints)
// ==========================================
register('get', '/leads', () => '/leads', VIEW_PERMS);
register('get', '/leads/forms', () => '/leads/forms', VIEW_PERMS);
register('get', '/leads/forms/:formId', (req) => `/leads/forms/${enc(req.params.formId)}`, VIEW_PERMS);
register('get', '/leads/forms/:formId/leads', (req) => `/leads/forms/${enc(req.params.formId)}/leads`, VIEW_PERMS);
register('get', '/leads/:leadId', (req) => `/leads/${enc(req.params.leadId)}`, VIEW_PERMS);

// ==========================================
// 9. Posts, Queues & Post Jobs (22 endpoints)
// ==========================================
register('get', '/posts', () => '/posts', VIEW_PERMS);
register('post', '/posts', () => '/posts', MANAGE_PERMS);
register('post', '/posts/validations', () => '/posts/validations', VIEW_PERMS);
register('get', '/posts/:postId', (req) => `/posts/${enc(req.params.postId)}`, VIEW_PERMS);
register('patch', '/posts/:postId', (req) => `/posts/${enc(req.params.postId)}`, MANAGE_PERMS);
register('delete', '/posts/:postId', (req) => `/posts/${enc(req.params.postId)}`, MANAGE_PERMS);
register('post', '/posts/:postId/retry', (req) => `/posts/${enc(req.params.postId)}/retry`, MANAGE_PERMS);
register('post', '/posts/:postId/reviews', (req) => `/posts/${enc(req.params.postId)}/reviews`, MANAGE_PERMS);
register('post', '/posts/:postId/unpublish', (req) => `/posts/${enc(req.params.postId)}/unpublish`, MANAGE_PERMS);
register('post', '/posts/:postId/pin', (req) => `/posts/${enc(req.params.postId)}/pin`, MANAGE_PERMS);
register('delete', '/posts/:postId/pin', (req) => `/posts/${enc(req.params.postId)}/pin`, MANAGE_PERMS);
register('patch', '/posts/:postId/comment-settings', (req) => `/posts/${enc(req.params.postId)}/comment-settings`, MANAGE_PERMS);
register('patch', '/posts/:postId/recycling', (req) => `/posts/${enc(req.params.postId)}/recycling`, MANAGE_PERMS);
register('delete', '/posts/:postId/recycling', (req) => `/posts/${enc(req.params.postId)}/recycling`, MANAGE_PERMS);

register('get', '/queues', () => '/queues', VIEW_PERMS);
register('post', '/queues', () => '/queues', MANAGE_PERMS);
register('get', '/queues/:queueId', (req) => `/queues/${enc(req.params.queueId)}`, VIEW_PERMS);
register('patch', '/queues/:queueId', (req) => `/queues/${enc(req.params.queueId)}`, MANAGE_PERMS);
register('delete', '/queues/:queueId', (req) => `/queues/${enc(req.params.queueId)}`, MANAGE_PERMS);

register('post', '/post-jobs', () => '/post-jobs', MANAGE_PERMS);
register('post', '/post-jobs/validations', () => '/post-jobs/validations', VIEW_PERMS);
register('get', '/jobs/:jobId', (req) => `/jobs/${enc(req.params.jobId)}`, VIEW_PERMS);

// ==========================================
// 10. Webhooks, Events & Deliveries (14 endpoints)
// ==========================================
register('get', '/webhook-endpoints', () => '/webhook-endpoints', MANAGE_PERMS);
register('post', '/webhook-endpoints', () => '/webhook-endpoints', MANAGE_PERMS);
register('get', '/webhook-endpoints/:id', (req) => `/webhook-endpoints/${enc(req.params.id)}`, MANAGE_PERMS);
register('patch', '/webhook-endpoints/:id', (req) => `/webhook-endpoints/${enc(req.params.id)}`, MANAGE_PERMS);
register('delete', '/webhook-endpoints/:id', (req) => `/webhook-endpoints/${enc(req.params.id)}`, MANAGE_PERMS);
register('get', '/webhook-endpoints/:id/deliveries', (req) => `/webhook-endpoints/${enc(req.params.id)}/deliveries`, MANAGE_PERMS);
register('post', '/webhook-endpoints/:id/rotate-secret', (req) => `/webhook-endpoints/${enc(req.params.id)}/rotate-secret`, MANAGE_PERMS);
register('post', '/webhook-endpoints/:id/test', (req) => `/webhook-endpoints/${enc(req.params.id)}/test`, MANAGE_PERMS);

register('get', '/events', () => '/events', MANAGE_PERMS);
register('get', '/events/:id', (req) => `/events/${enc(req.params.id)}`, MANAGE_PERMS);
register('get', '/events/:id/deliveries', (req) => `/events/${enc(req.params.id)}/deliveries`, MANAGE_PERMS);

register('get', '/webhook-deliveries/:id', (req) => `/webhook-deliveries/${enc(req.params.id)}`, MANAGE_PERMS);
register('post', '/webhook-deliveries/:id/retry', (req) => `/webhook-deliveries/${enc(req.params.id)}/retry`, MANAGE_PERMS);
register('post', '/webhook-deliveries/:id/redeliveries', (req) => `/webhook-deliveries/${enc(req.params.id)}/redeliveries`, MANAGE_PERMS);

// ==========================================
// 11. Diagnostics (3 endpoints)
// ==========================================
register('get', '/diagnostics/requests', () => '/diagnostics/requests', MANAGE_PERMS);
register('get', '/diagnostics/requests/:requestId', (req) => `/diagnostics/requests/${enc(req.params.requestId)}`, MANAGE_PERMS);
register('get', '/diagnostics/messages/:messageId/trace', (req) => `/diagnostics/messages/${enc(req.params.messageId)}/trace`, MANAGE_PERMS);

export default router;

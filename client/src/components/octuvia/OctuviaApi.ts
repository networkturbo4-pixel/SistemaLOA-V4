import { apiRequest } from '../../lib/api';

export interface OctuviaStatus {
  configured: boolean;
  id?: string;
  name?: string;
  provider?: string;
  baseUrl: string;
  maskedKey?: string;
  lastStatus?: string;
  lastCheckAt?: string | null;
  webhookUrl: string;
}

export interface OctuviaAccount {
  id: string;
  platform?: string;
  channel?: string;
  name?: string;
  display_name?: string;
  phone_number?: string;
  username?: string;
  status?: string;
  waba_id?: string;
  phone_number_id?: string;
  quality_rating?: string;
  created_at?: string;
  [key: string]: any;
}

export interface OctuviaConversation {
  id: string;
  account_id?: string;
  platform?: string;
  status?: string;
  contact_id?: string;
  contact_name?: string;
  contact_phone?: string;
  contact_username?: string;
  last_message_preview?: string;
  last_message_at?: string;
  unread_count?: number;
  window_expires_at?: string;
  window_open?: boolean;
  updated_at?: string;
  [key: string]: any;
}

export interface OctuviaMessage {
  id: string;
  conversation_id?: string;
  direction?: 'inbound' | 'outbound' | string;
  type?: string;
  text?: string | { body?: string };
  body?: string;
  content?: string;
  status?: string;
  media_url?: string;
  created_at?: string;
  reactions?: any[];
  [key: string]: any;
}

export function extractList<T = any>(res: any): T[] {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  if (Array.isArray(res.items)) return res.items;
  if (Array.isArray(res.results)) return res.results;
  if (Array.isArray(res.accounts)) return res.accounts;
  if (Array.isArray(res.conversations)) return res.conversations;
  if (Array.isArray(res.messages)) return res.messages;
  if (Array.isArray(res.templates)) return res.templates;
  if (Array.isArray(res.flows)) return res.flows;
  if (Array.isArray(res.platforms)) return res.platforms;
  if (Array.isArray(res.comments)) return res.comments;
  if (Array.isArray(res.mentions)) return res.mentions;
  if (Array.isArray(res.leads)) return res.leads;
  if (Array.isArray(res.forms)) return res.forms;
  if (Array.isArray(res.conversions)) return res.conversions;
  if (Array.isArray(res.posts)) return res.posts;
  if (Array.isArray(res.queues)) return res.queues;
  if (Array.isArray(res.endpoints)) return res.endpoints;
  if (Array.isArray(res.events)) return res.events;
  if (Array.isArray(res.deliveries)) return res.deliveries;
  if (Array.isArray(res.requests)) return res.requests;
  return [];
}

function buildQuery(params?: Record<string, string | number | boolean | undefined | null>) {
  if (!params) return '';
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    qs.set(k, String(v));
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export const octuviaApi = {
  // Status
  status: () => apiRequest<OctuviaStatus>('/octuvia/status'),

  // Accounts & WhatsApp Settings
  listAccounts: (params?: { platform?: string; status?: string; limit?: number; cursor?: string }) =>
    apiRequest<any>(`/octuvia/accounts${buildQuery(params)}`),
  getAccount: (accountId: string) => apiRequest<any>(`/octuvia/accounts/${encodeURIComponent(accountId)}`),
  connectWhatsappCredentials: (body: {
    waba_id: string;
    phone_number_id: string;
    access_token: string;
    app_secret?: string;
    pin?: string;
    display_name?: string;
  }) =>
    apiRequest<any>('/octuvia/accounts/whatsapp/credentials', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  reconnectAccount: (accountId: string) =>
    apiRequest<any>(`/octuvia/accounts/${encodeURIComponent(accountId)}/reconnect`, { method: 'POST' }),
  getWhatsappSettings: (accountId: string) =>
    apiRequest<any>(`/octuvia/accounts/${encodeURIComponent(accountId)}/whatsapp/settings`),
  updateWhatsappProfile: (accountId: string, body: Record<string, any>) =>
    apiRequest<any>(`/octuvia/accounts/${encodeURIComponent(accountId)}/whatsapp/profile`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateWhatsappProfilePicture: (accountId: string, body: { fileBase64: string; mimeType: string; filename: string }) =>
    apiRequest<any>(`/octuvia/accounts/${encodeURIComponent(accountId)}/whatsapp/profile-picture`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateWhatsappTimezone: (accountId: string, timezone: string) =>
    apiRequest<any>(`/octuvia/accounts/${encodeURIComponent(accountId)}/whatsapp/timezone`, {
      method: 'POST',
      body: JSON.stringify({ timezone }),
    }),

  // Templates & Flows
  listTemplates: (accountId: string, params?: Record<string, any>) =>
    apiRequest<any>(`/octuvia/accounts/${encodeURIComponent(accountId)}/templates${buildQuery(params)}`),
  createTemplate: (accountId: string, body: Record<string, any>) =>
    apiRequest<any>(`/octuvia/accounts/${encodeURIComponent(accountId)}/templates`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getTemplate: (accountId: string, templateId: string) =>
    apiRequest<any>(`/octuvia/accounts/${encodeURIComponent(accountId)}/templates/${encodeURIComponent(templateId)}`),
  deleteTemplate: (accountId: string, templateId: string) =>
    apiRequest<any>(`/octuvia/accounts/${encodeURIComponent(accountId)}/templates/${encodeURIComponent(templateId)}`, {
      method: 'DELETE',
    }),
  listFlows: (accountId: string) =>
    apiRequest<any>(`/octuvia/accounts/${encodeURIComponent(accountId)}/flows`),

  // Platforms & Connect Links
  listPlatforms: () => apiRequest<any>('/octuvia/platforms'),
  getPlatform: (slug: string) => apiRequest<any>(`/octuvia/platforms/${encodeURIComponent(slug)}`),
  createConnectLink: (body: { platform: string; return_url?: string; onboarding?: string; profile_id?: string }) =>
    apiRequest<any>('/octuvia/connect-links', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getConnectLink: (id: string) => apiRequest<any>(`/octuvia/connect-links/${encodeURIComponent(id)}`),

  // Conversations
  listConversations: (params?: { account_id?: string; status?: string; contact_id?: string; limit?: number; cursor?: string }) =>
    apiRequest<any>(`/octuvia/conversations${buildQuery(params)}`),
  getConversation: (id: string) => apiRequest<any>(`/octuvia/conversations/${encodeURIComponent(id)}`),
  patchConversation: (id: string, body: { status?: 'open' | 'closed'; metadata?: Record<string, any> }) =>
    apiRequest<any>(`/octuvia/conversations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  listConversationMessages: (id: string, params?: { limit?: number; cursor?: string }) =>
    apiRequest<any>(`/octuvia/conversations/${encodeURIComponent(id)}/messages${buildQuery(params)}`),
  sendConversationTemplate: (id: string, body: Record<string, any>) =>
    apiRequest<any>(`/octuvia/conversations/${encodeURIComponent(id)}/messages`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  markConversationRead: (id: string) =>
    apiRequest<any>(`/octuvia/conversations/${encodeURIComponent(id)}/read`, { method: 'POST' }),
  sendTypingIndicator: (id: string) =>
    apiRequest<any>(`/octuvia/conversations/${encodeURIComponent(id)}/typing`, { method: 'POST' }),
  getConversationAttributions: (id: string) =>
    apiRequest<any>(`/octuvia/conversations/${encodeURIComponent(id)}/attributions`),

  // Messages & Media
  sendMessage: (body: Record<string, any>) =>
    apiRequest<any>('/octuvia/messages', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  reactToMessage: (messageId: string, emoji: string) =>
    apiRequest<any>(`/octuvia/messages/${encodeURIComponent(messageId)}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    }),
  removeReaction: (messageId: string) =>
    apiRequest<any>(`/octuvia/messages/${encodeURIComponent(messageId)}/reactions`, {
      method: 'DELETE',
    }),
  uploadMedia: (body: { fileBase64: string; mimeType: string; filename: string; profile_id?: string }) =>
    apiRequest<any>('/octuvia/media', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getMedia: (mediaId: string) => apiRequest<any>(`/octuvia/media/${encodeURIComponent(mediaId)}`),

  // Conversions
  listConversions: (params?: Record<string, any>) =>
    apiRequest<any>(`/octuvia/conversions${buildQuery(params)}`),
  createConversion: (body: Record<string, any>) =>
    apiRequest<any>('/octuvia/conversions', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getConversion: (id: string) => apiRequest<any>(`/octuvia/conversions/${encodeURIComponent(id)}`),

  // Comments
  listComments: (params?: Record<string, any>) =>
    apiRequest<any>(`/octuvia/comments${buildQuery(params)}`),
  listCommentPosts: (params?: Record<string, any>) =>
    apiRequest<any>(`/octuvia/comments/posts${buildQuery(params)}`),
  listPostComments: (postId: string) =>
    apiRequest<any>(`/octuvia/comments/posts/${encodeURIComponent(postId)}/comments`),
  replyComment: (commentId: string, text: string) =>
    apiRequest<any>(`/octuvia/comments/${encodeURIComponent(commentId)}/replies`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  privateReplyComment: (commentId: string, text: string) =>
    apiRequest<any>(`/octuvia/comments/${encodeURIComponent(commentId)}/private-reply`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  hideComment: (commentId: string) =>
    apiRequest<any>(`/octuvia/comments/${encodeURIComponent(commentId)}/hide`, { method: 'POST' }),
  unhideComment: (commentId: string) =>
    apiRequest<any>(`/octuvia/comments/${encodeURIComponent(commentId)}/unhide`, { method: 'POST' }),
  likeComment: (commentId: string) =>
    apiRequest<any>(`/octuvia/comments/${encodeURIComponent(commentId)}/like`, { method: 'POST' }),
  unlikeComment: (commentId: string) =>
    apiRequest<any>(`/octuvia/comments/${encodeURIComponent(commentId)}/unlike`, { method: 'POST' }),
  deleteComment: (commentId: string) =>
    apiRequest<any>(`/octuvia/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE' }),

  // Mentions
  listMentions: (params?: Record<string, any>) =>
    apiRequest<any>(`/octuvia/mentions${buildQuery(params)}`),
  replyMention: (mentionId: string, text: string) =>
    apiRequest<any>(`/octuvia/mentions/${encodeURIComponent(mentionId)}/replies`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  // Leads
  listLeads: (params?: Record<string, any>) =>
    apiRequest<any>(`/octuvia/leads${buildQuery(params)}`),
  listLeadForms: (params?: Record<string, any>) =>
    apiRequest<any>(`/octuvia/leads/forms${buildQuery(params)}`),
  listFormLeads: (formId: string) =>
    apiRequest<any>(`/octuvia/leads/forms/${encodeURIComponent(formId)}/leads`),

  // Posts, Queues & Jobs
  listPosts: (params?: Record<string, any>) =>
    apiRequest<any>(`/octuvia/posts${buildQuery(params)}`),
  validatePost: (body: Record<string, any>) =>
    apiRequest<any>('/octuvia/posts/validations', { method: 'POST', body: JSON.stringify(body) }),
  createPost: (body: Record<string, any>) =>
    apiRequest<any>('/octuvia/posts', { method: 'POST', body: JSON.stringify(body) }),
  deletePost: (postId: string) =>
    apiRequest<any>(`/octuvia/posts/${encodeURIComponent(postId)}`, { method: 'DELETE' }),
  retryPost: (postId: string) =>
    apiRequest<any>(`/octuvia/posts/${encodeURIComponent(postId)}/retry`, { method: 'POST' }),
  reviewPost: (postId: string, body: Record<string, any>) =>
    apiRequest<any>(`/octuvia/posts/${encodeURIComponent(postId)}/reviews`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  unpublishPost: (postId: string) =>
    apiRequest<any>(`/octuvia/posts/${encodeURIComponent(postId)}/unpublish`, { method: 'POST' }),
  pinPost: (postId: string) =>
    apiRequest<any>(`/octuvia/posts/${encodeURIComponent(postId)}/pin`, { method: 'POST' }),
  unpinPost: (postId: string) =>
    apiRequest<any>(`/octuvia/posts/${encodeURIComponent(postId)}/pin`, { method: 'DELETE' }),
  listQueues: () => apiRequest<any>('/octuvia/queues'),
  createQueue: (body: Record<string, any>) =>
    apiRequest<any>('/octuvia/queues', { method: 'POST', body: JSON.stringify(body) }),
  deleteQueue: (queueId: string) =>
    apiRequest<any>(`/octuvia/queues/${encodeURIComponent(queueId)}`, { method: 'DELETE' }),
  validatePostJobCsv: (body: Record<string, any>) =>
    apiRequest<any>('/octuvia/post-jobs/validations', { method: 'POST', body: JSON.stringify(body) }),
  createPostJob: (body: Record<string, any>) =>
    apiRequest<any>('/octuvia/post-jobs', { method: 'POST', body: JSON.stringify(body) }),
  getJob: (jobId: string) => apiRequest<any>(`/octuvia/jobs/${encodeURIComponent(jobId)}`),

  // Webhooks, Events & Deliveries
  listWebhookEndpoints: () => apiRequest<any>('/octuvia/webhook-endpoints'),
  createWebhookEndpoint: (body: Record<string, any>) =>
    apiRequest<any>('/octuvia/webhook-endpoints', { method: 'POST', body: JSON.stringify(body) }),
  patchWebhookEndpoint: (id: string, body: Record<string, any>) =>
    apiRequest<any>(`/octuvia/webhook-endpoints/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteWebhookEndpoint: (id: string) =>
    apiRequest<any>(`/octuvia/webhook-endpoints/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  rotateWebhookSecret: (id: string) =>
    apiRequest<any>(`/octuvia/webhook-endpoints/${encodeURIComponent(id)}/rotate-secret`, { method: 'POST' }),
  testWebhookEndpoint: (id: string) =>
    apiRequest<any>(`/octuvia/webhook-endpoints/${encodeURIComponent(id)}/test`, { method: 'POST' }),
  listEvents: (params?: Record<string, any>) =>
    apiRequest<any>(`/octuvia/events${buildQuery(params)}`),
  listEventDeliveries: (eventId: string) =>
    apiRequest<any>(`/octuvia/events/${encodeURIComponent(eventId)}/deliveries`),
  retryDelivery: (deliveryId: string) =>
    apiRequest<any>(`/octuvia/webhook-deliveries/${encodeURIComponent(deliveryId)}/retry`, { method: 'POST' }),
  redeliverDelivery: (deliveryId: string) =>
    apiRequest<any>(`/octuvia/webhook-deliveries/${encodeURIComponent(deliveryId)}/redeliveries`, { method: 'POST' }),

  // Diagnostics
  listDiagnosticRequests: (params?: Record<string, any>) =>
    apiRequest<any>(`/octuvia/diagnostics/requests${buildQuery(params)}`),
  getDiagnosticRequest: (requestId: string) =>
    apiRequest<any>(`/octuvia/diagnostics/requests/${encodeURIComponent(requestId)}`),
  getMessageTrace: (messageId: string) =>
    apiRequest<any>(`/octuvia/diagnostics/messages/${encodeURIComponent(messageId)}/trace`),
};

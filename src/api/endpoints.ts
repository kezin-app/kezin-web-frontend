import { request } from './client';
import type {
  AppConfig,
  Category,
  City,
  District,
  DocumentVersion,
  EventDetail,
  FeedItem,
  LegalDocument,
  Me,
  MyParticipation,
  NotificationItem,
  OwnProfile,
  Page,
  PlanItem,
  PrivateLinkPreview,
  PrivateLinkRedeem,
  SmsCodeResponse,
  Tokens,
  VerifyResponse,
} from './types';

const DEVICE = { platform: 'web' as const, device_label: deviceLabel() };

function deviceLabel(): string | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Linux/.test(ua) ? 'Linux' : '';
  return `${browser}${os ? ` · ${os}` : ''} (web)`.slice(0, 128);
}

export const api = {
  // ----- App config & catalogs -----
  appConfig: () => request<AppConfig>('/v1/app-config', { auth: false }),
  cities: () => request<Page<City>>('/v1/catalogs/cities', { query: { limit: 100 }, auth: false }),
  districts: (cityId: string) =>
    request<Page<District>>(`/v1/catalogs/cities/${cityId}/districts`, { query: { limit: 100 }, auth: false }),
  categories: (cityId?: string) =>
    request<Page<Category>>('/v1/catalogs/categories', { query: { limit: 100, city_id: cityId }, auth: false }),

  // ----- Feed & events -----
  feed: (params: {
    city_id?: string;
    district_id?: string;
    category_ids?: string[];
    page_number?: number;
    limit?: number;
    sorting_method?: 'asc' | 'desc';
    sort_key?: string;
  }) => request<Page<FeedItem>>('/v1/feed', { query: params }),
  event: (eventId: string) => request<EventDetail>(`/v1/events/${encodeURIComponent(eventId)}`),
  saveEvent: (eventId: string) => request<unknown>(`/v1/events/${eventId}/saved`, { method: 'PUT' }),
  unsaveEvent: (eventId: string) => request<unknown>(`/v1/events/${eventId}/saved`, { method: 'DELETE' }),

  // ----- Participation -----
  myParticipation: (eventId: string) => request<MyParticipation>(`/v1/events/${eventId}/participation`),
  join: (eventId: string) =>
    request<MyParticipation>(`/v1/events/${eventId}/participation/join`, { method: 'POST' }),
  joinWaitlist: (eventId: string) =>
    request<MyParticipation>(`/v1/events/${eventId}/participation/waitlist`, { method: 'POST' }),
  acknowledgeRisk: (documents: DocumentVersion[]) =>
    request<unknown>('/v1/users/me/acknowledgments', {
      method: 'POST',
      body: { type: 'participant', accepted: true, documents },
    }),

  // ----- Private links -----
  previewPrivateLink: (token: string) =>
    request<PrivateLinkPreview>('/v1/private-links/preview', { method: 'POST', body: { token }, auth: false }),
  redeemPrivateLink: (token: string) =>
    request<PrivateLinkRedeem>('/v1/private-links/redeem', { method: 'POST', body: { token } }),

  // ----- Auth -----
  requestSmsCode: (phone: string) =>
    request<SmsCodeResponse>('/v1/auth/sms-code', { method: 'POST', body: { phone }, auth: false }),
  verifySmsCode: (otpRequestId: string, code: string) =>
    request<VerifyResponse>('/v1/auth/sms-code/verify', {
      method: 'POST',
      body: { otp_request_id: otpRequestId, code, device: DEVICE },
      auth: false,
    }),
  register: (body: {
    registration_token: string;
    consents: { c1_granted: boolean; c5_granted: boolean; documents: DocumentVersion[] };
    date_of_birth: string;
    display_name: string;
    interest_ids: string[];
    city_id: string;
  }) =>
    request<{ user_id: string; tokens: Tokens }>('/v1/users/registration', {
      method: 'POST',
      body: { ...body, device: DEVICE },
      auth: false,
    }),
  signOut: (scope: 'this_device' | 'all_devices' = 'this_device') =>
    request<unknown>('/v1/auth/sign-out', { method: 'POST', body: { scope } }),
  legalDocuments: (language: string, documentType?: string) =>
    request<Page<LegalDocument>>('/v1/legal-documents', {
      query: { language, document_type: documentType, limit: 50 },
      auth: false,
    }),
  legalDocument: (documentId: string) =>
    request<LegalDocument & { summary: string; body: string; operator?: { name: string; contact_email: string } }>(
      `/v1/legal-documents/${documentId}`,
      { auth: false },
    ),

  // ----- Signed-in reading -----
  me: () => request<Me>('/v1/users/me'),
  ownProfile: () => request<OwnProfile>('/v1/users/me/profile'),
  plans: (section: 'upcoming' | 'past', page = 1) =>
    request<Page<PlanItem>>('/v1/plans', { query: { section, page_number: page, limit: 50 } }),
  plansBadge: () => request<{ unread_chat_messages: number }>('/v1/plans/badge'),
  notifications: (page = 1) =>
    request<Page<NotificationItem>>('/v1/notifications', { query: { page_number: page, limit: 50 } }),
  unreadCount: () => request<{ unread_count: number }>('/v1/notifications/unread-count'),
  markAllRead: () => request<{ unread_count: number }>('/v1/notifications/read-all', { method: 'POST' }),
  markRead: (id: string) =>
    request<{ unread_count: number }>(`/v1/notifications/${id}/read`, { method: 'POST' }),
};

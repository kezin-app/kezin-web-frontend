// One function per backend endpoint the website uses (kezin-back/docs/api/openapi.yaml).
import { api } from './client';
import { config } from '../lib/config';
import type {
  AnalyticsName,
  AppConfig,
  DocumentRef,
  GuestComplaint,
  LegalDoc,
  LegalDocItem,
  RegistrationBody,
  ReportCategory,
  Tokens,
  Category,
  City,
  District,
  EventCard,
  EventPage,
  JoinResult,
  Me,
  NotificationItem,
  OwnProfile,
  Page,
  PlanItem,
  PrivatePreview,
  PrivateRedeem,
  SmsCodeRequested,
  SmsVerifyResult,
} from './types';

// ---- catalogs ----
export const getCities = () => api<Page<City>>('GET', '/v1/catalogs/cities', { query: { limit: 100 } });
export const getCategories = (cityId?: string) =>
  api<Page<Category>>('GET', '/v1/catalogs/categories', { query: { city_id: cityId, limit: 100 } });
export const getDistricts = (cityId: string) =>
  api<Page<District>>('GET', `/v1/catalogs/cities/${cityId}/districts`, { query: { limit: 100 } });

// ---- feed ----
export interface FeedParams {
  cityId: string;
  categoryId?: string;
  districtId?: string;
  page?: number;
  /** Guests and category pages: one list for everyone, ordered by start time (BRQ-12 R6). */
  personalized: boolean;
}
export const getFeed = (p: FeedParams) =>
  api<Page<EventCard>>('GET', '/v1/feed', {
    query: {
      city_id: p.cityId,
      category_ids: p.categoryId ? [p.categoryId] : undefined,
      district_id: p.districtId,
      page_number: p.page ?? 1,
      limit: config.pageSize,
      mode: p.personalized ? 'personalized' : 'non_personalized',
    },
    auth: p.personalized,
  });

// ---- events ----
export const getEvent = (eventId: string) => api<EventPage>('GET', `/v1/events/${eventId}`);
export const joinEvent = (eventId: string) => api<JoinResult>('POST', `/v1/events/${eventId}/participation/join`);
export const joinWaitlist = (eventId: string) => api<unknown>('POST', `/v1/events/${eventId}/participation/waitlist`);

export const setSaved = (eventId: string, saved: boolean) => api<unknown>(saved ? 'PUT' : 'DELETE', `/v1/events/${eventId}/saved`);

// ---- private links ----
export const previewPrivateLink = (token: string) =>
  api<PrivatePreview>('POST', '/v1/private-links/preview', { body: { token }, auth: false });
export const redeemPrivateLink = (token: string) => api<PrivateRedeem>('POST', '/v1/private-links/redeem', { body: { token } });

// ---- signed-in read views ----
export const getMe = () => api<Me>('GET', '/v1/users/me');
export const getOwnProfile = () => api<OwnProfile>('GET', '/v1/users/me/profile');
export const getPlans = (section: 'upcoming' | 'past', page = 1) =>
  api<Page<PlanItem>>('GET', '/v1/plans', { query: { section, page_number: page, limit: config.pageSize } });
export const getPlansBadge = () => api<{ unread_chat_messages: number }>('GET', '/v1/plans/badge');
export const getNotifications = (page = 1) =>
  api<Page<NotificationItem>>('GET', '/v1/notifications', { query: { page_number: page, limit: config.pageSize } });
export const getUnreadCount = () => api<{ unread_count: number }>('GET', '/v1/notifications/unread-count');
export const markAllRead = () => api<{ unread_count: number }>('POST', '/v1/notifications/read-all');
export const markRead = (id: string) => api<{ unread_count: number }>('POST', `/v1/notifications/${id}/read`);

// ---- auth (SMS) ----
export const requestSmsCode = (phone: string) =>
  api<SmsCodeRequested>('POST', '/v1/auth/sms-code', { body: { phone }, auth: false });
export const verifySmsCode = (otpRequestId: string, code: string) =>
  api<SmsVerifyResult>('POST', '/v1/auth/sms-code/verify', {
    body: { otp_request_id: otpRequestId, code, device: { platform: 'web', device_label: navigator.userAgent.slice(0, 60) } },
    auth: false,
  });
export const signOut = () => api<{ message: string }>('POST', '/v1/auth/sign-out', { body: { scope: 'this_device' } });

// ---- app config: version gate, map tiles, limits, maintenance (BRQ-01 S9, BRQ-14 S3) ----
export const getAppConfig = () => api<AppConfig>('GET', '/v1/app-config', { auth: false });

// ---- legal documents (BRQ-14 S2) ----
export const getLegalDocuments = (lang: string) =>
  api<Page<LegalDocItem>>('GET', '/v1/legal-documents', { query: { language: lang, limit: 50 }, auth: false });
export const getLegalDocument = (id: string) => api<LegalDoc>('GET', `/v1/legal-documents/${id}`, { auth: false });

// ---- guest complaint (BRQ-11 A1, AC3) ----
export const getReportCategories = (target: 'event' | 'platform') =>
  api<Page<ReportCategory>>('GET', '/v1/reports/categories', { query: { target_type: target, limit: 50 }, auth: false });
export const sendGuestComplaint = (body: GuestComplaint) =>
  api<{ case_number: string; created_at: string; due_at: string }>('POST', '/v1/reports/guest-complaints', { body, auth: false });

// ---- registration and sign-in with Google (BRQ-01 S4, S5, S10) ----
export const register = (body: RegistrationBody) =>
  api<{ user_id: string; tokens: Tokens }>('POST', '/v1/users/registration', { body, auth: false });
export const signInWithGoogle = (idToken: string) =>
  api<SmsVerifyResult>('POST', '/v1/auth/google', {
    body: { id_token: idToken, device: { platform: 'web', device_label: navigator.userAgent.slice(0, 60) } },
    auth: false,
  });

// ---- risk acknowledgment before the first join (BRQ-01 S6) ----
export const acceptRiskAck = (documents: DocumentRef[]) =>
  api<unknown>('POST', '/v1/users/me/acknowledgments', { body: { type: 'participant', accepted: true, documents } });

// ---- anonymous analytics (BRQ-14 S4, R10) ----
export interface AnalyticsEvent {
  name: AnalyticsName;
  hour: string;
  screen?: string;
  category_id?: string | null;
  event_type?: 'public' | 'private';
  count: number;
}
export const sendAnalytics = (events: AnalyticsEvent[]) =>
  api<unknown>('POST', '/v1/analytics/events', { body: { events }, auth: false });

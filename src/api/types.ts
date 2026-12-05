// Types copied from the backend contract: kezin-back/docs/api/openapi.yaml.
// Only the fields the website uses are listed.

export type Lang = 'ru' | 'kk' | 'en';

export interface Media {
  media_id: string;
  url: string;
  alt_text: string | null;
  width: number;
  height: number;
}

export interface Ref {
  id: string;
  name: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
  has_next: boolean;
  has_previous: boolean;
}

export interface Page<T> {
  items: T[];
  pagination: Pagination;
}

export type EventState = 'draft' | 'under_review' | 'published' | 'hidden' | 'cancelled' | 'completed';
export type EventType = 'public' | 'private';
export type ParticipationStatus = 'going' | 'pending' | 'declined' | 'expired' | 'cancelled' | 'left';
export type JoinAvailability = 'join' | 'request' | 'join_waitlist' | 'restriction_not_met' | 'member' | 'unavailable';

export interface OrganizerSummary {
  person: {
    user_id: string;
    display_name: string;
    avatar: Media | null;
    is_deleted: boolean;
  };
  is_commercial: boolean;
  events_created: number;
  events_attended: number;
  attendance_rate_percent: number | null;
  cancellations_90d: number | null;
  force_majeure_cancellations_90d: number | null;
}

export interface EventCard {
  event_id: string;
  type: EventType;
  state: EventState;
  title: string;
  start_at: string;
  end_at: string;
  time_group: 'today' | 'tomorrow' | 'this_weekend' | 'later';
  cover: Media | null;
  category: Ref;
  city: Ref;
  district: Ref | null;
  location_label: string;
  capacity: number;
  joined_count: number;
  seats_left: number;
  is_full: boolean;
  restriction_label: string | null;
  organizer: OrganizerSummary;
  viewer?: {
    is_saved: boolean;
    participation_status: ParticipationStatus | null;
    waitlist_position: number | null;
  };
}

export interface Address {
  text: string;
  point: { lat: number; lng: number };
}

export interface EventRestriction {
  age_min: number | null;
  age_max: number | null;
  gender: 'female' | 'male' | null;
  justification: string;
  label: string;
  justification_text: string;
}

export interface EventViewer {
  is_saved: boolean;
  participation_status: ParticipationStatus | null;
  waitlist_position: number | null;
  join_availability: JoinAvailability;
}

/** Full event page (audience guest / public / member / organizer). */
export interface EventFull {
  event_id: string;
  audience: 'guest' | 'public' | 'member' | 'organizer';
  type: EventType;
  state: EventState;
  title: string;
  description: string;
  category: Ref;
  languages: string[];
  start_at: string;
  end_at: string;
  location: {
    address: Address;
    city: Ref;
    district: Ref | null;
    place: { place_id: string; name: string; kind_label: string } | null;
  };
  meeting_point: { address: Address; note: string | null } | null;
  capacity: number;
  joined_count: number;
  seats_left: number;
  is_full: boolean;
  join_policy: 'open' | 'approval';
  restriction: EventRestriction | null;
  attributes: {
    skill_level: 'any' | 'beginner' | 'intermediate' | 'advanced' | null;
    equipment: string | null;
    cost_outside: { amount_kzt: number; covers: string; how_paid: string | null } | null;
  } | null;
  photos: Media[];
  organizer: OrganizerSummary;
  cancellation: { cancelled_at: string; reason_code: string; reason_label: string } | null;
  viewer?: EventViewer;
}

/** Private event seen by a signed-in non-member. */
export interface EventRestricted {
  event_id: string;
  audience: 'restricted';
  type: EventType;
  state: EventState;
  title: string;
  start_at: string;
  end_at: string;
  organizer: OrganizerSummary;
  viewer?: EventViewer;
}

export type EventPage = EventFull | EventRestricted;

export interface Category {
  id: string;
  slug: string;
  name: string;
  position: number;
}

export interface City {
  id: string;
  slug: string;
  name: string;
  is_default: boolean;
  center: { lat: number; lng: number };
}

export interface District {
  id: string;
  city_id: string;
  slug: string;
  name: string;
  center: { lat: number; lng: number };
}

export interface PlanItem {
  event: {
    event_id: string;
    title: string;
    type: EventType;
    state: EventState;
    start_at: string;
    end_at: string;
  };
  cover: Media | null;
  place_name: string | null;
  role: 'participant' | 'organizer';
  participation_status: 'going' | 'waitlisted' | 'pending' | 'attended' | 'missed' | 'unrecorded' | null;
  waitlist_position: number | null;
  next_action: 'none' | 'confirm_attendance' | 'show_qr' | 'scan_qr' | 'check_off';
  cancellation_reason: string | null;
  chat: { chat_id: string; unread_count: number | null; read_only: boolean } | null;
}

export interface NotificationItem {
  notification_id: string;
  type: string;
  title: string;
  message: string;
  event_title: string | null;
  target: {
    type: 'event' | 'event_requests' | 'chat' | 'request' | 'decision' | 'attendance_check_off' | 'settings' | 'notification_settings' | 'none';
    event_id: string | null;
    chat_id: string | null;
    request_id: string | null;
    decision_id: string | null;
  };
  created_at: string;
  is_read: boolean;
  counts_in_badge: boolean;
}

export interface Me {
  user_id: string;
  status: string;
  display_name: string;
  avatar: Media | null;
  settings: {
    interface_language: 'system' | Lang;
    effective_language: Lang;
    feed_mode: 'personalized' | 'non_personalized';
  };
  risk_acknowledgments?: { participant: RiskAck; organizer: RiskAck };
}

export interface OwnProfile {
  user_id: string;
  display_name: string;
  avatar: Media | null;
  cover: Media | null;
  interests: Ref[];
  spoken_languages: string[];
  city: Ref | null;
  months_on_platform: number;
  stats: {
    events_created: number;
    events_attended: number;
    reputation: {
      events_held: number;
      attendance_rate_percent: number | null;
      cancellations_90d: number;
      force_majeure_cancellations_90d: number;
    };
  };
}

export interface Tokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
  access_expires_at: string;
  refresh_expires_at: string;
}

export interface SmsCodeRequested {
  otp_request_id: string;
  code_length: number;
  expires_at: string;
  resend_available_at: string;
}

export type SmsVerifyResult =
  | { outcome: 'signed_in'; user_id: string; tokens: Tokens; consent_required: boolean }
  | { outcome: 'registration_required'; registration_token: string; registration_expires_at: string }
  | { outcome: 'link_confirmation_required' };

export type PrivatePreview =
  | { state: 'active'; title: string; start_date: string; start_at: string; organizer_display_name: string; is_private: boolean }
  | { state: 'cancelled'; title: string; is_private: boolean };

export type PrivateRedeem =
  | { state: 'accepted'; event: PlanItem['event']; already_member: boolean }
  | { state: 'cancelled'; title: string; is_private: boolean };

export interface JoinResult {
  event_id: string;
  relation: 'none' | 'pending' | 'waitlisted' | 'going' | 'organizer';
  status: ParticipationStatus | null;
  join_mode: 'instant' | 'request';
  waitlist: { position: number } | null;
}

/** Unified error envelope of kezin-back. */
export interface ApiErrorBody {
  message: string;
  code: number;
  details: { error_code: string; status_code: number; offer?: string | null };
}

// ---- added for the full BRQ-12 scope ---------------------------------------

export type DocumentType =
  | 'terms_of_service'
  | 'privacy_policy'
  | 'personal_data_consent'
  | 'consent_c2_location'
  | 'consent_c5_marketing'
  | 'community_rules'
  | 'organizer_terms'
  | 'moderation_policy';

export interface DocumentRef {
  document_type: DocumentType;
  version: string;
}

export interface LegalDocItem {
  document_id: string;
  document_type: DocumentType;
  language: Lang;
  version: string;
  status: 'announced' | 'effective' | 'superseded';
  title: string;
  effective_at: string;
  is_authoritative: boolean;
}

export interface LegalDoc extends LegalDocItem {
  summary: string;
  body: string;
  prevailing_language: string;
  translations: { language: Lang; document_id: string; is_authoritative: boolean }[];
  operator: { name: string; contact_email: string };
}

export interface AppConfig {
  version_gate: { platform: 'web'; latest_version: string; minimum_version: string; update: 'none' | 'optional' | 'mandatory'; store_url: string | null };
  map: {
    tile_url_template: string;
    attribution_text: string;
    attribution_url: string;
    min_zoom: number;
    max_zoom: number;
    default_center: { lat: number; lng: number };
  };
  limits: { minimum_age_years: number; display_name_min_length: number; display_name_max_length: number; report_description_min_length: number; report_description_max_length: number };
  maintenance: { starts_at: string; ends_at: string; is_active: boolean } | null;
}

export interface ReportCategory {
  code: string;
  label: string;
  shows_emergency_hint: boolean;
}

export interface GuestComplaint {
  email: string;
  target_type: 'event' | 'platform';
  event_id: string | null;
  category: string;
  description: string;
  happened_offline: boolean;
  offline_date: string | null;
}

export interface RegistrationBody {
  registration_token: string;
  consents: { c1_granted: boolean; c5_granted: boolean; documents: DocumentRef[] };
  date_of_birth: string;
  display_name: string;
  interest_ids: string[];
  city_id: string;
  device: { platform: 'web'; device_label: string | null };
}

export interface RiskAck {
  is_current: boolean;
  required_documents: DocumentRef[];
}

export type AnalyticsName = 'screen_view' | 'event_view' | 'join' | 'confirm' | 'report' | 'share_opened';

// Types of the kezin-back API (/v1), taken from the backend schemas (app/modules/*/api/schemas.py)
// and the shared contract openapi.yaml. Only the fields the web uses are listed.

export type Uuid = string;
export type IsoDateTime = string;

export type Pagination = {
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
  has_next: boolean;
  has_previous: boolean;
};

export type Page<T> = { items: T[]; pagination: Pagination };

export type Media = {
  media_id: Uuid;
  url: string;
  alt_text: string | null;
  width: number;
  height: number;
};

export type Ref = { id: Uuid; name: string };
export type GeoPoint = { lat: number; lng: number };

export type EventState = 'draft' | 'under_review' | 'published' | 'hidden' | 'cancelled' | 'completed';
export type EventType = 'public' | 'private';
export type EventLanguage = 'ru' | 'kk' | 'en' | 'other';
export type ParticipationStatus = 'going' | 'pending' | 'declined' | 'expired' | 'cancelled' | 'left';
export type JoinAvailability = 'join' | 'request' | 'join_waitlist' | 'restriction_not_met' | 'member' | 'unavailable';

export type OrganizerSummary = {
  person: {
    user_id: Uuid;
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
};

export type Viewer = {
  is_saved: boolean;
  participation_status: ParticipationStatus | null;
  waitlist_position: number | null;
  join_availability?: JoinAvailability;
};

export type PlaceHours = {
  date: string;
  is_closed: boolean;
  intervals: { opens: string; closes: string }[];
  access_note: string | null;
  availability: 'open' | 'closed' | 'closed_for_season' | 'unknown';
  checked_at: string | null;
};

export type EventLocation = {
  address: { text: string; point: GeoPoint };
  city: Ref;
  district: Ref | null;
  place: {
    place_id: Uuid;
    name: string;
    kind: 'nature' | 'venue';
    kind_label: string;
    cover: Media | null;
    hours: PlaceHours | null;
  } | null;
};

export type EventRestriction = {
  age_min: number | null;
  age_max: number | null;
  gender: 'female' | 'male' | null;
  justification: string;
  label: string;
  justification_text: string;
};

export type EventDetail = {
  event_id: Uuid;
  audience: 'guest' | 'public' | 'member' | 'restricted' | 'organizer';
  type: EventType;
  state: EventState;
  title: string;
  description?: string | null;
  /** Absent in the restricted view of a Private Event (backend EventRestrictedView, BRQ-12 R3). */
  category?: Ref;
  languages?: EventLanguage[];
  start_at: IsoDateTime;
  end_at: IsoDateTime;
  location?: EventLocation | null;
  meeting_point?: { address: { text: string; point: GeoPoint }; note: string | null } | null;
  capacity?: number;
  joined_count?: number;
  seats_left?: number;
  is_full?: boolean;
  join_policy?: 'open' | 'approval';
  restriction?: EventRestriction | null;
  attributes?: {
    skill_level: 'any' | 'beginner' | 'intermediate' | 'advanced' | null;
    equipment: string | null;
    cost_outside: { amount_kzt: number; covers: string; how_paid: string | null } | null;
  } | null;
  photos?: Media[];
  organizer: OrganizerSummary;
  cancellation?: {
    cancelled_at: IsoDateTime;
    reason_code: string;
    reason_label: string;
  } | null;
  viewer?: Viewer;
};

export type FeedItem = {
  event_id: Uuid;
  type: EventType;
  state: EventState;
  title: string;
  start_at: IsoDateTime;
  end_at: IsoDateTime;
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
  viewer?: Viewer;
};

export type City = { id: Uuid; slug: string; name: string; is_default: boolean; center: GeoPoint };
export type District = { id: Uuid; city_id: Uuid; slug: string; name: string; center: GeoPoint };
export type Category = { id: Uuid; slug: string; name: string; position: number };

export type Tokens = {
  access_token: string;
  refresh_token: string;
  token_type: 'bearer';
  access_expires_at: IsoDateTime;
  refresh_expires_at: IsoDateTime;
};

export type AccountRestriction = {
  status: 'suspended' | 'banned';
  blocked_until: IsoDateTime | null;
  status_reason: string;
  appeal_case_id: Uuid | null;
} | null;

export type SmsCodeResponse = {
  otp_request_id: Uuid;
  code_length: number;
  expires_at: IsoDateTime;
  resend_available_at: IsoDateTime;
};

export type VerifyResponse =
  | {
      outcome: 'signed_in';
      user_id: Uuid;
      tokens: Tokens;
      consent_required: boolean;
      session_scope: 'full' | 'account_restricted';
      account_restriction: AccountRestriction;
    }
  | {
      outcome: 'registration_required';
      registration_token: string;
      registration_expires_at: IsoDateTime;
      identity_kind: 'phone' | 'apple' | 'google';
    };

export type RefreshResponse = {
  tokens: Tokens;
  consent_required: boolean;
  session_scope: 'full' | 'account_restricted';
  account_restriction: AccountRestriction;
};

export type LegalDocumentType =
  | 'terms_of_service'
  | 'privacy_policy'
  | 'personal_data_consent'
  | 'consent_c2_location'
  | 'consent_c5_marketing'
  | 'community_rules'
  | 'organizer_terms'
  | 'moderation_policy';

export type DocumentVersion = { document_type: LegalDocumentType; version: string };

export type LegalDocument = {
  document_id: Uuid;
  document_type: LegalDocumentType;
  language: 'ru' | 'kk' | 'en';
  version: string;
  status: 'announced' | 'effective' | 'superseded';
  title: string;
  effective_at: IsoDateTime;
  is_authoritative: boolean;
};

export type Me = {
  user_id: Uuid;
  status: 'active' | 'suspended' | 'banned' | 'deletion_requested' | 'deleted';
  display_name: string;
  avatar: Media | null;
  phone: string | null;
  phone_verified: boolean;
  settings: {
    interface_language: 'system' | 'ru' | 'kk' | 'en';
    effective_language: 'ru' | 'kk' | 'en';
    feed_mode: 'personalized' | 'non_personalized';
  };
  risk_acknowledgments: {
    participant: { is_current: boolean; required_documents: DocumentVersion[] };
    organizer: { is_current: boolean; required_documents: DocumentVersion[] };
  };
  is_commercial: boolean;
  created_at: IsoDateTime;
};

export type OwnProfile = {
  user_id: Uuid;
  display_name: string;
  avatar: Media | null;
  cover: Media | null;
  interests: Ref[];
  spoken_languages: EventLanguage[];
  city: Ref;
  months_on_platform: number;
  commercial: { is_commercial: boolean; set_by: string | null };
  gender: 'female' | 'male' | null;
  stats: {
    events_created: number;
    events_attended: number;
    reputation: {
      events_held: number;
      attendance_rate_percent: number | null;
      cancellations_90d: number;
      force_majeure_cancellations_90d: number;
    } | null;
  };
  reliability: {
    percent: number | null;
    confirmations_counted: number;
    restriction: { since: IsoDateTime; reason: string; decision_id: Uuid; appeal_status: string | null } | null;
  };
};

export type MyParticipation = {
  event_id: Uuid;
  relation: 'none' | 'pending' | 'waitlisted' | 'going' | 'organizer';
  participation_id: Uuid | null;
  status: ParticipationStatus | null;
  join_mode: 'instant' | 'request';
  waitlist: { waitlist_entry_id: Uuid; position: number; joined_at: IsoDateTime } | null;
};

export type PlanItem = {
  event: {
    event_id: Uuid;
    title: string;
    type: EventType;
    state: EventState;
    start_at: IsoDateTime;
    end_at: IsoDateTime;
  };
  cover: Media | null;
  place_name: string | null;
  role: 'participant' | 'organizer';
  participation_status: 'going' | 'waitlisted' | 'pending' | 'attended' | 'missed' | 'unrecorded' | null;
  waitlist_position: number | null;
  organizer_check_off: 'check_off_open' | 'recorded' | 'not_recorded' | null;
  next_action: 'none' | 'confirm_attendance' | 'show_qr' | 'scan_qr' | 'check_off';
  cancellation_reason: string | null;
  chat: { chat_id: Uuid; unread_count: number | null; read_only: boolean } | null;
};

export type NotificationTargetType =
  | 'event'
  | 'event_requests'
  | 'chat'
  | 'request'
  | 'decision'
  | 'attendance_check_off'
  | 'settings'
  | 'notification_settings'
  | 'none';

export type NotificationItem = {
  notification_id: Uuid;
  type: string;
  title: string;
  message: string;
  event_title: string | null;
  target: {
    type: NotificationTargetType;
    event_id: Uuid | null;
    chat_id: Uuid | null;
    request_id: Uuid | null;
    decision_id: Uuid | null;
  };
  created_at: IsoDateTime;
  is_read: boolean;
  counts_in_badge: boolean;
};

export type PrivateLinkPreview =
  | {
      state: 'active';
      title: string;
      start_date: string;
      start_at: IsoDateTime;
      organizer_display_name: string;
      is_private: true;
    }
  | { state: 'cancelled'; title: string; is_private: true };

export type PrivateLinkRedeem =
  | {
      state: 'accepted';
      event: { event_id: Uuid; title: string; type: EventType; state: EventState; start_at: IsoDateTime; end_at: IsoDateTime };
      already_member: boolean;
    }
  | { state: 'cancelled'; title: string; is_private: true };

export type AppConfig = {
  version_gate: { store_url: string | null } | null;
  map: {
    tile_url_template: string;
    attribution_text: string;
    attribution_url: string;
    default_center: GeoPoint;
  };
  limits: {
    otp_code_length: number;
    otp_resend_seconds: number;
    minimum_age_years: number;
    display_name_min_length: number;
    display_name_max_length: number;
  };
  maintenance: { starts_at: IsoDateTime; ends_at: IsoDateTime; is_active: boolean } | null;
};

export type ErrorEnvelope = {
  message: string;
  code: number;
  details: {
    type: 'snackbar' | 'banner' | 'inline' | 'alert' | 'full_screen' | 'silent';
    status_code: number;
    error_code: string;
    field_errors?: { field_name: string; message: string }[] | null;
    retry_at?: IsoDateTime | null;
    blocked_until?: IsoDateTime | null;
    offer?: 'join_waitlist' | 'sign_in_with_provider' | 'open_settings' | 'update_app' | null;
    attempts_left?: number | null;
  };
};

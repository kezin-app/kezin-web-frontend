// All settings come from .env files (see .env.example).
const env = import.meta.env;

export const config = {
  useMocks: (env.VITE_USE_MOCKS ?? 'true') !== 'false',
  apiBaseUrl: (env.VITE_API_BASE_URL as string | undefined) ?? '',
  appStoreUrl: (env.VITE_APP_STORE_URL as string | undefined) || 'https://apps.apple.com/',
  googlePlayUrl: (env.VITE_GOOGLE_PLAY_URL as string | undefined) || 'https://play.google.com/store/',
  deepLinkBase: (env.VITE_APP_DEEP_LINK_BASE as string | undefined) || 'kezin://',
  contactEmail: (env.VITE_CONTACT_EMAIL as string | undefined) || 'support@kezin.kz',
  googleClientId: (env.VITE_GOOGLE_CLIENT_ID as string | undefined) || '',
  appVersion: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0',
  defaultCity: (env.VITE_DEFAULT_CITY as string | undefined) || 'almaty',
  timeZone: 'Asia/Almaty',
  pageSize: 50, // BRQ-12 R6: max 50 per page
} as const;

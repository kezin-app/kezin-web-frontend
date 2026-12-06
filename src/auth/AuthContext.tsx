import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getSession, onSessionChange, setSession, type Session } from '../api/client';
import { api } from '../api/endpoints';
import type { Me, Tokens } from '../api/types';

type AuthValue = {
  session: Session | null;
  signedIn: boolean;
  me: Me | null;
  unreadNotifications: number;
  unreadChats: number;
  /** True right after the session ended by itself (refresh failed). */
  expired: boolean;
  signIn: (tokens: Tokens, userId: string) => void;
  signOut: (scope?: 'this_device' | 'all_devices') => Promise<void>;
  reloadMe: () => Promise<Me | null>;
  refreshBadges: () => void;
  setUnreadNotifications: (n: number) => void;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<Session | null>(getSession);
  const [me, setMe] = useState<Me | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadChats, setUnreadChats] = useState(0);
  const [expired, setExpired] = useState(false);

  useEffect(
    () =>
      onSessionChange((next, reason) => {
        setSessionState(next);
        if (!next) {
          setMe(null);
          setUnreadNotifications(0);
          setUnreadChats(0);
        }
        setExpired(reason === 'expired');
      }),
    [],
  );

  const reloadMe = useCallback(async () => {
    if (!getSession()) return null;
    try {
      const value = await api.me();
      setMe(value);
      return value;
    } catch {
      return null;
    }
  }, []);

  const refreshBadges = useCallback(() => {
    if (!getSession()) return;
    api.unreadCount().then((r) => setUnreadNotifications(r.unread_count), () => {});
    api.plansBadge().then((r) => setUnreadChats(r.unread_chat_messages), () => {});
  }, []);

  useEffect(() => {
    if (!session) return;
    reloadMe();
    refreshBadges();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshBadges();
    }, 60_000);
    const onVisible = () => document.visibilityState === 'visible' && refreshBadges();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // Re-run only when the signed-in user changes, not on every token refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.userId, reloadMe, refreshBadges]);

  const signIn = useCallback((tokens: Tokens, userId: string) => {
    setSession({ tokens, userId });
  }, []);

  const signOut = useCallback(async (scope: 'this_device' | 'all_devices' = 'this_device') => {
    try {
      await api.signOut(scope);
    } catch {
      /* the local session is cleared anyway */
    }
    setSession(null);
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      session,
      signedIn: !!session,
      me,
      unreadNotifications,
      unreadChats,
      expired,
      signIn,
      signOut,
      reloadMe,
      refreshBadges,
      setUnreadNotifications,
    }),
    [session, me, unreadNotifications, unreadChats, expired, signIn, signOut, reloadMe, refreshBadges],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

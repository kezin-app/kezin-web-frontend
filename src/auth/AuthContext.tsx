import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getSession, onSessionChange, setSession } from '../api/client';
import { getMe, getPlansBadge, getUnreadCount, signOut as apiSignOut } from '../api/endpoints';
import type { Me, Tokens } from '../api/types';

interface AuthValue {
  /** false until the browser has read the saved session (the server always renders as a guest). */
  ready: boolean;
  signedIn: boolean;
  me: Me | null;
  /** Unread notifications (BRQ-10 R6) and unread chat messages of My events (BRQ-08 R7). */
  badges: { notifications: number; myEvents: number };
  signIn: (tokens: Tokens) => void;
  signOut: () => Promise<void>;
  refreshMe: () => void;
  refreshBadges: () => void;
  setNotificationsBadge: (n: number) => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Start as a guest on both server and browser so the first render matches (hydration).
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [badges, setBadges] = useState({ notifications: 0, myEvents: 0 });

  useEffect(() => {
    setSignedIn(getSession() !== null);
    setReady(true);
    return onSessionChange(setSignedIn);
  }, []);

  const refreshBadges = useCallback(() => {
    if (!getSession()) return;
    Promise.all([getUnreadCount(), getPlansBadge()])
      .then(([n, p]) => setBadges({ notifications: n.unread_count, myEvents: p.unread_chat_messages }))
      .catch(() => undefined);
  }, []);

  const refreshMe = useCallback(() => {
    if (getSession()) getMe().then(setMe).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!signedIn) {
      setMe(null);
      setBadges({ notifications: 0, myEvents: 0 });
      return;
    }
    refreshMe();
    refreshBadges();
  }, [signedIn, refreshMe, refreshBadges]);

  const value: AuthValue = {
    ready,
    signedIn,
    me,
    badges,
    signIn: (tokens) => setSession(tokens),
    signOut: async () => {
      try {
        await apiSignOut();
      } catch {
        /* the local session is cleared anyway */
      }
      setSession(null);
    },
    refreshMe,
    refreshBadges,
    setNotificationsBadge: (n) => setBadges((b) => ({ ...b, notifications: n })),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

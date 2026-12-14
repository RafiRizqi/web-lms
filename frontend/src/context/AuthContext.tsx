import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../lib/api';
import {
  connectRealtime,
  disconnectRealtime,
  subscribeRealtime,
  subscribeRealtimeStatus,
  type RealtimeStatus,
} from '../lib/realtime';

export type UserRole = 'admin' | 'teacher' | 'student';

export interface User {
  id: number;
  identifier: string;
  fullName: string;
  role: UserRole;
  email: string | null;
}

export interface LiveNotificationToast {
  id: number;
  title: string;
  message: string;
  linkUrl: string;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  unreadNotifications: number;
  realtimeStatus: RealtimeStatus;
  liveToast: LiveNotificationToast | null;
  dismissLiveToast: () => void;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setUnreadNotifications: (count: number) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeStatus>('disconnected');
  const [liveToast, setLiveToast] = useState<LiveNotificationToast | null>(null);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      disconnectRealtime();
      setUser(null);
      setUnreadNotifications(0);
      setLoading(false);
      return;
    }

    try {
      const data = await apiRequest<{ user: User; unreadNotifications: number }>('/auth/me');
      setUser(data.user);
      setUnreadNotifications(data.unreadNotifications);
      connectRealtime(token);
    } catch {
      disconnectRealtime();
      setStoredToken(null);
      setUser(null);
      setUnreadNotifications(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const unsubStatus = subscribeRealtimeStatus(setRealtimeStatus);
    const unsubNotif = subscribeRealtime('notification:new', (payload) => {
      if (typeof payload.unreadCount === 'number') {
        setUnreadNotifications(payload.unreadCount);
      } else {
        setUnreadNotifications((prev) => prev + 1);
      }
      if (typeof payload.title === 'string' && typeof payload.message === 'string') {
        setLiveToast({
          id: typeof payload.id === 'number' ? payload.id : Date.now(),
          title: payload.title,
          message: payload.message,
          linkUrl: typeof payload.linkUrl === 'string' ? payload.linkUrl : '/',
        });
      }
    });

    return () => {
      unsubStatus();
      unsubNotif();
    };
  }, []);

  useEffect(() => {
    if (!liveToast) return;
    const timer = setTimeout(() => {
      setLiveToast(null);
    }, 6000);
    return () => clearTimeout(timer);
  }, [liveToast]);

  const login = useCallback(async (identifier: string, password: string) => {
    const data = await apiRequest<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: { identifier, password },
    });
    setStoredToken(data.token);
    setUser(data.user);
    connectRealtime(data.token);
    const me = await apiRequest<{ user: User; unreadNotifications: number }>('/auth/me');
    setUnreadNotifications(me.unreadNotifications);
  }, []);

  const logout = useCallback(() => {
    disconnectRealtime();
    setStoredToken(null);
    setUser(null);
    setUnreadNotifications(0);
    setLiveToast(null);
  }, []);

  const dismissLiveToast = useCallback(() => {
    setLiveToast(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        unreadNotifications,
        realtimeStatus,
        liveToast,
        dismissLiveToast,
        login,
        logout,
        refreshUser,
        setUnreadNotifications,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../lib/api';

export type UserRole = 'admin' | 'teacher' | 'student';

export interface User {
  id: number;
  identifier: string;
  fullName: string;
  role: UserRole;
  email: string | null;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  unreadNotifications: number;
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

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setUnreadNotifications(0);
      setLoading(false);
      return;
    }

    try {
      const data = await apiRequest<{ user: User; unreadNotifications: number }>('/auth/me');
      setUser(data.user);
      setUnreadNotifications(data.unreadNotifications);
    } catch {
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

  const login = useCallback(async (identifier: string, password: string) => {
    const data = await apiRequest<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: { identifier, password },
    });
    setStoredToken(data.token);
    setUser(data.user);
    const me = await apiRequest<{ user: User; unreadNotifications: number }>('/auth/me');
    setUnreadNotifications(me.unreadNotifications);
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    setUnreadNotifications(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        unreadNotifications,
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

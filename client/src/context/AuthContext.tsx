import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ApiError, apiRequest } from '../lib/api';
import { useDesign } from './DesignContext';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  connectionError: string | null;
  dbStatus: { ok: boolean; message: string } | null;
  hasPermission: (perm: string) => boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setSessionUser: (nextUser: User) => void;
  checkHealth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { showToast } = useDesign();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [dbStatus, setDbStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const checkHealth = async () => {
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      setDbStatus({ ok: Boolean(data.ok), message: data.database || 'OK' });
    } catch {
      setDbStatus({ ok: false, message: 'No se pudo conectar con el servidor API.' });
    }
  };

  const refreshUser = async () => {
    try {
      const data = await apiRequest<{ user: User | null }>('/auth/me');
      setConnectionError(null);
      if (data.user) {
        setUser(data.user);
      } else {
        setUser(null);
      }
    } catch (err) {
      // Solo cerrar sesión ante 401 real; errores de red o 502 durante deploy NO expulsan al usuario
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
        setConnectionError(null);
      } else {
        setConnectionError(
          err instanceof Error ? err.message : 'Sin conexión con el servidor. Reintenta en unos segundos.',
        );
      }
    }
  };

  useEffect(() => {
    // Limpiar cualquier token viejo en localStorage (ahora se usa exclusivamente cookie HttpOnly)
    try {
      localStorage.removeItem('loa_token');
    } catch {
      // ignore
    }

    (async () => {
      await checkHealth();
      await refreshUser();
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      setUser((prev) => {
        if (prev) {
          showToast('Tu sesión expiró. Inicia sesión nuevamente.', 'warning');
        }
        return null;
      });
    };
    window.addEventListener('loa:unauthorized', onUnauthorized);
    return () => window.removeEventListener('loa:unauthorized', onUnauthorized);
  }, [showToast]);

  const login = async (email: string, password: string) => {
    const data = await apiRequest<{ user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setConnectionError(null);
    setUser(data.user);
  };

  const register = async (name: string, email: string, password: string) => {
    const data = await apiRequest<{ user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    setConnectionError(null);
    setUser(data.user);
  };

  const logout = async () => {
    await apiRequest('/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
  };

  const hasPermission = (perm: string) => {
    if (!user) return false;
    if (Array.isArray(user.permissions) && user.permissions.length > 0) {
      return user.permissions.includes(perm);
    }
    return user.role === 'ADMIN';
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        connectionError,
        dbStatus,
        hasPermission,
        login,
        register,
        logout,
        refreshUser,
        setSessionUser: (nextUser: User) => {
          setConnectionError(null);
          setUser(nextUser);
        },
        checkHealth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}

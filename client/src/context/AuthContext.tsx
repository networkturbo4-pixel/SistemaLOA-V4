import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest } from '../lib/api';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  dbStatus: { ok: boolean; message: string } | null;
  hasPermission: (perm: string) => boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  checkHealth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [dbStatus, setDbStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const checkHealth = async () => {
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      setDbStatus({ ok: Boolean(data.ok), message: data.database || 'OK' });
    } catch {
      setDbStatus({ ok: false, message: 'No se pudo conectar con la API en localhost:4000.' });
    }
  };

  const refreshUser = async () => {
    try {
      const data = await apiRequest<{ user: User | null }>('/auth/me');
      if (data.user) {
        setUser(data.user);
      } else {
        setUser(null);
        try {
          localStorage.removeItem('loa_token');
        } catch {
          // Ignorar si el almacenamiento local está lleno o bloqueado
        }
      }
    } catch {
      setUser(null);
      try {
        localStorage.removeItem('loa_token');
      } catch {
        // Ignorar si el almacenamiento local está lleno o bloqueado
      }
    }
  };

  useEffect(() => {
    (async () => {
      await checkHealth();
      await refreshUser();
      setLoading(false);
    })();
  }, []);

  const login = async (email: string, password: string) => {
    const data = await apiRequest<{ user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    // El backend ya establece la cookie HttpOnly `loa_token`.
    // No bloqueamos el login si localStorage en localhost está lleno.
    try {
      localStorage.setItem('loa_token', data.token);
    } catch {
      // Continuar usando la cookie HttpOnly
    }
    setUser(data.user);
  };

  const register = async (name: string, email: string, password: string) => {
    const data = await apiRequest<{ user: User; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    try {
      localStorage.setItem('loa_token', data.token);
    } catch {
      // Continuar usando la cookie HttpOnly
    }
    setUser(data.user);
  };

  const logout = async () => {
    await apiRequest('/auth/logout', { method: 'POST' }).catch(() => {});
    try {
      localStorage.removeItem('loa_token');
    } catch {
      // Ignorar
    }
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
        dbStatus,
        hasPermission,
        login,
        register,
        logout,
        refreshUser,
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

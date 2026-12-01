import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, getStoredAdminToken, setStoredAdminToken } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [settings, setSettings] = useState({ currency_symbol: '₹', shop_name: 'TOOLTRACK Hardware Rentals' });
  const [loadingAdmin, setLoadingAdmin] = useState(true);

  const checkAdminSession = useCallback(async () => {
    const token = getStoredAdminToken();
    if (!token) {
      try {
        const data = await apiFetch('/admin/auth/me');
        setAdmin(data.admin);
        if (data.settings) setSettings(data.settings);
      } catch {
        setAdmin(null);
      } finally {
        setLoadingAdmin(false);
      }
      return;
    }

    try {
      const data = await apiFetch('/admin/auth/me');
      setAdmin(data.admin);
      if (data.settings) setSettings(data.settings);
    } catch {
      setStoredAdminToken(null);
      setAdmin(null);
    } finally {
      setLoadingAdmin(false);
    }
  }, []);

  useEffect(() => {
    checkAdminSession();
  }, [checkAdminSession]);

  const loginAdmin = async (identifier, password) => {
    const data = await apiFetch('/admin/auth/login', {
      method: 'POST',
      body: { identifier, password },
    });
    setStoredAdminToken(data.token);
    setAdmin(data.admin);
    if (data.settings) setSettings(data.settings);
    return data;
  };

  const logoutAdmin = async () => {
    try {
      await apiFetch('/admin/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredAdminToken(null);
    setAdmin(null);
  };

  return (
    <AuthContext.Provider
      value={{
        admin,
        settings,
        setSettings,
        loadingAdmin,
        loginAdmin,
        logoutAdmin,
        refreshAdmin: checkAdminSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

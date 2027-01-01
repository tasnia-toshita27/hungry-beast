'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '@/lib/api';

const USER_STORAGE_KEY = 'hungrybeast_user';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function hydrateAuth() {
      const savedToken = getStoredToken();
      const savedUserRaw =
        typeof window !== 'undefined' ? window.localStorage.getItem(USER_STORAGE_KEY) : null;

      if (!savedToken) {
        if (active) setLoading(false);
        return;
      }

      if (savedUserRaw) {
        try {
          const parsed = JSON.parse(savedUserRaw);
          if (active) {
            setUser(parsed);
            setToken(savedToken);
          }
        } catch {
          // ignore corrupted storage
        }
      }

      try {
        const res = await api.get('/auth/me', { token: savedToken });
        if (active) {
          setUser(res.user);
          setToken(savedToken);
          window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
        }
      } catch {
        if (active) {
          setStoredToken(null);
          window.localStorage.removeItem(USER_STORAGE_KEY);
          setUser(null);
          setToken(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    hydrateAuth();
    return () => {
      active = false;
    };
  }, []);

  async function login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    setStoredToken(res.token);
    window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function register(payload) {
    const res = await api.post('/auth/register', payload);
    setStoredToken(res.token);
    window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function updateProfile(payload) {
    const res = await api.patch('/auth/profile', payload);
    if (res.user) {
      window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
      setUser(res.user);
    }
    return res;
  }

  function logout() {
    setStoredToken(null);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(USER_STORAGE_KEY);
    }
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        register,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    const token = localStorage.getItem('booktrack_token');
    if (!token) {
      setUser(null);
      setShop(null);
      setLoading(false);
      return;
    }

    try {
      const data = await authApi.me();
      setUser(data.user);
      setShop(data.shop);
    } catch {
      localStorage.removeItem('booktrack_token');
      setUser(null);
      setShop(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();

    const handleUnauthorized = () => {
      setUser(null);
      setShop(null);
    };

    const handleStorage = (e) => {
      if (e.key === 'booktrack_token') {
        loadSession();
      }
    };

    const handleFocus = () => {
      if (document.visibilityState === 'visible' && localStorage.getItem('booktrack_token')) {
        authApi
          .me()
          .then((data) => {
            setUser(data.user);
            setShop(data.shop);
          })
          .catch(() => {});
      }
    };

    window.addEventListener('booktrack:unauthorized', handleUnauthorized);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('booktrack:unauthorized', handleUnauthorized);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleFocus);
    };
  }, [loadSession]);

  const login = async (credentials) => {
    const data = await authApi.login(credentials);
    localStorage.setItem('booktrack_token', data.token);
    setUser(data.user);
    setShop(data.shop);
    return data;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    localStorage.setItem('booktrack_token', data.token);
    setUser(data.user);
    setShop(data.shop);
    return data;
  };

  const logout = () => {
    localStorage.removeItem('booktrack_token');
    setUser(null);
    setShop(null);
  };

  const refreshProfile = async () => {
    const data = await authApi.me();
    setUser(data.user);
    setShop(data.shop);
    return data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        shop,
        loading,
        isAuthenticated: Boolean(user && shop),
        login,
        register,
        logout,
        refreshProfile,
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

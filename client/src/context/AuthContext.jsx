import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { TOKEN_STORAGE_KEY } from '../api/client';
import { fetchCurrentUser, loginUser, registerUser } from '../api/authApi';

export const USER_STORAGE_KEY = 'internradar_user';

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStoredUser(user) {
  try {
    if (user) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY) ? readStoredUser() : null
  );
  const [isLoading, setIsLoading] = useState(() => {
    const hasToken = Boolean(localStorage.getItem(TOKEN_STORAGE_KEY));
    return hasToken && !readStoredUser();
  });
  const skipNextHydrateRef = useRef(false);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    writeStoredUser(null);
    setToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  // Verify stored JWT against the API on mount/token restore without wiping on transient network errors
  useEffect(() => {
    let isMounted = true;

    async function hydrateUser() {
      if (!token) {
        if (isMounted) {
          writeStoredUser(null);
          setUser(null);
          setIsLoading(false);
        }
        return;
      }

      if (skipNextHydrateRef.current) {
        skipNextHydrateRef.current = false;
        if (isMounted) setIsLoading(false);
        return;
      }

      try {
        const data = await fetchCurrentUser();
        if (isMounted && data?.user) {
          writeStoredUser(data.user);
          setUser(data.user);
        }
      } catch (err) {
        const status = err?.response?.status;
        if (isMounted && (status === 401 || status === 403)) {
          clearSession();
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    hydrateUser();

    return () => {
      isMounted = false;
    };
  }, [token, clearSession]);

  // Listen for 401 broadcasts from Axios response interceptor
  useEffect(() => {
    function handleUnauthorized() {
      clearSession();
      setIsLoading(false);
    }

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, [clearSession]);

  const login = useCallback(async (credentials) => {
    const data = await loginUser(credentials);
    skipNextHydrateRef.current = true;
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    writeStoredUser(data.user);
    setToken(data.token);
    setUser(data.user);
    setIsLoading(false);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await registerUser(payload);
    skipNextHydrateRef.current = true;
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    writeStoredUser(data.user);
    setToken(data.token);
    setUser(data.user);
    setIsLoading(false);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      token,
      isLoading,
      isAuthenticated: Boolean(user && token),
      login,
      register,
      logout,
    }),
    [user, token, isLoading, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

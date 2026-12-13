import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/authService.js';

export const AuthContext = createContext(undefined);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    authService.currentUser()
      .then((result) => {
        if (active) setUser(result.user);
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.status !== 401) setError(requestError);
        setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const signIn = useCallback(async (credentials) => {
    setError(null);
    const result = await authService.login(credentials);
    setUser(result.user);
    return result.user;
  }, []);

  const register = useCallback(async (details) => {
    setError(null);
    const result = await authService.register(details);
    if (result.user) setUser(result.user);
    return result;
  }, []);

  const signOut = useCallback(async () => {
    setError(null);
    await authService.logout();
    setUser(null);
  }, []);

  const value = useMemo(() => ({
    user, loading, error, signIn, register, signOut,
  }), [user, loading, error, signIn, register, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
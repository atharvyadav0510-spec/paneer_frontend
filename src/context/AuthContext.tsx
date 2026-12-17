import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getProfile, login as loginRequest, register as registerRequest } from '../api/endpoints';
import { SESSION_EXPIRED_EVENT, tokenStorage } from '../api/client';
import type { AuthUser, LoginRequest, RegisterRequest } from '../models/UserModel';
import { isAdminUser } from '../models/UserModel';

interface AuthContextValue {
  user: AuthUser | null;
  isAdmin: boolean;
  login: (body: LoginRequest) => Promise<AuthUser>;
  register: (body: RegisterRequest) => Promise<AuthUser>;
  logout: () => void;
}

const USER_KEY = 'yb_user';

const readUser = (): AuthUser | null => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw && tokenStorage.hasSession() ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
};
const saveUser = (u: AuthUser | null) => {
  try {
    if (u) localStorage.setItem(USER_KEY, JSON.stringify(u));
    else localStorage.removeItem(USER_KEY);
  } catch {
    /* ignore */
  }
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(readUser);

  const update = useCallback((u: AuthUser | null) => {
    saveUser(u);
    setUser(u);
  }, []);

  /** Loads referral code/link from /accounts/profile/ and merges it into the user. */
  const loadProfile = useCallback(
    async (base: AuthUser) => {
      try {
        const p = await getProfile();
        // keep is_admin / is_superuser from login (the profile response does not contain them)
        update({ ...base, name: p.name || base.name, phoneNumber: p.phoneNumber || base.phoneNumber, email: p.email || base.email, referralCode: p.referralCode, referralLink: p.referralLink });
      } catch {
        /* profile is optional – the session stays valid */
      }
    },
    [update],
  );

  // refresh profile once when the app opens with a saved session
  useEffect(() => {
    const saved = readUser();
    if (saved) void loadProfile(saved);
  }, [loadProfile]);

  // token could not be renewed → log out
  useEffect(() => {
    const onExpired = () => update(null);
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [update]);

  const login = useCallback(
    async (body: LoginRequest) => {
      const { user: u, tokens } = await loginRequest(body);
      tokenStorage.set(tokens);
      update(u);
      void loadProfile(u);
      return u;
    },
    [update, loadProfile],
  );

  /** Creates the account, then signs in automatically (the register response has no tokens). */
  const register = useCallback(
    async (body: RegisterRequest) => {
      await registerRequest(body);
      return login({ username: body.username, password: body.password });
    },
    [login],
  );

  const logout = useCallback(() => {
    tokenStorage.clear();
    update(null);
  }, [update]);

  const value = useMemo(() => ({ user, isAdmin: user ? isAdminUser(user) : false, login, register, logout }), [user, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

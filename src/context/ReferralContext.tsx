import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

interface ReferralContextValue {
  /** Active referral code, or null */
  referralCode: string | null;
}

const KEY = 'yb_ref';
// Letters, digits, dash, underscore – blocks anything odd arriving through the URL
const VALID = /^[A-Za-z0-9_-]{3,64}$/;

const read = (): string | null => {
  try {
    const v = sessionStorage.getItem(KEY);
    return v && VALID.test(v) ? v : null;
  } catch {
    return null;
  }
};

const ReferralContext = createContext<ReferralContextValue | null>(null);

/**
 * Remembers `?ref=CODE` the first time a visitor lands on ANY page of the site.
 * The code survives navigation and reloads within the tab session and is sent
 * when an order is created. A newer referral link replaces the previous code.
 */
export function ReferralProvider({ children }: { children: ReactNode }) {
  const { search } = useLocation();
  const [referralCode, setReferralCode] = useState<string | null>(read);

  useEffect(() => {
    const ref = new URLSearchParams(search).get('ref')?.trim();
    if (!ref || !VALID.test(ref)) return;
    try {
      sessionStorage.setItem(KEY, ref);
    } catch {
      /* storage unavailable – kept in memory for this session */
    }
    setReferralCode(ref);
  }, [search]);

  const value = useMemo(() => ({ referralCode }), [referralCode]);
  return <ReferralContext.Provider value={value}>{children}</ReferralContext.Provider>;
}

export function useReferral(): ReferralContextValue {
  const ctx = useContext(ReferralContext);
  if (!ctx) throw new Error('useReferral must be used inside ReferralProvider');
  return ctx;
}

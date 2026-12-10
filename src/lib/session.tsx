import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Lifestyle, Mode, Preferences } from '@/types';
import { supabase } from './supabase';

type Session = { token: string | null; name: string; email: string; mode: Mode | null; onboarded: boolean; preferences: Preferences | null; lifestyle: Lifestyle; photos: string[]; bio: string };
const EMPTY: Session = { token: null, name: '', email: '', mode: null, onboarded: false, preferences: null, lifestyle: {}, photos: [], bio: '' };
type SessionValue = Session & { ready: boolean; update: (changes: Partial<Session>) => void; reset: () => void };
const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>(EMPTY);
  const [ready, setReady] = useState(false);
  const update = useCallback((changes: Partial<Session>) => setSession(old => ({ ...old, ...changes })), []);
  const reset = useCallback(() => { setSession(EMPTY); void supabase.auth.signOut(); }, []);

  useEffect(() => {
    let alive = true;
    const restore = async () => {
      const { data: { session: auth } } = await supabase.auth.getSession();
      if (auth?.user && alive) {
        const { data } = await supabase.from('profiles').select('*').eq('id', auth.user.id).maybeSingle();
        if (alive) setSession({
          token: auth.access_token, name: data?.full_name || String(auth.user.user_metadata?.full_name || ''),
          email: auth.user.email || '', mode: data?.mode || null, onboarded: Boolean(data?.onboarded),
          preferences: data?.area ? { area: data.area, budgetMin: Number(data.budget_min || 0), budgetMax: Number(data.budget_max || 0), moveIn: data.move_in || '', genderPref: data.gender_pref || 'Any', ageRange: data.age_range || '' } : null,
          lifestyle: data?.lifestyle || {}, photos: data?.photos || [], bio: data?.bio || '',
        });
      }
      if (alive) setReady(true);
    };
    void restore();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, auth) => {
      if (!auth) setSession(EMPTY);
      else setSession(old => ({ ...old, token: auth.access_token, email: auth.user.email || old.email }));
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  const value = useMemo(() => ({ ...session, ready, update, reset }), [session, ready, update, reset]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}

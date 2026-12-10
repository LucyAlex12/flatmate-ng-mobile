import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Lifestyle, Mode, Preferences } from '@/types';
import { getSecret, loadJson, removeSecret, saveJson, setSecret } from './localPersistence';

type Session = {
  token: string | null;
  refreshToken: string | null;
  name: string;
  email: string;
  phone: string;
  mode: Mode | null;
  onboarded: boolean;
  preferences: Preferences | null;
  lifestyle: Lifestyle;
  photos: string[];
  bio: string;
  dateOfBirth: string;
  gender: string;
};

const EMPTY: Session = {
  token: null,
  refreshToken: null,
  name: '',
  email: '',
  phone: '',
  mode: null,
  onboarded: false,
  preferences: null,
  lifestyle: {},
  photos: [],
  bio: '',
  dateOfBirth: '',
  gender: '',
};

type SessionValue = Session & {
  ready: boolean;
  update: (changes: Partial<Session>) => void;
  reset: () => void;
};

const SESSION_KEY = 'flatmate.session.v1';
const SESSION_TOKEN_KEY = 'flatmate.session.token.v1';
const SESSION_REFRESH_KEY = 'flatmate.session.refresh.v1';

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>(EMPTY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const saved = await loadJson<Partial<Omit<Session, 'token' | 'refreshToken'>> | null>(SESSION_KEY, null);
        const [token, refreshToken] = await Promise.all([
          getSecret(SESSION_TOKEN_KEY),
          getSecret(SESSION_REFRESH_KEY),
        ]);
        if (active && saved) setSession({ ...EMPTY, ...saved, token, refreshToken });
        else if (active) setSession({ ...EMPTY, token, refreshToken });
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const { token, refreshToken, ...persisted } = session;
    void saveJson(SESSION_KEY, persisted).catch((error) => {
      console.warn('Could not persist the FlatMate session:', error);
    });
    const writes = [
      token ? setSecret(SESSION_TOKEN_KEY, token) : removeSecret(SESSION_TOKEN_KEY),
      refreshToken ? setSecret(SESSION_REFRESH_KEY, refreshToken) : removeSecret(SESSION_REFRESH_KEY),
    ];
    void Promise.all(writes).catch((error) => {
      console.warn('Could not persist FlatMate authentication tokens:', error);
    });
  }, [session, ready]);

  const update = useCallback((changes: Partial<Session>) => {
    setSession((old) => ({ ...old, ...changes }));
  }, []);

  const reset = useCallback(() => setSession(EMPTY), []);
  const value = useMemo(() => ({ ...session, ready, update, reset }), [session, ready, update, reset]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}

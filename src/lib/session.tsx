import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Lifestyle, Mode, Preferences } from '@/types';
import { getSecret, loadJson, removeSecret, saveJson, setSecret } from './localPersistence';

type Session = {
  token: string | null;
  name: string;
  email: string;
  mode: Mode | null;
  onboarded: boolean;
  preferences: Preferences | null;
  lifestyle: Lifestyle;
  photos: string[];
  bio: string;
};

const EMPTY: Session = {
  token: null,
  name: '',
  email: '',
  mode: null,
  onboarded: false,
  preferences: null,
  lifestyle: {},
  photos: [],
  bio: '',
};

type SessionValue = Session & {
  ready: boolean;
  update: (changes: Partial<Session>) => void;
  reset: () => void;
};

const SESSION_KEY = 'flatmate.session.v1';
const SESSION_TOKEN_KEY = 'flatmate.session.token.v1';

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>(EMPTY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const saved = await loadJson<Partial<Omit<Session, 'token'>> | null>(SESSION_KEY, null);
        const token = await getSecret(SESSION_TOKEN_KEY);
        if (active && saved) setSession({ ...EMPTY, ...saved, token });
        else if (active) setSession({ ...EMPTY, token });
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const { token, ...persisted } = session;
    void saveJson(SESSION_KEY, persisted).catch((error) => {
      console.warn('Could not persist the FlatMate session:', error);
    });
    const tokenTask = token
      ? setSecret(SESSION_TOKEN_KEY, token)
      : removeSecret(SESSION_TOKEN_KEY);
    void tokenTask.catch((error) => {
      console.warn('Could not persist the FlatMate session token:', error);
    });
  }, [session, ready]);

  const update = useCallback((changes: Partial<Session>) => {
    setSession((old) => ({ ...old, ...changes }));
  }, []);

  const reset = useCallback(() => setSession(EMPTY), []);

  const value = useMemo(
    () => ({ ...session, ready, update, reset }),
    [session, ready, update, reset],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}

import { Platform } from 'react-native';

export async function loadJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = Platform.OS === 'web' && typeof window !== 'undefined'
      ? window.localStorage.getItem(key)
      : null;
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function saveJson<T>(key: string, value: T): Promise<void> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.localStorage.setItem(key, JSON.stringify(value));
  }
}

export async function getSecret(key: string): Promise<string | null> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  return (key === 'flatmate.session.token.v1' ? window.localStorage : window.sessionStorage).getItem(key);
}

export async function setSecret(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    (key === 'flatmate.session.token.v1' ? window.localStorage : window.sessionStorage).setItem(key, value);
  }
}

export async function removeSecret(key: string): Promise<void> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    (key === 'flatmate.session.token.v1' ? window.localStorage : window.sessionStorage).removeItem(key);
  }
}

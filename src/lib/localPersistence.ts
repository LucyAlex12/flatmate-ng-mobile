import { Platform } from 'react-native';
import Storage from 'expo-sqlite/kv-store';
import * as SecureStore from 'expo-secure-store';

function webStorage() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  return window.localStorage;
}

export async function loadJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const store = webStorage();
    const raw = store ? store.getItem(key) : await Storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function saveJson<T>(key: string, value: T): Promise<void> {
  const raw = JSON.stringify(value);
  const store = webStorage();
  if (store) store.setItem(key, raw);
  else await Storage.setItem(key, raw);
}

export async function getSecret(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') return null;
      return (key === 'flatmate.session.token.v1' ? window.localStorage : window.sessionStorage).getItem(key);
    }
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

export async function setSecret(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') (key === 'flatmate.session.token.v1' ? window.localStorage : window.sessionStorage).setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export async function removeSecret(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') (key === 'flatmate.session.token.v1' ? window.localStorage : window.sessionStorage).removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

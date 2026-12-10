import type {
  AppNotification,
  InterestLists,
  InterestStatus,
  Lifestyle,
  LoginResult,
  Match,
  Preferences,
  Profile,
} from '@/types';
import { API_URL, USE_MOCK_SERVER } from './config';
import { getSecret } from './localPersistence';
import * as mock from './mockServer';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await getSecret('flatmate.session.token.v1');
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`Server answered ${response.status} for ${path}`);
  }
  return (await response.json()) as T;
}

const post = <T>(path: string, body: unknown) =>
  request<T>(path, { method: 'POST', body: JSON.stringify(body) });

// ---- CONFIRMED in the Mock API PDF ----------------------------------------------------
export const getMyProfile = () => request<Profile>('/profiles/me');

// ---- auth (GUESS) ---------------------------------------------------------------------
export async function signUp(input: { name: string; email: string; password: string }) {
  if (USE_MOCK_SERVER) return mock.mockSignUp(input);
  await post('/auth/signup', input); // GUESS
}

// Returns a token (a long text that proves who you are).
export async function verifyCode(email: string, code: string): Promise<string> {
  if (USE_MOCK_SERVER) return mock.mockVerifyCode(email, code);
  const result = await post<{ token: string }>('/auth/verify', { email, code }); // GUESS
  return result.token;
}

export async function resendCode(email: string) {
  if (USE_MOCK_SERVER) return mock.mockResendCode(email);
  await post('/auth/resend-code', { email }); // GUESS
}

export async function login(email: string, password: string): Promise<LoginResult> {
  if (USE_MOCK_SERVER) return mock.mockLogin(email, password);
  return post<LoginResult>('/auth/login', { email, password }); // GUESS
}

// ---- onboarding (GUESS) ---------------------------------------------------------------
export async function savePreferences(prefs: Preferences) {
  if (USE_MOCK_SERVER) return mock.mockSavePreferences(prefs);
  await request('/profiles/me/preferences', { method: 'PATCH', body: JSON.stringify(prefs) }); // GUESS
}

export async function saveLifestyle(answers: Lifestyle) {
  if (USE_MOCK_SERVER) return mock.mockSaveLifestyle(answers);
  await request('/profiles/me/lifestyle', { method: 'PATCH', body: JSON.stringify(answers) }); // GUESS
}

// TODO(you): photos usually upload as multipart form data, not JSON. Ask the backend
// team how, then change this. For now it only sends the bio and the photo count.
export async function saveProfile(input: { photos: string[]; bio: string }) {
  if (USE_MOCK_SERVER) return mock.mockSaveProfile(input);
  await request('/profiles/me', {
    method: 'PATCH',
    body: JSON.stringify({ bio: input.bio, photoCount: input.photos.length }), // GUESS
  });
}

// ---- matches (GUESS) ------------------------------------------------------------------
export async function getMatches(): Promise<Match[]> {
  if (USE_MOCK_SERVER) return mock.mockGetMatches();
  return request<Match[]>('/matches'); // GUESS: the server may wrap it as { data: [...] }
}

export async function getMatch(id: string): Promise<Match> {
  if (USE_MOCK_SERVER) return mock.mockGetMatch(id);
  return request<Match>(`/matches/${id}`); // GUESS
}

export async function showInterest(id: string): Promise<InterestStatus> {
  if (USE_MOCK_SERVER) return mock.mockShowInterest(id);
  const result = await post<{ mutual: boolean }>(`/matches/${id}/interest`, {}); // GUESS
  return result.mutual ? 'mutual' : 'waiting';
}

export async function getInterests(): Promise<InterestLists> {
  if (USE_MOCK_SERVER) return mock.mockGetInterests();
  return request<InterestLists>('/interests'); // GUESS: "mine" and "inbound" may be two endpoints
}

export async function cancelInterest(id: string) {
  if (USE_MOCK_SERVER) return mock.mockCancelInterest(id);
  await request(`/matches/${id}/interest`, { method: 'DELETE' }); // GUESS
}

export async function getInterestStatus(id: string): Promise<InterestStatus | null> {
  if (USE_MOCK_SERVER) return mock.mockGetInterestStatus(id);
  return null; // TODO(you): the real API may include this on GET /matches/:id
}

// ---- safety (GUESS) -------------------------------------------------------------------
export async function blockUser(id: string) {
  if (USE_MOCK_SERVER) return mock.mockBlockUser(id);
  await post(`/users/${id}/block`, {}); // GUESS
}

export async function reportUser(id: string, reason: string) {
  if (USE_MOCK_SERVER) return mock.mockReportUser(id, reason);
  await post(`/users/${id}/report`, { reason }); // GUESS
}

// ---- notifications (GUESS) ------------------------------------------------------------
export async function getNotifications(): Promise<AppNotification[]> {
  if (USE_MOCK_SERVER) return mock.mockGetNotifications();
  return request<AppNotification[]>('/notifications'); // GUESS
}

export async function markNotificationRead(id: string | 'all') {
  if (USE_MOCK_SERVER) return mock.mockMarkNotificationRead(id);
  await request(`/notifications/${id}/read`, { method: 'PATCH' }); // GUESS
}

export async function deleteNotification(id: string) {
  if (USE_MOCK_SERVER) return mock.mockDeleteNotification(id);
  await request(`/notifications/${id}`, { method: 'DELETE' }); // GUESS
}

export async function getUnreadCount(): Promise<number> {
  if (USE_MOCK_SERVER) return mock.mockUnreadCount();
  const list = await request<AppNotification[]>('/notifications'); // GUESS
  return list.filter((n) => !n.read).length;
}

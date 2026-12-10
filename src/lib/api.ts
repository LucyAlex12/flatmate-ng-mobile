import type {
  AppNotification,
  Interest,
  InterestLists,
  InterestStatus,
  Lifestyle,
  LoginResult,
  Match,
  Preferences,
  Profile,
} from '@/types';
import { API_URL, USE_MOCK_SERVER } from './config';
import { getSecret, removeSecret, setSecret } from './localPersistence';
import * as mock from './mockServer';

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type ApiEnvelope<T> = { success?: boolean; message?: string; data?: T };

async function readJson(response: Response): Promise<any> {
  try { return await response.json(); } catch { return null; }
}

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = await getSecret('flatmate.session.refresh.v1');
  if (!refreshToken) return null;

  try {
    const response = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    const payload = await readJson(response);
    if (!response.ok || !payload?.data?.accessToken) {
      await Promise.all([
        removeSecret('flatmate.session.token.v1'),
        removeSecret('flatmate.session.refresh.v1'),
      ]);
      return null;
    }
    await Promise.all([
      setSecret('flatmate.session.token.v1', payload.data.accessToken),
      setSecret('flatmate.session.refresh.v1', payload.data.refreshToken),
    ]);
    return payload.data.accessToken as string;
  } catch {
    return null;
  }
}

async function requestData<T>(
  path: string,
  options: RequestInit = {},
  authenticated = true,
): Promise<T> {
  const bodyIsForm = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(bodyIsForm ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string> | undefined),
  };
  let token = authenticated ? await getSecret('flatmate.session.token.v1') : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let response = await fetch(`${API_URL}${path}`, { ...options, headers });
  let payload = await readJson(response);

  if (response.status === 401 && authenticated) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      headers.Authorization = `Bearer ${refreshed}`;
      response = await fetch(`${API_URL}${path}`, { ...options, headers });
      payload = await readJson(response);
    }
  }

  if (!response.ok) {
    throw new ApiError(payload?.message || `Request failed (${response.status}).`, response.status);
  }

  const envelope = payload as ApiEnvelope<T> | null;
  return (envelope && Object.prototype.hasOwnProperty.call(envelope, 'data')
    ? envelope.data
    : payload) as T;
}

const get = <T>(path: string) => requestData<T>(path);
const post = <T>(path: string, body: unknown) =>
  requestData<T>(path, { method: 'POST', body: JSON.stringify(body) });
const patch = <T>(path: string, body: unknown) =>
  requestData<T>(path, { method: 'PATCH', body: JSON.stringify(body) });

function normalizePhone(phone: string): string {
  const digits = phone.trim().replace(/[\s()-]/g, '');
  if (digits.startsWith('+')) return digits;
  if (digits.startsWith('234')) return `+${digits}`;
  if (digits.startsWith('0')) return `+234${digits.slice(1)}`;
  return digits;
}

function toDateOnly(daysFromNow: number): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + daysFromNow);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function preferencesToBackend(value: Preferences) {
  const move = value.moveIn === 'Right away' ? 0
    : value.moveIn === 'Within a month' ? 30
    : value.moveIn === '1 to 3 months' ? 60 : 60;
  const gender = value.genderPref === 'Female only' ? 'FEMALE'
    : value.genderPref === 'Male only' ? 'MALE' : 'ANY';
  const [minAgeText, maxAgeText] = value.ageRange.endsWith('+')
    ? [value.ageRange.slice(0, -1), '']
    : value.ageRange.split('-');
  return {
    preferredCity: 'Lagos',
    preferredLocations: [value.area],
    minBudget: value.budgetMin,
    maxBudget: value.budgetMax,
    accommodationType: value.accommodationType || 'SHARED_APARTMENT',
    moveInDate: toDateOnly(move),
    moveInFlexibilityDays: move === 0 ? 0 : value.moveIn === 'Not sure yet' ? 60 : 30,
    preferredGender: gender,
    ...(minAgeText ? { minAge: Number(minAgeText) } : {}),
    ...(maxAgeText ? { maxAge: Number(maxAgeText) } : {}),
  };
}

function preferencesFromBackend(value: any): Preferences {
  const days = value.moveInDate
    ? Math.ceil((new Date(`${value.moveInDate}T12:00:00`).getTime() - new Date().setHours(12, 0, 0, 0)) / 86400000)
    : 0;
  const ageRange = value.minAge == null ? ''
    : value.maxAge == null ? `${value.minAge}+` : `${value.minAge}-${value.maxAge}`;
  return {
    area: value.preferredLocations?.[0] || value.preferredCity || '',
    budgetMin: Number(value.minBudget || 0),
    budgetMax: Number(value.maxBudget || 0),
    moveIn: days <= 7 ? 'Right away' : days <= 40 ? 'Within a month' : '1 to 3 months',
    genderPref: value.preferredGender === 'FEMALE' ? 'Female only'
      : value.preferredGender === 'MALE' ? 'Male only' : 'Any',
    ageRange,
    accommodationType: value.accommodationType || 'SHARED_APARTMENT',
  };
}

const enumMap: Record<string, Record<string, string>> = {
  cleanliness: { 'Very clean': 'VERY_CLEAN', Clean: 'CLEAN', Average: 'MODERATE', Relaxed: 'RELAXED' },
  noise: { 'Very quiet': 'LOW', Moderate: 'MODERATE', 'I don’t mind noise': 'HIGH' },
  guests: { Never: 'NEVER', Sometimes: 'OCCASIONAL', Often: 'FREQUENT' },
  smoking: { 'Non-smoker': 'NO', 'Smokes outside only': 'OCCASIONALLY', Smoker: 'YES' },
  pets: { 'Love pets': 'YES', 'Okay with pets': 'YES', 'No pets please': 'NO' },
  privacy: { 'Very private': 'LOW', Balanced: 'MODERATE', 'Social / Open': 'HIGH' },
  cooking: { Daily: 'FREQUENT', 'Few times a week': 'OCCASIONAL', Rarely: 'OCCASIONAL', Never: 'NEVER' },
  kitchen: { 'Wash immediately': 'CLEANS_AFTER_USE', 'Shared responsibility': 'CLEANS_AFTER_USE', 'Wash later': 'CLEANS_LATER' },
  sleep: { 'Early bird': 'EARLY', 'Regular hours': 'NIGHT', 'Night owl': 'LATE_NIGHT' },
  workSchedule: { 'Day schedule': 'DAY', 'Night shift': 'NIGHT', Flexible: 'FLEXIBLE', 'Remote work': 'REMOTE' },
};

function lifestyleToBackend(value: Lifestyle) {
  const pick = (key: string, fallback: string) => enumMap[key]?.[value[key]] || fallback;
  return {
    cleanliness: pick('cleanliness', 'MODERATE'),
    noiseTolerance: pick('noise', 'MODERATE'),
    visitors: pick('guests', 'OCCASIONAL'),
    smoking: pick('smoking', 'NO'),
    pets: pick('pets', 'NO'),
    paysBillsOnTime: value.paysBillsOnTime !== 'No',
    privacyPreference: pick('privacy', 'MODERATE'),
    cookingHabits: pick('cooking', 'OCCASIONAL'),
    kitchenHabits: pick('kitchen', 'CLEANS_AFTER_USE'),
    workSchedule: pick('workSchedule', 'FLEXIBLE'),
    sleepTime: pick('sleep', 'NIGHT'),
  };
}

function lifestyleFromBackend(value: any): Lifestyle {
  const reverse: Record<string, Record<string, string>> = {
    cleanliness: { VERY_CLEAN: 'Very clean', CLEAN: 'Clean', MODERATE: 'Average', RELAXED: 'Relaxed' },
    noise: { LOW: 'Very quiet', MODERATE: 'Moderate', HIGH: 'I don’t mind noise' },
    guests: { NEVER: 'Never', RARELY: 'Sometimes', OCCASIONAL: 'Sometimes', FREQUENT: 'Often' },
    smoking: { NO: 'Non-smoker', OCCASIONALLY: 'Smokes outside only', YES: 'Smoker' },
    pets: { NO: 'No pets please', YES: 'Okay with pets' },
    privacy: { LOW: 'Very private', MODERATE: 'Balanced', HIGH: 'Social / Open' },
    cooking: { NEVER: 'Never', OCCASIONAL: 'Few times a week', FREQUENT: 'Daily' },
    kitchen: { CLEANS_AFTER_USE: 'Wash immediately', CLEANS_LATER: 'Wash later', NEEDS_REMINDING: 'Wash later' },
    sleep: { EARLY: 'Early bird', NIGHT: 'Regular hours', LATE_NIGHT: 'Night owl' },
    workSchedule: { DAY: 'Day schedule', NIGHT: 'Night shift', FLEXIBLE: 'Flexible', REMOTE: 'Remote work' },
  };
  return {
    bills: '',
    cleanliness: reverse.cleanliness[value.cleanliness] || 'Average',
    cooking: reverse.cooking[value.cookingHabits] || 'Few times a week',
    kitchen: reverse.kitchen[value.kitchenHabits] || 'Wash immediately',
    privacy: reverse.privacy[value.privacyPreference] || 'Balanced',
    noise: reverse.noise[value.noiseTolerance] || 'Moderate',
    guests: reverse.guests[value.visitors] || 'Sometimes',
    smoking: reverse.smoking[value.smoking] || 'Non-smoker',
    pets: reverse.pets[value.pets] || 'No pets please',
    sleep: reverse.sleep[value.sleepTime] || 'Regular hours',
    paysBillsOnTime: value.paysBillsOnTime ? 'Yes' : 'No',
    workSchedule: reverse.workSchedule[value.workSchedule] || 'Flexible',
  };
}

async function optionalGet<T>(path: string): Promise<T | null> {
  try { return await get<T>(path); }
  catch (error) { if (error instanceof ApiError && error.status === 404) return null; throw error; }
}

type BackendUser = { id: string; fullName: string; email: string; phone: string; role?: string | null; hasSelectedUserType?: boolean };

async function authenticate(email: string, password: string): Promise<LoginResult> {
  const result = await post<any>('/auth/login', { email: email.trim().toLowerCase(), password });
  const accessToken = result.accessToken as string;
  const refreshToken = result.refreshToken as string;
  await Promise.all([
    setSecret('flatmate.session.token.v1', accessToken),
    setSecret('flatmate.session.refresh.v1', refreshToken),
  ]);

  const user = result.user as BackendUser;
  const [profile, preference, lifestyle] = await Promise.all([
    optionalGet<any>('/profiles/me'),
    optionalGet<any>('/preferences/me'),
    optionalGet<any>('/lifestyle-preferences/me'),
  ]);
  const mode = user.role === 'ROOM_HAVER' ? 'haver' : user.role === 'ROOM_SEEKER' ? 'seeker' : null;
  const preferences = preference ? preferencesFromBackend(preference) : null;
  const lifestyleAnswers = lifestyle ? lifestyleFromBackend(lifestyle) : {};
  const photos = (profile?.profilePhotos || []).map((photo: any) => photo.url).filter(Boolean);
  const onboarded = Boolean(mode && preferences && lifestyle && profile);
  const nextStep = onboarded ? null : !mode ? '/mode'
    : !preferences ? '/preferences' : !lifestyle ? '/lifestyle' : '/about';

  return {
    token: accessToken,
    refreshToken,
    name: user.fullName || '',
    email: user.email || email,
    phone: user.phone || '',
    onboarded,
    nextStep,
    ...(mode ? { mode } : {}),
    ...(preferences ? { preferences } : {}),
    ...(lifestyle ? { lifestyle: lifestyleAnswers } : {}),
    ...(profile ? {
      bio: String(profile.bio || ''),
      dateOfBirth: String(profile.dateOfBirth || ''),
      gender: String(profile.gender || ''),
      photos,
    } : {}),
  };
}

export async function signUp(input: { name: string; email: string; phone: string; password: string }): Promise<LoginResult> {
  if (USE_MOCK_SERVER) {
    await mock.mockSignUp({ name: input.name, email: input.email, password: input.password });
    const result = await mock.mockLogin(input.email, input.password);
    return {
      token: result.token, refreshToken: '', name: result.name, email: result.email,
      phone: input.phone, onboarded: result.onboarded,
      nextStep: result.onboarded ? null : '/mode',
      ...(result.mode ? { mode: result.mode } : {}),
      ...(result.preferences ? { preferences: result.preferences } : {}),
      ...(result.lifestyle ? { lifestyle: result.lifestyle } : {}),
      ...(result.bio ? { bio: result.bio } : {}),
    };
  }

  await post('/auth/register', {
    fullName: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    phone: normalizePhone(input.phone),
    password: input.password,
    acceptTerms: true,
    acceptPrivacyPolicy: true,
  });
  // The backend currently creates a verification token but does not deliver or return it.
  // It allows authenticated login without email verification, so proceed with the real account.
  return authenticate(input.email, input.password);
}

export async function login(email: string, password: string): Promise<LoginResult> {
  if (USE_MOCK_SERVER) {
    const result = await mock.mockLogin(email, password);
    return {
      token: result.token, refreshToken: '', name: result.name, email: result.email,
      phone: '', onboarded: result.onboarded, nextStep: result.onboarded ? null : '/mode',
      ...(result.mode ? { mode: result.mode } : {}),
      ...(result.preferences ? { preferences: result.preferences } : {}),
      ...(result.lifestyle ? { lifestyle: result.lifestyle } : {}),
      ...(result.bio ? { bio: result.bio } : {}),
    };
  }
  return authenticate(email, password);
}

export async function selectUserType(mode: 'seeker' | 'haver'): Promise<void> {
  if (USE_MOCK_SERVER) return;
  await patch('/auth/select-user-type', { userType: mode === 'haver' ? 'ROOM_HAVER' : 'ROOM_SEEKER' });
}

export async function savePreferences(prefs: Preferences): Promise<void> {
  if (USE_MOCK_SERVER) return mock.mockSavePreferences(prefs);
  const payload = preferencesToBackend(prefs);
  const existing = await optionalGet<any>('/preferences/me');
  if (existing) await patch('/preferences/me', payload);
  else await post('/preferences', payload);
}

export async function saveLifestyle(answers: Lifestyle): Promise<void> {
  if (USE_MOCK_SERVER) return mock.mockSaveLifestyle(answers);
  const payload = lifestyleToBackend(answers);
  const existing = await optionalGet<any>('/lifestyle-preferences/me');
  if (existing) await patch('/lifestyle-preferences/me', payload);
  else await post('/lifestyle-preferences', payload);
}

export type SavedProfile = { photos: string[]; photoWarning?: string };

export async function saveProfile(input: {
  photos: string[];
  bio: string;
  fullName: string;
  dateOfBirth: string;
  gender: string;
  phone: string;
}): Promise<SavedProfile> {
  if (USE_MOCK_SERVER) {
    await mock.mockSaveProfile(input);
    return { photos: input.photos };
  }

  const profilePayload = {
    fullName: input.fullName,
    dateOfBirth: input.dateOfBirth,
    gender: input.gender,
    bio: input.bio || null,
    city: 'Lagos',
    phone: normalizePhone(input.phone),
  };
  const existing = await optionalGet<any>('/profiles/me');
  const saved = existing
    ? await patch<any>('/profiles/me', profilePayload)
    : await post<any>('/profiles', profilePayload);

  const remotePhotos: string[] = (saved?.profilePhotos || []).map((photo: any) => photo.url).filter(Boolean);
  const pendingPhotos = input.photos.filter((uri) => !uri.startsWith('http'));
  if (pendingPhotos.length === 0) return { photos: remotePhotos };

  try {
    const form = new FormData();
    for (let i = 0; i < pendingPhotos.length; i += 1) {
      const uri = pendingPhotos[i];
      if (typeof window !== 'undefined' && uri.startsWith('blob:')) {
        const blob = await (await fetch(uri)).blob();
        form.append('photos', blob, `profile-${i + 1}.jpg`);
      } else {
        form.append('photos', { uri, name: `profile-${i + 1}.jpg`, type: 'image/jpeg' } as any);
      }
    }
    const upload = await requestData<any>('/profiles/me/photos', { method: 'POST', body: form });
    return { photos: (upload?.profilePhotos || []).map((photo: any) => photo.url).filter(Boolean) };
  } catch (error) {
    return {
      photos: remotePhotos,
      photoWarning: error instanceof Error ? error.message : 'Profile saved, but photo upload is not available yet.',
    };
  }
}

function publicProfileToMatch(profile: any): Match {
  const gender = profile.gender === 'FEMALE' ? 'Female' : 'Male';
  const photos = profile.profilePhotos || [];
  return {
    id: profile.userId,
    userId: profile.userId,
    name: profile.fullName || 'FlatMate',
    age: Number(profile.age || 0),
    gender,
    mode: 'seeker',
    work: 'Not provided',
    score: 0,
    area: profile.city || 'Lagos',
    budgetMin: 0,
    budgetMax: 0,
    moveIn: 'Not provided',
    verified: Boolean(profile.verified?.identity || profile.verified?.workplace),
    bio: profile.bio || '',
    photoUrl: photos[0]?.url,
    reasons: [],
    parts: [],
    warnings: [],
    lifestyle: {},
  };
}

export async function getMatches(): Promise<Match[]> {
  if (USE_MOCK_SERVER) return mock.mockGetMatches();
  const result = await get<any>('/matches');
  const pairs: any[] = result.matches || [];
  const userId = (await get<any>('/auth/me'))?.user?.id;
  const otherIds = pairs.map((pair) => pair.userOneId === userId ? pair.userTwoId : pair.userOneId);
  return Promise.all(otherIds.map(async (id) => publicProfileToMatch(await get<any>(`/profiles/${id}`))));
}

export async function getMatch(id: string): Promise<Match> {
  if (USE_MOCK_SERVER) return mock.mockGetMatch(id);
  return publicProfileToMatch(await get<any>(`/profiles/${id}`));
}

export async function showInterest(id: string): Promise<InterestStatus> {
  if (USE_MOCK_SERVER) return mock.mockShowInterest(id);
  const result = await post<any>(`/interests/${id}`, {});
  return result.isMutual ? 'mutual' : 'waiting';
}

export async function getInterests(): Promise<InterestLists> {
  if (USE_MOCK_SERVER) return mock.mockGetInterests();
  const [sent, received] = await Promise.all([get<any>('/interests/sent'), get<any>('/interests/received')]);
  const mine: Interest[] = await Promise.all((sent.interests || []).map(async (item: any) => ({
    match: publicProfileToMatch(await get<any>(`/profiles/${item.receiverId}`)),
    status: 'waiting' as InterestStatus,
  })));
  const inbound: Interest[] = await Promise.all((received.interests || []).map(async (item: any) => ({
    match: publicProfileToMatch(await get<any>(`/profiles/${item.senderId}`)),
    status: 'waiting' as InterestStatus,
  })));
  return { mine, inbound };
}

export async function cancelInterest(id: string): Promise<void> {
  if (USE_MOCK_SERVER) return mock.mockCancelInterest(id);
  throw new ApiError('The backend does not currently provide an endpoint to cancel a sent interest.', 501);
}

export async function getInterestStatus(id: string): Promise<InterestStatus | null> {
  if (USE_MOCK_SERVER) return mock.mockGetInterestStatus(id);
  const [sent, matches] = await Promise.all([get<any>('/interests/sent'), get<any>('/matches')]);
  if ((matches.matches || []).some((item: any) => item.userOneId === id || item.userTwoId === id)) return 'mutual';
  return (sent.interests || []).some((item: any) => item.receiverId === id && item.status === 'INTERESTED') ? 'waiting' : null;
}

export async function blockUser(id: string): Promise<void> {
  if (USE_MOCK_SERVER) return mock.mockBlockUser(id);
  await post(`/blocks/${id}`, {});
}

export async function reportUser(id: string, reason: string): Promise<void> {
  if (USE_MOCK_SERVER) return mock.mockReportUser(id, reason);
  await post(`/reports/${id}`, { reason, description: reason });
}

function notificationFromBackend(item: any): AppNotification {
  const created = item.createdAt ? new Date(item.createdAt) : new Date();
  const today = new Date();
  const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
  const day = created.toDateString() === today.toDateString() ? 'Today'
    : created.toDateString() === yesterday.toDateString() ? 'Yesterday' : 'Earlier';
  const type = String(item.type || '').toUpperCase();
  const kind = type.includes('MATCH') ? 'match'
    : type.includes('INTEREST') ? 'interest'
    : type.includes('VERIF') ? 'verified' : 'tip';
  return {
    id: item.id,
    kind,
    title: item.title || 'FlatMate NG',
    body: item.message || '',
    day,
    time: created.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    read: Boolean(item.readAt),
    ...(item.data?.matchId ? { matchId: item.data.matchId } : {}),
  };
}

export async function getNotifications(): Promise<AppNotification[]> {
  if (USE_MOCK_SERVER) return mock.mockGetNotifications();
  const result = await get<any>('/notifications?page=1&limit=100');
  return (result.items || []).map(notificationFromBackend);
}

export async function markNotificationRead(id: string | 'all'): Promise<void> {
  if (USE_MOCK_SERVER) return mock.mockMarkNotificationRead(id);
  if (id === 'all') await patch('/notifications/read-all', {});
  else await patch(`/notifications/${id}/read`, {});
}

export async function deleteNotification(id: string): Promise<void> {
  if (USE_MOCK_SERVER) return mock.mockDeleteNotification(id);
  // The deployed backend supports mark-read but has no delete-notification route.
  console.info('Notification delete is not supported by the backend yet:', id);
}

export async function getUnreadCount(): Promise<number> {
  if (USE_MOCK_SERVER) return mock.mockUnreadCount();
  const items = await getNotifications();
  return items.filter((item) => !item.read).length;
}

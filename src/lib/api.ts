import type { AppNotification, Interest, InterestLists, InterestStatus, Lifestyle, LoginResult, Match, Mode, Preferences, Profile } from '@/types';
import { PROFILE_PHOTO_BUCKET } from './config';
import { scoreMatch, type Person } from './matching';
import { supabase } from './supabase';

function fail(error: { message: string } | null): void { if (error) throw new Error(error.message); }
async function currentUser() {
  const { data, error } = await supabase.auth.getUser(); fail(error);
  if (!data.user) throw new Error('Please sign in to continue.');
  return data.user;
}
function mapProfile(row: any): Match {
  return {
    id: row.id, name: row.full_name || 'FlatMate member', age: Number(row.age ?? 0),
    gender: ['Male', 'Female', 'Other', 'Prefer not to say'].includes(row.gender) ? row.gender : 'Other',
    mode: row.mode === 'haver' ? 'haver' : 'seeker', work: row.work || 'Not shared',
    score: 50, area: row.area || 'Not specified', budgetMin: Number(row.budget_min ?? 0),
    budgetMax: Number(row.budget_max ?? 0), moveIn: row.move_in || 'Flexible',
    verified: Boolean(row.verified), bio: row.bio || '', photoUrl: row.photos?.[0] || undefined,
    reasons: [], parts: [], warnings: [], lifestyle: (row.lifestyle ?? {}) as Lifestyle,
  };
}
export async function getMyProfile(): Promise<Profile> {
  const user = await currentUser();
  const { data, error } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  fail(error); return data as Profile;
}
export async function signUp(input: { name: string; email: string; password: string }) {
  const { error } = await supabase.auth.signUp({ email: input.email.trim().toLowerCase(), password: input.password, options: { data: { full_name: input.name.trim() }, emailRedirectTo: 'flatmatemobile://auth/callback' } });
  fail(error);
}
export async function verifyCode(email: string, code: string): Promise<string> {
  const { data, error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'signup' });
  fail(error);
  if (!data.session) throw new Error('Verification succeeded, but no session was created. Please sign in.');
  return data.session.access_token;
}
export async function resendCode(email: string) {
  const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim().toLowerCase() }); fail(error);
}
export async function login(email: string, password: string): Promise<LoginResult> {
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password }); fail(error);
  if (!data.user || !data.session) throw new Error('Unable to create a signed-in session.');
  const { data: p, error: pe } = await supabase.from('profiles').select('*').eq('id', data.user.id).maybeSingle(); fail(pe);
  return {
    token: data.session.access_token, name: p?.full_name || String(data.user.user_metadata?.full_name || ''),
    email: data.user.email || email, onboarded: Boolean(p?.onboarded),
    ...(p?.mode ? { mode: p.mode as Mode } : {}),
    ...(p?.area ? { preferences: { area: p.area, budgetMin: Number(p.budget_min || 0), budgetMax: Number(p.budget_max || 0), moveIn: p.move_in || '', genderPref: p.gender_pref || 'Any', ageRange: p.age_range || '' } } : {}),
    ...(p?.lifestyle ? { lifestyle: p.lifestyle as Lifestyle } : {}), ...(p?.bio ? { bio: p.bio } : {}), ...(p?.photos ? { photos: p.photos as string[] } : {}),
  };
}
export async function savePreferences(prefs: Preferences, mode?: Mode | null) {
  const user = await currentUser();
  const { error } = await supabase.from('profiles').upsert({
    id: user.id, full_name: String(user.user_metadata?.full_name || ''),
    mode: mode || null, area: prefs.area, budget_min: prefs.budgetMin, budget_max: prefs.budgetMax,
    move_in: prefs.moveIn, gender_pref: prefs.genderPref, age_range: prefs.ageRange, updated_at: new Date().toISOString(),
  }, { onConflict: 'id' }); fail(error);
}
export async function saveLifestyle(answers: Lifestyle) {
  const user = await currentUser();
  const { error } = await supabase.from('profiles').update({ lifestyle: answers, updated_at: new Date().toISOString() }).eq('id', user.id); fail(error);
}
export async function saveProfile(input: { photos: string[]; bio: string; age?: number; gender?: string }) {
  const user = await currentUser(); const urls: string[] = [];
  for (let i = 0; i < input.photos.length; i++) {
    const uri = input.photos[i];
    if (uri.startsWith('https://')) { urls.push(uri); continue; }
    const response = await fetch(uri); if (!response.ok) throw new Error('Could not read a selected photo.');
    const blob = await response.blob(); const mime = blob.type || 'image/jpeg';
    const ext = mime.split('/')[1] || 'jpg'; const path = `${user.id}/${Date.now()}-${i}.${ext}`;
    const { error } = await supabase.storage.from(PROFILE_PHOTO_BUCKET).upload(path, blob, { contentType: mime, upsert: true }); fail(error);
    urls.push(supabase.storage.from(PROFILE_PHOTO_BUCKET).getPublicUrl(path).data.publicUrl);
  }
  const { error } = await supabase.from('profiles').upsert({
    id: user.id, full_name: String(user.user_metadata?.full_name || ''),
    photos: urls, bio: input.bio.trim(), ...(input.age ? { age: input.age } : {}), ...(input.gender ? { gender: input.gender } : {}), onboarded: true, verified: Boolean(user.email_confirmed_at), updated_at: new Date().toISOString(),
  }, { onConflict: 'id' }); fail(error);
}
async function getPeople(ids: string[]): Promise<Match[]> {
  if (!ids.length) return [];
  const { data, error } = await supabase.from('profiles').select('*').in('id', ids); fail(error);
  return (data ?? []).map(mapProfile);
}
export async function getMatches(): Promise<Match[]> {
  const user = await currentUser();
  const [meResult, blockResult, peopleResult] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('blocks').select('user_id,blocked_profile_id').or(`user_id.eq.${user.id},blocked_profile_id.eq.${user.id}`),
    supabase.from('profiles').select('*').eq('onboarded', true).neq('id', user.id),
  ]);
  fail(meResult.error); fail(blockResult.error); fail(peopleResult.error);
  const hidden = new Set((blockResult.data ?? []).map((b: any) => b.user_id === user.id ? b.blocked_profile_id : b.user_id));
  const p = meResult.data;
  const preferences: Preferences | null = p?.area ? { area: p.area, budgetMin: Number(p.budget_min || 0), budgetMax: Number(p.budget_max || 0), moveIn: p.move_in || '', genderPref: p.gender_pref || 'Any', ageRange: p.age_range || '' } : null;
  return (peopleResult.data ?? []).filter((row: any) => !hidden.has(row.id)).map((row: any) =>
    scoreMatch(mapProfile(row) as Person, { preferences, lifestyle: (p?.lifestyle ?? {}) as Lifestyle }),
  ).sort((a, b) => b.score - a.score);
}
export async function getMatch(id: string): Promise<Match> {
  const user = await currentUser();
  const [personResult, ownResult, blockResult] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', id).single(),
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('blocks').select('user_id,blocked_profile_id').or(`user_id.eq.${user.id},blocked_profile_id.eq.${user.id}`),
  ]);
  fail(personResult.error); fail(ownResult.error); fail(blockResult.error);
  if ((blockResult.data ?? []).some((b: any) => b.user_id === id || b.blocked_profile_id === id)) {
    throw new Error('This profile is no longer available.');
  }
  const p = ownResult.data;
  const preferences: Preferences | null = p?.area ? { area: p.area, budgetMin: Number(p.budget_min || 0), budgetMax: Number(p.budget_max || 0), moveIn: p.move_in || '', genderPref: p.gender_pref || 'Any', ageRange: p.age_range || '' } : null;
  return scoreMatch(mapProfile(personResult.data) as Person, { preferences, lifestyle: (p?.lifestyle ?? {}) as Lifestyle });
}
export async function showInterest(id: string): Promise<InterestStatus> {
  const user = await currentUser();
  const { error } = await supabase.from('interests').upsert({ user_id: user.id, target_profile_id: id }, { onConflict: 'user_id,target_profile_id' }); fail(error);
  const { data, error: e } = await supabase.from('interests').select('id').eq('user_id', id).eq('target_profile_id', user.id).maybeSingle(); fail(e);
  return data ? 'mutual' : 'waiting';
}
export async function getInterests(): Promise<InterestLists> {
  const user = await currentUser();
  const [mineResult, inboundResult] = await Promise.all([
    supabase.from('interests').select('target_profile_id').eq('user_id', user.id),
    supabase.from('interests').select('user_id').eq('target_profile_id', user.id),
  ]);
  fail(mineResult.error); fail(inboundResult.error);
  const [blockResult] = await Promise.all([
    supabase.from('blocks').select('user_id,blocked_profile_id').or(`user_id.eq.${user.id},blocked_profile_id.eq.${user.id}`),
  ]);
  fail(blockResult.error);
  const blockedIds = new Set((blockResult.data ?? []).map((b: any) => b.user_id === user.id ? b.blocked_profile_id : b.user_id));
  const mineIds = (mineResult.data ?? []).map((r: any) => r.target_profile_id).filter((id: string) => !blockedIds.has(id));
  const inboundIds = (inboundResult.data ?? []).map((r: any) => r.user_id).filter((id: string) => !blockedIds.has(id));
  const [minePeople, inboundPeople] = await Promise.all([getPeople(mineIds), getPeople(inboundIds)]);
  const mineSet = new Set(mineIds), inboundSet = new Set(inboundIds);
  return {
    mine: minePeople.map(match => ({ match, status: inboundSet.has(match.id) ? 'mutual' : 'waiting' })),
    inbound: inboundPeople.map(match => ({ match, status: mineSet.has(match.id) ? 'mutual' : 'waiting' })),
  };
}
export async function cancelInterest(id: string) {
  const user = await currentUser();
  const { error } = await supabase.from('interests').delete().eq('user_id', user.id).eq('target_profile_id', id); fail(error);
}
export async function getInterestStatus(id: string): Promise<InterestStatus | null> {
  const user = await currentUser();
  const { data, error } = await supabase.from('interests').select('id').eq('user_id', user.id).eq('target_profile_id', id).maybeSingle(); fail(error);
  if (!data) return null;
  const { data: inbound, error: e } = await supabase.from('interests').select('id').eq('user_id', id).eq('target_profile_id', user.id).maybeSingle(); fail(e);
  return inbound ? 'mutual' : 'waiting';
}
export async function blockUser(id: string) {
  const user = await currentUser();
  const { error } = await supabase.from('blocks').upsert({ user_id: user.id, blocked_profile_id: id }, { onConflict: 'user_id,blocked_profile_id' }); fail(error);
  await cancelInterest(id);
}
export async function reportUser(id: string, reason: string) {
  const user = await currentUser();
  const { error } = await supabase.from('reports').insert({ reporter_id: user.id, reported_profile_id: id, reason }); fail(error);
}
export async function getNotifications(): Promise<AppNotification[]> {
  const user = await currentUser();
  const { data, error } = await supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }); fail(error);
  return (data ?? []).map((n: any) => ({
    id: n.id, kind: n.kind, title: n.title, body: n.body,
    day: new Date(n.created_at).toDateString() === new Date().toDateString() ? 'Today' : 'Earlier',
    time: new Date(n.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
    read: n.read, matchId: n.match_id || undefined,
  }));
}
export async function markNotificationRead(id: string | 'all') {
  const user = await currentUser(); let query = supabase.from('notifications').update({ read: true }).eq('user_id', user.id);
  if (id !== 'all') query = query.eq('id', id); const { error } = await query; fail(error);
}
export async function deleteNotification(id: string) {
  const user = await currentUser(); const { error } = await supabase.from('notifications').delete().eq('id', id).eq('user_id', user.id); fail(error);
}
export async function getUnreadCount(): Promise<number> {
  const user = await currentUser(); const { count, error } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('read', false); fail(error);
  return count ?? 0;
}

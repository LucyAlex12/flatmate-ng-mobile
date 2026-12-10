import { useEffect, useRef } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { EmailOtpType } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { Colors } from '@/constants/brand';

export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{ code?: string; token_hash?: string; type?: string; access_token?: string; refresh_token?: string }>();
  const router = useRouter();
  const session = useSession();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      let error: Error | null = null;
      if (params.code) {
        const result = await supabase.auth.exchangeCodeForSession(params.code);
        error = result.error;
      } else if (params.token_hash && params.type) {
        const result = await supabase.auth.verifyOtp({ token_hash: params.token_hash, type: params.type as EmailOtpType });
        error = result.error;
      } else if (params.access_token && params.refresh_token) {
        const result = await supabase.auth.setSession({ access_token: params.access_token, refresh_token: params.refresh_token });
        error = result.error;
      } else {
        error = new Error('The confirmation link is incomplete or has expired.');
      }
      if (error) { router.replace('/login'); return; }
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
        const { data: authData } = await supabase.auth.getSession();
        session.update({
          token: authData.session?.access_token ?? null,
          name: data?.full_name || String(user.user_metadata?.full_name || ''),
          email: user.email || '',
          mode: data?.mode || null,
          onboarded: Boolean(data?.onboarded),
          preferences: data?.area ? { area: data.area, budgetMin: Number(data.budget_min || 0), budgetMax: Number(data.budget_max || 0), moveIn: data.move_in || '', genderPref: data.gender_pref || 'Any', ageRange: data.age_range || '' } : null,
          lifestyle: data?.lifestyle || {}, photos: data?.photos || [], bio: data?.bio || '',
        });
        router.replace(data?.onboarded ? '/matches' : '/mode');
      } else router.replace('/login');
    })().catch(() => router.replace('/login'));
  }, [params.code, params.token_hash, params.type, params.access_token, params.refresh_token, router, session]);

  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.background, gap: 12 }}>
    <ActivityIndicator color={Colors.primary} size="large" />
    <Text style={{ color: Colors.muted }}>Confirming your email…</Text>
  </View>;
}

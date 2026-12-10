import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { StepHeader } from '@/components/StepHeader';
import { TextField } from '@/components/TextField';
import { Colors } from '@/constants/brand';
import { login } from '@/lib/api';
import { resetTo } from '@/lib/navigation';
import { USE_MOCK_SERVER } from '@/lib/config';
import { useSession } from '@/lib/session';
import { emailProblem } from '@/lib/validation';

export default function LoginScreen() {
  const router = useRouter();
  const session = useSession();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onLogin() {
    // Cheap checks first, so we do not bother the server with obvious mistakes.
    const problem = emailProblem(email) ?? (password ? null : 'Enter your password.');
    if (problem) {
      setError(problem);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const result = await login(email, password);
      session.update({
        token: result.token,
        refreshToken: result.refreshToken,
        name: result.name,
        email: result.email,
        phone: result.phone,
        onboarded: result.onboarded,
        dateOfBirth: result.dateOfBirth ?? '',
        gender: result.gender ?? '',
        photos: result.photos ?? [],
        ...(result.mode ? { mode: result.mode } : {}),
        ...(result.preferences ? { preferences: result.preferences } : {}),
        ...(result.lifestyle ? { lifestyle: result.lifestyle } : {}),
        ...(result.bio ? { bio: result.bio } : {}),
      });

      resetTo(router, result.nextStep ?? '/matches');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not log in. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen footer={<Button title="Log in" onPress={onLogin} loading={busy} />}>
      <StepHeader title="Welcome back" subtitle="Log in to see your matches." />

      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoComplete="email"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        placeholder="Your password"
        secureTextEntry
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable onPress={() => router.replace('/signup')}>
        <Text style={styles.link}>New here? Create an account</Text>
      </Pressable>

      {USE_MOCK_SERVER ? (
        <Text style={styles.devHint}>Local demo mode is available only when EXPO_PUBLIC_USE_MOCK_SERVER=true.</Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  error: { color: Colors.error, fontSize: 14 },
  link: { color: Colors.accent, textAlign: 'center', fontSize: 15 },
  devHint: { color: Colors.muted, textAlign: 'center', fontSize: 12, marginTop: 16 },
});


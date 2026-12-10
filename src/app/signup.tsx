import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { StepHeader } from '@/components/StepHeader';
import { TextField } from '@/components/TextField';
import { Colors } from '@/constants/brand';
import { signUp } from '@/lib/api';
import { useSession } from '@/lib/session';
import { emailProblem, nameProblem, passwordProblem, phoneProblem } from '@/lib/validation';

export default function SignUpScreen() {
  const router = useRouter();
  const session = useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const errors = {
    name: nameProblem(name),
    email: emailProblem(email),
    phone: phoneProblem(phone),
    password: passwordProblem(password),
    confirm: confirm !== password ? 'The passwords do not match.' : null,
    terms: agreed ? null : 'Please accept the terms to continue.',
  };
  const hasErrors = Object.values(errors).some((error) => error !== null);

  async function onSubmit() {
    setSubmitted(true);
    setServerError(null);
    if (hasErrors) return;

    setBusy(true);
    try {
      const result = await signUp({ name, email, phone, password });
      session.update({
        token: result.token,
        refreshToken: result.refreshToken,
        name: result.name,
        email: result.email,
        phone: result.phone,
        onboarded: result.onboarded,
        mode: result.mode ?? null,
        preferences: result.preferences ?? null,
        lifestyle: result.lifestyle ?? {},
        bio: result.bio ?? '',
        dateOfBirth: result.dateOfBirth ?? '',
        gender: result.gender ?? '',
        photos: result.photos ?? [],
      });
      router.replace(result.nextStep ?? '/matches');
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen footer={<Button title="Create account" onPress={onSubmit} loading={busy} />}>
      <StepHeader title="Create your account" subtitle="It takes about a minute." />

      <TextField label="Full name" value={name} onChangeText={setName} placeholder="Amaka Okafor" autoCapitalize="words" error={submitted ? errors.name : null} />
      <TextField label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoComplete="email" error={submitted ? errors.email : null} />
      <TextField label="Phone number" value={phone} onChangeText={setPhone} placeholder="08012345678" keyboardType="phone-pad" autoComplete="tel" error={submitted ? errors.phone : null} />
      <TextField label="Password" value={password} onChangeText={setPassword} placeholder="8+ characters, upper/lowercase, number and symbol" secureTextEntry error={submitted ? errors.password : null} />
      <TextField label="Confirm password" value={confirm} onChangeText={setConfirm} placeholder="Type it again" secureTextEntry error={submitted ? errors.confirm : null} />

      <Pressable style={styles.termsRow} onPress={() => setAgreed((value) => !value)}>
        <View style={[styles.checkbox, agreed && styles.checkboxOn]}>
          {agreed ? <Text style={styles.tick}>✓</Text> : null}
        </View>
        <Text style={styles.termsText}>I agree to the Terms and Privacy Policy</Text>
      </Pressable>
      {submitted && errors.terms ? <Text style={styles.error}>{errors.terms}</Text> : null}
      {serverError ? <Text style={styles.error}>{serverError}</Text> : null}

      <Pressable onPress={() => router.replace('/login')}>
        <Text style={styles.link}>Already have an account? Log in</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  termsRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkbox: { width: 28, height: 28, borderRadius: 6, borderWidth: 1.5, borderColor: Colors.softBorder, alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  tick: { color: Colors.onPrimary, fontWeight: '800' },
  termsText: { flex: 1, color: Colors.text, fontSize: 15 },
  error: { color: Colors.error, fontSize: 14 },
  link: { color: Colors.accent, textAlign: 'center', fontSize: 15, marginTop: 4 },
});

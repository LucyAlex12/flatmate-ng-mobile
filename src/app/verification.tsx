import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { StepHeader } from '@/components/StepHeader';
import { Colors } from '@/constants/brand';
import { resendCode, verifyCode } from '@/lib/api';
import { MOCK_OTP, USE_MOCK_SERVER } from '@/lib/config';
import { useSession } from '@/lib/session';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;

export default function VerificationScreen() {
  const router = useRouter();
  const session = useSession();

  // EXPLAIN: signup.tsx sent { email } with router.push. useLocalSearchParams reads it back.
  const { email = '' } = useLocalSearchParams<{ email?: string }>();

  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);

  // EXPLAIN: a ref points at a real element so we can tell it what to do (here: focus).
  // ComponentRef<typeof TextInput> means "whatever a TextInput element gives you".
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  // Count down once per second so "Resend" unlocks after 30 seconds.
  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    // EXPLAIN: the cleanup function runs when the screen closes. Without it, the timer
    // keeps running in the background and tries to update a screen that no longer exists.
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  async function onVerify(finalCode: string) {
    setBusy(true);
    setError(null);
    try {
      const token = await verifyCode(email, finalCode);
      session.update({ token });
      // replace (not push): the back button should NOT return to the code screen.
      router.replace('/mode');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not verify. Try again.');
      setCode(''); // clear the boxes so the user can type again
    } finally {
      setBusy(false);
    }
  }

  function onChangeCode(text: string) {
    // Keep digits only, max 6.
    const digits = text.replace(/[^0-9]/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    setError(null);
    // Nice touch: verify automatically when the 6th digit is typed.
    if (digits.length === CODE_LENGTH) onVerify(digits);
  }

  async function onResend() {
    setError(null);
    try {
      await resendCode(email);
      setSecondsLeft(RESEND_SECONDS);
    } catch {
      setError('Could not resend the code. Try again.');
    }
  }

  return (
    <Screen footer={<Button title="Verify" onPress={() => onVerify(code)} disabled={code.length !== CODE_LENGTH} loading={busy} />}>
      <StepHeader title="Check your email" subtitle={`We sent a 6-digit code to ${email || 'your email'}.`} />

      {/* EXPLAIN: the six boxes are just decoration. One hidden TextInput holds the real
          text, and the boxes draw its characters. That gives paste support and a number pad
          for free. Tapping the boxes focuses the hidden input. */}
      <Pressable style={styles.boxes} onPress={() => inputRef.current?.focus()}>
        {Array.from({ length: CODE_LENGTH }).map((_, i) => (
          <View key={i} style={[styles.box, i === code.length && styles.boxActive, error ? styles.boxError : null]}>
            <Text style={styles.digit}>{code[i] ?? ''}</Text>
          </View>
        ))}
      </Pressable>

      <TextInput
        ref={inputRef}
        value={code}
        onChangeText={onChangeCode}
        keyboardType="number-pad"
        maxLength={CODE_LENGTH}
        autoFocus
        style={styles.hiddenInput}
        textContentType="oneTimeCode" // iOS can suggest the code from an SMS
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {secondsLeft > 0 ? (
        <Text style={styles.muted}>Resend code in {secondsLeft}s</Text>
      ) : (
        <Pressable onPress={onResend}>
          <Text style={styles.link}>Resend code</Text>
        </Pressable>
      )}

      {/* Only shown while testing with the fake server. */}
      {USE_MOCK_SERVER ? <Text style={styles.devHint}>Demo verification code: {MOCK_OTP}. No email is sent in local demo mode.</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  boxes: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginVertical: 12 },
  box: {
    flex: 1,
    height: 60,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.softBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxActive: { borderColor: Colors.primary },
  boxError: { borderColor: Colors.error },
  digit: { fontSize: 24, fontWeight: '700', color: Colors.heading },
  hiddenInput: { position: 'absolute', opacity: 0, height: 1, width: 1 },
  error: { color: Colors.error, fontSize: 14, textAlign: 'center' },
  muted: { color: Colors.muted, textAlign: 'center' },
  link: { color: Colors.primary, textAlign: 'center', fontWeight: '600', fontSize: 16 },
  devHint: { color: Colors.muted, textAlign: 'center', fontSize: 12, marginTop: 16 },
});
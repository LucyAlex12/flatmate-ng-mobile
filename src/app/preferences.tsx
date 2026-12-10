import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { Screen } from '@/components/Screen';
import { StepHeader } from '@/components/StepHeader';
import { TextField } from '@/components/TextField';
import { Colors } from '@/constants/brand';
import { savePreferences } from '@/lib/api';
import { AGE_RANGES, GENDER_PREFS, LAGOS_AREAS, MOVE_IN_OPTIONS } from '@/lib/options';
import { useSession } from '@/lib/session';
import { naira, toNumber } from '@/lib/validation';

export default function PreferencesScreen() {
  const router = useRouter();
  const session = useSession();
  const saved = session.preferences; // already filled in? (when coming back to edit)

  const isHaver = session.mode === 'haver';
  const [area, setArea] = useState(saved?.area ?? '');
  const [minText, setMinText] = useState(saved ? String(saved.budgetMin) : '');
  const [maxText, setMaxText] = useState(saved ? String(saved.budgetMax) : '');
  const [moveIn, setMoveIn] = useState(saved?.moveIn ?? '');
  const [genderPref, setGenderPref] = useState(saved?.genderPref ?? 'Any');
  const [ageRange, setAgeRange] = useState(saved?.ageRange ?? '');

  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const min = toNumber(minText);
  const max = toNumber(maxText);

  const errors = {
    area: area ? null : 'Pick an area.',
    min: Number.isNaN(min) ? 'Enter a number.' : null,
    max: Number.isNaN(max) ? 'Enter a number.' : max < min ? 'Must be more than the minimum.' : null,
    moveIn: moveIn ? null : 'Pick one.',
    ageRange: ageRange ? null : 'Pick one.',
  };
  const hasErrors = Object.values(errors).some((e) => e !== null);

  async function onNext() {
    setSubmitted(true);
    if (hasErrors) return;

    const prefs = { area, budgetMin: min, budgetMax: max, moveIn, genderPref, ageRange };
    setBusy(true);
    setServerError(null);
    try {
      await savePreferences(prefs, session.mode);
      session.update({ preferences: prefs });
      // If the user is only editing (already onboarded), go back instead of moving forward.
      if (session.onboarded && router.canGoBack()) router.back();
      else router.push('/lifestyle');
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'Could not save. Try again.');
    } finally {
      setBusy(false);
    }
  }
 return (
    <Screen footer={<Button title="Next" onPress={onNext} loading={busy} />}>
      <StepHeader
        step={2}
        title={isHaver ? 'Tell us about your room' : 'What are you looking for?'}
        subtitle="We use this to find people who fit."
      />

      <ChoiceGroup
        label={isHaver ? 'Which area is the room in?' : 'Which area do you want to live in?'}
        options={LAGOS_AREAS}
        value={area}
        onChange={setArea}
        error={submitted ? errors.area : null}
      />

      {/* EXPLAIN: two money boxes side by side. flex: 1 gives each half the width. */}
      <Text style={styles.sectionLabel}>{isHaver ? 'Rent per month (₦)' : 'Budget per month (₦)'}</Text>
      <View style={styles.moneyRow}>
        <View style={styles.flex}>
          <TextField
            label="From"
            value={minText}
            onChangeText={setMinText}
            keyboardType="number-pad"
            placeholder="250000"
            error={submitted ? errors.min : null}
          />
        </View>
        <View style={styles.flex}>
          <TextField
            label="To"
            value={maxText}
            onChangeText={setMaxText}
            keyboardType="number-pad"
            placeholder="400000"
            error={submitted ? errors.max : null}
          />
        </View>
      </View>
      {!Number.isNaN(min) && !Number.isNaN(max) ? (
        <Text style={styles.hint}>
          {naira(min)} to {naira(max)} per month
        </Text>
      ) : null}

      <ChoiceGroup
        label="When do you want to move in?"
        options={MOVE_IN_OPTIONS}
        value={moveIn}
        onChange={setMoveIn}
        error={submitted ? errors.moveIn : null}
      />
      <ChoiceGroup label="Flatmate gender" options={GENDER_PREFS} value={genderPref} onChange={setGenderPref} />
      <ChoiceGroup
        label="Preferred age range of your flatmate"
        options={AGE_RANGES}
        value={ageRange}
        onChange={setAgeRange}
        error={submitted ? errors.ageRange : null}
      />

      {serverError ? <Text style={styles.error}>{serverError}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sectionLabel: { fontSize: 16, fontWeight: '600', color: Colors.heading, marginBottom: -4 },
  moneyRow: { flexDirection: 'row', gap: 12 },
  hint: { color: Colors.muted, fontSize: 13, marginTop: -4 },
  error: { color: Colors.error, fontSize: 14 },
});
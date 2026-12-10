import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { Screen } from '@/components/Screen';
import { StepHeader } from '@/components/StepHeader';
import { Colors } from '@/constants/brand';
import { saveProfile } from '@/lib/api';
import { resetTo } from '@/lib/navigation';
import { useSession } from '@/lib/session';

const MAX_PHOTOS = 4; // 1 main + 3 extra
const MAX_BIO = 200;

export default function AboutScreen() {
  const router = useRouter();
  const session = useSession();

  const [photos, setPhotos] = useState<string[]>(session.photos);
  const [bio, setBio] = useState(session.bio);
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function addPhoto() {
    if (photos.length >= MAX_PHOTOS) return;


    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Please allow access to your photos in Settings.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1], // square crop
      quality: 0.8, // compress a little so uploads are smaller
    });

    if (!result.canceled) {
      setPhotos((old) => [...old, result.assets[0].uri]);
    }
  }

  function removePhoto(index: number) {
    // .filter keeps everything EXCEPT the one at this index.
    setPhotos((old) => old.filter((_, i) => i !== index));
  }

  async function onFinish() {
    if (age && (Number(age) < 18 || Number(age) > 100)) {
      setError('Enter an age between 18 and 100, or leave it blank.');
      return;
    }
    if (photos.length === 0) {
      setError('Add at least one photo so people can see you.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await saveProfile({ photos, bio: bio.trim(), age: age ? Number(age) : undefined, gender: gender || undefined });
      session.update({ photos, bio: bio.trim(), onboarded: true });
      // After setup (open the All Set screen), Back must NOT return to the setup screens, so clear the stack first.
      resetTo(router, '/all-set');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen footer={<Button title="Finish" onPress={onFinish} loading={busy} />}>
      <StepHeader step={4} title="Show people who you are" subtitle="Add a clear photo of your face and a short intro." />

      <View style={styles.grid}>
        {Array.from({ length: MAX_PHOTOS }).map((_, i) => {
          const uri = photos[i];
          return (
            <Pressable
              key={i}
              style={[styles.slot, i === 0 && styles.slotMain]}
              // Filled slot: tap removes it. Empty slot: tap adds one.
              onPress={() => (uri ? removePhoto(i) : addPhoto())}
            >
              {uri ? (
                <Image source={{ uri }} style={styles.image} contentFit="cover" />
              ) : (
                <Text style={styles.plus}>+</Text>
              )}
              {i === 0 ? <Text style={styles.mainTag}>Main</Text> : null}
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>Tap a photo to remove it.</Text>

      <Text style={styles.label}>A little more about you (optional)</Text>
      <TextInput value={age} onChangeText={(value) => setAge(value.replace(/[^0-9]/g, '').slice(0, 3))} keyboardType="number-pad" placeholder="Your age" placeholderTextColor={Colors.muted} style={styles.ageInput} />
      <ChoiceGroup label="Gender" options={['Female', 'Male', 'Other', 'Prefer not to say']} value={gender} onChange={setGender} />
      <Text style={styles.label}>About you</Text>
      <TextInput
        value={bio}
        onChangeText={(text) => setBio(text.slice(0, MAX_BIO))}
        placeholder="Work or study, your routine, what you want in a flatmate..."
        placeholderTextColor={Colors.muted}
        multiline
        textAlignVertical="top" // Android otherwise centres multi-line text
        style={styles.bio}
      />
      <Text style={styles.counter}>
        {bio.length}/{MAX_BIO}
      </Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  slot: {
    width: '47%', // two per row with the gap
    aspectRatio: 1,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.softBorder,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: Colors.card,
  },
  slotMain: { borderColor: Colors.primary },
  image: { width: '100%', height: '100%' },
  plus: { fontSize: 36, color: Colors.muted },
  mainTag: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: Colors.primary,
    color: Colors.onPrimary,
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: 'hidden',
  },
  hint: { color: Colors.muted, fontSize: 13 },
  label: { fontSize: 16, fontWeight: '600', color: Colors.heading, marginTop: 8 },
  ageInput: { borderWidth: 1, borderColor: Colors.softBorder, borderRadius: 12, padding: 14, color: Colors.text, backgroundColor: Colors.background },
  bio: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: Colors.softBorder,
    borderRadius: 15,
    padding: 16,
    fontSize: 16,
    color: Colors.text,
    backgroundColor: Colors.background,
  },
  counter: { alignSelf: 'flex-end', color: Colors.muted, fontSize: 13 },
  error: { color: Colors.error, fontSize: 14 },
});

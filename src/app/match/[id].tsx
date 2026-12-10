import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { Button } from '@/components/Button';
import { Pill } from '@/components/Pill';
import { Screen } from '@/components/Screen';
import { ScoreBars } from '@/components/ScoreBars';
import { StepHeader } from '@/components/StepHeader';
import { Colors } from '@/constants/brand';
import { blockUser, cancelInterest, getInterestStatus, getMatch, reportUser, showInterest } from '@/lib/api';
import { GROUP_TITLES, LIFESTYLE_QUESTIONS, type LifestyleGroup } from '@/lib/options';
import { naira } from '@/lib/validation';
import type { InterestStatus, Match } from '@/types';

const REPORT_REASONS = ['Fake profile', 'Inappropriate behaviour', 'Scam or spam'];
const SLIDES = 3; // TODO(you): the real app shows the person's real photos. These are placeholders.
const TINTS = ['#E3F1EE', '#D5E8E3', '#C6DED8'];

export default function MatchDetailScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const slideWidth = Math.min(width, 600) - 48; // the Screen shell has 24 padding each side

  // EXPLAIN: useLocalSearchParams reads the [id] part of the URL.
  // For /match/amaka-1 it gives { id: 'amaka-1' }.
  const { id } = useLocalSearchParams<{ id: string }>();

  const [match, setMatch] = useState<Match | null>(null);
  const [status, setStatus] = useState<InterestStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [slide, setSlide] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Promise.all runs both requests at the same time instead of one after the other.
      const [found, existing] = await Promise.all([getMatch(id), getInterestStatus(id)]);
      setMatch(found);
      setStatus(existing);
    } catch (e) {
      console.log('getMatch failed:', e);
      setError('Could not load this person.');
    } finally {
      setLoading(false);
    }
    // EXPLAIN: [id] means "if id changes, make a new load()". Forget it and the screen
    // can keep showing the previous person.
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // One button, two jobs: it shows interest, or cancels it, depending on the current status.
  async function onToggleInterest() {
    if (!match) return;
    setSending(true); // disables the button, so a double tap cannot send twice
    try {
      if (status === null) {
        const result = await showInterest(match.id);
        setStatus(result);
        Alert.alert(
          result === 'mutual' ? "It's a match!" : 'Interest sent',
          result === 'mutual' ? `${match.name} is interested in you too.` : `${match.name} will see that you are interested.`,
        );
      } else {
        await cancelInterest(match.id);
        setStatus(null);
      }
    } catch (e) {
      console.log('interest failed:', e);
      Alert.alert('Could not update', 'Please try again.');
    } finally {
      setSending(false);
    }
  }

  async function onBlock() {
    if (!match) return;
    try {
      await blockUser(match.id);
      setBlockOpen(false);
      router.back(); // the matches list reloads itself when it comes into view again
    } catch (e) {
      console.log('block failed:', e);
      setBlockOpen(false);
      Alert.alert('Could not block', 'Please try again.');
    }
  }

  function onReport() {
    if (!match) return;
    Alert.alert('Report ' + match.name, 'Why are you reporting this profile?', [
      ...REPORT_REASONS.map((reason) => ({
        text: reason,
        onPress: async () => {
          try {
            await reportUser(match.id, reason);
            Alert.alert('Thank you', 'We will review this profile.');
          } catch (e) {
            console.log('report failed:', e);
            Alert.alert('Could not send the report', 'Please try again.');
          }
        },
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    setSlide(Math.round(e.nativeEvent.contentOffset.x / slideWidth));
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (error || !match) {
    return (
      <Screen footer={<Button title="Try again" onPress={load} />}>
        <StepHeader title="Something went wrong" subtitle={error ?? 'This person was not found.'} />
        <Button title="Back to matches" variant="outline" onPress={() => router.back()} />
      </Screen>
    );
  }

  const interestLabel = status === null ? 'Interested' : 'Cancel interest';
  const groups: LifestyleGroup[] = ['money', 'home', 'social', 'routine'];

  return (
    <Screen
      footer={
        <>
          {status === 'mutual' ? <Text style={styles.mutual}>It’s a match! {match.name} is interested in you too.</Text> : null}
          {status === 'waiting' ? <Text style={styles.waiting}>Interest sent. Waiting for {match.name}.</Text> : null}
          <Button title={interestLabel} variant={status === null ? 'primary' : 'outline'} onPress={onToggleInterest} loading={sending} />
        </>
      }
    >
      <View style={styles.bar}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Back">
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.barTitle}>Match Details</Text>
        <View style={styles.barSpace} />
      </View>

      {/* PHOTO SLIDER. EXPLAIN: a horizontal ScrollView with pagingEnabled snaps one slide at a time. */}
      <View>
        <ScrollViewSlider slideWidth={slideWidth} onScroll={onScroll}>
          {Array.from({ length: SLIDES }).map((_, i) => (
            <View key={i} style={[styles.slide, { width: slideWidth, backgroundColor: TINTS[i] }]}>
              {match.photoUrl ? (
                <Image source={{ uri: match.photoUrl }} style={styles.photo} contentFit="cover" />
              ) : (
                <Text style={styles.initial}>{match.name.charAt(0)}</Text>
              )}
            </View>
          ))}
        </ScrollViewSlider>
        <View style={styles.dots}>
          {Array.from({ length: SLIDES }).map((_, i) => (
            <View key={i} style={[styles.dot, i === slide && styles.dotOn]} />
          ))}
        </View>
      </View>

      <View style={styles.nameRow}>
        <Text style={styles.name}>
          {match.name} ({match.gender === 'Female' ? 'F' : match.gender === 'Male' ? 'M' : 'Other'}), {match.age > 0 ? match.age : 'Age not shared'}
        </Text>
      </View>
      <View style={styles.pills}>
        <Pill text={`${match.mode === 'haver' ? 'Has a room' : 'Needs a room'}`} />
        <Pill text={`${match.score}% Match`} tone="solid" />
        {match.verified ? <Pill text="Verified" tone="green" /> : <Pill text="Not verified" />}
      </View>
      {match.bio ? <Text style={styles.body}>{match.bio}</Text> : null}

      {/* WHY YOU MATCH: the proof behind the percentage. */}
      <Text style={styles.sectionTitle}>Why you are a {match.score}% match</Text>
      <View style={styles.card}>
        <ScoreBars parts={match.parts} />
      </View>
      {match.warnings.map((w) => (
        <Text key={w} style={styles.warning}>
          ⚠ {w}
        </Text>
      ))}

      {/* DETAILS, in the groups from the Figma screens. */}
      {groups.map((group) => (
        <View key={group} style={styles.card}>
          <Text style={styles.cardTitle}>{GROUP_TITLES[group]}</Text>
          {group === 'money' ? (
            <>
              <Row label="Work or study" value={match.work} />
              <Row label="Location" value={match.area} />
              <Row label="Budget" value={`${naira(match.budgetMin)} - ${naira(match.budgetMax)}`} />
              <Row label="Move-in" value={match.moveIn} />
            </>
          ) : null}
          {LIFESTYLE_QUESTIONS.filter((q) => q.group === group).map((q) => (
            <Row key={q.key} label={q.label} value={match.lifestyle[q.key] ?? '-'} />
          ))}
        </View>
      ))}

      <View style={styles.safetyRow}>
        <View style={styles.flex}>
          <Button title="Report" variant="outline" onPress={onReport} />
        </View>
        <View style={styles.flex}>
          <Button title="Block" variant="outline" onPress={() => setBlockOpen(true)} />
        </View>
      </View>

      {/* BLOCK USER MODAL (Figma). EXPLAIN: transparent + a dark backdrop = a pop-up card. */}
      <Modal visible={blockOpen} transparent animationType="fade" onRequestClose={() => setBlockOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>Block User</Text>
            <Text style={styles.dialogBody}>
              Both of you won’t see each other’s profile again. You can unblock this user in your profile.
            </Text>
            <Button title="Block User" variant="outline" onPress={onBlock} />
            <Button title="Cancel" onPress={() => setBlockOpen(false)} />
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

// A small wrapper so the slider code does not clutter the screen above.
function ScrollViewSlider({
  children,
  slideWidth,
  onScroll,
}: {
  children: React.ReactNode;
  slideWidth: number;
  onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
}) {
  return (
    <ScrollView
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}
      style={{ width: slideWidth, borderRadius: 20 }}
    >
      {children}
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { fontSize: 34, color: Colors.heading, lineHeight: 36 },
  barTitle: { fontSize: 18, fontWeight: '700', color: Colors.heading },
  barSpace: { width: 20 },
  slide: { height: 260, alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: '100%' },
  initial: { fontSize: 96, fontWeight: '700', color: Colors.muted },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center', marginTop: 10 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: Colors.softBorder },
  dotOn: { backgroundColor: Colors.primary },
  nameRow: { flexDirection: 'row' },
  name: { fontSize: 24, fontWeight: '800', color: Colors.heading },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  body: { fontSize: 15, color: Colors.text, lineHeight: 22 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: Colors.heading, marginTop: 4 },
  card: { backgroundColor: Colors.card, borderRadius: 16, padding: 14, gap: 10, borderWidth: 1, borderColor: Colors.softBorder },
  cardTitle: { fontSize: 15, fontWeight: '700', color: Colors.heading },
  warning: { color: Colors.error, fontSize: 14, fontWeight: '600' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rowLabel: { flex: 1.2, color: Colors.muted, fontSize: 13 },
  rowValue: { flex: 1, color: Colors.text, fontSize: 13, textAlign: 'right', fontWeight: '600' },
  safetyRow: { flexDirection: 'row', gap: 12 },
  mutual: { color: Colors.primary, fontWeight: '700', textAlign: 'center' },
  waiting: { color: Colors.muted, textAlign: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  dialog: { width: '100%', maxWidth: 360, backgroundColor: Colors.background, borderRadius: 20, padding: 20, gap: 12 },
  dialogTitle: { fontSize: 20, fontWeight: '800', color: Colors.heading },
  dialogBody: { fontSize: 14, color: Colors.muted, lineHeight: 20 },
});

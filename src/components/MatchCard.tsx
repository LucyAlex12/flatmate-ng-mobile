import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Pill } from '@/components/Pill';
import { Colors } from '@/constants/brand';
import { naira } from '@/lib/validation';
import type { Match } from '@/types';

type Props = {
  match: Match;
  onPress: () => void;
  liked?: boolean; // is the heart filled?
  onToggleLike?: () => void; // omit to hide the heart
};

const short = (n: number) => `₦${Math.round(n / 1000)}k`;

export function MatchCard({ match, onPress, liked, onToggleLike }: Props) {
  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={styles.photoBox}>
        {match.photoUrl ? (
          <Image source={{ uri: match.photoUrl }} style={styles.photo} contentFit="cover" />
        ) : (
          // No photo yet? Show the first letter on a grey box instead of an empty hole.
          <Text style={styles.initial}>{match.name.charAt(0)}</Text>
        )}
        {onToggleLike ? (
          // EXPLAIN: a Pressable inside a Pressable: the inner one (heart) wins the tap.
          <Pressable style={styles.heart} onPress={onToggleLike} hitSlop={8} accessibilityLabel={liked ? 'Remove interest' : 'Show interest'}>
            <Text style={[styles.heartText, liked && styles.heartOn]}>{liked ? '♥' : '♡'}</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>
          {match.name}, {match.age > 0 ? match.age : 'Age not shared'}
        </Text>
        <Pill text={match.area} />
        <Pill text={`${short(match.budgetMin)} - ${short(match.budgetMax)}`} />
        <View style={styles.pills}>
          <Pill text={`${match.score}% Match`} tone="solid" />
          {match.verified ? <Pill text="Verified" tone="green" /> : null}
        </View>
      </View>
    </Pressable>
  );
}

export function InterestRow({ match, note, onPress }: { match: Match; note?: string; onPress: () => void }) {
  return (
    <Pressable style={styles.row} onPress={onPress}>
      <Avatar name={match.name} uri={match.photoUrl} size={44} />
      <View style={styles.rowText}>
        <Text style={styles.name}>
          {match.name}, {match.age}
        </Text>
        <Text style={styles.sub}>{note ?? `${match.area} · ${naira(match.budgetMin)} - ${naira(match.budgetMax)}`}</Text>
      </View>
      <Text style={styles.percent}>{match.score}%</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1, // in a two-column grid, both cards share the width equally
    backgroundColor: Colors.card,
    borderRadius: 16,
    overflow: 'hidden', // photo corners follow the card's rounded corners
    borderWidth: 1,
    borderColor: Colors.softBorder,
  },
  photoBox: { height: 130, backgroundColor: Colors.softBorder, alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: '100%' },
  initial: { fontSize: 48, fontWeight: '700', color: Colors.muted },
  heart: {
    position: 'absolute', // EXPLAIN: sits on top of the photo, in the corner
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartText: { fontSize: 18, color: Colors.muted, lineHeight: 22 },
  heartOn: { color: Colors.error },
  body: { padding: 10, gap: 5, alignItems: 'flex-start' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  name: { fontSize: 15, fontWeight: '700', color: Colors.heading },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rowText: { flex: 1 },
  sub: { fontSize: 12, color: Colors.muted },
  percent: { fontSize: 14, fontWeight: '700', color: Colors.primary },
});

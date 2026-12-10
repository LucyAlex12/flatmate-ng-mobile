import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, Pressable } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Colors } from '@/constants/brand';
import { useState } from 'react';
import { resetTo } from '@/lib/navigation';
import { useSession } from '@/lib/session';

const SLIDES = [
  { glyph: '🔭', title: 'Discover A Better Way To Rent', body: 'Connect with people looking to share accommodation and split rental costs. Make finding a suitable co-tenant easier, more affordable and less stressful.' },
  { glyph: '📊', title: 'Compatibility Matters', body: 'Find people who align with your budget, location, daily habits and lifestyle. Because a good flat mate should be more than someone who can pay their rent.' },
  { glyph: '🎯', title: 'Trust Before You Share', body: 'Explore detailed profiles, discover compatibility insights and connect through mutual interest. Make more detailed decisions before sharing your space.' },
];

export default function WelcomeScreen() {
  const router = useRouter();
  const session = useSession();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!session.ready || !session.token) return;
    resetTo(router, session.onboarded ? '/matches' : '/mode');
  }, [session.ready, session.token, session.onboarded, router]);

  if (!session.ready || session.token) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }
  const slide = SLIDES[step];
  const last = step === SLIDES.length - 1;

  return (
     <Screen
      scroll={false}
      footer={
        last ? (
          <>
            <Button title="Create Account" onPress={() => router.push('/signup')} />
            <Button title="Sign In" variant="outline" onPress={() => router.push('/login')} />
          </>
        ) : (
          <View style={styles.footerRow}>
            {step > 0 ? (
              <View style={styles.half}>
                <Button title="Back" variant="outline" onPress={() => setStep(step - 1)} />
              </View>
            ) : null}
            <View style={styles.half}>
              <Button title="Next" onPress={() => setStep(step + 1)} />
            </View>
          </View>
        )
      }
    >
       <View style={styles.topBar}>
        {last ? (
          <Pressable onPress={() => setStep(step - 1)}>
            <Text style={styles.skip}>Back</Text>
          </Pressable>
        ) : (
          <View />
        )}
        {!last ? (
          <Pressable onPress={() => setStep(SLIDES.length - 1)}>
            <Text style={styles.skip}>Skip</Text>
          </Pressable>
        ) : null}
      </View>
         <View style={styles.hero}>
        <View style={styles.art}>
          <Text style={styles.glyph}>{slide.glyph}</Text>
        </View>
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.body}>{slide.body}</Text>
        <View style={styles.dots}>
          {SLIDES.map((_, i) => (
            <View key={i} style={[styles.dot, i === step && styles.dotOn]} />
          ))}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.background },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', minHeight: 24 },
  skip: { color: Colors.muted, fontSize: 15, fontWeight: '600' },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  art: { width: 200, height: 200, borderRadius: 100, backgroundColor: Colors.selectedBg, alignItems: 'center', justifyContent: 'center' },
  glyph: { fontSize: 80 },
  title: { fontSize: 24, fontWeight: '800', color: Colors.heading, textAlign: 'center', marginTop: 8 },
  body: { fontSize: 15, color: Colors.muted, textAlign: 'center', lineHeight: 22, paddingHorizontal: 8 },
  dots: { flexDirection: 'row', gap: 6, marginTop: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.softBorder },
  dotOn: { width: 22, backgroundColor: Colors.primary },
  footerRow: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
});
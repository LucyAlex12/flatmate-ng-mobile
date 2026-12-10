import { LIFESTYLE_QUESTIONS, NEARBY_AREAS, ageInRange } from './options';
import type { Lifestyle, Match, Preferences, ScorePart } from '@/types';

export type Person = Omit<Match, 'score' | 'reasons' | 'parts' | 'warnings'>;

export type Seeker = { preferences?: Preferences | null; lifestyle?: Lifestyle | null; smoking?: string };

const WEIGHTS = { budget: 25, area: 20, home: 25, social: 20, routine: 10 } as const;

function closeness(key: string, a?: string, b?: string): number | null {
  if (!a || !b) return null; // an unanswered question is skipped, not counted as a clash
  if (a === b) return 100;
  const question = LIFESTYLE_QUESTIONS.find((q) => q.key === key);
  if (!question) return null;
  // "Flexible" is happy with anything, so it gets high (not full) credit.
  if (a === 'Flexible' || b === 'Flexible') return 80;
  const options: readonly string[] = question.options;
  const distance = Math.abs(options.indexOf(a) - options.indexOf(b));
  return Math.round(100 * (1 - distance / (options.length - 1)));
}

// Average closeness of the questions that belong to the given keys.
function averageCloseness(keys: string[], mine: Lifestyle, theirs: Lifestyle): number | null {
  const scores = keys
    .map((k) => closeness(k, mine[k], theirs[k]))
    .filter((s): s is number => s !== null);
  if (scores.length === 0) return null;
  return Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length);
}

function budgetPart(person: Person, prefs?: Preferences | null): ScorePart {
  let score = 50; // no preferences yet: a neutral score
  let note = 'Set your budget to see this.';
  if (prefs) {
    const overlap = Math.min(person.budgetMax, prefs.budgetMax) - Math.max(person.budgetMin, prefs.budgetMin);
    if (overlap >= 0) {
      // How much of the SMALLER range is covered by the overlap, from 0 to 1.
      const smaller = Math.min(person.budgetMax - person.budgetMin, prefs.budgetMax - prefs.budgetMin) || 1;
      score = Math.round(60 + 40 * Math.min(overlap / smaller, 1));
      note = 'Your budgets overlap.';
    } else {
      // No overlap. A small gap still gets a little credit, a big gap gets none.
      const gap = -overlap;
      score = gap <= 50000 ? 25 : 0;
      note = `Budgets are ₦${gap.toLocaleString('en-NG')} apart.`;
    }
  }
  return { key: 'budget', label: 'Budget', score, weight: WEIGHTS.budget, note };
}

function areaPart(person: Person, prefs?: Preferences | null): ScorePart {
  let score = 50;
  let note = 'Set your area to see this.';
  if (prefs) {
    if (person.area === prefs.area) {
      score = 100;
      note = `Both want ${prefs.area}.`;
    } else if (NEARBY_AREAS[prefs.area]?.includes(person.area)) {
      score = 50;
      note = `${person.area} is close to ${prefs.area}.`;
    } else {
      score = 0;
      note = `${person.area} is far from ${prefs.area}.`;
    }
  }
  return { key: 'area', label: 'Area', score, weight: WEIGHTS.area, note };
}

function groupPart(
  key: ScorePart['key'],
  label: string,
  keys: string[],
  weight: number,
  person: Person,
  mine?: Lifestyle | null,
): ScorePart {
  const avg = mine ? averageCloseness(keys, mine, person.lifestyle) : null;
  const score = avg ?? 50;
  const note =
    avg === null ? 'Answer the lifestyle questions to see this.' : score >= 80 ? 'Very similar habits.' : score >= 50 ? 'Some differences.' : 'Quite different habits.';
  return { key, label, score, weight, note };
}

export function scoreMatch(person: Person, seeker: Seeker): Match {
  const { preferences: prefs, lifestyle: mine } = seeker;

  const parts: ScorePart[] = [
    budgetPart(person, prefs),
    areaPart(person, prefs),
    // money + home questions both describe "how we live at home"
    groupPart('home', 'Home habits', ['bills', 'cleanliness', 'cooking', 'kitchen'], WEIGHTS.home, person, mine),
    groupPart('social', 'Social and guests', ['privacy', 'noise', 'guests', 'smoking', 'pets'], WEIGHTS.social, person, mine),
    groupPart('routine', 'Daily routine', ['sleep'], WEIGHTS.routine, person, mine),
  ];

  let total = Math.round(parts.reduce((sum, p) => sum + (p.score * p.weight) / 100, 0));
  const warnings: string[] = [];

  // Deal-breakers. EXPLAIN: a weighted average can hide a serious clash (great budget,
  // great area, but he smokes in your room). These rules cap the total so that cannot happen.
  if (prefs?.ageRange && person.age > 0 && !ageInRange(person.age, prefs.ageRange)) {
    total -= 8;
    warnings.push(`Age ${person.age} is outside your range (${prefs.ageRange}).`);
  }
  if (prefs?.genderPref === 'Female only' && person.gender !== 'Female') {
    total = Math.min(total, 45);
    warnings.push('You asked for a female flatmate.');
  }
  if (prefs?.genderPref === 'Male only' && person.gender !== 'Male') {
    total = Math.min(total, 45);
    warnings.push('You asked for a male flatmate.');
  }
  const iSmoke = (mine?.smoking ?? seeker.smoking) === 'Smoker';
  if (!iSmoke && person.lifestyle.smoking === 'Smoker') {
    total = Math.min(total, 60);
    warnings.push('Smokes. You do not.');
  }

  total = Math.max(0, Math.min(total, 99));

  // Plain-English reasons: the strongest categories first, then exact answer matches.
  const reasons: string[] = [];
  for (const p of [...parts].sort((a, b) => b.score - a.score)) {
    if (p.score >= 80) reasons.push(p.note.replace(/\.$/, ''));
  }
  if (mine) {
    for (const q of LIFESTYLE_QUESTIONS) {
      if (mine[q.key] && mine[q.key] === person.lifestyle[q.key] && reasons.length < 6) {
        reasons.push(`Both: ${mine[q.key]}`);
      }
    }
  }
  if (person.verified) reasons.push('Verified profile');

  return { ...person, score: total, reasons, parts, warnings };
}

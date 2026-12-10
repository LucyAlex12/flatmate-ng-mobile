export type Mode = 'seeker' | 'haver';

export type Preferences = {
  area: string;
  budgetMin: number; // naira per month
  budgetMax: number;
  moveIn: string;
  genderPref: string;
  ageRange: string; // preferred age range of a flatmate, e.g. '25-30'
};

export type Lifestyle = Record<string, string>;

export type ScorePart = {
  key: 'budget' | 'area' | 'home' | 'social' | 'routine';
  label: string;
  score: number; // 0 to 100
  weight: number; // how much this category counts toward the total (all weights add to 100)
  note: string;
};

export type Match = {
  id: string;
  name: string;
  age: number;
  gender: 'Female' | 'Male' | 'Other' | 'Prefer not to say';
  mode: Mode; // does this person need a room or have one?
  work: string; // "Software developer", "Student"...
  score: number; // the "97% Match" badge
  area: string;
  budgetMin: number;
  budgetMax: number;
  moveIn: string;
  verified: boolean;
  bio?: string; // the '?' means "might be missing". Handle it.
  photoUrl?: string;
  reasons: string[]; // "Why you match" bullets
  parts: ScorePart[]; // the breakdown behind the score (what makes the demo convincing)
  warnings: string[]; // honest "heads up" lines, e.g. "Smokes, you do not"
  lifestyle: Lifestyle; // their answers, same keys as the lifestyle questions
};

export type InterestStatus = 'waiting' | 'mutual';
export type Interest = { match: Match; status: InterestStatus };

// The Interest tab has two lists (Figma): people I like, and people who like me.
export type InterestLists = { mine: Interest[]; inbound: Interest[] };

export type AppNotification = {
  id: string;
  kind: 'interest' | 'match' | 'verified' | 'tip';
  title: string;
  body: string;
  day: 'Today' | 'Yesterday' | 'Earlier';
  time: string;
  read: boolean;
  matchId?: string; // tapping opens this person
};
export type Profile = {
  id: string;
  [key: string]: unknown; // only id is known. Remove this line once the fields are known.
};

export type LoginResult = {
  token: string;
  name: string;
  email: string;
  onboarded: boolean; // true if the user already finished all the setup screens
  // Only for users who already finished setup, so the Profile screen has something to show.
  mode?: Mode;
  preferences?: Preferences;
  lifestyle?: Lifestyle;
  bio?: string;
  photos?: string[];
};

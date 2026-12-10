export type Mode = 'seeker' | 'haver';

export type Preferences = {
  area: string;
  budgetMin: number;
  budgetMax: number;
  moveIn: string;
  genderPref: string;
  ageRange: string;
  accommodationType: string;
};

export type Lifestyle = Record<string, string>;

export type ScorePart = {
  key: 'budget' | 'area' | 'home' | 'social' | 'routine';
  label: string;
  score: number;
  weight: number;
  note: string;
};

export type Match = {
  id: string;
  userId?: string;
  name: string;
  age: number;
  gender: 'Female' | 'Male';
  mode: Mode;
  work: string;
  score: number;
  area: string;
  budgetMin: number;
  budgetMax: number;
  moveIn: string;
  verified: boolean;
  bio?: string;
  photoUrl?: string;
  reasons: string[];
  parts: ScorePart[];
  warnings: string[];
  lifestyle: Lifestyle;
};

export type InterestStatus = 'waiting' | 'mutual';
export type Interest = { match: Match; status: InterestStatus };
export type InterestLists = { mine: Interest[]; inbound: Interest[] };

export type AppNotification = {
  id: string;
  kind: 'interest' | 'match' | 'verified' | 'tip';
  title: string;
  body: string;
  day: 'Today' | 'Yesterday' | 'Earlier';
  time: string;
  read: boolean;
  matchId?: string;
};

export type Profile = {
  id: string;
  userId?: string;
  fullName?: string;
  dateOfBirth?: string;
  age?: number;
  gender?: string;
  religion?: string | null;
  bio?: string | null;
  city?: string;
  phone?: string;
  profilePhotos?: Array<{ id: string; url: string }>;
  verified?: { identity?: boolean; workplace?: boolean };
  [key: string]: unknown;
};

export type LoginResult = {
  token: string;
  refreshToken: string;
  name: string;
  email: string;
  phone: string;
  onboarded: boolean;
  nextStep: '/mode' | '/preferences' | '/lifestyle' | '/about' | null;
  mode?: Mode;
  preferences?: Preferences;
  lifestyle?: Lifestyle;
  bio?: string;
  dateOfBirth?: string;
  gender?: string;
  photos?: string[];
};

import { MOCK_OTP } from './config';
import { getSecret, loadJson, saveJson, setSecret } from './localPersistence';
import { scoreMatch, type Person } from './matching';
import type {
  AppNotification,
  Interest,
  InterestLists,
  InterestStatus,
  Lifestyle,
  LoginResult,
  Match,
  Mode,
  Preferences,
} from '@/types';

// Fake servers should be slow like real ones, so your loading states get tested.
const wait = (ms = 600) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// ---- the "database" (plain variables) -------------------------------------------------

type User = {
  name: string;
  email: string;
  password: string;
  verified: boolean;
  onboarded: boolean;
  mode?: Mode;
  bio?: string;
  preferences?: Preferences;
  lifestyle?: Lifestyle;
};

// The demo account: already finished setup, so login goes straight to Matches.
const DEMO_LIFESTYLE: Lifestyle = {
  bills: 'Split equally',
  cleanliness: 'Very clean',
  cooking: 'Few times a week',
  kitchen: 'Wash immediately',
  privacy: 'Balanced',
  noise: 'Very quiet',
  guests: 'Sometimes',
  smoking: 'Non-smoker',
  pets: 'Okay with pets',
  sleep: 'Early bird',
};

const users = new Map<string, User>([
  [
    'demo@flatmate.ng',
    {
      name: 'Tunde Adebanjo',
      email: 'demo@flatmate.ng',
      password: 'password123',
      verified: true,
      onboarded: true,
      mode: 'seeker',
      bio: 'Software developer who works from home two days a week. I keep things tidy and quiet, and I like to cook on weekends.',
      preferences: {
        area: 'Yaba',
        budgetMin: 250000,
        budgetMax: 400000,
        moveIn: 'Within a month',
        genderPref: 'Any',
        ageRange: '25-30',
      },
      lifestyle: DEMO_LIFESTYLE,
    },
  ],
]);

// ---- the dummy people -----------------------------------------------------------------
// Each one is designed to show a DIFFERENT thing the engine does. The comment says what.

const DEMO_PEOPLE: Person[] = [
  {
    // Almost a twin of Tunde: same area, overlapping budget, nearly identical habits.
    id: 'amaka-1', name: 'Amaka', age: 25, gender: 'Female', mode: 'haver', work: 'Product designer',
    area: 'Yaba', budgetMin: 250000, budgetMax: 380000, moveIn: 'Within a month', verified: true,
    bio: 'Designer with a spare room in Yaba. Quiet, tidy, and I cook most weekends.',
    lifestyle: { bills: 'Split equally', cleanliness: 'Very clean', cooking: 'Few times a week', kitchen: 'Wash immediately', privacy: 'Balanced', noise: 'Very quiet', guests: 'Sometimes', smoking: 'Non-smoker', pets: 'Love pets', sleep: 'Early bird' },
  },
  {
    // Strong but not perfect: right area and budget, a few small habit differences.
    id: 'chidi-2', name: 'Chidi', age: 27, gender: 'Male', mode: 'seeker', work: 'Accountant',
    area: 'Yaba', budgetMin: 300000, budgetMax: 450000, moveIn: 'Right away', verified: true,
    bio: 'Accountant, out most of the day. Easy going about chores as long as we share them.',
    lifestyle: { bills: 'Split equally', cleanliness: 'Clean', cooking: 'Rarely', kitchen: 'Shared responsibility', privacy: 'Balanced', noise: 'Moderate', guests: 'Sometimes', smoking: 'Non-smoker', pets: 'Okay with pets', sleep: 'Regular hours' },
  },
  {
    // Good habits but a different (nearby) area: shows the area score going to half.
    id: 'ngozi-3', name: 'Ngozi', age: 25, gender: 'Female', mode: 'haver', work: 'Graphic artist',
    area: 'Surulere', budgetMin: 220000, budgetMax: 350000, moveIn: '1 to 3 months', verified: true,
    bio: 'Love plants and a calm home. Flexible on bills.',
    lifestyle: { bills: 'Flexible', cleanliness: 'Clean', cooking: 'Few times a week', kitchen: 'Shared responsibility', privacy: 'Balanced', noise: 'Very quiet', guests: 'Never', smoking: 'Non-smoker', pets: 'Love pets', sleep: 'Early bird' },
  },
  {
    // Lifestyle is a great fit, but the budget does not overlap and Lekki is far from Yaba.
    id: 'seyi-4', name: 'Seyi', age: 29, gender: 'Male', mode: 'haver', work: 'Banker',
    area: 'Lekki', budgetMin: 450000, budgetMax: 600000, moveIn: 'Within a month', verified: true,
    bio: 'Early riser. Gym, work, sleep. I keep the kitchen spotless.',
    lifestyle: { bills: 'Split equally', cleanliness: 'Very clean', cooking: 'Rarely', kitchen: 'Wash immediately', privacy: 'Very private', noise: 'Moderate', guests: 'Sometimes', smoking: 'Non-smoker', pets: 'No pets please', sleep: 'Early bird' },
  },
  {
    // Middle of the table: close-ish budget, a different area, and a much more social lifestyle.
    id: 'ife-5', name: 'Ife', age: 26, gender: 'Female', mode: 'seeker', work: 'Event planner',
    area: 'Ikeja', budgetMin: 300000, budgetMax: 450000, moveIn: '1 to 3 months', verified: false,
    lifestyle: { bills: 'Split equally', cleanliness: 'Average', cooking: 'Few times a week', kitchen: 'Wash later', privacy: 'Social / Open', noise: 'I don’t mind noise', guests: 'Often', smoking: 'Smokes outside only', pets: 'Love pets', sleep: 'Night owl' },
  },
  {
    // THE TRAP: same area, same budget, so a simple app would rank him top. But he smokes,
    // is a night owl and hosts guests often. The engine caps him at 60 and says why.
    id: 'bola-6', name: 'Bola', age: 28, gender: 'Male', mode: 'haver', work: 'Sound engineer',
    area: 'Yaba', budgetMin: 250000, budgetMax: 400000, moveIn: 'Right away', verified: true,
    bio: 'Music person. Studio nights, lots of friends over.',
    lifestyle: { bills: 'I pay more', cleanliness: 'Relaxed', cooking: 'Rarely', kitchen: 'Wash later', privacy: 'Social / Open', noise: 'I don’t mind noise', guests: 'Often', smoking: 'Smoker', pets: 'No pets please', sleep: 'Night owl' },
  },
  {
    // The low end: too far, too expensive, and older than the user's age range. Her habits are
    // average, so the score is low because of the BASICS, not because she is a bad flatmate.
    id: 'kemi-7', name: 'Kemi', age: 33, gender: 'Female', mode: 'haver', work: 'Event caterer',
    area: 'Ajah', budgetMin: 420000, budgetMax: 600000, moveIn: 'Not sure yet', verified: false,
    bio: 'Calm home, big family dinners on Sundays.',
    lifestyle: { bills: 'Split equally', cleanliness: 'Average', cooking: 'Few times a week', kitchen: 'Shared responsibility', privacy: 'Balanced', noise: 'Moderate', guests: 'Sometimes', smoking: 'Non-smoker', pets: 'Okay with pets', sleep: 'Regular hours' },
  },
  {
    // A near-miss: perfect habits, but age 24 is one year below the 25-30 range.
    id: 'zainab-8', name: 'Zainab', age: 24, gender: 'Female', mode: 'haver', work: 'Medical student',
    area: 'Maryland', budgetMin: 200000, budgetMax: 320000, moveIn: 'Within a month', verified: true,
    bio: 'Student. Library by day, quiet by night.',
    lifestyle: { bills: 'Split equally', cleanliness: 'Very clean', cooking: 'Daily', kitchen: 'Wash immediately', privacy: 'Very private', noise: 'Very quiet', guests: 'Never', smoking: 'Non-smoker', pets: 'Okay with pets', sleep: 'Early bird' },
  },
];

// People who already like the user (shown in "Interested in me"). If the user likes one
// of them back, it becomes a mutual match.
const INBOUND = new Set(['amaka-1', 'chidi-2', 'bola-6']);

// ---- per-user state: interests, blocks, notifications ---------------------------------

type UserState = {
  interests: Map<string, InterestStatus>;
  blocked: Set<string>;
  notifications: AppNotification[];
};

const states = new Map<string, UserState>();

function stateFor(email: string): UserState {
  let state = states.get(email);
  if (!state) {
    state = {
      interests: new Map(),
      blocked: new Set(),
      notifications: [
        { id: 'n1', kind: 'interest', title: 'Amaka is interested in you', body: 'She liked your profile. Open it to see how well you match.', day: 'Today', time: '9:41 AM', read: false, matchId: 'amaka-1' },
        { id: 'n2', kind: 'interest', title: 'Chidi is interested in you', body: 'Check his profile and say yes back.', day: 'Today', time: '8:05 AM', read: false, matchId: 'chidi-2' },
        { id: 'n3', kind: 'verified', title: 'Your identity is verified', body: 'People can now see the Verified badge on your profile.', day: 'Yesterday', time: '4:20 PM', read: true },
        { id: 'n4', kind: 'tip', title: 'Add a bio to get more interest', body: 'Profiles with a short intro get noticed more.', day: 'Yesterday', time: '10:12 AM', read: true },
        { id: 'n5', kind: 'interest', title: 'Bola is interested in you', body: 'He liked your profile.', day: 'Earlier', time: 'Mon', read: true, matchId: 'bola-6' },
      ],
    };
    states.set(email, state);
  }
  return state;
}

// The "logged-in user" for this fake server. A real server reads this from the token.

let currentEmail = 'demo@flatmate.ng';

// The mock service is a device-local demo database. It is persisted so a demo account,
// profile and interest list survive force-closing the app. It is NOT shared across devices.
type PersistedMockState = {
  users: Array<[string, Omit<User, 'password'>]>;
  states: Array<[string, { interests: Array<[string, InterestStatus]>; blocked: string[]; notifications: AppNotification[] }]>;
  currentEmail: string;
};

const MOCK_DATABASE_KEY = 'flatmate.mock.database.v1';
let restoreTask: Promise<void> | null = null;
let saveQueue: Promise<void> = Promise.resolve();

async function restoreMockDatabase(): Promise<void> {
  if (!restoreTask) {
    restoreTask = (async () => {
      const saved = await loadJson<PersistedMockState | null>(MOCK_DATABASE_KEY, null);
      if (!saved) return;

      users.clear();
      for (const [email, user] of saved.users ?? []) {
        const password = await getSecret(`flatmate.mock.password:${email}`);
        users.set(email, { ...user, password: password ?? '' });
      }

      states.clear();
      for (const [email, state] of saved.states ?? []) {
        states.set(email, {
          interests: new Map(state.interests ?? []),
          blocked: new Set(state.blocked ?? []),
          notifications: state.notifications ?? [],
        });
      }
      currentEmail = saved.currentEmail || 'demo@flatmate.ng';
    })();
  }
  await restoreTask;
}

async function persistMockDatabase(): Promise<void> {
  await restoreMockDatabase();
  saveQueue = saveQueue.catch(() => undefined).then(async () => {
    const savedUsers: PersistedMockState['users'] = [];
    for (const [email, user] of users.entries()) {
      // Passwords are excluded from the database snapshot and stored in platform
      // secure storage on native devices (session storage in the browser demo).
      await setSecret(`flatmate.mock.password:${email}`, user.password);
      const { password: _password, ...safeUser } = user;
      savedUsers.push([email, safeUser]);
    }

    const snapshot: PersistedMockState = {
      users: savedUsers,
      states: Array.from(states.entries()).map(([email, state]) => [
        email,
        {
          interests: Array.from(state.interests.entries()),
          blocked: Array.from(state.blocked.values()),
          notifications: state.notifications,
        },
      ]),
      currentEmail,
    };
    await saveJson(MOCK_DATABASE_KEY, snapshot);
  });
  await saveQueue;
}


function currentUser(): User | undefined {
  return users.get(currentEmail);
}

// Everyone this user can see, scored against them, best first. Blocked people are removed.
function scoredPeople(): Match[] {
  const user = currentUser();
  const blocked = stateFor(currentEmail).blocked;
  return DEMO_PEOPLE.filter((p) => !blocked.has(p.id))
    .map((p) => scoreMatch(p, { preferences: user?.preferences, lifestyle: user?.lifestyle }))
    .sort((a, b) => b.score - a.score);
}

// ---- the endpoints (one function each) ------------------------------------------------

export async function mockSignUp(input: { name: string; email: string; password: string }) {
  await restoreMockDatabase();
  await wait();
  const email = input.email.trim().toLowerCase();
  if (users.get(email)?.verified) throw new Error('An account with this email already exists.');
  users.set(email, {
    name: input.name.trim(),
    email,
    password: input.password,
    verified: false,
    onboarded: false,
  });
  // A real server would send the code now. We just accept MOCK_OTP later.
  await persistMockDatabase();
}

export async function mockVerifyCode(email: string, code: string): Promise<string> {
  await restoreMockDatabase();
  await wait();
  const user = users.get(email.trim().toLowerCase());
  if (!user) throw new Error('We could not find that account.');
  if (code !== MOCK_OTP) throw new Error('That code is wrong. Try again.');
  user.verified = true;
  currentEmail = user.email;
  await persistMockDatabase();
  return 'mock-token-' + user.email;
}

export async function mockResendCode(_email: string) {
  await restoreMockDatabase();
  await wait(400);
}

export async function mockLogin(email: string, password: string): Promise<LoginResult> {
  await restoreMockDatabase();
  await wait();
  const user = users.get(email.trim().toLowerCase());
  if (!user || user.password !== password) throw new Error('Wrong email or password.');
  if (!user.verified) throw new Error('Please verify your email first.');
  currentEmail = user.email;
  await persistMockDatabase();
  return {
    token: 'mock-token-' + user.email,
    name: user.name,
    email: user.email,
    onboarded: user.onboarded,
    // Finished users get their saved answers back so Profile is not empty.
    ...(user.onboarded
      ? { mode: user.mode, preferences: user.preferences, lifestyle: user.lifestyle, bio: user.bio }
      : {}),
  };
}

export async function mockSavePreferences(prefs: Preferences) {
  await restoreMockDatabase();
  await wait(400);
  const user = users.get(currentEmail);
  if (user) user.preferences = prefs;
  await persistMockDatabase();
}

export async function mockSaveLifestyle(answers: Lifestyle) {
  await restoreMockDatabase();
  await wait(400);
  const user = users.get(currentEmail);
  if (user) user.lifestyle = answers;
  await persistMockDatabase();
}

export async function mockSaveProfile(input: { photos: string[]; bio: string }) {
  await restoreMockDatabase();
  await wait(700);
  const user = users.get(currentEmail);
  if (user) {
    user.onboarded = true;
    user.bio = input.bio;
  }
  await persistMockDatabase();
}

export async function mockGetMatches(): Promise<Match[]> {
  await restoreMockDatabase();
  await wait();
  return scoredPeople();
}

export async function mockGetMatch(id: string): Promise<Match> {
  await restoreMockDatabase();
  await wait(300);
  const found = scoredPeople().find((m) => m.id === id);
  if (!found) throw new Error('Match not found.');
  return found;
}

// "Mutual" = the other person is interested too (see INBOUND above).
export async function mockShowInterest(id: string): Promise<InterestStatus> {
  await restoreMockDatabase();
  await wait(400);
  const status: InterestStatus = INBOUND.has(id) ? 'mutual' : 'waiting';
  stateFor(currentEmail).interests.set(id, status);
  await persistMockDatabase();
  return status;
}

export async function mockCancelInterest(id: string) {
  await restoreMockDatabase();
  await wait(300);
  stateFor(currentEmail).interests.delete(id);
  await persistMockDatabase();
}

export async function mockGetInterests(): Promise<InterestLists> {
  await restoreMockDatabase();
  await wait(400);
  const state = stateFor(currentEmail);
  const people = scoredPeople();
  const mine: Interest[] = people
    .filter((m) => state.interests.has(m.id))
    .map((m) => ({ match: m, status: state.interests.get(m.id) as InterestStatus }));
  const inbound: Interest[] = people
    .filter((m) => INBOUND.has(m.id))
    .map((m) => ({ match: m, status: state.interests.has(m.id) ? 'mutual' : 'waiting' }));
  return { mine, inbound };
}

export async function mockGetInterestStatus(id: string): Promise<InterestStatus | null> {
  await restoreMockDatabase();
  return stateFor(currentEmail).interests.get(id) ?? null;
}

export async function mockBlockUser(id: string) {
  await restoreMockDatabase();
  await wait(400);
  const state = stateFor(currentEmail);
  state.blocked.add(id);
  state.interests.delete(id);
  await persistMockDatabase();
}

export async function mockReportUser(_id: string, _reason: string) {
  await restoreMockDatabase();
  await wait(400);
  // A real server stores the report for the moderators to review.
}

export async function mockGetNotifications(): Promise<AppNotification[]> {
  await restoreMockDatabase();
  await wait(300);
  return [...stateFor(currentEmail).notifications];
}

export async function mockMarkNotificationRead(id: string | 'all') {
  await restoreMockDatabase();
  const list = stateFor(currentEmail).notifications;
  for (const n of list) if (id === 'all' || n.id === id) n.read = true;
  await persistMockDatabase();
}

export async function mockDeleteNotification(id: string) {
  await restoreMockDatabase();
  const state = stateFor(currentEmail);
  state.notifications = state.notifications.filter((n) => n.id !== id);
  await persistMockDatabase();
}

export async function mockUnreadCount(): Promise<number> {
  await restoreMockDatabase();
  return stateFor(currentEmail).notifications.filter((n) => !n.read).length;
}

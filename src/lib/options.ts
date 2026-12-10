export const LAGOS_AREAS = [
  'Yaba',
  'Surulere',
  'Lekki',
  'Ajah',
  'Ikeja',
  'Victoria Island',
  'Ikorodu',
  'Maryland',
];

export const MOVE_IN_OPTIONS = ['Right away', 'Within a month', '1 to 3 months', 'Not sure yet'];

export const GENDER_PREFS = ['Any', 'Female only', 'Male only'];

export const ACCOMMODATION_OPTIONS = ['Flat', 'Self-contained', 'Shared apartment', 'Room'];

export const AGE_RANGES = ['18-24', '25-30', '31-35', '36-40', '41+'];


export type LifestyleGroup = 'money' | 'home' | 'social' | 'routine';

export const LIFESTYLE_QUESTIONS = [
  {
    key: 'bills',
    group: 'money',
    label: 'How do you want to share bills?',
    options: ['Split equally', 'I pay more', 'Roommate pays more', 'Flexible'],
  },
  {
    key: 'cleanliness',
    group: 'home',
    label: 'How clean do you keep your space?',
    options: ['Very clean', 'Clean', 'Average', 'Relaxed'],
  },
  {
    key: 'cooking',
    group: 'home',
    label: 'How often do you cook?',
    options: ['Daily', 'Few times a week', 'Rarely', 'Never'],
  },
  {
    key: 'kitchen',
    group: 'home',
    label: 'Dishes and kitchen habits',
    options: ['Wash immediately', 'Shared responsibility', 'Wash later'],
  },
  {
    key: 'privacy',
    group: 'social',
    label: 'How private are you?',
    options: ['Very private', 'Balanced', 'Social / Open'],
  },
  {
    key: 'noise',
    group: 'social',
    label: 'Noise level you are comfortable with',
    options: ['Very quiet', 'Moderate', 'I don’t mind noise'],
  },
  {
    key: 'guests',
    group: 'social',
    label: 'How often do you have guests over?',
    options: ['Never', 'Sometimes', 'Often'],
  },
  {
    key: 'smoking',
    group: 'social',
    label: 'Do you smoke?',
    options: ['Non-smoker', 'Smokes outside only', 'Smoker'],
  },
  {
    key: 'pets',
    group: 'social',
    label: 'How do you feel about pets?',
    options: ['Love pets', 'Okay with pets', 'No pets please'],
  },
  {
    key: 'sleep',
    group: 'routine',
    label: 'What is your daily rhythm?',
    options: ['Early bird', 'Regular hours', 'Night owl'],
  },
] as const;

// Titles for the sections on the Match Details screen (Figma screens 3 to 5).
export const GROUP_TITLES: Record<LifestyleGroup, string> = {
  money: 'Basics and Shared Expenses',
  home: 'Home Habits and Cleanliness',
  social: 'Social, Guests and Lifestyle',
  routine: 'Daily Routine',
};

// EXPLAIN: Lagos areas that are close to each other. Same area = full area score, a
// neighbour = half. Real apps use map distance; a hand-made list is enough for a demo.
export const NEARBY_AREAS: Record<string, string[]> = {
  Yaba: ['Surulere', 'Maryland', 'Ikeja'],
  Surulere: ['Yaba', 'Ikeja'],
  Ikeja: ['Maryland', 'Yaba', 'Surulere'],
  Maryland: ['Ikeja', 'Yaba'],
  Lekki: ['Ajah', 'Victoria Island'],
  Ajah: ['Lekki'],
  'Victoria Island': ['Lekki'],
  Ikorodu: [],
};

// Filter options on the Matches screen.
export const PET_FILTERS = ['Any', 'Love pets', 'Okay with pets', 'No pets please'];
export const SORT_OPTIONS = ['Best match', 'Age', 'Budget', 'City'] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

// "25-30" -> true if age is 25 to 30. "41+" -> true if age is 41 or more.
export function ageInRange(age: number, range: string): boolean {
  if (range.endsWith('+')) return age >= Number(range.replace('+', ''));
  const [low, high] = range.split('-').map(Number);
  return age >= low && age <= high;
}
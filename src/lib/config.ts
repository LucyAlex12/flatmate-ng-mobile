
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'https://flatmate-ng-backend.onrender.com/api';


export const MOCK_USER_ID = 'user-001';

// Local demo stays enabled until the deployed backend routes are verified.
export const USE_MOCK_SERVER = process.env.EXPO_PUBLIC_USE_MOCK_SERVER !== 'false';

// The OTP the fake server accepts. In real life the code arrives by SMS or email.
export const MOCK_OTP = '123456';

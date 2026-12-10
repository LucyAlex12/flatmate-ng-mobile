export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://flatmate-ng-backend.onrender.com/api';

// The real PostgreSQL-backed API is the default. Set this to true only for a local demo.
export const USE_MOCK_SERVER = process.env.EXPO_PUBLIC_USE_MOCK_SERVER === 'true';
export const MOCK_OTP = '123456';

# What the app is

FlatMate NG is a web-first mobile app that enables users to find rooms, apartments or... Flats. 
It adjusts it's selection to fit it's users preferences, perhaps the user is seeking a roommate or is a room owner.

# How to install

The app would be available in play store or downloadable from web as an apk file

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Demo data and persistence

The app currently defaults to local demo mode because the deployed backend URL was supplied without an API contract. Demo accounts, profile details, preferences, lifestyle answers, interests and notifications are stored on the device so they survive app restarts. On native Android and iOS, the local data store uses Expo SQLite and demo passwords use Expo SecureStore.

**This is local device persistence, not cloud synchronization.** Demo accounts and changes are not visible to other devices or users. The supplied Render URL remains configured, but live API mode should only be enabled after its endpoint and response formats are confirmed.

To opt into the live API mode after the backend contract is verified, set:

```env
EXPO_PUBLIC_USE_MOCK_SERVER=false
EXPO_PUBLIC_API_URL=https://flatmate-ng-backend.onrender.com/api
```

The current real API endpoint names in `src/lib/api.ts` are not all verified against the deployed service.

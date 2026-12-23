# Apna Dukaan

A mobile-first grocery storefront built with Expo and React Native. It includes product search and categories, cart quantities, checkout, Firebase email/password accounts, and per-account order history.

## Run locally

```bash
npm install
cp .env.example .env
npm start
```

For the browser version:

```bash
npm run web
```

## Connect Firebase

1. Create a Firebase project and register a Web app.
2. Enable **Authentication → Email/Password**.
3. Create a **Cloud Firestore** database.
4. Copy all six Web app settings from the Firebase config snippet into the matching `EXPO_PUBLIC_FIREBASE_*` variables in `.env` (see `.env.example`).
5. Publish the rules in `firestore.rules` in the Firestore console.

The app writes orders to Firestore and only lets the signed-in owner read them. The Firebase web API key is a public client identifier; access is controlled by Firebase Authentication and Firestore rules. Never put service-account credentials in the app.

Accounts, orders, and order history work once Firebase is configured. The Firebase JavaScript SDK restores authenticated sessions on web and native. Checkout currently supports Cash on Delivery.

## Publish

The Firebase project is selected in `.firebaserc`; the Hosting and Firestore rules configuration is in `firebase.json`.

For web, install the Firebase CLI, authenticate with the Firebase account that owns this project, then run:

```bash
npm run deploy:web
```

For an Android preview APK, install the EAS CLI and authenticate with an Expo account:

```bash
eas init
npm run build:android
```

The first EAS build links this app to your Expo account. Publishing requires valid Firebase and Expo CLI sessions; those credentials are not stored in this repository.

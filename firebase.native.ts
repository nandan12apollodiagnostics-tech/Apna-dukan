import AsyncStorage from '@react-native-async-storage/async-storage';
// Metro resolves Firebase's React Native entry point, which includes this export.
// The standard web TypeScript declarations do not expose the React Native-only helper.
// @ts-expect-error Firebase exposes this helper through its React Native entry point.
import { getReactNativePersistence, initializeAuth } from 'firebase/auth';
import { createFirebaseServices, firebaseApp, firestore } from './firebase.shared';

const auth = initializeAuth(firebaseApp, {
  persistence: getReactNativePersistence(AsyncStorage),
});
const services = createFirebaseServices(auth);

export { auth, firebaseApp, firestore };
export const { authenticate, ensureFreshAuthSession, loadOrders, saveOrder, signOut } = services;

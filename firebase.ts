import { getAuth } from 'firebase/auth';
import { createFirebaseServices, firebaseApp, firestore } from './firebase.shared';

export const auth = getAuth(firebaseApp);
const services = createFirebaseServices(auth);

export { firebaseApp, firestore };
export type { OrderRecord } from './firebase.shared';
export const { authenticate, ensureFreshAuthSession, loadOrders, saveOrder, signOut } = services;

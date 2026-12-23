import { FirebaseError, initializeApp } from 'firebase/app';
import {
  Auth,
  createUserWithEmailAndPassword,
  getIdToken,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  where,
} from 'firebase/firestore';

export type OrderRecord = {
  id: string;
  itemCount: number;
  total: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
};

export type ProductRecord = {
  id: string;
  name: string;
  detail: string;
  price: number;
  mrp: number;
  category: string;
  emoji: string;
  tint: string;
  offer: string;
};

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
};

if (!config.apiKey || !config.projectId || !config.appId) {
  throw new Error('Firebase is not configured. Add the Firebase web app settings to the local .env file.');
}

export const firebaseApp = initializeApp(config);
export const firestore = getFirestore(firebaseApp);

function firebaseMessage(error: unknown) {
  if (!(error instanceof FirebaseError)) {
    return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
  }

  switch (error.code) {
    case 'auth/email-already-in-use':
      return 'An account already exists for this email. Sign in instead.';
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Email or password is incorrect.';
    case 'auth/weak-password':
      return 'Choose a password with at least 6 characters.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/operation-not-allowed':
      return 'Enable Email/Password sign-in in Firebase Authentication.';
    case 'permission-denied':
      return 'Firebase blocked this request. Make sure the Firestore rules from firestore.rules are published.';
    case 'unavailable':
      return 'Firebase is temporarily unavailable. Check your connection and try again.';
    default:
      return error.message;
  }
}

export function createFirebaseServices(auth: Auth) {
  return {
    authenticate: async (email: string, password: string, createAccount: boolean): Promise<User> => {
      try {
        const credentials = createAccount
          ? await createUserWithEmailAndPassword(auth, email, password)
          : await signInWithEmailAndPassword(auth, email, password);
        return credentials.user;
      } catch (error) {
        throw new Error(firebaseMessage(error));
      }
    },

    ensureFreshAuthSession: async (user: User) => {
      try {
        await getIdToken(user);
        return user;
      } catch (error) {
        throw new Error(firebaseMessage(error));
      }
    },

    signOut: async () => {
      try {
        await firebaseSignOut(auth);
      } catch (error) {
        throw new Error(firebaseMessage(error));
      }
    },

    saveOrder: async (
      user: User,
      order: {
        itemCount: number;
        total: number;
        paymentMethod: string;
        customerName: string;
        phone: string;
        address: string;
        items: Array<{ id: string; name: string; price: number; qty: number }>;
      },
    ): Promise<OrderRecord> => {
      const createdAt = new Date();
      try {
        const document = await addDoc(collection(firestore, 'orders'), {
          userId: user.uid,
          customerName: order.customerName,
          phone: order.phone,
          address: order.address,
          itemCount: order.itemCount,
          total: order.total,
          paymentMethod: order.paymentMethod,
          status: 'received',
          createdAt: serverTimestamp(),
          items: order.items.map((item) => ({
            productId: item.id,
            name: item.name,
            price: item.price,
            quantity: item.qty,
          })),
        });
        return {
          id: document.id,
          itemCount: order.itemCount,
          total: order.total,
          paymentMethod: order.paymentMethod,
          status: 'received',
          createdAt: createdAt.toISOString(),
        };
      } catch (error) {
        throw new Error(firebaseMessage(error));
      }
    },

    loadOrders: async (user: User): Promise<OrderRecord[]> => {
      try {
        const ordersQuery = query(
          collection(firestore, 'orders'),
          where('userId', '==', user.uid),
          limit(10),
        );
        const result = await getDocs(ordersQuery);
        return result.docs.map((document) => {
          const data = document.data();
          const createdAt = data.createdAt instanceof Timestamp
            ? data.createdAt.toDate().toISOString()
            : '';
          return {
            id: document.id,
            itemCount: typeof data.itemCount === 'number' ? data.itemCount : 0,
            total: typeof data.total === 'number' ? data.total : 0,
            paymentMethod: typeof data.paymentMethod === 'string' ? data.paymentMethod : '',
            status: typeof data.status === 'string' ? data.status : '',
            createdAt,
          };
        }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      } catch (error) {
        throw new Error(firebaseMessage(error));
      }
    },

    loadProducts: async (): Promise<ProductRecord[]> => {
      try {
        const result = await getDocs(collection(firestore, 'products'));
        return result.docs.map((document) => {
          const data = document.data();
          return {
            id: document.id,
            name: typeof data.name === 'string' ? data.name : '',
            detail: typeof data.detail === 'string' ? data.detail : '',
            price: typeof data.price === 'number' ? data.price : 0,
            mrp: typeof data.mrp === 'number' ? data.mrp : 0,
            category: typeof data.category === 'string' ? data.category : '',
            emoji: typeof data.emoji === 'string' ? data.emoji : '🛒',
            tint: typeof data.tint === 'string' ? data.tint : '#eef4ff',
            offer: typeof data.offer === 'string' ? data.offer : '',
          };
        });
      } catch (error) {
        throw new Error(firebaseMessage(error));
      }
    },

    saveProduct: async (user: User, product: Omit<ProductRecord, 'id'>): Promise<ProductRecord> => {
      try {
        const document = await addDoc(collection(firestore, 'products'), product);
        return { id: document.id, ...product };
      } catch (error) {
        throw new Error(firebaseMessage(error));
      }
    },

    deleteProduct: async (productId: string): Promise<void> => {
      try {
        await deleteDoc(doc(firestore, 'products', productId));
      } catch (error) {
        throw new Error(firebaseMessage(error));
      }
    },
  };
}

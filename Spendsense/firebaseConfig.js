import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyB5vsUDDOIHT3u2yOxop4onu6I-X0VA36s',
  authDomain: 'spendsense-7d940.firebaseapp.com',
  projectId: 'spendsense-7d940',
  storageBucket: 'spendsense-7d940.firebasestorage.app',
  messagingSenderId: '772833632218',
  appId: '1:772833632218:web:091049be1234ca3e4faae3',
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app);

// Initialize Cloud Firestore and get a reference to the service
export const db = getFirestore(app);

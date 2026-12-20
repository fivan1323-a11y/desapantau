import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

/**
 * Konfigurasi Firebase untuk proyek DesaPantau.
 *
 * CARA MENGISI:
 * 1. Buka Firebase Console (https://console.firebase.google.com/).
 * 2. Pilih proyek Anda -> Project Settings -> General -> Your apps (Web app).
 * 3. Salin setiap nilai dari `firebaseConfig` ke placeholder di bawah ini.
 * 4. Pastikan Authentication (Email/Password) dan Realtime Database sudah diaktifkan.
 */
const firebaseConfig: FirebaseOptions = {
  apiKey: 'AIzaSyAo-FV5AIuHD0LMGUvFAr75T_tc7ZtoUKE',
  authDomain: 'desapantau-pgpbl.firebaseapp.com',
  databaseURL: 'https://desapantau-pgpbl-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'desapantau-pgpbl',
  storageBucket: 'desapantau-pgpbl.firebasestorage.app',
  messagingSenderId: '975635976923',
  appId: '1:975635976923:web:f6d55a33d8fc6b30e8b2fe',
};

/**
 * Bernilai `false` selama konfigurasi di atas masih berupa placeholder.
 */
export const isFirebaseConfigured = !Object.values(firebaseConfig).some(
  (value) => typeof value === 'string' && value.includes('GANTI_DENGAN_')
);

/**
 * Mencegah inisialisasi ganda saat Fast Refresh / HMR aktif.
 */
export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);

export const db = getDatabase(app);

/** Path utama penyimpanan titik laporan pada Firebase Realtime Database. */
export const POINTS_PATH = 'points';

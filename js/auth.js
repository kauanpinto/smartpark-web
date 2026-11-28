import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js';
import { firebaseConfig } from './config.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

export const authReady = new Promise((resolve) => {
  const unsubscribe = onAuthStateChanged(auth, (user) => {
    unsubscribe();
    resolve(user);
  });
});

export function getCurrentUser() {
  return auth.currentUser;
}

export async function getIdToken(forceRefresh = false) {
  const user = auth.currentUser ?? (await authReady);

  if (!user) return null;

  return user.getIdToken(forceRefresh);
}

export async function isAdmin(forceRefresh = false) {
  const user = auth.currentUser ?? (await authReady);

  if (!user) return false;

  const result = await user.getIdTokenResult(forceRefresh);

  return result.claims.role === 'admin';
}

export async function login(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email, password);

  return cred.user;
}

export async function register(email, password) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);

  return cred.user;
}

export async function logout() {
  await signOut(auth);
}

import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithCredential,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { app, db } from './syncService';

export const auth = getAuth(app);

export interface UserProfile {
  uid: string;
  email?: string;
  displayName?: string;
  photoURL?: string;
  role?: string;
  rol?: string;
  userRole?: string;
  preferredBrands?: string | string[];
  phoneNumber?: string;
  preferredSize?: string | number;
  preferred_size?: string | number;
  shoeSize?: string | number;
  shoe_size?: string | number;
  size?: string | number;
  talla?: string | number;
  [key: string]: unknown;
}

export interface UserPreferences {
  preferredBrands: string;
  preferredSize: string;
  phoneNumber: string;
}

const ADMIN_ROLES = ['admin', 'administrator', 'administrador'];

export const getUserRole = (profile?: UserProfile | null): 'admin' | 'user' => {
  const roles = [profile?.role, profile?.rol, profile?.userRole]
    .map(role => String(role || '').trim().toLowerCase());
  return roles.some(role => ADMIN_ROLES.includes(role)) ? 'admin' : 'user';
};

export const readPreferredShoeSize = (profile?: UserProfile | null): string => {
  const size = [profile?.preferredSize, profile?.preferred_size, profile?.shoeSize, profile?.shoe_size, profile?.size, profile?.talla]
    .find(value => value !== null && value !== undefined && String(value).trim() !== '');
  return size === null || size === undefined ? '' : String(size);
};

export const readUserProfile = async (uid: string): Promise<UserProfile | null> => {
  const profileSnapshot = await getDoc(doc(db, 'users', uid));
  return profileSnapshot.exists() ? { ...profileSnapshot.data(), uid } as UserProfile : null;
};

export const ensureUserProfile = async (user: User, emailFallback = ''): Promise<UserProfile> => {
  const profileRef = doc(db, 'users', user.uid);
  const profileSnapshot = await getDoc(profileRef);
  const existingProfile = profileSnapshot.exists() ? profileSnapshot.data() : {};
  const identity = {
    email: user.email?.trim() || emailFallback.trim() || String(existingProfile.email || '').trim(),
    displayName: user.displayName || '',
    photoURL: user.photoURL || '',
    updatedAt: serverTimestamp(),
  };

  if (profileSnapshot.exists()) {
    await setDoc(profileRef, identity, { merge: true });
    return { ...profileSnapshot.data(), ...identity, uid: user.uid } as UserProfile;
  }

  const newProfile = {
    ...identity,
    role: 'user',
    preferredBrands: '',
    preferredSize: '',
    phoneNumber: '',
    createdAt: serverTimestamp(),
  };
  await setDoc(profileRef, newProfile, { merge: true });
  return { ...newProfile, uid: user.uid } as UserProfile;
};

const isCapacitorNative = () => typeof window !== 'undefined' && Boolean((window as any).Capacitor?.isNativePlatform?.());

export const signInWithGoogle = async () => {
  await setPersistence(auth, browserLocalPersistence);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  if (isCapacitorNative()) {
    const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
    const credential = result.credential;
    if (!credential?.idToken && !credential?.accessToken) {
      throw new Error('Google Sign-In no devolvió una credencial válida.');
    }
    return signInWithCredential(auth, GoogleAuthProvider.credential(credential.idToken, credential.accessToken));
  }

  try {
    return await signInWithPopup(auth, provider);
  } catch (error: any) {
    if (error?.code === 'auth/popup-blocked' || error?.code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider);
      return;
    }
    throw error;
  }
};

export const signInWithApple = async () => {
  await setPersistence(auth, browserLocalPersistence);
  const provider = new OAuthProvider('apple.com');
  provider.addScope('email');
  provider.addScope('name');

  if (isCapacitorNative()) {
    const result = await FirebaseAuthentication.signInWithApple({
      skipNativeAuth: true,
      scopes: ['email', 'name'],
    });
    const credential = result.credential;
    if (!credential?.idToken) {
      throw new Error('Apple Sign-In no devolvió un token de identidad válido.');
    }
    const firebaseCredential = provider.credential({
      idToken: credential.idToken,
      rawNonce: credential.nonce,
    });
    return signInWithCredential(auth, firebaseCredential);
  }

  try {
    return await signInWithPopup(auth, provider);
  } catch (error: any) {
    if (error?.code === 'auth/popup-blocked' || error?.code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider);
      return;
    }
    throw error;
  }
};

export const signOutUser = () => signOut(auth);

export const updateUserPreferences = async (uid: string, preferences: UserPreferences): Promise<void> => {
  await setDoc(doc(db, 'users', uid), {
    ...preferences,
    updatedAt: serverTimestamp(),
  }, { merge: true });
};
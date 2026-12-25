import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  OAuthProvider,
  deleteUser,
  signInWithCredential,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  User,
  UserCredential,
} from 'firebase/auth';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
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
  // Legacy fields kept for compatibility with older Firestore documents.
  preferredBrands?: string | string[];
  phoneNumber?: string;
  phone?: string;
  preferredSize?: string | number;
  preferred_size?: string | number;
  shoeSize?: string | number;
  shoe_size?: string | number;
  footwearSize?: string | number;
  footwear_size?: string | number;
  size?: string | number;
  talla?: string | number;
  compressionShirtSize?: string | number;
  compression_shirt_size?: string | number;
  compressionShortsSize?: string | number;
  compression_shorts_size?: string | number;
  [key: string]: unknown;
}

export interface UserPreferences {
  shoeSize: string;
  footwearSize?: string;
  compressionShirtSize: string;
  compressionShortsSize: string;
  preferredSize?: string;
}

const SHOE_SIZE_OPTIONS = new Set(Array.from({ length: 11 }, (_, index) => `${index + 5} US`));
const CLOTHING_SIZE_OPTIONS = new Set(['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']);
const ADMIN_ROLES = ['admin', 'administrator', 'administrador'];

const normalizeShoeSize = (value: unknown): string => {
  const match = String(value ?? '').trim().toUpperCase().match(/^(\d{1,2})(?:\s*US)?$/);
  if (!match) return '';
  const normalizedSize = `${Number(match[1])} US`;
  return SHOE_SIZE_OPTIONS.has(normalizedSize) ? normalizedSize : '';
};

const normalizeClothingSize = (value: unknown): string => {
  const normalizedSize = String(value ?? '').trim().toUpperCase();
  return CLOTHING_SIZE_OPTIONS.has(normalizedSize) ? normalizedSize : '';
};

export const getUserRole = (profile?: UserProfile | null): 'admin' | 'user' => {
  const roles = [profile?.role, profile?.rol, profile?.userRole]
    .map(role => String(role || '').trim().toLowerCase());
  return roles.some(role => ADMIN_ROLES.includes(role)) ? 'admin' : 'user';
};

export const readPreferredShoeSize = (profile?: UserProfile | null): string => {
  return [profile?.preferredSize, profile?.preferred_size, profile?.shoeSize, profile?.shoe_size, profile?.footwearSize, profile?.footwear_size, profile?.size, profile?.talla]
    .map(normalizeShoeSize)
    .find(Boolean) || '';
};

export const readCompressionShirtSize = (profile?: UserProfile | null): string => {
  return [profile?.compressionShirtSize, profile?.compression_shirt_size]
    .map(normalizeClothingSize)
    .find(Boolean) || '';
};

export const readCompressionShortsSize = (profile?: UserProfile | null): string => {
  return [profile?.compressionShortsSize, profile?.compression_shorts_size]
    .map(normalizeClothingSize)
    .find(Boolean) || '';
};

export const readUserProfile = async (uid: string): Promise<UserProfile | null> => {
  const profileSnapshot = await getDoc(doc(db, 'users', uid));
  return profileSnapshot.exists() ? { ...profileSnapshot.data(), uid } as UserProfile : null;
};

export const ensureUserProfile = async (user: User, emailFallback = ''): Promise<UserProfile> => {
  const profileRef = doc(db, 'users', user.uid);
  const profileSnapshot = await getDoc(profileRef);
  const existingProfile = profileSnapshot.exists() ? profileSnapshot.data() : {};
  const photoURL = user.photoURL
    || user.providerData.find(provider => provider.photoURL)?.photoURL
    || String(existingProfile.photoURL || '').trim();
  const identity = {
    email: user.email?.trim() || emailFallback.trim() || String(existingProfile.email || '').trim(),
    displayName: user.displayName || '',
    photoURL,
    updatedAt: serverTimestamp(),
  };

  if (profileSnapshot.exists()) {
    await setDoc(profileRef, identity, { merge: true });
    return { ...profileSnapshot.data(), ...identity, uid: user.uid } as UserProfile;
  }

  const newProfile = {
    ...identity,
    role: 'user',
    preferredSize: '',
    shoeSize: '',
    footwearSize: '',
    compressionShirtSize: '',
    compressionShortsSize: '',
    createdAt: serverTimestamp(),
  };
  await setDoc(profileRef, newProfile, { merge: true });
  return { ...newProfile, uid: user.uid } as UserProfile;
};

const isCapacitorNative = () => typeof window !== 'undefined' && Boolean((window as any).Capacitor?.isNativePlatform?.());

const persistNativePhotoURL = async (credential: UserCredential, nativePhotoURL?: string | null): Promise<UserCredential> => {
  const photoURL = credential.user.photoURL
    || credential.user.providerData.find(provider => provider.photoURL)?.photoURL
    || nativePhotoURL?.trim()
    || '';
  if (!photoURL) return credential;

  try {
    if (credential.user.photoURL !== photoURL) {
      await updateProfile(credential.user, { photoURL });
    }
  } catch (error) {
    console.warn('Unable to update native profile photo in Firebase Auth:', error);
  }
  const profileRef = doc(db, 'users', credential.user.uid);
  try {
    const profileSnapshot = await getDoc(profileRef);
    if (profileSnapshot.exists()) {
      await setDoc(profileRef, {
        photoURL,
        updatedAt: serverTimestamp(),
      }, { merge: true });
    }
  } catch (error) {
    console.warn('Unable to sync native profile photo to Firestore:', error);
  }
  return credential;
};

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
    const userCredential = await signInWithCredential(auth, GoogleAuthProvider.credential(credential.idToken, credential.accessToken));
    return persistNativePhotoURL(userCredential, result.user?.photoUrl);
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
    const userCredential = await signInWithCredential(auth, firebaseCredential);
    return persistNativePhotoURL(userCredential, result.user?.photoUrl);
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

export const deleteCurrentUserAccount = async (): Promise<void> => {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('No hay una sesión activa para eliminar la cuenta.');

  await deleteDoc(doc(db, 'users', currentUser.uid));
  await deleteUser(currentUser);
};

export const updateUserPreferences = async (uid: string, preferences: UserPreferences): Promise<void> => {
  const shoeSize = normalizeShoeSize(preferences.shoeSize);
  const compressionShirtSize = normalizeClothingSize(preferences.compressionShirtSize);
  const compressionShortsSize = normalizeClothingSize(preferences.compressionShortsSize);
  if (!shoeSize || !compressionShirtSize || !compressionShortsSize) {
    throw new Error('Selecciona una talla válida para cada categoría.');
  }

  await setDoc(doc(db, 'users', uid), {
    shoeSize,
    footwearSize: normalizeShoeSize(preferences.footwearSize) || shoeSize,
    compressionShirtSize,
    compressionShortsSize,
    preferredSize: normalizeShoeSize(preferences.preferredSize) || shoeSize,
    updatedAt: serverTimestamp(),
  }, { merge: true });
};
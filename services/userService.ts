import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { auth, getUserRole, readUserProfile, UserProfile } from './authService';
import { db } from './syncService';

export const userService = {
  getProfile: async (uid: string): Promise<UserProfile | null> => readUserProfile(uid),

  getAllUsers: async (): Promise<UserProfile[]> => {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error('Debes iniciar sesión para consultar usuarios.');

    const currentProfile = await readUserProfile(currentUser.uid);
    if (getUserRole(currentProfile) !== 'admin') {
      throw new Error('Solo los administradores pueden consultar la lista de usuarios.');
    }

    const snapshot = await getDocs(collection(db, 'users'));
    return snapshot.docs.map(userDoc => ({ ...userDoc.data(), uid: userDoc.id } as UserProfile));
  }
};
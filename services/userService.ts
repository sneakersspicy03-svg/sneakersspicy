import { collection, doc, FieldPath, getDoc, increment, onSnapshot, serverTimestamp, Unsubscribe, updateDoc } from 'firebase/firestore';
import { auth, getUserRole, readUserProfile, UserProfile } from './authService';
import { db } from './syncService';
import { CartItem, Product } from '../types';

export const userService = {
  getProfile: async (uid: string): Promise<UserProfile | null> => readUserProfile(uid),

  subscribeToAllUsers: async (
    onUsersChanged: (users: UserProfile[]) => void,
    onError: (error: Error) => void
  ): Promise<Unsubscribe> => {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error('Debes iniciar sesión para consultar usuarios.');

    const currentProfile = await readUserProfile(currentUser.uid);
    if (getUserRole(currentProfile) !== 'admin') {
      throw new Error('Solo los administradores pueden consultar la lista de usuarios.');
    }

    return onSnapshot(collection(db, 'users'), snapshot => {
      onUsersChanged(snapshot.docs.map(userDoc => ({ ...userDoc.data(), uid: userDoc.id } as UserProfile)));
    }, onError);
  },

  saveUserCart: async (uid: string, cart: CartItem[]): Promise<void> => {
    const persistedCart = cart.map(item => ({
      id: item.id,
      name: item.name,
      brand: item.brand,
      price: item.price,
      image: item.image,
      quantity: item.quantity,
      selectedSize: item.selectedSize
    }));
    await updateDoc(doc(db, 'users', uid), {
      cart: persistedCart,
      updatedAt: serverTimestamp()
    });
  },

  recordProductView: async (uid: string, product: Product): Promise<void> => {
    const productId = String(product.id || '').trim();
    if (!productId) return;

    await updateDoc(doc(db, 'users', uid),
      new FieldPath('activity', 'productEngagement', productId, 'views'), increment(1),
      new FieldPath('activity', 'productEngagement', productId, 'lastViewedAt'), serverTimestamp(),
      new FieldPath('activity', 'productEngagement', productId, 'productName'), product.name || productId,
      new FieldPath('activity', 'productEngagement', productId, 'imageUrl'), product.image || '',
      'updatedAt', serverTimestamp()
    );
  }
};
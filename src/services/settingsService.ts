import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  increment, 
  serverTimestamp, 
  onSnapshot 
} from "firebase/firestore";
import { db } from "../lib/firebase";

export interface GeneralStats {
  bags: number;
  stickers: number;
  products: number;
  updatedAt: any;
  freeShippingAllSite?: boolean;
}

const DOC_ID = "general_inventory";
const COLLECTION = "settings";

/**
 * Subscribes to general inventory statistics (cumulative totals).
 * If the document doesn't exist, it initializes it with the base values provided by the user.
 */
export const subscribeToGeneralStats = (callback: (stats: GeneralStats) => void) => {
  const docRef = doc(db, COLLECTION, DOC_ID);
  
  return onSnapshot(docRef, (snap) => {
    if (snap.exists()) {
      callback(snap.data() as GeneralStats);
    } else {
      // Initialize with base values as requested by the user
      const initialStats: GeneralStats = {
        bags: 257,
        stickers: 520,
        products: 342,
        freeShippingAllSite: false,
        updatedAt: serverTimestamp()
      };
      setDoc(docRef, initialStats);
    }
  });
};

/**
 * Explicitly increment the general product count.
 * Used when a new batch (lote) is added.
 */
export const incrementGeneralProducts = async (amount: number) => {
  const docRef = doc(db, COLLECTION, DOC_ID);
  const snap = await getDoc(docRef);
  
  if (!snap.exists()) {
    // Ensure doc exists before incrementing
    await setDoc(docRef, {
      bags: 257,
      stickers: 520,
      products: 342 + amount,
      updatedAt: serverTimestamp()
    });
    return;
  }
  
  return await updateDoc(docRef, {
    products: increment(amount),
    updatedAt: serverTimestamp()
  });
};

/**
 * Increment the general bags count.
 */
export const incrementGeneralBags = async (amount: number) => {
  const docRef = doc(db, COLLECTION, DOC_ID);
  const snap = await getDoc(docRef);
  
  if (!snap.exists()) {
    await setDoc(docRef, {
      bags: 257 + amount,
      stickers: 520,
      products: 342,
      updatedAt: serverTimestamp()
    });
    return;
  }

  return await updateDoc(docRef, {
    bags: increment(amount),
    updatedAt: serverTimestamp()
  });
};

/**
 * Increment the general stickers count.
 */
export const incrementGeneralStickers = async (amount: number) => {
  const docRef = doc(db, COLLECTION, DOC_ID);
  const snap = await getDoc(docRef);
  
  if (!snap.exists()) {
    await setDoc(docRef, {
      bags: 257,
      stickers: 520 + amount,
      products: 342,
      updatedAt: serverTimestamp()
    });
    return;
  }

  return await updateDoc(docRef, {
    stickers: increment(amount),
    updatedAt: serverTimestamp()
  });
};

/**
 * Toggle site-wide free shipping configuration.
 */
export const updateFreeShippingAllSite = async (enabled: boolean) => {
  const docRef = doc(db, COLLECTION, DOC_ID);
  const snap = await getDoc(docRef);
  
  if (!snap.exists()) {
    await setDoc(docRef, {
      bags: 257,
      stickers: 520,
      products: 342,
      freeShippingAllSite: enabled,
      updatedAt: serverTimestamp()
    });
    return;
  }

  return await updateDoc(docRef, {
    freeShippingAllSite: enabled,
    updatedAt: serverTimestamp()
  });
};

import { 
  collection, 
  addDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  query, 
  where, 
  getDocs, 
  serverTimestamp,
  Timestamp
} from "firebase/firestore";
import { db } from "../lib/firebase";

export interface AccessKey {
  id: string;
  key: string;
  label: string;
  createdAt: Timestamp;
  expiresAt: Timestamp;
  used: boolean;
  usedBy?: string;
  targetType?: 'lead' | 'client';
  loyaltyPoints?: number;
}

const COLLECTION_NAME = "accessKeys";

/**
 * Generate a random alphanumeric key
 */
function generateKey(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let key = "MDL-";
  for (let i = 0; i < 8; i++) {
    key += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return key;
}

/**
 * Create a new temporary access key
 */
export const createAccessKey = async (
  label: string, 
  hoursValid: number = 48, 
  targetType: 'lead' | 'client' = 'client',
  loyaltyPoints: number = 0
): Promise<string> => {
  const key = generateKey();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + hoursValid * 60 * 60 * 1000);

  await addDoc(collection(db, COLLECTION_NAME), {
    key,
    label,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromDate(expiresAt),
    used: false,
    targetType,
    loyaltyPoints,
  });

  return key;
};

/**
 * Validate a key - check if it exists, not expired, and not used
 */
export const validateAccessKey = async (keyInput: string): Promise<AccessKey | null> => {
  const cleanKey = keyInput.trim().toUpperCase();
  const q = query(
    collection(db, COLLECTION_NAME),
    where("key", "==", cleanKey),
    where("used", "==", false)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;

  const docSnap = snap.docs[0];
  const data = docSnap.data();
  const accessKey = { id: docSnap.id, ...data } as AccessKey;

  // Check expiration
  const now = new Date();
  const expiresAt = accessKey.expiresAt.toDate();
  if (now > expiresAt) return null;

  return accessKey;
};

/**
 * Mark a key as used
 */
export const markKeyAsUsed = async (keyId: string, usedByName: string): Promise<void> => {
  const { updateDoc: updateDocFn } = await import("firebase/firestore");
  const keyRef = doc(db, COLLECTION_NAME, keyId);
  await updateDocFn(keyRef, {
    used: true,
    usedBy: usedByName,
  });
};

/**
 * Delete an access key
 */
export const deleteAccessKey = async (id: string): Promise<void> => {
  const keyRef = doc(db, COLLECTION_NAME, id);
  await deleteDoc(keyRef);
};

/**
 * Subscribe to all access keys (for admin panel)
 */
export const subscribeToAccessKeys = (callback: (keys: AccessKey[]) => void) => {
  const q = query(collection(db, COLLECTION_NAME));
  return onSnapshot(q, (snapshot) => {
    const keys = snapshot.docs.map(d => ({
      id: d.id,
      ...d.data()
    })) as AccessKey[];
    // Sort by createdAt desc
    keys.sort((a, b) => {
      const ta = a.createdAt?.toDate?.()?.getTime() || 0;
      const tb = b.createdAt?.toDate?.()?.getTime() || 0;
      return tb - ta;
    });
    callback(keys);
  });
};

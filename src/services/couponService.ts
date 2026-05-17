import { 
  collection, 
  addDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  query, 
  where, 
  getDocs, 
  updateDoc,
  serverTimestamp,
  Timestamp
} from "firebase/firestore";
import { db } from "../lib/firebase";

export interface Coupon {
  id: string;
  code: string;
  partnerName: string;
  discountType: "shipping" | "amount" | "percentage";
  discountValue: number; // 0 for 100% shipping discount if type is shipping, value for amount, or percentage (e.g. 10 for 10%)
  category: "partner" | "medellin";
  usageCount: number;
  createdAt: Timestamp;
  expiresAt: Timestamp;
}

const COLLECTION_NAME = "coupons";


/**
 * Create a new partner coupon
 */
export const createCoupon = async (
  partnerName: string, 
  daysValid: number = 365,
  discountType: "shipping" | "amount" | "percentage" = "shipping",
  discountValue: number = 0,
  category: "partner" | "medellin" = "partner"
): Promise<string> => {
  const code = partnerName.toUpperCase().replace(/\s+/g, '').trim();
  
  // Check if code already exists
  const q = query(collection(db, COLLECTION_NAME), where("code", "==", code));
  const snap = await getDocs(q);
  if (!snap.empty) {
    throw new Error("Já existe um cupom com este código.");
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + daysValid * 24 * 60 * 60 * 1000);

  await addDoc(collection(db, COLLECTION_NAME), {
    code,
    partnerName,
    discountType,
    discountValue,
    category,
    usageCount: 0,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromDate(expiresAt),
  });

  return code;
};

/**
 * Validate a coupon code
 */
export const validateCoupon = async (codeInput: string): Promise<{ valid: boolean; message?: string; coupon?: Coupon }> => {
  const cleanCode = codeInput.trim().toUpperCase();
  const q = query(
    collection(db, COLLECTION_NAME),
    where("code", "==", cleanCode)
  );
  
  const snap = await getDocs(q);
  if (snap.empty) return { valid: false, message: "Cupom não encontrado." };

  const docSnap = snap.docs[0];
  const coupon = { id: docSnap.id, ...docSnap.data() } as Coupon;

  // Check expiration
  const now = new Date();
  if (now > coupon.expiresAt.toDate()) return { valid: false, message: "Este cupom expirou." };

  return { valid: true, coupon };
};

/**
 * Mark a coupon as used by its code
 */
export const markCouponAsUsed = async (couponCode: string, customerPhone: string): Promise<void> => {
  const cleanCode = couponCode.trim().toUpperCase();
  const q = query(
    collection(db, COLLECTION_NAME),
    where("code", "==", cleanCode)
  );
  
  const snap = await getDocs(q);
  if (snap.empty) return;

  const docId = snap.docs[0].id;
  const couponRef = doc(db, COLLECTION_NAME, docId);
  const currentCount = snap.docs[0].data().usageCount || 0;
  
  await updateDoc(couponRef, {
    usageCount: currentCount + 1,
    lastUsedAt: serverTimestamp(),
    lastUsedBy: customerPhone
  });
};

/**
 * Delete a coupon
 */
export const deleteCoupon = async (id: string): Promise<void> => {
  const couponRef = doc(db, COLLECTION_NAME, id);
  await deleteDoc(couponRef);
};

/**
 * Subscribe to coupons for admin
 */
export const subscribeToCoupons = (callback: (coupons: Coupon[]) => void) => {
  const q = query(collection(db, COLLECTION_NAME));
  return onSnapshot(q, (snapshot) => {
    const coupons = snapshot.docs.map(d => ({
      id: d.id,
      ...d.data()
    })) as Coupon[];
    // Sort by createdAt desc
    coupons.sort((a, b) => {
      const ta = (a.createdAt as any)?.toDate?.()?.getTime() || 0;
      const tb = (b.createdAt as any)?.toDate?.()?.getTime() || 0;
      return tb - ta;
    });
    callback(coupons);
  });
};

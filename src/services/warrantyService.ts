import {
  collection,
  addDoc,
  updateDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  where,
  serverTimestamp,
  Timestamp,
  getDocs
} from "firebase/firestore";
import { db } from "../lib/firebase";

export type WarrantyReasonType = 'inicializacao' | 'vazamento' | 'ativacao' | 'energia' | 'outro';
export type WarrantyAnalysisLevel = 'normal' | 'aprofundada';
export type WarrantyStatus = 'solicitada' | 'em_analise' | 'aprovada' | 'recusada' | 'produto_reenviado' | 'finalizada';

export interface WarrantyClaim {
  id: string;
  orderId: string;           // Firestore doc ID
  orderCode: string;         // Human-readable (MR-BJ9A)
  customerId: string;
  customerName: string;
  customerPhone: string;

  // Item
  productName: string;
  flavor: string;
  quantity: number;

  // Claim details
  reasonType: WarrantyReasonType;
  description: string;
  mediaBase64: string[];     // Base64 encoded media (photos/videos)

  // Auto-classification
  analysisLevel: WarrantyAnalysisLevel;
  daysSincePurchase: number;

  // Status
  status: WarrantyStatus;

  // Timestamps
  createdAt: Timestamp;
  updatedAt?: Timestamp;
  orderConfirmedAt?: Timestamp;

  // Admin
  adminNotes?: string;
  replacementOrderCode?: string;
}

const COLLECTION_NAME = "warrantyClaims";

/**
 * Creates a new warranty claim in Firestore.
 */
export const createWarrantyClaim = async (
  data: Omit<WarrantyClaim, "id" | "createdAt" | "updatedAt">
): Promise<string> => {
  const docRef = await addDoc(collection(db, COLLECTION_NAME), {
    ...data,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
};

/**
 * Real-time listener for ALL warranty claims (Admin use).
 */
export const subscribeToWarrantyClaims = (callback: (claims: WarrantyClaim[]) => void) => {
  const q = query(collection(db, COLLECTION_NAME));
  return onSnapshot(q, (snapshot) => {
    const claims = snapshot.docs.map(d => ({
      id: d.id,
      ...d.data()
    })) as WarrantyClaim[];
    // Sort in-memory to avoid requiring a composite index
    claims.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    callback(claims);
  }, (error) => {
    console.error('Error fetching warranty claims:', error);
    callback([]);
  });
};

/**
 * Real-time listener for a specific customer's warranty claims.
 */
export const subscribeToCustomerClaims = (
  customerId: string,
  callback: (claims: WarrantyClaim[]) => void
) => {
  // Use only where() to avoid composite index requirement
  const q = query(
    collection(db, COLLECTION_NAME),
    where("customerId", "==", customerId)
  );
  return onSnapshot(q, (snapshot) => {
    const claims = snapshot.docs.map(d => ({
      id: d.id,
      ...d.data()
    })) as WarrantyClaim[];
    // Sort in-memory
    claims.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    callback(claims);
  }, (error) => {
    console.error('Error fetching customer claims:', error);
    callback([]);
  });
};

/**
 * Admin: update claim status and optional notes.
 */
export const updateClaimStatus = async (
  claimId: string,
  status: WarrantyStatus,
  adminNotes?: string,
  replacementOrderCode?: string
): Promise<void> => {
  const ref = doc(db, COLLECTION_NAME, claimId);
  const updateData: Record<string, any> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (adminNotes !== undefined) updateData.adminNotes = adminNotes;
  if (replacementOrderCode !== undefined) updateData.replacementOrderCode = replacementOrderCode;
  await updateDoc(ref, updateData);
};

/**
 * Fetch all warranty claims for a specific order.
 */
export const getClaimsByOrder = async (orderId: string): Promise<WarrantyClaim[]> => {
  const q = query(
    collection(db, COLLECTION_NAME),
    where("orderId", "==", orderId)
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() })) as WarrantyClaim[];
};

/**
 * Calculate warranty eligibility and analysis level based on days since purchase.
 * Returns null if outside warranty window (>20 days).
 */
export const getWarrantyEligibility = (confirmedAt: Date): {
  eligible: boolean;
  days: number;
  level: WarrantyAnalysisLevel | null;
  label: string;
  color: string;
} => {
  const now = new Date();
  const diffMs = now.getTime() - confirmedAt.getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (days <= 15) {
    return { eligible: true, days, level: 'normal', label: 'Dentro do prazo', color: 'green' };
  } else if (days <= 20) {
    return { eligible: true, days, level: 'aprofundada', label: 'Análise aprofundada', color: 'yellow' };
  } else {
    return { eligible: false, days, level: null, label: 'Fora do prazo', color: 'red' };
  }
};

/**
 * Convert any file to base64 string.
 * For images, it performs a compression. For others (like video), it just reads the data.
 */
export const fileToBase64 = (file: File, maxWidth = 600): Promise<string> => {
  return new Promise((resolve, reject) => {
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let { width, height } = img;
          if (width > maxWidth) {
            height = (height * maxWidth) / width;
            width = maxWidth;
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) { reject(new Error('Canvas context failed')); return; }
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.4));
        };
        img.onerror = reject;
        img.src = e.target?.result as string;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    } else {
      // For videos or other files, just read as data URL
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    }
  });
};

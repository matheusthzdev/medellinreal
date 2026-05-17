import { 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  query, 
  orderBy,
  serverTimestamp,
  Timestamp,
  getDocs,
  where
} from "firebase/firestore";
import { db } from "../lib/firebase";

export interface Customer {
  id: string;
  name: string;
  username?: string;
  instagram?: string;
  email?: string;
  phone?: string;
  referredBy?: string; // username of the referrer
  status: "active" | "pending" | "blocked" | "rejected";
  referralType?: string;
  influencerHandle?: string;
  isInfluencerValid?: boolean;
  referralPhone?: string;
  isReferralPhoneValid?: boolean;
  referredByCode?: string;
  referredByName?: string;
  referredByIdentity?: string;
  referredByType?: "influencer" | "customer";
  internalNotes?: string;
  loyaltyPoints?: number;
  totalPurchases?: number;
  type?: "lead" | "client";
  createdAt?: Timestamp;
  lastLogin?: Timestamp;
  passwordResetPending?: boolean;
  passwordResetApproved?: boolean;
  accessPassword?: string | null;
}

const COLLECTION_NAME = "customers";

export const subscribeToCustomers = (callback: (customers: Customer[]) => void) => {
  const q = query(collection(db, COLLECTION_NAME), orderBy("createdAt", "desc"));
  return onSnapshot(q, (snapshot) => {
    const customers = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Customer[];
    callback(customers);
  }, (error) => {
    console.error("Error fetching customers:", error);
  });
};

export const addCustomer = async (customer: Omit<Customer, "id" | "createdAt" | "lastLogin">) => {
  return await addDoc(collection(db, COLLECTION_NAME), {
    ...customer,
    createdAt: serverTimestamp(),
  });
};

export const updateCustomer = async (id: string, customer: Partial<Omit<Customer, "id">>) => {
  const customerRef = doc(db, COLLECTION_NAME, id);
  return await updateDoc(customerRef, {
    ...customer,
    updatedAt: serverTimestamp()
  });
};

export const deleteCustomer = async (id: string) => {
  const customerRef = doc(db, COLLECTION_NAME, id);
  return await deleteDoc(customerRef);
};

export const getAuthorizedCustomer = async (emailOrPhone: string) => {
  if (!emailOrPhone || !emailOrPhone.trim()) return null;

  const qEmail = query(collection(db, COLLECTION_NAME), where("email", "==", emailOrPhone));
  const qPhone = query(collection(db, COLLECTION_NAME), where("phone", "==", emailOrPhone));
  
  // Also try with prefix 55 if it's a phone-like string
  let qPhoneAlt = null;
  if (/^\d+$/.test(emailOrPhone) && !emailOrPhone.startsWith("55") && emailOrPhone.length >= 10) {
    qPhoneAlt = query(collection(db, COLLECTION_NAME), where("phone", "==", `55${emailOrPhone}`));
  }
  
  const [emailSnap, phoneSnap, phoneAltSnap] = await Promise.all([
    getDocs(qEmail), 
    getDocs(qPhone),
    qPhoneAlt ? getDocs(qPhoneAlt) : Promise.resolve({ docs: [] })
  ]);
  
  // Combine all found docs
  const allDocs = [...emailSnap.docs, ...phoneSnap.docs, ...(phoneAltSnap as any).docs];
  
  if (allDocs.length === 0) return null;
  
  // Prioritize active account, then the first one found
  const activeDoc = allDocs.find(d => d.data().status === "active");
  const docSnap = activeDoc || allDocs[0];
  
  return { id: docSnap.id, ...docSnap.data() } as Customer;
};

export const checkCustomerExistsByPhone = async (phone: string): Promise<boolean> => {
  const q = query(collection(db, COLLECTION_NAME), where("phone", "==", phone));
  const snap = await getDocs(q);
  return !snap.empty;
};

export const getCustomerByPhone = async (phone: string): Promise<Customer | null> => {
  // Simplified query to avoid composite index requirements
  const q = query(collection(db, COLLECTION_NAME), where("phone", "==", phone));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const docSnap = snap.docs[0];
  const data = docSnap.data() as Customer;
  // Filter status locally
  if (data.status !== "active") return null;
  return { id: docSnap.id, ...data } as Customer;
};

export const getCustomerByUsername = async (username: string): Promise<Customer | null> => {
  if (!username) return null;
  const normalized = username.trim().toLowerCase();
  const q = query(collection(db, COLLECTION_NAME), where("username", "==", normalized));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const docSnap = snap.docs[0];
  return { id: docSnap.id, ...docSnap.data() } as Customer;
};

export const checkUsernameExists = async (username: string): Promise<boolean> => {
  if (!username) return false;
  const normalized = username.trim().toLowerCase();
  const q = query(collection(db, COLLECTION_NAME), where("username", "==", normalized));
  const snap = await getDocs(q);
  return !snap.empty;
};

export const incrementLoyaltyPoints = async (customerId: string, pointsToAdd: number) => {
  const { increment } = await import("firebase/firestore");
  const customerRef = doc(db, COLLECTION_NAME, customerId);
  return await updateDoc(customerRef, {
    loyaltyPoints: increment(pointsToAdd),
    totalPurchases: increment(pointsToAdd)
  });
};

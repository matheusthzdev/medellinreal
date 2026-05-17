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
  Timestamp
} from "firebase/firestore";
import { db } from "../lib/firebase";

export interface Banner {
  id: string;
  imageUrl: string;
  link: string;
  active: boolean;
  order: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

const COLLECTION_NAME = "banners";

export const subscribeToBanners = (callback: (banners: Banner[]) => void) => {
  const q = query(collection(db, COLLECTION_NAME), orderBy("order", "asc"));
  return onSnapshot(q, (snapshot) => {
    const banners = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Banner[];
    callback(banners);
  }, (error) => {
    console.error("Error fetching banners:", error);
  });
};

export const addBanner = async (banner: Omit<Banner, "id" | "createdAt" | "updatedAt">) => {
  return await addDoc(collection(db, COLLECTION_NAME), {
    ...banner,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
};

export const updateBanner = async (id: string, banner: Partial<Omit<Banner, "id">>) => {
  const bannerRef = doc(db, COLLECTION_NAME, id);
  return await updateDoc(bannerRef, {
    ...banner,
    updatedAt: serverTimestamp()
  });
};

export const deleteBanner = async (id: string) => {
  const bannerRef = doc(db, COLLECTION_NAME, id);
  return await deleteDoc(bannerRef);
};

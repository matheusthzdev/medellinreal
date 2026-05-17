import { 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  where, 
  getDocs, 
  onSnapshot,
  serverTimestamp 
} from "firebase/firestore";
import { db } from "../lib/firebase";

export interface Influencer {
  id: string;
  name: string;
  instagram: string;
  status: "active" | "inactive";
  createdAt: any;
  updatedAt: any;
}

const COLLECTION_NAME = "influencers";

export const addInfluencer = async (influencer: Omit<Influencer, "id" | "createdAt" | "updatedAt">) => {
  const handle = influencer.instagram.toLowerCase().startsWith("@") ? influencer.instagram.toLowerCase() : `@${influencer.instagram.toLowerCase()}`;
  const docRef = await addDoc(collection(db, COLLECTION_NAME), {
    ...influencer,
    instagram: handle,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return docRef.id;
};

export const updateInfluencer = async (id: string, influencer: Partial<Omit<Influencer, "id" | "createdAt" | "updatedAt">>) => {
  const docRef = doc(db, COLLECTION_NAME, id);
  await updateDoc(docRef, {
    ...influencer,
    updatedAt: serverTimestamp()
  });
};

export const deleteInfluencer = async (id: string) => {
  const docRef = doc(db, COLLECTION_NAME, id);
  await deleteDoc(docRef);
};

export const subscribeToInfluencers = (callback: (influencers: Influencer[]) => void) => {
  const q = query(collection(db, COLLECTION_NAME));
  return onSnapshot(q, (snapshot) => {
    const influencers = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Influencer[];
    callback(influencers);
  });
};

export const checkInfluencerExists = async (instagram: string): Promise<Influencer | null> => {
  const clean = instagram.trim().toLowerCase();
  const handle = clean.startsWith("@") ? clean : `@${clean}`;
  const q = query(
    collection(db, COLLECTION_NAME), 
    where("instagram", "==", handle),
    where("status", "==", "active")
  );
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;
  return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as Influencer;
};

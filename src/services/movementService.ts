import { 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  query, 
  orderBy, 
  Timestamp 
} from "firebase/firestore";
import { db } from "../lib/firebase";

export interface Movement {
  id: string;
  type: string;
  description: string;
  amount: number;
  date: Timestamp;
  observation?: string;
  category: "manual_expense" | "withdrawal" | "deposit";
  batchId?: string; // Reference to stock batch if applicable
  createdAt: Timestamp;
}

const COLLECTION_NAME = "movements";

export const addMovement = async (movement: Omit<Movement, "id" | "createdAt">) => {
  const docRef = await addDoc(collection(db, COLLECTION_NAME), {
    ...movement,
    createdAt: Timestamp.now(),
  });
  return docRef.id;
};

export const updateMovement = async (id: string, movement: Partial<Movement>) => {
  const docRef = doc(db, COLLECTION_NAME, id);
  await updateDoc(docRef, movement);
};

export const deleteMovement = async (id: string) => {
  const docRef = doc(db, COLLECTION_NAME, id);
  await deleteDoc(docRef);
};

export const subscribeToMovements = (callback: (movements: Movement[]) => void) => {
  const q = query(collection(db, COLLECTION_NAME), orderBy("date", "desc"));
  return onSnapshot(q, (snapshot) => {
    const movements = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Movement[];
    callback(movements);
  });
};

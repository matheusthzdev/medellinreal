import { 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  orderBy,
  serverTimestamp,
  Timestamp
} from "firebase/firestore";
import { db } from "../lib/firebase";

export interface Sale {
  id: string;
  productId: string;
  productName: string;
  flavor: string;
  price: string;
  timestamp: Timestamp;
}

const COLLECTION_NAME = "sales";

export const subscribeToSales = (callback: (sales: Sale[]) => void) => {
  const q = query(collection(db, COLLECTION_NAME), orderBy("timestamp", "desc"));
  return onSnapshot(q, (snapshot) => {
    const sales = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Sale[];
    callback(sales);
  }, (error) => {
    console.error("Error fetching sales:", error);
  });
};

export const addSale = async (sale: Omit<Sale, "id" | "timestamp">) => {
  return await addDoc(collection(db, COLLECTION_NAME), {
    ...sale,
    timestamp: serverTimestamp()
  });
};

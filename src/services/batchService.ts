import { db } from "../lib/firebase";
import { 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  Timestamp,
  serverTimestamp,
  onSnapshot,
  getDoc,
  increment
} from "firebase/firestore";

export interface Batch {
  id: string;
  batchCode: string; // Ex: MDL-0001
  productId: string;
  productName: string;
  flavor: string; // Added flavor tracking
  initialQuantity: number;
  currentQuantity: number;
  totalCost: number;
  unitCost: number; // totalCost / initialQuantity
  receivedAt: Timestamp;
  status: 'active' | 'depleted';
}

export const addBatch = async (data: Omit<Batch, "id" | "receivedAt" | "batchCode" | "unitCost" | "status" | "currentQuantity">) => {
  const batchCode = `MDL-${Math.floor(1000 + Math.random() * 9000)}`;
  const unitCost = data.totalCost / data.initialQuantity;
  
  const batchData = {
    ...data,
    batchCode,
    unitCost,
    currentQuantity: data.initialQuantity,
    receivedAt: serverTimestamp(),
    status: 'active'
  };

  const batchRef = await addDoc(collection(db, "batches"), batchData);
  
  // Link to Product Inventory: Atomic increment of flavor stock
  const productRef = doc(db, "products", data.productId);
  await updateDoc(productRef, {
    [`flavorStock.${data.flavor}`]: increment(data.initialQuantity),
    updatedAt: serverTimestamp()
  });

  return batchRef;
};

export const subscribeToBatches = (callback: (batches: Batch[]) => void) => {
  const q = query(collection(db, "batches"), orderBy("receivedAt", "desc"));
  return onSnapshot(q, (snapshot) => {
    const batches = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Batch[];
    callback(batches);
  });
};

export const getAvailableBatchesForProduct = async (productId: string, flavor?: string) => {
  // Simplified query to avoid composite index requirements
  const q = query(
    collection(db, "batches"), 
    where("productId", "==", productId)
  );
  const snapshot = await getDocs(q);
  
  // Normalize flavor for comparison
  const targetFlavor = flavor?.trim().toLowerCase();

  // Filter active, match flavor, and Sort by FIFO locally
  return snapshot.docs
    .map(doc => ({ id: doc.id, ...doc.data() } as Batch))
    .filter(b => {
      const isActive = b.status === 'active' && b.currentQuantity > 0;
      if (!isActive) return false;
      
      // If flavor is specified, must match exactly (normalized)
      if (targetFlavor) {
        return (b.flavor || "").trim().toLowerCase() === targetFlavor;
      }
      
      return true;
    })
    .sort((a, b) => {
      // Handle the cases where receivedAt might not be a Firestore Timestamp yet (serverTimestamp)
      const dateA = a.receivedAt?.toMillis?.() || Date.now();
      const dateB = b.receivedAt?.toMillis?.() || Date.now();
      return dateA - dateB;
    });
};

export const updateBatchQuantity = async (batchId: string, quantityToSubtract: number) => {
  const batchRef = doc(db, "batches", batchId);
  const snap = await getDoc(batchRef);
  if (!snap.exists()) return;
  
  const currentQty = snap.data().currentQuantity;
  const newQty = Math.max(0, currentQty - quantityToSubtract);
  
  await updateDoc(batchRef, {
    currentQuantity: newQty,
    status: newQty === 0 ? 'depleted' : 'active'
  });
};

export const deleteBatch = async (batchId: string) => {
  const batchRef = doc(db, "batches", batchId);
  const snap = await getDoc(batchRef);
  
  if (snap.exists()) {
    const data = snap.data() as Batch;
    
    // Reverse the stock increment on the Product
    const productRef = doc(db, "products", data.productId);
    await updateDoc(productRef, {
      [`flavorStock.${data.flavor}`]: increment(-data.initialQuantity),
      updatedAt: serverTimestamp()
    });
    
    // Delete the batch document
    await deleteDoc(batchRef);
  }
};

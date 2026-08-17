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
  getDoc
} from "firebase/firestore";
import { db } from "../lib/firebase";

export interface Product {
  id: string;
  name: string;
  brand: string;
  puffs: string;
  battery: string;
  description: string;
  features: string[];
  flavors: string[];
  flavorStock?: Record<string, number>;
  price?: string;
  purchasePrice?: string;
  imageUrl?: string;
  flavorImages?: Record<string, string>;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  position?: number;
  status?: 'active' | 'deleted';
}

const COLLECTION_NAME = "products";

export const subscribeToProducts = (callback: (products: Product[]) => void) => {
  // We remove orderBy("position") from the Firestore query because documents without the field 
  // would be hidden from the results. We handle the sorting in memory below.
  const q = query(collection(db, COLLECTION_NAME), orderBy("createdAt", "desc"));
  return onSnapshot(q, (snapshot) => {
    const products = snapshot.docs
      .map(doc => ({
        id: doc.id,
        ...doc.data()
      }))
      .filter((p: any) => p.status !== 'deleted') as Product[];
    
    // Fallback sort if some don't have position yet
    const sorted = [...products].sort((a, b) => {
      const posA = a.position !== undefined ? a.position : 9999;
      const posB = b.position !== undefined ? b.position : 9999;
      if (posA !== posB) return posA - posB;
      return (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0);
    });

    callback(sorted);
  }, (error) => {
    console.error("Error fetching products:", error);
  });
};

export const addProduct = async (product: Omit<Product, "id" | "createdAt" | "updatedAt">) => {
  return await addDoc(collection(db, COLLECTION_NAME), {
    ...product,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
};

export const updateProduct = async (id: string, product: Partial<Omit<Product, "id">>) => {
  const productRef = doc(db, COLLECTION_NAME, id);
  return await updateDoc(productRef, {
    ...product,
    updatedAt: serverTimestamp()
  });
};

export const deleteProduct = async (id: string) => {
  // Soft delete because of Firebase Rule restrictions
  const productRef = doc(db, COLLECTION_NAME, id);
  return await updateDoc(productRef, { 
    status: 'deleted',
    updatedAt: serverTimestamp() 
  });
};

export const updateProductPositions = async (updates: { id: string, position: number }[]) => {
  for (const update of updates) {
    const productRef = doc(db, COLLECTION_NAME, update.id);
    await updateDoc(productRef, { position: update.position });
  }
};

export const getProduct = async (id: string): Promise<Product | null> => {
  const productRef = doc(db, COLLECTION_NAME, id);
  const snap = await getDoc(productRef);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as Product;
};

// --- STOCK UTILS ---

export const isFlavorInStock = (product: Product, flavor: string): boolean => {
  // If no stock management object at all (database product without the field yet)
  if (!product.flavorStock) {
    // Only allow fallback for hardcoded items (they don't have createdAt)
    if (!product.createdAt) return true;
    return false;
  }
  
  // Exact match - user wants "valor acima de 1" (interpreted as stock or price)
  // We'll keep flavor check as > 0 to allow the last item of a flavor to be seen 
  // IF the product itself has overall value > 1 and total stock > 1 if that's what he meant.
  // But let's follow the "acima de 1" for flavors too to be safe based on his request.
  if (product.flavorStock[flavor] !== undefined) {
    return (product.flavorStock[flavor] || 0) > 0;
  }

  // Case-insensitive match
  const stockEntries = Object.entries(product.flavorStock);
  const match = stockEntries.find(([name]) => name.trim().toLowerCase() === flavor.trim().toLowerCase());
  return match ? (match[1] || 0) > 0 : false;
};

export const isProductInStock = (product: Product): boolean => {
  // 1. PRICE/VALUE CHECK ("valor acima de 1")
  const priceValue = product.price 
    ? parseFloat(product.price.replace(/[^\d,]/g, '').replace(',', '.')) || 0
    : 0;
  
  // If price is 0 or less, or only 1 real, and he said "acima de 1", we hide it.
  if (priceValue <= 1) return false;

  // 2. STOCK CHECK
  if (product.flavorStock) {
    const totalStock = Object.values(product.flavorStock).reduce((acc, qty) => acc + qty, 0);
    return totalStock > 0;
  }

  // If no flavorStock field exists:
  // Database products should have stock managed, if missing assume 0.
  if (product.createdAt) return false;
  
  // Fallback (hardcoded) products don't have createdAt, we assume they are in stock if they have flavors.
  return product.flavors.length > 0;
};

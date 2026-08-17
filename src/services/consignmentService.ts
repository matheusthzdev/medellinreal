import { 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  query, 
  orderBy, 
  Timestamp,
  getDoc,
  serverTimestamp 
} from "firebase/firestore";
import { db } from "../lib/firebase";

export interface ConsignmentPartner {
  id: string;
  name: string;
  contact?: string;
  shelf: ConsignedItem[];
  createdAt: Timestamp;
}

export interface ConsignedItem {
  productId: string;
  productName: string;
  flavor: string;
  quantity: number;
  unitCost: number;
  wholesalePrice: number;
}

export interface ConsignmentMovement {
  id: string;
  partnerId: string;
  partnerName: string;
  type: 'transfer' | 'sale' | 'payment';
  items?: ConsignedItem[];
  amount?: number;
  status: 'pending' | 'completed';
  date: Timestamp;
  paidAt?: Timestamp;
  observation?: string;
}

const COLLECTION_PARTNERS = "consignment_partners";
const COLLECTION_MOVEMENTS = "consignment_movements";

// --- Partners ---

export const subscribeToConsignmentPartners = (callback: (partners: ConsignmentPartner[]) => void) => {
  const q = query(collection(db, COLLECTION_PARTNERS));
  return onSnapshot(q, (snapshot) => {
    const fetched = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ConsignmentPartner));
    console.log("Parceiros carregados:", fetched.length);
    callback(fetched);
  }, (error) => {
    console.error("Erro na inscrição de parceiros:", error);
  });
};

export const addConsignmentPartner = async (name: string, contact?: string) => {
  const docRef = await addDoc(collection(db, COLLECTION_PARTNERS), {
    name,
    contact: contact || "",
    shelf: [],
    createdAt: serverTimestamp()
  });
  console.log("Novo parceiro criado no Firestore com ID:", docRef.id);
  return docRef;
};

export const deleteConsignmentPartner = async (id: string) => {
  return await deleteDoc(doc(db, COLLECTION_PARTNERS, id));
};

export const updateConsignmentPartner = async (id: string, updates: Partial<ConsignmentPartner>) => {
  return await updateDoc(doc(db, COLLECTION_PARTNERS, id), updates);
};

// --- Movements & Inventory ---

export const transferToPartner = async (partnerId: string, item: ConsignedItem) => {
  const partnerRef = doc(db, COLLECTION_PARTNERS, partnerId);
  const snap = await getDoc(partnerRef);
  if (!snap.exists()) throw new Error("Parceiro não encontrado");
  
  const data = snap.data() as ConsignmentPartner;
  const currentShelf = data.shelf || [];
  
  // Find if item already exists on shelf
  const existingIndex = currentShelf.findIndex(i => i.productId === item.productId && i.flavor === item.flavor);
  
  if (existingIndex >= 0) {
    currentShelf[existingIndex].quantity += item.quantity;
  } else {
    currentShelf.push(item);
  }
  
  await updateDoc(partnerRef, { shelf: currentShelf });
  
  // Log movement
  await addDoc(collection(db, COLLECTION_MOVEMENTS), {
    partnerId,
    partnerName: data.name,
    type: 'transfer',
    items: [item],
    status: 'completed',
    date: serverTimestamp()
  });
};

export const registerConsignmentSale = async (partnerId: string, items: ConsignedItem[], totalAmount: number) => {
  const partnerRef = doc(db, COLLECTION_PARTNERS, partnerId);
  const snap = await getDoc(partnerRef);
  if (!snap.exists()) throw new Error("Parceiro não encontrado");
  
  const data = snap.data() as ConsignmentPartner;
  const currentShelf = data.shelf || [];
  
  // Deduct from shelf
  items.forEach(soldItem => {
    const idx = currentShelf.findIndex(i => i.productId === soldItem.productId && i.flavor === soldItem.flavor);
    if (idx >= 0) {
      currentShelf[idx].quantity = Math.max(0, currentShelf[idx].quantity - soldItem.quantity);
    }
  });
  
  // Remove items with 0 qty
  const newShelf = currentShelf.filter(i => i.quantity > 0);
  
  await updateDoc(partnerRef, { shelf: newShelf });
  
  // Log movement as PENDING payment
  return await addDoc(collection(db, COLLECTION_MOVEMENTS), {
    partnerId,
    partnerName: data.name,
    type: 'sale',
    items,
    amount: totalAmount,
    status: 'pending',
    date: serverTimestamp()
  });
};

export const confirmConsignmentPayment = async (movementId: string) => {
  const movRef = doc(db, COLLECTION_MOVEMENTS, movementId);
  return await updateDoc(movRef, {
    status: 'completed',
    paidAt: serverTimestamp()
  });
};

export const removeFromPartnerShelf = async (partnerId: string, productId: string, flavor: string, quantity: number, restoreStock: boolean) => {
  const partnerRef = doc(db, COLLECTION_PARTNERS, partnerId);
  const snap = await getDoc(partnerRef);
  if (!snap.exists()) throw new Error("Parceiro não encontrado");

  const data = snap.data() as ConsignmentPartner;
  const currentShelf = data.shelf || [];
  const newShelf = currentShelf.filter(i => !(i.productId === productId && i.flavor === flavor));

  await updateDoc(partnerRef, { shelf: newShelf });

  if (restoreStock) {
    const productRef = doc(db, "products", productId);
    const productSnap = await getDoc(productRef);
    if (productSnap.exists()) {
      const productData = productSnap.data();
      const flavorStock = productData.flavorStock || {};
      const newStock = { ...flavorStock };
      const matchedKey = Object.keys(newStock).find(k => k.trim().toLowerCase() === flavor.trim().toLowerCase()) || flavor;
      newStock[matchedKey] = (newStock[matchedKey] || 0) + quantity;
      await updateDoc(productRef, { flavorStock: newStock });
    }
  }

  // Log movement as removal
  await addDoc(collection(db, COLLECTION_MOVEMENTS), {
    partnerId,
    partnerName: data.name,
    type: 'removal',
    productId,
    flavor,
    quantity,
    status: 'completed',
    restoreStock,
    date: serverTimestamp()
  });
};

export const subscribeToConsignmentMovements = (callback: (movements: ConsignmentMovement[]) => void) => {
  const q = query(collection(db, COLLECTION_MOVEMENTS), orderBy("date", "desc"));
  return onSnapshot(q, (snapshot) => {
    const fetched = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ConsignmentMovement));
    callback(fetched);
  }, (error) => {
    console.error("Erro na inscrição de movimentos:", error);
  });
};

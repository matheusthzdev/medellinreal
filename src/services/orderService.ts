import {
  collection,
  addDoc,
  updateDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  Timestamp,
  getDoc,
  getDocs,
  where
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { normalizeFlavorName } from "../lib/utils";

export interface OrderItem {
  productId: string;
  productName: string;
  flavor: string;
  price: string;
  quantity: number;
  purchasePrice?: string;
  batchId?: string;
  batchCode?: string;
  unitCost?: number;
  unitProfit?: number;
}

export interface OrderClientInfo {
  fullName: string;
  address: string;
  number: string;
  cep: string;
  phone: string;
  observations?: string;
  isManualOrder?: boolean;
  partnershipType?: 'parceria' | 'fidelidade';
  partnershipLink?: string;
  deliveryType?: 'express' | 'pickup';
  couponCode?: string;
}

export interface Order {
  id: string;
  orderId: string; // e.g. "MR-7K3X"
  status: "pending" | "confirmed" | "cancelled";
  items: OrderItem[];
  clientInfo: OrderClientInfo;
  timestamp: Timestamp;
  confirmedAt?: Timestamp;
  actualShippingCost?: string;
  tipo?: 'venda' | 'fidelidade' | 'perda' | 'parceria' | 'garantia';
  paymentMethod?: 'pix' | 'cartao';
  installments?: number;
  customerId?: string;
  customerUsername?: string;
  deliveryType?: 'express' | 'pickup';
  couponCode?: string;
  shippingDiscount?: number;
  productDiscount?: number;
  bagsUsed?: number;
  stickersUsed?: number;
}

const COLLECTION_NAME = "orders";

export function generateOrderId(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "MR-";
  for (let i = 0; i < 4; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export const createOrder = async (
  items: OrderItem[],
  clientInfo: OrderClientInfo,
  existingOrderId?: string,
  tipo?: 'venda' | 'fidelidade' | 'perda' | 'parceria' | 'garantia',
  paymentMethod?: 'pix' | 'cartao',
  installments?: number,
  customerId?: string,
  customerUsername?: string,
  deliveryType?: 'express' | 'pickup',
  couponCode?: string,
  shippingDiscount?: number,
  productDiscount?: number
): Promise<string> => {
  const orderId = existingOrderId || generateOrderId();
  
  // Defensive validation and flavor name normalization
  const sanitizedItems = items.map(item => ({
    ...item,
    flavor: normalizeFlavorName(item.flavor)
  }));

  // Create object without undefined keys from the start
  const orderData: any = {
    orderId,
    status: "pending",
    items: sanitizedItems,
    clientInfo,
    tipo: tipo || "venda",
    timestamp: serverTimestamp()
  };

  if (paymentMethod) orderData.paymentMethod = paymentMethod;
  if (installments !== undefined) orderData.installments = installments;
  if (customerId) orderData.customerId = customerId;
  if (customerUsername) orderData.customerUsername = customerUsername;
  if (deliveryType) orderData.deliveryType = deliveryType;
  if (couponCode) orderData.couponCode = couponCode;
  if (shippingDiscount !== undefined) orderData.shippingDiscount = shippingDiscount;
  if (productDiscount !== undefined) orderData.productDiscount = productDiscount;

  console.log("DEBUG: Salvando pedido higienizado:", orderData);

  const docRef = await addDoc(collection(db, COLLECTION_NAME), orderData);

  // Auto-upgrade customer to 'client' if they place an order
  try {
    const { updateCustomer, getCustomerByPhone } = await import("./userService");
    if (customerId) {
      await updateCustomer(customerId, { type: "client" });
    } else if (clientInfo?.phone) {
      const existingCustomer = await getCustomerByPhone(clientInfo.phone);
      if (existingCustomer) {
        await updateCustomer(existingCustomer.id, { type: "client" });
      }
    }
  } catch (err) {
    console.error("Error updating customer type to client on order creation:", err);
  }

  return docRef.id;
};

export const getOrderByCode = async (orderId: string): Promise<Order | null> => {
  if (!orderId) return null;
  const sanitizedCode = orderId.trim().toUpperCase();
  const q = query(
    collection(db, COLLECTION_NAME), 
    where("orderId", "==", sanitizedCode)
  );
  
  try {
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      const doc = snapshot.docs[0];
      return { id: doc.id, ...doc.data() } as Order;
    }
  } catch (error) {
    console.error("Error searching order by code:", error);
  }
  return null;
};

export const confirmOrder = async (id: string, actualShippingCost?: string): Promise<void> => {
  const ref = doc(db, COLLECTION_NAME, id);
  await updateDoc(ref, {
    status: "confirmed",
    confirmedAt: serverTimestamp(),
    actualShippingCost: actualShippingCost || "R$ 20,00"
  });
};

export const subscribeToOrders = (callback: (orders: Order[]) => void) => {
  const q = query(collection(db, COLLECTION_NAME), orderBy("timestamp", "desc"));
  return onSnapshot(q, (snapshot) => {
    const orders = snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as Order[];
    callback(orders);
  });
};

export const deleteOrder = async (id: string): Promise<void> => {
  const { deleteDoc } = await import("firebase/firestore");
  const ref = doc(db, COLLECTION_NAME, id);
  await deleteDoc(ref);
};

/**
 * Retrieves all CONFIRMED orders for a given phone number.
 * Used to retroactively credit loyalty points when a guest buyer creates an account.
 */
export const getConfirmedOrdersByPhone = async (phone: string): Promise<Order[]> => {
  const { getDocs, where } = await import("firebase/firestore");
  // Simplified query to avoid index requirements
  const q = query(
    collection(db, COLLECTION_NAME),
    where("clientInfo.phone", "==", phone)
  );
  const snap = await getDocs(q);
  // Filter status locally in memory
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .filter((o: any) => o.status === "confirmed") as Order[];
};

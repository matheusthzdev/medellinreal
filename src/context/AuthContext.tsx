import React, { createContext, useContext, useState, useEffect } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "../lib/firebase";
import { getAuthorizedCustomer, Customer } from "../services/userService";

interface AuthContextType {
  user: User | null;
  customerData: Customer | null;
  loading: boolean;
  isAdmin: boolean;
  isClient: boolean;
  isBlocked: boolean;
  isPending: boolean;
  isRejected: boolean;
  isInactive: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  customerData: null,
  loading: true,
  isAdmin: false,
  isClient: false,
  isBlocked: false,
  isPending: false,
  isRejected: false,
  isInactive: false,
});

// Set the master admin email here - change this to your email to gain access
const ADMIN_EMAIL = "mathgamermine@gmail.com";

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [customerData, setCustomerData] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);

      if (currentUser && currentUser.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
        const email = currentUser.email || "";
        const isInternalEmail = email.toLowerCase().endsWith("@medellinreal.com");
        const phone = isInternalEmail ? email.split("@")[0] : ""; 
        const bypassId = localStorage.getItem("mdl_bypass_auth");
        
        // Initial find to get the correct document reference
        let initialData = null;
        
        if (bypassId && currentUser.isAnonymous) {
          const { getDoc, doc } = await import("firebase/firestore");
          const { db } = await import("../lib/firebase");
          const snap = await getDoc(doc(db, "customers", bypassId));
          if (snap.exists()) {
            initialData = { id: snap.id, ...snap.data() } as Customer;
          }
        } else {
          initialData = isInternalEmail 
            ? await getAuthorizedCustomer(phone)
            : await getAuthorizedCustomer(email);
        }
        
        if (initialData) {
          // Set initial data immediately to avoid flash of "logged out" state
          setCustomerData(initialData);
          
          // OPEN REAL-TIME SENSOR (onSnapshot)
          const { doc, onSnapshot } = await import("firebase/firestore");
          const { db } = await import("../lib/firebase");
          
          const unsubDoc = onSnapshot(doc(db, "customers", initialData.id), (docSnap) => {
            if (docSnap.exists()) {
              setCustomerData({ id: docSnap.id, ...docSnap.data() } as Customer);
            }
          });
          
          setLoading(false);
          return () => unsubDoc();
        } else {
          setCustomerData(null);
          setLoading(false);
        }

        // Retroactive credit logic for the first time
        if (initialData && initialData.phone && (initialData.loyaltyPoints === undefined || initialData.loyaltyPoints === 0)) {
          const { getConfirmedOrdersByPhone } = await import("../services/orderService");
          const { incrementLoyaltyPoints } = await import("../services/userService");
          const pastOrders = await getConfirmedOrdersByPhone(initialData.phone);
          if (pastOrders.length > 0) {
            const totalItems = pastOrders.reduce((acc, o) => acc + o.items.length, 0);
            if (totalItems > 0) await incrementLoyaltyPoints(initialData.id, totalItems);
          }
        }
      } else {
        setCustomerData(null);
        setLoading(false);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  const isHasPurchasesOrPoints = !!customerData && ((customerData.loyaltyPoints && customerData.loyaltyPoints > 0) || (customerData.totalPurchases && customerData.totalPurchases > 0));
  const effectiveCustomerType = isHasPurchasesOrPoints ? "client" : (customerData?.type || "lead");

  const isInactive = !!customerData && (
    customerData.status === "inactive" || (
      effectiveCustomerType === "lead" && 
      customerData.status === "active" && 
      !!customerData.createdAt && 
      (Date.now() - (customerData.createdAt.toMillis ? customerData.createdAt.toMillis() : new Date(customerData.createdAt as any).getTime()) > 90 * 24 * 60 * 60 * 1000)
    )
  );

  const isAdmin = user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
  const isClient = !!customerData && customerData.status === "active" && !isInactive;
  const isBlocked = !!customerData && customerData.status === "blocked";
  const isPending = !!customerData && customerData.status === "pending";
  const isRejected = !!customerData && customerData.status === "rejected";

  return (
    <AuthContext.Provider value={{ user, customerData, loading, isAdmin, isClient, isBlocked, isPending, isRejected, isInactive }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

import { 
  collection, 
  doc, 
  onSnapshot, 
  updateDoc, 
  getDoc, 
  setDoc,
  serverTimestamp,
  Timestamp
} from "firebase/firestore";
import { db } from "../lib/firebase";

export interface OperationalMaterial {
  id: string;
  name: string;
  stock: number;
  updatedAt: Timestamp;
}

const COLLECTION_NAME = "operational_materials";

export const subscribeToMaterials = (callback: (materials: OperationalMaterial[]) => void) => {
  const colRef = collection(db, COLLECTION_NAME);
  return onSnapshot(colRef, (snapshot) => {
    const materials = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as OperationalMaterial[];
    
    // Ensure "Sacolas" and "Adesivos" exist
    if (materials.length === 0) {
      initializeMaterials();
    }
    
    callback(materials);
  });
};

export const initializeMaterials = async () => {
  const sacolasRef = doc(db, COLLECTION_NAME, "sacolas");
  const adesivosRef = doc(db, COLLECTION_NAME, "adesivos");
  
  const sacolasSnap = await getDoc(sacolasRef);
  if (!sacolasSnap.exists()) {
    await setDoc(sacolasRef, {
      name: "Sacolas",
      stock: 0,
      updatedAt: serverTimestamp()
    });
  }
  
  const adesivosSnap = await getDoc(adesivosRef);
  if (!adesivosSnap.exists()) {
    await setDoc(adesivosRef, {
      name: "Adesivos",
      stock: 0,
      updatedAt: serverTimestamp()
    });
  }
};

export const updateMaterialStock = async (id: string, newStock: number) => {
  const materialRef = doc(db, COLLECTION_NAME, id);
  return await updateDoc(materialRef, {
    stock: newStock,
    updatedAt: serverTimestamp()
  });
};

export const consumeMaterial = async (id: string, quantity: number) => {
  const materialRef = doc(db, COLLECTION_NAME, id);
  const snap = await getDoc(materialRef);
  if (snap.exists()) {
    const currentStock = snap.data().stock || 0;
    return await updateDoc(materialRef, {
      stock: Math.max(0, currentStock - quantity),
      updatedAt: serverTimestamp()
    });
  }
};

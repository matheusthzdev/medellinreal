import { collection, getDocs, doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';

async function updateFlavors() {
  console.log("Starting script...");
  const productsCol = collection(db, "products");
  const querySnapshot = await getDocs(productsCol);
  const productsList = querySnapshot.docs.map(d => ({ id: d.id, ...d.data() } as any));
  
  const v80Product = productsList.find(p => p.name === "IGNITE V80 NEW EDITION" || p.name.includes("V80"));
  
  if (v80Product) {
    console.log(`Found product: ${v80Product.name} (${v80Product.id})`);
    let currentFlavors = [...v80Product.flavors];
    const oldIndex = currentFlavors.findIndex(f => f.trim().toLowerCase().includes("arctic gum") && !f.includes("🧊"));
    if (oldIndex !== -1) {
      console.log(`Renaming ${currentFlavors[oldIndex]} to Arctic Gum 🧊`);
      currentFlavors[oldIndex] = "Arctic Gum 🧊";
      const productRef = doc(db, "products", v80Product.id);
      await updateDoc(productRef, { flavors: currentFlavors });
      console.log("Updated successfully!");
    } else {
      console.log("Arctic gum not found or already has emoji:", currentFlavors);
    }
  } else {
    console.log("IGNITE V80 NEW EDITION not found.");
  }
}

updateFlavors().catch(console.error);

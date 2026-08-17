import { motion, AnimatePresence } from "motion/react";
import { useState, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Navbar, Footer } from "./components/Navigation";
import { Hero } from "./components/Hero";
import { PromoHero } from "./components/PromoHero";
import { PROMO_CONFIG } from "./config/promoConfig";
import { IgniteCatalog } from "./components/IgniteCatalog";
import { AdminPanel } from "./components/AdminPanel";
import { Login } from "./components/Login";
import { AuthProvider } from "./context/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";

export default function App() {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Simulate initial loading for cinematic effect - reduced for better performance
    const timer = setTimeout(() => {
      setLoading(false);
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    // Capture referral code if present
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref) {
      sessionStorage.setItem('medellin_ref', ref);
    }
  }, []);

  useEffect(() => {
    if (localStorage.getItem("mdl_carga_loaded_v5") === "true") return;

    const runAuthActions = async () => {
      const { db } = await import("./lib/firebase");
      const { collection, getDocs, doc, addDoc, updateDoc } = await import("firebase/firestore");

      try {
        const productsCol = collection(db, "products");
        const querySnapshot = await getDocs(productsCol);
        const productsList = querySnapshot.docs.map(d => ({ id: d.id, ...d.data() } as any));

        const sanitizeName = (name: string) => name.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();

        // 1. Check or create IGNITE V80 NEW EDITION
        const v80Flavors = [
          "Icy Mint +", "Watermelon Ice", "Grape Ice", "Banana Ice", "Strawberry Kiwi",
          "Strawberry Ice", "Green Apple", "Blueberry Ice", "Apple Mint", "Arctic Gum 🧊",
          "Frozen Mint Water", "Frozen Grape", "Frozen Watermelon", "Frozen Strawberry",
          "Mojito Mint"
        ];
        let v80Product = productsList.find(p => sanitizeName(p.name) === sanitizeName("IGNITE V80 NEW EDITION"));
        let v80Id = "";

        if (v80Product) {
          v80Id = v80Product.id;

          let currentFlavors = [...v80Product.flavors];
          const oldIndex = currentFlavors.findIndex(f => f.trim().toLowerCase() === "arctic gum");
          if (oldIndex !== -1) {
            currentFlavors[oldIndex] = "Arctic Gum 🧊";
          }

          const missing = v80Flavors.filter(f => !currentFlavors.some((pf: string) => pf.trim().toLowerCase() === f.trim().toLowerCase()));
          if (missing.length > 0 || oldIndex !== -1 || v80Product.purchasePrice !== "55" || v80Product.price !== "R$ 120,00") {
            const productRef = doc(db, "products", v80Id);
            await updateDoc(productRef, {
              flavors: [...currentFlavors, ...missing],
              purchasePrice: "55",
              price: "R$ 120,00"
            });
          }
        } else {
          const newDoc = await addDoc(productsCol, {
            name: "IGNITE V80 NEW EDITION",
            brand: "IGNITE",
            puffs: "8000 Puffs",
            battery: "A Definir",
            description: "Produto gerado via Carga Automática IA.",
            features: [],
            flavors: v80Flavors,
            price: "R$ 120,00",
            purchasePrice: "55",
            status: "active",
            createdAt: new Date()
          });
          v80Id = newDoc.id;
        }

        // 2. Check or create IGNITE V155 ULTRA SLIM
        const v155Flavors = [
          "Strawberry Banana", "Strawberry Kiwi", "Watermelon Mix", "Blueberry Ice",
          "Banana Ice", "Icy Mint", "Grape Ice"
        ];
        let v155Product = productsList.find(p => sanitizeName(p.name) === sanitizeName("IGNITE V155 ULTRA SLIM"));
        let v155Id = "";

        if (v155Product) {
          v155Id = v155Product.id;
          const missing = v155Flavors.filter(f => !v155Product.flavors.some((pf: string) => pf.trim().toLowerCase() === f.trim().toLowerCase()));
          if (missing.length > 0 || v155Product.purchasePrice !== "60" || v155Product.price !== "R$ 140,00") {
            const productRef = doc(db, "products", v155Id);
            await updateDoc(productRef, {
              flavors: [...v155Product.flavors, ...missing],
              purchasePrice: "60",
              price: "R$ 140,00"
            });
          }
        } else {
          const newDoc = await addDoc(productsCol, {
            name: "IGNITE V155 ULTRA SLIM",
            brand: "IGNITE",
            puffs: "A Definir",
            battery: "A Definir",
            description: "Produto gerado via Carga Automática IA.",
            features: [],
            flavors: v155Flavors,
            price: "R$ 140,00",
            purchasePrice: "60",
            status: "active",
            createdAt: new Date()
          });
          v155Id = newDoc.id;
        }

        // Put the pending batches into localStorage
        const pendingBatches = [
          // IGNITE V80 NEW EDITION
          { productId: v80Id, productName: "IGNITE V80 NEW EDITION", flavor: "Icy Mint +", initialQuantity: 3, unitPrice: 55, totalCost: 55 * 3 },
          { productId: v80Id, productName: "IGNITE V80 NEW EDITION", flavor: "Watermelon Ice", initialQuantity: 3, unitPrice: 55, totalCost: 55 * 3 },
          { productId: v80Id, productName: "IGNITE V80 NEW EDITION", flavor: "Grape Ice", initialQuantity: 3, unitPrice: 55, totalCost: 55 * 3 },
          { productId: v80Id, productName: "IGNITE V80 NEW EDITION", flavor: "Banana Ice", initialQuantity: 3, unitPrice: 55, totalCost: 55 * 3 },
          { productId: v80Id, productName: "IGNITE V80 NEW EDITION", flavor: "Strawberry Kiwi", initialQuantity: 3, unitPrice: 55, totalCost: 55 * 3 },
          { productId: v80Id, productName: "IGNITE V80 NEW EDITION", flavor: "Strawberry Ice", initialQuantity: 3, unitPrice: 55, totalCost: 55 * 3 },
          { productId: v80Id, productName: "IGNITE V80 NEW EDITION", flavor: "Green Apple", initialQuantity: 2, unitPrice: 55, totalCost: 55 * 2 },
          { productId: v80Id, productName: "IGNITE V80 NEW EDITION", flavor: "Blueberry Ice", initialQuantity: 3, unitPrice: 55, totalCost: 55 * 3 },
          { productId: v80Id, productName: "IGNITE V80 NEW EDITION", flavor: "Apple Mint", initialQuantity: 3, unitPrice: 55, totalCost: 55 * 3 },
          { productId: v80Id, productName: "IGNITE V80 NEW EDITION", flavor: "Arctic Gum 🧊", initialQuantity: 3, unitPrice: 55, totalCost: 55 * 3 },
          { productId: v80Id, productName: "IGNITE V80 NEW EDITION", flavor: "Frozen Mint Water", initialQuantity: 3, unitPrice: 55, totalCost: 55 * 3 },
          { productId: v80Id, productName: "IGNITE V80 NEW EDITION", flavor: "Frozen Grape", initialQuantity: 3, unitPrice: 55, totalCost: 55 * 3 },
          { productId: v80Id, productName: "IGNITE V80 NEW EDITION", flavor: "Frozen Watermelon", initialQuantity: 3, unitPrice: 55, totalCost: 55 * 3 },
          { productId: v80Id, productName: "IGNITE V80 NEW EDITION", flavor: "Frozen Strawberry", initialQuantity: 3, unitPrice: 55, totalCost: 55 * 3 },
          { productId: v80Id, productName: "IGNITE V80 NEW EDITION", flavor: "Mojito Mint", initialQuantity: 1, unitPrice: 55, totalCost: 55 * 1 },

          // IGNITE V155 ULTRA SLIM
          { productId: v155Id, productName: "IGNITE V155 ULTRA SLIM", flavor: "Strawberry Banana", initialQuantity: 3, unitPrice: 60, totalCost: 60 * 3 },
          { productId: v155Id, productName: "IGNITE V155 ULTRA SLIM", flavor: "Strawberry Kiwi", initialQuantity: 3, unitPrice: 60, totalCost: 60 * 3 },
          { productId: v155Id, productName: "IGNITE V155 ULTRA SLIM", flavor: "Watermelon Mix", initialQuantity: 3, unitPrice: 60, totalCost: 60 * 3 },
          { productId: v155Id, productName: "IGNITE V155 ULTRA SLIM", flavor: "Blueberry Ice", initialQuantity: 3, unitPrice: 60, totalCost: 60 * 3 },
          { productId: v155Id, productName: "IGNITE V155 ULTRA SLIM", flavor: "Banana Ice", initialQuantity: 3, unitPrice: 60, totalCost: 60 * 3 },
          { productId: v155Id, productName: "IGNITE V155 ULTRA SLIM", flavor: "Icy Mint", initialQuantity: 3, unitPrice: 60, totalCost: 60 * 3 },
          { productId: v155Id, productName: "IGNITE V155 ULTRA SLIM", flavor: "Grape Ice", initialQuantity: 3, unitPrice: 60, totalCost: 60 * 3 }
        ];

        localStorage.setItem("mdl_batch_pending", JSON.stringify(pendingBatches));
        localStorage.setItem("mdl_carga_loaded_v5", "true");
        alert("📦 Nova carga carregada! Acesse o Painel Admin -> Lotes e clique em 'Processar Todos' para confirmar a entrada no estoque e financeiro.");
      } catch (e) {
        console.warn("Failed to load automatic cargo:", e);
      }
    };

    setTimeout(runAuthActions, 3000);
  }, []);

  return (
    <AuthProvider>
      <div className="bg-[#050505] min-h-screen text-white selection:bg-white selection:text-black">
        <AnimatePresence>
          {loading ? (
            <motion.div
              key="preloader"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0, y: -100 }}
              transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center gap-8"
            >
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 1.5, ease: "easeOut" }}
                className="text-2xl md:text-4xl font-extrabold tracking-[0.8em] text-white uppercase"
              >
                Medellin Real
              </motion.div>
              <div className="w-48 h-[1px] bg-white/10 relative overflow-hidden">
                <motion.div
                  initial={{ x: "-100%" }}
                  animate={{ x: "100%" }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-0 bg-white/40"
                />
              </div>
            </motion.div>
          ) : (
            <motion.main
              key="main-content"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1.5 }}
            >
              <Routes>
                <Route path="/" element={
                  <ProtectedRoute clientOnly>
                    <Navbar />
                    {PROMO_CONFIG.active ? <PromoHero /> : <Hero />}
                    <IgniteCatalog />
                    <Footer />
                  </ProtectedRoute>
                } />
                <Route path="/login" element={<Login />} />
                <Route path="/admin" element={<AdminPanel />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </motion.main>
          )}
        </AnimatePresence>
      </div>
    </AuthProvider>
  );
}

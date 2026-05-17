import { motion, AnimatePresence } from "motion/react";
import { useState, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Navbar, Footer } from "./components/Navigation";
import { Hero } from "./components/Hero";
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
                    <Hero />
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

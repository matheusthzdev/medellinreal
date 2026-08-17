import { motion, AnimatePresence } from "motion/react";
import { useState, useEffect } from "react";
import { cn, openWhatsApp } from "@/src/lib/utils";
import { Menu, X, ChevronDown, User, LogOut, ShieldCheck, Link2, Truck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { logOut } from "../lib/firebase";
import { subscribeToProducts, isProductInStock, Product } from "../services/productService";
import { subscribeToGeneralStats } from "../services/settingsService";

import { PROMO_CONFIG } from "../config/promoConfig";
import { PromoTopBar } from "./PromoTopBar";

// Hardcoded fallbacks if DB is empty, but we'll use dynamic products mostly
const fallbackOptions = [
  { title: "IGNITE V400 MIX", href: "#product-v400" },
  { title: "ELFBAR ICE KING 40.000", href: "#product-iceking" },
  { title: "IGNITE V155 ULTRA SLIM", href: "#product-v155" },
  { title: "ELFBAR TE 30.000", href: "#product-te30000" },
  { title: "IGNITE V55 ULTRA THIN", href: "#product-v55" },
  { title: "ELFBAR BC 10.000", href: "#product-bc10000" },
];
export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [catalogHovered, setCatalogHovered] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const { user, isAdmin, isClient, customerData } = useAuth();
  const navigate = useNavigate();

  const handleCopyLink = () => {
    if (customerData?.phone) {
      const link = `${window.location.origin}/?ref=${customerData.phone}`;
      navigator.clipboard.writeText(link);
      alert("Seu link de convite foi copiado! Envie para seus amigos se cadastrarem.");
    }
  };

  const [freeShippingAllSite, setFreeShippingAllSite] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    
    // Subscribe to dynamic products for the menu
    const unsubscribe = subscribeToProducts((fetched) => {
      setProducts(fetched);
    });

    // Subscribe to general stats for site-wide free shipping
    const unsubscribeStats = subscribeToGeneralStats((stats) => {
      setFreeShippingAllSite(!!stats.freeShippingAllSite);
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      unsubscribe();
      unsubscribeStats();
    };
  }, []);

  const openFreeShippingWhatsApp = () => {
    openWhatsApp("555196361194", "Olá!\nGostaria de entender mais e, resgatar o meu FRETE GRÁTIS!");
  };

  const isBannerVisible = PROMO_CONFIG.active || freeShippingAllSite;

  return (
    <>
      {/* ── FREE SHIPPING / PROMO BANNER ── */}
      {PROMO_CONFIG.active ? (
        <PromoTopBar />
      ) : freeShippingAllSite ? (
        <motion.div
          initial={{ y: -50 }}
          animate={{ y: 0 }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
          onClick={openFreeShippingWhatsApp}
          className="fixed top-0 left-0 w-full z-50 cursor-pointer overflow-hidden bg-gradient-to-r from-[#FF6A00] via-[#FF8A00] to-[#FF6A00] hover:from-[#FF5500] hover:via-[#FF7700] hover:to-[#FF5500] transition-all duration-500 shadow-[0_4px_20px_rgba(255,106,0,0.3)] group w-full"
        >
          <div className="flex items-center custom-marquee whitespace-nowrap py-2.5 md:py-3 w-max">
            {Array.from({ length: 8 }).map((_, i) => (
              <span key={i} className="inline-flex items-center gap-3 mx-8 text-white">
                <Truck className="w-4 h-4 md:w-5 md:h-5 flex-shrink-0 group-hover:animate-bounce" />
                <span className="text-[11px] md:text-sm font-black uppercase tracking-[0.3em] md:tracking-[0.5em] drop-shadow-md">
                  FRETE GRÁTIS
                </span>
                <span className="text-[9px] md:text-xs font-medium opacity-80 tracking-wider">
                  — Clique para saber mais!
                </span>
                <span className="text-white/60">✦</span>
              </span>
            ))}
          </div>
        </motion.div>
      ) : null}

      <motion.nav
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          "absolute left-0 w-full transition-all duration-700 px-6 md:px-12 py-6 z-40",
          isBannerVisible ? "top-[32px] md:top-[38px]" : "top-0",
          scrolled ? "bg-black/40 backdrop-blur-md py-4 border-b border-white/5" : "bg-transparent"
        )}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between">
        <Link to="/">
          <motion.div
            whileHover={{ scale: 1.05 }}
            className="text-lg sm:text-xl md:text-2xl font-extrabold tracking-[0.2em] sm:tracking-[0.4em] text-white uppercase cursor-pointer whitespace-nowrap"
          >
            Medellin Real
          </motion.div>
        </Link>

        {/* Desktop Menu */}
        <div className="hidden md:flex items-center gap-12">
          <a
            href="#home"
            onClick={(e) => {
              if (window.location.pathname === '/') {
                e.preventDefault();
                document.getElementById('home')?.scrollIntoView({ behavior: 'smooth' });
              }
            }}
            className="text-[10px] uppercase tracking-[0.4em] text-white/60 hover:text-white transition-colors"
          >
            Início
          </a>

          {/* Catalog with Dropdown */}
          <div 
            className="relative"
            onMouseEnter={() => setCatalogHovered(true)}
            onMouseLeave={() => setCatalogHovered(false)}
          >
            <a
              href="#ignite"
              className="text-[10px] uppercase tracking-[0.4em] text-white/60 hover:text-white transition-colors flex items-center gap-2"
            >
              Catálogo <ChevronDown className={cn("w-3 h-3 transition-transform duration-300", catalogHovered && "rotate-180")} />
            </a>

            <AnimatePresence>
              {catalogHovered && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  transition={{ duration: 0.3 }}
                  className="absolute top-full left-0 mt-4 w-72 bg-black/80 backdrop-blur-3xl border border-white/10 p-5 rounded-2xl shadow-2xl overflow-hidden"
                >
                  <div className="flex flex-col gap-3 relative z-10">
                    {/* Render DB products first, then fallbacks if DB is empty */}
                    {(products.length > 0 ? products : []).filter(isProductInStock).map((product) => (
                      <a
                        key={product.id}
                        href={`#product-${product.id}`}
                        onClick={() => setCatalogHovered(false)}
                        className="text-[9px] font-black uppercase tracking-[0.4em] text-white/40 hover:text-brand-orange hover:translate-x-2 transition-all p-3 rounded-xl hover:bg-white/5 border border-transparent hover:border-white/5"
                      >
                        {product.name}
                      </a>
                    ))}
                    
                    {/* Fallback to static list ONLY if DB is empty (first load) */}
                    {products.length === 0 && fallbackOptions.map((option) => (
                      <a
                        key={option.title}
                        href={option.href}
                        onClick={() => setCatalogHovered(false)}
                        className="text-[9px] font-black uppercase tracking-[0.4em] text-white/40 hover:text-brand-orange hover:translate-x-2 transition-all p-3 rounded-xl hover:bg-white/5 border border-transparent hover:border-white/5"
                      >
                        {option.title}
                      </a>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="flex items-center gap-6 border-l border-white/10 pl-12">
            {user ? (
              <div className="flex items-center gap-6">
                {isAdmin && (
                  <Link to="/admin" className="text-[10px] uppercase tracking-[0.4em] text-brand-orange hover:text-white transition-colors font-black flex items-center gap-2">
                    <ShieldCheck className="w-3 h-3" /> Painel
                  </Link>
                )}
                {isClient && customerData?.phone && (
                  <button 
                    onClick={handleCopyLink}
                    className="text-[10px] uppercase tracking-[0.4em] text-brand-orange hover:text-white transition-colors font-black flex items-center gap-2 bg-brand-orange/10 px-4 py-2 rounded-xl border border-brand-orange/20"
                    title="Copiar meu link de afiliado"
                  >
                    <Link2 className="w-3 h-3" /> Meu Link
                  </button>
                )}
                <button 
                  onClick={logOut}
                  className="text-[10px] uppercase tracking-[0.4em] text-white/40 hover:text-red-500 transition-colors flex items-center gap-2"
                >
                  <LogOut className="w-3 h-3" /> Sair
                </button>
              </div>
            ) : (
              <Link
                to="/login?mode=request"
                className="text-[10px] uppercase tracking-[0.4em] text-white hover:text-brand-orange transition-colors font-black flex items-center gap-2"
              >
                <User className="w-3 h-3" /> Acesso
              </Link>
            )}

            <motion.button
              onClick={() => window.open("https://wa.me/555196361194", "_blank")}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="px-6 py-2 border border-brand-orange/40 text-[10px] uppercase tracking-[0.4em] text-white hover:bg-brand-orange hover:text-black transition-all hover:shadow-[0_0_20px_rgba(255,106,0,0.4)]"
            >
              WhatsApp
            </motion.button>
          </div>
        </div>

        <div className="flex items-center gap-4 md:hidden">
          {!user && (
            <Link 
              to="/login?mode=request" 
              className="p-2 text-white/80 hover:text-brand-orange transition-colors"
              aria-label="Solicitar Acesso"
            >
              <User className="w-6 h-6" />
            </Link>
          )}
          <button
            className="p-2 text-white"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Abrir Menu"
          >
            {mobileMenuOpen ? <X className="w-7 h-7" /> : <Menu className="w-7 h-7" />}
          </button>
        </div>
      </div>
    </motion.nav>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, x: "100%" }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed inset-0 bg-black/95 backdrop-blur-2xl z-[60] flex flex-col p-12"
          >
            <div className="flex justify-end mb-12">
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="w-12 h-12 flex items-center justify-center bg-white/5 rounded-full border border-white/10 text-white"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex flex-col gap-8">
              <a 
                href="#home" 
                className="text-3xl uppercase tracking-[0.4em] text-white font-black"
                onClick={(e) => {
                  if (window.location.pathname === '/') {
                    e.preventDefault();
                    document.getElementById('home')?.scrollIntoView({ behavior: 'smooth' });
                  }
                  setMobileMenuOpen(false);
                }}
              >
                Início
              </a>
              
              <a 
                href="#ignite" 
                className="text-3xl uppercase tracking-[0.4em] text-white/40 hover:text-white transition-colors font-black"
                onClick={() => setMobileMenuOpen(false)}
              >
                Catálogo
              </a>

              <div className="h-px bg-white/10 my-4" />

              {user ? (
                <div className="flex flex-col gap-8">
                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-xl uppercase tracking-[0.3em] text-brand-orange font-black flex items-center gap-3"
                    >
                      <ShieldCheck className="w-6 h-6" /> Painel Admin
                    </Link>
                  )}
                  
                  {isClient && customerData?.phone && (
                    <button 
                      onClick={() => { handleCopyLink(); setMobileMenuOpen(false); }}
                      className="text-xl uppercase tracking-[0.3em] text-brand-orange font-black flex items-center gap-3 text-left"
                    >
                      <Link2 className="w-6 h-6" /> Meu Link de Convite
                    </button>
                  ) || (
                     <div className="text-[10px] uppercase tracking-[0.2em] text-white/20">
                        Seu acesso está sendo processado
                     </div>
                  )}

                  <button 
                    onClick={() => { logOut(); setMobileMenuOpen(false); }}
                    className="text-xl uppercase tracking-[0.3em] text-red-500 font-black flex items-center gap-3 text-left"
                  >
                    <LogOut className="w-6 h-6" /> Sair da Conta
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-6">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="group flex items-center gap-4 p-6 bg-white/5 rounded-2xl border border-white/5 hover:border-brand-orange/30 transition-all"
                  >
                    <div className="w-12 h-12 bg-white flex items-center justify-center rounded-xl">
                      <User className="w-6 h-6 text-black" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xl uppercase tracking-[0.2em] text-white font-black">LOGIN</span>
                      <span className="text-[10px] uppercase tracking-[0.1em] text-white/40 font-medium">Acesse sua conta</span>
                    </div>
                  </Link>

                  <button 
                    onClick={() => {
                        setMobileMenuOpen(false);
                        navigate("/login?mode=request");
                    }}
                    className="group flex items-center gap-4 p-6 bg-brand-orange/5 rounded-2xl border border-brand-orange/20 hover:border-brand-orange/50 transition-all text-left"
                  >
                    <div className="w-12 h-12 bg-brand-orange flex items-center justify-center rounded-xl">
                      <ShieldCheck className="w-6 h-6 text-white" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xl uppercase tracking-[0.2em] text-brand-orange font-black">SOLICITAR ACESSO</span>
                      <span className="text-[10px] uppercase tracking-[0.1em] text-brand-orange/60 font-medium">Ainda não é cliente?</span>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <div className="mt-auto pt-12 border-t border-white/5">
              <button 
                onClick={() => window.open("https://wa.me/555196361194", "_blank")}
                className="w-full py-6 bg-brand-orange text-black font-black uppercase tracking-[0.4em] rounded-2xl shadow-[0_0_50px_rgba(255,106,0,0.3)] flex items-center justify-center gap-3"
              >
                WhatsApp Oficial
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export function Footer() {
  return (
    <footer className="py-24 bg-black/40 backdrop-blur-md border-t border-white/5 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-16 mb-24">
          <div className="col-span-1 md:col-span-2">
            <h3 className="text-xl sm:text-2xl font-extrabold tracking-[0.2em] sm:tracking-[0.4em] text-white uppercase mb-8 whitespace-nowrap">
              Medellin Real
            </h3>
            <p className="text-white/40 max-w-sm font-light leading-relaxed tracking-wide">
              Redefinindo o luxo moderno através da exclusividade e sofisticação. 
              Uma experiência cinematográfica em cada detalhe.
            </p>
          </div>
          
          <div>
            <h4 className="text-[10px] uppercase tracking-[0.5em] text-white/60 mb-8">Navegação</h4>
            <ul className="flex flex-col gap-4">
              {["Início", "Catálogo"].map((item) => (
                <li key={item}>
                  <a href={item === "Catálogo" ? "#ignite" : "#"} className="text-xs tracking-widest text-white/40 hover:text-white transition-colors">
                    {item}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
 
        <div className="flex flex-col md:flex-row justify-between items-center pt-12 border-t border-white/5 gap-8">
          <p className="text-[10px] uppercase tracking-[0.4em] text-white/20">
            © 2026 Medellin Real. Todos os direitos reservados.
          </p>
        </div>
      </div>
    </footer>
  );
}

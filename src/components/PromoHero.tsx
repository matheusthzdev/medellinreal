import { motion, AnimatePresence, useMotionValue, useTransform, PanInfo } from "motion/react";
import { useRef, useEffect, useState, useCallback } from "react";
import { cn, getFlavorWithEmoji } from "@/src/lib/utils";
import { PROMO_CONFIG } from "../config/promoConfig";
import { Sparkles, Truck, Gift, Clock, ChevronLeft, ChevronRight, ShoppingBag } from "lucide-react";
import { subscribeToProducts, isProductInStock, isFlavorInStock, Product } from "../services/productService";

// Detect touch devices for performance optimization
const isMobile = typeof window !== "undefined" && window.innerWidth < 768;

// ── Pod Slide Image Mapping (reused from IgniteCatalog) ──
const getPodSlideImage = (productName: string, flavor: string): string | null => {
  if (!flavor) return null;
  const name = productName.toUpperCase();
  const fl = flavor.replace(/[\u{1F300}-\u{1FFFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').trim().toLowerCase();
  if (!fl) return null;

  if (name.includes('V400')) {
    if (fl.includes('banana') && fl.includes('cherry')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Banana Cherry/Banana_Cherry_202605142104.jpeg');
    if (fl.includes('blueberry')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Blueberry/Troque_uvas_por_202604281037.jpeg');
    if ((fl === 'grape' || fl.includes('grape ice'))) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Grape/preciso_dessa_imagem_16_9!!!!_202605142104.jpeg');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Mint/preciso_da_imagem_9_16_202604281852.jpeg');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Strawberry/altere_frutas_para_Strawberry_202605142106_8.mp4');
    if (fl.includes('watermelon')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Watermelon/altere_frutas_para_Watermelon_202605142106.jpeg');
    return null;
  }
  if (name.includes('TE') && name.includes('30')) {
    if (fl.includes('blueberry')) return encodeURI('/pastas_pods/2-ELFBAR TE 30.000/Blueberry Ice/preciso_dessa_imagem_9_16_202604281610 (1).jpeg');
    if (fl.includes('green apple')) return encodeURI('/pastas_pods/2-ELFBAR TE 30.000/GREEN APPLE ICE/preciso_desse_pod_9_16_202604281856.jpeg');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/2-ELFBAR TE 30.000/Winter Mint/preciso_dessa_imagem_9_16_202604281618.jpeg');
    return null;
  }
  if (name.includes('TRIO') && name.includes('40')) {
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/3-ELFBAR TRIO 40.000/Black Mint/BlackMint.jpeg');
    if (fl.includes('sakura')) return encodeURI('/pastas_pods/3-ELFBAR TRIO 40.000/Sakura Grape/adicione_bastante_fumaça_202604281133 (1).jpeg');
    if (fl.includes('watermelon')) return encodeURI('/pastas_pods/3-ELFBAR TRIO 40.000/WATERMELON ICE/preciso_da_imagem_9_16_202604281703 (1).jpeg');
    return null;
  }
  if (name.includes('ICE') && name.includes('KING')) {
    if (fl.includes('cherry')) return encodeURI('/pastas_pods/4-ELFBAR ICE KING 40.000/Cherry Strazz/frame1.png');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/4-ELFBAR ICE KING 40.000/STRAWBERRY ICE/frame 2.png');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/4-ELFBAR ICE KING 40.000/Miami Mint/adicione_fumaça_verde_202604281246.jpeg');
    return null;
  }
  if (name.includes('GH') && name.includes('23')) {
    if (fl.includes('grape')) return encodeURI('/pastas_pods/5-ELFBAR GH 23.000/Grape Ice/9-16.jpeg');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/5-ELFBAR GH 23.000/Miami Mint/preciso_da_imagem_9_16_202604281847.jpeg');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/5-ELFBAR GH 23.000/STRAWBERRY ICE/preciso_da_imagem_9_16_202604281848 (1).jpeg');
    return null;
  }
  if (name.includes('V300')) {
    if (fl.includes('banana')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Banana Ice/preciso_dessa_imagem_em_16_9_202605141958_3.jpeg');
    if (fl.includes('blueberry')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Blueberry Ice/preciso_dessa_imagem_em_16_9_202605141958.jpeg');
    if (fl.includes('grape')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Grape Ice/Altere_pod_do_centro_202605141958.jpeg');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Icy Mint/preciso_da_imagem_em_16_9_202605141958.jpeg');
    return null;
  }
  if (name.includes('V155')) {
    if (fl.includes('grape')) return encodeURI('/pastas_pods/7-IGNITE V155 ULTRA SLIM/Grape Ice/Uva_e_gelo_202605142041.jpeg');
    if (fl.includes('strawberry') && fl.includes('banana')) return encodeURI('/pastas_pods/7-IGNITE V155 ULTRA SLIM/Strawberry Banana/altere_frutas_Strawberry_Banana_pod_202605142041.jpeg');
    if (fl.includes('watermelon')) return encodeURI('/pastas_pods/7-IGNITE V155 ULTRA SLIM/Watermelon Ice/Watermelon_Ice_202605142041.jpeg');
    return null;
  }
  if (name.includes('V80')) {
    if (fl.includes('apple mint')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/apple mint/pc.jpeg');
    if (fl.includes('banana')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/banana ice/pc.jpeg');
    if (fl.includes('blueberry')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/blueberry ice/pc.jpeg');
    if (fl.includes('grape ice')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/grape ice/pc.jpeg');
    if (fl.includes('icy mint')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/icy mint/pc.jpeg');
    return null;
  }
  if (name.includes('BC') && (name.includes('15') || name.includes('10'))) {
    if (fl.includes('blueberry')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Blueberry Ice/preciso_dessa_imagem_9_16_202604281610 (2).jpeg');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Miami Mint/preciso_da_imagem_9_16_202604281705 (3).jpeg');
    if (fl.includes('watermelon')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Watermelon Ice/preciso_dessa_imagem_9_16_2K_202604281845.jpeg');
    return null;
  }
  return null;
};

// Get the first available image for a product
const getProductImage = (product: Product): string | null => {
  const allFlavors = [
    ...product.flavors,
    ...Object.keys(product.flavorStock || {}).filter(f => (product.flavorStock?.[f] || 0) > 0)
  ];
  for (const f of allFlavors) {
    const img = getPodSlideImage(product.name, f);
    if (img) return img;
  }
  return product.imageUrl || null;
};

export function PromoHero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [showContent, setShowContent] = useState(false);
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [products, setProducts] = useState<Product[]>([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [flavorSlideIndex, setFlavorSlideIndex] = useState(0);

  // Reset flavor slide index on model change
  useEffect(() => {
    setFlavorSlideIndex(0);
  }, [currentSlide]);

  // Subscribe to products from DB
  useEffect(() => {
    const unsub = subscribeToProducts((fetched) => {
      setProducts(fetched.filter(isProductInStock));
    });
    return () => unsub();
  }, []);

  // Countdown logic
  useEffect(() => {
    const calculateTimeLeft = () => {
      const difference = +new Date(PROMO_CONFIG.endDate) - +new Date();
      if (difference > 0) {
        setTimeLeft({
          days: Math.floor(difference / (1000 * 60 * 60 * 24)),
          hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
          minutes: Math.floor((difference / 1000 / 60) % 60),
          seconds: Math.floor((difference / 1000) % 60),
        });
      }
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);
    return () => clearInterval(timer);
  }, []);

  // 2-second initial delay
  useEffect(() => {
    const timer = setTimeout(() => setShowContent(true), 2000);
    return () => clearTimeout(timer);
  }, []);

  // Confetti / Festive golden particle effect on background canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize);

    const numParticles = isMobile ? 25 : 55;
    const particles = Array.from({ length: numParticles }).map(() => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 3 + 1,
      speedY: Math.random() * 0.8 + 0.3,
      speedX: Math.random() * 0.4 - 0.2,
      opacity: Math.random() * 0.7 + 0.3,
      color: Math.random() > 0.3 ? "#FF6A00" : "#FFD700",
      wobble: Math.random() * Math.PI * 2,
    }));

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      particles.forEach((p) => {
        p.y += p.speedY;
        p.x += Math.sin(p.wobble) * p.speedX;
        p.wobble += 0.02;
        if (p.y > height) { p.y = -10; p.x = Math.random() * width; }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.opacity;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.fill();
        ctx.globalAlpha = 1;
      });
      animationFrameId = requestAnimationFrame(render);
    };
    render();

    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  // Carousel navigation
  const nextSlide = useCallback(() => {
    if (products.length === 0) return;
    setCurrentSlide((prev) => (prev + 1) % products.length);
  }, [products.length]);

  const prevSlide = useCallback(() => {
    if (products.length === 0) return;
    setCurrentSlide((prev) => (prev - 1 + products.length) % products.length);
  }, [products.length]);

  // Auto-advance carousel every 4 seconds
  useEffect(() => {
    if (products.length <= 1) return;
    const timer = setInterval(nextSlide, 4000);
    return () => clearInterval(timer);
  }, [nextSlide, products.length]);

  // Handle drag/swipe on carousel
  const handleDragEnd = (_: any, info: PanInfo) => {
    const threshold = 50;
    if (info.offset.x < -threshold) {
      nextSlide();
    } else if (info.offset.x > threshold) {
      prevSlide();
    }
  };

  const scrollToCatalog = () => {
    const element = document.getElementById("ignite");
    element?.scrollIntoView({ behavior: "smooth" });
  };

  const scrollToProduct = (productId: string) => {
    const element = document.getElementById(`product-${productId}`);
    element?.scrollIntoView({ behavior: "smooth" });
  };

  const openWhatsApp = () => {
    window.open(
      `https://wa.me/${PROMO_CONFIG.whatsappPhone}?text=${encodeURIComponent(PROMO_CONFIG.whatsappText)}`,
      "_blank"
    );
  };

  const currentProduct = products[currentSlide];
  const currentImage = currentProduct ? getProductImage(currentProduct) : null;

  return (
    <section
      id="home"
      ref={containerRef}
      className="relative min-h-[90vh] md:min-h-screen w-full overflow-hidden flex items-center justify-start pt-20 md:pt-0"
    >
      {/* Background Promo Video */}
      <div className="absolute inset-0 z-0 bg-[#050505]">
        <video
          ref={videoRef}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          className="absolute inset-0 h-full w-full object-cover scale-105 transition-opacity duration-1000 z-10"
        >
          <source src={PROMO_CONFIG.videoUrl} type="video/mp4" />
        </video>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: showContent ? 1 : 0 }}
          transition={{ duration: 1.2, ease: "easeInOut" }}
          className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-black/20 z-20 pointer-events-none"
        />
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: showContent ? 1 : 0 }}
          transition={{ duration: 1.2, ease: "easeInOut" }}
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_left,_var(--tw-gradient-stops))] from-brand-orange/20 via-transparent to-transparent z-20 pointer-events-none"
        />
      </div>

      {/* Celebration Sparks Canvas */}
      <motion.canvas
        ref={canvasRef}
        initial={{ opacity: 0 }}
        animate={{ opacity: showContent ? 0.8 : 0 }}
        transition={{ duration: 1.2, ease: "easeInOut" }}
        className="absolute inset-0 z-25 pointer-events-none"
      />

      {/* ═══ MAIN LAYOUT: Left Text + Right Product Carousel ═══ */}
      <div className="relative z-30 flex flex-col md:flex-row items-center md:items-center justify-between w-full h-full py-8 md:py-12 pl-10 sm:pl-16 md:pl-24 lg:pl-32 pr-4 md:pr-8 lg:pr-16 gap-8 md:gap-12">

        {/* ── LEFT COLUMN: Text Content ── */}
        <AnimatePresence>
          {showContent && (
            <motion.div
              initial={{ opacity: 0, x: -40 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-start text-left max-w-md sm:max-w-lg md:max-w-xl flex-shrink-0"
            >
              {/* Festive Anniversary Badge — desktop only */}
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.8, delay: 0.2 }}
                className="mb-4 hidden sm:inline-flex items-center gap-2 px-5 py-2 rounded-full bg-gradient-to-r from-[#FF6A00]/20 via-[#FFD700]/20 to-[#FF6A00]/20 border border-[#FF6A00]/40 backdrop-blur-md shadow-[0_0_25px_rgba(255,106,0,0.4)]"
              >
                <Sparkles className="w-4 h-4 text-[#FFD700] animate-pulse" />
                <span className="text-[10px] sm:text-xs font-black uppercase tracking-[0.3em] text-[#FFD700]">
                  {PROMO_CONFIG.badgeText}
                </span>
                <Sparkles className="w-4 h-4 text-[#FFD700] animate-pulse" />
              </motion.div>

              {/* Title (Vazado / Hollow Outline) */}
              <div className="mb-4">
                <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-[0.12em] sm:tracking-[0.2em] uppercase flex flex-wrap justify-start gap-x-3 sm:gap-x-6 text-left">
                  {isMobile ? (
                    PROMO_CONFIG.title.split(" ").map((word, wi) => (
                      <span
                        key={wi}
                        className="whitespace-nowrap text-transparent inline-block"
                        style={{
                          WebkitTextStroke: "2px var(--brand-orange, #FF6A00)",
                          filter: "drop-shadow(0 0 15px rgba(255,106,0,0.6))",
                        }}
                      >
                        {word}
                      </span>
                    ))
                  ) : (
                    PROMO_CONFIG.title.split(" ").map((word, wordIndex) => (
                      <span key={wordIndex} className="whitespace-nowrap">
                        {word.split("").map((char, charIndex) => (
                          <motion.span
                            key={`${wordIndex}-${charIndex}`}
                            initial={{ opacity: 0 }}
                            animate={{
                              opacity: 1,
                              y: [0, -10, 0],
                            }}
                            transition={{
                              opacity: { duration: 0.1, delay: (wordIndex * word.length + charIndex) * 0.05, ease: "easeIn" },
                              y: {
                                duration: 3,
                                repeat: Infinity,
                                ease: "easeInOut",
                                delay: (wordIndex * word.length + charIndex) * 0.1
                              }
                            }}
                            className="text-transparent inline-block"
                            style={{
                              WebkitTextStroke: "2px var(--brand-orange, #FF6A00)",
                              filter: "drop-shadow(0 0 15px rgba(255, 106, 0, 0.6))",
                            }}
                          >
                            {char}
                          </motion.span>
                        ))}
                      </span>
                    ))
                  )}
                </h1>
              </div>

              {/* Subtitle */}
              <div className="max-w-xl mb-6 text-left">
                <p className="text-sm sm:text-base md:text-lg font-extrabold tracking-[0.12em] uppercase text-[#FF6A00] drop-shadow-[0_0_15px_rgba(255,106,0,0.5)]">
                  {PROMO_CONFIG.headline}
                </p>
                <p className="mt-2 text-[10px] sm:text-xs md:text-sm font-medium tracking-[0.15em] text-white/80 uppercase">
                  {PROMO_CONFIG.subheadline}
                </p>
              </div>

              {/* MDL4 Coupon Promotion Pill */}
              <motion.div
                whileHover={{ scale: 1.03 }}
                className="mb-6 px-5 py-2.5 bg-gradient-to-r from-[#FF6A00] to-[#FF8A00] text-black font-black rounded-2xl flex items-center gap-3 shadow-[0_0_30px_rgba(255,106,0,0.5)] border border-white/20"
              >
                <Truck className="w-4 h-4 sm:w-5 sm:h-5 animate-bounce text-black" />
                <span className="text-xs sm:text-sm tracking-[0.2em] uppercase">
                  USE O CUPOM <span className="bg-black text-[#FFD700] px-2 py-0.5 rounded-lg mx-1 text-sm sm:text-base font-black tracking-widest shadow-[0_0_10px_rgba(255,215,0,0.5)]">MDL4</span> → FRETE GRÁTIS!
                </span>
                <Gift className="w-4 h-4 sm:w-5 sm:h-5 text-black" />
              </motion.div>

              {/* Countdown Timer */}
              <div className="mb-8 flex flex-col items-start text-left">
                <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.3em] text-white/60 mb-3">
                  <Clock className="w-3.5 h-3.5 text-brand-orange animate-spin" style={{ animationDuration: '4s' }} />
                  <span>A Oferta Encerra Em:</span>
                </div>
                <div className="grid grid-cols-4 gap-2 sm:gap-3.5">
                  {[
                    { label: "Dias", value: timeLeft.days },
                    { label: "Horas", value: timeLeft.hours },
                    { label: "Min", value: timeLeft.minutes },
                    { label: "Seg", value: timeLeft.seconds },
                  ].map((unit, idx) => (
                    <div
                      key={idx}
                      className="flex flex-col items-center justify-center p-3 sm:p-4 rounded-xl bg-black/60 backdrop-blur-xl border border-brand-orange/30 shadow-[0_0_15px_rgba(255,106,0,0.2)] min-w-[65px] sm:min-w-[80px]"
                    >
                      <span className="text-xl sm:text-3xl font-black text-white font-mono tracking-tight">
                        {String(unit.value).padStart(2, "0")}
                      </span>
                      <span className="text-[8px] sm:text-[10px] font-bold uppercase tracking-[0.2em] text-brand-orange/80 mt-1">
                        {unit.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
                <button
                  onClick={scrollToCatalog}
                  className="group relative px-8 py-4 bg-brand-orange overflow-hidden rounded-xl transition-all hover:shadow-[0_0_40px_rgba(255,106,0,0.7)] hover:scale-105"
                >
                  <span className="relative z-10 text-black font-black tracking-[0.25em] uppercase text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap">
                    VER CATÁLOGO • CUPOM MDL4
                  </span>
                  <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-in-out" />
                </button>

                <button
                  onClick={openWhatsApp}
                  className="group relative px-8 py-4 border border-white/30 bg-black/40 backdrop-blur-md rounded-xl overflow-hidden transition-all hover:border-brand-orange hover:bg-brand-orange/10 hover:scale-105"
                >
                  <span className="relative z-10 text-white font-black tracking-[0.25em] uppercase text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap">
                    Chamar no WhatsApp
                  </span>
                </button>
              </div>


            </motion.div>
          )}
        </AnimatePresence>

        {/* ── RIGHT COLUMN: Side-by-Side Flavor Pod Images Carousel for Active Model ── */}
        <AnimatePresence mode="wait">
          {showContent && products.length > 0 && (() => {
            const currentProduct = products[currentSlide];

            // Get all available flavors for current model
            const flavorsList = [
              ...(currentProduct?.flavors || []),
              ...Object.keys(currentProduct?.flavorStock || {}).filter(f => !(currentProduct?.flavors || []).includes(f))
            ];
            const inStockFlavors = flavorsList.filter(f => isFlavorInStock(currentProduct, f));
            const activeFlavors = inStockFlavors.length > 0 ? inStockFlavors : flavorsList;

            // Display 3 flavor images side-by-side at a time
            const visibleFlavorCount = 3;
            const visibleFlavors = Array.from({ length: Math.min(activeFlavors.length, visibleFlavorCount) }).map((_, i) => {
              const flavorIdx = (flavorSlideIndex + i) % activeFlavors.length;
              return { flavor: activeFlavors[flavorIdx], index: flavorIdx };
            });

            return (
              <motion.div
                key={currentProduct?.id || 'product-hero-right'}
                initial={{ opacity: 0, x: 50 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -50 }}
                transition={{ duration: 0.4 }}
                className="hidden md:flex flex-col items-start flex-shrink-0 w-full max-w-[540px] lg:max-w-[720px] xl:max-w-[840px] z-30"
              >
                {/* Header: Model Name Heading + Navigation Arrows */}
                <div className="flex items-center justify-between w-full mb-3 px-2">
                  <div className="flex items-center gap-3 max-w-[75%]">
                    <h2 className="text-xl sm:text-2xl font-black uppercase tracking-[0.12em] text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.4)] truncate">
                      {currentProduct?.name}
                    </h2>
                    <span className="text-[10px] font-black text-brand-orange uppercase tracking-widest hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-brand-orange/10 border border-brand-orange/30">
                      {activeFlavors.length} SABORES
                    </span>
                  </div>

                  {/* Navigation Arrows to Change Model */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={prevSlide}
                      className="w-9 h-9 rounded-full bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-brand-orange hover:text-black transition-all hover:scale-110 shadow-lg"
                      title="Modelo Anterior"
                    >
                      <ChevronLeft className="w-4.5 h-4.5" />
                    </button>
                    <button
                      onClick={nextSlide}
                      className="w-9 h-9 rounded-full bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-brand-orange hover:text-black transition-all hover:scale-110 shadow-lg"
                      title="Próximo Modelo"
                    >
                      <ChevronRight className="w-4.5 h-4.5" />
                    </button>
                  </div>
                </div>

                {/* Horizontal Strip of Flavor Pod Images Side-by-Side */}
                <div className="grid grid-cols-3 gap-3 sm:gap-4 w-full">
                  {visibleFlavors.map(({ flavor, index }) => {
                    const flavorImage = getPodSlideImage(currentProduct.name, flavor) || getProductImage(currentProduct);
                    const flavorDisplay = getFlavorWithEmoji(flavor);

                    return (
                      <motion.div
                        key={`${currentProduct.id}-${flavor}`}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.1 }}
                        className="flex flex-col rounded-3xl bg-black/20 backdrop-blur-xl border border-white/20 p-3.5 sm:p-4 shadow-[0_0_30px_rgba(0,0,0,0.4)] hover:border-yellow-400/60 transition-all duration-300 group"
                      >
                        {/* Yellow Flavor Tag Badge */}
                        <div className="mb-2 text-left">
                          <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-[0.15em] text-yellow-400 truncate block drop-shadow-[0_0_8px_rgba(250,204,21,0.6)]">
                            {flavorDisplay}
                          </span>
                        </div>

                        {/* Pod Image Frame */}
                        <div className="relative h-[160px] sm:h-[185px] lg:h-[210px] w-full rounded-2xl overflow-hidden bg-black/30 border border-white/10 mb-3 group-hover:border-yellow-400/40 transition-all">
                          {flavorImage ? (
                            <img
                              src={flavorImage}
                              alt={`${currentProduct.name} - ${flavor}`}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full h-full bg-black/50 flex items-center justify-center">
                              <ShoppingBag className="w-8 h-8 text-white/30" />
                            </div>
                          )}

                          {/* MDL4 Coupon Badge */}
                          <div className="absolute top-2 left-2 z-10">
                            <div className="flex items-center gap-1 px-2 py-0.5 bg-brand-orange rounded-full shadow-[0_0_8px_rgba(255,106,0,0.5)]">
                              <Truck className="w-2.5 h-2.5 text-black" />
                              <span className="text-[7px] font-black uppercase tracking-wider text-black">MDL4</span>
                            </div>
                          </div>

                          <div className="absolute bottom-0 inset-x-0 h-12 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
                        </div>

                        {/* Price & Puffs */}
                        <div className="flex items-center justify-between mb-3">
                          {currentProduct.price && (
                            <span className="text-sm sm:text-base lg:text-lg font-black text-white tracking-tight">
                              {currentProduct.price}
                            </span>
                          )}
                          {currentProduct.puffs && (
                            <span className="text-[8px] font-extrabold text-brand-orange uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-brand-orange/10 border border-brand-orange/30 truncate max-w-[80px]">
                              ⚡ {currentProduct.puffs}
                            </span>
                          )}
                        </div>

                        {/* CTA Button */}
                        <button
                          onClick={() => scrollToProduct(currentProduct.id)}
                          className="mt-auto w-full py-2.5 bg-gradient-to-r from-brand-orange via-[#FF8A00] to-brand-orange rounded-xl font-black uppercase tracking-[0.18em] text-[9px] sm:text-[10px] text-black hover:shadow-[0_0_20px_rgba(255,106,0,0.6)] transition-all hover:scale-[1.02] flex items-center justify-center gap-1 border border-white/20"
                        >
                          <ShoppingBag className="w-3 h-3" />
                          VER PRODUTO
                        </button>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Flavor Controls & Model Hint */}
                <div className="flex items-center justify-between w-full mt-3 px-1">
                  <p className="text-[9px] uppercase tracking-[0.25em] text-white/40 font-bold">
                    ← Use as setas no topo para trocar o modelo de pod →
                  </p>
                  {activeFlavors.length > 3 && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setFlavorSlideIndex(prev => (prev - 1 + activeFlavors.length) % activeFlavors.length)}
                        className="px-2.5 py-1 text-[9px] font-bold text-yellow-400 bg-black/50 backdrop-blur-md rounded-lg border border-yellow-400/30 hover:border-yellow-400 transition-colors"
                      >
                        ← Mais Sabores
                      </button>
                      <button
                        onClick={() => setFlavorSlideIndex(prev => (prev + 1) % activeFlavors.length)}
                        className="px-2.5 py-1 text-[9px] font-bold text-yellow-400 bg-black/50 backdrop-blur-md rounded-lg border border-yellow-400/30 hover:border-yellow-400 transition-colors"
                      >
                        Mais Sabores →
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })()}
        </AnimatePresence>
      </div>

      {/* Scroll Down Indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: showContent ? 1 : 0 }}
        transition={{ duration: 1.2 }}
        className="absolute bottom-6 left-12 flex-col items-start gap-2 z-30 hidden md:flex"
      >
        <span className="text-[9px] uppercase tracking-[0.3em] text-white/50">USE O CUPOM MDL4 → FRETE GRÁTIS</span>
        <div className="w-[1px] h-10 bg-gradient-to-b from-brand-orange to-transparent animate-pulse" />
      </motion.div>
    </section>
  );
}

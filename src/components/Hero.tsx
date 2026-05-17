import { motion, useScroll, useTransform, AnimatePresence } from "motion/react";
import { useRef, useEffect, useState } from "react";
import { cn } from "@/src/lib/utils";

// Detect touch devices to skip heavy animations
const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

export function Hero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const video1Ref = useRef<HTMLVideoElement>(null);
  const video2Ref = useRef<HTMLVideoElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });

  const videoY = useTransform(scrollYProgress, [0, 1], ["0%", "20%"]);
  const overlayOpacity = useTransform(scrollYProgress, [0, 0.5], [0.2, 0.6]);

  const [showContent, setShowContent] = useState(false);
  const [activeVideo, setActiveVideo] = useState(1); // 1 or 2

  useEffect(() => {
    const video1 = video1Ref.current;
    const video2 = video2Ref.current;
    if (!video1 || !video2) return;

    const handleTimeUpdate = () => {
      const currentTime = video1.currentTime;
      const duration = video1.duration;
      
      // Reveal text content sooner (1.5s instead of 4s) to make it feel faster
      if (currentTime >= 1.5 && activeVideo === 1) {
        setShowContent(true);
      }

      // Seamless transition: Start cross-fade 0.5s before the first video ends
      if (duration > 0 && currentTime >= duration - 0.5 && activeVideo === 1) {
        setActiveVideo(2);
        video2.play().catch((err) => console.log("Video 2 play failed:", err));
      }
    };

    // Fallback if ended event fires before timeupdate catches the end
    const handleVideoEnded = () => {
      if (activeVideo === 1) {
        setActiveVideo(2);
        video2.play().catch(() => {});
      }
    };

    video1.addEventListener("timeupdate", handleTimeUpdate);
    video1.addEventListener("ended", handleVideoEnded);
    
    return () => {
      video1.removeEventListener("timeupdate", handleTimeUpdate);
      video1.removeEventListener("ended", handleVideoEnded);
    };
  }, [activeVideo]);

  const title = "Medellin Real";
  const subtitle = "Catálogo Privado. Exclusividade em cada detalhe.";

  const scrollToCatalog = () => {
    const element = document.getElementById("ignite");
    element?.scrollIntoView({ behavior: "smooth" });
  };

  const openWhatsApp = () => {
    window.open("https://wa.me/555196361194?text=Olá, quero saber mais sobre os produtos Medellin Real", "_blank");
  };

  return (
    <section
      id="home"
      ref={containerRef}
      className="relative h-[85vh] md:h-screen w-full overflow-hidden flex items-center justify-center"
    >
      {/* Background Videos with Cross-fade — disable parallax on mobile for perf */}
      <motion.div 
        style={isMobile ? {} : { y: videoY }} 
        className="absolute inset-0 z-0 bg-[#0a0a0a]" // Dark background placeholder
      >
        {/* Video 1: Intro */}
        <video
          ref={video1Ref}
          autoPlay
          muted
          playsInline
          preload="auto"
          className={cn(
            "absolute inset-0 h-full w-full object-cover md:scale-110 origin-center transition-opacity duration-1000 z-10",
            activeVideo === 1 ? "opacity-100" : "opacity-0 pointer-events-none"
          )}
        >
          <source src="/hero/vape1.mp4" type="video/mp4" />
        </video>

        {/* Video 2: Loop */}
        <video
          ref={video2Ref}
          muted
          loop
          playsInline
          preload="auto"
          className={cn(
            "absolute inset-0 h-full w-full object-cover md:scale-110 origin-center transition-opacity duration-1000 z-0",
            activeVideo === 2 ? "opacity-100" : "opacity-0"
          )}
        >
          <source src="/hero/vape2.mp4" type="video/mp4" />
        </video>

        <motion.div
          style={{ opacity: overlayOpacity }}
          className="absolute inset-0 bg-black/40 z-20"
        />
      </motion.div>

      {/* Content */}
      <div className="relative z-20 text-center px-4 flex flex-col items-center justify-center h-full">
        <AnimatePresence>
          {showContent && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1.2 }}
              className="flex flex-col items-center"
            >
              <div className="mb-4">
                <h1 className="text-3xl sm:text-5xl md:text-7xl lg:text-8xl font-extrabold tracking-[0.15em] sm:tracking-[0.25em] uppercase flex flex-wrap justify-center gap-x-4 sm:gap-x-8">
                  {isMobile ? (
                    // Simple static render on mobile — no per-letter animation
                    title.split(" ").map((word, wi) => (
                      <span key={wi} className="whitespace-nowrap text-transparent inline-block"
                        style={{
                          WebkitTextStroke: "2px var(--brand-orange)",
                          filter: "drop-shadow(0 0 10px rgba(255,106,0,0.5))",
                        }}
                      >{word}</span>
                    ))
                  ) : (
                    title.split(" ").map((word, wordIndex) => (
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
                              WebkitTextStroke: "2px var(--brand-orange)",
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

              <div className="overflow-hidden mb-12">
              <motion.p
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ 
                    opacity: 1, 
                    y: isMobile ? 0 : [0, 8, 0],
                  }}
                  transition={{
                    opacity: { duration: 1, delay: 0.8, ease: "easeOut" },
                    y: isMobile ? { duration: 0.5 } : { 
                      duration: 4, 
                      repeat: Infinity, 
                      ease: "easeInOut",
                      delay: 1
                    }
                  }}
                  className="text-[10px] sm:text-base md:text-xl font-light tracking-[0.15em] sm:tracking-[0.3em] text-white/90 uppercase px-4"
                >
                  {subtitle}
                </motion.p>
              </div>

              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.8, delay: 1.2 }}
                className="flex flex-col md:flex-row gap-4"
              >
                <button 
                  onClick={scrollToCatalog}
                  className="group relative px-12 py-5 bg-brand-orange overflow-hidden transition-all hover:shadow-[0_0_50px_rgba(255, 106, 0, 0.6)]"
                >
                  <span 
                    className="relative z-10 text-transparent font-bold tracking-[0.4em] uppercase text-xl"
                    style={{ WebkitTextStroke: "1px white" }}
                  >
                    Ver Catálogo
                  </span>
                  <div className="absolute inset-0 bg-brand-purple translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-in-out" />
                  <div className="absolute inset-0 border border-white opacity-20" />
                </button>

                <button 
                  onClick={openWhatsApp}
                  className="group relative px-12 py-5 border border-white/20 overflow-hidden transition-all hover:border-brand-orange"
                >
                  <span className="relative z-10 text-white font-bold tracking-[0.4em] uppercase text-sm">
                    Chamar no WhatsApp
                  </span>
                  <div className="absolute inset-0 bg-brand-orange/10 translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-in-out" />
                </button>

                {!isMobile && (
                  <div className="hidden" /> // Spacer for desktop
                ) || (
                  <button 
                    onClick={() => window.location.href = "/login"}
                    className="mt-4 text-[10px] uppercase tracking-[0.3em] text-white/40 hover:text-brand-orange transition-colors font-black border-b border-white/10 pb-1"
                  >
                    Já possui acesso? Faça Login
                  </button>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Scroll Indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={showContent ? { opacity: 1 } : { opacity: 0 }}
        transition={{ duration: 1 }}
        className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2"
      >
        <span className="text-[10px] uppercase tracking-[0.3em] text-white/40">EXPERIMENTE</span>
        <div className="w-[1px] h-16 bg-gradient-to-b from-brand-orange to-transparent" />
      </motion.div>
    </section>
  );
}

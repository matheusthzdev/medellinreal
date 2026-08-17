import { motion } from "motion/react";
import { Truck, Sparkles, Gift } from "lucide-react";
import { PROMO_CONFIG } from "../config/promoConfig";

export function PromoTopBar() {
  const handleClick = () => {
    const catalog = document.getElementById("ignite");
    if (catalog) {
      catalog.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <motion.div
      initial={{ y: -50 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      onClick={handleClick}
      className="fixed top-0 left-0 w-full z-[55] cursor-pointer overflow-hidden bg-gradient-to-r from-[#FF6A00] via-[#FF8A00] to-[#FF6A00] hover:from-[#FF5500] hover:via-[#FF7700] hover:to-[#FF5500] transition-all duration-500 shadow-[0_4px_25px_rgba(255,106,0,0.4)] group"
    >
      <div className="flex items-center custom-marquee whitespace-nowrap py-2 md:py-2.5 w-max">
        {Array.from({ length: 6 }).map((_, i) => (
          <span key={i} className="inline-flex items-center gap-3 mx-8 text-black font-black">
            <Sparkles className="w-4 h-4 text-black flex-shrink-0 animate-spin" style={{ animationDuration: '6s' }} />
            <span className="text-[11px] md:text-xs font-black uppercase tracking-[0.3em] md:tracking-[0.4em] text-black">
              {PROMO_CONFIG.badgeText}
            </span>
            <Truck className="w-4 h-4 text-black flex-shrink-0 group-hover:animate-bounce" />
            <span className="text-[11px] md:text-xs font-extrabold uppercase tracking-[0.2em] md:tracking-[0.3em] text-black inline-flex items-center gap-1.5">
              USE O CUPOM
              <span className="bg-black text-[#FFD700] px-2.5 py-0.5 rounded-md font-black tracking-widest shadow-[0_0_10px_rgba(255,215,0,0.7)] text-[12px] md:text-sm">MDL4</span>
              → FRETE GRÁTIS!
            </span>
            <Gift className="w-4 h-4 text-black flex-shrink-0" />
            <span className="text-[9px] md:text-xs font-bold opacity-90 tracking-wider text-black">
              — Lead &amp; Cliente • Ilimitado!
            </span>
            <span className="text-black/60">✦</span>
          </span>
        ))}
      </div>
    </motion.div>
  );
}

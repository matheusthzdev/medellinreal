import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { cn } from "@/src/lib/utils";

const products = [
  {
    id: 1,
    title: "Medellin Pro Max",
    image: "https://picsum.photos/seed/vape1/800/1200",
    category: "Premium",
    flavors: ["Uva Ice", "Menta", "Melancia"],
    status: "Disponível",
    speed: 0.1,
  },
  {
    id: 2,
    id_name: "Medellin Air",
    title: "Medellin Air",
    image: "https://picsum.photos/seed/vape2/800/1200",
    category: "Compact",
    flavors: ["Morango", "Blueberry", "Manga"],
    status: "Esgotado",
    speed: 0.2,
  },
  {
    id: 3,
    title: "Medellin Elite",
    image: "https://picsum.photos/seed/vape3/800/1200",
    category: "Exclusive",
    flavors: ["Tabaco", "Caramelo", "Baunilha"],
    status: "Disponível",
    speed: 0.15,
  },
  {
    id: 4,
    title: "Medellin Limited",
    image: "https://picsum.photos/seed/vape4/800/1200",
    category: "Limited Edition",
    flavors: ["Frutas Tropicais", "Limão", "Cereja"],
    status: "Disponível",
    speed: 0.25,
  },
];

export function Gallery() {
  return (
    <section id="colecao" className="py-24 md:py-40 bg-transparent px-6 overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1 }}
          className="flex flex-col md:flex-row md:items-end justify-between mb-20 gap-8"
        >
          <div className="max-w-2xl">
            <span className="text-xs uppercase tracking-[0.5em] text-brand-orange mb-4 block font-bold">Catálogo Exclusivo</span>
            <h2 className="text-4xl md:text-6xl font-serif italic text-white tracking-tight">Coleção Medellin</h2>
          </div>
          <p className="text-white/50 text-sm md:text-base max-w-xs font-light tracking-wide">
            Produtos selecionados para uma experiência superior. Consulte disponibilidade via WhatsApp.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8">
          {products.map((product, index) => (
            <GalleryItem key={product.id} product={product} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}

function GalleryItem({ product, index }: any) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  const y = useTransform(scrollYProgress, [0, 1], ["-15%", "15%"]);
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], [1.2, 1, 1.2]);
  const cardY = useTransform(scrollYProgress, [0, 1], [0, -50 * product.speed * 10]);

  const openWhatsApp = () => {
    const message = `Olá, quero saber mais sobre o produto: ${product.title}`;
    window.open(`https://wa.me/555196361194?text=${encodeURIComponent(message)}`, "_blank");
  };

  return (
    <motion.div
      ref={ref}
      style={{ y: cardY }}
      initial={{ opacity: 0, y: 50 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 1, delay: index * 0.1, ease: [0.22, 1, 0.36, 1] }}
      className="group relative h-[450px] md:h-[700px] overflow-hidden rounded-sm bg-white/[0.01] backdrop-blur-md border border-white/5 hover:border-brand-orange/30 transition-colors duration-500"
    >
      <motion.div style={{ scale, y }} className="absolute inset-0 z-0 h-[120%] -top-[10%]">
        <img
          src={product.image}
          alt={product.title}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover grayscale group-hover:grayscale-0 transition-all duration-1000 ease-in-out opacity-40 group-hover:opacity-60"
        />
      </motion.div>
      
      {/* Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent opacity-80" />

      {/* Content */}
      <div className="absolute inset-0 z-10 p-8 flex flex-col justify-end">
        <div className="flex justify-between items-start mb-4">
          <span className="text-[10px] uppercase tracking-[0.4em] text-brand-purple font-bold">
            {product.category}
          </span>
          <span className={cn(
            "text-[9px] uppercase tracking-widest px-2 py-1 rounded-full border",
            product.status === "Disponível" ? "border-green-500/50 text-green-400 bg-green-500/10" : "border-red-500/50 text-red-400 bg-red-500/10"
          )}>
            {product.status}
          </span>
        </div>

        <h3 className="text-2xl md:text-3xl font-serif italic text-white tracking-wide mb-4">
          {product.title}
        </h3>

        <div className="mb-8">
          <p className="text-[10px] uppercase tracking-[0.2em] text-white/40 mb-2">Sabores disponíveis:</p>
          <div className="flex flex-wrap gap-2">
            {product.flavors.map((flavor: string) => (
              <span key={flavor} className="text-[10px] text-white/70 bg-white/5 px-2 py-1 rounded-sm border border-white/10">
                {flavor}
              </span>
            ))}
          </div>
        </div>
        
        <button 
          onClick={openWhatsApp}
          disabled={product.status === "Esgotado"}
          className={cn(
            "w-full py-4 text-[10px] uppercase tracking-[0.4em] font-bold transition-all duration-500",
            product.status === "Disponível" 
              ? "bg-white text-black hover:bg-brand-orange hover:text-white" 
              : "bg-white/10 text-white/20 cursor-not-allowed"
          )}
        >
          {product.status === "Disponível" ? "Chamar no WhatsApp" : "Esgotado"}
        </button>
      </div>
    </motion.div>
  );
}

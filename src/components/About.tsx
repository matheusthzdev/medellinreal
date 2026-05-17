import { motion } from "motion/react";

export function About() {
  return (
    <section className="py-32 md:py-56 bg-transparent px-6 relative overflow-hidden">
      {/* Background Accent */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-white/5 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-5xl mx-auto text-center relative z-10">
        <motion.span
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 0.5, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="text-xs md:text-sm uppercase tracking-[0.5em] text-white/60 mb-8 block"
        >
          Nossa Essência
        </motion.span>

        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1.2, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="text-4xl md:text-7xl lg:text-8xl font-serif italic tracking-tight text-white leading-[1.1] mb-12"
        >
          Exclusividade para quem exige o extraordinário.
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 0.7, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1, delay: 0.6 }}
          className="text-lg md:text-2xl font-light tracking-wide text-white/80 max-w-3xl mx-auto leading-relaxed"
        >
          Explore nosso catálogo privado e descubra uma seleção rigorosa de produtos premium. 
          Atendimento personalizado via WhatsApp para garantir sua melhor experiência.
        </motion.p>
      </div>
    </section>
  );
}

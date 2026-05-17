import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";

export function Experience() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  const x1 = useTransform(scrollYProgress, [0, 1], ["-20%", "20%"]);
  const x2 = useTransform(scrollYProgress, [0, 1], ["20%", "-20%"]);

  return (
    <section ref={ref} className="py-40 md:py-64 bg-transparent overflow-hidden">
      <div className="flex flex-col gap-8 md:gap-16">
        <motion.div style={{ x: x1 }} className="whitespace-nowrap">
          <h2 className="text-7xl md:text-[12vw] font-extrabold uppercase tracking-tighter text-white/5 select-none">
            Exclusividade • Sofisticação • Poder • Medellin • Exclusividade • Sofisticação • Poder • Medellin
          </h2>
        </motion.div>

        <div className="max-w-4xl mx-auto px-6 text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
            className="p-12 md:p-24 border border-white/10 bg-white/[0.02] backdrop-blur-sm rounded-3xl"
          >
            <span className="text-xs uppercase tracking-[0.5em] text-white/40 mb-8 block">A Experiência</span>
            <h3 className="text-3xl md:text-5xl lg:text-6xl font-serif italic text-white tracking-tight leading-tight mb-12">
              "O luxo não é um objeto, é uma sensação de liberdade e poder."
            </h3>
            <div className="w-16 h-[1px] bg-white/30 mx-auto" />
          </motion.div>
        </div>

        <motion.div style={{ x: x2 }} className="whitespace-nowrap">
          <h2 className="text-7xl md:text-[12vw] font-extrabold uppercase tracking-tighter text-white/5 select-none">
            Liberdade • Realidade • Visão • Medellin • Liberdade • Realidade • Visão • Medellin
          </h2>
        </motion.div>
      </div>
    </section>
  );
}

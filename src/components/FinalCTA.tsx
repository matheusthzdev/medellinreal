import { motion } from "motion/react";

export function FinalCTA() {
  return (
    <section className="py-40 md:py-64 bg-transparent px-6 relative overflow-hidden">
      {/* Background Accent */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-white/5 blur-[150px] rounded-full pointer-events-none" />

      <div className="max-w-4xl mx-auto text-center relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-center"
        >
          <span className="text-xs uppercase tracking-[0.6em] text-white/40 mb-10 block">Última Chamada</span>
          <h2 className="text-5xl md:text-8xl font-extrabold uppercase tracking-tighter text-white mb-12 leading-none">
            Acesso Exclusivo
          </h2>
          <p className="text-lg md:text-2xl font-light tracking-wide text-white/60 mb-16 max-w-2xl mx-auto">
            Nossos estoques são limitados e a demanda é alta. 
            Entre em contato agora para garantir seu pedido.
          </p>

          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          >
            <button 
              onClick={() => window.open("https://wa.me/555196361194?text=Olá, quero fazer um pedido", "_blank")}
              className="group relative px-16 py-6 bg-white text-black font-bold tracking-[0.3em] uppercase overflow-hidden transition-all hover:shadow-[0_0_50px_rgba(255,106,0,0.3)] hover:bg-brand-orange hover:text-white"
            >
              <span className="relative z-10">Chamar no WhatsApp</span>
              <div className="absolute inset-0 bg-brand-purple translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-in-out" />
              <div className="absolute inset-0 border border-brand-orange opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            </button>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

import { motion } from "motion/react";
import { cn } from "@/src/lib/utils";
import { Diamond, ShieldCheck, Zap, Globe } from "lucide-react";

const features = [
  {
    title: "Exclusividade",
    description: "Acesso limitado aos produtos mais refinados do mercado global.",
    icon: <Diamond className="w-8 h-8" />,
  },
  {
    title: "Segurança",
    description: "Transações criptografadas e garantia total de autenticidade.",
    icon: <ShieldCheck className="w-8 h-8" />,
  },
  {
    title: "Velocidade",
    description: "Entrega expressa internacional com rastreamento em tempo real.",
    icon: <Zap className="w-8 h-8" />,
  },
  {
    title: "Global",
    description: "Presença nos principais centros de luxo ao redor do mundo.",
    icon: <Globe className="w-8 h-8" />,
  },
];

export function Features() {
  return (
    <section className="py-24 md:py-40 bg-transparent px-6">
      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 1, ease: "easeOut" }}
          className="text-center mb-20"
        >
          <h2 className="text-3xl md:text-5xl font-serif italic tracking-wider text-white mb-4">
            O Padrão Medellin
          </h2>
          <div className="w-24 h-[1px] bg-white/30 mx-auto" />
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.8, delay: index * 0.2, ease: "easeOut" }}
              whileHover={{ scale: 1.05, y: -10 }}
              className="group relative p-8 bg-white/[0.01] backdrop-blur-md border border-white/5 rounded-2xl transition-all duration-500 hover:border-brand-orange/20 hover:shadow-[0_0_30px_rgba(255,106,0,0.1)]"
            >
              <div className={cn(
                "mb-6 transition-colors duration-500",
                index % 2 === 0 ? "text-brand-orange group-hover:text-brand-orange-light" : "text-brand-purple group-hover:text-brand-purple-dark"
              )}>
                {feature.icon}
              </div>
              <h3 className="text-xl font-semibold tracking-widest uppercase text-white mb-4">
                {feature.title}
              </h3>
              <p className="text-white/50 leading-relaxed font-light">
                {feature.description}
              </p>
              
              {/* Subtle Glow Effect */}
              <div className={cn(
                "absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none",
                index % 2 === 0 ? "bg-gradient-to-br from-brand-orange/5 to-transparent" : "bg-gradient-to-br from-brand-purple/5 to-transparent"
              )} />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

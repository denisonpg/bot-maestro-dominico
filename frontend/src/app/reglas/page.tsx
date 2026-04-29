'use client';

import { motion } from 'framer-motion';
import { ArrowLeft, BookOpen, Star, Users, Crown, Shield, Timer, Settings, Sparkles, Target } from 'lucide-react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import FichaDomino from '@/components/FichaDomino';

export default function Reglas() {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 }
  };

  return (
    <main className="min-h-screen bg-pintin-dark pt-20 noise-overlay">
      <Navbar />
      
      <div className="max-w-4xl mx-auto px-4 py-8 relative z-10">
        <Link href="/" className="inline-flex items-center gap-2 text-white/60 hover:text-white mb-6 transition-colors group">
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Volver al inicio
        </Link>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          {/* Header */}
          <motion.div variants={itemVariants} className="flex items-center gap-3 mb-8">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-pintin-gold/20 to-pintin-red/20 border border-pintin-gold/20 flex items-center justify-center">
              <BookOpen className="w-7 h-7 text-pintin-gold" />
            </div>
            <div>
              <h1 className="text-4xl font-bold font-display">Reglas del Juego</h1>
              <p className="text-white/50 text-sm">Todo lo que necesitas saber para dominar la mesa</p>
            </div>
          </motion.div>

          <div className="space-y-8">
            {/* Introducción */}
            <motion.section variants={itemVariants} className="glass rounded-2xl p-6 border border-white/5 hover:border-white/10 transition-colors">
              <h2 className="text-xl font-bold mb-4 text-pintin-gold flex items-center gap-2">
                <Sparkles className="w-5 h-5" />
                ¿Qué es Pintintín?
              </h2>
              <p className="text-white/70 leading-relaxed">
                Pintintín es una variante del dominó muy popular en República Dominicana. 
                Se juega con las 28 fichas del dominó doble-6 y la característica principal 
                es el sistema de pagos: cada jugador paga una cantidad cuando pasa, cuando 
                alguien gana por dominación (todos pasan), y hay premio especial por Capicúa 
                (ganar con mismo número en ambos extremos de la mesa).
              </p>
              
              {/* Visual demo of domino pieces */}
              <div className="mt-6 p-4 bg-white/5 rounded-xl">
                <p className="text-sm text-white/50 mb-3">Las 28 fichas del dominó doble-6:</p>
                <div className="flex flex-wrap gap-2 justify-center">
                  {[6,5,4,3,2,1,0].map(n => (
                    <FichaDomino key={`demo-${n}`} ficha={{ id: `demo-${n}`, izquierda: n, derecha: n }} pequena={true} />
                  ))}
                </div>
              </div>
            </motion.section>

            {/* Reglas básicas */}
            <motion.section variants={itemVariants} className="glass rounded-2xl p-6 border border-white/5 hover:border-white/10 transition-colors">
              <h2 className="text-xl font-bold mb-4 text-pintin-gold flex items-center gap-2">
                <Target className="w-5 h-5" />
                Reglas Básicas
              </h2>
              <ul className="space-y-3 text-white/70">
                {[
                  'Se reparten 7 fichas a cada jugador al inicio de cada ronda.',
                  'Empieza el jugador con la ficha doble más alta (6|6, 5|5, etc.).',
                  'Si nadie tiene doble, empieza quien tenga la ficha con mayor suma.',
                  'Los turnos van en sentido horario.',
                  'Gana la ronda quien se quede sin fichas primero.',
                ].map((regla, i) => (
                  <motion.li 
                    key={i}
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.05 }}
                    className="flex items-start gap-3"
                  >
                    <span className="w-6 h-6 rounded-full bg-pintin-gold/20 text-pintin-gold flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{regla}</span>
                  </motion.li>
                ))}
              </ul>
            </motion.section>

            {/* Cómo jugar una ficha */}
            <motion.section variants={itemVariants} className="glass rounded-2xl p-6 border border-white/5 hover:border-white/10 transition-colors">
              <h2 className="text-xl font-bold mb-4 text-pintin-gold flex items-center gap-2">
                <Target className="w-5 h-5" />
                Cómo Jugar una Ficha
              </h2>
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="text-center p-4 bg-white/5 rounded-xl">
                  <p className="text-sm text-white/50 mb-3">Primera ficha</p>
                  <FichaDomino ficha={{ id: 'ej-1', izquierda: 6, derecha: 6 }} />
                  <p className="text-xs text-white/40 mt-2">Cualquier ficha es válida</p>
                </div>
                <div className="text-center p-4 bg-white/5 rounded-xl">
                  <p className="text-sm text-white/50 mb-3">Por la derecha</p>
                  <div className="flex items-center justify-center gap-1">
                    <FichaDomino ficha={{ id: 'ej-2a', izquierda: 6, derecha: 6 }} horizontal={true} pequena={true} />
                    <span className="text-pintin-gold">→</span>
                    <FichaDomino ficha={{ id: 'ej-2b', izquierda: 6, derecha: 4 }} horizontal={true} pequena={true} />
                  </div>
                  <p className="text-xs text-white/40 mt-2">El 6 coincide con el extremo</p>
                </div>
                <div className="text-center p-4 bg-white/5 rounded-xl">
                  <p className="text-sm text-white/50 mb-3">Volteada</p>
                  <div className="flex items-center justify-center gap-1">
                    <FichaDomino ficha={{ id: 'ej-3a', izquierda: 6, derecha: 4 }} horizontal={true} pequena={true} />
                    <span className="text-pintin-gold">→</span>
                    <FichaDomino ficha={{ id: 'ej-3b', izquierda: 2, derecha: 4 }} horizontal={true} pequena={true} />
                  </div>
                  <p className="text-xs text-white/40 mt-2">Se voltea automáticamente</p>
                </div>
              </div>
            </motion.section>

            {/* Modos */}
            <motion.section variants={itemVariants} className="glass rounded-2xl p-6 border border-white/5 hover:border-white/10 transition-colors">
              <h2 className="text-xl font-bold mb-4 text-pintin-gold flex items-center gap-2">
                <Crown className="w-5 h-5" />
                Modos de Juego
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {[
                  { icon: Crown, title: 'Pintintín', desc: 'Pago por paso, dominación y victoria. Doble premio por Capicúa.', color: 'text-pintin-gold' },
                  { icon: Users, title: 'Dominó Dominicano', desc: 'Juego en parejas hasta 200 puntos. Estrategia en equipo.', color: 'text-pintin-teal' },
                  { icon: Users, title: 'Individual', desc: 'Todos contra todos. Sin parejas, cada quien por su cuenta.', color: 'text-pintin-red' },
                  { icon: Shield, title: 'Trancado', desc: 'Cuando se tranca, gana el jugador con menos puntos en mano.', color: 'text-pintin-teal-light' },
                  { icon: Timer, title: 'Rápido', desc: 'Turnos con temporizador. Si se acaba el tiempo, pierdes el turno.', color: 'text-orange-400' },
                  { icon: Settings, title: 'Personalizado', desc: 'Tú eliges las reglas, pagos y configuraciones.', color: 'text-purple-400' },
                ].map((modo, i) => (
                  <motion.div 
                    key={modo.title}
                    whileHover={{ scale: 1.02, y: -2 }}
                    className="glass rounded-xl p-4 border border-white/5 hover:border-white/15 transition-all cursor-default"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <modo.icon className={`w-5 h-5 ${modo.color}`} />
                      <h3 className="font-semibold">{modo.title}</h3>
                    </div>
                    <p className="text-sm text-white/60">{modo.desc}</p>
                  </motion.div>
                ))}
              </div>
            </motion.section>

            {/* Términos */}
            <motion.section variants={itemVariants} className="glass rounded-2xl p-6 border border-white/5 hover:border-white/10 transition-colors">
              <h2 className="text-xl font-bold mb-4 text-pintin-gold flex items-center gap-2">
                <Star className="w-5 h-5" />
                Términos Dominicanos
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {[
                  { term: 'Paso', def: 'Cuando no puedes jugar ninguna ficha.' },
                  { term: 'Dominación', def: 'Cuando todos los jugadores pasan consecutivamente.' },
                  { term: 'Capicúa', def: 'Ganar cuando los extremos de la mesa tienen el mismo número.' },
                  { term: 'Tranca', def: 'Cuando nadie puede jugar y no hay ganador.' },
                  { term: 'Te tengo', def: 'Expresión cuando sabes que el otro no puede jugar.' },
                  { term: 'Dale', def: '¡Vamos, apúrate, juega!' },
                ].map((item, i) => (
                  <motion.div 
                    key={item.term}
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.05 }}
                    className="flex items-start gap-3 p-3 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                  >
                    <span className="font-semibold text-pintin-gold whitespace-nowrap">{item.term}:</span>
                    <span className="text-white/70">{item.def}</span>
                  </motion.div>
                ))}
              </div>
            </motion.section>

            {/* Sistema de puntos */}
            <motion.section variants={itemVariants} className="glass rounded-2xl p-6 border border-white/5 hover:border-white/10 transition-colors">
              <h2 className="text-xl font-bold mb-4 text-pintin-gold flex items-center gap-2">
                <Target className="w-5 h-5" />
                Sistema de Puntos
              </h2>
              <p className="text-white/70 mb-4">
                Cada jugador comienza con 1,000 puntos. Los puntos se usan para las apuestas en las mesas.
              </p>
              <div className="grid sm:grid-cols-2 gap-3">
                {[
                  { label: 'Pago por paso', desc: 'Según configuración de la mesa' },
                  { label: 'Ganancia por dominación', desc: 'Premio acumulado' },
                  { label: 'Premio por victoria', desc: 'Apuesta base de la mesa' },
                  { label: 'Capicúa', desc: '¡Doble premio!' },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-white/5">
                    <span className="w-8 h-8 rounded-full bg-pintin-gold/20 text-pintin-gold flex items-center justify-center text-sm font-bold">
                      {i + 1}
                    </span>
                    <div>
                      <div className="font-medium text-sm">{item.label}</div>
                      <div className="text-xs text-white/50">{item.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.section>

            {/* CTA */}
            <motion.section variants={itemVariants} className="text-center py-8">
              <p className="text-white/60 mb-4">¿Listo para poner a prueba lo aprendido?</p>
              <Link href="/sala/nueva" className="btn-primary btn-ripple text-lg px-8 py-4 inline-flex items-center gap-2">
                <Crown className="w-5 h-5" />
                Crear Mi Primera Mesa
              </Link>
            </motion.section>
          </div>
        </motion.div>
      </div>
    </main>
  );
}

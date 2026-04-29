'use client';

import { motion } from 'framer-motion';
import {
  Crown, Users, User, Shield, Timer, Settings,
  LayoutGrid, Globe, Target, Heart, Star, Grid3X3
} from 'lucide-react';
import { ModoJuego } from '@/types';

interface ModoInfo {
  id: ModoJuego;
  nombre: string;
  descripcion: string;
  icon: React.ElementType;
  color: string;
  jugadores: string;
}

const modos: ModoInfo[] = [
  {
    id: 'pintintin',
    nombre: 'Pintint\u00EDn',
    descripcion: 'El cl\u00E1sico dominicano. Pago por paso, dominaci\u00F3n y capic\u00FAa con doble premio. \u00A1El m\u00E1s popular!',
    icon: Crown,
    color: 'from-pintin-gold to-pintin-gold-light',
    jugadores: '2-4',
  },
  {
    id: 'dominicano',
    nombre: 'Domin\u00F3 Dominicano',
    descripcion: 'Juego en parejas hasta 200 puntos. El verdadero domin\u00F3 de mesa con estrategia en equipo.',
    icon: Users,
    color: 'from-blue-500 to-blue-400',
    jugadores: '4',
  },
  {
    id: 'individual',
    nombre: 'Individual',
    descripcion: 'Todos contra todos. Sin parejas, sin piedad. Cada quien por su cuenta.',
    icon: User,
    color: 'from-pintin-red to-red-400',
    jugadores: '2-4',
  },
  {
    id: 'trancado',
    nombre: 'Modo Trancado',
    descripcion: 'Gana el de menos puntos cuando se tranca. Estrategia defensiva pura.',
    icon: Shield,
    color: 'from-green-500 to-green-400',
    jugadores: '2-4',
  },
  {
    id: 'rapido',
    nombre: 'Modo R\u00E1pido',
    descripcion: 'Turnos con temporizador. Piensa r\u00E1pido o pierdes. Para los que no tienen paciencia.',
    icon: Timer,
    color: 'from-orange-500 to-orange-400',
    jugadores: '2-4',
  },
  {
    id: 'personalizado',
    nombre: 'Personalizado',
    descripcion: 'T\u00FA pones las reglas. Configura pagos, puntos y todo a tu gusto.',
    icon: Settings,
    color: 'from-purple-500 to-purple-400',
    jugadores: '2-4',
  },
  // Nuevos modos de domin\u00F3
  {
    id: 'domino77',
    nombre: 'Domin\u00F3 7+7',
    descripcion: 'Manejas tus 7 fichas y las 7 de enfrente. Doble estrategia, doble diversi\u00F3n.',
    icon: LayoutGrid,
    color: 'from-indigo-500 to-indigo-400',
    jugadores: '2',
  },
  {
    id: 'dominocubano',
    nombre: 'Domin\u00F3 Cubano',
    descripcion: 'Por parejas con domin\u00F3 doble 9. \u00A1El cl\u00E1sico de Cuba con m\u00E1s fichas y m\u00E1s emoci\u00F3n!',
    icon: Globe,
    color: 'from-cyan-500 to-cyan-400',
    jugadores: '4',
  },
  {
    id: 'dominocubano2',
    nombre: 'Cubano Mano a Mano',
    descripcion: 'Domin\u00F3 Cubano para 2 jugadores. Cara a cara con doble 9.',
    icon: User,
    color: 'from-teal-500 to-teal-400',
    jugadores: '2',
  },
  {
    id: 'domino2',
    nombre: 'Domin\u00F3 para 2',
    descripcion: 'Cara a cara a 100 puntos. Duelo intenso uno contra uno.',
    icon: Target,
    color: 'from-rose-500 to-rose-400',
    jugadores: '2',
  },
  {
    id: 'domino3',
    nombre: 'Domin\u00F3 para 3',
    descripcion: '3 jugadores con 9 fichas. \u00A1Triangular y trepidante!',
    icon: Grid3X3,
    color: 'from-amber-500 to-amber-400',
    jugadores: '3',
  },
  {
    id: 'dominoparejas',
    nombre: 'Domin\u00F3 por Parejas',
    descripcion: 'Gana la pareja que llegue a 150 puntos. Cooperaci\u00F3n y t\u00E1ctica en equipo.',
    icon: Heart,
    color: 'from-pink-500 to-pink-400',
    jugadores: '4',
  },
  {
    id: 'dominovenezuela',
    nombre: 'Domin\u00F3 Venezolano',
    descripcion: 'Por parejas a 100 puntos. \u00A1El sabor venezolano en cada jugada!',
    icon: Star,
    color: 'from-yellow-500 to-yellow-400',
    jugadores: '4',
  },
];

export default function GameModes() {
  return (
    <section className="py-20 px-4">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <h2 className="text-4xl font-bold mb-4 font-display text-gradient">Modos de Juego</h2>
          <p className="text-white/60 max-w-2xl mx-auto">
            Elige tu estilo. Desde el cl\u00E1sico Pintint\u00EDn hasta el Domin\u00F3 Cubano y Venezolano.
            13 modos diferentes para que nunca te aburras.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {modos.map((modo, index) => (
            <motion.div
              key={modo.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.08 }}
              whileHover={{ scale: 1.03, y: -5 }}
              className="glass rounded-2xl p-6 border border-white/5 hover:border-pintin-gold/30 transition-all duration-300 cursor-pointer group hover:shadow-lg hover:shadow-pintin-gold/5"
            >
              <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${modo.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300`}>
                <modo.icon className="w-7 h-7 text-white group-hover:scale-110 transition-transform duration-300" />
              </div>
              
              <h3 className="text-xl font-bold mb-2">{modo.nombre}</h3>
              <p className="text-white/60 text-sm mb-4">{modo.descripcion}</p>
              
              <div className="flex items-center gap-2 text-xs text-white/40">
                <Users className="w-4 h-4" />
                <span>{modo.jugadores} jugadores</span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

'use client';

import { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Trophy, Users, Zap, Star, TrendingUp, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import FichaDomino from './FichaDomino';

interface HeroSectionProps {
  stats?: {
    jugadoresOnline: number;
    salasActivas: number;
    partidasJugando: number;
    partidasHoy: number;
  } | null;
  cargando?: boolean;
}

// Animated counter hook
function useAnimatedCounter(target: number, duration: number = 1500) {
  const [count, setCount] = useState(0);
  const countRef = useRef(0);
  const startTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (target === 0) {
      setCount(0);
      return;
    }

    startTimeRef.current = null;
    countRef.current = 0;

    const animate = (timestamp: number) => {
      if (!startTimeRef.current) startTimeRef.current = timestamp;
      const progress = Math.min((timestamp - startTimeRef.current) / duration, 1);
      
      // Ease out cubic
      const easeOut = 1 - Math.pow(1 - progress, 3);
      const current = Math.floor(easeOut * target);
      
      countRef.current = current;
      setCount(current);

      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);
  }, [target, duration]);

  return count;
}

export default function HeroSection({ stats, cargando }: HeroSectionProps) {
  const jugadoresAnim = useAnimatedCounter(stats?.jugadoresOnline ?? 0);
  const partidasAnim = useAnimatedCounter(stats?.partidasHoy ?? 0);
  const salasAnim = useAnimatedCounter(stats?.salasActivas ?? 0);

  const statsData = [
    {
      icon: Users,
      label: 'Jugadores Activos',
      value: cargando ? '...' : jugadoresAnim.toLocaleString(),
      realValue: stats?.jugadoresOnline ?? 0,
      color: 'text-pintin-teal',
      glowColor: 'shadow-pintin-teal/20',
    },
    {
      icon: Trophy,
      label: 'Partidas Hoy',
      value: cargando ? '...' : partidasAnim.toLocaleString(),
      realValue: stats?.partidasHoy ?? 0,
      color: 'text-pintin-gold',
      glowColor: 'shadow-pintin-gold/20',
    },
    {
      icon: Star,
      label: 'Mesas Abiertas',
      value: cargando ? '...' : salasAnim.toLocaleString(),
      realValue: stats?.salasActivas ?? 0,
      color: 'text-pintin-red',
      glowColor: 'shadow-pintin-red/20',
    },
    {
      icon: Zap,
      label: 'Modos de Juego',
      value: '13',
      realValue: 13,
      color: 'text-pintin-teal-light',
      glowColor: 'shadow-pintin-teal-light/20',
    },
  ];

  return (
    <section className="relative overflow-hidden pt-24 pb-16 noise-overlay">
      {/* Background Effects */}
      <div className="absolute inset-0 bg-gradient-gaming" />
      <div className="absolute inset-0 opacity-30">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-pintin-red/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-pintin-gold/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-pintin-teal/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }} />
      </div>

      {/* Floating Real Domino Pieces */}
      <motion.div
        animate={{ y: [-20, 20, -20], rotate: [0, 5, -5, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-20 left-10 opacity-30 hidden lg:block"
      >
        <FichaDomino ficha={{ id: 'hero-1', izquierda: 6, derecha: 6 }} horizontal={false} pequena={false} />
      </motion.div>

      <motion.div
        animate={{ y: [20, -20, 20], rotate: [0, -5, 5, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute bottom-32 right-10 opacity-30 hidden lg:block"
      >
        <FichaDomino ficha={{ id: 'hero-2', izquierda: 0, derecha: 0 }} horizontal={true} pequena={false} />
      </motion.div>

      <motion.div
        animate={{ y: [-15, 15, -15], rotate: [0, 8, -8, 0] }}
        transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-1/3 right-1/4 opacity-20 hidden xl:block"
      >
        <FichaDomino ficha={{ id: 'hero-3', izquierda: 3, derecha: 4 }} horizontal={true} pequena={true} />
      </motion.div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 text-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
            className="inline-flex items-center gap-2 glass px-4 py-2 rounded-full mb-6 border-pintin-gold/20"
          >
            <TrendingUp className="w-4 h-4 text-pintin-gold" />
            <span className="text-sm text-pintin-gold font-medium">¡La plataforma #1 de dominó en el Caribe!</span>
          </motion.div>

          <h1 className="text-5xl sm:text-7xl lg:text-8xl font-bold mb-6 font-display leading-tight">
            <span className="text-gradient">Pintintín</span>
            <br />
            <span className="text-white">Online</span>
          </h1>

          <p className="text-xl text-white/70 max-w-2xl mx-auto mb-8 font-light leading-relaxed">
            El dominó más duro del Caribe. Juega Pintintín, Dominó Dominicano,
            Cubano, Venezolano y 9 modos más con gente de verdad en tiempo real.
            ¡Dale que tú puedes!
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
            <Link href="/sala/nueva" className="btn-primary btn-ripple text-lg px-8 py-4 inline-flex items-center justify-center gap-2">
              <Zap className="w-5 h-5" />
              Crear Mesa
            </Link>
            <Link href="/salas" className="btn-secondary btn-ripple text-lg px-8 py-4 inline-flex items-center justify-center gap-2">
              <Users className="w-5 h-5" />
              Unirse a Mesa
            </Link>
          </div>
          {/* Scroll Indicator */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.2, duration: 0.8 }}
            className="mt-12 flex justify-center"
          >
            <motion.div
              animate={{ y: [0, 8, 0] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
              className="flex flex-col items-center gap-2 cursor-pointer"
              onClick={() => {
                window.scrollTo({ top: window.innerHeight * 0.8, behavior: 'smooth' });
              }}
            >
              <span className="text-xs text-white/30 uppercase tracking-widest">Scroll</span>
              <ChevronDown className="w-6 h-6 text-white/30" />
            </motion.div>
          </motion.div>
        </motion.div>

        {/* Stats with animated counters */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.8 }}
          className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto"
        >
          {statsData.map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ delay: 0.6 + index * 0.1, type: 'spring', stiffness: 200 }}
              whileHover={{ scale: 1.05, y: -5 }}
              className={`glass rounded-xl p-4 border border-white/5 hover:border-white/15 transition-all duration-300 hover:shadow-lg ${stat.glowColor}`}
            >
              <stat.icon className={`w-6 h-6 ${stat.color} mx-auto mb-2`} />
              <div className="text-2xl font-bold font-mono tracking-tight">{stat.value}</div>
              <div className="text-xs text-white/50 mt-1">{stat.label}</div>
              {stat.realValue > 0 && stat.label === 'Jugadores Activos' && (
                <div className="flex items-center justify-center gap-1 mt-1">
                  <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                  <span className="text-[10px] text-green-400">En línea</span>
                </div>
              )}
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

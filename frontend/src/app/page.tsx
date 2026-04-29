'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import HeroSection from '@/components/HeroSection';
import GameModes from '@/components/GameModes';
import LeaderboardMini from '@/components/LeaderboardMini';
import ScrollToTop from '@/components/ScrollToTop';
import { motion } from 'framer-motion';
import { Shield, Lock, Zap, Heart } from 'lucide-react';
import { getEnvUrl } from '@/lib/env';

interface Estadisticas {
  jugadoresOnline: number;
  salasActivas: number;
  partidasJugando: number;
  partidasHoy: number;
  topJugadores: Array<{
    nombre: string;
    saldo: number;
    avatar: string;
    partidas_ganadas: number;
  }>;
}

export default function Home() {
  const [stats, setStats] = useState<Estadisticas | null>(null);
  const [cargandoStats, setCargandoStats] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const API_URL = getEnvUrl('NEXT_PUBLIC_API_URL');
        const res = await fetch(`${API_URL}/api/estadisticas`);
        if (res.ok) {
          const data = await res.json();
          setStats(data);
        }
      } catch {
        // Silenciar errores
      } finally {
        setCargandoStats(false);
      }
    };

    fetchStats();
    // Refrescar cada 30 segundos
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <main className="min-h-screen bg-pintin-dark">
      <Navbar />
      <HeroSection
        stats={stats ? { jugadoresOnline: stats.jugadoresOnline, salasActivas: stats.salasActivas, partidasJugando: stats.partidasJugando, partidasHoy: stats.partidasHoy } : null}
        cargando={cargandoStats}
      />

      {/* Section Divider - Hero to GameModes */}
      <div className="relative h-24 overflow-hidden">
        <svg className="absolute bottom-0 w-full h-24 text-pintin-dark fill-current" viewBox="0 0 1440 96" preserveAspectRatio="none">
          <path d="M0,48 C240,96 480,0 720,48 C960,96 1200,0 1440,48 L1440,96 L0,96 Z" />
        </svg>
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-pintin-gold/30 to-transparent" />
      </div>

      <GameModes />

      {/* Section Divider - GameModes to Features */}
      <div className="relative h-24 overflow-hidden">
        <svg className="absolute top-0 w-full h-24 text-pintin-dark fill-current rotate-180" viewBox="0 0 1440 96" preserveAspectRatio="none">
          <path d="M0,48 C240,96 480,0 720,48 C960,96 1200,0 1440,48 L1440,96 L0,96 Z" />
        </svg>
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-pintin-gold/20 to-transparent" />
      </div>

      {/* Features Section */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-4xl font-bold mb-4 font-display text-gradient">¿Por qué Pintintín?</h2>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: Zap, title: 'Tiempo Real', desc: 'Juega sin lag con WebSocket. La experiencia más fluida.', bgColor: 'bg-pintin-gold/10', iconColor: 'text-pintin-gold' },
              { icon: Shield, title: 'Anti-Trampa', desc: 'El servidor valida todo. Nadie puede hacer trampas aquí.', bgColor: 'bg-green-500/10', iconColor: 'text-green-400' },
              { icon: Lock, title: 'Seguro', desc: 'Autenticación con Supabase. Tus datos protegidos.', bgColor: 'bg-blue-500/10', iconColor: 'text-blue-400' },
              { icon: Heart, title: '100% Gratis', desc: 'Juega todo el día sin pagar un peso. De verdad gratis.', bgColor: 'bg-pintin-red/10', iconColor: 'text-pintin-red' },
            ].map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                whileHover={{ scale: 1.05, y: -5 }}
                className="glass rounded-2xl p-6 text-center hover:shadow-lg hover:shadow-pintin-gold/5 transition-all duration-300 cursor-pointer"
              >
                <div className={`w-16 h-16 rounded-full ${feature.bgColor} flex items-center justify-center mx-auto mb-4`}>
                  <feature.icon className={`w-8 h-8 ${feature.iconColor}`} />
                </div>
                <h3 className="font-bold mb-2">{feature.title}</h3>
                <p className="text-sm text-white/60">{feature.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="max-w-3xl mx-auto glass-strong rounded-3xl p-12 text-center"
        >
          <h2 className="text-4xl font-bold mb-4 font-display">¿Listo para jugar?</h2>
          <p className="text-white/70 mb-8">
            Crea una mesa o únete a una existente. ¡Te tengo esperando!
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/sala/nueva" className="btn-primary text-lg px-8 py-4">
              Crear Mi Mesa
            </Link>
            <Link href="/salas" className="btn-secondary text-lg px-8 py-4">
              Ver Mesas Abiertas
            </Link>
          </div>
          {stats && stats.topJugadores && stats.topJugadores.length > 0 && (
            <LeaderboardMini jugadores={stats.topJugadores} />
          )}
        </motion.div>
      </section>

      <ScrollToTop />

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-white/10">
        <div className="max-w-6xl mx-auto text-center text-white/40 text-sm">
          <p>Pintintín Online RD. Hecho con <span className="text-pintin-red">amor</span> en República Dominicana.</p>
          <p className="mt-2">Juega responsablemente. Esta es una plataforma de entretenimiento.</p>
        </div>
      </footer>
    </main>
  );
}

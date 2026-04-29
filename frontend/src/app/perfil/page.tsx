'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, User, Trophy, Gamepad2, Crown, Star, Loader2, Zap } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { obtenerIniciales, obtenerColorAvatar, formatearSaldo } from '@/lib/utils';
import Navbar from '@/components/Navbar';

export default function Perfil() {
  const { usuario, cargando, recargar } = useAuth();
  const [estadisticas, setEstadisticas] = useState({
    partidasJugadas: 0,
    partidasGanadas: 0,
    dominaciones: 0,
    capicuas: 0,
    tasaVictoria: 0,
  });
  const [recargando, setRecargando] = useState(false);
  const [mensajeRecarga, setMensajeRecarga] = useState('');

  const handleRecargar = async (monto: number) => {
    setRecargando(true);
    setMensajeRecarga('');
    const { error } = await recargar(monto);
    if (error) {
      setMensajeRecarga(error.message);
    } else {
      setMensajeRecarga(`¡+${monto} puntos recargados!`);
    }
    setRecargando(false);
    setTimeout(() => setMensajeRecarga(''), 3000);
  };

  useEffect(() => {
    if (usuario) {
      const ganadas = usuario.partidas_ganadas || 0;
      const jugadas = usuario.partidas_jugadas || 1;
      setEstadisticas({
        partidasJugadas: jugadas,
        partidasGanadas: ganadas,
        dominaciones: usuario.dominaciones || 0,
        capicuas: usuario.capicuas || 0,
        tasaVictoria: Math.round((ganadas / jugadas) * 100),
      });
    }
  }, [usuario]);

  if (cargando) {
    return (
      <div className="min-h-screen bg-pintin-dark flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-pintin-gold animate-spin" />
      </div>
    );
  }

  if (!usuario) {
    return (
      <div className="min-h-screen bg-pintin-dark flex items-center justify-center">
        <div className="glass-strong rounded-2xl p-8 text-center">
          <h2 className="text-2xl font-bold mb-4">Necesitas entrar</h2>
          <Link href="/" className="btn-primary">Volver al inicio</Link>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-pintin-dark pt-20">
      <Navbar />
      
      <div className="max-w-4xl mx-auto px-4 py-8">
        <Link href="/" className="inline-flex items-center gap-2 text-white/60 hover:text-white mb-6">
          <ArrowLeft className="w-4 h-4" />
          Volver
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {/* Header del perfil */}
          <div className="glass-strong rounded-2xl p-8 mb-6">
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className={`w-24 h-24 rounded-full ${obtenerColorAvatar(usuario.id)} flex items-center justify-center text-3xl font-bold`}>
                {obtenerIniciales(usuario.nombre)}
              </div>
              <div className="text-center sm:text-left">
                <h1 className="text-3xl font-bold font-display">{usuario.nombre}</h1>
                <p className="text-white/60">{usuario.email}</p>
                <div className="mt-3 inline-flex items-center gap-2 glass px-4 py-2 rounded-full">
                  <Star className="w-5 h-5 text-pintin-gold" />
                  <span className="text-lg font-bold text-pintin-gold">
                    {formatearSaldo(usuario.saldo)}
                  </span>
                </div>

                {/* Botones de recarga */}
                <div className="mt-4">
                  <p className="text-xs text-white/50 mb-2">Recargar puntos:</p>
                  <div className="flex flex-wrap gap-2">
                    {[100, 500, 1000, 5000, 10000].map(monto => (
                      <button
                        key={monto}
                        onClick={() => handleRecargar(monto)}
                        disabled={recargando}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-pintin-gold/20 border border-pintin-gold/40 text-pintin-gold text-sm hover:bg-pintin-gold/30 transition-colors disabled:opacity-50"
                      >
                        <Zap className="w-3 h-3" />
                        +{monto}
                      </button>
                    ))}
                  </div>
                  {mensajeRecarga && (
                    <p className={`text-xs mt-2 ${mensajeRecarga.includes('Error') || mensajeRecarga.includes('No') ? 'text-pintin-red' : 'text-green-400'}`}>
                      {mensajeRecarga}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Estadísticas */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {[
              { icon: Gamepad2, label: 'Partidas Jugadas', value: estadisticas.partidasJugadas, color: 'text-blue-400' },
              { icon: Trophy, label: 'Victorias', value: estadisticas.partidasGanadas, color: 'text-pintin-gold' },
              { icon: Crown, label: 'Capicúas', value: estadisticas.capicuas, color: 'text-purple-400' },
              { icon: Star, label: 'Tasa de Victoria', value: `${estadisticas.tasaVictoria}%`, color: 'text-green-400' },
            ].map(stat => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.1 }}
                className="glass rounded-2xl p-6 text-center"
              >
                <stat.icon className={`w-8 h-8 ${stat.color} mx-auto mb-2`} />
                <div className="text-2xl font-bold">{stat.value}</div>
                <div className="text-xs text-white/50">{stat.label}</div>
              </motion.div>
            ))}
          </div>

          {/* Logros */}
          <div className="glass rounded-2xl p-6">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-pintin-gold" />
              Logros
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                { nombre: 'Primer Paso', desc: 'Juega tu primera partida', desbloqueado: estadisticas.partidasJugadas > 0 },
                { nombre: 'Primer Capicúa', desc: 'Gana con Capicúa', desbloqueado: estadisticas.capicuas > 0 },
                { nombre: 'Veterano', desc: 'Juega 10 partidas', desbloqueado: estadisticas.partidasJugadas >= 10 },
                { nombre: 'Campeón', desc: 'Gana 5 partidas', desbloqueado: estadisticas.partidasGanadas >= 5 },
                { nombre: 'Dominador', desc: 'Gana por dominación', desbloqueado: estadisticas.dominaciones > 0 },
                { nombre: 'Millonario', desc: 'Alcanza 5,000 puntos', desbloqueado: usuario.saldo >= 5000 },
              ].map(logro => (
                <div
                  key={logro.nombre}
                  className={`p-4 rounded-xl border ${
                    logro.desbloqueado
                      ? 'border-pintin-gold/50 bg-pintin-gold/5'
                      : 'border-white/5 bg-white/5 opacity-50'
                  }`}
                >
                  <div className="font-medium text-sm">{logro.nombre}</div>
                  <div className="text-xs text-white/50">{logro.desc}</div>
                  {logro.desbloqueado && (
                    <div className="text-xs text-pintin-gold mt-1">Desbloqueado</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </main>
  );
}

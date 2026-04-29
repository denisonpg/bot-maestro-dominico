'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowLeft, Users, Lock, Eye, RefreshCw, Search, Sparkles, Plus } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { useSocket } from '@/hooks/useSocket';
import { SalaInfo } from '@/types';
import Navbar from '@/components/Navbar';

export default function Salas() {
  const router = useRouter();
  const { usuario } = useAuth();
  const { obtenerSalas, unirseSala, conectado } = useSocket();
  const [salas, setSalas] = useState<SalaInfo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [uniendose, setUniendose] = useState<string | null>(null);

  const cargarSalas = async () => {
    setCargando(true);
    const data = await obtenerSalas();
    setSalas(data);
    setCargando(false);
  };

  useEffect(() => {
    cargarSalas();
    const interval = setInterval(cargarSalas, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleUnirse = (salaId: string) => {
    if (!usuario || uniendose) return;
    setUniendose(salaId);

    unirseSala({
      salaId,
      jugador: {
        id: usuario.id,
        socketId: '',
        nombre: usuario.nombre,
        avatar: usuario.avatar || '',
        saldo: usuario.saldo,
      },
    }, (res: any) => {
      setUniendose(null);
      if (res?.exito) {
        router.push(`/sala/${salaId}`);
      }
    });
  };

  const salasFiltradas = salas.filter(s =>
    s.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
    s.anfitrion.toLowerCase().includes(busqueda.toLowerCase())
  );

  return (
    <main className="min-h-screen bg-pintin-dark pt-20">
      <Navbar />
      
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <Link href="/" className="inline-flex items-center gap-2 text-white/60 hover:text-white">
            <ArrowLeft className="w-4 h-4" />
            Volver
          </Link>
          <button
            onClick={cargarSalas}
            className="glass p-2 rounded-lg hover:bg-white/10 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-3xl font-bold mb-2 font-display">Mesas Abiertas</h1>
          <p className="text-white/60 mb-6">Únete a una partida y demuestra quién manda.</p>

          <div className="relative mb-6">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
            <input
              type="text"
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              placeholder="Buscar mesa o anfitrión..."
              className="input-field w-full pl-10"
            />
          </div>

          {!conectado && (
            <div className="bg-yellow-500/20 border border-yellow-500/50 text-yellow-400 px-4 py-3 rounded-lg text-sm mb-6">
              <div className="flex items-center justify-between">
                <span>Conectando al servidor... (recarga con Ctrl+F5 si tarda)</span>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="ml-3 px-3 py-1 bg-yellow-500/30 hover:bg-yellow-500/50 rounded text-xs font-medium transition-colors"
                >
                  Reintentar
                </button>
              </div>
            </div>
          )}

          {cargando && salas.length === 0 ? (
            <div className="glass rounded-2xl p-12 text-center">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                className="w-8 h-8 border-2 border-pintin-gold border-t-transparent rounded-full mx-auto mb-4"
              />
              <p className="text-white/60">Buscando mesas abiertas...</p>
            </div>
          ) : salasFiltradas.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="glass rounded-2xl p-12 text-center border border-white/5"
            >
              {/* Animated SVG illustration */}
              <motion.div
                animate={{ y: [-5, 5, -5] }}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                className="mb-6"
              >
                <svg width="120" height="120" viewBox="0 0 120 120" fill="none" className="mx-auto">
                  <rect x="20" y="30" width="30" height="60" rx="4" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.2)" strokeWidth="2"/>
                  <rect x="25" y="35" width="20" height="25" rx="2" fill="rgba(255,255,255,0.05)"/>
                  <rect x="25" y="62" width="20" height="25" rx="2" fill="rgba(255,255,255,0.05)"/>
                  <circle cx="35" cy="47" r="3" fill="rgba(251,191,36,0.3)"/>
                  <circle cx="35" cy="75" r="3" fill="rgba(251,191,36,0.3)"/>
                  <rect x="70" y="30" width="30" height="60" rx="4" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.2)" strokeWidth="2"/>
                  <rect x="75" y="35" width="20" height="25" rx="2" fill="rgba(255,255,255,0.05)"/>
                  <rect x="75" y="62" width="20" height="25" rx="2" fill="rgba(255,255,255,0.05)"/>
                  <circle cx="85" cy="47" r="3" fill="rgba(251,191,36,0.3)"/>
                  <circle cx="85" cy="75" r="3" fill="rgba(251,191,36,0.3)"/>
                  <motion.circle 
                    cx="50" cy="20" r="4" 
                    fill="rgba(251,191,36,0.5)"
                    animate={{ opacity: [0.3, 0.8, 0.3] }}
                    transition={{ duration: 2, repeat: Infinity }}
                  />
                  <motion.circle 
                    cx="75" cy="15" r="3" 
                    fill="rgba(220,38,38,0.5)"
                    animate={{ opacity: [0.3, 0.8, 0.3] }}
                    transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
                  />
                </svg>
              </motion.div>
              
              <h3 className="text-2xl font-bold mb-2 font-display">¡Las mesas están esperando!</h3>
              <p className="text-white/60 mb-2 max-w-md mx-auto">
                No hay partidas abiertas en este momento. Sé el primero en crear una mesa y demuestra quién manda.
              </p>
              <div className="flex items-center justify-center gap-2 text-pintin-gold text-sm mb-6">
                <Sparkles className="w-4 h-4" />
                <span>¡Crea una mesa y invita a tus amigos!</span>
                <Sparkles className="w-4 h-4" />
              </div>
              <Link 
                href="/sala/nueva" 
                className="btn-primary btn-ripple inline-flex items-center gap-2 px-8 py-4 text-lg"
              >
                <Plus className="w-5 h-5" />
                Crear Mi Mesa
              </Link>
            </motion.div>
          ) : (
            <div className="space-y-3">
              {salasFiltradas.map((sala, index) => (
                <motion.div
                  key={sala.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="glass rounded-xl p-4 flex items-center justify-between hover:border-white/20 transition-all"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-pintin-red to-pintin-gold flex items-center justify-center shrink-0">
                      <span className="text-lg font-bold">
                        {sala.modo === 'pintintin' ? 'P' :
                         sala.modo === 'dominicano' ? 'D' :
                         sala.modo === 'individual' ? 'I' :
                         sala.modo === 'trancado' ? 'T' :
                         sala.modo === 'rapido' ? 'R' :
                         sala.modo === 'personalizado' ? 'S' :
                         sala.modo === 'domino77' ? '7' :
                         sala.modo === 'dominocubano' ? 'C' :
                         sala.modo === 'dominocubano2' ? 'C2' :
                         sala.modo === 'domino2' ? '2' :
                         sala.modo === 'domino3' ? '3' :
                         sala.modo === 'dominoparejas' ? 'Pj' :
                         sala.modo === 'dominovenezuela' ? 'V' :
                         (sala.modo as string)[0].toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{sala.nombre}</h3>
                        {sala.privada && <Lock className="w-3 h-3 text-pintin-red" />}
                      </div>
                      <div className="text-sm text-white/50">
                        por {sala.anfitrion} • {sala.modo}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="flex items-center gap-1 text-sm">
                        <Users className="w-4 h-4" />
                        <span>{sala.jugadores}/{sala.maxJugadores}</span>
                      </div>
                      <div className="text-xs text-white/40">
                        {sala.maxJugadores - sala.jugadores} cupos
                      </div>
                    </div>

                    {usuario ? (
                      <button
                        onClick={() => handleUnirse(sala.id)}
                        disabled={uniendose === sala.id || sala.jugadores >= sala.maxJugadores}
                        className="btn-primary px-4 py-2 text-sm disabled:opacity-50"
                      >
                        {uniendose === sala.id ? 'Uniendo...' : 'Unirse'}
                      </button>
                    ) : (
                      <span className="text-xs text-white/40">Entra para jugar</span>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </main>
  );
}

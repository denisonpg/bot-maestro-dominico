'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowLeft, Users, Timer, Lock, Eye, EyeOff, DollarSign, Bot } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { useSocket } from '@/hooks/useSocket';
import { ModoJuego, MetodoIA } from '@/types';
import Navbar from '@/components/Navbar';

const MODOS: { id: ModoJuego; nombre: string; descripcion: string; max: number }[] = [
  { id: 'pintintin', nombre: 'Pintintín', descripcion: 'Clásico dominicano con pagos', max: 4 },
  { id: 'dominicano', nombre: 'Dominó Dominicano', descripcion: 'Por parejas hasta 200 pts', max: 4 },
  { id: 'individual', nombre: 'Individual', descripcion: 'Todos contra todos', max: 4 },
  { id: 'trancado', nombre: 'Modo Trancado', descripcion: 'Gana el de menos puntos', max: 4 },
  { id: 'rapido', nombre: 'Modo Rápido', descripcion: 'Con temporizador', max: 4 },
  { id: 'personalizado', nombre: 'Personalizado', descripcion: 'Tú pones las reglas', max: 4 },
  { id: 'domino77', nombre: 'Dominó 7+7', descripcion: 'Manejas 7 fichas y las 7 de enfrente', max: 2 },
  { id: 'dominocubano', nombre: 'Dominó Cubano', descripcion: 'Por parejas con doble 9', max: 4 },
  { id: 'dominocubano2', nombre: 'Cubano Mano a Mano', descripcion: 'Cara a cara con doble 9', max: 2 },
  { id: 'domino2', nombre: 'Dominó para 2', descripcion: 'Duelo a 100 puntos', max: 2 },
  { id: 'domino3', nombre: 'Dominó para 3', descripcion: '3 jugadores con 9 fichas', max: 3 },
  { id: 'dominoparejas', nombre: 'Dominó por Parejas', descripcion: 'Parejas a 150 puntos', max: 4 },
  { id: 'dominovenezuela', nombre: 'Dominó Venezolano', descripcion: 'Por parejas a 100 pts', max: 4 },
];

export default function CrearSala() {
  const router = useRouter();
  const { usuario, cargando } = useAuth();
  const { crearSala, conectado } = useSocket();

  const [nombre, setNombre] = useState('');
  const [modo, setModo] = useState<ModoJuego>('pintintin');
  const [maxJugadores, setMaxJugadores] = useState(4);
  const [apuestaBase, setApuestaBase] = useState(10);
  const [tiempoTurno, setTiempoTurno] = useState(0);
  const [privada, setPrivada] = useState(false);
  const [permitirEspectadores, setPermitirEspectadores] = useState(true);
  const [modoPractica, setModoPractica] = useState(false);
  const [metodoIA, setMetodoIA] = useState<MetodoIA>('clasico');
  const [creando, setCreando] = useState(false);

  const handleCrear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usuario || creando) return;

    setCreando(true);
    const configuracion = {
      modo,
      maxJugadores: modoPractica ? 4 : maxJugadores,
      apuestaBase,
      tiempoTurno,
      privada: modoPractica ? true : privada,
      permitirEspectadores: modoPractica ? false : permitirEspectadores,
      reglasPersonalizadas: modo === 'personalizado' ? {
        pagoPaso: 5,
        pagoDominacion: 20,
        pagoVictoria: 50,
        pagoCapicua: 100,
        maximoPuntos: 3,
      } : undefined,
      metodoIA: modoPractica ? metodoIA : undefined,
    };

    crearSala({
      nombre: nombre || `Mesa de ${usuario.nombre}`,
      anfitrionId: usuario.id,
      anfitrionNombre: usuario.nombre,
      anfitrionAvatar: usuario.avatar || '',
      configuracion,
    }, (res: any) => {
      setCreando(false);
      if (res?.exito && res?.sala?.id) {
        router.push(`/sala/${res.sala.id}`);
      }
    });
  };

  if (cargando) {
    return (
      <div className="min-h-screen bg-pintin-dark flex items-center justify-center">
        <div className="text-pintin-gold animate-pulse">Cargando...</div>
      </div>
    );
  }

  if (!usuario) {
    return (
      <div className="min-h-screen bg-pintin-dark flex items-center justify-center">
        <div className="glass-strong rounded-2xl p-8 text-center">
          <h2 className="text-2xl font-bold mb-4">Necesitas entrar primero</h2>
          <p className="text-white/60 mb-4">Para crear una mesa debes iniciar sesión.</p>
          <Link href="/" className="btn-primary">Volver al inicio</Link>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-pintin-dark pt-20">
      <Navbar />
      
      <div className="max-w-2xl mx-auto px-4 py-8">
        <Link href="/" className="inline-flex items-center gap-2 text-white/60 hover:text-white mb-6">
          <ArrowLeft className="w-4 h-4" />
          Volver
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-strong rounded-2xl p-6 sm:p-8"
        >
          <h1 className="text-3xl font-bold mb-2 font-display">Crear Mesa</h1>
          <p className="text-white/60 mb-8">Configura tu partida al gusto.</p>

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

          <form onSubmit={handleCrear} className="space-y-6">
            <div>
              <label className="block text-sm font-medium mb-2">Nombre de la mesa</label>
              <input
                type="text"
                value={nombre}
                onChange={e => setNombre(e.target.value)}
                placeholder={`Mesa de ${usuario.nombre}`}
                className="input-field w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-3">Modo de juego</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {MODOS.map(m => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setModo(m.id);
                      setMaxJugadores(m.max);
                    }}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      modo === m.id
                        ? 'border-pintin-gold bg-pintin-gold/10'
                        : 'border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="text-sm font-medium">{m.nombre}</div>
                    <div className="text-xs text-white/50">{m.descripcion}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Jugadores</label>
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-white/40" />
                  <select
                    value={maxJugadores}
                    onChange={e => setMaxJugadores(Number(e.target.value))}
                    className="input-field flex-1"
                    disabled={['dominicano', 'dominocubano', 'dominoparejas', 'dominovenezuela', 'domino77', 'dominocubano2', 'domino2', 'domino3'].includes(modo)}
                  >
                    <option value={2}>2</option>
                    <option value={3}>3</option>
                    <option value={4}>4</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Apuesta base</label>
                <div className="flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-white/40" />
                  <input
                    type="number"
                    value={apuestaBase}
                    onChange={e => setApuestaBase(Number(e.target.value))}
                    min={1}
                    className="input-field flex-1"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                <Timer className="w-4 h-4 inline mr-1" />
                Tiempo por turno (segundos)
              </label>
              <input
                type="range"
                value={tiempoTurno}
                onChange={e => setTiempoTurno(Number(e.target.value))}
                min={0}
                max={120}
                step={10}
                className="w-full accent-pintin-gold"
              />
              <div className="text-xs text-white/50 mt-1">
                {tiempoTurno === 0 ? 'Sin límite' : `${tiempoTurno} segundos`}
              </div>
            </div>

            {/* Modo práctica */}
            <button
              type="button"
              onClick={() => {
                setModoPractica(!modoPractica);
                if (!modoPractica) {
                  setMaxJugadores(4);
                }
              }}
              className={`w-full flex items-center gap-3 p-4 rounded-xl border transition-all ${
                modoPractica
                  ? 'border-blue-400 bg-blue-400/10'
                  : 'border-white/10 hover:border-white/20'
              }`}
            >
              <Bot className={`w-5 h-5 ${modoPractica ? 'text-blue-400' : 'text-white/40'}`} />
              <div className="text-left">
                <div className="text-sm font-medium">Modo Práctica</div>
                <div className="text-xs text-white/50">
                  {modoPractica ? 'Juega contra 3 bots' : 'Jugar contra otras personas'}
                </div>
              </div>
            </button>

            {/* Selector de método de IA (solo en modo práctica) */}
            {modoPractica && (
              <div className="space-y-3">
                <label className="block text-sm font-medium">Inteligencia de los bots</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setMetodoIA('clasico')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      metodoIA === 'clasico'
                        ? 'border-pintin-gold bg-pintin-gold/10'
                        : 'border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="text-sm font-medium">Clásico</div>
                    <div className="text-xs text-white/50">Heurísticas predefinidas</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMetodoIA('probabilistico')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      metodoIA === 'probabilistico'
                        ? 'border-purple-400 bg-purple-400/10'
                        : 'border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="text-sm font-medium">Probabilístico</div>
                    <div className="text-xs text-white/50">Inferencia bayesiana por ficha</div>
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-4">
              <button
                type="button"
                onClick={() => setPrivada(!privada)}
                disabled={modoPractica}
                className={`flex items-center gap-2 p-3 rounded-xl border transition-all ${
                  privada ? 'border-pintin-red bg-pintin-red/10' : 'border-white/10'
                } ${modoPractica ? 'opacity-50' : ''}`}
              >
                {privada ? <Lock className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                <span className="text-sm">{privada ? 'Privada' : 'Pública'}</span>
              </button>

              <button
                type="button"
                onClick={() => setPermitirEspectadores(!permitirEspectadores)}
                disabled={modoPractica}
                className={`flex items-center gap-2 p-3 rounded-xl border transition-all ${
                  permitirEspectadores ? 'border-pintin-gold bg-pintin-gold/10' : 'border-white/10'
                } ${modoPractica ? 'opacity-50' : ''}`}
              >
                {permitirEspectadores ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                <span className="text-sm">Espectadores {permitirEspectadores ? 'Sí' : 'No'}</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={creando || !conectado}
              className="btn-primary w-full text-lg py-4 disabled:opacity-50"
            >
              {creando ? 'Creando mesa...' : '¡Crear Mesa!'}
            </button>
          </form>
        </motion.div>
      </div>
    </main>
  );
}

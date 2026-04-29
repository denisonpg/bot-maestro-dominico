'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Users, Play, Check, Loader2, Crown, Eye, Bot, Plus } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { useSocket } from '@/hooks/useSocket';
import Navbar from '@/components/Navbar';
import MesaJuego from '@/components/MesaJuego';
import ChatSala from '@/components/ChatSala';

export default function SalaJuego() {
  const params = useParams();
  const router = useRouter();
  const salaId = params.id as string;
  const { usuario, cargando } = useAuth();
  const { 
    conectado, 
    latencia,
    estado, 
    mensajes, 
    evento, 
    detallesEvento,
    takeoverBot,
    unirseSala, 
    marcarListo, 
    iniciarPartida, 
    jugarFicha, 
    pasarTurno, 
    enviarMensaje,
    agregarBots,
    salirSala
  } = useSocket();

  const [unido, setUnido] = useState(false);
  const [error, setError] = useState('');
  const [esEspectador, setEsEspectador] = useState(false);
  const [intentosUnion, setIntentosUnion] = useState(0);

  useEffect(() => {
    if (!usuario || !salaId || !conectado || unido || intentosUnion >= 3) return;

    unirseSala({
      salaId,
      jugador: {
        id: usuario.id,
        socketId: '',
        nombre: usuario.nombre,
        avatar: usuario.avatar || '',
        saldo: usuario.saldo,
      },
      esEspectador: false,
    }, (res: unknown) => {
      const response = res as { exito?: boolean; error?: string } | undefined;
      if (response?.exito) {
        setUnido(true);
        setEsEspectador(false);
        setError('');
      } else if (response?.error?.includes('espectador')) {
        unirseSala({
          salaId,
          jugador: {
            id: usuario.id,
            socketId: '',
            nombre: usuario.nombre,
            avatar: usuario.avatar || '',
            saldo: usuario.saldo,
          },
          esEspectador: true,
        }, (res2: unknown) => {
          const response2 = res2 as { exito?: boolean; error?: string } | undefined;
          if (response2?.exito) {
            setUnido(true);
            setEsEspectador(true);
            setError('');
          } else {
            setError(response2?.error || 'No se pudo unir a la sala');
          }
        });
      } else {
        setError(response?.error || 'No se pudo unir a la sala');
        setIntentosUnion(prev => prev + 1);
      }
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario, salaId, conectado]);

  // Notificar salida al servidor al desmontar
  useEffect(() => {
    return () => {
      if (usuario && unido) {
        salirSala({ salaId, jugadorId: usuario.id });
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario, unido, salaId]);

  // Confirmación al salir durante partida activa
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (estado?.estado === 'jugando') {
        e.preventDefault();
        e.returnValue = 'La partida está en curso. ¿Seguro que quieres salir?';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [estado?.estado]);

  const miJugador = estado?.jugadores?.find(j => j.id === usuario?.id);

  const handleListo = () => {
    if (!usuario || !estado) return;
    marcarListo({ salaId, jugadorId: usuario.id });
  };

  const handleIniciar = () => {
    if (!usuario || !estado) return;
    iniciarPartida({ salaId });
  };

  const handleAgregarBot = () => {
    if (!usuario || !estado) return;
    agregarBots({ salaId, cantidad: 1 });
  };

  const handleJugarFicha = (fichaId: string, extremo: 'izquierda' | 'derecha') => {
    if (!usuario) return;
    jugarFicha({ salaId, jugadorId: usuario.id, fichaId, extremo });
  };

  const handlePasar = () => {
    if (!usuario) return;
    pasarTurno({ salaId, jugadorId: usuario.id });
  };

  const handleEnviarMensaje = (mensaje: string, tipo: 'texto' | 'rapido' = 'texto') => {
    if (!usuario) return;
    enviarMensaje({ salaId, jugadorId: usuario.id, nombre: usuario.nombre, mensaje, tipo });
  };

  const handleSalir = useCallback(() => {
    if (estado?.estado === 'jugando') {
      const confirmar = window.confirm('La partida está en curso. ¿Seguro que quieres abandonar la mesa?');
      if (!confirmar) return;
    }
    if (usuario) {
      salirSala({ salaId, jugadorId: usuario.id });
    }
    router.push('/salas');
  }, [estado?.estado, usuario, salaId, router, salirSala]);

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
    <main className="min-h-screen bg-pintin-dark pt-16">
      <Navbar />
      
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between mb-4">
          <button 
            onClick={handleSalir}
            className="inline-flex items-center gap-2 text-white/60 hover:text-white text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Salir
          </button>
          
          {estado && (
            <div className="flex items-center gap-3">
              <div className="glass px-3 py-1 rounded-full text-xs flex items-center gap-1">
                <Users className="w-3 h-3" />
                {estado.jugadores.filter(j => !j.esEspectador).length} jugadores
              </div>
              <div className="glass px-3 py-1 rounded-full text-xs">
                {estado.estado === 'esperando' ? 'En espera' : 
                 estado.estado === 'jugando' ? 'Jugando' : 'Terminada'}
              </div>
              {esEspectador && (
                <div className="glass px-3 py-1 rounded-full text-xs text-pintin-gold flex items-center gap-1">
                  <Eye className="w-3 h-3" />
                  Espectador
                </div>
              )}
              <div className="flex items-center gap-2 glass px-3 py-1 rounded-full">
                <span className={`h-2 w-2 rounded-full ${
                  !conectado ? 'bg-red-500' : latencia < 100 ? 'bg-green-500' : latencia < 300 ? 'bg-yellow-500' : 'bg-red-500'
                }`} />
                <span className="text-xs text-gray-400">{conectado ? `${latencia}ms` : 'Desconectado'}</span>
              </div>
            </div>
          )}
        </div>

        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-pintin-red/20 border border-pintin-red/50 text-pintin-red px-4 py-2 rounded-lg text-sm mb-4"
          >
            {error}
          </motion.div>
        )}

        {/* Notificación de takeover bot */}
        <AnimatePresence>
          {takeoverBot && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-blue-600 text-white px-4 py-2 rounded-lg shadow-lg flex items-center gap-2"
            >
              <Bot className="w-4 h-4" />
              <span className="text-sm font-medium">{takeoverBot.nombre} está jugando como bot</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Eventos especiales */}
        <AnimatePresence>
          {evento && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
            >
              <div className={`text-4xl md:text-6xl font-bold text-center ${
                evento === 'capicua' ? 'text-pintin-gold' :
                evento === 'partida-ganada' ? 'text-pintin-gold' :
                evento === 'tranca' ? 'text-orange-400' :
                'text-white'
              }`}>
                {evento === 'capicua' && (
                  <><Crown className="w-16 h-16 mx-auto mb-4" /> ¡CAPICÚA!</>
                )}
                {evento === 'partida-ganada' && '¡PARTIDA GANADA!'}
                {evento === 'ronda-ganada' && '¡RONDA GANADA!'}
                {evento === 'dominacion' && '¡DOMINACIÓN!'}
                {evento === 'tranca' && '¡SE TRANCA!'}
                {evento === 'partida-iniciada' && '¡DALE!'}
                {detallesEvento && typeof (detallesEvento as Record<string, unknown>).mensaje === 'string' && (
                  <div className="text-xl mt-2">{(detallesEvento as Record<string, string>).mensaje}</div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {estado && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            {/* Área de juego */}
            <div className="lg:col-span-4 order-1">
              {estado.estado === 'esperando' ? (
                <div className="glass-strong rounded-2xl p-8 text-center min-h-[400px] flex flex-col items-center justify-center">
                  <h2 className="text-2xl font-bold mb-6">Esperando jugadores</h2>
                  
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
                    {estado.jugadores.filter(j => !j.esEspectador).map(jugador => (
                      <div
                        key={jugador.id}
                        className={`glass rounded-xl p-4 text-center ${
                          jugador.listo ? 'border-pintin-gold/50' : ''
                        }`}
                      >
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-2 ${
                          jugador.esBot
                            ? 'bg-gradient-to-br from-blue-400 to-blue-600'
                            : 'bg-gradient-to-br from-pintin-gold to-pintin-red'
                        }`}>
                          {jugador.esBot ? (
                            <Bot className="w-6 h-6 text-white" />
                          ) : (
                            <span className="font-bold">{jugador.nombre.slice(0, 2).toUpperCase()}</span>
                          )}
                        </div>
                        <div className="text-sm font-medium truncate">{jugador.nombre}</div>
                        <div className="text-xs text-white/50">
                          {jugador.esBot ? (
                            <span className="text-blue-400">Bot</span>
                          ) : jugador.listo ? (
                            <span className="text-pintin-gold flex items-center justify-center gap-1">
                              <Check className="w-3 h-3" /> Listo
                            </span>
                          ) : (
                            'Esperando...'
                          )}
                        </div>
                      </div>
                    ))}
                    
                    {Array.from({ length: Math.max(0, 4 - estado.jugadores.filter(j => !j.esEspectador).length) }).map((_, i) => (
                      <div key={`empty-${i}`} className="glass rounded-xl p-4 text-center opacity-50 border-dashed border-2 border-white/10">
                        <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-2">
                          <Users className="w-6 h-6 text-white/20" />
                        </div>
                        <div className="text-sm text-white/30">Vacío</div>
                      </div>
                    ))}
                  </div>

                  {!esEspectador && (
                    <button
                      onClick={handleListo}
                      className={`px-8 py-3 rounded-xl font-semibold transition-all ${
                        miJugador?.listo
                          ? 'bg-pintin-gold text-pintin-dark'
                          : 'btn-primary'
                      }`}
                    >
                      {miJugador?.listo ? 'No estoy listo' : '¡Estoy listo!'}
                    </button>
                  )}

                  {/* Botón agregar bot (solo anfitrión en espera) */}
                  {estado.jugadores[0]?.id === usuario.id &&
                    estado.jugadores.filter(j => !j.esEspectador).length < 4 && (
                    <button
                      onClick={handleAgregarBot}
                      className="ml-4 px-6 py-3 rounded-xl font-semibold bg-blue-500/20 border border-blue-500/50 text-blue-400 hover:bg-blue-500/30 transition-all flex items-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      <Bot className="w-4 h-4" />
                      Agregar Bot
                    </button>
                  )}

                  {estado.jugadores[0]?.id === usuario.id && (
                    <button
                      onClick={handleIniciar}
                      disabled={estado.jugadores.filter(j => !j.esEspectador).some(j => !j.listo && !j.esBot)}
                      className="ml-4 btn-primary px-8 py-3 disabled:opacity-50"
                    >
                      <Play className="w-4 h-4 inline mr-2" />
                      Iniciar Partida
                    </button>
                  )}
                </div>
              ) : (
                <MesaJuego
                  estado={estado}
                  jugadorActualId={usuario.id}
                  onJugarFicha={handleJugarFicha}
                  onPasar={handlePasar}
                />
              )}
            </div>

            {/* Chat */}
            <div className="h-[280px] lg:h-auto order-2 lg:order-2">
              <ChatSala
                mensajes={mensajes}
                jugadorId={usuario.id}
                nombre={usuario.nombre}
                onEnviar={handleEnviarMensaje}
              />
            </div>
          </div>
        )}

        {!estado && unido && (
          <div className="text-center py-12 text-white/40">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
            Cargando estado de la sala...
          </div>
        )}
      </div>
    </main>
  );
}

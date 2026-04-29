'use client';

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Hand, Crown, ArrowLeft, ArrowRight, GripVertical, Volume2, VolumeX } from 'lucide-react';
import { EstadoMesa, Ficha, Jugador } from '@/types';
import FichaDomino from './FichaDomino';
import TableroDomino from './TableroDomino';
import { useSonidosJuego } from '@/hooks/useSonidosJuego';

// ============================================================
// TIMER DE TURNO
// ============================================================
function TimerTurno({ expiraEn, sonidosActivos }: { expiraEn: number | null; sonidosActivos: boolean }) {
  const [restante, setRestante] = useState<number>(0);
  const [totalTiempo, setTotalTiempo] = useState<number>(30);
  const beepRef = useRef<() => void>(() => {});

  // Web Audio API beep para modo critico
  useEffect(() => {
    let audioCtx: AudioContext | null = null;

    beepRef.current = () => {
      if (!sonidosActivos) return;
      try {
        if (!audioCtx || audioCtx.state === 'closed') {
          audioCtx = new AudioContext();
        }
        const oscillator = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        oscillator.connect(gain);
        gain.connect(audioCtx.destination);
        oscillator.type = 'square';
        oscillator.frequency.value = 880;
        gain.gain.value = 0.08;
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.08);
      } catch {
        // Silenciar errores de AudioContext
      }
    };

    return () => {
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close();
      }
    };
  }, [sonidosActivos]);

  useEffect(() => {
    if (!expiraEn) {
      setRestante(0);
      return;
    }

    let prevSeg = -1;

    const calcular = () => {
      const seg = Math.max(0, Math.ceil((expiraEn - Date.now()) / 1000));
      setRestante(seg);
      if (seg > 0 && seg > prevSeg && prevSeg === -1) {
        // Primera vez, establecer total
        setTotalTiempo(seg);
      }
      if (seg <= 5 && seg > 0 && seg !== prevSeg) {
        prevSeg = seg;
        beepRef.current();
      } else {
        prevSeg = seg;
      }
      return seg;
    };

    calcular();
    const interval = setInterval(calcular, 1000);
    return () => clearInterval(interval);
  }, [expiraEn]);

  if (!expiraEn || restante <= 0) return null;

  const porcentaje = Math.max(0, (restante / totalTiempo) * 100);
  const esCritico = restante <= 5;
  const esAdvertencia = restante <= 10;

  return (
    <div className="absolute bottom-0 left-0 right-0 z-40">
      <div className="flex items-center justify-between px-3 py-1">
        <span className={`text-xs font-bold ${esCritico ? 'text-red-400' : esAdvertencia ? 'text-orange-400' : 'text-white/60'}`}>
          {restante}s
        </span>
      </div>
      <div className="h-1.5 bg-black/30 w-full">
        <motion.div
          className={`h-full ${esCritico ? 'bg-red-500' : esAdvertencia ? 'bg-orange-500' : 'bg-green-500'}`}
          initial={{ width: '100%' }}
          animate={{ width: `${porcentaje}%` }}
          transition={{ duration: 1, ease: 'linear' }}
        />
      </div>
    </div>
  );
}

interface Props {
  estado: EstadoMesa;
  jugadorActualId: string;
  onJugarFicha: (fichaId: string, extremo: 'izquierda' | 'derecha') => void;
  onPasar: () => void;
}

// ============================================================
// ORDENAMIENTO DE FICHAS
// ============================================================
function ordenarFichas(fichas: Ficha[]): Ficha[] {
  return [...fichas].sort((a, b) => {
    const aDoble = a.izquierda === a.derecha;
    const bDoble = b.izquierda === b.derecha;
    const aSuma = a.izquierda + a.derecha;
    const bSuma = b.izquierda + b.derecha;

    // Dobles primero, de mayor a menor
    if (aDoble && !bDoble) return -1;
    if (!aDoble && bDoble) return 1;
    if (aDoble && bDoble) return b.izquierda - a.izquierda;

    // Luego por suma de valores (mayor primero)
    if (aSuma !== bSuma) return bSuma - aSuma;

    // Desempate por valor izquierdo
    return b.izquierda - a.izquierda;
  });
}

// ============================================================
// ZONA DE DROP PARA EXTREMOS
// ============================================================
function ZonaDrop({
  lado,
  valor,
  onDrop,
  activa,
}: {
  lado: 'izquierda' | 'derecha';
  valor: number | null;
  onDrop: () => void;
  activa: boolean;
}) {
  const [isOver, setIsOver] = useState(false);

  if (!activa || valor === null) return null;

  return (
    <motion.div
      className={`absolute ${lado === 'izquierda' ? 'left-2' : 'right-2'} top-1/2 -translate-y-1/2 z-40`}
      animate={isOver ? { scale: 1.2 } : { scale: 1 }}
      transition={{ type: 'spring', stiffness: 300 }}
    >
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsOver(true);
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsOver(false);
          onDrop();
        }}
        className={`
          flex flex-col items-center justify-center gap-1
          w-14 h-16 rounded-xl border-2 border-dashed
          transition-all duration-200
          ${isOver 
            ? 'border-pintin-gold bg-pintin-gold/20 scale-110' 
            : 'border-white/30 bg-white/5 hover:border-white/50 hover:bg-white/10'
          }
        `}
      >
        {lado === 'izquierda' ? (
          <ArrowLeft className="w-4 h-4 text-white/60" />
        ) : (
          <ArrowRight className="w-4 h-4 text-white/60" />
        )}
        <span className="text-sm font-bold text-white/80">{valor}</span>
        <span className="text-[8px] text-white/40 uppercase">Soltar</span>
      </div>
    </motion.div>
  );
}

// ============================================================
// AVATAR DE JUGADOR COMPACTO (estilo VIP Games)
// ============================================================
function JugadorCompacto({
  jugador,
  esTurno,
  posicion,
  esYo,
  puntos,
}: {
  jugador: Jugador;
  esTurno: boolean;
  posicion: 'arriba' | 'abajo' | 'izquierda' | 'derecha';
  esYo: boolean;
  puntos?: number;
}) {
  const avatarContent = (
    <div className="flex flex-col items-center gap-1">
      <motion.div
        className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shadow-lg
          ${jugador.esBot ? 'bg-blue-500' : 'bg-gradient-to-br from-pintin-gold to-pintin-red'}
          ${esTurno ? 'ring-2 ring-pintin-gold animate-pulse' : ''}`}
        animate={esTurno ? { scale: [1, 1.05, 1] } : {}}
        transition={{ duration: 1, repeat: esTurno ? Infinity : 0 }}
      >
        {jugador.nombre.slice(0, 2).toUpperCase()}
      </motion.div>
      <span className={`text-[10px] ${esYo ? 'text-pintin-gold font-bold' : 'text-white/70'}`}>
        {jugador.nombre}
      </span>
      {typeof puntos === 'number' && (
        <span className="text-[10px] bg-pintin-gold/20 text-pintin-gold px-1.5 py-0.5 rounded-full font-bold">
          {puntos} pts
        </span>
      )}
      <span className="text-[10px] bg-black/50 px-2 py-0.5 rounded-full text-pintin-gold">
        {jugador.fichas.length} fichas
      </span>
      {esTurno && (
        <span className="text-[9px] bg-pintin-gold text-pintin-dark px-1.5 py-0.5 rounded-full font-bold">
          {esYo ? 'TU TURNO' : 'Turno'}
        </span>
      )}
    </div>
  );

  // Posiciones absolutas dentro de la mesa
  const posClasses = {
    arriba: 'absolute top-3 left-1/2 -translate-x-1/2 z-20',
    abajo: 'absolute bottom-3 left-1/2 -translate-x-1/2 z-30',
    izquierda: 'absolute left-3 top-1/2 -translate-y-1/2 z-20',
    derecha: 'absolute right-3 top-1/2 -translate-y-1/2 z-20',
  };

  // Para los laterales, rotar el texto para que sea vertical
  if (posicion === 'izquierda' || posicion === 'derecha') {
    return (
      <div className={posClasses[posicion]}>
        <div className="flex flex-col items-center gap-1">
          <motion.div
            className={`w-9 h-9 rounded-full flex items-center justify-center text-[10px] font-bold shadow-lg
              ${jugador.esBot ? 'bg-blue-500' : 'bg-gradient-to-br from-pintin-gold to-pintin-red'}
              ${esTurno ? 'ring-2 ring-pintin-gold animate-pulse' : ''}`}
            animate={esTurno ? { scale: [1, 1.05, 1] } : {}}
            transition={{ duration: 1, repeat: esTurno ? Infinity : 0 }}
          >
            {jugador.nombre.slice(0, 2).toUpperCase()}
          </motion.div>
          <span
            className={`text-[9px] ${esYo ? 'text-pintin-gold font-bold' : 'text-white/60'}`}
            style={{
              writingMode: 'vertical-rl',
              textOrientation: 'mixed',
            }}
          >
            {jugador.nombre}
          </span>
          {typeof puntos === 'number' && (
            <span className="text-[9px] bg-pintin-gold/20 text-pintin-gold px-1 py-0.5 rounded-full font-bold">
              {puntos}
            </span>
          )}
          <span className="text-[9px] bg-black/50 px-1.5 py-0.5 rounded-full text-pintin-gold">
            {jugador.fichas.length}
          </span>
          {esTurno && (
            <span className="text-[8px] bg-pintin-gold text-pintin-dark px-1 py-0.5 rounded-full font-bold">
              ●
            </span>
          )}
        </div>
      </div>
    );
  }

  return <div className={posClasses[posicion]}>{avatarContent}</div>;
}

export default function MesaJuego({ estado, jugadorActualId, onJugarFicha, onPasar }: Props) {
  const [fichaArrastrada, setFichaArrastrada] = useState<string | null>(null);
  const [fichaSeleccionada, setFichaSeleccionada] = useState<string | null>(null);
  const [sonidosActivos, setSonidosActivos] = useState(true);

  const sonidos = useSonidosJuego();

  // Efectos de sonido para eventos del juego
  useEffect(() => {
    if (estado.esCapicua) {
      playSound(sonidos.sonidoVictoria);
    }
  }, [estado.esCapicua]);

  useEffect(() => {
    if (estado.esTranca) {
      playSound(sonidos.sonidoTranque);
    }
  }, [estado.esTranca]);

  const miJugador = estado.jugadores.find(j => j.id === jugadorActualId);
  const esMiTurno = estado.turnoActual === jugadorActualId && estado.estado === 'jugando';
  const jugadoresActivos = estado.jugadores.filter(j => !j.esEspectador);

  // Ordenar fichas de la mano
  const fichasOrdenadas = useMemo(() => {
    if (!miJugador) return [];
    return ordenarFichas(miJugador.fichas);
  }, [miJugador?.fichas]);

  // Verificar si una ficha puede jugarse en un extremo
  const puedeJugarEnExtremo = useCallback((ficha: Ficha, extremo: 'izquierda' | 'derecha'): boolean => {
    const extValor = extremo === 'izquierda' ? estado.extremoIzquierdo : estado.extremoDerecho;
    if (extValor === null) return true;
    return ficha.izquierda === extValor || ficha.derecha === extValor;
  }, [estado.extremoIzquierdo, estado.extremoDerecho]);

  const handleDragStart = (fichaId: string) => {
    setFichaArrastrada(fichaId);
  };

  const playSound = (fn: () => void) => {
    if (sonidosActivos) fn();
  };

  const handleDrop = (extremo: 'izquierda' | 'derecha') => {
    if (fichaArrastrada && esMiTurno) {
      playSound(sonidos.sonidoColocarFicha);
      onJugarFicha(fichaArrastrada, extremo);
      setFichaArrastrada(null);
    }
  };

  const handleFichaClick = (ficha: Ficha) => {
    if (!esMiTurno) return;

    if (estado.fichasJugadas.length === 0) {
      // Primera ficha, jugar directamente
      onJugarFicha(ficha.id, 'izquierda');
      return;
    }

    if (fichaSeleccionada === ficha.id) {
      setFichaSeleccionada(null);
    } else {
      setFichaSeleccionada(ficha.id);
    }
  };

  const handleJugarSeleccionada = (extremo: 'izquierda' | 'derecha') => {
    if (fichaSeleccionada) {
      playSound(sonidos.sonidoColocarFicha);
      onJugarFicha(fichaSeleccionada, extremo);
      setFichaSeleccionada(null);
    }
  };

  const handlePasar = () => {
    playSound(sonidos.sonidoBoude);
    onPasar();
  };

  // Calcular posiciones de jugadores
  const getJugadorPosicion = (jugador: Jugador): 'arriba' | 'abajo' | 'izquierda' | 'derecha' => {
    const index = jugadoresActivos.findIndex(j => j.id === jugador.id);
    const miIndex = jugadoresActivos.findIndex(j => j.id === jugadorActualId);
    const rotado = (index - miIndex + jugadoresActivos.length) % jugadoresActivos.length;
    const posiciones: ('arriba' | 'abajo' | 'izquierda' | 'derecha')[] = ['abajo', 'arriba', 'izquierda', 'derecha'];
    return posiciones[rotado % 4];
  };

  const jugadorArriba = jugadoresActivos.find(j => getJugadorPosicion(j) === 'arriba');
  const jugadorIzquierda = jugadoresActivos.find(j => getJugadorPosicion(j) === 'izquierda');
  const jugadorDerecha = jugadoresActivos.find(j => getJugadorPosicion(j) === 'derecha');

  return (
    <div className="relative w-full flex items-center justify-center py-4">
      {/* Mesa cuadrada */}
      <div
        className="relative mesa-fieltro rounded-2xl overflow-hidden"
        style={{ width: 'min(90vw, calc(100vh - 280px))', height: 'min(90vw, calc(100vh - 280px))' }}
      >
        {/* Marcador en esquina superior izquierda */}
        <div className="absolute top-3 left-3 z-30">
          <div className="bg-black/40 rounded-lg px-3 py-2 text-xs">
            <div className="text-white/70 font-bold">PINTINTIN</div>
            <div className="text-white/50">Ronda {estado.ronda}</div>
            <div className="flex justify-between gap-4 mt-1">
              {jugadoresActivos.map(j => (
                <div key={j.id} className="text-white/80">
                  <span className={j.id === jugadorActualId ? 'text-pintin-gold' : ''}>{j.nombre}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Boton de sonidos */}
        <button
          onClick={() => setSonidosActivos(!sonidosActivos)}
          className="absolute top-3 right-3 z-30 glass rounded-full p-2 hover:bg-white/10 transition-colors"
          title={sonidosActivos ? 'Silenciar sonidos' : 'Activar sonidos'}
        >
          {sonidosActivos ? (
            <Volume2 className="w-4 h-4 text-white/70" />
          ) : (
            <VolumeX className="w-4 h-4 text-white/40" />
          )}
        </button>

        {/* Jugador arriba (oponente) - COMPACTO */}
        {jugadorArriba && (
          <JugadorCompacto
            jugador={jugadorArriba}
            esTurno={estado.turnoActual === jugadorArriba.id}
            posicion="arriba"
            esYo={false}
          />
        )}

        {/* Jugador izquierda */}
        {jugadorIzquierda && (
          <JugadorCompacto
            jugador={jugadorIzquierda}
            esTurno={estado.turnoActual === jugadorIzquierda.id}
            posicion="izquierda"
            esYo={false}
          />
        )}

        {/* Jugador derecha */}
        {jugadorDerecha && (
          <JugadorCompacto
            jugador={jugadorDerecha}
            esTurno={estado.turnoActual === jugadorDerecha.id}
            posicion="derecha"
            esYo={false}
          />
        )}

        {/* Tablero de fichas jugadas - CENTRO */}
        <div className="absolute inset-0 flex items-center justify-center" style={{ padding: '60px 50px' }}>
          <TableroDomino
            fichas={estado.fichasJugadas}
            pequena={estado.fichasJugadas.length > 15}
            fichaRecienteId={estado.fichasJugadas.length > 0 ? estado.fichasJugadas[estado.fichasJugadas.length - 1].id : undefined}
          />
        </div>

        {/* Zonas de drop */}
        {esMiTurno && fichaArrastrada && estado.fichasJugadas.length > 0 && (
          <>
            <ZonaDrop
              lado="izquierda"
              valor={estado.extremoIzquierdo}
              onDrop={() => handleDrop('izquierda')}
              activa={true}
            />
            <ZonaDrop
              lado="derecha"
              valor={estado.extremoDerecho}
              onDrop={() => handleDrop('derecha')}
              activa={true}
            />
          </>
        )}

        {/* Extremos (info) */}
        {estado.fichasJugadas.length > 0 && !fichaArrastrada && (
          <>
            <div className="absolute left-16 top-1/2 -translate-y-1/2 glass px-2 py-1 rounded-full text-xs flex items-center gap-1">
              <ArrowLeft className="w-3 h-3" />
              <span className="font-bold text-pintin-gold">{estado.extremoIzquierdo}</span>
            </div>
            <div className="absolute right-16 top-1/2 -translate-y-1/2 glass px-2 py-1 rounded-full text-xs flex items-center gap-1">
              <span className="font-bold text-pintin-gold">{estado.extremoDerecho}</span>
              <ArrowRight className="w-3 h-3" />
            </div>
          </>
        )}

        {/* Jugador abajo (yo) con fichas - DENTRO de la mesa */}
        {miJugador && !miJugador.esEspectador && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30">
            <div className="flex items-end gap-3">
              {/* Avatar */}
              <div className="flex flex-col items-center shrink-0">
                <motion.div
                  className={`w-10 h-10 rounded-full bg-gradient-to-br from-pintin-gold to-pintin-red flex items-center justify-center text-xs font-bold shadow-lg
                    ${esMiTurno ? 'ring-2 ring-pintin-gold animate-pulse' : ''}`}
                  animate={esMiTurno ? { scale: [1, 1.05, 1] } : {}}
                  transition={{ duration: 1, repeat: esMiTurno ? Infinity : 0 }}
                >
                  {miJugador.nombre.slice(0, 2).toUpperCase()}
                </motion.div>
                <span className="text-[10px] text-white/70 mt-0.5">{miJugador.nombre}</span>
                {esMiTurno && (
                  <span className="text-[9px] bg-pintin-gold text-pintin-dark px-1.5 py-0.5 rounded-full font-bold mt-0.5">
                    TU TURNO
                  </span>
                )}
              </div>

              {/* Fichas alineadas horizontalmente */}
              <div className="flex gap-1 items-end pb-1 bg-black/20 rounded-xl px-4 py-2 backdrop-blur-sm">
                {fichasOrdenadas.map((ficha) => {
                  const puedeIzq = esMiTurno && puedeJugarEnExtremo(ficha, 'izquierda');
                  const puedeDer = esMiTurno && puedeJugarEnExtremo(ficha, 'derecha');
                  const puedeAlguno = puedeIzq || puedeDer;

                  return (
                    <div key={ficha.id} className="relative">
                      <FichaDomino
                        ficha={ficha}
                        seleccionable={esMiTurno && estado.fichasJugadas.length > 0}
                        seleccionada={fichaSeleccionada === ficha.id}
                        draggable={esMiTurno && puedeAlguno}
                        onClick={() => handleFichaClick(ficha)}
                        onDragStartNative={() => handleDragStart(ficha.id)}
                        onDragEndNative={() => setFichaArrastrada(null)}
                      />
                      {/* Indicador de jugable */}
                      {esMiTurno && puedeAlguno && (
                        <div className="absolute -top-2 left-1/2 -translate-x-1/2">
                          <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                        </div>
                      )}
                      {/* Indicador de arrastre */}
                      {esMiTurno && puedeAlguno && (
                        <div className="absolute -bottom-1 left-1/2 -translate-x-1/2">
                          <GripVertical className="w-3 h-3 text-white/30" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Botones de extremo (modo click) */}
            <AnimatePresence>
              {fichaSeleccionada && esMiTurno && estado.fichasJugadas.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="flex gap-2 mt-2 justify-center"
                >
                  {(() => {
                    const ficha = fichasOrdenadas.find(f => f.id === fichaSeleccionada);
                    if (!ficha) return null;
                    return (
                      <>
                        {puedeJugarEnExtremo(ficha, 'izquierda') && (
                          <button
                            onClick={() => handleJugarSeleccionada('izquierda')}
                            className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
                          >
                            <ArrowLeft className="w-3 h-3" />
                            Izquierda
                          </button>
                        )}
                        {puedeJugarEnExtremo(ficha, 'derecha') && (
                          <button
                            onClick={() => handleJugarSeleccionada('derecha')}
                            className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
                          >
                            Derecha
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </>
                    );
                  })()}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Boton pasar */}
            {esMiTurno && !fichaArrastrada && !fichaSeleccionada && (
              <div className="flex justify-center mt-2">
                <button
                  onClick={handlePasar}
                  className="text-xs text-white/50 hover:text-white transition-colors"
                >
                  No tengo ficha → Boudé
                </button>
              </div>
            )}

          </div>
        )}

        {/* Timer de turno - barra de progreso en la parte inferior de la mesa */}
        {estado.turnoExpiraEn && (
          <TimerTurno expiraEn={estado.turnoExpiraEn} sonidosActivos={sonidosActivos} />
        )}

        {/* Capicua/Tranca overlays */}
        <AnimatePresence>
          {estado.esCapicua && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50"
            >
              <div className="bg-pintin-gold text-pintin-dark px-8 py-4 rounded-2xl font-bold text-2xl shadow-2xl animate-bounce">
                <Crown className="w-8 h-8 inline mr-2" />
                !CAPICUA!
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {estado.esTranca && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50"
            >
              <div className="bg-red-600 text-white px-8 py-4 rounded-2xl font-bold text-2xl shadow-2xl animate-bounce">
                !TRANCA!
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

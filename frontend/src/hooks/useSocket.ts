'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { EstadoMesa, SalaInfo, MensajeChat } from '@/types';
import { getEnvUrl } from '@/lib/env';

const SOCKET_URL = (() => {
  const socketUrl = getEnvUrl('NEXT_PUBLIC_SOCKET_URL');
  // Si la URL del socket es localhost o esta vacia, usar la misma que la API
  if (!socketUrl || socketUrl.includes('localhost') || socketUrl.includes('127.0.0.1')) {
    return getEnvUrl('NEXT_PUBLIC_API_URL');
  }
  return socketUrl;
})();

export function useSocket() {
  const socketRef = useRef<Socket | null>(null);
  const [conectado, setConectado] = useState(false);
  const [latencia, setLatencia] = useState<number>(0);
  const [estado, setEstado] = useState<EstadoMesa | null>(null);
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [evento, setEvento] = useState<string | null>(null);
  const [detallesEvento, setDetallesEvento] = useState<Record<string, unknown> | null>(null);
  const [jugadoresDesconectados, setJugadoresDesconectados] = useState<string[]>([]);
  const [takeoverBot, setTakeoverBot] = useState<{ jugadorId: string; nombre: string } | null>(null);
  const salaInfoRef = useRef<{ salaId: string; jugadorId: string } | null>(null);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('✅ Conectado al servidor');
      setConectado(true);

      // Intentar reconexión automática si estábamos en una sala
      const info = salaInfoRef.current;
      if (info) {
        console.log('🔄 Intentando reconexión automática a sala:', info.salaId);
        socket.emit('reconectar', { jugadorId: info.jugadorId, salaId: info.salaId }, (res: unknown) => {
          const response = res as { exito?: boolean; error?: string } | undefined;
          if (response?.exito) {
            console.log('✅ Reconectado a la sala');
          } else {
            console.log('❌ No se pudo reconectar:', response?.error);
            salaInfoRef.current = null;
          }
        });
      }
    });

    socket.on('disconnect', (reason) => {
      console.log('❌ Desconectado del servidor:', reason);
      setConectado(false);
    });

    socket.on('estado-actualizado', (nuevoEstado: EstadoMesa) => {
      setEstado(nuevoEstado);
      if (nuevoEstado.mensajes) {
        setMensajes(nuevoEstado.mensajes);
      }
    });

    socket.on('nuevo-mensaje', (mensaje: MensajeChat) => {
      setMensajes(prev => [...prev, mensaje]);
    });

    socket.on('reconectado', (data: { mensaje: string }) => {
      console.log('🎉 Reconectado:', data.mensaje);
    });

    socket.on('jugador-desconectado', (data: { jugadorId: string; nombre: string }) => {
      console.log('⏸️ Jugador desconectado:', data.nombre);
      setJugadoresDesconectados(prev => [...prev, data.jugadorId]);
    });

    socket.on('jugador-reconectado', (data: { jugadorId: string; nombre: string }) => {
      console.log('▶️ Jugador reconectado:', data.nombre);
      setJugadoresDesconectados(prev => prev.filter(id => id !== data.jugadorId));
    });

    socket.on('jugador-takeover-bot', (data: { jugadorId: string; nombre: string }) => {
      console.log('🤖 Jugador convertido en bot:', data.nombre);
      setJugadoresDesconectados(prev => prev.filter(id => id !== data.jugadorId));
      setTakeoverBot(data);
      addTimeout(() => setTakeoverBot(null), 5000);
    });

    const addTimeout = (fn: () => void, delay: number) => {
      const t = setTimeout(fn, delay);
      timeoutsRef.current.push(t);
      return t;
    };

    socket.on('partida-iniciada', (data) => {
      setEvento('partida-iniciada');
      setDetallesEvento(data);
      addTimeout(() => setEvento(null), 3000);
    });

    socket.on('capicua', (data) => {
      setEvento('capicua');
      setDetallesEvento(data);
      addTimeout(() => setEvento(null), 4000);
    });

    socket.on('ronda-ganada', (data) => {
      setEvento('ronda-ganada');
      setDetallesEvento(data);
      addTimeout(() => setEvento(null), 3000);
    });

    socket.on('partida-ganada', (data) => {
      setEvento('partida-ganada');
      setDetallesEvento(data);
      addTimeout(() => setEvento(null), 5000);
    });

    socket.on('tranca', (data) => {
      setEvento('tranca');
      setDetallesEvento(data);
      addTimeout(() => setEvento(null), 3000);
    });

    socket.on('dominacion', (data) => {
      setEvento('dominacion');
      setDetallesEvento(data);
      addTimeout(() => setEvento(null), 4000);
    });

    // Ping cada 5 segundos para medir latencia
    const pingInterval = setInterval(() => {
      if (socketRef.current?.connected) {
        const startTime = Date.now();
        socketRef.current.emit('ping', startTime, (data: { serverTime: number; clientTime: number }) => {
          const endTime = Date.now();
          // Latencia = tiempo total de ida y vuelta / 2
          const latenciaCalculada = Math.round((endTime - data.clientTime) / 2);
          setLatencia(latenciaCalculada);
        });
      }
    }, 5000);

    // Beforeunload handler para notificar salida
    const handleBeforeUnload = () => {
      const info = salaInfoRef.current;
      if (info && socketRef.current) {
        socketRef.current.emit('salir-sala', { salaId: info.salaId, jugadorId: info.jugadorId });
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(pingInterval);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      timeoutsRef.current.forEach(t => clearTimeout(t));
      timeoutsRef.current = [];
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, []);

  const crearSala = useCallback((data: Record<string, unknown>, callback?: (res: unknown) => void) => {
    socketRef.current?.emit('crear-sala', data, (res: unknown) => {
      const response = res as { exito?: boolean; sala?: { id: string } } | undefined;
      if (response?.exito && data.anfitrionId) {
        salaInfoRef.current = { salaId: response.sala!.id, jugadorId: data.anfitrionId as string };
      }
      callback?.(res);
    });
  }, []);

  const unirseSala = useCallback((data: { salaId: string; jugador: { id: string; socketId?: string; nombre?: string; avatar?: string; saldo?: number }; esEspectador?: boolean }, callback?: (res: unknown) => void) => {
    socketRef.current?.emit('unirse-sala', data, (res: unknown) => {
      const response = res as { exito?: boolean; sala?: { id: string } } | undefined;
      if (response?.exito && data.jugador?.id) {
        salaInfoRef.current = { salaId: data.salaId, jugadorId: data.jugador.id };
      }
      callback?.(res);
    });
  }, []);

  const marcarListo = useCallback((data: { salaId: string; jugadorId: string }, callback?: (res: unknown) => void) => {
    socketRef.current?.emit('listo', data, callback);
  }, []);

  const iniciarPartida = useCallback((data: { salaId: string }, callback?: (res: unknown) => void) => {
    socketRef.current?.emit('iniciar-partida', data, callback);
  }, []);

  const jugarFicha = useCallback((data: { salaId: string; jugadorId: string; fichaId: string; extremo: 'izquierda' | 'derecha' }, callback?: (res: unknown) => void) => {
    socketRef.current?.emit('jugar-ficha', data, callback);
  }, []);

  const pasarTurno = useCallback((data: { salaId: string; jugadorId: string }, callback?: (res: unknown) => void) => {
    socketRef.current?.emit('pasar', data, callback);
  }, []);

  const enviarMensaje = useCallback((data: { salaId: string; jugadorId: string; nombre: string; mensaje: string; tipo?: 'texto' | 'rapido' }, callback?: (res: unknown) => void) => {
    socketRef.current?.emit('enviar-mensaje', data, callback);
  }, []);

  const obtenerSalas = useCallback(async (): Promise<SalaInfo[]> => {
    try {
      const res = await fetch(`${SOCKET_URL}/api/salas`);
      const text = await res.text();
      if (text.trim().startsWith('<')) {
        console.error('🚨 /api/salas retornó HTML:', text.substring(0, 200));
        return [];
      }
      return JSON.parse(text);
    } catch {
      return [];
    }
  }, []);

  const agregarBots = useCallback((data: { salaId: string; cantidad: number }, callback?: (res: unknown) => void) => {
    socketRef.current?.emit('agregar-bots', data, callback);
  }, []);

  const salirSala = useCallback((data?: { salaId: string; jugadorId: string }) => {
    if (data && socketRef.current) {
      socketRef.current.emit('salir-sala', data);
    }
    salaInfoRef.current = null;
    setEstado(null);
    setJugadoresDesconectados([]);
  }, []);

  return {
    socket: socketRef.current,
    conectado,
    latencia,
    estado,
    mensajes,
    evento,
    detallesEvento,
    jugadoresDesconectados,
    takeoverBot,
    crearSala,
    unirseSala,
    marcarListo,
    iniciarPartida,
    jugarFicha,
    pasarTurno,
    enviarMensaje,
    obtenerSalas,
    agregarBots,
    salirSala,
  };
}

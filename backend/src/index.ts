import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';

import {
  crearSala,
  obtenerSala,
  obtenerSalasPublicas,
  obtenerTodasLasSalas,
  unirseSala,
  salirSala,
  marcarListo,
  iniciarPartida,
  jugarFicha,
  pasarTurno,
  agregarMensaje,
  obtenerEstadoParaJugador,
  limpiarSalasInactivas,
  marcarDesconectado,
  intentarReconexion,
  limpiarJugadoresDesconectados,
  obtenerSalaDelJugador,
  buscarJugadorPorSocketId,
  agregarBot,
  agregarBots,
  ejecutarTurnoBot,
  convertirJugadorABotTemporal,
  revertirBotAJugador,
  incrementarPartidasHoy,
  obtenerPartidasHoy,
} from './models/GameRoom';

import authRoutes from './routes/auth';
import recargasRoutes from './routes/recargas';
import { supabase } from './utils/supabase';

import { ConfiguracionSala } from './types';

dotenv.config();

const app = express();
const httpServer = createServer(app);

const FRONTEND_URL = process.env.FRONTEND_URL;

// CORS restrictivo: solo permitir orígenes explícitos
const corsOrigins = FRONTEND_URL ? [FRONTEND_URL] : (process.env.NODE_ENV === 'development' ? true : ['http://localhost:3000']);

const io = new Server(httpServer, {
  cors: {
    origin: corsOrigins,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  transports: ['websocket', 'polling'],
});

// Middleware
app.use(cors({
  origin: corsOrigins,
  credentials: true,
}));
app.use(express.json());

// Rate limiting HTTP
const isLocalDev = !FRONTEND_URL || FRONTEND_URL.includes('localhost');
if (!isLocalDev) {
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: { error: 'Demasiadas peticiones. Dale un break.' },
  });
  app.use(limiter);
}

// Auth propio
app.use('/api/auth', authRoutes);
app.use('/api/auth/recargar', recargasRoutes);

// Health check
app.get('/api/salud', (_req, res) => {
  res.json({ estado: 'ok', mensaje: 'Pintintín Online está activo', timestamp: Date.now() });
});

// Obtener salas públicas
app.get('/api/salas', (_req, res) => {
  const salas = obtenerSalasPublicas().map(s => ({
    id: s.id,
    nombre: s.nombre,
    anfitrion: s.estado.jugadores.find(j => j.id === s.anfitrionId)?.nombre || 'Desconocido',
    jugadores: s.estado.jugadores.filter(j => !j.esEspectador).length,
    maxJugadores: s.configuracion.maxJugadores,
    modo: s.configuracion.modo,
    privada: s.configuracion.privada,
  }));
  res.json(salas);
});

// Estadísticas globales para la página de inicio
app.get('/api/estadisticas', async (_req, res) => {
  try {
    // 1. Jugadores online = todos los jugadores en todas las salas que NO estén desconectados y NO sean espectadores
    let jugadoresOnline = 0;
    let salasActivas = 0;
    let partidasJugando = 0;

    const todasLasSalas = obtenerTodasLasSalas();
    todasLasSalas.forEach(sala => {
      const jugadoresActivos = sala.estado.jugadores.filter(j => !j.desconectadoEn && !j.esEspectador);
      jugadoresOnline += jugadoresActivos.length;

      if (sala.estado.estado === 'esperando' || sala.estado.estado === 'jugando') {
        salasActivas++;
      }
      if (sala.estado.estado === 'jugando') {
        partidasJugando++;
      }
    });

    // 2. Top jugadores por saldo (de Supabase o vacío)
    let topJugadores: Array<{ nombre: string; saldo: number; avatar: string; partidas_ganadas: number }> = [];

    // Intentar Supabase primero
    if (supabase && process.env.SUPABASE_URL) {
      try {
        const { data, error } = await supabase
          .from('usuarios')
          .select('nombre, saldo, avatar, partidas_ganadas')
          .order('saldo', { ascending: false })
          .limit(5);

        if (!error && data) {
          topJugadores = data.map((u: any) => ({
            nombre: u.nombre,
            saldo: u.saldo || 0,
            avatar: u.avatar || '',
            partidas_ganadas: u.partidas_ganadas || 0,
          }));
        }
      } catch {
        // Fallback a vacío
      }
    }

    res.json({
      jugadoresOnline,
      salasActivas,
      partidasJugando,
      partidasHoy: obtenerPartidasHoy(),
      topJugadores,
    });
  } catch (error) {
    console.error('Error obteniendo estadísticas:', error);
    res.status(500).json({
      jugadoresOnline: 0,
      salasActivas: 0,
      partidasJugando: 0,
      topJugadores: [],
    });
  }
});

// ============================================================
// RATE LIMITING PARA SOCKET.IO
// ============================================================
const socketRateLimits = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW = 10000; // 10 segundos
const RATE_LIMIT_MAX = 30; // 30 eventos por ventana

function checkSocketRateLimit(socketId: string): boolean {
  const now = Date.now();
  const entry = socketRateLimits.get(socketId);
  if (!entry || now > entry.resetTime) {
    socketRateLimits.set(socketId, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return true;
  }
  entry.count++;
  if (entry.count > RATE_LIMIT_MAX) {
    return false;
  }
  return true;
}

// ============================================================
// VALIDACIÓN DE IDENTIDAD EN SOCKETS
// ============================================================
function validarJugador(socketId: string, jugadorId: string, salaId: string): boolean {
  const sala = obtenerSala(salaId);
  if (!sala) return false;
  const jugador = sala.estado.jugadores.find(j => j.id === jugadorId);
  return !!jugador && jugador.socketId === socketId;
}

function esAnfitrion(socketId: string, salaId: string): boolean {
  const sala = obtenerSala(salaId);
  if (!sala) return false;
  const anfitrion = sala.estado.jugadores.find(j => j.id === sala.anfitrionId);
  return !!anfitrion && anfitrion.socketId === socketId;
}

// Sanitizar mensajes de chat
function sanitizarMensaje(mensaje: string): string {
  return mensaje
    .trim()
    .slice(0, 500)
    .replace(/[<>]/g, ''); // Prevenir HTML básico
}

// Timers de turno por sala
const turnoTimers = new Map<string, NodeJS.Timeout>();

function cancelarTimerTurno(salaId: string) {
  const timer = turnoTimers.get(salaId);
  if (timer) {
    clearTimeout(timer);
    turnoTimers.delete(salaId);
  }
}

function iniciarTimerTurno(io: Server, salaId: string) {
  const sala = obtenerSala(salaId);
  if (!sala || sala.estado.estado !== 'jugando') return;

  const tiempoMs = (sala.configuracion.tiempoTurno || 0) * 1000;
  if (tiempoMs <= 0) return; // Sin límite

  // Cancelar timer existente
  cancelarTimerTurno(salaId);

  const jugadorActual = sala.estado.jugadores.find(j => j.id === sala.estado.turnoActual);
  if (!jugadorActual || jugadorActual.esBot) return; // Los bots no necesitan timer

  // Establecer tiempo de expiración
  const expiraEn = Date.now() + tiempoMs;
  sala.estado.turnoExpiraEn = expiraEn;

  const timer = setTimeout(() => {
    turnoTimers.delete(salaId);
    const salaActual = obtenerSala(salaId);
    if (!salaActual || salaActual.estado.estado !== 'jugando') return;

    // Verificar que el turno siga siendo del mismo jugador
    if (salaActual.estado.turnoActual !== jugadorActual.id) return;

    console.log(`[TIMER] Auto-paso forzado para ${jugadorActual.nombre} en sala ${salaId}`);

    const resultado = pasarTurno(salaId, jugadorActual.id);
    if (resultado.exito) {
      salaActual.estado.turnoExpiraEn = null;

      // Emitir eventos especiales
      if (resultado.evento === 'capicua') {
        io.to(salaId).emit('capicua', resultado.detalles);
      }
      if (resultado.evento === 'tranca') {
        io.to(salaId).emit('tranca', { mensaje: '¡Se trancó!' });
      }
      if (resultado.evento === 'dominacion') {
        io.to(salaId).emit('dominacion', resultado.detalles);
      }
      if (resultado.evento === 'ronda_ganada') {
        io.to(salaId).emit('ronda-ganada', { jugadorId: jugadorActual.id, ...resultado.detalles });
      }
      if (resultado.evento === 'partida_ganada') {
        io.to(salaId).emit('partida-ganada', { jugadorId: jugadorActual.id, ...resultado.detalles });
      }

      // Notificar estado actualizado a cada jugador
      salaActual.estado.jugadores.forEach(j => {
        if (j.socketId) {
          io.to(j.socketId).emit('estado-actualizado', obtenerEstadoParaJugador(salaActual, j.id));
        }
      });

      // Procesar siguiente bot si aplica
      procesarTurnoBot(io, salaId);
    }
  }, tiempoMs);

  turnoTimers.set(salaId, timer);
}

// Procesar turno de bot automáticamente
function procesarTurnoBot(io: any, salaId: string, delay: number = 1500) {
  setTimeout(() => {
    const sala = obtenerSala(salaId);
    if (!sala || sala.estado.estado !== 'jugando') return;

    const turnoActual = sala.estado.turnoActual;
    if (!turnoActual) return;

    const jugador = sala.estado.jugadores.find(j => j.id === turnoActual);
    if (!jugador || !jugador.esBot) return;

    const resultadoBot = ejecutarTurnoBot(salaId, turnoActual);
    if (!resultadoBot.exito) return;

    if (resultadoBot.pasar) {
      const resultado = pasarTurno(salaId, turnoActual);
      if (resultado.exito) {
        if (resultado.evento === 'dominacion') {
          io.to(salaId).emit('dominacion', resultado.detalles);
        }
        if (resultado.evento === 'tranca') {
          io.to(salaId).emit('tranca', { mensaje: '¡Se trancó!' });
        }
        sala.estado.jugadores.forEach(j => {
          if (j.socketId) {
            io.to(j.socketId).emit('estado-actualizado', obtenerEstadoParaJugador(sala, j.id));
          }
        });
        iniciarTimerTurno(io, salaId);
        procesarTurnoBot(io, salaId, delay);
      }
    } else if (resultadoBot.fichaId && resultadoBot.extremo) {
      const resultado = jugarFicha(salaId, turnoActual, resultadoBot.fichaId, resultadoBot.extremo);
      if (resultado.exito) {
        if (resultado.evento === 'capicua') {
          io.to(salaId).emit('capicua', { jugadorId: turnoActual, mensaje: '¡Capicúa! Doble premio' });
        }
        if (resultado.evento === 'ronda_ganada') {
          io.to(salaId).emit('ronda-ganada', { jugadorId: turnoActual, ...resultado.detalles });
        }
        if (resultado.evento === 'partida_ganada') {
          io.to(salaId).emit('partida-ganada', { jugadorId: turnoActual, ...resultado.detalles });
        }
        if (resultado.evento === 'tranca') {
          io.to(salaId).emit('tranca', { mensaje: '¡Se trancó!' });
        }
        if (resultado.evento === 'dominacion') {
          io.to(salaId).emit('dominacion', { ...resultado.detalles });
        }
        sala.estado.jugadores.forEach(j => {
          if (j.socketId) {
            io.to(j.socketId).emit('estado-actualizado', obtenerEstadoParaJugador(sala, j.id));
          }
        });
        iniciarTimerTurno(io, salaId);
        if (sala.estado.estado === 'jugando') {
          procesarTurnoBot(io, salaId, delay);
        }
      }
    }
  }, delay);
}

// Socket.IO
io.on('connection', (socket) => {
  console.log(`🔌 Cliente conectado: ${socket.id}`);

  // Ping/Pong para medir latencia
  socket.on('ping', (timestamp: number, callback: (data: { serverTime: number; clientTime: number }) => void) => {
    if (typeof callback === 'function') {
      callback({ serverTime: Date.now(), clientTime: timestamp });
    }
  });

  // Crear sala
  socket.on('crear-sala', (data, callback) => {
    if (!checkSocketRateLimit(socket.id)) {
      return callback?.({ exito: false, error: 'Demasiadas peticiones' });
    }
    try {
      const { nombre, anfitrionId, anfitrionNombre, anfitrionAvatar, configuracion } = data;
      
      if (!anfitrionId || !anfitrionNombre) {
        return callback?.({ exito: false, error: 'Datos incompletos' });
      }

      // Validar configuración básica
      const config = configuracion as ConfiguracionSala;
      if (config && config.maxJugadores && (config.maxJugadores < 2 || config.maxJugadores > 4)) {
        return callback?.({ exito: false, error: 'Máximo de jugadores debe ser 2-4' });
      }

      const sala = crearSala(nombre, anfitrionId, anfitrionNombre, anfitrionAvatar, configuracion);
      const anfitrion = sala.estado.jugadores.find(j => j.id === anfitrionId);
      if (anfitrion) anfitrion.socketId = socket.id;

      socket.join(sala.id);
      
      callback?.({ 
        exito: true, 
        sala: { id: sala.id, nombre: sala.nombre, estado: obtenerEstadoParaJugador(sala, anfitrionId) }
      });

      if (anfitrion?.socketId) {
        io.to(anfitrion.socketId).emit('estado-actualizado', obtenerEstadoParaJugador(sala, anfitrionId));
      }
    } catch (error) {
      console.error('Error creando sala:', error);
      callback?.({ exito: false, error: 'Error interno' });
    }
  });

  // Unirse a sala
  socket.on('unirse-sala', (data, callback) => {
    if (!checkSocketRateLimit(socket.id)) {
      return callback?.({ exito: false, error: 'Demasiadas peticiones' });
    }
    try {
      const { salaId, jugador, esEspectador } = data;
      
      const resultado = unirseSala(salaId, { ...jugador, socketId: socket.id }, esEspectador);
      
      if (!resultado.exito) {
        return callback?.({ exito: false, error: resultado.error });
      }

      socket.join(salaId);
      
      // Notificar a cada jugador con su estado personalizado
      const sala = resultado.sala!;
      sala.estado.jugadores.forEach(j => {
        if (j.socketId) {
          io.to(j.socketId).emit('estado-actualizado', obtenerEstadoParaJugador(sala, j.id));
        }
      });

      callback?.({ 
        exito: true, 
        sala: { id: sala.id, nombre: sala.nombre, estado: obtenerEstadoParaJugador(sala, jugador.id) }
      });
    } catch (error) {
      console.error('Error uniéndose a sala:', error);
      callback?.({ exito: false, error: 'Error interno' });
    }
  });

  // Salir de sala
  socket.on('salir-sala', (data, callback) => {
    try {
      const { salaId, jugadorId } = data;
      
      if (!validarJugador(socket.id, jugadorId, salaId)) {
        return callback?.({ exito: false, error: 'No autorizado' });
      }

      const sala = salirSala(salaId, jugadorId);
      socket.leave(salaId);
      
      if (sala) {
        // Si la partida estaba jugando y este jugador tenía el turno, cancelar timer
        if (sala.estado.estado === 'jugando' && sala.estado.turnoActual === jugadorId) {
          cancelarTimerTurno(salaId);
        }
        sala.estado.jugadores.forEach(j => {
          if (j.socketId) {
            io.to(j.socketId).emit('estado-actualizado', obtenerEstadoParaJugador(sala, j.id));
          }
        });
      }
      
      callback?.({ exito: true });
    } catch (error) {
      callback?.({ exito: false, error: 'Error interno' });
    }
  });

  // Marcar listo
  socket.on('listo', (data, callback) => {
    if (!checkSocketRateLimit(socket.id)) {
      return callback?.({ exito: false, error: 'Demasiadas peticiones' });
    }
    try {
      const { salaId, jugadorId } = data;
      
      if (!validarJugador(socket.id, jugadorId, salaId)) {
        return callback?.({ exito: false, error: 'No autorizado' });
      }

      const sala = marcarListo(salaId, jugadorId);
      
      if (!sala) return callback?.({ exito: false, error: 'Sala no encontrada' });

      sala.estado.jugadores.forEach(j => {
        if (j.socketId) {
          io.to(j.socketId).emit('estado-actualizado', obtenerEstadoParaJugador(sala, j.id));
        }
      });

      callback?.({ exito: true });
    } catch (error) {
      callback?.({ exito: false, error: 'Error interno' });
    }
  });

  // Agregar bots
  socket.on('agregar-bots', (data, callback) => {
    if (!checkSocketRateLimit(socket.id)) {
      return callback?.({ exito: false, error: 'Demasiadas peticiones' });
    }
    try {
      const { salaId, cantidad } = data;
      
      if (!esAnfitrion(socket.id, salaId)) {
        return callback?.({ exito: false, error: 'Solo el anfitrión puede agregar bots' });
      }

      const resultado = agregarBots(salaId, cantidad || 1);
      
      if (!resultado.exito) {
        return callback?.({ exito: false, error: resultado.error });
      }

      const sala = resultado.sala!;
      sala.estado.jugadores.forEach(j => {
        if (j.socketId) {
          io.to(j.socketId).emit('estado-actualizado', obtenerEstadoParaJugador(sala, j.id));
        }
      });

      callback?.({ exito: true, botsAgregados: cantidad || 1 });
    } catch (error) {
      callback?.({ exito: false, error: 'Error interno' });
    }
  });

  // Iniciar partida
  socket.on('iniciar-partida', (data, callback) => {
    if (!checkSocketRateLimit(socket.id)) {
      return callback?.({ exito: false, error: 'Demasiadas peticiones' });
    }
    try {
      const { salaId } = data;
      
      if (!esAnfitrion(socket.id, salaId)) {
        return callback?.({ exito: false, error: 'Solo el anfitrión puede iniciar la partida' });
      }

      const resultado = iniciarPartida(salaId);
      
      if (!resultado.exito) {
        return callback?.({ exito: false, error: resultado.error });
      }

      const sala = resultado.sala!;
      sala.estado.jugadores.forEach(j => {
        if (j.socketId) {
          io.to(j.socketId).emit('estado-actualizado', obtenerEstadoParaJugador(sala, j.id));
        }
      });

      incrementarPartidasHoy();
      io.to(salaId).emit('partida-iniciada', { mensaje: '¡Dale, que empezó la partida!' });
      callback?.({ exito: true });

      // Si el primer turno es un bot, ejecutarlo; si no, iniciar timer
      const primerTurnoEsBot = sala.estado.jugadores.find(j => j.id === sala.estado.turnoActual)?.esBot;
      if (primerTurnoEsBot) {
        procesarTurnoBot(io, salaId, 2000);
      } else {
        iniciarTimerTurno(io, salaId);
      }
    } catch (error) {
      callback?.({ exito: false, error: 'Error interno' });
    }
  });

  // Jugar ficha
  socket.on('jugar-ficha', (data, callback) => {
    if (!checkSocketRateLimit(socket.id)) {
      return callback?.({ exito: false, error: 'Demasiadas peticiones' });
    }
    try {
      const { salaId, jugadorId, fichaId, extremo } = data;
      
      if (!validarJugador(socket.id, jugadorId, salaId)) {
        return callback?.({ exito: false, error: 'No autorizado' });
      }

      const resultado = jugarFicha(salaId, jugadorId, fichaId, extremo);
      
      if (!resultado.exito) {
        return callback?.({ exito: false, error: resultado.error });
      }

      const sala = resultado.sala!;
      
      // Emitir eventos especiales
      if (resultado.evento === 'capicua') {
        io.to(salaId).emit('capicua', { jugadorId, mensaje: '¡Capicúa! Doble premio' });
      }
      if (resultado.evento === 'ronda_ganada') {
        io.to(salaId).emit('ronda-ganada', { jugadorId, ...resultado.detalles });
      }
      if (resultado.evento === 'partida_ganada') {
        io.to(salaId).emit('partida-ganada', { jugadorId, ...resultado.detalles });
      }
      if (resultado.evento === 'tranca') {
        io.to(salaId).emit('tranca', { mensaje: '¡Se trancó!' });
      }
      if (resultado.evento === 'dominacion') {
        io.to(salaId).emit('dominacion', { ...resultado.detalles });
      }

      sala.estado.jugadores.forEach(j => {
        if (j.socketId) {
          io.to(j.socketId).emit('estado-actualizado', obtenerEstadoParaJugador(sala, j.id));
        }
      });

      callback?.({ exito: true, evento: resultado.evento });

      // Manejar timer y siguiente turno
      cancelarTimerTurno(salaId);
      const siguienteEsBot = sala.estado.jugadores.find(j => j.id === sala.estado.turnoActual)?.esBot;
      if (siguienteEsBot) {
        procesarTurnoBot(io, salaId);
      } else {
        iniciarTimerTurno(io, salaId);
      }
    } catch (error) {
      console.error('Error jugando ficha:', error);
      callback?.({ exito: false, error: 'Error interno' });
    }
  });

  // Pasar turno
  socket.on('pasar', (data, callback) => {
    if (!checkSocketRateLimit(socket.id)) {
      return callback?.({ exito: false, error: 'Demasiadas peticiones' });
    }
    try {
      const { salaId, jugadorId } = data;
      
      if (!validarJugador(socket.id, jugadorId, salaId)) {
        return callback?.({ exito: false, error: 'No autorizado' });
      }

      const resultado = pasarTurno(salaId, jugadorId);
      
      if (!resultado.exito) {
        return callback?.({ exito: false, error: resultado.error });
      }

      const sala = resultado.sala!;
      
      if (resultado.evento === 'dominacion') {
        io.to(salaId).emit('dominacion', resultado.detalles);
      }
      if (resultado.evento === 'tranca') {
        io.to(salaId).emit('tranca', { mensaje: '¡Se trancó!' });
      }

      sala.estado.jugadores.forEach(j => {
        if (j.socketId) {
          io.to(j.socketId).emit('estado-actualizado', obtenerEstadoParaJugador(sala, j.id));
        }
      });

      callback?.({ exito: true, evento: resultado.evento });

      // Manejar timer y siguiente turno
      cancelarTimerTurno(salaId);
      const siguienteEsBotP = sala.estado.jugadores.find(j => j.id === sala.estado.turnoActual)?.esBot;
      if (siguienteEsBotP) {
        procesarTurnoBot(io, salaId);
      } else {
        iniciarTimerTurno(io, salaId);
      }
    } catch (error) {
      callback?.({ exito: false, error: 'Error interno' });
    }
  });

  // Chat
  socket.on('enviar-mensaje', (data, callback) => {
    if (!checkSocketRateLimit(socket.id)) {
      return callback?.({ exito: false, error: 'Demasiadas peticiones' });
    }
    try {
      const { salaId, jugadorId, nombre, mensaje, tipo } = data;
      
      if (!validarJugador(socket.id, jugadorId, salaId)) {
        return callback?.({ exito: false, error: 'No autorizado' });
      }

      const mensajeSanitizado = sanitizarMensaje(mensaje);
      if (!mensajeSanitizado && tipo === 'texto') {
        return callback?.({ exito: false, error: 'Mensaje vacío' });
      }

      const sala = agregarMensaje(salaId, jugadorId, nombre, mensajeSanitizado, tipo);
      
      if (!sala) return callback?.({ exito: false, error: 'Sala no encontrada' });

      io.to(salaId).emit('nuevo-mensaje', sala.estado.mensajes[sala.estado.mensajes.length - 1]);
      sala.estado.jugadores.forEach(j => {
        if (j.socketId) {
          io.to(j.socketId).emit('estado-actualizado', obtenerEstadoParaJugador(sala, j.id));
        }
      });
      
      callback?.({ exito: true });
    } catch (error) {
      callback?.({ exito: false, error: 'Error interno' });
    }
  });

  // Reconexión
  socket.on('reconectar', (data, callback) => {
    try {
      const { jugadorId, salaId } = data;
      const resultado = intentarReconexion(salaId, jugadorId, socket.id);

      if (!resultado.exito) {
        return callback?.({ exito: false, error: resultado.error });
      }

      const sala = resultado.sala!;
      const jugador = sala.estado.jugadores.find(j => j.id === jugadorId);

      // Si el jugador era un bot temporal, revertirlo a humano
      if (jugador && jugador.esBotTemporal) {
        const resultadoRevertir = revertirBotAJugador(salaId, jugadorId, socket.id);
        if (resultadoRevertir.exito) {
          console.log(`🔄 Jugador ${jugador.nombre} recuperó control tras reconexión en sala ${salaId}`);
        }
      }

      socket.join(salaId);

      // Notificar al jugador reconectado con su estado
      io.to(socket.id).emit('estado-actualizado', obtenerEstadoParaJugador(sala, jugadorId));
      io.to(socket.id).emit('reconectado', { mensaje: '¡De nuevo en la sala! Dale que sigue la vaina.' });

      // Notificar a los demás que se reconectó
      socket.to(salaId).emit('jugador-reconectado', { jugadorId, nombre: jugador?.nombre });

      callback?.({ exito: true, reconectado: resultado.reconectado, sala: { id: sala.id, nombre: sala.nombre } });
    } catch (error) {
      console.error('Error en reconexión:', error);
      callback?.({ exito: false, error: 'Error interno' });
    }
  });

  // Desconexión
  socket.on('disconnect', () => {
    console.log(`❌ Cliente desconectado: ${socket.id}`);

    const encontrado = buscarJugadorPorSocketId(socket.id);
    if (encontrado) {
      const { sala, jugador } = encontrado;

      // Si la partida está jugando, convertir a bot temporal
      if (sala.estado.estado === 'jugando' && !jugador.esBot) {
        console.log(`🤖 Bot takeover: ${jugador.nombre} en sala ${sala.id}`);
        const resultado = convertirJugadorABotTemporal(sala.id, jugador.id);
        if (resultado.exito) {
          io.to(sala.id).emit('jugador-takeover-bot', {
            jugadorId: jugador.id,
            nombre: resultado.jugador!.nombre,
          });

          // Si era su turno, el bot debe jugar
          if (sala.estado.turnoActual === jugador.id) {
            cancelarTimerTurno(sala.id);
            procesarTurnoBot(io, sala.id, 3000);
          }
        }
      } else {
        // Comportamiento normal para no-partidas o bots
        if (sala.estado.estado === 'jugando' && sala.estado.turnoActual === jugador.id) {
          cancelarTimerTurno(sala.id);
        }
        marcarDesconectado(sala.id, jugador.id);
      }

      socket.to(sala.id).emit('jugador-desconectado', { jugadorId: jugador.id, nombre: jugador.nombre });
    }
  });
});

// Limpieza periódica de jugadores desconectados (cada 30 segundos)
setInterval(() => {
  const eliminados = limpiarJugadoresDesconectados(60000); // 60 segundos de timeout
  if (eliminados > 0) {
    console.log(`🧹 ${eliminados} jugadores desconectados eliminados por inactividad`);
  }
}, 30000);

// Limpieza periódica de salas inactivas (cada hora)
setInterval(() => {
  const eliminadas = limpiarSalasInactivas();
  if (eliminadas > 0) {
    console.log(`🧹 ${eliminadas} salas inactivas eliminadas`);
  }
}, 3600000);

// 404 - Ruta no encontrada (siempre retornar JSON, nunca HTML)
app.use((_req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Manejo global de errores (siempre retornar JSON, nunca HTML)
app.use((err: any, _req: any, res: any, _next: any) => {
  console.error('💥 Error no manejado:', err);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    error: err.message || 'Error interno del servidor',
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
});

const PORT = process.env.PORT || 3001;

httpServer.listen(PORT, () => {
  console.log(`🎮 Pintintín Online Backend corriendo en puerto ${PORT}`);
  console.log(`🌐 CORS permitido para: ${FRONTEND_URL}`);
});

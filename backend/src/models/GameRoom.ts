import { Sala, Jugador, ConfiguracionSala, EstadoMesa, Ficha, Movimiento, MensajeChat, ModoJuego } from '../types';
import {
  generarFichas,
  generarFichasDoble9,
  barajarFichas,
  repartirFichas,
  determinarInicio,
  puedeJugarFicha,
  puedeJugar,
  esCapicua,
  verificarTranca,
  puntosMano,
  jugadorConMenosPuntos,
  mensajeSistema,
  mensajeRapido,
  nuevoExtremo,
  alguienGanoRonda,
  siguienteTurno,
} from '../utils/dominoEngine';
import { v4 as uuidv4 } from 'uuid';
import { generarBot, calcularJugadaBot, debePasarBot, NivelBot } from '../utils/botEngine';
import { calcularJugadaBotProbabilistico } from '../utils/probabilisticEngine';

// Almacenamiento en memoria de las salas
const salas: Map<string, Sala> = new Map();

// Contador de partidas iniciadas hoy
let partidasHoy = 0;
let ultimoReset = new Date().setHours(0, 0, 0, 0);

function verificarResetDiario() {
  const ahora = new Date().setHours(0, 0, 0, 0);
  if (ahora > ultimoReset) {
    partidasHoy = 0;
    ultimoReset = ahora;
  }
}

export function incrementarPartidasHoy(): number {
  verificarResetDiario();
  partidasHoy++;
  return partidasHoy;
}

export function obtenerPartidasHoy(): number {
  verificarResetDiario();
  return partidasHoy;
}

export function crearSala(
  nombre: string,
  anfitrionId: string,
  anfitrionNombre: string,
  anfitrionAvatar: string,
  configuracion: ConfiguracionSala
): Sala {
  const sala: Sala = {
    id: uuidv4(),
    nombre: nombre || `Mesa de ${anfitrionNombre}`,
    anfitrionId,
    configuracion,
    estado: {
      fichasJugadas: [],
      extremoIzquierdo: null,
      extremoDerecho: null,
      turnoActual: null,
      jugadores: [
        {
          id: anfitrionId,
          socketId: '',
          nombre: anfitrionNombre,
          avatar: anfitrionAvatar,
          saldo: 1000,
          fichas: [],
          esEspectador: false,
          listo: false,
        },
      ],
      ronda: 1,
      puntosEquipo1: 0,
      puntosEquipo2: 0,
      historialMovimientos: [],
      historialPasos: [],
      consecutivosPaso: 0,
      estado: 'esperando',
      ganadorRonda: null,
      ganadorPartida: null,
      esCapicua: false,
      esTranca: false,
      turnoExpiraEn: null,
      mensajes: [mensajeSistema('¡Bienvenidos a la mesa! Dale que empieza la vaina. ¡Que viva el dominó!')],
    },
    creadaEn: Date.now(),
  };

  salas.set(sala.id, sala);
  return sala;
}

export function obtenerSala(id: string): Sala | undefined {
  return salas.get(id);
}

export function obtenerSalasPublicas(): Sala[] {
  return Array.from(salas.values()).filter(
    s => !s.configuracion.privada && s.estado.estado === 'esperando'
  );
}

export function obtenerTodasLasSalas(): Sala[] {
  return Array.from(salas.values());
}

export function eliminarSala(id: string): boolean {
  return salas.delete(id);
}

export function unirseSala(
  salaId: string,
  jugador: Omit<Jugador, 'fichas' | 'esEspectador' | 'listo'>,
  esEspectador: boolean = false
): { exito: boolean; sala?: Sala; error?: string } {
  const sala = salas.get(salaId);
  if (!sala) return { exito: false, error: 'Sala no encontrada' };

  if (sala.estado.estado !== 'esperando' && !esEspectador) {
    return { exito: false, error: 'La partida ya empezó. Únete como espectador.' };
  }

  const jugadoresActivos = sala.estado.jugadores.filter(j => !j.esEspectador);
  if (!esEspectador && jugadoresActivos.length >= sala.configuracion.maxJugadores) {
    return { exito: false, error: 'La sala está llena' };
  }

  const yaExiste = sala.estado.jugadores.find(j => j.id === jugador.id);
  if (yaExiste) {
    yaExiste.socketId = jugador.socketId;
    delete yaExiste.desconectadoEn;
    return { exito: true, sala };
  }

  sala.estado.jugadores.push({
    ...jugador,
    fichas: [],
    esEspectador,
    listo: false,
  });

  sala.estado.mensajes.push(
    mensajeSistema(`${jugador.nombre} se unió${esEspectador ? ' como espectador' : ''}. ¡Dale!`)
  );

  return { exito: true, sala };
}

export function salirSala(salaId: string, jugadorId: string): Sala | null {
  const sala = salas.get(salaId);
  if (!sala) return null;

  const jugador = sala.estado.jugadores.find(j => j.id === jugadorId);
  if (!jugador) return sala;

  sala.estado.jugadores = sala.estado.jugadores.filter(j => j.id !== jugadorId);
  sala.estado.mensajes.push(mensajeSistema(`${jugador.nombre} se fue. Se bajó de la mesa.`));

  // Si no quedan jugadores, eliminar sala
  if (sala.estado.jugadores.filter(j => !j.esEspectador).length === 0) {
    salas.delete(salaId);
    return null;
  }

  // Si el anfitrión se va, asignar nuevo anfitrión
  if (sala.anfitrionId === jugadorId && sala.estado.jugadores.length > 0) {
    const nuevoAnfitrion = sala.estado.jugadores.find(j => !j.esEspectador);
    if (nuevoAnfitrion) {
      sala.anfitrionId = nuevoAnfitrion.id;
    }
  }

  return sala;
}

export function marcarListo(salaId: string, jugadorId: string): Sala | null {
  const sala = salas.get(salaId);
  if (!sala) return null;

  const jugador = sala.estado.jugadores.find(j => j.id === jugadorId);
  if (jugador && !jugador.esEspectador) {
    jugador.listo = !jugador.listo;
  }

  return sala;
}

// Helper: determina configuración de fichas según modo
function getConfigFichas(modo: ModoJuego, numJugadores: number): { usarDoble9: boolean; fichasPorJugador: number } {
  switch (modo) {
    case 'dominocubano':
    case 'dominocubano2':
      return { usarDoble9: true, fichasPorJugador: numJugadores === 2 ? 10 : 10 };
    case 'domino3':
      return { usarDoble9: false, fichasPorJugador: 9 };
    case 'domino77':
    case 'domino2':
      return { usarDoble9: false, fichasPorJugador: 7 };
    default:
      return { usarDoble9: false, fichasPorJugador: Math.floor(28 / numJugadores) };
  }
}

export function iniciarPartida(salaId: string): { exito: boolean; sala?: Sala; error?: string } {
  const sala = salas.get(salaId);
  if (!sala) return { exito: false, error: 'Sala no encontrada' };

  const jugadoresActivos = sala.estado.jugadores.filter(j => !j.esEspectador);
  
  if (jugadoresActivos.length < 2) {
    return { exito: false, error: 'Se necesitan al menos 2 jugadores' };
  }

  if (jugadoresActivos.some(j => !j.listo)) {
    return { exito: false, error: 'Todos deben estar listos' };
  }

  // Generar y repartir fichas según modo
  const config = getConfigFichas(sala.configuracion.modo, jugadoresActivos.length);
  const todasLasFichas = barajarFichas(config.usarDoble9 ? generarFichasDoble9() : generarFichas());
  const manos = repartirFichas(todasLasFichas, jugadoresActivos.length, config.fichasPorJugador);

  jugadoresActivos.forEach((jugador, index) => {
    jugador.fichas = manos[index];
  });

  // Determinar quién empieza
  const indiceInicio = determinarInicio(manos);
  const jugadorInicio = jugadoresActivos[indiceInicio];

  sala.estado.estado = 'jugando';
  sala.estado.turnoActual = jugadorInicio.id;
  sala.estado.fichasJugadas = [];
  sala.estado.extremoIzquierdo = null;
  sala.estado.extremoDerecho = null;
  sala.estado.historialMovimientos = [];
  sala.estado.historialPasos = [];
  sala.estado.consecutivosPaso = 0;
  sala.estado.ganadorRonda = null;
  sala.estado.ganadorPartida = null;
  sala.estado.esCapicua = false;
  sala.estado.esTranca = false;

  sala.estado.mensajes.push(
    mensajeSistema(`¡Partida iniciada! ${jugadorInicio.nombre} tiene la salida. ¡Dale!`)
  );

  return { exito: true, sala };
}

export interface ResultadoJugada {
  exito: boolean;
  sala?: Sala;
  error?: string;
  evento?: 'normal' | 'paso' | 'dominacion' | 'capicua' | 'tranca' | 'ronda_ganada' | 'partida_ganada';
  detalles?: Record<string, any>;
}

export function jugarFicha(
  salaId: string,
  jugadorId: string,
  fichaId: string,
  extremo: 'izquierda' | 'derecha'
): ResultadoJugada {
  const sala = salas.get(salaId);
  if (!sala) return { exito: false, error: 'Sala no encontrada' };

  if (sala.estado.estado !== 'jugando') {
    return { exito: false, error: 'No se está jugando' };
  }

  if (sala.estado.turnoActual !== jugadorId) {
    return { exito: false, error: 'No es tu turno, pana' };
  }

  const jugador = sala.estado.jugadores.find(j => j.id === jugadorId);
  if (!jugador) return { exito: false, error: 'Jugador no encontrado' };

  const fichaIndex = jugador.fichas.findIndex(f => f.id === fichaId);
  if (fichaIndex === -1) return { exito: false, error: 'Ficha no encontrada' };

  const ficha = jugador.fichas[fichaIndex];

  // Validar jugada
  const validacion = puedeJugarFicha(
    ficha,
    sala.estado.extremoIzquierdo,
    sala.estado.extremoDerecho
  );

  if (!validacion.valido) {
    return { exito: false, error: 'Ficha inválida para este extremo' };
  }

  // Verificar que el extremo elegido sea válido
  if (!validacion.lados.includes(extremo)) {
    // Si no es válido por ese extremo pero sí por el otro, usar el otro
    if (validacion.lados.length === 1) {
      extremo = validacion.lados[0];
    } else {
      return { exito: false, error: 'No puedes jugar por ese extremo' };
    }
  }

  // GUARDAR extremos ANTES de mutar (para validar capicúa correctamente)
  const extIzqAntes = sala.estado.extremoIzquierdo;
  const extDerAntes = sala.estado.extremoDerecho;

  // Ejecutar jugada
  jugador.fichas.splice(fichaIndex, 1);

  // Determinar si la ficha debe voltearse para emparejar correctamente
  // Por izquierda: la ficha va al INICIO del array (izquierda visual).
  //   El extremo izquierdo actual debe coincidir con el lado DERECHO de la ficha nueva.
  //   Si ficha.izquierda ya coincide, necesitamos voltear para que quede a la derecha.
  // Por derecha: la ficha va al FINAL del array (derecha visual).
  //   El extremo derecho actual debe coincidir con el lado IZQUIERDO de la ficha nueva.
  //   Si ficha.derecha ya coincide, necesitamos voltear para que quede a la izquierda.
  const volteada = extremo === 'izquierda'
    ? ficha.izquierda === extIzqAntes
    : ficha.derecha === extDerAntes;

  const fichaJugada = { ...ficha, volteada };

  if (extremo === 'izquierda') {
    sala.estado.fichasJugadas.unshift(fichaJugada);
  } else {
    sala.estado.fichasJugadas.push(fichaJugada);
  }

  if (sala.estado.extremoIzquierdo === null) {
    // Primera ficha
    sala.estado.extremoIzquierdo = ficha.izquierda;
    sala.estado.extremoDerecho = ficha.derecha;
  } else if (extremo === 'izquierda') {
    sala.estado.extremoIzquierdo = nuevoExtremo(ficha, extIzqAntes!, 'izquierda');
  } else {
    sala.estado.extremoDerecho = nuevoExtremo(ficha, extDerAntes!, 'derecha');
  }

  const movimiento: Movimiento = {
    jugadorId,
    ficha,
    extremo,
    timestamp: Date.now(),
  };
  sala.estado.historialMovimientos.push(movimiento);
  sala.estado.consecutivosPaso = 0;

  // Registrar mensaje
  sala.estado.mensajes.push(
    mensajeSistema(`${jugador.nombre} tiró [${ficha.izquierda}|${ficha.derecha}]`)
  );

  // Verificar si ganó la ronda
  const esUltimaFicha = jugador.fichas.length === 0;

  // Verificar capicúa con los extremos ANTES de la jugada
  const esCapicuaResult = esCapicua(
    ficha,
    extIzqAntes,
    extDerAntes,
    esUltimaFicha
  );
  sala.estado.esCapicua = esCapicuaResult;

  if (esUltimaFicha) {
    return procesarRondaGanada(sala, jugador, esCapicuaResult);
  }

  // Verificar tranca
  const hayTranca = verificarTranca(
    sala.estado.jugadores,
    sala.estado.extremoIzquierdo,
    sala.estado.extremoDerecho
  );

  if (hayTranca) {
    return procesarTranca(sala);
  }

  // Siguiente turno
  const jugadoresActivos = sala.estado.jugadores.filter(j => !j.esEspectador);
  const indiceActual = jugadoresActivos.findIndex(j => j.id === jugadorId);
  const siguienteIndice = siguienteTurno(indiceActual, jugadoresActivos.length);
  sala.estado.turnoActual = jugadoresActivos[siguienteIndice].id;

  return {
    exito: true,
    sala,
    evento: esCapicuaResult ? 'capicua' : 'normal',
    detalles: esCapicuaResult ? { mensaje: '¡Capicúa! Doble premio' } : undefined,
  };
}

export function pasarTurno(salaId: string, jugadorId: string): ResultadoJugada {
  const sala = salas.get(salaId);
  if (!sala) return { exito: false, error: 'Sala no encontrada' };
  if (sala.estado.estado !== 'jugando') return { exito: false, error: 'No se está jugando' };
  if (sala.estado.turnoActual !== jugadorId) return { exito: false, error: 'No es tu turno' };

  const jugador = sala.estado.jugadores.find(j => j.id === jugadorId);
  if (!jugador) return { exito: false, error: 'Jugador no encontrado' };

  // Verificar que realmente no pueda jugar
  if (puedeJugar(jugador, sala.estado.extremoIzquierdo, sala.estado.extremoDerecho)) {
    return { exito: false, error: 'Tienes fichas para jugar, no puedes boudé' };
  }

  sala.estado.consecutivosPaso++;
  sala.estado.historialPasos.push({
    jugadorId,
    extremoIzquierdo: sala.estado.extremoIzquierdo,
    extremoDerecho: sala.estado.extremoDerecho,
    timestamp: Date.now(),
  });
  sala.estado.mensajes.push(
    mensajeSistema(`${jugador.nombre} dice: ¡Boudé!`)
  );

  const jugadoresActivos = sala.estado.jugadores.filter(j => !j.esEspectador);
  const indiceActual = jugadoresActivos.findIndex(j => j.id === jugadorId);
  const siguienteIndice = siguienteTurno(indiceActual, jugadoresActivos.length);
  sala.estado.turnoActual = jugadoresActivos[siguienteIndice].id;

  // Verificar dominación (todos pasaron consecutivamente)
  if (sala.estado.consecutivosPaso >= jugadoresActivos.length) {
    return procesarDominacion(sala);
  }

  // Verificar tranca después del paso
  const hayTranca = verificarTranca(
    sala.estado.jugadores,
    sala.estado.extremoIzquierdo,
    sala.estado.extremoDerecho
  );

  if (hayTranca) {
    return procesarTranca(sala);
  }

  return {
    exito: true,
    sala,
    evento: 'paso',
    detalles: { consecutivos: sala.estado.consecutivosPaso },
  };
}

// Helper: modos que se juegan por parejas
const MODOS_PAREJAS: ModoJuego[] = ['dominicano', 'dominocubano', 'dominoparejas', 'dominovenezuela'];

// Helper: puntos objetivo según modo
function getPuntosObjetivo(modo: ModoJuego): number {
  switch (modo) {
    case 'dominicano': return 200;
    case 'dominocubano': return 200;
    case 'dominoparejas': return 150;
    case 'dominovenezuela': return 100;
    default: return 200;
  }
}

// Helper: rondas necesarias según modo individual
function getRondasObjetivo(modo: ModoJuego): number {
  switch (modo) {
    case 'domino2': return 5;  // Dominó para 2: a 100 pts ~ 5 rondas
    case 'domino3': return 4;
    case 'domino77': return 4;
    case 'rapido': return 3;
    case 'trancado': return 3;
    default: return 3;
  }
}

function procesarRondaGanada(sala: Sala, ganador: Jugador, capicua: boolean): ResultadoJugada {
  sala.estado.ganadorRonda = ganador.id;
  sala.estado.ronda++;

  let puntosGanados = 0;
  const jugadoresActivos = sala.estado.jugadores.filter(j => !j.esEspectador);

  // Sumar puntos de los perdedores
  jugadoresActivos.forEach(j => {
    if (j.id !== ganador.id) {
      puntosGanados += puntosMano(j);
    }
  });

  // Asignar puntos según modo
  if (MODOS_PAREJAS.includes(sala.configuracion.modo)) {
    const equipoGanador = jugadoresActivos.findIndex(j => j.id === ganador.id) % 2;
    if (equipoGanador === 0) {
      sala.estado.puntosEquipo1 += puntosGanados;
    } else {
      sala.estado.puntosEquipo2 += puntosGanados;
    }

    // Verificar si ganó la partida
    const puntosObjetivo = getPuntosObjetivo(sala.configuracion.modo);
    if (sala.estado.puntosEquipo1 >= puntosObjetivo || sala.estado.puntosEquipo2 >= puntosObjetivo) {
      sala.estado.ganadorPartida = ganador.id;
      sala.estado.estado = 'terminado';
      sala.estado.mensajes.push(
        mensajeSistema(
          `¡${ganador.nombre} ganó la partida! ${capicua ? '¡Con Capicúa!' : ''} ¡Qué duro!`
        )
      );
      return { exito: true, sala, evento: 'partida_ganada', detalles: { capicua, puntos: puntosGanados } };
    }
  } else {
    // Modos por rondas (pintintin, individual, trancado, rapido, personalizado, domino2, domino3, domino77)
    const maxRondas = sala.configuracion.reglasPersonalizadas?.maximoPuntos || getRondasObjetivo(sala.configuracion.modo);
    // Contador de rondas ganadas por este jugador
    (ganador as any).rondasGanadas = ((ganador as any).rondasGanadas || 0) + 1;

    if ((ganador as any).rondasGanadas >= maxRondas) {
      sala.estado.ganadorPartida = ganador.id;
      sala.estado.estado = 'terminado';
      sala.estado.mensajes.push(
        mensajeSistema(`¡${ganador.nombre} se llevó la partida! ${capicua ? '¡Con Capicúa!' : ''}`)
      );
      return { exito: true, sala, evento: 'partida_ganada', detalles: { capicua, puntos: puntosGanados } };
    }
  }

  sala.estado.mensajes.push(
    mensajeSistema(`¡${ganador.nombre} dominó! ${capicua ? '¡Capicúa!' : ''} ¡Qué jugada!`)
  );

  // Preparar nueva ronda
  prepararNuevaRonda(sala);

  return { exito: true, sala, evento: 'ronda_ganada', detalles: { capicua, puntos: puntosGanados } };
}

function procesarTranca(sala: Sala): ResultadoJugada {
  sala.estado.esTranca = true;

  // En modo trancado, siempre gana el de menos puntos
  if (sala.configuracion.modo === 'trancado') {
    const ganador = jugadorConMenosPuntos(sala.estado.jugadores);
    if (ganador) {
      sala.estado.ganadorRonda = ganador.id;
      sala.estado.mensajes.push(
        mensajeSistema(`¡Tranque! ${ganador.nombre} gana con menos puntos. ¡Qué mala suerte!`)
      );
      prepararNuevaRonda(sala);
      return { exito: true, sala, evento: 'tranca', detalles: { ganador: ganador.nombre } };
    }
  }

  // En modos por parejas en tranca, comparar puntos por equipo (simplificado: gana equipo con menos puntos totales)
  if (MODOS_PAREJAS.includes(sala.configuracion.modo)) {
    const jugadoresActivos = sala.estado.jugadores.filter(j => !j.esEspectador);
    const puntosEquipo0 = jugadoresActivos.filter((_, i) => i % 2 === 0).reduce((sum, j) => sum + puntosMano(j), 0);
    const puntosEquipo1 = jugadoresActivos.filter((_, i) => i % 2 === 1).reduce((sum, j) => sum + puntosMano(j), 0);
    
    if (puntosEquipo0 !== puntosEquipo1) {
      const equipoGanador = puntosEquipo0 < puntosEquipo1 ? 0 : 1;
      const ganadorEquipo = jugadoresActivos.find((_, i) => i % 2 === equipoGanador);
      if (ganadorEquipo) {
        sala.estado.ganadorRonda = ganadorEquipo.id;
        sala.estado.mensajes.push(
          mensajeSistema(`¡Tranque! Equipo ${equipoGanador + 1} gana con menos puntos.`)
        );
        prepararNuevaRonda(sala);
        return { exito: true, sala, evento: 'tranca', detalles: { ganador: ganadorEquipo.nombre } };
      }
    }
  }

  // En otros modos, tranca = nadie gana, nueva ronda
  sala.estado.mensajes.push(mensajeSistema('¡Tranque! Se cerró la mesa. Nueva ronda.'));
  prepararNuevaRonda(sala);
  return { exito: true, sala, evento: 'tranca' };
}

function procesarDominacion(sala: Sala): ResultadoJugada {
  // En dominación, el último que jugó gana
  const ultimoMovimiento = sala.estado.historialMovimientos[sala.estado.historialMovimientos.length - 1];
  if (!ultimoMovimiento) {
    return procesarTranca(sala);
  }

  const ganador = sala.estado.jugadores.find(j => j.id === ultimoMovimiento.jugadorId);
  if (!ganador) return procesarTranca(sala);

  sala.estado.ganadorRonda = ganador.id;
  sala.estado.mensajes.push(
    mensajeSistema(`¡Dominación! ${ganador.nombre} se llevó todo. ¡Pase redondo!`)
  );

  prepararNuevaRonda(sala);
  return { exito: true, sala, evento: 'dominacion', detalles: { ganador: ganador.nombre } };
}

function prepararNuevaRonda(sala: Sala): void {
  const jugadoresActivos = sala.estado.jugadores.filter(j => !j.esEspectador);
  
  // Generar y repartir nuevas fichas según modo
  const config = getConfigFichas(sala.configuracion.modo, jugadoresActivos.length);
  const todasLasFichas = barajarFichas(config.usarDoble9 ? generarFichasDoble9() : generarFichas());
  const manos = repartirFichas(todasLasFichas, jugadoresActivos.length, config.fichasPorJugador);

  jugadoresActivos.forEach((jugador, index) => {
    jugador.fichas = manos[index];
    // No reseteamos listo para evitar que tengan que confirmar entre rondas
  });

  const indiceInicio = determinarInicio(manos);
  const jugadorInicio = jugadoresActivos[indiceInicio];

  sala.estado.fichasJugadas = [];
  sala.estado.extremoIzquierdo = null;
  sala.estado.extremoDerecho = null;
  sala.estado.turnoActual = jugadorInicio.id;
  sala.estado.consecutivosPaso = 0;
  sala.estado.esCapicua = false;
  sala.estado.esTranca = false;
  sala.estado.historialMovimientos = [];
  sala.estado.historialPasos = [];
  sala.estado.ganadorRonda = null;
  sala.estado.turnoExpiraEn = null;

  sala.estado.mensajes.push(
    mensajeSistema(`Nueva ronda. ${jugadorInicio.nombre} tiene la salida. ¡Dale!`)
  );
}

export function agregarMensaje(
  salaId: string,
  jugadorId: string,
  nombre: string,
  mensaje: string,
  tipo: 'texto' | 'rapido' = 'texto'
): Sala | null {
  const sala = salas.get(salaId);
  if (!sala) return null;

  if (tipo === 'rapido') {
    sala.estado.mensajes.push(mensajeRapido(jugadorId, nombre, mensaje));
  } else {
    sala.estado.mensajes.push({
      id: uuidv4(),
      jugadorId,
      nombre,
      mensaje,
      tipo,
      timestamp: Date.now(),
    });
  }

  // Mantener solo últimos 100 mensajes
  if (sala.estado.mensajes.length > 100) {
    sala.estado.mensajes = sala.estado.mensajes.slice(-100);
  }

  return sala;
}

export function limpiarSalasInactivas(tiempoMaximo: number = 3600000): number {
  const ahora = Date.now();
  let eliminadas = 0;
  salas.forEach((sala, id) => {
    // Limpiar salas en espera viejas o partidas terminadas
    if (ahora - sala.creadaEn > tiempoMaximo && (sala.estado.estado === 'esperando' || sala.estado.estado === 'terminado')) {
      salas.delete(id);
      eliminadas++;
    }
  });
  return eliminadas;
}

export function marcarDesconectado(salaId: string, jugadorId: string): Sala | null {
  const sala = salas.get(salaId);
  if (!sala) return null;

  const jugador = sala.estado.jugadores.find(j => j.id === jugadorId);
  if (jugador) {
    jugador.desconectadoEn = Date.now();
  }
  return sala;
}

export function intentarReconexion(
  salaId: string,
  jugadorId: string,
  socketId: string
): { exito: boolean; sala?: Sala; reconectado: boolean; error?: string } {
  const sala = salas.get(salaId);
  if (!sala) return { exito: false, reconectado: false, error: 'Sala no encontrada' };

  const jugador = sala.estado.jugadores.find(j => j.id === jugadorId);
  if (!jugador) return { exito: false, reconectado: false, error: 'No estabas en esta sala' };

  if (jugador.desconectadoEn) {
    jugador.socketId = socketId;
    delete jugador.desconectadoEn;
    return { exito: true, sala, reconectado: true };
  }

  // Ya estaba conectado, solo actualizamos socket
  jugador.socketId = socketId;
  return { exito: true, sala, reconectado: false };
}

export function convertirJugadorABotTemporal(
  salaId: string,
  jugadorId: string
): { exito: boolean; jugador?: Jugador; error?: string } {
  const sala = salas.get(salaId);
  if (!sala) return { exito: false, error: 'Sala no encontrada' };

  const jugador = sala.estado.jugadores.find(j => j.id === jugadorId);
  if (!jugador) return { exito: false, error: 'Jugador no encontrado' };
  if (jugador.esBot) return { exito: false, error: 'El jugador ya es un bot' };

  jugador.nombreOriginal = jugador.nombre;
  jugador.nombre = jugador.nombre + ' (Bot)';
  jugador.esBot = true;
  jugador.esBotTemporal = true;
  jugador.socketId = '';
  jugador.desconectadoEn = Date.now();

  console.log(`🤖 Bot takeover: ${jugador.nombreOriginal} → ${jugador.nombre} en sala ${salaId}`);
  return { exito: true, jugador };
}

export function revertirBotAJugador(
  salaId: string,
  jugadorId: string,
  socketId: string
): { exito: boolean; jugador?: Jugador; error?: string } {
  const sala = salas.get(salaId);
  if (!sala) return { exito: false, error: 'Sala no encontrada' };

  const jugador = sala.estado.jugadores.find(j => j.id === jugadorId);
  if (!jugador) return { exito: false, error: 'Jugador no encontrado' };
  if (!jugador.esBotTemporal) return { exito: false, error: 'El jugador no es un bot temporal' };

  jugador.nombre = jugador.nombreOriginal || jugador.nombre;
  jugador.esBot = false;
  jugador.esBotTemporal = false;
  jugador.socketId = socketId;
  delete jugador.desconectadoEn;

  console.log(`👤 Bot revertido: ${jugador.nombre} recuperó control en sala ${salaId}`);
  return { exito: true, jugador };
}

export function limpiarJugadoresDesconectados(timeoutMs: number = 60000): number {
  const ahora = Date.now();
  let eliminados = 0;

  salas.forEach((sala, salaId) => {
    const desconectados = sala.estado.jugadores.filter(j => {
      if (!j.desconectadoEn) return false;
      // Bots temporales tienen el doble de tiempo para reconectar
      const timeout = j.esBotTemporal ? timeoutMs * 2 : timeoutMs;
      return (ahora - j.desconectadoEn) > timeout;
    });

    for (const jugador of desconectados) {
      sala.estado.jugadores = sala.estado.jugadores.filter(j => j.id !== jugador.id);
      sala.estado.mensajes.push(
        mensajeSistema(`${jugador.nombre} se durmió en la mesa. Se fue por inactividad.`)
      );
      eliminados++;

      // Si no quedan jugadores activos, eliminar sala
      const activos = sala.estado.jugadores.filter(j => !j.esEspectador && !j.desconectadoEn);
      if (activos.length === 0) {
        salas.delete(salaId);
        break;
      }

      // Si el anfitrión se fue, reasignar
      if (sala.anfitrionId === jugador.id) {
        const nuevoAnfitrion = activos[0];
        if (nuevoAnfitrion) {
          sala.anfitrionId = nuevoAnfitrion.id;
        }
      }
    }
  });

  return eliminados;
}

export function obtenerSalaDelJugador(jugadorId: string): Sala | undefined {
  for (const sala of salas.values()) {
    if (sala.estado.jugadores.some(j => j.id === jugadorId)) {
      return sala;
    }
  }
  return undefined;
}

export function buscarJugadorPorSocketId(socketId: string): { sala: Sala; jugador: Jugador } | undefined {
  for (const sala of salas.values()) {
    const jugador = sala.estado.jugadores.find(j => j.socketId === socketId);
    if (jugador) {
      return { sala, jugador };
    }
  }
  return undefined;
}

export function agregarBot(salaId: string, nivel: NivelBot = 'normal'): { exito: boolean; sala?: Sala; error?: string } {
  const sala = salas.get(salaId);
  if (!sala) return { exito: false, error: 'Sala no encontrada' };

  const jugadoresActivos = sala.estado.jugadores.filter(j => !j.esEspectador);
  if (jugadoresActivos.length >= sala.configuracion.maxJugadores) {
    return { exito: false, error: 'La sala está llena' };
  }

  const botId = `bot-${uuidv4()}`;
  const bot = generarBot(botId, jugadoresActivos.length);
  bot.listo = true;
  sala.estado.jugadores.push(bot);

  sala.estado.mensajes.push(
    mensajeSistema(`${bot.nombre} (Bot) llegó a la mesa. ¡Dale!`)
  );

  return { exito: true, sala };
}

export function agregarBots(salaId: string, cantidad: number, nivel: NivelBot = 'normal'): { exito: boolean; sala?: Sala; error?: string } {
  const sala = salas.get(salaId);
  if (!sala) return { exito: false, error: 'Sala no encontrada' };

  const jugadoresActivos = sala.estado.jugadores.filter(j => !j.esEspectador);
  const espaciosDisponibles = sala.configuracion.maxJugadores - jugadoresActivos.length;
  const botsAAgregar = Math.min(cantidad, espaciosDisponibles);

  for (let i = 0; i < botsAAgregar; i++) {
    const resultado = agregarBot(salaId, nivel);
    if (!resultado.exito) return resultado;
  }

  return { exito: true, sala };
}

export function ejecutarTurnoBot(
  salaId: string,
  jugadorId: string
): { exito: boolean; fichaId?: string; extremo?: 'izquierda' | 'derecha'; pasar?: boolean; error?: string } {
  const sala = salas.get(salaId);
  if (!sala) return { exito: false, error: 'Sala no encontrada' };

  const jugador = sala.estado.jugadores.find(j => j.id === jugadorId);
  if (!jugador || !jugador.esBot) return { exito: false, error: 'No es un bot' };
  if (sala.estado.turnoActual !== jugadorId) return { exito: false, error: 'No es su turno' };

  if (debePasarBot(jugador, sala)) {
    return { exito: true, pasar: true };
  }

  const metodoIA = sala.configuracion.metodoIA || 'clasico';
  let jugada;

  if (metodoIA === 'probabilistico') {
    jugada = calcularJugadaBotProbabilistico(jugador, sala);
  } else {
    jugada = calcularJugadaBot(jugador, sala, 'normal');
  }

  if (!jugada) {
    return { exito: true, pasar: true };
  }

  return { exito: true, fichaId: jugada.fichaId, extremo: jugada.extremo };
}

export function obtenerEstadoParaJugador(sala: Sala, jugadorId: string): Partial<EstadoMesa> {
  const jugador = sala.estado.jugadores.find(j => j.id === jugadorId);
  if (!jugador) {
    // Espectador: ve todas las fichas ocultas (NO revelar fichas de nadie)
    return {
      ...sala.estado,
      turnoExpiraEn: sala.estado.turnoExpiraEn,
      jugadores: sala.estado.jugadores.map(j => ({
        ...j,
        fichas: j.fichas.map(() => ({ id: 'oculto', izquierda: -1, derecha: -1 })),
      })),
    };
  }

  // Jugador: ve sus fichas, las de los demás ocultas
  return {
    ...sala.estado,
    turnoExpiraEn: sala.estado.turnoExpiraEn,
    jugadores: sala.estado.jugadores.map(j => ({
      ...j,
      fichas: j.id === jugadorId || j.esEspectador ? j.fichas : j.fichas.map(() => ({ id: 'oculto', izquierda: -1, derecha: -1 })),
    })),
  };
}

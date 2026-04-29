import { Ficha, Jugador, Movimiento, EstadoMesa, MensajeChat } from '../types';
import { v4 as uuidv4 } from 'uuid';

// ============================================================
// DEBUGGING / LOGGING
// ============================================================
let DEBUG_DOMINO = process.env.DEBUG_DOMINO === 'true';

export function setDebugDomino(valor: boolean) {
  DEBUG_DOMINO = valor;
}

function debugLog(...args: unknown[]) {
  if (DEBUG_DOMINO) {
    console.log('[DOMINO]', ...args);
  }
}

// ============================================================
// PINTINTIN - MOTOR DE DOMINO REAL (Basado en reglas dominicanas)
// ============================================================
// Reglas investigadas y verificadas:
// - 28 fichas doble-6 (0-0 hasta 6-6)
// - 4 jugadores, todos contra todos (no por parejas)
// - 7 fichas cada uno, NO hay pozo/pila (se reparten las 28)
// - Salida: quien tiene el doble mas alto (preferido doble 6)
// - Turnos en sentido horario (a la derecha)
// - Si no puedes jugar -> PASAS (no robas fichas)
// - Capicua: ultima ficha del jugador que puede ir por AMBOS extremos,
//            y NO es doble -> doble premio
// - Tranca: nadie puede jugar. Gana quien tiene MENOS puntos en mano.
// - Pase con ficha: penalizacion si pasas teniendo jugada valida
// - Cada mano es independiente (apuestas, no acumulacion de puntos)
// ============================================================

// Genera las 28 fichas del domino doble-6
export function generarFichas(): Ficha[] {
  const fichas: Ficha[] = [];
  for (let i = 0; i <= 6; i++) {
    for (let j = i; j <= 6; j++) {
      fichas.push({
        id: uuidv4(),
        izquierda: i,
        derecha: j,
      });
    }
  }
  return fichas;
}

// Genera las 55 fichas del domino doble-9
export function generarFichasDoble9(): Ficha[] {
  const fichas: Ficha[] = [];
  for (let i = 0; i <= 9; i++) {
    for (let j = i; j <= 9; j++) {
      fichas.push({
        id: uuidv4(),
        izquierda: i,
        derecha: j,
      });
    }
  }
  return fichas;
}

// Baraja las fichas (Fisher-Yates)
export function barajarFichas(fichas: Ficha[]): Ficha[] {
  const copia = [...fichas];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// Reparte fichas a cada jugador según configuración
export function repartirFichas(fichas: Ficha[], numJugadores: number, fichasPorJugador?: number): Ficha[][] {
  if (numJugadores < 2 || numJugadores > 4) {
    throw new Error('Se requieren 2-4 jugadores');
  }
  const manos: Ficha[][] = [];
  const copia = [...fichas];
  const cantidad = fichasPorJugador ?? Math.floor(fichas.length / numJugadores);
  for (let i = 0; i < numJugadores; i++) {
    manos.push(copia.splice(0, cantidad));
  }
  return manos;
}

// Determina quien empieza: el que tenga el DOBLE mas alto
// Si nadie tiene doble, el que tenga la ficha con mayor suma
export function determinarInicio(manos: Ficha[][]): number {
  let mejorJugador = 0;
  let mejorDoble: Ficha | null = null;

  // Primero buscar dobles
  for (let i = 0; i < manos.length; i++) {
    const dobles = manos[i].filter(f => f.izquierda === f.derecha);
    if (dobles.length > 0) {
      const mayorDoble = dobles.reduce((a, b) =>
        a.izquierda > b.izquierda ? a : b
      );
      if (!mejorDoble || mayorDoble.izquierda > mejorDoble.izquierda) {
        mejorDoble = mayorDoble;
        mejorJugador = i;
      }
    }
  }

  // Si hay doble, el doble mas alto sale
  if (mejorDoble) {
    return mejorJugador;
  }

  // Si nadie tiene doble, la ficha con mayor suma
  let mayorSuma = -1;
  for (let i = 0; i < manos.length; i++) {
    const mayor = manos[i].reduce((a, b) =>
      (a.izquierda + a.derecha) > (b.izquierda + b.derecha) ? a : b
    );
    const suma = mayor.izquierda + mayor.derecha;
    if (suma > mayorSuma) {
      mayorSuma = suma;
      mejorJugador = i;
    }
  }

  return mejorJugador;
}

// ============================================================
// VALIDACION DE JUGADAS
// ============================================================

interface ValidacionJugada {
  valido: boolean;
  lados: ('izquierda' | 'derecha')[];
  fichaVolteada?: boolean;
}

/**
 * Valida si una ficha puede jugarse en los extremos actuales.
 * Retorna los lados donde es valida y si necesita voltearse.
 */
export function puedeJugarFicha(
  ficha: Ficha,
  extremoIzquierdo: number | null,
  extremoDerecho: number | null
): ValidacionJugada {
  // Primera ficha del juego: cualquiera es valida
  if (extremoIzquierdo === null && extremoDerecho === null) {
    debugLog(`VALIDA (primera ficha): [${ficha.izquierda}|${ficha.derecha}]`);
    return { valido: true, lados: ['izquierda', 'derecha'] };
  }

  const lados: ('izquierda' | 'derecha')[] = [];

  // Para el extremo izquierdo, la ficha puede emparejar si:
  // - su izquierda coincide con el extremo (no se voltea)
  // - su derecha coincide con el extremo (se voltea)
  if (extremoIzquierdo !== null) {
    if (ficha.izquierda === extremoIzquierdo || ficha.derecha === extremoIzquierdo) {
      lados.push('izquierda');
    }
  }

  // Para el extremo derecho, la ficha puede emparejar si:
  // - su derecha coincide con el extremo (no se voltea)
  // - su izquierda coincide con el extremo (se voltea)
  if (extremoDerecho !== null) {
    if (ficha.derecha === extremoDerecho || ficha.izquierda === extremoDerecho) {
      lados.push('derecha');
    }
  }

  const resultado = { valido: lados.length > 0, lados };

  if (!resultado.valido) {
    debugLog(`INVALIDA: [${ficha.izquierda}|${ficha.derecha}] vs extremos (${extremoIzquierdo}|${extremoDerecho})`);
  } else {
    debugLog(`VALIDA: [${ficha.izquierda}|${ficha.derecha}] vs extremos (${extremoIzquierdo}|${extremoDerecho}) → lados: ${lados.join(',')}`);
  }

  return resultado;
}

/**
 * Verifica si un jugador puede jugar alguna ficha valida.
 */
export function puedeJugar(
  jugador: Jugador,
  extremoIzquierdo: number | null,
  extremoDerecho: number | null
): boolean {
  if (extremoIzquierdo === null && extremoDerecho === null) {
    return jugador.fichas.length > 0;
  }
  return jugador.fichas.some(f => puedeJugarFicha(f, extremoIzquierdo, extremoDerecho).valido);
}

/**
 * Verifica si un jugador esta PASANDO con ficha (tiene jugada valida pero pasa).
 * Esto es una falta grave en domino real.
 */
export function estaPasandoConFicha(
  jugador: Jugador,
  extremoIzquierdo: number | null,
  extremoDerecho: number | null
): boolean {
  return puedeJugar(jugador, extremoIzquierdo, extremoDerecho);
}

// ============================================================
// CALCULO DE EXTREMOS
// ============================================================

/**
 * Calcula el nuevo extremo despues de jugar una ficha.
 * @param ficha - La ficha jugada
 * @param extremoActual - El numero del extremo donde se coloca
 * @param lado - 'izquierda' o 'derecha' del tablero
 * @returns El nuevo numero del extremo
 */
export function nuevoExtremo(
  ficha: Ficha,
  extremoActual: number,
  lado: 'izquierda' | 'derecha'
): number {
  let resultado: number;
  let volteada: boolean;

  if (lado === 'izquierda') {
    // Si la derecha de la ficha coincide con el extremo izquierdo actual,
    // el nuevo extremo izquierdo sera la izquierda de la ficha (sin voltear)
    // Si la izquierda de la ficha coincide, se voltea y el nuevo extremo es la derecha
    volteada = ficha.izquierda === extremoActual;
    resultado = volteada ? ficha.derecha : ficha.izquierda;
  } else {
    // lado === 'derecha'
    // Si la izquierda de la ficha coincide con el extremo derecho actual,
    // el nuevo extremo derecho sera la derecha de la ficha (sin voltear)
    // Si la derecha de la ficha coincide, se voltea y el nuevo extremo es la izquierda
    volteada = ficha.derecha === extremoActual;
    resultado = volteada ? ficha.izquierda : ficha.derecha;
  }

  debugLog(`NUEVO_EXTREMO: [${ficha.izquierda}|${ficha.derecha}] por ${lado}, extremoActual=${extremoActual} → volteada=${volteada}, nuevo=${resultado}`);
  return resultado;
}

/**
 * Obtiene el valor real del extremo izquierdo de la mesa.
 */
export function obtenerExtremoIzquierdo(fichasJugadas: Ficha[]): number | null {
  if (fichasJugadas.length === 0) return null;
  const primera = fichasJugadas[0];
  return primera.volteada ? primera.derecha : primera.izquierda;
}

/**
 * Obtiene el valor real del extremo derecho de la mesa.
 */
export function obtenerExtremoDerecho(fichasJugadas: Ficha[]): number | null {
  if (fichasJugadas.length === 0) return null;
  const ultima = fichasJugadas[fichasJugadas.length - 1];
  return ultima.volteada ? ultima.izquierda : ultima.derecha;
}

// ============================================================
// REGLAS ESPECIALES: CAPICUA
// ============================================================

/**
 * Verifica si una jugada es CAPICUA.
 * 
 * REGLA REAL: Capicua ocurre cuando:
 * 1. Es la ULTIMA ficha del jugador (se quedo sin fichas)
 * 2. La ficha jugada puede ser colocada por AMBOS extremos del tablero
 * 3. La ficha NO es un doble
 * 
 * NOTA: No confundir con que los extremos de la mesa coincidan.
 * La capicua es sobre la ULTIMA FICHA del ganador, no sobre el estado del tablero.
 */
export function esCapicua(
  fichaJugada: Ficha,
  extremoIzquierdo: number | null,
  extremoDerecho: number | null,
  esUltimaFicha: boolean
): boolean {
  // No hay capicua si no es la ultima ficha
  if (!esUltimaFicha) return false;

  // No hay capicua con dobles
  if (fichaJugada.izquierda === fichaJugada.derecha) return false;

  // La ficha debe poder colocarse por AMBOS extremos
  // Es decir, ambos lados de la ficha coinciden con los extremos del tablero
  const validacionIzq = puedeJugarFicha(fichaJugada, extremoIzquierdo, null);
  const validacionDer = puedeJugarFicha(fichaJugada, null, extremoDerecho);

  // La ficha debe ser valida tanto por izquierda como por derecha
  const puedeIzq = validacionIzq.valido && validacionIzq.lados.includes('izquierda');
  const puedeDer = validacionDer.valido && validacionDer.lados.includes('derecha');

  return puedeIzq && puedeDer;
}

// ============================================================
// TRANCA / BLOQUEO
// ============================================================

/**
 * Verifica si hay TRANCA (ningun jugador activo puede jugar).
 * 
 * REGLA REAL: Tranca cuando TODOS los jugadores que aun tienen fichas
 * no pueden colocar ninguna.
 */
export function verificarTranca(
  jugadores: Jugador[],
  extremoIzquierdo: number | null,
  extremoDerecho: number | null
): boolean {
  if (extremoIzquierdo === null || extremoDerecho === null) return false;

  const jugadoresConFichas = jugadores.filter(j => !j.esEspectador && j.fichas.length > 0);
  if (jugadoresConFichas.length === 0) return false;

  return jugadoresConFichas.every(j => !puedeJugar(j, extremoIzquierdo, extremoDerecho));
}

// ============================================================
// PUNTUACION
// ============================================================

/**
 * Calcula los puntos de una ficha (suma de sus dos valores).
 */
export function puntosFicha(ficha: Ficha): number {
  return ficha.izquierda + ficha.derecha;
}

/**
 * Calcula los puntos totales de la mano de un jugador.
 */
export function puntosMano(jugador: Jugador): number {
  return jugador.fichas.reduce((sum, f) => sum + puntosFicha(f), 0);
}

/**
 * Encuentra el jugador con menos puntos (para resolver trancas).
 */
export function jugadorConMenosPuntos(jugadores: Jugador[]): Jugador | null {
  const activos = jugadores.filter(j => !j.esEspectador && j.fichas.length > 0);
  if (activos.length === 0) return null;
  return activos.reduce((min, j) =>
    puntosMano(j) < puntosMano(min) ? j : min
  );
}

/**
 * Calcula la suma de puntos de todos los perdedores.
 * En Pintintin, el ganador cobra los puntos de los perdedores.
 */
export function calcularPagoRonda(
  ganador: Jugador,
  jugadores: Jugador[],
  apuestaBase: number
): number {
  const perdedores = jugadores.filter(
    j => !j.esEspectador && j.id !== ganador.id
  );
  const puntosPerdedores = perdedores.reduce((sum, j) => sum + puntosMano(j), 0);
  return puntosPerdedores * apuestaBase;
}

// ============================================================
// UTILIDADES
// ============================================================

/**
 * Verifica si alguien se quedo sin fichas (gano la ronda).
 */
export function alguienGanoRonda(jugadores: Jugador[]): Jugador | null {
  const activos = jugadores.filter(j => !j.esEspectador);
  return activos.find(j => j.fichas.length === 0) || null;
}

/**
 * Calcula el siguiente turno en sentido horario.
 */
export function siguienteTurno(turnoActual: number, numJugadores: number): number {
  return (turnoActual + 1) % numJugadores;
}

// ============================================================
// MENSAJES DEL SISTEMA
// ============================================================

export function mensajeSistema(texto: string): MensajeChat {
  return {
    id: uuidv4(),
    jugadorId: 'sistema',
    nombre: 'Sistema',
    mensaje: texto,
    tipo: 'sistema',
    timestamp: Date.now(),
  };
}

export function mensajeRapido(jugadorId: string, nombre: string, tipo: string): MensajeChat {
  const mensajes: Record<string, string> = {
    paso: '¡Boudé!',
    tengo: '¡Te tengo!',
    capicua: '¡Capicúa!',
    dale: '¡Dale!',
    buena: '¡Buena!',
    vamos: '¡Vamos!',
    tranque: '¡Tranque!',
    mala: '¡Mala suerte!',
    complicado: '¡Está complicao!',
    pase_redondo: '¡Pase redondo, papá!',
  };
  return {
    id: uuidv4(),
    jugadorId,
    nombre,
    mensaje: mensajes[tipo] || tipo,
    tipo: 'rapido',
    timestamp: Date.now(),
  };
}

// ============================================================
// PUNTOS DE SALIDA (Regla de patio dominicano)
// ============================================================

/**
 * Verifica si la jugada de salida otorga puntos de salida.
 * 
 * REGLA: Si al colocar la primera ficha, el oponente inmediato
 * (el de la derecha, siguiente turno) no puede jugar, se otorgan
 * puntos de salida al jugador que salio.
 */
export function verificarPuntosSalida(
  jugadorSalida: Jugador,
  siguienteJugador: Jugador,
  fichaSalida: Ficha
): boolean {
  // El siguiente jugador no puede jugar despues de la salida
  const validacion = puedeJugarFicha(fichaSalida, fichaSalida.izquierda, fichaSalida.derecha);
  // Simplificacion: verificamos si el siguiente jugador tiene alguna ficha que coincida
  // con los extremos que dejo la ficha de salida
  const puedeSiguiente = puedeJugar(siguienteJugador, fichaSalida.izquierda, fichaSalida.derecha);
  return !puedeSiguiente;
}

// ============================================================
// EJEMPLO DE PARTIDA SIMULADA (para testing)
// ============================================================

export function simularPartidaPintintin(): string {
  const log: string[] = [];
  log.push('=== SIMULACION PARTIDA PINTINTIN ===');

  // Crear 4 jugadores
  const jugadores: Jugador[] = [
    { id: 'j1', socketId: 's1', nombre: 'Ana', avatar: '', saldo: 1000, fichas: [], esEspectador: false, listo: true },
    { id: 'j2', socketId: 's2', nombre: 'Ben', avatar: '', saldo: 1000, fichas: [], esEspectador: false, listo: true },
    { id: 'j3', socketId: 's3', nombre: 'Carlos', avatar: '', saldo: 1000, fichas: [], esEspectador: false, listo: true },
    { id: 'j4', socketId: 's4', nombre: 'Diana', avatar: '', saldo: 1000, fichas: [], esEspectador: false, listo: true },
  ];

  // Generar y repartir fichas
  const todas = barajarFichas(generarFichas());
  const manos = repartirFichas(todas, 4);
  jugadores.forEach((j, i) => { j.fichas = manos[i]; });

  log.push(`Fichas repartidas: 7 a cada jugador (${jugadores.length} jugadores)`);

  // Determinar quien sale
  const indiceInicio = determinarInicio(manos);
  const jugadorInicio = jugadores[indiceInicio];
  const dobleInicio = manos[indiceInicio].find(f => f.izquierda === f.derecha);
  log.push(`Sale ${jugadorInicio.nombre} con ${dobleInicio ? `[${dobleInicio.izquierda}|${dobleInicio.derecha}]` : 'ficha alta'}`);

  // Estado inicial
  const estado: EstadoMesa = {
    fichasJugadas: [],
    extremoIzquierdo: null,
    extremoDerecho: null,
    turnoActual: jugadorInicio.id,
    jugadores,
    ronda: 1,
    puntosEquipo1: 0,
    puntosEquipo2: 0,
    historialMovimientos: [],
    historialPasos: [],
    consecutivosPaso: 0,
    estado: 'jugando',
    ganadorRonda: null,
    ganadorPartida: null,
    esCapicua: false,
    esTranca: false,
    mensajes: [],
  };

  // Simular algunas jugadas
  let turnoActual = indiceInicio;
  let jugadas = 0;
  const maxJugadas = 50; // Limite de seguridad

  while (jugadas < maxJugadas) {
    const jugador = jugadores[turnoActual];
    const extIzq = estado.extremoIzquierdo;
    const extDer = estado.extremoDerecho;

    // Buscar primera ficha jugable
    const fichaJugable = jugador.fichas.find(f =>
      puedeJugarFicha(f, extIzq, extDer).valido
    );

    if (fichaJugable) {
      const validacion = puedeJugarFicha(fichaJugable, extIzq, extDer);
      const extremo = validacion.lados[0];

      // Remover ficha de la mano
      jugador.fichas = jugador.fichas.filter(f => f.id !== fichaJugable.id);

      // Calcular si necesita voltearse
      // Por izquierda: el extremo izquierdo actual debe coincidir con el lado DERECHO de la ficha nueva.
      //   Si ficha.izquierda ya coincide, necesitamos voltear para que quede a la derecha.
      // Por derecha: el extremo derecho actual debe coincidir con el lado IZQUIERDO de la ficha nueva.
      //   Si ficha.derecha ya coincide, necesitamos voltear para que quede a la izquierda.
      let volteada = false;
      if (extremo === 'izquierda') {
        volteada = fichaJugable.izquierda === extIzq;
      } else {
        volteada = fichaJugable.derecha === extDer;
      }

      const fichaJugada = { ...fichaJugable, volteada };

      // Colocar en el tablero
      if (extremo === 'izquierda') {
        estado.fichasJugadas.unshift(fichaJugada);
      } else {
        estado.fichasJugadas.push(fichaJugada);
      }

      // Actualizar extremos
      if (extIzq === null && extDer === null) {
        estado.extremoIzquierdo = fichaJugable.izquierda;
        estado.extremoDerecho = fichaJugable.derecha;
      } else if (extremo === 'izquierda') {
        estado.extremoIzquierdo = nuevoExtremo(fichaJugable, extIzq!, 'izquierda');
      } else {
        estado.extremoDerecho = nuevoExtremo(fichaJugable, extDer!, 'derecha');
      }

      // Verificar capicua (solo si es ultima ficha)
      const esCapicuaResult = esCapicua(
        fichaJugable,
        extIzq,
        extDer,
        jugador.fichas.length === 0
      );

      log.push(`  ${jugador.nombre} juega [${fichaJugable.izquierda}|${fichaJugable.derecha}] por ${extremo}${volteada ? ' (volteada)' : ''}${esCapicuaResult ? ' -> CAPICUA!' : ''}`);

      // Verificar si gano
      if (jugador.fichas.length === 0) {
        log.push(`  >>> ${jugador.nombre} GANA LA RONDA!`);
        const pago = calcularPagoRonda(jugador, jugadores, 10);
        log.push(`  >>> Cobra ${pago} puntos de los perdedores`);
        break;
      }
    } else {
      log.push(`  ${jugador.nombre} PASA (no tiene fichas)`);
      estado.consecutivosPaso++;

      // Verificar tranca
      const hayTranca = verificarTranca(jugadores, extIzq, extDer);
      if (hayTranca) {
        log.push('  >>> TRANCA! Nadie puede jugar');
        const ganadorTranca = jugadorConMenosPuntos(jugadores);
        if (ganadorTranca) {
          log.push(`  >>> ${ganadorTranca.nombre} gana por menos puntos: ${puntosMano(ganadorTranca)}`);
          const pago = calcularPagoRonda(ganadorTranca, jugadores, 10);
          log.push(`  >>> Cobra ${pago} puntos`);
        }
        break;
      }
    }

    // Siguiente turno
    turnoActual = siguienteTurno(turnoActual, 4);
    jugadas++;
  }

  log.push('=== FIN SIMULACION ===');
  return log.join('\n');
}

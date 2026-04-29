// =============================================================================
// SIMULADOR DE PARTIDAS DE DOMINÓ
// =============================================================================
//
//  Corre partidas completas en memoria sin necesidad de sockets ni red.
//  Útil para:
//    - Balancear estrategias de bots
//    - Generar datasets de jugadas
//    - Medir winrates de personalidades
//    - Encontrar bugs en el motor de reglas
//
// =============================================================================

import { Ficha, Jugador, Sala, Paso } from '../types';
import {
  generarFichas,
  barajarFichas,
  repartirFichas,
  determinarInicio,
  esCapicua,
  verificarTranca,
  puntosMano,
  jugadorConMenosPuntos,
  siguienteTurno,
} from './dominoEngine';
import { calcularJugadaBot, debePasarBot, generarBot } from './botEngine';
import {
  personalidadAleatoria,
} from './botPersonality';

export interface ResultadoSimulacion {
  ganadorPartida: string | null;
  rondasJugadas: number;
  puntosFinales: Record<string, number>;
  historial: string[];
  duracionMs: number;
}

export interface ConfigSimulacion {
  jugadores: { id: string; nombre: string; esBot: boolean; personalidad?: string }[];
  maxRondas: number;
  maxPuntos: number;
  verbose: boolean;
}

const NOMBRES_HUMANOS = [
  'ElPela', 'Tito', 'Cachito', 'Momo', 'Chino',
  'Papo', 'Tato', 'Lalo', 'Bebo', 'Fefa',
];

export function crearConfigBots(cantidad: number): ConfigSimulacion['jugadores'] {
  const jugadores = [];
  for (let i = 0; i < cantidad; i++) {
    jugadores.push({
      id: `bot-${i}`,
      nombre: NOMBRES_HUMANOS[i % NOMBRES_HUMANOS.length],
      esBot: true,
      personalidad: personalidadAleatoria(),
    });
  }
  return jugadores;
}

/**
 * Simula una partida completa de dominó.
 */
export function simularPartida(config: ConfigSimulacion): ResultadoSimulacion {
  const inicio = Date.now();
  const log: string[] = [];

  function println(msg: string) {
    if (config.verbose) console.log(msg);
    log.push(msg);
  }

  // Crear jugadores
  const jugadores: Jugador[] = config.jugadores.map((cfg, i) => ({
    ...generarBot(cfg.id, i, cfg.personalidad),
    nombre: cfg.nombre,
    id: cfg.id,
  }));

  // Estado inicial
  const puntos: Record<string, number> = {};
  for (const j of jugadores) puntos[j.id] = 0;

  let ronda = 1;
  let ganadorPartida: string | null = null;

  while (ronda <= config.maxRondas && !ganadorPartida) {
    println(`\n=== RONDA ${ronda} ===`);

    // Repartir
    const fichas = barajarFichas(generarFichas());
    const repartidas = repartirFichas(fichas, jugadores.length);
    for (let i = 0; i < jugadores.length; i++) {
      jugadores[i].fichas = repartidas[i];
      println(`${jugadores[i].nombre}: ${repartidas[i].length} fichas`);
    }

    // Determinar inicio (recibe manos, devuelve índice)
    const indiceInicio = determinarInicio(repartidas);
    println(`Sale: ${jugadores[indiceInicio].nombre}`);

    // Estado de mesa
    const fichasJugadas: Ficha[] = [];
    let extremoIzquierdo: number | null = null;
    let extremoDerecho: number | null = null;
    let turnoActual = indiceInicio;
    let consecutivosPaso = 0;
    const historialPasos: Paso[] = [];

    // Jugar ronda
    while (true) {
      const jugador = jugadores[turnoActual];

      // Verificar si alguien ganó la ronda (se quedó sin fichas)
      if (jugador.fichas.length === 0) {
        const ultimaFicha = fichasJugadas[fichasJugadas.length - 1];
        const capicua = esCapicua(ultimaFicha, extremoIzquierdo, extremoDerecho, true);
        // Sumar puntos de los perdedores
        let pts = 0;
        for (const j of jugadores) {
          if (j.id !== jugador.id) pts += puntosMano(j);
        }
        if (capicua) pts *= 2;
        puntos[jugador.id] += pts;
        println(`${jugador.nombre} GANA la ronda${capicua ? ' (¡CAPICÚA!)' : ''} +${pts}pts`);
        break;
      }

      // Verificar tranca
      const hayTranca = verificarTranca(jugadores, extremoIzquierdo, extremoDerecho);
      if (hayTranca) {
        const ganadorTranca = jugadorConMenosPuntos(jugadores);
        let pts = 0;
        for (const j of jugadores) pts += puntosMano(j);
        if (ganadorTranca) {
          puntos[ganadorTranca.id] += pts;
          println(`TRANCA → ${ganadorTranca.nombre} gana +${pts}pts`);
        } else {
          println('TRANCA → Empate, nadie suma');
        }
        break;
      }

      // Verificar dominación (todos pasaron)
      if (consecutivosPaso >= jugadores.length) {
        const ganadorDom = jugadorConMenosPuntos(jugadores);
        let pts = 0;
        for (const j of jugadores) pts += puntosMano(j);
        if (ganadorDom) {
          puntos[ganadorDom.id] += pts;
          println(`DOMINACIÓN → ${ganadorDom.nombre} gana +${pts}pts`);
        }
        break;
      }

      // Turno del jugador
      if (jugador.esBot) {
        // Crear sala mínima para el bot
        const salaMinimal: Sala = {
          id: 'sim',
          nombre: 'Simulación',
          anfitrionId: '',
          configuracion: {
            modo: 'pintintin',
            maxJugadores: jugadores.length,
            apuestaBase: 100,
            tiempoTurno: 0,
            privada: true,
            permitirEspectadores: false,
          },
          estado: {
            fichasJugadas,
            extremoIzquierdo,
            extremoDerecho,
            turnoActual: jugador.id,
            jugadores,
            ronda,
            puntosEquipo1: 0,
            puntosEquipo2: 0,
            historialMovimientos: [],
            historialPasos,
            consecutivosPaso,
            estado: 'jugando',
            ganadorRonda: null,
            ganadorPartida: null,
            esCapicua: false,
            esTranca: false,
            mensajes: [],
          },
          creadaEn: Date.now(),
        };

        if (debePasarBot(jugador, salaMinimal)) {
          println(`  ${jugador.nombre}: PASO`);
          historialPasos.push({
            jugadorId: jugador.id,
            extremoIzquierdo,
            extremoDerecho,
            timestamp: Date.now(),
          });
          consecutivosPaso++;
          turnoActual = siguienteTurno(turnoActual, jugadores.length);
          continue;
        }

        // Obtener jugada del motor estratégico
        const resultado = calcularJugadaBot(jugador, salaMinimal, 'dificil');
        if (!resultado) {
          println(`  ${jugador.nombre}: PASO (sin jugada)`);
          consecutivosPaso++;
          turnoActual = siguienteTurno(turnoActual, jugadores.length);
          continue;
        }

        const fichaJugada = jugador.fichas.find(f => f.id === resultado.fichaId);
        if (!fichaJugada) {
          println(`  ERROR: ficha no encontrada`);
          break;
        }

        // Ejecutar jugada
        jugador.fichas = jugador.fichas.filter(f => f.id !== resultado.fichaId);

        const fichaConOrientacion: Ficha = { ...fichaJugada, volteada: false };

        // Calcular orientación (volteada)
        if (extremoIzquierdo === null) {
          // Primera ficha
          extremoIzquierdo = fichaJugada.izquierda;
          extremoDerecho = fichaJugada.derecha;
        } else {
          if (resultado.extremo === 'izquierda') {
            if (fichaJugada.derecha !== extremoIzquierdo) {
              fichaConOrientacion.volteada = true;
            }
            extremoIzquierdo = fichaConOrientacion.volteada
              ? fichaJugada.derecha
              : fichaJugada.izquierda;
          } else {
            if (fichaJugada.izquierda !== extremoDerecho) {
              fichaConOrientacion.volteada = true;
            }
            extremoDerecho = fichaConOrientacion.volteada
              ? fichaJugada.izquierda
              : fichaJugada.derecha;
          }
        }

        fichasJugadas.push(fichaConOrientacion);
        consecutivosPaso = 0;

        println(`  ${jugador.nombre}: [${fichaJugada.izquierda}|${fichaJugada.derecha}] → ${resultado.extremo} (ext: ${extremoIzquierdo}|${extremoDerecho})${resultado.esErrorHumano ? ' [ERRÓNEO]' : ''}`);

        turnoActual = siguienteTurno(turnoActual, jugadores.length);
      }
    }

    // Verificar si alguien ganó la partida
    for (const j of jugadores) {
      if (puntos[j.id] >= config.maxPuntos) {
        ganadorPartida = j.id;
        println(`\n🏆 ${j.nombre} GANA LA PARTIDA con ${puntos[j.id]} puntos`);
        break;
      }
    }

    ronda++;
  }

  return {
    ganadorPartida,
    rondasJugadas: ronda - 1,
    puntosFinales: puntos,
    historial: log,
    duracionMs: Date.now() - inicio,
  };
}

/**
 * Corre N partidas y devuelve estadísticas agregadas.
 */
export function benchmarkBots(
  config: ConfigSimulacion,
  iteraciones: number
): Record<string, { victorias: number; puntosPromedio: number; rondasPromedio: number }> {
  const stats: Record<string, { victorias: number; puntosTotal: number; rondasTotal: number }> = {};

  for (const j of config.jugadores) {
    stats[j.id] = { victorias: 0, puntosTotal: 0, rondasTotal: 0 };
  }

  for (let i = 0; i < iteraciones; i++) {
    const resultado = simularPartida({ ...config, verbose: false });

    if (resultado.ganadorPartida) {
      stats[resultado.ganadorPartida].victorias++;
    }

    for (const [jugadorId, p] of Object.entries(resultado.puntosFinales)) {
      stats[jugadorId].puntosTotal += p;
      stats[jugadorId].rondasTotal += resultado.rondasJugadas;
    }
  }

  const final: Record<string, { victorias: number; puntosPromedio: number; rondasPromedio: number }> = {};
  for (const [id, s] of Object.entries(stats)) {
    final[id] = {
      victorias: s.victorias,
      puntosPromedio: Math.round(s.puntosTotal / iteraciones),
      rondasPromedio: Math.round((s.rondasTotal / iteraciones) * 10) / 10,
    };
  }

  return final;
}

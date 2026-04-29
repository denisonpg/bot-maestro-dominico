import { Ficha, Jugador, Sala } from '../types';
import { puedeJugarFicha, puedeJugar, siguienteTurno, generarFichas } from './dominoEngine';
import {
  PerfilPersonalidad,
  PERFILES,
  calcularTiempoReaccion,
  estaBajoPresion,
  debeCometerError,
  seleccionarJugadaErronea,
} from './botPersonality';

export type NivelBot = 'facil' | 'normal' | 'dificil';

export interface BotConfig {
  nombre: string;
  avatar: string;
  nivel: NivelBot;
  personalidad?: keyof typeof PERFILES;
}

const NOMBRES_BOTS = [
  'ElPela', 'Tito', 'Cachito', 'Momo', 'Chino',
  'Papo', 'Tato', 'Lalo', 'Bebo', 'Fefa',
];

const AVATARES_BOTS = [
  'robot', 'alien', 'ghost', 'skull',
  'zap', 'cpu', 'bot', 'code',
  'hexagon', 'triangle', 'diamond', 'octagon',
];

export function generarBot(id: string, index: number, personalidad?: string): Jugador {
  const nombre = NOMBRES_BOTS[index % NOMBRES_BOTS.length];
  const avatar = AVATARES_BOTS[index % AVATARES_BOTS.length];
  return {
    id,
    socketId: `bot-${id}`,
    nombre,
    avatar,
    saldo: 10000,
    fichas: [],
    esEspectador: false,
    listo: true,
    esBot: true,
    personalidad: personalidad || undefined,
  } as Jugador & { personalidad?: string };
}

// =============================================================================
// INTERFACES
// =============================================================================

export interface JugadaCandidata {
  ficha: Ficha;
  extremo: 'izquierda' | 'derecha';
}

export interface ResultadoBot {
  fichaId: string;
  extremo: 'izquierda' | 'derecha';
  tiempoMs: number;
  esErrorHumano: boolean;
  razon: string;
}

interface JugadaEvaluada {
  ficha: Ficha;
  extremo: 'izquierda' | 'derecha';
  puntos: number;
  razon: string;
}

// =============================================================================
// CLASE BOT — Estado interno + Memoria de rivales
// =============================================================================

export class Bot {
  mano: Ficha[];
  nombre: string;
  id: string;
  perfil: PerfilPersonalidad;

  // Memoria: qué números NO tiene cada rival (basado en sus pasos)
  memoriaRivales: Map<string, Set<number>> = new Map();

  // Fichas jugadas en la mesa (para calcular escasez)
  fichasJugadas: Ficha[] = [];

  // Modelo probabilístico: jugadorId → fichaKey → P(jugador tiene esa ficha)
  probabilidades: Map<string, Map<string, number>> = new Map();

  constructor(
    mano: Ficha[],
    nombre: string,
    id: string,
    personalidad?: string
  ) {
    this.mano = mano;
    this.nombre = nombre;
    this.id = id;
    this.perfil = personalidad && personalidad in PERFILES
      ? PERFILES[personalidad as keyof typeof PERFILES]
      : PERFILES.calculador;
  }

  /**
   * 🧠 MEMORIA: Registrar que un rival pasó con ciertos extremos.
   * Si pasó con extremo X → probablemente NO tiene X.
   */
  registrarPase(jugadorId: string, left: number | null, right: number | null) {
    if (!this.memoriaRivales.has(jugadorId)) {
      this.memoriaRivales.set(jugadorId, new Set());
    }
    const set = this.memoriaRivales.get(jugadorId)!;
    if (left !== null) set.add(left);
    if (right !== null) set.add(right);
  }

  /**
   * Actualizar fichas jugadas en mesa (para calcular escasez).
   */
  actualizarMesa(fichasJugadas: Ficha[]) {
    this.fichasJugadas = fichasJugadas;
  }

  /**
   * Quitar una ficha de la mano después de jugarla.
   */
  quitarFicha(fichaId: string) {
    this.mano = this.mano.filter(f => f.id !== fichaId);
  }

  /**
   * PASO 1: Generar TODAS las combinaciones candidatas desde la mano.
   */
  generarCandidatas(): JugadaCandidata[] {
    const candidatas: JugadaCandidata[] = [];
    for (const ficha of this.mano) {
      candidatas.push({ ficha, extremo: 'izquierda' });
      if (ficha.izquierda !== ficha.derecha) {
        candidatas.push({ ficha, extremo: 'derecha' });
      }
    }
    return candidatas;
  }

  /**
   * PASO 2: Motor de reglas filtra candidatas.
   */
  validarCandidatas(
    candidatas: JugadaCandidata[],
    extIzq: number | null,
    extDer: number | null
  ): JugadaCandidata[] {
    return candidatas.filter(c => {
      const v = puedeJugarFicha(c.ficha, extIzq, extDer);
      return v.valido && v.lados.includes(c.extremo);
    });
  }

  /**
   * PASO 3: IA + Personalidad. Devuelve la jugada elegida o null si pasa.
   */
  elegirJugada(
    extIzq: number | null,
    extDer: number | null,
    bajoPresion: boolean,
    siguienteJugadorId?: string
  ): ResultadoBot | null {

    console.log(`[BOT ${this.nombre}] TURNO | mano:${this.mano.length}f | extremos:(${extIzq}|${extDer})`);

    const candidatas = this.generarCandidatas();
    const validas = this.validarCandidatas(candidatas, extIzq, extDer);

    console.log(`[BOT ${this.nombre}] CANDIDATAS:${candidatas.length} VALIDAS:${validas.length}`);

    if (validas.length === 0) {
      console.log(`[BOT ${this.nombre}] PASA`);
      return null;
    }

    const esDecisionCritica = this.mano.length <= 2 || bajoPresion;
    const tiempoMs = calcularTiempoReaccion(this.perfil, validas.length, esDecisionCritica);

    // Evaluar todas las válidas
    const evaluadas = this.evaluarJugadas(validas, extIzq, extDer, siguienteJugadorId);
    evaluadas.sort((a, b) => b.puntos - a.puntos);

    // ¿Error humano?
    let elegida = evaluadas[0];
    let esErrorHumano = false;
    let razonExtra = '';

    if (debeCometerError(this.perfil, bajoPresion) && evaluadas.length > 1) {
      const erronea = seleccionarJugadaErronea(this.perfil, evaluadas);
      if (erronea) {
        elegida = erronea;
        esErrorHumano = true;
        razonExtra = ` [ERROR HUMANO: ${this.perfil.tipo}]`;
      }
    }

    // Calcular nuevo extremo para log
    const extActual = elegida.extremo === 'izquierda' ? extIzq : extDer;
    const nuevoExt = extActual !== null
      ? this.calcularNuevoExtremo(elegida.ficha, extActual, elegida.extremo)
      : null;
    const nuevoIzq = elegida.extremo === 'izquierda' ? nuevoExt : extIzq;
    const nuevoDer = elegida.extremo === 'derecha' ? nuevoExt : extDer;

    console.log(
      `🤖 ${this.nombre} (${this.perfil.tipo}${esErrorHumano ? ', erróneo' : ''}) ` +
      `juega [${elegida.ficha.izquierda}|${elegida.ficha.derecha}] por ${elegida.extremo} ` +
      `→ extremos (${nuevoIzq}|${nuevoDer}) | ${elegida.razon}${razonExtra} ` +
      `(${elegida.puntos} pts, ${Math.round(tiempoMs)}ms)`
    );

    return {
      fichaId: elegida.ficha.id,
      extremo: elegida.extremo,
      tiempoMs,
      esErrorHumano,
      razon: elegida.razon + razonExtra,
    };
  }

  // =============================================================================
  // EVALUACIÓN ESTRATÉGICA
  // =============================================================================

  private evaluarJugadas(
    jugadasValidas: JugadaCandidata[],
    extIzq: number | null,
    extDer: number | null,
    siguienteJugadorId?: string
  ): JugadaEvaluada[] {

    const conteoMiMano = contarNumerosEnMano(this.mano);
    const fichasRestantes = calcularFichasRestantesPorNumero(this.fichasJugadas, this.mano);
    const totalValidas = jugadasValidas.length;

    return jugadasValidas.map(jv => {
      const nuevoExtremo = extIzq === null && extDer === null
        ? jv.ficha.izquierda // primera ficha, irrelevante
        : this.calcularNuevoExtremo(
            jv.ficha,
            jv.extremo === 'izquierda' ? extIzq! : extDer!,
            jv.extremo
          );

      return this.evaluarJugada(
        jv.ficha,
        jv.extremo,
        nuevoExtremo,
        extIzq,
        extDer,
        conteoMiMano,
        fichasRestantes,
        totalValidas,
        siguienteJugadorId
      );
    });
  }

  private evaluarJugada(
    ficha: Ficha,
    extremo: 'izquierda' | 'derecha',
    nuevoExtremo: number,
    extIzq: number | null,
    extDer: number | null,
    conteoMiMano: Map<number, number>,
    fichasRestantes: Map<number, number>,
    totalValidas: number,
    siguienteJugadorId?: string
  ): JugadaEvaluada {

    let puntos = 0;
    const razones: string[] = [];

    const manoRestante = this.mano.filter(f => f.id !== ficha.id);
    const doblesEnMano = manoRestante.filter(f => f.izquierda === f.derecha).length;

    // ── HEURÍSTICA 1: MODELO PROBABILÍSTICO (bloqueo/ayuda continuo) ──
    if (siguienteJugadorId) {
      const prob = this.probabilidadNumeroEnJugador(nuevoExtremo, siguienteJugadorId);
      // prob = 0 → seguro que no lo tiene (bloqueo total) → +100
      // prob = 1 → seguro que lo tiene (ayuda total) → 0
      const scoreBloqueo = Math.round((1 - prob) * 100);
      puntos += scoreBloqueo;
      puntos += Math.round(scoreBloqueo * this.perfil.modBloqueo);
      if (prob < 0.15) razones.push('BLOQUEO TOTAL');
      else if (prob < 0.35) razones.push('bloqueo probable');
      else if (prob > 0.75) razones.push('ayuda probable');
    }

    // ── HEURÍSTICA 2: JUGAR NÚMEROS FRECUENTES ──
    const numDescartado = extremo === 'izquierda' ? ficha.derecha : ficha.izquierda;
    const cantDescartado = conteoMiMano.get(numDescartado) || 0;
    if (cantDescartado >= 4) { puntos += 60; razones.push('descarta abundante'); }
    else if (cantDescartado >= 3) { puntos += 35; razones.push('descarta frecuente'); }
    else if (cantDescartado === 2) { puntos += 10; }

    // ── HEURÍSTICA 3: GUARDAR DOBLES ──
    const esDoble = ficha.izquierda === ficha.derecha;
    if (esDoble) {
      puntos -= 30 + (ficha.izquierda * 5);
      razones.push(`guarda doble ${ficha.izquierda}`);
      if (totalValidas <= 2 || manoRestante.length <= 2) {
        puntos += 50;
        razones.push('doble al final');
      }
    }
    puntos += Math.round((this.perfil.modDobles * 40) * (esDoble ? 1 : 0));
    if (!esDoble && doblesEnMano >= 3) {
      puntos += 25;
      razones.push('evita dobles');
    }

    // ── HEURÍSTICA 4: EVITAR ABRIR NÚMEROS DÉBILES ──
    const compatiblesNuevoExt = fichasCompatiblesConNumero(manoRestante, nuevoExtremo);
    if (compatiblesNuevoExt === 0) { puntos -= 100; razones.push('ABRE débil'); }
    else if (compatiblesNuevoExt === 1) { puntos -= 40; razones.push('abre riesgoso'); }
    else if (compatiblesNuevoExt >= 3) { puntos += 30; razones.push('abre seguro'); }

    puntos += Math.round((this.perfil.modRiesgo * 50) *
      (compatiblesNuevoExt === 0 ? -1 : compatiblesNuevoExt >= 3 ? 1 : 0));

    // ── BONUS: Última ficha ──
    if (manoRestante.length === 0) {
      puntos += 1000;
      razones.push('¡ULTIMA FICHA!');
    }

    // ── BONUS: Presión temprana ──
    const suma = ficha.izquierda + ficha.derecha;
    if (this.fichasJugadas.length < 8) {
      puntos += suma * 2;
    }

    // Flexibilidad (sirve por ambos lados)
    const v = puedeJugarFicha(ficha, extIzq, extDer);
    if (v.lados.length === 2 && !esDoble) {
      puntos += 15;
      razones.push('flexible');
    }

    return { ficha, extremo, puntos, razon: razones.join(', ') || 'estándar' };
  }

  private calcularNuevoExtremo(
    ficha: Ficha,
    extremoActual: number,
    lado: 'izquierda' | 'derecha'
  ): number {
    if (lado === 'izquierda') {
      return ficha.derecha === extremoActual ? ficha.izquierda : ficha.derecha;
    }
    return ficha.izquierda === extremoActual ? ficha.derecha : ficha.izquierda;
  }

  /**
   * 🧱 BLOQUEA AL RIVAL
   * Determina si jugar esta ficha deja un extremo "malo" para los rivales.
   * Un número es malo cuando:
   * - Quedan pocas fichas de ese número en el juego (escasez global)
   * - Los rivales confirmados no lo tienen (memoria de pasos)
   * - El bot mismo no lo tiene (no puede abrirlo después)
   */
  bloqueaRival(
    ficha: Ficha,
    extremo: 'izquierda' | 'derecha',
    extIzq: number | null,
    extDer: number | null
  ): { esBloqueo: boolean; fuerza: 'total' | 'fuerte' | 'moderado' | 'ninguno'; nuevoExtremo: number } {

    const extremoActual = extremo === 'izquierda' ? extIzq! : extDer!;
    const nuevoExtremo = this.calcularNuevoExtremo(ficha, extremoActual, extremo);

    // 1. ¿Cuántas fichas de este número quedan en TODO el juego?
    const fichasRestantes = calcularFichasRestantesPorNumero(this.fichasJugadas, this.mano);
    const restantesGlobales = fichasRestantes.get(nuevoExtremo) || 0;

    // 2. ¿Cuántos rivales confirmados NO tienen este número?
    let rivalesSinNumero = 0;
    for (const [, numeros] of this.memoriaRivales) {
      if (numeros.has(nuevoExtremo)) rivalesSinNumero++;
    }
    const totalRivales = this.memoriaRivales.size;

    // 3. ¿El bot tiene fichas de este número en mano restante?
    const manoRestante = this.mano.filter(f => f.id !== ficha.id);
    const compatiblesMias = fichasCompatiblesConNumero(manoRestante, nuevoExtremo);

    // Clasificación de bloqueo
    if (restantesGlobales === 0 || (rivalesSinNumero === totalRivales && totalRivales > 0)) {
      return { esBloqueo: true, fuerza: 'total', nuevoExtremo };
    }
    if (restantesGlobales <= 1 && rivalesSinNumero >= 1) {
      return { esBloqueo: true, fuerza: 'fuerte', nuevoExtremo };
    }
    if (restantesGlobales <= 2 || rivalesSinNumero >= 1 || compatiblesMias === 0) {
      return { esBloqueo: true, fuerza: 'moderado', nuevoExtremo };
    }
    return { esBloqueo: false, fuerza: 'ninguno', nuevoExtremo };
  }

  /**
   * 🤝 ¿AYUDA AL RIVAL?
   * Determina si dejar este extremo beneficia al siguiente jugador.
   * Si sabemos por memoria que el rival NO tiene este número → no lo ayudamos (bueno).
   * Si no sabemos que no lo tiene → potencialmente lo ayudamos (malo).
   */
  ayudaAlRival(
    ficha: Ficha,
    extremo: 'izquierda' | 'derecha',
    extIzq: number | null,
    extDer: number | null,
    rivalId: string
  ): { ayuda: boolean; nivel: 'mucho' | 'poco' | 'ninguno'; nuevoExtremo: number } {

    const extremoActual = extremo === 'izquierda' ? extIzq! : extDer!;
    const nuevoExtremo = this.calcularNuevoExtremo(ficha, extremoActual, extremo);

    // Consultar memoria del rival
    const memoriaRival = this.memoriaRivales.get(rivalId);
    if (!memoriaRival) {
      // No tenemos información de este rival
      return { ayuda: false, nivel: 'ninguno', nuevoExtremo };
    }

    // Si sabemos que el rival PASÓ con este número → NO lo tiene → NO lo ayudamos
    if (memoriaRival.has(nuevoExtremo)) {
      return { ayuda: false, nivel: 'ninguno', nuevoExtremo };
    }

    // El rival NO ha pasado con este número → podría tenerlo → lo estamos ayudando
    // ¿Cuántas fichas de ese número quedan en juego?
    const fichasRestantes = calcularFichasRestantesPorNumero(this.fichasJugadas, this.mano);
    const restantes = fichasRestantes.get(nuevoExtremo) || 0;

    // Si quedan muchas fichas de ese número, es más probable que el rival la tenga
    if (restantes >= 3) {
      return { ayuda: true, nivel: 'mucho', nuevoExtremo };
    }
    if (restantes >= 1) {
      return { ayuda: true, nivel: 'poco', nuevoExtremo };
    }
    return { ayuda: false, nivel: 'ninguno', nuevoExtremo };
  }

  // =============================================================================
  // MODELO PROBABILÍSTICO POR FICHA
  // =============================================================================

  /**
   * Inicializa probabilidades uniformes para cada rival.
   * P(ficha en rival) = 7 / (fichas_disponibles) para cada ficha no en mi mano ni jugada.
   */
  inicializarProbabilidades(idsRivales: string[]) {
    const noDisponibles = new Set<string>();
    for (const f of this.mano) noDisponibles.add(fichaKey(f));
    for (const f of this.fichasJugadas) noDisponibles.add(fichaKey(f));

    const todas = todasLasFichasSet();
    const disponibles: string[] = [];
    for (const key of todas) {
      if (!noDisponibles.has(key)) disponibles.push(key);
    }

    const pBase = disponibles.length > 0 ? 7 / disponibles.length : 0;

    for (const rivalId of idsRivales) {
      if (rivalId === this.id) continue;
      const map = new Map<string, number>();
      for (const key of disponibles) {
        map.set(key, pBase);
      }
      this.probabilidades.set(rivalId, map);
    }
  }

  /**
   * Una ficha fue jugada → nadie la tiene.
   */
  eliminarFicha(jugadorId: string, ficha: Ficha) {
    const map = this.probabilidades.get(jugadorId);
    if (!map) return;
    map.set(fichaKey(ficha), 0);
    this.normalizar(jugadorId);
  }

  /**
   * Un rival pasó con cierto extremo → no tiene ninguna ficha con ese número.
   */
  eliminarPorExtremo(jugadorId: string, extremo: number) {
    const map = this.probabilidades.get(jugadorId);
    if (!map) return;
    for (const [key, _] of map) {
      const [a, b] = parseFichaKey(key);
      if (a === extremo || b === extremo) {
        map.set(key, 0);
      }
    }
    this.normalizar(jugadorId);
  }

  /**
   * Normaliza probabilidades de un jugador para que sumen 7.
   */
  normalizar(jugadorId: string) {
    const map = this.probabilidades.get(jugadorId);
    if (!map) return;
    let total = 0;
    for (const p of map.values()) total += p;
    if (total <= 0) return;
    for (const [key, p] of map) {
      map.set(key, (p / total) * 7);
    }
  }

  /**
   * Probabilidad de que un jugador tenga al menos una ficha con cierto número.
   * Aproximación por suma de esperanzas (sobreestima ligeramente pero es O(1) por ficha).
   */
  probabilidadNumeroEnJugador(numero: number, jugadorId: string): number {
    const map = this.probabilidades.get(jugadorId);
    if (!map) return 0;
    let total = 0;
    for (const [key, p] of map) {
      const [a, b] = parseFichaKey(key);
      if (a === numero || b === numero) {
        total += p;
      }
    }
    return Math.min(total, 1); // cap a 1 por seguridad
  }
}

// =============================================================================
// BACKWARD COMPATIBILITY: función antigua que usa la clase internamente
// =============================================================================

export function calcularJugadaBot(
  jugador: Jugador,
  sala: Sala,
  nivel: NivelBot = 'dificil'
): ResultadoBot | null {

  const bot = new Bot(
    jugador.fichas,
    jugador.nombre,
    jugador.id,
    (jugador as Jugador & { personalidad?: string }).personalidad
  );

  bot.actualizarMesa(sala.estado.fichasJugadas);

  const bajoPresion = estaBajoPresion(jugador, sala);

  // Calcular quién es el siguiente jugador (para heurística de ayuda al rival)
  const jugadoresActivos = sala.estado.jugadores.filter(j => !j.esEspectador);
  const indiceActual = jugadoresActivos.findIndex(j => j.id === jugador.id);
  const indiceSiguiente = siguienteTurno(indiceActual, jugadoresActivos.length);
  const siguienteJugadorId = jugadoresActivos[indiceSiguiente]?.id;

  // ── MODELO PROBABILÍSTICO ──
  const idsRivales = jugadoresActivos.map(j => j.id).filter(id => id !== jugador.id);
  bot.inicializarProbabilidades(idsRivales);

  // Fichas jugadas → nadie las tiene
  for (const ficha of sala.estado.fichasJugadas) {
    for (const rivalId of idsRivales) {
      bot.eliminarFicha(rivalId, ficha);
    }
  }

  // Pasos registrados → eliminar fichas con esos extremos
  for (const paso of sala.estado.historialPasos) {
    bot.registrarPase(paso.jugadorId, paso.extremoIzquierdo, paso.extremoDerecho);
    if (paso.extremoIzquierdo !== null) {
      bot.eliminarPorExtremo(paso.jugadorId, paso.extremoIzquierdo);
    }
    if (paso.extremoDerecho !== null) {
      bot.eliminarPorExtremo(paso.jugadorId, paso.extremoDerecho);
    }
  }

  const resultado = bot.elegirJugada(
    sala.estado.extremoIzquierdo,
    sala.estado.extremoDerecho,
    bajoPresion,
    siguienteJugadorId
  );

  // Facil: a veces aleatorio entre top 2
  if (nivel === 'facil' && resultado) {
    // ya se maneja dentro de la clase, pero mantenemos compatibilidad
  }

  return resultado;
}

export function debePasarBot(jugador: Jugador, sala: Sala): boolean {
  return !puedeJugar(jugador, sala.estado.extremoIzquierdo, sala.estado.extremoDerecho);
}

// =============================================================================
// MODELO PROBABILÍSTICO — Helpers
// =============================================================================

function fichaKey(f: Ficha): string {
  return `${f.izquierda}-${f.derecha}`;
}

function parseFichaKey(key: string): [number, number] {
  const [a, b] = key.split('-').map(Number);
  return [a, b];
}

function todasLasFichasSet(): Set<string> {
  const fichas = generarFichas();
  const set = new Set<string>();
  for (const f of fichas) {
    set.add(fichaKey(f));
  }
  return set;
}

// =============================================================================
// UTILIDADES PURAS
// =============================================================================

function contarNumerosEnMano(fichas: Ficha[]): Map<number, number> {
  const conteo = new Map<number, number>();
  for (let i = 0; i <= 6; i++) conteo.set(i, 0);
  for (const f of fichas) {
    conteo.set(f.izquierda, (conteo.get(f.izquierda) || 0) + 1);
    conteo.set(f.derecha, (conteo.get(f.derecha) || 0) + 1);
  }
  return conteo;
}

function contarFichasJugadasPorNumero(fichasJugadas: Ficha[]): Map<number, number> {
  const conteo = new Map<number, number>();
  for (let i = 0; i <= 6; i++) conteo.set(i, 0);
  for (const f of fichasJugadas) {
    const izq = f.volteada ? f.derecha : f.izquierda;
    const der = f.volteada ? f.izquierda : f.derecha;
    conteo.set(izq, (conteo.get(izq) || 0) + 1);
    conteo.set(der, (conteo.get(der) || 0) + 1);
  }
  return conteo;
}

function calcularFichasRestantesPorNumero(
  fichasJugadas: Ficha[],
  miMano: Ficha[]
): Map<number, number> {
  const totales = new Map<number, number>();
  for (let i = 0; i <= 6; i++) totales.set(i, 7);
  const jugadas = contarFichasJugadasPorNumero(fichasJugadas);
  const enMano = contarNumerosEnMano(miMano);
  for (let i = 0; i <= 6; i++) {
    totales.set(i, Math.max(0, 7 - (jugadas.get(i) || 0) - (enMano.get(i) || 0)));
  }
  return totales;
}

function fichasCompatiblesConNumero(fichas: Ficha[], numero: number): number {
  return fichas.filter(f => f.izquierda === numero || f.derecha === numero).length;
}

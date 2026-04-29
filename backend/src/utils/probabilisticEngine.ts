/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║              MOTOR DE INFERENCIA PROBABILÍSTICA PARA DOMINÓ                  ║
 * ║                                                                              ║
 * ║  Modelo completo de belief updating para dominó doble-6.                     ║
 * ║  Cada ficha tiene una probabilidad por jugador. Los eventos observables      ║
 * ║  (jugadas, pasos) actualizan el modelo vía eliminación + normalización.      ║
 * ║                                                                              ║
 * ║  Objetivo: simular razonamiento humano avanzado para maximizar P(ganar).     ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { Ficha } from '../types';
import { puedeJugarFicha, generarFichas } from './dominoEngine';

// =============================================================================
// TIPOS
// =============================================================================

export type FichaKey = string; // "3-5" (siempre a <= b)

export interface JugadaEvaluada {
  ficha: Ficha;
  extremo: 'izquierda' | 'derecha';
  score: number;
  probRespuestaRival: number; // P(rival puede responder)
  nuevoExtremo: number;
  razon: string;
}

export interface DecisionBot {
  fichaId: string;
  extremo: 'izquierda' | 'derecha';
  score: number;
  razon: string;
  probRespuestaRival: number;
}

// Eventos observables que actualizan el modelo
export type Evento =
  | { tipo: 'JUGADA'; jugadorId: string; ficha: Ficha }
  | { tipo: 'PASE'; jugadorId: string; extremoIzquierdo: number | null; extremoDerecho: number | null };

// =============================================================================
// UTILIDADES DE FICHA
// =============================================================================

export function toKey(ficha: Ficha): FichaKey {
  const a = ficha.izquierda;
  const b = ficha.derecha;
  return a <= b ? `${a}-${b}` : `${b}-${a}`;
}

export function fromKey(key: FichaKey): [number, number] {
  const [a, b] = key.split('-').map(Number);
  return [a, b];
}

export function contieneNumero(key: FichaKey, numero: number): boolean {
  const [a, b] = fromKey(key);
  return a === numero || b === numero;
}

/** Genera las 28 fichas del dominó doble-6 como keys canónicas */
export function todasLasFichasKeys(): FichaKey[] {
  const keys: FichaKey[] = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      keys.push(`${a}-${b}`);
    }
  }
  return keys;
}

/** Dado un número, devuelve las 7 fichas que lo contienen */
export function fichasConNumero(numero: number): FichaKey[] {
  const todas = todasLasFichasKeys();
  return todas.filter(k => contieneNumero(k, numero));
}

// =============================================================================
// MODELO PROBABILÍSTICO
// =============================================================================

export class DominoInference {
  // Fichas conocidas (mano del bot)
  private miMano: Set<FichaKey> = new Set();

  // Fichas que ya salieron a la mesa
  private fichasJugadas: Set<FichaKey> = new Set();

  // Probabilidades: jugadorId → fichaKey → P(jugador tiene esa ficha)
  // Invariante: para cada jugador, ΣP(ficha) ≈ 7 (número de fichas en mano)
  private probabilidades: Map<string, Map<FichaKey, number>> = new Map();

  // Historial de eventos para reconstrucción/debug
  private historial: Evento[] = [];

  // IDs de rivales (jugadores que no soy yo)
  private idsRivales: string[] = [];

  // Mi ID
  private miId: string = '';

  // =============================================================================
  // INICIALIZACIÓN
  // =============================================================================

  /**
   * Inicializa el modelo.
   * @param miMano Fichas que el bot tiene en mano
   * @param miId ID del bot
   * @param idsRivales IDs de los otros jugadores
   * @param fichasJugadas Fichas ya jugadas en la mesa (opcional)
   * @param historial Eventos previos para reconstruir (opcional)
   */
  inicializar(
    miMano: Ficha[],
    miId: string,
    idsRivales: string[],
    fichasJugadas: Ficha[] = [],
    historial: Evento[] = []
  ): void {
    this.miId = miId;
    this.idsRivales = idsRivales.filter(id => id !== miId);
    this.miMano = new Set(miMano.map(toKey));
    this.fichasJugadas = new Set(fichasJugadas.map(toKey));
    this.historial = [...historial];
    this.probabilidades = new Map();

    // Construir pool de fichas disponibles (no en mi mano, no jugadas)
    const todas = todasLasFichasKeys();
    const noDisponibles = new Set([...this.miMano, ...this.fichasJugadas]);
    const disponibles = todas.filter(k => !noDisponibles.has(k));

    // Probabilidad base uniforme: cada rival tiene 7 fichas de las disponibles
    const pBase = disponibles.length > 0 ? 7 / disponibles.length : 0;

    for (const rivalId of this.idsRivales) {
      const map = new Map<FichaKey, number>();
      for (const key of disponibles) {
        map.set(key, pBase);
      }
      this.probabilidades.set(rivalId, map);
    }

    // Reprocesar historial si se proporcionó
    for (const evento of historial) {
      this.aplicarEvento(evento, false); // false = no guardar en historial (ya está)
    }
  }

  // =============================================================================
  // ACTUALIZACIÓN DE PROBABILIDADES
  // =============================================================================

  /**
   * Aplica un evento observable al modelo.
   */
  aplicarEvento(evento: Evento, guardar = true): void {
    if (guardar) this.historial.push(evento);

    switch (evento.tipo) {
      case 'JUGADA':
        this._aplicarJugada(evento.jugadorId, evento.ficha);
        break;
      case 'PASE':
        this._aplicarPase(evento.jugadorId, evento.extremoIzquierdo, evento.extremoDerecho);
        break;
    }
  }

  private _aplicarJugada(jugadorId: string, ficha: Ficha): void {
    const key = toKey(ficha);

    // La ficha ya no está en ninguna mano (está en la mesa)
    for (const [id, map] of this.probabilidades) {
      if (map.has(key)) {
        map.set(key, 0);
        this._normalizar(id);
      }
    }

    // La ficha ya no está disponible para nadie
    this.fichasJugadas.add(key);
  }

  private _aplicarPase(
    jugadorId: string,
    extIzq: number | null,
    extDer: number | null
  ): void {
    const map = this.probabilidades.get(jugadorId);
    if (!map) return;

    // El jugador no tiene fichas con estos extremos
    const extremos: number[] = [];
    if (extIzq !== null) extremos.push(extIzq);
    if (extDer !== null && extDer !== extIzq) extremos.push(extDer);

    let cambio = false;
    for (const extremo of extremos) {
      for (const [key, _] of map) {
        if (contieneNumero(key, extremo)) {
          map.set(key, 0);
          cambio = true;
        }
      }
    }

    if (cambio) {
      this._normalizar(jugadorId);
    }
  }

  // =============================================================================
  // NORMALIZACIÓN
  // =============================================================================

  /**
   * Normaliza las probabilidades de un jugador para que sumen 7.
   * Después de eliminar posibilidades, redistribuye proporcionalmente.
   */
  private _normalizar(jugadorId: string): void {
    const map = this.probabilidades.get(jugadorId);
    if (!map) return;

    let total = 0;
    for (const p of map.values()) {
      total += p;
    }

    if (total <= 0) {
      // Caso edge: no quedan fichas posibles. Esto no debería pasar en juego válido.
      return;
    }

    // Escala para que sumen 7 (número de fichas en mano)
    const factor = 7 / total;
    for (const [key, p] of map) {
      map.set(key, p * factor);
    }
  }

  // =============================================================================
  // CONSULTAS
  // =============================================================================

  /**
   * Probabilidad de que un jugador tenga una ficha específica.
   */
  probabilidadFicha(jugadorId: string, ficha: Ficha): number {
    const map = this.probabilidades.get(jugadorId);
    if (!map) return 0;
    return map.get(toKey(ficha)) || 0;
  }

  /**
   * Probabilidad de que un jugador tenga AL MENOS UNA ficha con cierto número.
   * Usamos la aproximación por suma de esperanzas (sobreestima ligeramente
   * pero es computacionalmente eficiente y suficiente como heurística).
   *
   * Fórmula alternativa exacta (más lenta):
   *   P(al menos una) = 1 - ∏(1 - P(ficha_i)) para todas las fichas con ese número
   */
  probabilidadTieneNumero(jugadorId: string, numero: number): number {
    const map = this.probabilidades.get(jugadorId);
    if (!map) return 0;

    let suma = 0;
    for (const [key, p] of map) {
      if (contieneNumero(key, numero)) {
        suma += p;
      }
    }

    // Cap a 1 (la suma de esperanzas puede exceder 1 por dependencias entre fichas)
    return Math.min(suma, 1);
  }

  /**
   * Probabilidad de que el siguiente jugador pueda responder a un extremo.
   * Es la probabilidad de que tenga al menos una ficha con ese número.
   */
  probabilidadRespuesta(jugadorId: string, numero: number): number {
    return this.probabilidadTieneNumero(jugadorId, numero);
  }

  /**
   * Devuelve la ficha más probable que tenga un jugador con cierto número.
   * Útil para anticipar qué ficha podría jugar el rival.
   */
  fichaMasProbableConNumero(jugadorId: string, numero: number): { key: FichaKey; prob: number } | null {
    const map = this.probabilidades.get(jugadorId);
    if (!map) return null;

    let mejor: { key: FichaKey; prob: number } | null = null;
    for (const [key, p] of map) {
      if (contieneNumero(key, numero) && p > 0) {
        if (!mejor || p > mejor.prob) {
          mejor = { key, prob: p };
        }
      }
    }
    return mejor;
  }

  /**
   * Estado completo del modelo para debugging.
   */
  debugState(): object {
    const estado: Record<string, unknown> = {};
    for (const [id, map] of this.probabilidades) {
      const fichas: Record<string, number> = {};
      for (const [key, p] of map) {
        if (p > 0.001) fichas[key] = Math.round(p * 1000) / 1000;
      }
      estado[id] = fichas;
    }
    return estado;
  }

  // =============================================================================
  // TOMA DE DECISIONES
  // =============================================================================

  /**
   * Evalúa todas las jugadas válidas y devuelve la mejor.
   *
   * Estrategia:
   * 1. Generar todas las jugadas válidas (motor de reglas)
   * 2. Para cada una, calcular el nuevo extremo
   * 3. Calcular P(rival siguiente pueda responder)
   * 4. Score = f(bloqueo, frecuencia, dobles, flexibilidad, última ficha)
   * 5. Elegir la de mayor score
   */
  evaluarJugadas(
    mano: Ficha[],
    extIzq: number | null,
    extDer: number | null,
    siguienteJugadorId?: string
  ): JugadaEvaluada[] {
    // 1. Generar candidatas
    const candidatas: { ficha: Ficha; extremo: 'izquierda' | 'derecha' }[] = [];
    for (const ficha of mano) {
      candidatas.push({ ficha, extremo: 'izquierda' });
      if (ficha.izquierda !== ficha.derecha) {
        candidatas.push({ ficha, extremo: 'derecha' });
      }
    }

    // 2. Filtrar válidas con motor de reglas
    const validas = candidatas.filter(c => {
      const v = puedeJugarFicha(c.ficha, extIzq, extDer);
      return v.valido && v.lados.includes(c.extremo);
    });

    // Conteo de números en mano (para heurística de frecuencia)
    const freq = this._contarNumerosEnMano(mano);

    // Evaluar cada una
    return validas.map(c => this._evaluarJugada(c.ficha, c.extremo, extIzq, extDer, freq, siguienteJugadorId, mano));
  }

  private _evaluarJugada(
    ficha: Ficha,
    extremo: 'izquierda' | 'derecha',
    extIzq: number | null,
    extDer: number | null,
    freq: Map<number, number>,
    siguienteJugadorId: string | undefined,
    mano: Ficha[]
  ): JugadaEvaluada {
    let score = 0;
    const razones: string[] = [];

    // Calcular nuevo extremo
    let nuevoExtremo: number;
    if (extIzq === null && extDer === null) {
      // Primera jugada: ambos números quedan expuestos.
      // Usamos el número menos peligroso (menor P de respuesta rival) como referencia.
      if (siguienteJugadorId) {
        const probIzq = this.probabilidadRespuesta(siguienteJugadorId, ficha.izquierda);
        const probDer = this.probabilidadRespuesta(siguienteJugadorId, ficha.derecha);
        nuevoExtremo = probIzq <= probDer ? ficha.izquierda : ficha.derecha;
      } else {
        nuevoExtremo = ficha.izquierda;
      }
    } else {
      const extremoActual = extremo === 'izquierda' ? extIzq! : extDer!;
      nuevoExtremo = this._calcularNuevoExtremo(ficha, extremoActual, extremo);
    }

    // ── HEURÍSTICA 1: BLOQUEO PROBABILÍSTICO ──
    // Minimizar P(rival siguiente pueda responder)
    let probRespuesta = 0;
    if (siguienteJugadorId) {
      probRespuesta = this.probabilidadRespuesta(siguienteJugadorId, nuevoExtremo);
      const puntosBloqueo = Math.round((1 - probRespuesta) * 100);
      score += puntosBloqueo;

      if (probRespuesta < 0.1) razones.push('bloqueo casi seguro');
      else if (probRespuesta < 0.3) razones.push('bloqueo probable');
      else if (probRespuesta > 0.7) razones.push('ayuda probable');
    }

    // ── HEURÍSTICA 2: DESCARTAR NÚMEROS ABUNDANTES ──
    const numDescartado = extremo === 'izquierda' ? ficha.derecha : ficha.izquierda;
    const cant = freq.get(numDescartado) || 0;
    if (cant >= 4) { score += 60; razones.push('descarta abundante'); }
    else if (cant >= 3) { score += 35; razones.push('descarta frecuente'); }
    else if (cant === 2) { score += 10; }

    // ── HEURÍSTICA 3: GUARDAR DOBLES ──
    const esDoble = ficha.izquierda === ficha.derecha;
    const manoRestante = mano.filter(f => f.id !== ficha.id);
    if (esDoble) {
      score -= 30 + (ficha.izquierda * 5);
      razones.push(`guarda doble ${ficha.izquierda}`);
      if (manoRestante.length <= 2) {
        score += 50;
        razones.push('doble al final');
      }
    }

    // ── HEURÍSTICA 4: FLEXIBILIDAD (sirve por ambos lados) ──
    const v = puedeJugarFicha(ficha, extIzq, extDer);
    if (v.lados.length === 2 && !esDoble) {
      score += 15;
      razones.push('flexible');
    }

    // ── HEURÍSTICA 5: ÚLTIMA FICHA ──
    if (manoRestante.length === 0) {
      score += 1000;
      razones.push('¡ULTIMA FICHA!');
    }

    // ── HEURÍSTICA 6: SEGURIDAD DEL NUEVO EXTREMO ──
    const compatiblesMias = manoRestante.filter(
      f => f.izquierda === nuevoExtremo || f.derecha === nuevoExtremo
    ).length;
    if (compatiblesMias === 0) { score -= 80; razones.push('extremo sin cobertura'); }
    else if (compatiblesMias >= 3) { score += 20; razones.push('extremo cubierto'); }

    return {
      ficha,
      extremo,
      score,
      probRespuestaRival: probRespuesta,
      nuevoExtremo,
      razon: razones.join(', ') || 'estándar',
    };
  }

  /**
   * Toma la decisión final: elige la jugada con mayor score.
   */
  decidir(
    mano: Ficha[],
    extIzq: number | null,
    extDer: number | null,
    siguienteJugadorId?: string
  ): DecisionBot | null {
    const evaluadas = this.evaluarJugadas(mano, extIzq, extDer, siguienteJugadorId);

    if (evaluadas.length === 0) return null;

    evaluadas.sort((a, b) => b.score - a.score);
    const mejor = evaluadas[0];

    return {
      fichaId: mejor.ficha.id,
      extremo: mejor.extremo,
      score: mejor.score,
      razon: mejor.razon,
      probRespuestaRival: mejor.probRespuestaRival,
    };
  }

  // =============================================================================
  // PRIVADOS
  // =============================================================================

  private _contarNumerosEnMano(fichas: Ficha[]): Map<number, number> {
    const conteo = new Map<number, number>();
    for (let i = 0; i <= 6; i++) conteo.set(i, 0);
    for (const f of fichas) {
      conteo.set(f.izquierda, (conteo.get(f.izquierda) || 0) + 1);
      conteo.set(f.derecha, (conteo.get(f.derecha) || 0) + 1);
    }
    return conteo;
  }

  private _calcularNuevoExtremo(
    ficha: Ficha,
    extremoActual: number,
    lado: 'izquierda' | 'derecha'
  ): number {
    if (lado === 'izquierda') {
      return ficha.derecha === extremoActual ? ficha.izquierda : ficha.derecha;
    }
    return ficha.izquierda === extremoActual ? ficha.derecha : ficha.izquierda;
  }
}

// =============================================================================
// BACKWARD COMPATIBILITY: Wrapper para integrar con botEngine existente
// =============================================================================

import { Jugador, Sala } from '../types';
import { siguienteTurno } from './dominoEngine';

/**
 * Wrapper que usa DominoInference para calcular jugada de bot.
 * Compatible con la interfaz existente de calcularJugadaBot.
 */
export function calcularJugadaBotProbabilistico(
  jugador: Jugador,
  sala: Sala
): DecisionBot | null {
  const jugadoresActivos = sala.estado.jugadores.filter(j => !j.esEspectador);
  const idsRivales = jugadoresActivos.map(j => j.id).filter(id => id !== jugador.id);

  const indiceActual = jugadoresActivos.findIndex(j => j.id === jugador.id);
  const indiceSiguiente = siguienteTurno(indiceActual, jugadoresActivos.length);
  const siguienteJugadorId = jugadoresActivos[indiceSiguiente]?.id;

  // Reconstruir historial de eventos desde el estado de la sala
  const historial: Evento[] = [];

  // Las fichas jugadas son eventos JUGADA
  // Necesitamos saber quién jugó cada ficha. Como no tenemos eso directamente,
  // usamos el historial de pasos y asumimos que las fichas en mesa ya están procesadas.
  // Las fichas jugadas se aplican como "nadie las tiene" sin jugador específico.
  for (const paso of sala.estado.historialPasos) {
    historial.push({
      tipo: 'PASE',
      jugadorId: paso.jugadorId,
      extremoIzquierdo: paso.extremoIzquierdo,
      extremoDerecho: paso.extremoDerecho,
    });
  }

  const inference = new DominoInference();
  inference.inicializar(
    jugador.fichas,
    jugador.id,
    idsRivales,
    sala.estado.fichasJugadas,
    historial
  );

  // Aplicar fichas jugadas como "nadie las tiene"
  for (const ficha of sala.estado.fichasJugadas) {
    for (const rivalId of idsRivales) {
      inference.aplicarEvento({ tipo: 'JUGADA', jugadorId: rivalId, ficha }, false);
    }
  }

  return inference.decidir(
    jugador.fichas,
    sala.estado.extremoIzquierdo,
    sala.estado.extremoDerecho,
    siguienteJugadorId
  );
}

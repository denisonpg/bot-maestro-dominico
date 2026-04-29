// =============================================================================
// SISTEMA DE PERSONALIDADES HUMANAS PARA BOTS DE DOMINÓ
// =============================================================================
//
//  Objetivo: que los bots NO jueguen como máquinas perfectas.
//  Cada bot tiene un perfil de personalidad que modifica sus decisiones
//  estratégicas con imperfecciones humanas creíbles.
//
// =============================================================================

export type PersonalidadBot =
  | 'calculador'   // Muy similar a la IA perfecta, pero con errores raros
  | 'agresivo'     // Busca bloquear siempre, toma riesgos
  | 'conservador'  // Guarda dobles demasiado, evita riesgos
  | 'impulsivo'    // A veces ignora la estrategia y juega la primera válida
  | 'nervioso';    // Bajo presión (rival cerca de ganar) juega peor

export interface PerfilPersonalidad {
  tipo: PersonalidadBot;

  // Probabilidad de ignorar la mejor jugada y elegir una inferior (0-1)
  tasaErrorHumano: number;

  // Cuánto peor puede ser la jugada "errónea" (0 = solo ligeramente, 1 = cualquiera)
  severidadError: number;

  // Factor de tiempo de "pensamiento" (ms base por decisión)
  tiempoPensamientoBase: number;

  // Variabilidad en el tiempo (0 = siempre igual, 1 = muy variable)
  tiempoVariabilidad: number;

  // Modificadores de estrategia
  modBloqueo: number;       // +1 = obsesionado con bloquear
  modDobles: number;        // +1 = guarda dobles a toda costa, -1 = los tira rápido
  modRiesgo: number;        // +1 = evita abrir números débiles, -1 = se arriesga
  modPresion: number;       // qué tanto afecta ver al rival cerca de ganar
}

export const PERFILES: Record<PersonalidadBot, PerfilPersonalidad> = {
  calculador: {
    tipo: 'calculador',
    tasaErrorHumano: 0.05,
    severidadError: 0.2,
    tiempoPensamientoBase: 1200,
    tiempoVariabilidad: 0.3,
    modBloqueo: 0.1,
    modDobles: 0.2,
    modRiesgo: 0.1,
    modPresion: 0.1,
  },
  agresivo: {
    tipo: 'agresivo',
    tasaErrorHumano: 0.15,
    severidadError: 0.4,
    tiempoPensamientoBase: 800,
    tiempoVariabilidad: 0.2,
    modBloqueo: 0.5,
    modDobles: -0.3,
    modRiesgo: -0.4,
    modPresion: 0.3,
  },
  conservador: {
    tipo: 'conservador',
    tasaErrorHumano: 0.1,
    severidadError: 0.3,
    tiempoPensamientoBase: 2000,
    tiempoVariabilidad: 0.5,
    modBloqueo: 0.0,
    modDobles: 0.6,
    modRiesgo: 0.5,
    modPresion: 0.4,
  },
  impulsivo: {
    tipo: 'impulsivo',
    tasaErrorHumano: 0.35,
    severidadError: 0.7,
    tiempoPensamientoBase: 400,
    tiempoVariabilidad: 0.6,
    modBloqueo: -0.2,
    modDobles: -0.1,
    modRiesgo: -0.3,
    modPresion: 0.1,
  },
  nervioso: {
    tipo: 'nervioso',
    tasaErrorHumano: 0.08,
    severidadError: 0.3,
    tiempoPensamientoBase: 1500,
    tiempoVariabilidad: 0.8,
    modBloqueo: 0.0,
    modDobles: 0.3,
    modRiesgo: 0.2,
    modPresion: 0.8,
  },
};

/**
 * Calcula el tiempo de reacción humano para una jugada.
 * Más opciones válidas = más tiempo "pensando".
 */
export function calcularTiempoReaccion(
  perfil: PerfilPersonalidad,
  cantidadOpciones: number,
  esDecisionCritica: boolean
): number {
  const base = perfil.tiempoPensamientoBase;
  const porOpcion = 150; // ms adicional por cada opción extra
  const tiempoPorOpciones = Math.max(0, (cantidadOpciones - 1)) * porOpcion;

  let tiempo = base + tiempoPorOpciones;

  // Decisiones críticas = más tiempo pensando
  if (esDecisionCritica) {
    tiempo *= 1.5;
  }

  // Variabilidad humana
  const variacion = 1 + (Math.random() * 2 - 1) * perfil.tiempoVariabilidad;
  tiempo *= variacion;

  // Límites humanos razonables
  return Math.max(300, Math.min(8000, tiempo));
}

/**
 * Determina si el bot comete un "error humano" esta jugada.
 */
export function debeCometerError(perfil: PerfilPersonalidad, bajoPresion: boolean): boolean {
  let tasa = perfil.tasaErrorHumano;
  if (bajoPresion) {
    tasa += perfil.modPresion * 0.3;
  }
  return Math.random() < Math.min(0.5, tasa);
}

/**
 * Selecciona una jugada "errónea" humana entre las opciones.
 * No selecciona la mejor (índice 0), y cuanto mayor severidad,
 * más lejos de la óptima puede ir.
 */
export function seleccionarJugadaErronea<T>(
  perfil: PerfilPersonalidad,
  opcionesOrdenadas: T[]
): T | null {
  if (opcionesOrdenadas.length <= 1) return null;

  // Calcular hasta dónde puede bajar según severidad
  const maxIndice = opcionesOrdenadas.length - 1;
  const indiceLimite = Math.max(1, Math.floor(maxIndice * perfil.severidadError));

  // Elegir aleatoriamente entre los índices 1..indiceLimite
  const indiceElegido = 1 + Math.floor(Math.random() * indiceLimite);

  return opcionesOrdenadas[Math.min(indiceElegido, maxIndice)];
}

/**
 * Determina si estamos "bajo presión":
 * - Algún rival tiene 2 o menos fichas
 * - O estamos perdiendo por muchos puntos
 */
export function estaBajoPresion(
  jugador: { fichas: unknown[]; id: string },
  sala: { estado: { jugadores: { id: string; fichas: unknown[] }[]; puntosEquipo1: number; puntosEquipo2: number } }
): boolean {
  // Rival con pocas fichas
  const rivalCercaDeGanar = sala.estado.jugadores.some(
    j => j.id !== jugador.id && j.fichas.length <= 2
  );

  // Estamos perdiendo (asumiendo formato 2v2 simplificado)
  const estamosPerdiendo = sala.estado.puntosEquipo2 > sala.estado.puntosEquipo1 + 50;

  return rivalCercaDeGanar || estamosPerdiendo;
}

export function personalidadAleatoria(): PersonalidadBot {
  const tipos: PersonalidadBot[] = ['calculador', 'agresivo', 'conservador', 'impulsivo', 'nervioso'];
  return tipos[Math.floor(Math.random() * tipos.length)];
}

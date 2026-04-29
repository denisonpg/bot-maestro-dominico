export interface Ficha {
  id: string;
  izquierda: number;
  derecha: number;
  volteada?: boolean;
}

export interface Jugador {
  id: string;
  socketId: string;
  nombre: string;
  avatar: string;
  saldo: number;
  fichas: Ficha[];
  esEspectador: boolean;
  listo: boolean;
  esBot?: boolean;
}

export type ModoJuego = 
  | 'pintintin' 
  | 'dominicano' 
  | 'individual' 
  | 'trancado' 
  | 'rapido' 
  | 'personalizado'
  | 'domino77'
  | 'dominocubano'
  | 'dominocubano2'
  | 'domino2'
  | 'domino3'
  | 'dominoparejas'
  | 'dominovenezuela';

export type MetodoIA = 'clasico' | 'probabilistico';

export interface ConfiguracionSala {
  modo: ModoJuego;
  maxJugadores: number;
  apuestaBase: number;
  tiempoTurno: number;
  privada: boolean;
  permitirEspectadores: boolean;
  metodoIA?: MetodoIA;
  reglasPersonalizadas?: {
    pagoPaso: number;
    pagoDominacion: number;
    pagoVictoria: number;
    pagoCapicua: number;
    maximoPuntos: number;
  };
}

export interface Movimiento {
  jugadorId: string;
  ficha: Ficha;
  extremo: 'izquierda' | 'derecha';
  timestamp: number;
}

export interface MensajeChat {
  id: string;
  jugadorId: string;
  nombre: string;
  mensaje: string;
  tipo: 'texto' | 'sistema' | 'rapido';
  timestamp: number;
}

export interface EstadoMesa {
  fichasJugadas: Ficha[];
  extremoIzquierdo: number | null;
  extremoDerecho: number | null;
  turnoActual: string | null;
  turnoExpiraEn?: number | null;
  jugadores: Jugador[];
  ronda: number;
  puntosEquipo1: number;
  puntosEquipo2: number;
  historialMovimientos: Movimiento[];
  consecutivosPaso: number;
  estado: 'esperando' | 'jugando' | 'pausado' | 'terminado';
  ganadorRonda: string | null;
  ganadorPartida: string | null;
  esCapicua: boolean;
  esTranca: boolean;
  mensajes: MensajeChat[];
}

export interface SalaInfo {
  id: string;
  nombre: string;
  anfitrion: string;
  jugadores: number;
  maxJugadores: number;
  modo: ModoJuego;
  privada: boolean;
}

export interface Usuario {
  id: string;
  email: string;
  nombre: string;
  avatar: string;
  saldo: number;
  partidas_jugadas: number;
  partidas_ganadas: number;
  dominaciones: number;
  capicuas: number;
}

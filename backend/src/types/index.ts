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
  esBotTemporal?: boolean;  // true si fue humano convertido a bot por desconexión
  nombreOriginal?: string;  // para restaurar al reconectar
  desconectadoEn?: number; // timestamp de desconexión, undefined = conectado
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
  tiempoTurno: number; // segundos, 0 = sin límite
  privada: boolean;
  permitirEspectadores: boolean;
  metodoIA?: MetodoIA; // 'clasico' (default) o 'probabilistico'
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

export interface Paso {
  jugadorId: string;
  extremoIzquierdo: number | null;
  extremoDerecho: number | null;
  timestamp: number;
}

export interface EstadoMesa {
  fichasJugadas: Ficha[];
  extremoIzquierdo: number | null;
  extremoDerecho: number | null;
  turnoActual: string | null; // jugadorId
  jugadores: Jugador[];
  ronda: number;
  puntosEquipo1: number;
  puntosEquipo2: number;
  historialMovimientos: Movimiento[];
  historialPasos: Paso[];
  consecutivosPaso: number;
  estado: 'esperando' | 'jugando' | 'pausado' | 'terminado';
  ganadorRonda: string | null;
  ganadorPartida: string | null;
  esCapicua: boolean;
  esTranca: boolean;
  turnoExpiraEn?: number | null;
  mensajes: MensajeChat[];
}

export interface MensajeChat {
  id: string;
  jugadorId: string;
  nombre: string;
  mensaje: string;
  tipo: 'texto' | 'sistema' | 'rapido';
  timestamp: number;
}

export interface Sala {
  id: string;
  nombre: string;
  anfitrionId: string;
  configuracion: ConfiguracionSala;
  estado: EstadoMesa;
  creadaEn: number;
}

export interface CrearSalaPayload {
  nombre: string;
  configuracion: ConfiguracionSala;
}

export interface UnirseSalaPayload {
  salaId: string;
  esEspectador?: boolean;
}

export interface JugarFichaPayload {
  salaId: string;
  fichaId: string;
  extremo: 'izquierda' | 'derecha';
}

export interface UsuarioDB {
  id: string;
  email: string;
  nombre: string;
  avatar: string;
  saldo: number;
  password?: string;
  partidas_jugadas: number;
  partidas_ganadas: number;
  dominaciones: number;
  capicuas: number;
  created_at: string;
}

export interface TransaccionDB {
  id: string;
  usuario_id: string;
  tipo: 'apuesta' | 'ganancia' | 'perdida' | 'recarga' | 'penalizacion';
  monto: number;
  descripcion: string;
  sala_id?: string;
  created_at: string;
}

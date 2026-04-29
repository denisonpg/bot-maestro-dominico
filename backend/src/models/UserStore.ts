import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import { Low } from 'lowdb';
import { JSONFile } from 'lowdb/node';
import path from 'path';

export interface UsuarioLocal {
  id: string;
  email: string;
  password: string;
  nombre: string;
  avatar: string;
  saldo: number;
  partidas_jugadas: number;
  partidas_ganadas: number;
  dominaciones: number;
  capicuas: number;
  created_at: string;
}

interface Database {
  usuarios: UsuarioLocal[];
}

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'data', 'db.json');

const adapter = new JSONFile<Database>(DB_PATH);
const db = new Low<Database>(adapter, { usuarios: [] });

let initialized = false;

async function initDb() {
  if (initialized) return;
  await db.read();
  db.data = db.data || { usuarios: [] };
  initialized = true;
}

export async function crearUsuario(data: {
  email: string;
  password: string;
  nombre: string;
}): Promise<{ exito: boolean; usuario?: Omit<UsuarioLocal, 'password'>; error?: string }> {
  await initDb();
  const email = data.email.toLowerCase().trim();
  
  if (db.data.usuarios.find(u => u.email === email)) {
    return { exito: false, error: 'Ese correo ya está registrado' };
  }
  
  const usuario: UsuarioLocal = {
    id: uuidv4(),
    email,
    password: bcrypt.hashSync(data.password, 10),
    nombre: data.nombre.trim(),
    avatar: '',
    saldo: 1000,
    partidas_jugadas: 0,
    partidas_ganadas: 0,
    dominaciones: 0,
    capicuas: 0,
    created_at: new Date().toISOString(),
  };
  
  db.data.usuarios.push(usuario);
  await db.write();
  
  const { password, ...publico } = usuario;
  return { exito: true, usuario: publico };
}

export async function validarLogin(email: string, password: string): Promise<{ exito: boolean; usuario?: Omit<UsuarioLocal, 'password'>; error?: string }> {
  await initDb();
  const emailLower = email.toLowerCase().trim();
  
  const u = db.data.usuarios.find(u => u.email === emailLower);
  if (!u) return { exito: false, error: 'Usuario no encontrado' };
  
  if (bcrypt.compareSync(password, u.password)) {
    const { password, ...publico } = u;
    return { exito: true, usuario: publico };
  }
  return { exito: false, error: 'Contraseña incorrecta' };
}

export async function obtenerUsuarioPorId(id: string): Promise<Omit<UsuarioLocal, 'password'> | null> {
  await initDb();
  const u = db.data.usuarios.find(u => u.id === id);
  if (!u) return null;
  const { password, ...publico } = u;
  return publico;
}

export async function actualizarSaldo(id: string, monto: number): Promise<boolean> {
  await initDb();
  const u = db.data.usuarios.find(u => u.id === id);
  if (!u) return false;
  u.saldo += monto;
  await db.write();
  return true;
}

export async function incrementarEstadistica(id: string, campo: 'partidas_jugadas' | 'partidas_ganadas' | 'dominaciones' | 'capicuas'): Promise<boolean> {
  await initDb();
  const u = db.data.usuarios.find(u => u.id === id);
  if (!u) return false;
  u[campo] += 1;
  await db.write();
  return true;
}

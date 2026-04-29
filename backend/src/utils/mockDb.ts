import { UsuarioDB } from '../types';
import fs from 'fs';
import path from 'path';

const DATA_FILE = path.join(process.cwd(), 'data', 'usuarios.json');

// Asegurar que el directorio data exista
function ensureDataDir() {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Cargar usuarios desde archivo
function loadUsuarios(): UsuarioDB[] {
  try {
    ensureDataDir();
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('⚠️ Error cargando usuarios mock:', err);
  }
  return [];
}

// Guardar usuarios a archivo
function saveUsuarios(usuarios: UsuarioDB[]) {
  try {
    ensureDataDir();
    fs.writeFileSync(DATA_FILE, JSON.stringify(usuarios, null, 2));
  } catch (err) {
    console.error('⚠️ Error guardando usuarios mock:', err);
  }
}

let usuarios: UsuarioDB[] = loadUsuarios();

export const mockDb = {
  async findByEmail(email: string): Promise<UsuarioDB | null> {
    return usuarios.find(u => u.email.toLowerCase() === email.toLowerCase().trim()) || null;
  },
  async findById(id: string): Promise<UsuarioDB | null> {
    return usuarios.find(u => u.id === id) || null;
  },
  async insert(usuario: Partial<UsuarioDB>): Promise<UsuarioDB> {
    const nuevo = {
      ...usuario,
      partidas_jugadas: 0,
      partidas_ganadas: 0,
      dominaciones: 0,
      capicuas: 0,
      created_at: new Date().toISOString(),
    } as UsuarioDB;
    usuarios.push(nuevo);
    saveUsuarios(usuarios);
    return nuevo;
  },
  async update(id: string, datos: Partial<UsuarioDB>): Promise<UsuarioDB | null> {
    const index = usuarios.findIndex(u => u.id === id);
    if (index === -1) return null;
    usuarios[index] = { ...usuarios[index], ...datos };
    saveUsuarios(usuarios);
    return usuarios[index];
  },
};

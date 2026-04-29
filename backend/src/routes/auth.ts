import { Router } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { supabase } from '../utils/supabase';
import { mockDb } from '../utils/mockDb';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('FATAL: JWT_SECRET no está configurado en las variables de entorno');
}

// Detectar si Supabase está disponible y las tablas existen
let useMockFallback = !process.env.SUPABASE_URL;

async function checkSupabaseTables(): Promise<boolean> {
  if (!process.env.SUPABASE_URL || !supabase) return false;
  try {
    const { error } = await supabase.from('usuarios').select('id', { count: 'exact', head: true });
    // Si el error es que la tabla no existe, fallback a mock
    if (error && (error.message?.includes('does not exist') || error.code === '42P01')) {
      console.log('⚠️ Tabla usuarios no existe en Supabase. Usando mock DB.');
      return false;
    }
    // Verificar que la columna password exista intentando un select
    const { error: colError } = await supabase.from('usuarios').select('password').limit(1);
    if (colError && (colError.message?.includes('password') || colError.code === 'PGRST204')) {
      console.log('⚠️ Columna password no existe en tabla usuarios. Usando mock DB.');
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

// Verificar al iniciar (lazy check on first request)
let checked = false;

router.post('/registro', async (req, res) => {
  const { email, password, nombre } = req.body;
  
  if (!email || !password || !nombre) {
    return res.status(400).json({ error: 'Faltan datos obligatorios' });
  }
  
  if (password.length < 6) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
  }
  
  try {
    if (!checked) {
      useMockFallback = !(await checkSupabaseTables());
      checked = true;
    }

    let usuario;
    
    const passwordHash = await bcrypt.hash(password, 12);

    if (useMockFallback) {
      const existing = await mockDb.findByEmail(email);
      if (existing) {
        return res.status(400).json({ error: 'Ese correo ya está registrado' });
      }
      usuario = await mockDb.insert({
        id: crypto.randomUUID(),
        email: email.toLowerCase().trim(),
        nombre: nombre.trim(),
        password: passwordHash,
        saldo: 1000,
      });
    } else {
      const { data: existing } = await supabase
        .from('usuarios')
        .select('*')
        .eq('email', email.toLowerCase().trim())
        .single();
      
      if (existing) {
        return res.status(400).json({ error: 'Ese correo ya está registrado' });
      }
      
      const { data: nuevo, error } = await supabase
        .from('usuarios')
        .insert({
          id: crypto.randomUUID(),
          email: email.toLowerCase().trim(),
          nombre: nombre.trim(),
          password: passwordHash,
          saldo: 1000,
        })
        .select()
        .single();
      
      if (error || !nuevo) {
        console.error('❌ Error Supabase al crear usuario:', error);
        return res.status(500).json({ error: 'Error creando usuario', detalle: error?.message || 'Sin detalle' });
      }
      usuario = nuevo;
    }
    
    const token = jwt.sign(
      { id: usuario.id, email: usuario.email },
      JWT_SECRET,
      { expiresIn: '30d' }
    );
    
    res.json({ usuario, token });
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ error: 'Faltan datos' });
  }
  
  try {
    let usuario;
    
    if (!checked) {
      useMockFallback = !(await checkSupabaseTables());
      checked = true;
    }

    if (useMockFallback) {
      usuario = await mockDb.findByEmail(email);
      if (!usuario) {
        return res.status(401).json({ error: 'Usuario no encontrado' });
      }
      const valido = await bcrypt.compare(password, usuario.password || '');
      if (!valido) {
        return res.status(401).json({ error: 'Contraseña incorrecta' });
      }
    } else {
      const { data: encontrado, error } = await supabase
        .from('usuarios')
        .select('*')
        .eq('email', email.toLowerCase().trim())
        .single();
      
      if (error || !encontrado) {
        return res.status(401).json({ error: 'Usuario no encontrado' });
      }
      const valido = await bcrypt.compare(password, encontrado.password || '');
      if (!valido) {
        return res.status(401).json({ error: 'Contraseña incorrecta' });
      }
      // No devolver password al cliente
      const { password: _, ...usuarioSinPassword } = encontrado;
      usuario = usuarioSinPassword;
    }
    
    const token = jwt.sign(
      { id: usuario.id, email: usuario.email },
      JWT_SECRET,
      { expiresIn: '30d' }
    );
    
    res.json({ usuario, token });
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

router.get('/me', async (req, res) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }
  
  const token = authHeader.substring(7);
  
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { id: string };
    let usuario;
    
    if (!checked) {
      useMockFallback = !(await checkSupabaseTables());
      checked = true;
    }

    if (useMockFallback) {
      usuario = await mockDb.findById(decoded.id);
    } else {
      const { data: encontrado, error } = await supabase
        .from('usuarios')
        .select('*')
        .eq('id', decoded.id)
        .single();
      
      if (error || !encontrado) {
        return res.status(404).json({ error: 'Usuario no encontrado' });
      }
      usuario = encontrado;
    }
    
    if (!usuario) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    
    res.json(usuario);
  } catch {
    res.status(401).json({ error: 'Token inválido' });
  }
});

// /sync - Solo para sincronización autenticada con token válido
router.post('/sync', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }

  const token = authHeader.substring(7);
  const { id, email, nombre } = req.body;

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { id: string };
    if (decoded.id !== id) {
      return res.status(403).json({ error: 'Token no corresponde al usuario' });
    }

    let usuario;
    
    if (!checked) {
      useMockFallback = !(await checkSupabaseTables());
      checked = true;
    }

    if (useMockFallback) {
      usuario = await mockDb.findById(id);
      if (!usuario) {
        usuario = await mockDb.insert({
          id,
          email: email.toLowerCase().trim(),
          nombre: nombre || 'Usuario',
          saldo: 1000,
        });
      }
    } else {
      const { data: existing } = await supabase
        .from('usuarios')
        .select('*')
        .eq('id', id)
        .single();
      
      if (!existing) {
        await supabase.from('usuarios').insert({
          id,
          email: email.toLowerCase().trim(),
          nombre: nombre || 'Usuario',
          saldo: 1000,
        });
      }
    }
    
    const nuevoToken = jwt.sign({ id, email }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ token: nuevoToken });
  } catch {
    res.status(401).json({ error: 'Token inválido' });
  }
});

export default router;

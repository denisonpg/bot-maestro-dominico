import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { supabase } from '../utils/supabase';
import { mockDb } from '../utils/mockDb';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('FATAL: JWT_SECRET no está configurado en las variables de entorno');
}

let useMockFallback = !process.env.SUPABASE_URL;

async function checkSupabaseTables(): Promise<boolean> {
  if (!process.env.SUPABASE_URL || !supabase) return false;
  try {
    const { error } = await supabase.from('usuarios').select('id', { count: 'exact', head: true });
    if (error && (error.message?.includes('does not exist') || error.code === '42P01')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

let checked = false;

// POST /api/auth/recargar
router.post('/', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }

  const token = authHeader.substring(7);
  const { monto } = req.body;

  if (!monto || typeof monto !== 'number' || monto < 1) {
    return res.status(400).json({ error: 'Monto inválido' });
  }

  const montosPermitidos = [100, 500, 1000, 5000, 10000];
  if (!montosPermitidos.includes(monto)) {
    return res.status(400).json({ error: 'Monto no permitido' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { id: string };

    if (!checked) {
      useMockFallback = !(await checkSupabaseTables());
      checked = true;
    }

    let usuario;
    let nuevoSaldo;

    if (useMockFallback) {
      usuario = await mockDb.findById(decoded.id);
      if (!usuario) {
        return res.status(404).json({ error: 'Usuario no encontrado' });
      }
      nuevoSaldo = (usuario.saldo || 0) + monto;
      await mockDb.update(decoded.id, { saldo: nuevoSaldo });
    } else {
      // UPDATE atómico para evitar race conditions
      const { data: updated, error: updateError } = await supabase
        .rpc('incrementar_saldo', { user_id: decoded.id, incremento: monto });

      if (updateError) {
        // Fallback si la función RPC no existe
        const { data: usuarioActual } = await supabase
          .from('usuarios')
          .select('saldo')
          .eq('id', decoded.id)
          .single();

        if (!usuarioActual) {
          return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        nuevoSaldo = (usuarioActual.saldo || 0) + monto;

        const { error: updateError2 } = await supabase
          .from('usuarios')
          .update({ saldo: nuevoSaldo })
          .eq('id', decoded.id);

        if (updateError2) {
          return res.status(500).json({ error: 'Error actualizando saldo' });
        }
      } else {
        nuevoSaldo = updated;
      }

      // Intentar registrar transacción (si la tabla existe)
      try {
        await supabase.from('transacciones').insert({
          usuario_id: decoded.id,
          tipo: 'recarga',
          monto,
          descripcion: `Recarga de ${monto} puntos`,
        });
      } catch {
        // Ignorar si la tabla no existe
      }

      const { data: usuarioActualizado } = await supabase
        .from('usuarios')
        .select('*')
        .eq('id', decoded.id)
        .single();

      usuario = usuarioActualizado;
    }

    res.json({
      mensaje: `¡Recarga exitosa! +${monto} puntos`,
      saldo: nuevoSaldo,
      usuario,
    });
  } catch (err) {
    res.status(401).json({ error: 'Token inválido' });
  }
});

export default router;

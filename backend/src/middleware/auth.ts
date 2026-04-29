import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { supabaseAnon } from '../utils/supabase';

export interface AuthRequest extends Request {
  usuario?: {
    id: string;
    email: string;
  };
}

export async function verificarToken(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }

  const token = authHeader.substring(7);

  try {
    // Verificar con Supabase
    const { data: { user }, error } = await supabaseAnon.auth.getUser(token);
    
    if (error || !user) {
      // Fallback: verificar con JWT local
      const secret = process.env.JWT_SECRET || 'fallback-secret';
      const decoded = jwt.verify(token, secret) as { id: string; email: string };
      req.usuario = decoded;
      return next();
    }

    req.usuario = {
      id: user.id,
      email: user.email || '',
    };

    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido' });
  }
}

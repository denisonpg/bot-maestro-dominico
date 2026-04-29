'use client';

import { useState, useEffect } from 'react';
import { obtenerUsuarioActual, iniciarSesionEmail, registrarseEmail, iniciarSesionGoogle, cerrarSesion, recargarSaldo } from '@/lib/supabase';
import { Usuario } from '@/types';

export function useAuth() {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    obtenerUsuarioActual().then((data) => {
      if (data) {
        setUsuario(data);
      }
      setCargando(false);
    });
  }, []);

  const login = async (email: string, password: string) => {
    const { data, error } = await iniciarSesionEmail(email, password);
    if (!error && data?.usuario) {
      setUsuario(data.usuario);
    }
    return { error: error ? new Error(error.message) : null };
  };

  const registro = async (email: string, password: string, nombre: string) => {
    const { data, error } = await registrarseEmail(email, password, nombre);
    if (!error && data?.usuario) {
      setUsuario(data.usuario);
    }
    return { error: error ? new Error(error.message) : null };
  };

  const loginGoogle = async () => {
    await iniciarSesionGoogle();
  };

  const recargar = async (monto: number) => {
    const { data, error } = await recargarSaldo(monto);
    if (!error && data?.usuario) {
      setUsuario(data.usuario);
    }
    return { data, error: error ? new Error(error.message) : null };
  };

  const logout = async () => {
    await cerrarSesion();
    setUsuario(null);
  };

  return { usuario, cargando, login, registro, loginGoogle, recargar, logout };
}

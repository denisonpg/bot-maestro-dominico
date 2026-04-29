import { createClient } from '@supabase/supabase-js';
import { getEnvUrl } from './env';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://gulieapnvsvgkddqmumc.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_Ny5eCS3-msc7fhC8GVN2iw_2n3atPVo';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
  },
});

const API_URL = getEnvUrl('NEXT_PUBLIC_API_URL');

async function safeFetchJson(url: string, options?: RequestInit) {
  const res = await fetch(url, options);
  const text = await res.text();
  
  // Detectar si recibimos HTML en vez de JSON
  if (text.trim().startsWith('<') || text.trim().startsWith('<!DOCTYPE')) {
    console.error('🚨 El servidor retornó HTML en vez de JSON:', url, text.substring(0, 200));
    throw new Error('El servidor retornó una página web en vez de datos. Revisa tu conexión o desactiva extensiones del navegador.');
  }
  
  try {
    return { res, data: JSON.parse(text) };
  } catch (parseErr) {
    console.error('🚨 JSON inválido del servidor:', url, text.substring(0, 200));
    throw new Error('Respuesta del servidor corrupta. Intenta recargar la página.');
  }
}

export async function obtenerUsuarioActual() {
  if (typeof window === 'undefined') return null;
  const token = localStorage.getItem('pintintin_token');
  if (!token) return null;
  
  try {
    const { res, data } = await safeFetchJson(`${API_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      localStorage.removeItem('pintintin_token');
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export async function iniciarSesionEmail(email: string, password: string) {
  try {
    const { res, data } = await safeFetchJson(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (res.ok && data.token) {
      localStorage.setItem('pintintin_token', data.token);
    }
    return { data, error: res.ok ? null : { message: data.error } };
  } catch (err: any) {
    return { data: null, error: { message: err.message || 'Error de conexión' } };
  }
}

export async function registrarseEmail(email: string, password: string, nombre: string) {
  try {
    const { res, data } = await safeFetchJson(`${API_URL}/api/auth/registro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, nombre }),
    });
    if (res.ok && data.token) {
      localStorage.setItem('pintintin_token', data.token);
    }
    return { data, error: res.ok ? null : { message: data.error } };
  } catch (err: any) {
    return { data: null, error: { message: err.message || 'Error de conexión' } };
  }
}

export async function iniciarSesionGoogle() {
  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '',
    },
  });
}

export async function recargarSaldo(monto: number) {
  if (typeof window === 'undefined') return { data: null, error: { message: 'No disponible en SSR' } };
  const token = localStorage.getItem('pintintin_token');
  if (!token) return { data: null, error: { message: 'No has iniciado sesión' } };

  try {
    const { res, data } = await safeFetchJson(`${API_URL}/api/auth/recargar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ monto }),
    });
    return { data, error: res.ok ? null : { message: data.error } };
  } catch (err: any) {
    return { data: null, error: { message: err.message || 'Error de conexión' } };
  }
}

export async function cerrarSesion() {
  await supabase.auth.signOut();
  if (typeof window !== 'undefined') {
    localStorage.removeItem('pintintin_token');
  }
  return { error: null };
}

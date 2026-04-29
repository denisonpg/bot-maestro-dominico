/**
 * Sanitiza variables de entorno NEXT_PUBLIC_* eliminando BOM y espacios.
 * Vercel a veces injecta un BOM invisible al inicio de las variables.
 */
export function getEnvUrl(key: 'NEXT_PUBLIC_API_URL' | 'NEXT_PUBLIC_SOCKET_URL'): string {
  const raw = process.env[key];
  if (!raw) {
    return key === 'NEXT_PUBLIC_API_URL'
      ? 'https://pintintin-backend.fly.dev'
      : 'http://localhost:3001';
  }
  return raw.trim().replace(/^\uFEFF/, '');
}

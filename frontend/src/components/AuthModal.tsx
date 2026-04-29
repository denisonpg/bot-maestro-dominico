'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Mail, Lock, User, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

interface Props {
  abierto: boolean;
  onCerrar: () => void;
}

export default function AuthModal({ abierto, onCerrar }: Props) {
  const [modo, setModo] = useState<'login' | 'registro'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nombre, setNombre] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [errores, setErrores] = useState<{
    email?: string;
    password?: string;
    nombre?: string;
  }>({});

  const { login, registro, loginGoogle } = useAuth();

  const calcularFortaleza = (pass: string): number => {
    let score = 0;
    if (pass.length >= 6) score += 20;
    if (pass.length >= 10) score += 20;
    if (/[A-Z]/.test(pass)) score += 20;
    if (/[0-9]/.test(pass)) score += 20;
    if (/[^A-Za-z0-9]/.test(pass)) score += 20;
    return score;
  };

  const fortaleza = calcularFortaleza(password);

  const validarFormulario = (): boolean => {
    const nuevosErrores: {
      email?: string;
      password?: string;
      nombre?: string;
    } = {};

    if (!email.trim()) {
      nuevosErrores.email = 'El correo electrónico es obligatorio';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nuevosErrores.email = 'El formato del correo no es válido';
    }

    if (!password) {
      nuevosErrores.password = 'La contraseña es obligatoria';
    } else if (modo === 'registro' && password.length < 6) {
      nuevosErrores.password = 'La contraseña debe tener al menos 6 caracteres';
    }

    if (modo === 'registro') {
      if (!nombre.trim()) {
        nuevosErrores.nombre = 'El nombre es obligatorio';
      } else if (nombre.trim().length < 2) {
        nuevosErrores.nombre = 'El nombre debe tener al menos 2 caracteres';
      } else if (nombre.trim().length > 30) {
        nuevosErrores.nombre = 'El nombre no puede tener más de 30 caracteres';
      }
    }

    setErrores(nuevosErrores);
    return Object.keys(nuevosErrores).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!validarFormulario()) {
      return;
    }

    setCargando(true);

    try {
      if (modo === 'login') {
        const { error } = await login(email, password);
        if (error) throw error;
      } else {
        const { error } = await registro(email, password, nombre);
        if (error) throw error;
      }
      onCerrar();
    } catch (err: any) {
      setError(err.message || 'Algo salió mal. Intenta de nuevo.');
    } finally {
      setCargando(false);
    }
  };

  // Cierre con Escape
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && abierto) {
        onCerrar();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [abierto, onCerrar]);

  // Focus trap
  useEffect(() => {
    if (!abierto) return;

    const modal = document.getElementById('auth-modal');
    if (!modal) return;

    const focusableElements = modal.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstElement = focusableElements[0] as HTMLElement;
    const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

    firstElement?.focus();

    const handleTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      if (e.shiftKey && document.activeElement === firstElement) {
        e.preventDefault();
        lastElement?.focus();
      } else if (!e.shiftKey && document.activeElement === lastElement) {
        e.preventDefault();
        firstElement?.focus();
      }
    };

    modal.addEventListener('keydown', handleTab);
    return () => modal.removeEventListener('keydown', handleTab);
  }, [abierto]);

  const tieneErrores = Object.keys(errores).length > 0;

  return (
    <AnimatePresence>
      {abierto && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={onCerrar}
        >
          <motion.div
            id="auth-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={tieneErrores ? { scale: 1, opacity: 1, x: [0, -10, 10, -10, 10, 0] } : { scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ duration: 0.4 }}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md glass-strong rounded-2xl p-6 relative"
          >
            <button
              onClick={onCerrar}
              className="absolute top-4 right-4 p-1 hover:bg-white/10 rounded-lg transition-colors"
              aria-label="Cerrar modal"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 id="auth-modal-title" className="text-2xl font-bold text-center mb-6 font-display">
              {modo === 'login' ? '¡Dale, entra!' : 'Únete a la parranda'}
            </h2>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-pintin-red/20 border border-pintin-red/50 text-pintin-red px-4 py-2 rounded-lg text-sm mb-4"
              >
                {error}
              </motion.div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {modo === 'registro' && (
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
                  <input
                    type="text"
                    placeholder="Tu apodo"
                    value={nombre}
                    onChange={e => {
                      setNombre(e.target.value);
                      if (errores.nombre) setErrores(prev => ({ ...prev, nombre: undefined }));
                    }}
                    className="input-field w-full pl-10"
                    aria-invalid={errores.nombre ? 'true' : 'false'}
                    aria-describedby={errores.nombre ? 'nombre-error' : undefined}
                  />
                  {errores.nombre && (
                    <p id="nombre-error" className="text-red-400 text-xs mt-1">{errores.nombre}</p>
                  )}
                </div>
              )}

              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
                <input
                  type="email"
                  placeholder="Correo electrónico"
                  value={email}
                  onChange={e => {
                    setEmail(e.target.value);
                    if (errores.email) setErrores(prev => ({ ...prev, email: undefined }));
                  }}
                  className="input-field w-full pl-10"
                  aria-invalid={errores.email ? 'true' : 'false'}
                  aria-describedby={errores.email ? 'email-error' : undefined}
                />
                {errores.email && (
                  <p id="email-error" className="text-red-400 text-xs mt-1">{errores.email}</p>
                )}
              </div>

              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
                <input
                  type={mostrarPassword ? 'text' : 'password'}
                  placeholder="Contraseña"
                  value={password}
                  onChange={e => {
                    setPassword(e.target.value);
                    if (errores.password) setErrores(prev => ({ ...prev, password: undefined }));
                  }}
                  className="input-field w-full pl-10 pr-10"
                  aria-invalid={errores.password ? 'true' : 'false'}
                  aria-describedby={errores.password ? 'password-error' : undefined}
                />
                <button
                  type="button"
                  onClick={() => setMostrarPassword(!mostrarPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                  aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {mostrarPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
                {errores.password && (
                  <p id="password-error" className="text-red-400 text-xs mt-1">{errores.password}</p>
                )}
                {modo === 'registro' && password && (
                  <div className="mt-2">
                    <div className="h-1.5 w-full bg-gray-700 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          fortaleza < 30 ? 'bg-red-500 w-1/4' :
                          fortaleza < 60 ? 'bg-orange-500 w-2/4' :
                          fortaleza < 80 ? 'bg-yellow-500 w-3/4' :
                          'bg-green-500 w-full'
                        }`}
                      />
                    </div>
                    <p className={`text-xs mt-1 ${
                      fortaleza < 30 ? 'text-red-400' :
                      fortaleza < 60 ? 'text-orange-400' :
                      fortaleza < 80 ? 'text-yellow-400' :
                      'text-green-400'
                    }`}>
                      {fortaleza < 30 ? 'Débil' :
                       fortaleza < 60 ? 'Regular' :
                       fortaleza < 80 ? 'Buena' :
                       'Fuerte'}
                    </p>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={cargando}
                className="btn-primary w-full disabled:opacity-50"
              >
                {cargando ? 'Cargando...' : modo === 'login' ? 'Entrar' : 'Crear Cuenta'}
              </button>
            </form>

            <div className="mt-4 flex items-center gap-4">
              <div className="flex-1 h-px bg-white/10" />
              <span className="text-white/40 text-sm">o</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>

            <button
              onClick={loginGoogle}
              className="mt-4 w-full btn-secondary flex items-center justify-center gap-2"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Continuar con Google
            </button>

            <p className="mt-4 text-center text-sm text-white/60">
              {modo === 'login' ? '¿No tienes cuenta? ' : '¿Ya tienes cuenta? '}
              <button
                onClick={() => {
                  setModo(modo === 'login' ? 'registro' : 'login');
                  setError('');
                  setErrores({});
                }}
                className="text-pintin-gold hover:underline"
              >
                {modo === 'login' ? 'Regístrate' : 'Entra'}
              </button>
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

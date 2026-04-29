'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { User, LogOut, Menu, X, Coins, Gamepad2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useSocket } from '@/hooks/useSocket';
import { obtenerIniciales, obtenerColorAvatar, formatearSaldo } from '@/lib/utils';
import AuthModal from './AuthModal';

export default function Navbar() {
  const { usuario, cargando, logout } = useAuth();
  const { conectado, latencia } = useSocket();
  const [mostrarMenuUsuario, setMostrarMenuUsuario] = useState(false);

  const getIndicadorColor = () => {
    if (!conectado) return 'bg-red-500';
    if (latencia < 100) return 'bg-green-500';
    if (latencia < 300) return 'bg-yellow-500';
    return 'bg-red-500';
  };
  const [mostrarMenuMovil, setMostrarMenuMovil] = useState(false);
  const [mostrarAuth, setMostrarAuth] = useState(false);

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 z-50 glass-strong">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-2 sm:gap-3 group">
              <motion.div 
                whileHover={{ scale: 1.1, rotate: 5 }}
                whileTap={{ scale: 0.95 }}
                className="w-10 h-10 bg-gradient-to-br from-pintin-red to-pintin-gold rounded-xl flex items-center justify-center shadow-lg shadow-pintin-red/20 group-hover:shadow-pintin-gold/30 transition-shadow"
              >
                <Gamepad2 className="w-6 h-6 text-white" />
              </motion.div>
              <div className="hidden sm:block">
                <h1 className="text-xl font-bold text-gradient font-display group-hover:brightness-110 transition-all">Pintintín</h1>
                <p className="text-xs text-white/50 -mt-1 font-mono tracking-wider">ONLINE RD</p>
              </div>
            </Link>

            {/* Desktop Nav */}
            <div className="hidden md:flex items-center gap-6">
              <Link href="/" className="text-white/70 hover:text-white transition-colors text-sm font-medium">
                Inicio
              </Link>
              <Link href="/reglas" className="text-white/70 hover:text-white transition-colors text-sm font-medium">
                Reglas
              </Link>
              {usuario && (
                <Link href="/perfil" className="text-white/70 hover:text-white transition-colors text-sm font-medium">
                  Mi Perfil
                </Link>
              )}
            </div>

            {/* User Section */}
            <div className="flex items-center gap-2 sm:gap-3">
              {!cargando && usuario ? (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 group relative cursor-help">
                    <span className={`relative flex h-2.5 w-2.5`}>
                      <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${getIndicadorColor()}`}></span>
                      <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${getIndicadorColor()}`}></span>
                    </span>
                    <span className="text-xs text-gray-400 hidden sm:inline font-mono">{latencia}ms</span>
                    {/* Tooltip */}
                    <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-black/90 rounded-lg text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 border border-white/10">
                      {conectado ? `Conectado • ${latencia}ms` : 'Desconectado'}
                    </div>
                  </div>
                  <div className="hidden sm:flex items-center gap-2 glass px-3 py-1.5 rounded-full">
                    <Coins className="w-4 h-4 text-pintin-gold" />
                    <span className="text-sm font-semibold text-pintin-gold">
                      {formatearSaldo(usuario.saldo)}
                    </span>
                  </div>
                  
                  <div className="relative">
                    <button
                      onClick={() => setMostrarMenuUsuario(!mostrarMenuUsuario)}
                      className="flex items-center gap-2 glass px-3 py-1.5 rounded-full hover:bg-white/10 transition-colors"
                    >
                      <div className={`w-8 h-8 rounded-full ${obtenerColorAvatar(usuario.id)} flex items-center justify-center`}>
                        <span className="text-xs font-bold text-white">
                          {obtenerIniciales(usuario.nombre)}
                        </span>
                      </div>
                      <span className="hidden sm:block text-sm font-medium">{usuario.nombre}</span>
                    </button>

                    <AnimatePresence>
                      {mostrarMenuUsuario && (
                        <motion.div
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          className="absolute right-0 mt-2 w-48 glass-strong rounded-xl overflow-hidden"
                        >
                          <Link
                            href="/perfil"
                            onClick={() => setMostrarMenuUsuario(false)}
                            className="flex items-center gap-2 px-4 py-3 hover:bg-white/10 transition-colors"
                          >
                            <User className="w-4 h-4" />
                            <span className="text-sm">Mi Perfil</span>
                          </Link>
                          <button
                            onClick={() => {
                              logout();
                              setMostrarMenuUsuario(false);
                            }}
                            className="w-full flex items-center gap-2 px-4 py-3 hover:bg-white/10 transition-colors text-pintin-red"
                          >
                            <LogOut className="w-4 h-4" />
                            <span className="text-sm">Cerrar Sesión</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2" title={`Latencia: ${latencia}ms`}>
                    <span className={`relative flex h-2.5 w-2.5`}>
                      <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${getIndicadorColor()}`}></span>
                      <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${getIndicadorColor()}`}></span>
                    </span>
                    <span className="text-xs text-gray-400 hidden sm:inline">{latencia}ms</span>
                  </div>
                  <button
                    onClick={() => setMostrarAuth(true)}
                    className="btn-primary text-xs sm:text-sm px-2 py-1 sm:px-3 sm:py-1.5"
                  >
                    Entrar
                  </button>
                </>
              )}

              {/* Mobile menu button */}
              <button
                onClick={() => setMostrarMenuMovil(!mostrarMenuMovil)}
                className="md:hidden p-2 glass rounded-lg"
              >
                {mostrarMenuMovil ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        <AnimatePresence>
          {mostrarMenuMovil && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden glass-strong border-t border-white/10"
            >
              <div className="px-4 py-4 space-y-2">
                <Link href="/" onClick={() => setMostrarMenuMovil(false)} className="block py-2 text-white/70 hover:text-white">
                  Inicio
                </Link>
                <Link href="/reglas" onClick={() => setMostrarMenuMovil(false)} className="block py-2 text-white/70 hover:text-white">
                  Reglas
                </Link>
                {usuario && (
                  <Link href="/perfil" onClick={() => setMostrarMenuMovil(false)} className="block py-2 text-white/70 hover:text-white">
                    Mi Perfil
                  </Link>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      <AuthModal abierto={mostrarAuth} onCerrar={() => setMostrarAuth(false)} />
    </>
  );
}

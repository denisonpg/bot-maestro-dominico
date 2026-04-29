'use client';

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, MessageCircle, Zap } from 'lucide-react';
import { MensajeChat } from '@/types';

interface Props {
  mensajes: MensajeChat[];
  jugadorId: string;
  nombre: string;
  onEnviar: (mensaje: string, tipo?: 'texto' | 'rapido') => void;
}

const MENSAJES_RAPIDOS = [
  { key: 'paso', label: '¡Paso!' },
  { key: 'tengo', label: '¡Te tengo!' },
  { key: 'capicua', label: '¡Capicúa!' },
  { key: 'dale', label: '¡Dale!' },
  { key: 'buena', label: '¡Buena!' },
  { key: 'vamos', label: '¡Vamos!' },
];

export default function ChatSala({ mensajes, jugadorId, nombre, onEnviar }: Props) {
  const [mensaje, setMensaje] = useState('');
  const [mostrarRapidos, setMostrarRapidos] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [mensajes]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mensaje.trim()) {
      onEnviar(mensaje.trim());
      setMensaje('');
    }
  };

  return (
    <div className="glass rounded-2xl flex flex-col h-full min-h-[200px]">
      <div className="p-4 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-pintin-gold" />
          <h3 className="font-semibold">Chat de la Mesa</h3>
        </div>
        <button
          onClick={() => setMostrarRapidos(!mostrarRapidos)}
          className="text-xs glass px-2 py-1 rounded-lg hover:bg-white/10 transition-colors flex items-center gap-1"
        >
          <Zap className="w-3 h-3" />
          Rápidos
        </button>
      </div>

      <AnimatePresence>
        {mostrarRapidos && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-b border-white/10 overflow-hidden"
          >
            <div className="p-2 flex flex-wrap gap-2">
              {MENSAJES_RAPIDOS.map(mr => (
                <button
                  key={mr.key}
                  onClick={() => {
                    onEnviar(mr.key, 'rapido');
                    setMostrarRapidos(false);
                  }}
                  className="text-xs glass px-3 py-1.5 rounded-full hover:bg-pintin-gold/20 hover:text-pintin-gold transition-colors"
                >
                  {mr.label}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
        <AnimatePresence initial={false}>
          {mensajes.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`${
                msg.tipo === 'sistema'
                  ? 'text-center'
                  : msg.jugadorId === jugadorId
                    ? 'text-right'
                    : 'text-left'
              }`}
            >
              {msg.tipo === 'sistema' ? (
                <span className="text-xs text-pintin-gold/80 italic">{msg.mensaje}</span>
              ) : (
                <div
                  className={`inline-block max-w-[80%] px-3 py-2 rounded-xl text-sm ${
                    msg.jugadorId === jugadorId
                      ? 'bg-pintin-red/80 text-white'
                      : msg.tipo === 'rapido'
                        ? 'bg-pintin-gold/20 text-pintin-gold border border-pintin-gold/30'
                        : 'glass'
                  }`}
                >
                  {msg.jugadorId !== jugadorId && msg.tipo !== 'rapido' && (
                    <div className="text-xs text-white/50 mb-1">{msg.nombre}</div>
                  )}
                  {msg.mensaje}
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <form onSubmit={handleSubmit} className="p-4 border-t border-white/10 flex gap-2">
        <input
          type="text"
          value={mensaje}
          onChange={e => setMensaje(e.target.value)}
          placeholder="Escribe un mensaje..."
          className="input-field flex-1 text-sm"
        />
        <button
          type="submit"
          disabled={!mensaje.trim()}
          className="btn-primary px-3 disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}

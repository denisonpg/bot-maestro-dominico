'use client';

import { motion } from 'framer-motion';
import { Ficha } from '@/types';
import FichaDomino from './FichaDomino';

interface Props {
  fichas: Ficha[];
  pequena?: boolean;
  fichaRecienteId?: string;
}

const GAP = 2;

function esFichaDoble(ficha: Ficha): boolean {
  const izq = ficha.volteada ? ficha.derecha : ficha.izquierda;
  const der = ficha.volteada ? ficha.izquierda : ficha.derecha;
  return izq === der;
}

// Ancho de cada ficha en el tablero (px, tamaño normal)
function anchoFicha(ficha: Ficha): number {
  return esFichaDoble(ficha) ? 50 : 100;
}
function altoFicha(ficha: Ficha): number {
  return esFichaDoble(ficha) ? 100 : 50;
}

export default function TableroDomino({ fichas, fichaRecienteId }: Props) {
  if (fichas.length === 0) {
    return (
      <div className="flex items-center justify-center w-full h-full">
        <div className="text-white/20 text-sm font-medium tracking-wide">
          Arrastra tu primera ficha aquí...
        </div>
      </div>
    );
  }

  // Calcular ancho total de la cadena
  const anchoTotal = fichas.reduce((sum, f) => sum + anchoFicha(f) + GAP, -GAP);
  const altoMax = Math.max(...fichas.map(f => altoFicha(f)));

  // Escalar para caber en 560px de ancho y 130px de alto
  const maxW = 560;
  const maxH = 130;
  const escalaW = Math.min(1, maxW / anchoTotal);
  const escalaH = Math.min(1, maxH / altoMax);
  const escala = Math.min(escalaW, escalaH, 1);

  return (
    <div className="flex items-center justify-center w-full h-full">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: GAP * escala,
          transform: `scale(${escala})`,
          transformOrigin: 'center center',
        }}
      >
        {fichas.map((ficha, index) => {
          const esDoble = esFichaDoble(ficha);
          const isReciente = ficha.id === fichaRecienteId;
          return (
            <motion.div
              key={`${ficha.id}-${index}`}
              initial={isReciente ? { scale: 0, rotate: -180 } : false}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 250, damping: 18 }}
            >
              <FichaDomino
                ficha={ficha}
                horizontal={!esDoble}
                pequena={false}
                animada={isReciente}
              />
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

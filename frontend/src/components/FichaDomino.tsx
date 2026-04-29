'use client';

import { motion } from 'framer-motion';
import { Ficha } from '@/types';

interface Props {
  ficha: Ficha;
  horizontal?: boolean;
  pequena?: boolean;
  oculta?: boolean;
  seleccionable?: boolean;
  seleccionada?: boolean;
  onClick?: () => void;
  animada?: boolean;
  draggable?: boolean;
  onDragStartNative?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragEndNative?: () => void;
}

// ============================================================
// CONFIGURACION VISUAL REALISTA DE DOMINO
// ============================================================
const COLORES = {
  fondo: '#FFF8E7',           // Marfil calido
  borde: '#C9B896',           // Borde definido
  bordeOscuro: '#A89470',     // Sombra del borde
  linea: '#C9B896',           // Linea divisoria
  punto: '#1a1a1a',           // Negro casi puro para puntos
  dorso: '#2d3436',           // Fondo del dorso
  dorsoPattern: '#636e72',    // Patron del dorso
};

// Posiciones estandar de dados para cada numero (porcentajes de cada mitad cuadrada)
const POSICIONES_PUNTOS: Record<number, [number, number][]> = {
  0: [],
  1: [[50, 50]],
  2: [[25, 25], [75, 75]],
  3: [[25, 25], [50, 50], [75, 75]],
  4: [[25, 25], [75, 25], [25, 75], [75, 75]],
  5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]],
  6: [[25, 20], [75, 20], [25, 50], [75, 50], [25, 80], [75, 80]],
};

function PuntosCara({ valor, size }: { valor: number; size: number }) {
  const puntos = POSICIONES_PUNTOS[valor] || [];
  const puntoSize = size * 0.28; // ratio 0.28 del alto de la mitad

  return (
    <div className="relative w-full h-full">
      {puntos.map((pos, i) => (
        <div
          key={i}
          className="absolute rounded-full"
          style={{
            width: puntoSize,
            height: puntoSize,
            left: `${pos[0]}%`,
            top: `${pos[1]}%`,
            transform: 'translate(-50%, -50%)',
            background: COLORES.punto,
            boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.4)',
          }}
        />
      ))}
    </div>
  );
}

export default function FichaDomino({
  ficha,
  horizontal = false,
  pequena = false,
  oculta = false,
  seleccionable = false,
  seleccionada = false,
  onClick,
  animada = false,
  draggable = false,
  onDragStartNative,
  onDragEndNative,
}: Props) {
  // Si la ficha fue volteada en la mesa, intercambiamos visualmente
  const izquierda = ficha.volteada ? ficha.derecha : ficha.izquierda;
  const derecha = ficha.volteada ? ficha.izquierda : ficha.derecha;

  // Tamanos segun orientacion y modo (proporcion 2:1)
  const sizes = pequena
    ? horizontal
      ? { w: 70, h: 35, punto: 8 }
      : { w: 35, h: 70, punto: 8 }
    : horizontal
      ? { w: 100, h: 50, punto: 12 }
      : { w: 50, h: 100, punto: 12 };

  const borderRadius = pequena ? 6 : 8;

  // Estilo base de la ficha realista
  const fichaStyle: React.CSSProperties = {
    width: sizes.w,
    height: sizes.h,
    background: 'linear-gradient(180deg, #FFF8E7 0%, #F5E6C8 100%)',
    borderRadius,
    position: 'relative',
    boxShadow: seleccionada
      ? '0 0 0 3px #f59e0b, 0 1px 0 #E8DCC8, 0 3px 0 #D4C4A8, 0 6px 12px rgba(0,0,0,0.35)'
      : '0 1px 0 #E8DCC8, 0 3px 0 #D4C4A8, 0 6px 12px rgba(0,0,0,0.35)',
    cursor: seleccionable ? 'pointer' : draggable ? 'grab' : 'default',
    userSelect: 'none',
    transform: seleccionada ? 'translateY(-8px) scale(1.05)' : undefined,
    transition: 'transform 0.2s, box-shadow 0.2s',
  };

  // Dorso de la ficha (cuando esta oculta)
  if (oculta) {
    return (
      <motion.div
        initial={animada ? { scale: 0, rotateY: 180 } : false}
        animate={{ scale: 1, rotateY: 0 }}
        transition={{ type: 'spring', stiffness: 200, damping: 15 }}
        style={{
          ...fichaStyle,
          backgroundColor: COLORES.dorso,
          backgroundImage: `
            radial-gradient(circle at 30% 30%, ${COLORES.dorsoPattern} 1px, transparent 1px),
            radial-gradient(circle at 70% 70%, ${COLORES.dorsoPattern} 1px, transparent 1px)
          `,
          backgroundSize: '8px 8px',
          border: `1px solid #1a1a1a`,
        }}
        onClick={onClick}
      />
    );
  }

  const innerContent = (
    <motion.div
      initial={animada ? { scale: 0, rotate: -180 } : false}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 200, damping: 15 }}
      style={fichaStyle}
      onClick={onClick}
      className={seleccionable ? 'hover:-translate-y-2 hover:scale-105' : ''}
    >
      {/* Borde exterior con relieve */}
      <div
        style={{
          position: 'absolute',
          inset: 1,
          borderRadius: borderRadius - 1,
          border: `1.5px solid ${COLORES.borde}`,
          boxShadow: `inset 0 0 3px ${COLORES.bordeOscuro}`,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: horizontal ? 'row' : 'column',
        }}
      >
        {/* Primera mitad */}
        <div style={{ flex: 1, position: 'relative', padding: pequena ? 2 : 4 }}>
          <PuntosCara valor={izquierda} size={sizes.punto} />
        </div>

        {/* Linea divisoria realista (degradado vertical sutil) */}
        <div
          style={{
            [horizontal ? 'width' : 'height']: 2,
            [horizontal ? 'height' : 'width']: '100%',
            background: 'linear-gradient(to bottom, rgba(201,184,150,0.4), rgba(201,184,150,1), rgba(201,184,150,0.4))',
            boxShadow: 'inset 0 0 1px rgba(0,0,0,0.15)',
            flexShrink: 0,
          }}
        />

        {/* Segunda mitad */}
        <div style={{ flex: 1, position: 'relative', padding: pequena ? 2 : 4 }}>
          <PuntosCara valor={derecha} size={sizes.punto} />
        </div>
      </div>

      {/* Reflejo de luz superior */}
      <div
        style={{
          position: 'absolute',
          top: 2,
          left: 4,
          right: 4,
          height: '30%',
          borderRadius: `${borderRadius - 2}px ${borderRadius - 2}px 40% 40%`,
          background: 'linear-gradient(to bottom, rgba(255,255,255,0.25) 0%, transparent 100%)',
          pointerEvents: 'none',
        }}
      />
    </motion.div>
  );

  // Si es draggable, envolver en div nativo para HTML5 drag & drop
  if (draggable) {
    return (
      <div
        draggable
        onDragStart={onDragStartNative}
        onDragEnd={onDragEndNative}
        style={{ display: 'inline-block', cursor: 'grab' }}
      >
        {innerContent}
      </div>
    );
  }

  return innerContent;
}

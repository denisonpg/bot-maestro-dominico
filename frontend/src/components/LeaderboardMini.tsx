'use client';

import { motion } from 'framer-motion';
import { Trophy, Crown, Medal } from 'lucide-react';

interface JugadorTop {
  nombre: string;
  saldo: number;
  avatar: string;
  partidas_ganadas: number;
}

interface Props {
  jugadores: JugadorTop[];
}

export default function LeaderboardMini({ jugadores }: Props) {
  if (!jugadores || jugadores.length === 0) return null;

  const getRankIcon = (index: number) => {
    if (index === 0) return <Crown className="w-5 h-5 text-yellow-400" />;
    if (index === 1) return <Medal className="w-5 h-5 text-gray-300" />;
    if (index === 2) return <Medal className="w-5 h-5 text-amber-600" />;
    return <span className="text-gray-500 text-sm w-5 text-center">{index + 1}</span>;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass rounded-2xl p-6 mt-8"
    >
      <div className="flex items-center gap-2 mb-4">
        <Trophy className="w-5 h-5 text-pintin-gold" />
        <h3 className="text-lg font-bold text-white">Top Jugadores</h3>
      </div>
      <div className="space-y-3">
        {jugadores.map((j, i) => (
          <div key={i} className="flex items-center gap-3 p-2 rounded-lg bg-white/5">
            {getRankIcon(i)}
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-pintin-gold to-pintin-red flex items-center justify-center text-xs font-bold text-white">
              {j.nombre.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1">
              <div className="text-white font-medium text-sm">{j.nombre}</div>
              <div className="text-gray-400 text-xs">{j.partidas_ganadas} victorias</div>
            </div>
            <div className="text-pintin-gold font-bold text-sm">
              {j.saldo.toLocaleString()} pts
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

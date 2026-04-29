/**
 * Script para simular partidas de dominó y benchmark de bots.
 * Uso: npx ts-node src/scripts/simular.ts
 */

import { simularPartida, benchmarkBots, crearConfigBots } from '../utils/botSimulator';

console.log('╔══════════════════════════════════════════════════════════════╗');
console.log('║         SIMULADOR DE BOTS DE DOMINÓ — PINTINTÍN             ║');
console.log('╚══════════════════════════════════════════════════════════════╝\n');

// ── Demo: una partida con logs ──
console.log('▶ PARTIDA DE DEMOSTRACIÓN (verbose)\n');
const demo = simularPartida({
  jugadores: crearConfigBots(4),
  maxRondas: 20,
  maxPuntos: 200,
  verbose: true,
});

console.log('\n────────────────────────────────────────────────────────────────');
console.log('Resultado demo:');
console.log(`  Rondas: ${demo.rondasJugadas}`);
console.log(`  Duración: ${demo.duracionMs}ms`);
console.log(`  Puntos:`);
for (const [id, pts] of Object.entries(demo.puntosFinales)) {
  console.log(`    ${id}: ${pts}`);
}

// ── Benchmark: 100 partidas ──
console.log('\n\n▶ BENCHMARK: 100 partidas\n');
const bench = benchmarkBots(
  {
    jugadores: crearConfigBots(4),
    maxRondas: 20,
    maxPuntos: 200,
    verbose: false,
  },
  100
);

console.log('Resultados:');
for (const [id, stats] of Object.entries(bench)) {
  console.log(`  ${id}: ${stats.victorias} victorias | ${stats.puntosPromedio} pts/ronda promedio | ${stats.rondasPromedio} rondas/partida`);
}

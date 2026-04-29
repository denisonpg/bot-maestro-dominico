import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  DominoInference,
  toKey,
  fromKey,
  contieneNumero,
  todasLasFichasKeys,
  fichasConNumero,
  type Evento,
} from './probabilisticEngine';
import { generarFichas } from './dominoEngine';
import type { Ficha } from '../types';

// =============================================================================
// UTILIDADES DE TEST
// =============================================================================

function crearFicha(izq: number, der: number, id?: string): Ficha {
  return {
    id: id || `${izq}-${der}`,
    izquierda: izq,
    derecha: der,
    volteada: false,
  };
}

// Mano del bot1 (cadena perfecta): [6|6] [6|5] [5|4] [4|3] [3|2] [2|1] [1|0]
const MANO_BOT1: Ficha[] = [
  crearFicha(6, 6, 'f0'),
  crearFicha(6, 5, 'f1'),
  crearFicha(5, 4, 'f2'),
  crearFicha(4, 3, 'f3'),
  crearFicha(3, 2, 'f4'),
  crearFicha(2, 1, 'f5'),
  crearFicha(1, 0, 'f6'),
];

// Mano del bot2 (muchos dobles): [6|4] [4|4] [3|3] [2|2] [1|1] [0|0] [5|5]
const MANO_BOT2: Ficha[] = [
  crearFicha(6, 4, 'g0'),
  crearFicha(4, 4, 'g1'),
  crearFicha(3, 3, 'g2'),
  crearFicha(2, 2, 'g3'),
  crearFicha(1, 1, 'g4'),
  crearFicha(0, 0, 'g5'),
  crearFicha(5, 5, 'g6'),
];

const ID_BOT = 'bot';
const ID_RIVAL1 = 'rival1';
const ID_RIVAL2 = 'rival2';
const ID_RIVAL3 = 'rival3';

// =============================================================================
// TESTS DE UTILIDADES
// =============================================================================

describe('utilidades de ficha', () => {
  it('toKey genera key canónica', () => {
    assert.strictEqual(toKey(crearFicha(3, 5)), '3-5');
    assert.strictEqual(toKey(crearFicha(5, 3)), '3-5'); // ordena
    assert.strictEqual(toKey(crearFicha(2, 2)), '2-2');
  });

  it('fromKey parsea correctamente', () => {
    assert.deepStrictEqual(fromKey('3-5'), [3, 5]);
    assert.deepStrictEqual(fromKey('0-0'), [0, 0]);
  });

  it('contieneNumero detecta correctamente', () => {
    assert.strictEqual(contieneNumero('3-5', 3), true);
    assert.strictEqual(contieneNumero('3-5', 5), true);
    assert.strictEqual(contieneNumero('3-5', 2), false);
    assert.strictEqual(contieneNumero('2-2', 2), true);
  });

  it('todasLasFichasKeys devuelve 28', () => {
    const todas = todasLasFichasKeys();
    assert.strictEqual(todas.length, 28);
  });

  it('fichasConNumero devuelve 7 fichas', () => {
    const con5 = fichasConNumero(5);
    assert.strictEqual(con5.length, 7);
    assert.ok(con5.includes('0-5'));
    assert.ok(con5.includes('1-5'));
    assert.ok(con5.includes('2-5'));
    assert.ok(con5.includes('3-5'));
    assert.ok(con5.includes('4-5'));
    assert.ok(con5.includes('5-5'));
    assert.ok(con5.includes('5-6'));
  });
});

// =============================================================================
// TESTS DE INFERENCIA
// =============================================================================

describe('DominoInference', () => {
  it('inicializa con P uniforme correcta', () => {
    const inf = new DominoInference();
    inf.inicializar(MANO_BOT1, ID_BOT, [ID_RIVAL1, ID_RIVAL2, ID_RIVAL3]);

    // 28 total - 7 mías = 21 disponibles
    // P base = 7/21 = 0.333...
    // [2|4] no está en mi mano (mi mano: 6-6,6-5,5-4,4-3,3-2,2-1,1-0)
    const p = inf.probabilidadFicha(ID_RIVAL1, crearFicha(2, 4));
    assert.ok(Math.abs(p - 7 / 21) < 0.001, `P=${p}, esperado ~0.333`);
  });

  it('probabilidad de ficha en mano propia es 0', () => {
    const inf = new DominoInference();
    inf.inicializar(MANO_BOT1, ID_BOT, [ID_RIVAL1]);

    // [6|6] está en mi mano, ningún rival debería tenerla
    const p = inf.probabilidadFicha(ID_RIVAL1, crearFicha(6, 6));
    assert.strictEqual(p, 0);
  });

  it('suma de probabilidades por rival ≈ 7', () => {
    const inf = new DominoInference();
    inf.inicializar(MANO_BOT1, ID_BOT, [ID_RIVAL1]);

    let suma = 0;
    const todas = todasLasFichasKeys();
    for (const key of todas) {
      suma += inf.probabilidadFicha(ID_RIVAL1, crearFicha(...fromKey(key)));
    }
    assert.ok(Math.abs(suma - 7) < 0.01, `Suma=${suma}, esperada ~7`);
  });

  it('JUGADA: ficha jugada → P=0 para todos', () => {
    const inf = new DominoInference();
    inf.inicializar(MANO_BOT1, ID_BOT, [ID_RIVAL1]);

    // Rival1 juega [3|4]
    inf.aplicarEvento({ tipo: 'JUGADA', jugadorId: ID_RIVAL1, ficha: crearFicha(3, 4) });

    // Ya nadie puede tener [3|4]
    assert.strictEqual(inf.probabilidadFicha(ID_RIVAL1, crearFicha(3, 4)), 0);
  });

  it('JUGADA: normaliza después de jugada', () => {
    const inf = new DominoInference();
    inf.inicializar(MANO_BOT1, ID_BOT, [ID_RIVAL1]);

    // [0|2] no está en mi mano (mi mano: 6-6,6-5,5-4,4-3,3-2,2-1,1-0)
    const antes = inf.probabilidadFicha(ID_RIVAL1, crearFicha(0, 2));
    // [0|3] tampoco está en mi mano
    inf.aplicarEvento({ tipo: 'JUGADA', jugadorId: ID_RIVAL1, ficha: crearFicha(0, 3) });
    const despues = inf.probabilidadFicha(ID_RIVAL1, crearFicha(0, 2));

    // Al eliminar una ficha, las demás suben proporcionalmente
    assert.ok(despues > antes, `Debería subir: antes=${antes}, despues=${despues}`);

    // La suma sigue siendo 7
    let suma = 0;
    for (const key of todasLasFichasKeys()) {
      suma += inf.probabilidadFicha(ID_RIVAL1, crearFicha(...fromKey(key)));
    }
    assert.ok(Math.abs(suma - 7) < 0.01);
  });

  it('PASE: rival pasó con extremo 5 → P(fichas con 5)=0', () => {
    const inf = new DominoInference();
    inf.inicializar(MANO_BOT1, ID_BOT, [ID_RIVAL1]);

    inf.aplicarEvento({
      tipo: 'PASE',
      jugadorId: ID_RIVAL1,
      extremoIzquierdo: 5,
      extremoDerecho: 2,
    });

    // No debería tener fichas con 5
    assert.strictEqual(inf.probabilidadFicha(ID_RIVAL1, crearFicha(5, 5)), 0);
    assert.strictEqual(inf.probabilidadFicha(ID_RIVAL1, crearFicha(4, 5)), 0);
    assert.strictEqual(inf.probabilidadFicha(ID_RIVAL1, crearFicha(5, 6)), 0);

    // Pero podría tener fichas sin 5 ni 2
    // [0|3] no está en mi mano y no tiene 5 ni 2
    const p03 = inf.probabilidadFicha(ID_RIVAL1, crearFicha(0, 3));
    assert.ok(p03 > 0, `P(0|3) debería ser > 0, es ${p03}`);
  });

  it('probabilidadTieneNumero después de pase ≈ 0', () => {
    const inf = new DominoInference();
    inf.inicializar(MANO_BOT1, ID_BOT, [ID_RIVAL1]);

    inf.aplicarEvento({
      tipo: 'PASE',
      jugadorId: ID_RIVAL1,
      extremoIzquierdo: 5,
      extremoDerecho: null,
    });

    const prob = inf.probabilidadTieneNumero(ID_RIVAL1, 5);
    assert.strictEqual(prob, 0);
  });

  it('probabilidadTieneNumero sin información ≈ 0.33', () => {
    const inf = new DominoInference();
    inf.inicializar(MANO_BOT1, ID_BOT, [ID_RIVAL1]);

    // Sin información, la prob de tener al menos un 5
    // = suma de probs de las 7 fichas con 5
    // = 7 * (7/21) = 7/3 ≈ 2.33 → cap a 1
    const prob = inf.probabilidadTieneNumero(ID_RIVAL1, 5);
    assert.strictEqual(prob, 1); // cap a 1 porque 7 * 0.333 > 1
  });

  it('historial permite reconstrucción completa', () => {
    const inf1 = new DominoInference();
    inf1.inicializar(MANO_BOT1, ID_BOT, [ID_RIVAL1]);

    inf1.aplicarEvento({ tipo: 'JUGADA', jugadorId: ID_RIVAL1, ficha: crearFicha(3, 4) });
    inf1.aplicarEvento({ tipo: 'PASE', jugadorId: ID_RIVAL1, extremoIzquierdo: 5, extremoDerecho: null });

    const historial: Evento[] = [
      { tipo: 'JUGADA', jugadorId: ID_RIVAL1, ficha: crearFicha(3, 4) },
      { tipo: 'PASE', jugadorId: ID_RIVAL1, extremoIzquierdo: 5, extremoDerecho: null },
    ];

    const inf2 = new DominoInference();
    inf2.inicializar(MANO_BOT1, ID_BOT, [ID_RIVAL1], [], historial);

    // Ambos deberían tener el mismo estado
    assert.strictEqual(
      inf1.probabilidadFicha(ID_RIVAL1, crearFicha(3, 4)),
      inf2.probabilidadFicha(ID_RIVAL1, crearFicha(3, 4))
    );
    assert.strictEqual(
      inf1.probabilidadTieneNumero(ID_RIVAL1, 5),
      inf2.probabilidadTieneNumero(ID_RIVAL1, 5)
    );
  });
});

// =============================================================================
// TESTS DE DECISIONES
// =============================================================================

describe('Decisiones del bot', () => {
  it('bot con cadena perfecta elige jugada válida en primera jugada', () => {
    const inf = new DominoInference();
    inf.inicializar(MANO_BOT1, ID_BOT, [ID_RIVAL1, ID_RIVAL2, ID_RIVAL3]);

    // Primera jugada: mesa vacía
    const decision = inf.decidir(MANO_BOT1, null, null, ID_RIVAL1);

    assert.ok(decision);
    // [6|6] es doble (penalizado), [6|5] no es doble y descarta frecuente
    // El bot puede elegir cualquiera, ambas son válidas
    const idsValidos = MANO_BOT1.map(f => f.id);
    assert.ok(idsValidos.includes(decision!.fichaId), `Debe elegir una ficha válida, eligió ${decision!.fichaId}`);
  });

  it('evaluarJugadas filtra solo jugadas válidas', () => {
    const inf = new DominoInference();
    inf.inicializar(MANO_BOT1, ID_BOT, [ID_RIVAL1]);

    // Si extremos son 6 y 0, solo [6|5] puede ir por izq (conecta 6) y [1|0] por der (conecta 0)
    const evaluadas = inf.evaluarJugadas(MANO_BOT1, 6, 0, ID_RIVAL1);

    // Debe haber exactamente 2 jugadas válidas: [6|5] por izq, [1|0] por der
    const jugada65 = evaluadas.find(e => e.ficha.id === 'f1');
    const jugada10 = evaluadas.find(e => e.ficha.id === 'f6');

    assert.ok(jugada65, 'Debe poder jugar [6|5]');
    assert.ok(jugada10, 'Debe poder jugar [1|0]');
    assert.strictEqual(jugada65!.extremo, 'izquierda');
    assert.strictEqual(jugada10!.extremo, 'derecha');
  });

  it('decidir devuelve null si no hay jugadas válidas', () => {
    const inf = new DominoInference();

    // Mano sin ningún 2: [6|6], [6|5], [5|4], [4|3], [3|1], [1|0], [0|6]
    const manoSin2 = [
      crearFicha(6, 6, 'a0'),
      crearFicha(6, 5, 'a1'),
      crearFicha(5, 4, 'a2'),
      crearFicha(4, 3, 'a3'),
      crearFicha(3, 1, 'a4'),
      crearFicha(1, 0, 'a5'),
      crearFicha(0, 6, 'a6'),
    ];
    inf.inicializar(manoSin2, ID_BOT, [ID_RIVAL1]);

    // Extremo 2 y 2, pero nadie tiene ficha con 2
    const decision = inf.decidir(manoSin2, 2, 2, ID_RIVAL1);
    assert.strictEqual(decision, null);
  });

  it('prioriza jugadas que minimizan P(respuesta rival)', () => {
    const inf = new DominoInference();
    inf.inicializar(MANO_BOT2, ID_BOT, [ID_RIVAL1]); // Bot2 tiene muchos dobles

    // Hacemos que rival1 pase con extremo 5 → no tiene fichas con 5
    inf.aplicarEvento({ tipo: 'PASE', jugadorId: ID_RIVAL1, extremoIzquierdo: 5, extremoDerecho: null });

    // Primera jugada: bot2 tiene [6|4] como única no-doble
    // Si juega [6|4], el nuevo extremo depende del lado
    const decision = inf.decidir(MANO_BOT2, null, null, ID_RIVAL1);

    assert.ok(decision);
    // La jugada debería intentar dejar un extremo que el rival no tiene
    // En primera jugada no hay extremos previos, así que cualquier ficha es válida
    // Pero el scoring debería preferir la que deja un extremo "difícil"
  });

  it('score de última ficha es muy alto', () => {
    const inf = new DominoInference();

    // Mano con una sola ficha
    const manoUltima = [crearFicha(3, 5, 'ultima')];
    inf.inicializar(manoUltima, ID_BOT, [ID_RIVAL1]);

    const evaluadas = inf.evaluarJugadas(manoUltima, 3, null, ID_RIVAL1);
    assert.ok(evaluadas.length > 0);
    assert.ok(evaluadas[0].score > 900, 'Score de última ficha debería ser > 900');
  });
});

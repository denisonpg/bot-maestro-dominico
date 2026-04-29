import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  generarFichas,
  barajarFichas,
  repartirFichas,
  determinarInicio,
  puedeJugarFicha,
  puedeJugar,
  puntosFicha,
  esCapicua,
  obtenerExtremoIzquierdo,
  obtenerExtremoDerecho,
  verificarTranca,
  puntosMano,
  jugadorConMenosPuntos,
  nuevoExtremo,
  alguienGanoRonda,
  siguienteTurno,
} from './dominoEngine';
import { Ficha, Jugador } from '../types';

// Helper para crear jugadores de test sin repetir campos
function j(partial: Partial<Jugador> & Pick<Jugador, 'id' | 'nombre' | 'fichas'>): Jugador {
  return {
    socketId: '',
    avatar: '',
    saldo: 0,
    listo: true,
    esEspectador: false,
    ...partial,
  };
}

describe('generarFichas', () => {
  it('debe generar exactamente 28 fichas', () => {
    const fichas = generarFichas();
    assert.strictEqual(fichas.length, 28);
  });

  it('debe generar fichas con valores válidos (0-6)', () => {
    const fichas = generarFichas();
    for (const f of fichas) {
      assert.ok(f.izquierda >= 0 && f.izquierda <= 6);
      assert.ok(f.derecha >= 0 && f.derecha <= 6);
      assert.ok(f.izquierda <= f.derecha);
    }
  });

  it('debe incluir todas las fichas dobles', () => {
    const fichas = generarFichas();
    for (let i = 0; i <= 6; i++) {
      assert.ok(fichas.some(f => f.izquierda === i && f.derecha === i), `Falta doble ${i}`);
    }
  });
});

describe('barajarFichas', () => {
  it('debe mantener el mismo número de fichas', () => {
    const fichas = generarFichas();
    const barajadas = barajarFichas(fichas);
    assert.strictEqual(barajadas.length, 28);
  });

  it('debe contener las mismas fichas (sin perder ninguna)', () => {
    const fichas = generarFichas();
    const barajadas = barajarFichas(fichas);
    for (const f of fichas) {
      assert.ok(
        barajadas.some(b => b.izquierda === f.izquierda && b.derecha === f.derecha),
        `Ficha [${f.izquierda},${f.derecha}] perdida`
      );
    }
  });
});

describe('repartirFichas', () => {
  it('debe repartir 7 fichas a cada jugador (4 jugadores)', () => {
    const fichas = generarFichas();
    const manos = repartirFichas(fichas, 4);
    assert.strictEqual(manos.length, 4);
    for (const mano of manos) {
      assert.strictEqual(mano.length, 7);
    }
  });

  it('debe repartir todas las fichas (sin restos)', () => {
    const fichas = generarFichas();
    const manos = repartirFichas(fichas, 4);
    const total = manos.reduce((sum, m) => sum + m.length, 0);
    assert.strictEqual(total, 28);
  });
});

describe('determinarInicio', () => {
  it('debe elegir al jugador con el doble más alto', () => {
    const manos: Ficha[][] = [
      [{ id: '1', izquierda: 1, derecha: 1 }],
      [{ id: '2', izquierda: 5, derecha: 5 }],
      [{ id: '3', izquierda: 3, derecha: 3 }],
    ];
    assert.strictEqual(determinarInicio(manos), 1);
  });

  it('debe elegir al jugador con la ficha más alta si no hay dobles', () => {
    const manos: Ficha[][] = [
      [{ id: '1', izquierda: 1, derecha: 2 }],
      [{ id: '2', izquierda: 5, derecha: 6 }],
      [{ id: '3', izquierda: 3, derecha: 4 }],
    ];
    assert.strictEqual(determinarInicio(manos), 1);
  });
});

describe('puedeJugarFicha', () => {
  it('primera ficha: cualquiera es válida', () => {
    const ficha: Ficha = { id: '1', izquierda: 3, derecha: 4 };
    const resultado = puedeJugarFicha(ficha, null, null);
    assert.strictEqual(resultado.valido, true);
  });

  it('ficha que coincide con extremo izquierdo', () => {
    const ficha: Ficha = { id: '1', izquierda: 3, derecha: 5 };
    const resultado = puedeJugarFicha(ficha, 3, 6);
    assert.strictEqual(resultado.valido, true);
    assert.ok(resultado.lados.includes('izquierda'));
  });

  it('ficha que coincide con extremo derecho', () => {
    const ficha: Ficha = { id: '1', izquierda: 3, derecha: 5 };
    const resultado = puedeJugarFicha(ficha, 1, 5);
    assert.strictEqual(resultado.valido, true);
    assert.ok(resultado.lados.includes('derecha'));
  });

  it('ficha que no coincide con ningún extremo', () => {
    const ficha: Ficha = { id: '1', izquierda: 0, derecha: 0 };
    const resultado = puedeJugarFicha(ficha, 3, 6);
    assert.strictEqual(resultado.valido, false);
  });
});

describe('puedeJugar', () => {
  it('jugador puede jugar si tiene ficha válida', () => {
    const jugador = j({ id: '1', nombre: 'Test', fichas: [{ id: '1', izquierda: 3, derecha: 5 }] });
    assert.strictEqual(puedeJugar(jugador, 3, 6), true);
  });

  it('jugador no puede jugar si no tiene ficha válida', () => {
    const jugador = j({ id: '1', nombre: 'Test', fichas: [{ id: '1', izquierda: 0, derecha: 0 }] });
    assert.strictEqual(puedeJugar(jugador, 3, 6), false);
  });
});

describe('puntosFicha', () => {
  it('debe sumar ambos lados', () => {
    assert.strictEqual(puntosFicha({ id: '1', izquierda: 3, derecha: 4 }), 7);
    assert.strictEqual(puntosFicha({ id: '2', izquierda: 6, derecha: 6 }), 12);
  });
});

describe('esCapicua', () => {
  it('NO es capicua si no es la ultima ficha', () => {
    const ficha: Ficha = { id: '1', izquierda: 3, derecha: 4 };
    assert.strictEqual(esCapicua(ficha, 3, 4, false), false);
  });

  it('NO es capicua con dobles', () => {
    const ficha: Ficha = { id: '1', izquierda: 3, derecha: 3 };
    assert.strictEqual(esCapicua(ficha, 3, 3, true), false);
  });

  it('es capicua cuando la ultima ficha puede ir por ambos lados y no es doble', () => {
    // Tablero: [2|3] ... [4|5], extremos: 2 y 5
    // Ultima ficha del jugador: [2|5], puede ir por ambos lados
    const ficha: Ficha = { id: '1', izquierda: 2, derecha: 5 };
    assert.strictEqual(esCapicua(ficha, 2, 5, true), true);
  });

  it('NO es capicua si la ultima ficha solo puede por un lado', () => {
    // Tablero: [2|3] ... [4|5], extremos: 2 y 5
    // Ultima ficha: [2|6], solo puede por izquierda
    const ficha: Ficha = { id: '1', izquierda: 2, derecha: 6 };
    assert.strictEqual(esCapicua(ficha, 2, 5, true), false);
  });

  it('es capicua con ficha volteada', () => {
    // Tablero extremos: 3 y 4
    // Ultima ficha: [3|4], puede ir por ambos lados
    const ficha: Ficha = { id: '1', izquierda: 3, derecha: 4 };
    assert.strictEqual(esCapicua(ficha, 3, 4, true), true);
  });
});

describe('obtenerExtremoIzquierdo', () => {
  it('debe obtener el extremo izquierdo considerando volteo', () => {
    const f1: Ficha = { id: '1', izquierda: 2, derecha: 5, volteada: false };
    const f2: Ficha = { id: '2', izquierda: 2, derecha: 5, volteada: true };
    assert.strictEqual(obtenerExtremoIzquierdo([f1]), 2);
    assert.strictEqual(obtenerExtremoIzquierdo([f2]), 5);
  });
});

describe('obtenerExtremoDerecho', () => {
  it('debe obtener el extremo derecho considerando volteo', () => {
    const f1: Ficha = { id: '1', izquierda: 2, derecha: 5, volteada: false };
    const f2: Ficha = { id: '2', izquierda: 2, derecha: 5, volteada: true };
    assert.strictEqual(obtenerExtremoDerecho([f1]), 5);
    assert.strictEqual(obtenerExtremoDerecho([f2]), 2);
  });
});

describe('verificarTranca', () => {
  it('debe detectar tranca cuando nadie puede jugar', () => {
    const jugadores = [
      j({ id: '1', nombre: 'A', fichas: [{ id: '1', izquierda: 0, derecha: 0 }] }),
      j({ id: '2', nombre: 'B', fichas: [{ id: '2', izquierda: 1, derecha: 1 }] }),
    ];
    assert.strictEqual(verificarTranca(jugadores, 3, 6), true);
  });

  it('no debe detectar tranca si alguien puede jugar', () => {
    const jugadores = [
      j({ id: '1', nombre: 'A', fichas: [{ id: '1', izquierda: 3, derecha: 3 }] }),
      j({ id: '2', nombre: 'B', fichas: [{ id: '2', izquierda: 1, derecha: 1 }] }),
    ];
    assert.strictEqual(verificarTranca(jugadores, 3, 6), false);
  });
});

describe('puntosMano', () => {
  it('debe sumar los puntos de todas las fichas', () => {
    const jugador = j({
      id: '1', nombre: 'Test',
      fichas: [
        { id: '1', izquierda: 3, derecha: 4 },
        { id: '2', izquierda: 5, derecha: 6 },
      ],
    });
    assert.strictEqual(puntosMano(jugador), 18);
  });
});

describe('jugadorConMenosPuntos', () => {
  it('debe encontrar el jugador con menos puntos', () => {
    const jugadores = [
      j({ id: '1', nombre: 'A', fichas: [{ id: '1', izquierda: 6, derecha: 6 }] }),
      j({ id: '2', nombre: 'B', fichas: [{ id: '2', izquierda: 0, derecha: 0 }] }),
    ];
    assert.strictEqual(jugadorConMenosPuntos(jugadores)?.id, '2');
  });
});

describe('nuevoExtremo', () => {
  it('debe calcular correctamente el nuevo extremo izquierdo', () => {
    const ficha: Ficha = { id: '1', izquierda: 3, derecha: 5 };
    assert.strictEqual(nuevoExtremo(ficha, 3, 'izquierda'), 5);
  });

  it('debe calcular correctamente el nuevo extremo derecho', () => {
    const ficha: Ficha = { id: '1', izquierda: 3, derecha: 5 };
    assert.strictEqual(nuevoExtremo(ficha, 5, 'derecha'), 3);
  });

  it('debe calcular correctamente cuando la ficha se voltea', () => {
    const ficha: Ficha = { id: '1', izquierda: 2, derecha: 6 };
    assert.strictEqual(nuevoExtremo(ficha, 6, 'izquierda'), 2);
  });
});

describe('alguienGanoRonda', () => {
  it('debe detectar cuando un jugador se queda sin fichas', () => {
    const jugadores = [
      j({ id: '1', nombre: 'A', fichas: [] }),
      j({ id: '2', nombre: 'B', fichas: [{ id: '1', izquierda: 1, derecha: 1 }] }),
    ];
    assert.strictEqual(alguienGanoRonda(jugadores)?.id, '1');
  });

  it('debe retornar null si nadie ha ganado', () => {
    const jugadores = [
      j({ id: '1', nombre: 'A', fichas: [{ id: '1', izquierda: 1, derecha: 1 }] }),
      j({ id: '2', nombre: 'B', fichas: [{ id: '2', izquierda: 2, derecha: 2 }] }),
    ];
    assert.strictEqual(alguienGanoRonda(jugadores), null);
  });
});

describe('siguienteTurno', () => {
  it('debe rotar correctamente entre jugadores', () => {
    assert.strictEqual(siguienteTurno(0, 4), 1);
    assert.strictEqual(siguienteTurno(3, 4), 0);
    assert.strictEqual(siguienteTurno(1, 2), 0);
  });
});

// =============================================================================
// CASO ESPECIAL: Mano perfecta conectada [6|6] → [6|5] → [5|4] → ... → [1|0]
// =============================================================================

describe('mano perfecta conectada', () => {
  it('debe permitir jugar toda la cadena en secuencia correcta', () => {
    // Tablero vacío
    let board: Ficha[] = [];
    let left: number | null = null;
    let right: number | null = null;

    // Mano perfecta: [6,6], [6,5], [5,4], [4,3], [3,2], [2,1], [1,0]
    const mano: Ficha[] = [
      { id: 'd66', izquierda: 6, derecha: 6 },
      { id: 'd65', izquierda: 6, derecha: 5 },
      { id: 'd54', izquierda: 5, derecha: 4 },
      { id: 'd43', izquierda: 4, derecha: 3 },
      { id: 'd32', izquierda: 3, derecha: 2 },
      { id: 'd21', izquierda: 2, derecha: 1 },
      { id: 'd10', izquierda: 1, derecha: 0 },
    ];

    // Turno 1: jugar [6|6] → tablero: [6|6]
    let ficha = mano[0];
    let v = puedeJugarFicha(ficha, left, right);
    assert.strictEqual(v.valido, true, '[6|6] debe ser válida como primera ficha');
    board.push({ ...ficha, volteada: false });
    left = 6;
    right = 6;
    assert.strictEqual(obtenerExtremoIzquierdo(board), 6);
    assert.strictEqual(obtenerExtremoDerecho(board), 6);

    // Turno 2: jugar [6|5] por derecha → tablero: [6|6] - [6|5]
    // La izquierda de [6|5] es 6, que coincide con el extremo derecho (6)
    // NO se voltea: se juega tal cual [6|5]
    ficha = mano[1];
    v = puedeJugarFicha(ficha, left, right);
    assert.strictEqual(v.valido, true, '[6|5] debe conectar con 6');
    assert.ok(v.lados.includes('derecha'), '[6|5] puede ir por derecha');
    board.push({ ...ficha, volteada: false });
    left = 6;
    right = 5;
    assert.strictEqual(obtenerExtremoIzquierdo(board), 6);
    assert.strictEqual(obtenerExtremoDerecho(board), 5);

    // Turno 3: jugar [5|4] por derecha → tablero: [6|6] - [6|5] - [5|4]
    ficha = mano[2];
    v = puedeJugarFicha(ficha, left, right);
    assert.strictEqual(v.valido, true, '[5|4] debe conectar con 5');
    board.push({ ...ficha, volteada: false });
    left = 6;
    right = 4;
    assert.strictEqual(obtenerExtremoDerecho(board), 4);

    // Turno 4: jugar [4|3] por derecha
    ficha = mano[3];
    v = puedeJugarFicha(ficha, left, right);
    assert.strictEqual(v.valido, true, '[4|3] debe conectar con 4');
    board.push({ ...ficha, volteada: false });
    right = 3;
    assert.strictEqual(obtenerExtremoDerecho(board), 3);

    // Turno 5: jugar [3|2] por derecha
    ficha = mano[4];
    v = puedeJugarFicha(ficha, left, right);
    assert.strictEqual(v.valido, true, '[3|2] debe conectar con 3');
    board.push({ ...ficha, volteada: false });
    right = 2;

    // Turno 6: jugar [2|1] por derecha
    ficha = mano[5];
    v = puedeJugarFicha(ficha, left, right);
    assert.strictEqual(v.valido, true, '[2|1] debe conectar con 2');
    board.push({ ...ficha, volteada: false });
    right = 1;

    // Turno 7: jugar [1|0] por derecha
    ficha = mano[6];
    v = puedeJugarFicha(ficha, left, right);
    assert.strictEqual(v.valido, true, '[1|0] debe conectar con 1');
    board.push({ ...ficha, volteada: false });
    right = 0;

    // Verificación final del tablero
    assert.strictEqual(board.length, 7);
    assert.strictEqual(obtenerExtremoIzquierdo(board), 6);
    assert.strictEqual(obtenerExtremoDerecho(board), 0);

    // Verificar que la secuencia interna es correcta
    // [6|6], [6|5], [5|4], [4|3], [3|2], [2|1], [1|0]
    assert.strictEqual(board[0].izquierda, 6);
    assert.strictEqual(board[0].derecha, 6);
    // [6|5] NO se volteó: izquierda=6 toca el extremo derecho=6
    assert.strictEqual(board[1].izquierda, 6);
    assert.strictEqual(board[1].derecha, 5);
    assert.strictEqual(board[1].volteada, false);
    assert.strictEqual(board[2].izquierda, 5);
    assert.strictEqual(board[2].derecha, 4);
    assert.strictEqual(board[6].izquierda, 1);
    assert.strictEqual(board[6].derecha, 0);
  });

  it('debe permitir jugar [6|6] y luego [6|5] por IZQUIERDA (volteada)', () => {
    // Tablero: [6|6], extremos: 6|6
    // [6|5] puede ir por izquierda → se voltea para que el 6 toque
    const board: Ficha[] = [{ id: 'd66', izquierda: 6, derecha: 6, volteada: false }];
    const ficha: Ficha = { id: 'd65', izquierda: 6, derecha: 5 };

    const v = puedeJugarFicha(ficha, 6, 6);
    assert.strictEqual(v.valido, true);
    assert.ok(v.lados.includes('izquierda'));
    assert.ok(v.lados.includes('derecha'));

    // Si va por izquierda: [6|5] se voltea → [5|6]
    const nuevaFicha = { ...ficha, volteada: true };
    board.unshift(nuevaFicha);
    assert.strictEqual(obtenerExtremoIzquierdo(board), 5);
    assert.strictEqual(obtenerExtremoDerecho(board), 6);
  });
});

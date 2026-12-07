// Pruebas del motor de periodización. Correr con: node --test tests/
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  e1, semanasCarga, nivel, generar, semanaDelPlan, lunesDeSemana, recomendarVuelta
} from '../js/motor.js';
import { iso } from '../js/util.js';

// Perfil mínimo; cada prueba pisa lo que necesita
const perfil = (o = {}) => ({
  sexo: 'm', peso: 80, rm: { sentadilla: 120 }, salto: {}, experiencia: 3,
  enfoque: 'fuerza', recuperacion: 3, duracion: 12, carga: 3, prefs: {}, ...o
});
const ciclo = (o = {}, extra = {}) => ({ inicio: '2026-01-05', snap: { perfil: perfil(o), objetivos: [] }, ...extra });

describe('e1 (1RM estimado, Epley)', () => {
  test('sin reps es el mismo peso', () => assert.equal(e1(100, 0), 100));
  test('100 kg × 5', () => assert.ok(Math.abs(e1(100, 5) - 116.667) < 0.01));
});

describe('semanasCarga', () => {
  test('base según nivel', () => {
    assert.equal(semanasCarga(0, 3), 5);
    assert.equal(semanasCarga(1, 3), 4);
    assert.equal(semanasCarga(2, 3), 3);
  });
  test('buena recuperación suma, mala resta', () => {
    assert.equal(semanasCarga(0, 5), 6);
    assert.equal(semanasCarga(1, 2), 3);
  });
  test('deporte 3+ días resta y nunca baja de 2', () => {
    assert.equal(semanasCarga(1, 3, 3), 3);
    assert.equal(semanasCarga(2, 1, 3), 2);
  });
});

describe('nivel', () => {
  test('sentadilla 1,5× peso corporal es intermedio', () => {
    assert.equal(nivel(perfil(), []).n, 1);
  });
  test('sin experiencia siempre es principiante', () => {
    assert.equal(nivel(perfil({ experiencia: 0 }), []).n, 0);
  });
  test('marca de avanzado con poca experiencia queda en intermedio', () => {
    const p = { rm: { sentadilla: 160 } };
    assert.equal(nivel(perfil({ ...p, experiencia: 3 }), []).n, 2);
    assert.equal(nivel(perfil({ ...p, experiencia: 1.5 }), []).n, 1);
  });
});

describe('generar', () => {
  const plan = generar(ciclo());

  test('12 semanas en 3 bloques de 3+1', () => {
    assert.equal(plan.weeks.length, 12);
    assert.equal(plan.blocks.length, 3);
    plan.blocks.forEach((b, i) => {
      assert.equal(b.len, 4);
      assert.equal(b.start, i * 4);
    });
  });
  test('cada bloque cierra con descarga y el último con test', () => {
    plan.blocks.forEach((b, i) => {
      const fin = plan.weeks[b.start + b.len - 1];
      assert.equal(fin.tipo, i === plan.blocks.length - 1 ? 'test' : 'descarga');
      for (let j = b.start; j < b.start + b.len - 1; j++) assert.equal(plan.weeks[j].tipo, 'carga');
    });
  });
  test('intensidad acotada y series según el tipo de semana', () => {
    for (const w of plan.weeks) {
      assert.ok(w.int <= 97, `int ${w.int}`);
      if (w.tipo === 'descarga') assert.equal(w.sets, 2);
      if (w.tipo === 'test') assert.equal(w.sets, 1);
      if (w.tipo === 'carga') assert.ok(w.sets === 3 || w.sets === 4);
    }
  });
});

describe('pausas', () => {
  // Inicio lunes 5/1; pausa de 2 semanas desde el lunes 19/1 (semanas 2 y 3 del calendario)
  const cy = ciclo({}, { cortes: [{ desde: '2026-01-19', semanas: 2, motivo: 'vacaciones' }] });

  test('antes de la pausa avanza normal', () => {
    assert.deepEqual(semanaDelPlan(cy, new Date(2026, 0, 14)), { raw: 1, pausa: null });
  });
  test('durante la pausa devuelve la semana que se retoma', () => {
    const r = semanaDelPlan(cy, new Date(2026, 0, 21));
    assert.equal(r.raw, 2);
    assert.ok(r.pausa);
  });
  test('después de la pausa descuenta las semanas paradas', () => {
    assert.equal(semanaDelPlan(cy, new Date(2026, 1, 4)).raw, 2);
  });
  test('lunesDeSemana corre las semanas posteriores a la pausa', () => {
    assert.equal(iso(lunesDeSemana(cy, 1)), '2026-01-12');
    assert.equal(iso(lunesDeSemana(cy, 2)), '2026-02-02');
  });
});

describe('recomendarVuelta', () => {
  const plan = generar(ciclo());

  test('una semana sin entrenar: seguir', () => {
    assert.equal(recomendarVuelta(plan, 1, 5, 'vacaciones').opcion, 'seguir');
  });
  test('al final del ciclo: nuevo', () => {
    assert.equal(recomendarVuelta(plan, 2, plan.weeks.length, 'vacaciones').opcion, 'nuevo');
  });
  test('4 semanas a mitad de ciclo: nuevo y bajar cargas', () => {
    const r = recomendarVuelta(plan, 4, 5, 'vacaciones');
    assert.equal(r.opcion, 'nuevo');
    assert.equal(r.bajar, true);
  });
  test('lesión de 3 semanas: seguir pero bajando', () => {
    const r = recomendarVuelta(plan, 3, 5, 'lesion');
    assert.equal(r.opcion, 'seguir');
    assert.equal(r.bajar, true);
  });
});

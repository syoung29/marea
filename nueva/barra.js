// La barra en 3D con los discos de una carga: arma la ficha del motor de render de taste-skill (product-render)
// con los discos que van por lado, del más pesado (adentro) al más liviano (afuera), en los colores de competencia.
import { makeProduct } from '/movida/assets/objects/product-render/build.js';

// kg, color, radio y espesor (metros)
export const DISCOS = [
  [25, '#E05A47', .225, .054], [20, '#3D7BD9', .225, .046], [15, '#EBB93A', .225, .038], [10, '#4DB37A', .225, .032],
  [5, '#E4EDEF', .114, .026], [2.5, '#E05A47', .095, .019], [1.25, '#C9CED1', .08, .014]
];
const BARRA = 20;

export function porLado(kg) {
  let lado = Math.max(0, (kg - BARRA) / 2);
  const out = [];
  for (const [p] of DISCOS) while (lado >= p - 1e-9 && out.length < 9) { out.push(p); lado -= p; }
  return out;
}
export const textoPorLado = kg => { const l = porLado(kg); return l.length ? l.map(x => x.toLocaleString('es')).join(' + ') : 'solo la barra'; };

function spec(kg) {
  const lado = porLado(kg), mats = {
    barra: { kind: 'chrome' }, manga: { kind: 'metal', color: '#c9ced1' }, goma: { kind: 'rubber', color: '#1c2529' }
  };
  const parts = [
    { name: 'barra', type: 'tube', from: [-0.66, 0.225, 0], to: [0.66, 0.225, 0], r: 0.014, mat: 'barra' },
    { name: 'manga izq', type: 'tube', from: [-1.1, 0.225, 0], to: [-0.69, 0.225, 0], r: 0.025, cap: 'round', mat: 'manga' },
    { name: 'manga der', type: 'tube', from: [0.69, 0.225, 0], to: [1.1, 0.225, 0], r: 0.025, cap: 'round', mat: 'manga' }
  ];
  for (const s of [-1, 1]) {
    parts.push({ name: 'collar ' + s, type: 'cylinder', at: [s * 0.675, 0.225, 0], axis: 'x', r: 0.036, h: 0.03, round: 0.004, mat: 'manga' });
    let x = 0.692;
    lado.forEach((p, i) => {
      const [kgp, color, r, t] = DISCOS.find(d => d[0] === p), m = 'd' + String(kgp).replace('.', '_');
      mats[m] = mats[m] || { kind: kgp >= 10 ? 'paint' : 'metal', color, finish: 'satin' };
      x += t / 2;
      parts.push({ name: `disco ${p} ${s} ${i}`, type: 'cylinder', at: [s * x, 0.225, 0], axis: 'x', r, h: t, round: Math.min(0.012, t / 4), mat: m });
      if (r > 0.2) parts.push({ name: `aro ${s} ${i}`, type: 'torus', at: [s * (x - t / 2 - 0.001), 0.225, 0], axis: 'x', R: r * 0.72, r: 0.006, mat: 'goma' });
      x += t / 2 + 0.002;
    });
    parts.push({ name: 'traba ' + s, type: 'cylinder', at: [s * (x + 0.02), 0.225, 0], axis: 'x', r: 0.042, h: 0.04, round: 0.006, mat: 'goma' });
  }
  return {
    id: 'barra-' + String(kg).replace('.', '_'), name: 'Barra con ' + kg + ' kg', label: `Una barra olímpica cargada con ${kg.toLocaleString('es')} kg: ${textoPorLado(kg)} por lado`,
    units: 'm', angle: -30, camera: { elev: 12 }, turn: { mode: 'sway', amp: 30, period: 16 },
    colors: [{ id: 'base', name: 'Base', accent: '#EEA04C' }], supports: ['three-quarter', 'side', 'front'],
    materials: mats, parts
  };
}

// Monta la barra en un elemento; devuelve el controlador (destroy para liberar el WebGL)
export function montarBarra(el, kg) {
  try {
    const p = makeProduct(spec(kg), { base: location.href });
    return p.mount(el, { place: 'stage', mode: 'live', fill: 1.15, params: { turn: 1 }, palette: { bg: '#0d161b', surface: '#152229', ink: '#e4edef', accent: '#eea04c' } });
  } catch (e) { console.error('barra 3D', e); return null; }
}

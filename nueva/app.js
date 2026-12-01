// Marea nueva: la app entera rediseñada desde cero, con las piezas del kit de taste-skill.
// Usa los mismos datos que la versión clásica (mismo perfil, mismas series): lo que cargás acá aparece allá y al revés.
// Pantallas: Hoy (la barra en 3D con tus discos), Ciclo, Progreso y Pausas. Para editar tu perfil o la rutina, la clásica.
import { esc, r25, iso, parse, lunes, addD, fd, fmt, nid, clone } from '/js/util.js';
import { ejDe, MARCAS, SALTOS, registrarPropios } from '/js/ejercicios.js';
import { ENFOQUES, generar, objetivoEj, rpeTxt, rendimientoSemana, veredictoSemana, records, puntosLift, puntosSalto, proyeccionAjustada, proyeccion, mejorSerie, ultimaEntrada, semanaDelPlan, lunesDeSemana, cortesDe, recomendarVuelta, ajustesBaja, sugerirDescarga, elegirComp } from '/js/motor.js';
import { kilo } from '/js/mascotas.js';
import { montarBarra, textoPorLado } from './barra.js';

const KIT = '/movida/assets/';
const PALETA = { bg: '#0d161b', surface: '#152229', ink: '#e4edef', muted: '#93a5ac', accent: '#eea04c', accentInk: '#0d161b' };
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)');
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

/* ---------------- Datos: el mismo perfil que la clásica ---------------- */
const LS = 'marea.datos', lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const perfilId = lsGet('marea.activo') || 'principal', clave = perfilId === 'principal' ? LS : `${LS}.${perfilId}`;
let state = null;
try { const s = lsGet(clave); if (s) state = JSON.parse(s); } catch (e) { state = null; }
if (state) {
  state.propios = state.propios || [];
  state.ciclos.forEach(cy => { cy.logs = cy.logs || {}; cy.saltos = cy.saltos || []; cy.inicioRM = cy.inicioRM || { ...cy.snap.perfil.rm, ...cy.snap.perfil.salto }; });
  registrarPropios(state.propios);
}
const guardar = () => { try { localStorage.setItem(clave, JSON.stringify(state)); return true; } catch (e) { aviso('No se pudo guardar: el teléfono no tiene lugar. Liberá espacio y probá de nuevo.', 'error'); return false; } };
const activo = () => state.ciclos[state.ciclos.length - 1];
const planDe = cy => generar(cy, state.ciclos);
const TIPO = { carga: 'Carga', descarga: 'Descarga', test: 'Test' };
const MOTIVOS = { vacaciones: 'Vacaciones', lesion: 'Lesión', otro: 'Sin entrenar' };
const corto = k => ejDe(k).n.replace(/ \(.*\)/, '');
const esPlio = e => { const t = ejDe(e).t; return t === 'salto' || t === 'lanzamiento'; };
const semana = (cy, plan) => { const { raw, pausa } = semanaDelPlan(cy, new Date()); return { raw, pausa, c: Math.max(0, Math.min(plan.weeks.length - 1, raw)) }; };
const finCorte = c => addD(lunes(parse(c.desde)), c.semanas * 7 - 1);

/* ---------------- Piezas del kit: efectos, números que ruedan, título líquido ---------------- */
let vivos = [];   // controladores a liberar al cambiar de pantalla (WebGL)
const kitFx = () => import(KIT + 'effects/fx.js');
const kitRueda = () => Promise.all([import(KIT + 'moments/counter-rolls/moment.js'), import(KIT + 'moments/lib.js')]);
async function fondo(el, efecto, seed) {
  if (!el) return;
  try { const fx = await kitFx(); const c = await fx.mount(el, efecto, { palette: PALETA, seed }); if (c) vivos.push(c); } catch (e) { /* sin WebGL: queda el color */ }
}
async function ruedan(root) {
  if (REDUCE.matches) return;
  try {
    const [cr, lib] = await kitRueda();
    root.querySelectorAll('[data-rueda]').forEach(el => { if (/\d/.test(el.textContent)) { el.dataset.count = ''; cr.default(el, { duration: 1400, stagger: 80 }, lib); } });
  } catch (e) { /* quedan quietos */ }
}
async function liquido(el) {
  if (!el || REDUCE.matches || matchMedia('(pointer: coarse)').matches) return;
  try { window.__momentsManual = true; const mo = await import(KIT + 'moments/moments.js'); el.dataset.moment = 'liquid-type'; el.dataset.momentOpts = '{"strength":0.8,"radius":0.3}'; mo.mount(el); } catch (e) { /* queda quieto */ }
}
function liberar() { vivos.forEach(c => { try { c.destroy && c.destroy(); } catch (e) { /* ya estaba */ } }); vivos = []; }

/* ---------------- Ruteo ---------------- */
const PANTALLAS = [['hoy', 'Hoy'], ['ciclo', 'Ciclo'], ['progreso', 'Progreso'], ['pausas', 'Pausas']];
const ICONOS = {
  hoy: '<path d="M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  ciclo: '<path d="M4 20V10M9 20V6M14 20v-8M19 20V4"/>',
  progreso: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  pausas: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'
};
const ruta = () => { const r = location.hash.slice(1); return PANTALLAS.some(([k]) => k === r) ? r : 'hoy'; };

function nav() {
  const r = ruta();
  $('#nav-links').innerHTML = PANTALLAS.map(([k, n]) => `<a href="#${k}" class="nl ${r === k ? 'on' : ''}" ${r === k ? 'aria-current="page"' : ''}>${n}</a>`).join('');
  $('#barra-tabs').innerHTML = PANTALLAS.map(([k, n]) => `<a href="#${k}" class="bt ${r === k ? 'on' : ''}" ${r === k ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICONOS[k]}</svg><span>${n}</span></a>`).join('');
}

// Movimiento con criterio (auditoría con design-motion-principles y LottieFiles):
// la entrada grande del encabezado, una sola vez al abrir la app; al cambiar de pestaña, un fundido corto (180 ms);
// los números ruedan, las barras suben y las líneas se dibujan solo la primera vez que ves cada pantalla.
// Lo que se repite mucho (navegar semanas, guardar, cambiar de pestaña) no se anima de más.
let arrancada = false;
const vistas = new Set();
function render(animar = true) {
  liberar();
  nav();
  const main = $('#main');
  if (!state) { main.innerHTML = sinDatos(); fondo($('#hero-fx'), 'line-engraving', 4821); return; }
  const cy = activo(), plan = planDe(cy), r = ruta(), primera = !vistas.has(r);
  vistas.add(r);
  main.innerHTML = ({ hoy: pHoy, ciclo: pCiclo, progreso: pProgreso, pausas: pPausas })[r](plan, cy);
  if (!REDUCE.matches) {
    const clase = !arrancada ? 'entra' : animar ? 'cambio' : '';
    main.classList.remove('entra', 'cambio');
    if (clase) { void main.offsetWidth; main.classList.add(clase); }
  }
  arrancada = true;
  // Lo que se mueve en cada pantalla
  const f = $('#hero-fx'); if (f) fondo(f, f.dataset.efecto, +f.dataset.seed || 7);
  const b = $('#barra3d'); if (b) { const c = montarBarra(b, +b.dataset.kg); if (c) vivos.push(c); }
  if (primera) ruedan(main);
  liquido($('.hero h1'));
  if (r === 'ciclo') ola(primera);
  if (r === 'progreso' && primera) trazos();
}
addEventListener('hashchange', () => { render(); scrollTo({ top: 0, behavior: REDUCE.matches ? 'auto' : 'smooth' }); });

/* ---------------- Sin datos: invitación a armar el plan ---------------- */
function sinDatos() {
  return `<section class="hero hero--solo"><div class="hero-fx" id="hero-fx" data-efecto="line-engraving"></div>
    <div class="wrap hero-in"><div class="hero-txt">
      <p class="eyebrow">Marea nueva</p>
      <h1>Todavía no tenés un plan</h1>
      <p class="lead">Armalo en dos minutos con las preguntas de la versión clásica. Después volvés acá y lo ves todo así.</p>
      <div class="acciones"><a class="btn primary" href="/app/">Armar mi plan ${flecha}</a></div>
    </div></div></section>`;
}
const flecha = '<svg class="fl" viewBox="0 0 12 12" aria-hidden="true"><path d="M1 6h8M4.5 2.5 8 6l-3.5 3.5"/></svg>';

/* ---------------- HOY ---------------- */
function proxima(plan, cy, c) {
  const logs = (cy.logs || {})[c] || {}, w = plan.weeks[c];
  const s = state.rutina.find(x => !logs[x.id]) || null;
  // El básico del día: el primer ejercicio con kilos calculados
  let main = null;
  if (s) {
    const nP = s.items.filter(it => esPlio(it.e)).length;
    for (const it of s.items) { const o = objetivoEj(plan, w, it.e, nP, it.esq); if (o.conRM && ejDe(it.e).t === 'carga') { main = { it, o }; break; } }
  }
  return { s, main };
}
function pHoy(plan, cy) {
  const { raw, pausa, c } = semana(cy, plan), N = plan.weeks.length, w = plan.weeks[c], logs = (cy.logs || {})[c] || {};
  const hechos = state.rutina.filter(s => logs[s.id]).length, { s, main } = proxima(plan, cy, c);
  const nom = state.perfil.nombre || '', h = new Date().getHours(), saludo = h < 12 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches';
  const kg = main ? main.o.kg : 60;
  const recs = records(plan, cy);
  const ver = veredictoSemana(plan, cy, c);
  let titulo, lead;
  if (pausa) { titulo = `${MOTIVOS[pausa.motivo] || 'Pausa'} hasta el ${fd(finCorte(pausa))}`; lead = `El plan te espera: retomás con la semana ${c + 1}.`; }
  else if (raw < 0) { titulo = `Arrancás el ${fd(parse(cy.inicio))}`; lead = 'Ya podés mirar lo que viene.'; }
  else if (raw >= N) { titulo = 'Terminaste el ciclo'; lead = 'Cerralo en la versión clásica con tus marcas del test y arrancá el próximo.'; }
  else if (!s) { titulo = 'Semana completa'; lead = `Hiciste los ${hechos} entrenamientos. ${ver ? ver.txt + '.' : ''}`; }
  else { titulo = `Hoy: ${esc(s.nombre)}`; lead = main ? `${esc(corto(main.it.e))} ${main.o.sets} × ${main.o.reps} con <b>${fmt(main.o.kg, 'kg')}</b>. En la barra: ${textoPorLado(main.o.kg)} por lado.` : esc(s.items.map(it => corto(it.e)).join(' · ')); }
  const goal = w.tipo === 'test' ? [['Básicos', 'Test 1RM']] : [['Intensidad', `${Math.round(w.int)}%`], ['Esquema', `${w.sets}×${w.reps}`], ['RPE', w.tipo === 'descarga' ? '6' : rpeTxt(w)]];
  if (w.plyo) goal.push(['Saltos', `${w.plyo.c}`]);
  return `
  <section class="hero" aria-labelledby="hero-h">
    <div class="hero-fx" id="hero-fx" data-efecto="line-engraving" data-seed="4821"></div>
    <div class="wrap hero-in">
      <div class="hero-txt">
        <p class="eyebrow">${saludo}${nom ? ', ' + esc(nom) : ''} · Semana ${c + 1} de ${N} · <span class="pt ${w.tipo}">${TIPO[w.tipo]}</span></p>
        <h1 id="hero-h">${titulo}</h1>
        <p class="lead">${lead}</p>
        <div class="acciones">
          ${s && !pausa && raw >= 0 && raw < N ? `<button class="btn primary" data-act="cargar" data-s="${s.id}">Cargar el entrenamiento ${flecha}</button>` : ''}
          <a class="btn" href="#ciclo">Ver el ciclo</a>
        </div>
      </div>
      <div class="hero-obj">
        <div class="barra3d" id="barra3d" data-kg="${kg}" aria-label="La barra con ${fmt(kg, 'kg')}"></div>
        <p class="barra-txt"><span class="num" data-rueda>${fmt(kg, '')}</span> kg <span>· ${textoPorLado(kg)} por lado</span></p>
      </div>
    </div>
  </section>
  ${avisos(plan, cy, c, recs)}
  ${semanaHTML(plan, cy, c, raw, pausa)}
  ${frase()}`;
}
// Avisos: subió tu 1RM, venís por debajo, volviste de una pausa
const descartados = new Set();
function avisos(plan, cy, c, recs) {
  const out = [];
  if (recs.length) out.push(`<div class="aviso-rm"><span class="kilo-mini">${kilo('', 'happy')}</span><span>Con lo que cargaste, subió tu 1RM estimado: ${recs.map(r => `<b>${esc(corto(r.k))}</b> <span class="num">${state.perfil.rm[r.k] > 0 ? fmt(state.perfil.rm[r.k], '') + ' → ' : ''}${fmt(r.v, 'kg')}</span>`).join(' · ')}</span><button class="btn primary sm" data-act="usarRM" data-rs="${recs.map(r => r.k + ':' + r.v).join(',')}">Actualizar</button></div>`);
  const bajas = ajustesBaja(plan, cy, c).filter(r => !descartados.has('b' + r.k + r.v));
  if (bajas.length) out.push(`<div class="aviso-rm baja"><span class="kilo-mini">${kilo('', 'focus')}</span><span>En tus últimas semanas de carga quedaste por debajo en ${bajas.map(r => `<b>${esc(corto(r.k))}</b> <span class="num">${fmt(plan.p.rm[r.k], '')} → ${fmt(r.v, 'kg')}</span>`).join(' · ')}. ¿Ajusto tu 1RM para que las cargas sean alcanzables?</span><span class="fila"><button class="btn sm" data-act="descartar" data-id="${bajas.map(r => 'b' + r.k + r.v).join(',')}">Ahora no</button><button class="btn primary sm" data-act="usarRM" data-rs="${bajas.map(r => r.k + ':' + r.v).join(',')}">Ajustar</button></span></div>`);
  const vu = vueltaPendiente(cy);
  if (vu) {
    const rec = recomendarVuelta(plan, vu.semanas, semanaDelPlan(cy, parse(vu.desde)).raw, vu.motivo), nuevo = rec.opcion === 'nuevo';
    out.push(`<div class="aviso-rm vuelta"><span class="kilo-mini">${kilo('', 'happy')}</span><span><b>¡Volviste! ${vu.semanas} semanas sin entrenar.</b> ${esc(rec.txt)}${rec.bajar ? '<label class="chk"><input type="checkbox" id="v-bajar" checked> Bajar mis 1RM un 5% para volver</label>' : ''}</span><span class="fila"><button class="btn sm ${nuevo ? 'primary' : ''}" data-act="vueltaNuevo" data-id="${vu.id}">Ciclo nuevo</button><button class="btn sm ${nuevo ? '' : 'primary'}" data-act="vueltaSeguir" data-id="${vu.id}">Seguir este ciclo</button></span></div>`);
  }
  return out.length ? `<section class="wrap avisos">${out.join('')}</section>` : '';
}
function vueltaPendiente(cy) {
  const cal = Math.floor((lunes(new Date()) - parse(cy.inicio)) / (7 * 864e5));
  const c = cortesDe(cy).find(c => c.semanas >= 2 && !c.decision && cal >= c.d + c.semanas && cal <= c.d + c.semanas + 1);
  return c ? cy.cortes.find(x => x.id === c.id) : null;
}
// La semana que estás mirando: se puede ir para atrás y para adelante, convertir en descarga o pausar
let semVer = null;
function semanaHTML(plan, cy, c, raw, pausa) {
  const N = plan.weeks.length; if (semVer == null || semVer >= N) semVer = c;
  const wi = semVer, w = plan.weeks[wi], logs = (cy.logs || {})[wi] || {}, hechos = state.rutina.filter(s => logs[s.id]).length;
  const ver = veredictoSemana(plan, cy, wi), ov = (cy.overrides || {})[wi], lw = lunesDeSemana(cy, wi);
  const goal = w.tipo === 'test' ? [['Básicos', 'Test 1RM']] : [['Intensidad', `${Math.round(w.int)}%`], ['Esquema', `${w.sets}×${w.reps}`], ['RPE', w.tipo === 'descarga' ? '6' : rpeTxt(w)]];
  if (w.plyo) goal.push(['Saltos', `${w.plyo.c}`]);
  const esta = wi === c && raw >= 0 && raw < N, editable = (wi >= c || raw < 0) && w.tipo !== 'test' && (ov || w.tipo === 'carga');
  const pausable = esta && !pausa && !hechos, sug = sugerirDescarga(plan, cy, wi) && !(cy.overrides || {})[wi + 1];
  return `<section class="wrap bloque" aria-labelledby="sem-h">
    <div class="cab semana-cab">
      <button class="flecha-sem" data-act="semVer" data-d="-1" ${wi === 0 ? 'disabled' : ''} aria-label="Semana anterior">‹</button>
      <h2 id="sem-h">${esta ? 'Esta semana' : `Semana ${wi + 1}`} <span class="pt ${w.tipo}">${TIPO[w.tipo]}</span><span class="muted">Semana ${wi + 1} de ${N} · ${esc(plan.fases[w.fase].n)} · ${fd(lw)} – ${fd(addD(lw, 6))}</span></h2>
      <button class="flecha-sem" data-act="semVer" data-d="1" ${wi === N - 1 ? 'disabled' : ''} aria-label="Semana siguiente">›</button>
    </div>
    <div class="stats">${goal.map(([a, b]) => `<div class="stat"><span class="stat-l">${a}</span><span class="stat-n num" data-rueda>${b}</span></div>`).join('')}</div>
    <div class="acciones-sem">
      ${ver ? `<span class="chip ${ver.cls}">${ver.txt}</span>` : ''}
      ${wi !== c ? '<button class="btn sm" data-act="semHoy">Volver a esta semana</button>' : ''}
      ${editable ? `<button class="btn sm" data-act="toggleDes" data-i="${wi}">${ov ? 'Volver a semana de carga' : 'Convertir en descarga'}</button>` : ''}
      ${pausable ? '<button class="btn sm" data-act="pausaSemana">No puedo entrenar esta semana</button>' : ''}
    </div>
    ${sug ? `<div class="aviso-rm baja" style="margin-top:14px"><span class="kilo-mini">${kilo('', 'focus')}</span><span>Esta semana quedaste por debajo de lo planeado. Conviene <b>adelantar la descarga a la semana ${wi + 2}</b>.</span><button class="btn primary sm" data-act="adelantar" data-i="${wi + 1}">Adelantar</button></div>` : ''}
  </section>
  <section class="wrap bloque" aria-labelledby="ses-h">
    <div class="cab"><h2 id="ses-h">Entrenamientos <span class="muted">${hechos} de ${state.rutina.length} cargados</span></h2></div>
    <div class="sesiones">${state.rutina.map((x, i) => tarjetaSesion(plan, cy, wi, x, i, logs[x.id])).join('') || '<p class="muted">Tu rutina está vacía: armala en la versión clásica.</p>'}</div>
  </section>`;
}
function tarjetaSesion(plan, cy, wi, s, i, lg) {
  const rend = lg ? rendimientoSemana(plan, cy, wi).filter(r => r.sid === s.id && r.ratio != null) : [];
  const m = rend.length ? rend.reduce((a, x) => a + x.ratio, 0) / rend.length : null;
  const tag = m == null ? '' : m >= 1.005 ? `<span class="chip t-up">+${Math.round((m - 1) * 100) || 1}% vs plan</span>` : m >= .95 ? '<span class="chip t-mid">en el plan</span>' : `<span class="chip t-down">−${Math.round((1 - m) * 100)}% vs plan</span>`;
  const bor = tieneBorrador(s.id, wi), recien = lg && recienGuardada === s.id;
  if (recien) recienGuardada = null;
  const tilde = `<svg class="tilde ${recien ? 'dibuja' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4L19 7" pathLength="1"/></svg>`;
  return `<button class="ses ${lg ? 'hecha' : ''} ${bor ? 'a-medias' : ''} ${recien ? 'recien' : ''}" data-act="cargar" data-s="${s.id}" data-w="${wi}">
    <span class="ses-top"><span class="ses-n num">${lg ? tilde : i + 1}</span>${tag}${bor ? '<span class="chip t-mid">a medias</span>' : ''}</span>
    <b>${esc(s.nombre)}</b>
    <span class="muted">${s.items.map(it => esc(corto(it.e))).join(' · ')}</span>
    <span class="ses-pie">${bor ? 'Seguir cargando' : lg ? 'Cargado el ' + fd(parse(lg.fecha)) + ' · editar' : 'Cargar'} ${flecha}</span>
  </button>`;
}
function frase() {
  return `<section class="frase"><div class="wrap"><p class="grande" data-liquido>Entrená en mareas</p><p class="muted">Semanas que suben, una que baja para recuperar, y vuelta a subir.</p></div></section>`;
}

/* ---------------- Cargar un entrenamiento: hoja completa ---------------- */
function hoja(sid, semW) {
  const cy = activo(), plan = planDe(cy), c = semW != null && !isNaN(semW) ? semW : semana(cy, plan).c, w = plan.weeks[c], s = state.rutina.find(x => x.id === sid); if (!s) return;
  const lg = ((cy.logs || {})[c] || {})[sid], nP = s.items.filter(it => esPlio(it.e)).length, P = plan.p.peso || 0, bor = leerBorrador(sid, c);
  const bloques = s.items.map(it => {
    const d = ejDe(it.e), o = objetivoEj(plan, w, it.e, nP, it.esq), g = lg && lg.ej[it.id] && lg.ej[it.id].e === it.e ? lg.ej[it.id] : null;
    const b = bor && bor.ej[it.id], prev = ultimaEntrada(cy, it.e, c), n = Math.max(b ? b.s.length : 0, g ? g.s.length : 0, o.sets || 3);
    const prevKg = prev && (d.t === 'carga' || d.t === 'lastre') ? (mejorSerie(prev, P) || {}).kg : null;
    const skip = b ? b.skip : !!(lg && lg.ej[it.id] && lg.ej[it.id].skip);
    const fila = k => {
      // Lo que escribiste y no guardaste (borrador) manda sobre lo guardado
      const x = b ? b.s[k] : g ? g.s[k] : null;
      const inp = (f, v, ph, lbl, step) => `<input type="number" inputmode="${f === 'reps' || f === 'seg' ? 'numeric' : 'decimal'}" enterkeyhint="next" step="${step}" min="0" data-f="${f}" value="${v ?? ''}" placeholder="${ph ?? ''}" aria-label="${lbl}, serie ${k + 1}">`;
      if (d.t === 'salto' || d.t === 'lanzamiento') return `<div class="serie"><span class="si num">${k + 1}</span>${inp('reps', x && x.reps, o.reps, 'Repeticiones', 1)}<span>reps</span>${d.marca ? inp('marca', x && x.marca, '', 'Marca', .5) + `<span>${d.marca}</span>` : ''}</div>`;
      if (d.t === 'tiempo') return `<div class="serie"><span class="si num">${k + 1}</span>${inp('seg', x && x.seg, o.seg || 30, 'Segundos', 5)}<span>seg</span></div>`;
      const ph = o.conRM ? o.kg : prevKg != null ? prevKg : d.t === 'lastre' ? 0 : '';
      return `<div class="serie"><span class="si num">${k + 1}</span>${inp('kg', x && x.kg, ph, 'Kilos', .5)}<span>${d.t === 'lastre' ? 'kg lastre' : 'kg'} ×</span>${inp('reps', x && x.reps, o.reps, 'Repeticiones', 1)}<span>reps</span></div>`;
    };
    return `<div class="ej ${skip ? 'skip' : ''}" data-i="${it.id}" data-e="${it.e}">
      <div class="ej-cab"><b>${esc(d.n)}</b><label class="skipl"><input type="checkbox" data-skip ${skip ? 'checked' : ''}> No lo hice</label></div>
      <p class="muted">${o.texto}${prev ? ` · la última vez: ${esc(prev.s.map(x => x.kg != null && x.reps ? `${x.kg}×${x.reps}` : x.reps || x.seg || '').filter(Boolean).slice(0, 3).join(' '))}` : ''}</p>
      <div class="series">${Array.from({ length: n }, (_, k) => fila(k)).join('')}</div>
      <button type="button" class="mas" data-act="masSerie">+ Serie</button>
    </div>`;
  }).join('');
  $('#hoja').innerHTML = `<div class="hoja-fondo" data-act="cerrarHoja"></div>
    <form class="hoja" id="hoja-form" data-s="${sid}" data-w="${c}" role="dialog" aria-modal="true" aria-labelledby="hoja-h" tabindex="-1" novalidate>
      <div class="hoja-cab"><div><p class="eyebrow">Semana ${c + 1} · ${TIPO[w.tipo]}</p><h2 id="hoja-h">${esc(s.nombre)}</h2></div><button type="button" class="x" data-act="cerrarHoja" aria-label="Cerrar">×</button></div>
      ${bor ? '<p class="borrador-nota">Seguís donde lo dejaste: recuperé lo que habías escrito sin guardar.</p>' : ''}
      ${w.plyo && nP ? `<p class="muted">Saltos y lanzamientos primero, frescos: <b>${w.plyo.c} contactos</b> en total.</p>` : ''}
      ${bloques}
      <p class="err" hidden></p>
      <div class="hoja-pie"><button type="button" class="btn" data-act="sugerido">Completar con lo sugerido</button><button type="submit" class="btn primary">Guardar ${flecha}</button></div>
    </form>`;
  document.documentElement.classList.add('con-hoja');
  $('#hoja-form').focus();
}
// La hoja se va más rápido y más sutil de lo que entra (salida ≈ 65% de la entrada)
let cerrando = 0;
function cerrarHoja(inmediato) {
  const h = $('#hoja'); if (!h.innerHTML) return;
  const f = $('#hoja-form');
  if (f && !inmediato && tieneBorrador(f.dataset.s, +f.dataset.w)) aviso('Guardé lo que escribiste. Lo encontrás cuando vuelvas a abrirlo.');
  document.documentElement.classList.remove('con-hoja');
  if (inmediato || REDUCE.matches) { h.innerHTML = ''; return; }
  h.classList.add('saliendo'); clearTimeout(cerrando);
  cerrando = setTimeout(() => { h.innerHTML = ''; h.classList.remove('saliendo'); }, 220);
}

/* Borrador: lo que vas cargando en el gimnasio se guarda solo, serie por serie, en este teléfono.
   Si se bloquea la pantalla o se cierra la app, al volver está todo. Se borra al guardar el entrenamiento. */
const LS_BOR = 'marea.borrador';
const leerBorradores = () => { try { return JSON.parse(lsGet(LS_BOR) || '{}'); } catch (e) { return {}; } };
const claveBor = (sid, w) => `${perfilId}:${activo().id}:${w}:${sid}`;
function leerBorrador(sid, w) { const b = leerBorradores()[claveBor(sid, w)]; return b && Date.now() - b.t < 3 * 864e5 ? b : null; }
const tieneBorrador = (sid, w) => !!leerBorrador(sid, w);
function guardarBorrador(f) {
  const ej = {}; let algo = false;
  f.querySelectorAll('.ej').forEach(div => {
    const skip = div.querySelector('[data-skip]').checked;
    const s = [...div.querySelectorAll('.serie')].map(r => { const x = {}; r.querySelectorAll('input').forEach(i => { if (i.value !== '') { x[i.dataset.f] = i.value; algo = true; } }); return x; });
    ej[div.dataset.i] = { skip, s }; if (skip) algo = true;
  });
  const all = leerBorradores(), k = claveBor(f.dataset.s, +f.dataset.w);
  if (algo) all[k] = { t: Date.now(), ej }; else delete all[k];
  try { localStorage.setItem(LS_BOR, JSON.stringify(all)); } catch (e) { /* sin lugar: no pasa nada */ }
}
function borrarBorrador(sid, w) { const all = leerBorradores(); delete all[claveBor(sid, w)]; try { localStorage.setItem(LS_BOR, JSON.stringify(all)); } catch (e) { /* nada */ } }
function guardarHoja(f) {
  const cy = activo(), wi = +f.dataset.w, sid = f.dataset.s, s = state.rutina.find(x => x.id === sid), ej = {}; let n = 0, salt = 0;
  f.querySelectorAll('.ej').forEach(div => {
    const it = s.items.find(x => x.id === div.dataset.i); if (!it) return;
    const e = div.dataset.e, d = ejDe(e);
    if (div.querySelector('[data-skip]').checked) { ej[it.id] = { e, s: [], skip: true }; salt++; return; }
    const rows = [...div.querySelectorAll('.serie')], v = (r, k) => { const x = r.querySelector(`[data-f="${k}"]`); return x ? x.value.trim() : ''; };
    let sets;
    if (d.t === 'salto' || d.t === 'lanzamiento') sets = rows.map(r => ({ reps: parseInt(v(r, 'reps')) || 0, marca: parseFloat(v(r, 'marca')) || null })).filter(x => x.reps > 0);
    else if (d.t === 'tiempo') sets = rows.map(r => ({ seg: parseInt(v(r, 'seg')) || 0 })).filter(x => x.seg > 0);
    else if (d.t === 'lastre') sets = rows.map(r => ({ kg: parseFloat(v(r, 'kg')) || 0, reps: parseInt(v(r, 'reps')) || 0 })).filter(x => x.reps > 0);
    else sets = rows.map(r => { const k = v(r, 'kg'); return { kg: k === '' ? null : parseFloat(k) || 0, reps: parseInt(v(r, 'reps')) || 0 }; }).filter(x => x.reps > 0 && x.kg != null);
    if (!sets.length) return;
    const en = { e, s: sets }; if (it.esq) en.esq = it.esq;
    ej[it.id] = en; n += sets.length;
  });
  if (!n && !salt) { mostrarError(f, 'Cargá al menos una serie con kilos y repeticiones, o marcá lo que no hiciste.', f.querySelector('.serie input')); return; }
  const antes = Object.fromEntries(records(planDe(cy), cy).map(r => [r.k, r.v]));
  cy.logs[wi] = cy.logs[wi] || {}; cy.logs[wi][sid] = { fecha: iso(new Date()), ej };
  if (!guardar()) return;
  borrarBorrador(sid, wi);
  const plan = planDe(cy), r = rendimientoSemana(plan, cy, wi).filter(x => x.sid === sid && x.ratio != null);
  let msg = '¡Entrenamiento guardado!';
  if (r.length) { const m = r.reduce((a, x) => a + x.ratio, 0) / r.length, pc = Math.round((m - 1) * 100); msg = pc >= 1 ? `¡Guardado! ${pc}% arriba de lo planeado.` : pc <= -5 ? `Guardado. ${-pc}% abajo de lo planeado.` : '¡Guardado! Justo en lo planeado.'; }
  // Un récord es un momento raro: ahí sí, festejo (el guardado común es rápido y sobrio)
  const nuevos = records(plan, cy).filter(x => !(antes[x.k] >= x.v));
  recienGuardada = sid;
  cerrarHoja(true); render(false);
  if (nuevos.length) { vibrar([12, 60, 18]); aviso(`¡Récord! ${nuevos.map(x => `${corto(x.k)}: 1RM estimado ${fmt(x.v, 'kg')}`).join(' · ')}`, 'festejo'); }
  else { vibrar(12); aviso(msg, 'ok'); }
}
let recienGuardada = null;
const vibrar = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* sin vibración */ } };
// Error en un formulario: el mensaje queda a la vista hasta que lo corregís, con un solo sacudón y el foco donde falta
function mostrarError(f, txt, foco) {
  const er = f.querySelector('.err'); er.textContent = txt; er.hidden = false;
  er.classList.remove('sacude'); void er.offsetWidth; if (!REDUCE.matches) er.classList.add('sacude');
  er.scrollIntoView({ block: 'nearest', behavior: REDUCE.matches ? 'auto' : 'smooth' });
  if (foco) foco.focus({ preventScroll: true });
}

/* ---------------- Otras hojas: mis marcas y cerrar el ciclo ---------------- */
function abrirHoja(id, eyebrow, titulo, cuerpo, pie) {
  $('#hoja').innerHTML = `<div class="hoja-fondo" data-act="cerrarHoja"></div>
    <form class="hoja" id="${id}" role="dialog" aria-modal="true" aria-labelledby="${id}-h" tabindex="-1" novalidate>
      <div class="hoja-cab"><div><p class="eyebrow">${eyebrow}</p><h2 id="${id}-h">${titulo}</h2></div><button type="button" class="x" data-act="cerrarHoja" aria-label="Cerrar">×</button></div>
      ${cuerpo}<p class="err" hidden></p><div class="hoja-pie">${pie}</div></form>`;
  document.documentElement.classList.add('con-hoja');
  $('#' + id).focus();
}
const marcaLbl = k => k === 'dominadas' ? ['Dominadas: lastre máximo', 'kg de lastre'] : [corto(k), 'kg'];
const campo = (id, label, val, unidad, step) => `<label class="marca"><span>${esc(label)}</span><span class="marca-in"><input id="${id}" type="number" inputmode="decimal" min="0" step="${step}" value="${val || ''}" placeholder="—"><i>${unidad}</i></span></label>`;
function hojaMarcas() {
  const p = state.perfil;
  abrirHoja('marcas-form', 'Tus marcas', 'Mis 1RM y saltos',
    `<p class="muted">Si las cambiás, las cargas sugeridas de este ciclo se recalculan. Dejá vacío lo que no sabés: lo calculo con tus series.</p>
     <div class="marcas">${MARCAS.map(k => campo('m-' + k, marcaLbl(k)[0], p.rm[k], marcaLbl(k)[1], 2.5)).join('')}${SALTOS.map(k => campo('m-' + k, corto(k), p.salto[k], 'cm', 1)).join('')}</div>`,
    `<button type="button" class="btn" data-act="cerrarHoja">Cancelar</button><button type="submit" class="btn primary">Guardar ${flecha}</button>`);
}
function guardarMarcas() {
  const p = state.perfil, cy = activo();
  MARCAS.forEach(k => { const v = parseFloat($('#m-' + k).value) || 0; p.rm[k] = v; cy.snap.perfil.rm[k] = v; if (v > 0) p.nose[k] = false; });
  SALTOS.forEach(k => { const v = parseFloat($('#m-' + k).value) || 0; p.salto[k] = v; cy.snap.perfil.salto[k] = v; if (v > 0) p.nose[k] = false; });
  if (guardar()) { cerrarHoja(); render(false); aviso('Listo: guardé tus marcas y recalculé las cargas.'); }
}
// Cerrar el ciclo: las marcas del test (o de la vuelta de una pausa) y el próximo ciclo
let vueltaAbierta = null;
function hojaCerrar(vu) {
  vueltaAbierta = vu || null;
  const p = state.perfil, cy = activo(), plan = planDe(cy), recs = Object.fromEntries(records(plan, cy).map(r => [r.k, r.v])), f = vu && vu.bajar ? .95 : 1;
  const rmIni = k => vu ? (p.rm[k] > 0 ? r25(p.rm[k] * f) : '') : recs[k] || (proyeccion(plan, k) ? r25(proyeccion(plan, k).proj) : p.rm[k]);
  const saltoIni = k => vu ? p.salto[k] : (proyeccion(plan, k) ? Math.round(proyeccion(plan, k).proj) : p.salto[k]);
  const hoy = lunes(new Date()), inicio = vu || new Date().getDay() === 1 ? hoy : addD(hoy, 7);
  abrirHoja('cerrar-form', `Ciclo ${state.ciclos.length}`, vu ? 'Ciclo nuevo después de la pausa' : 'Cerrar el ciclo',
    `<p class="muted">${vu ? 'Arranca este lunes desde acumulación. Precargué tus marcas' + (f < 1 ? ' con un 5% menos' : '') + '.' : 'Anotá las marcas de tu test. Precargué lo mejor que registraste o la proyección: cambialo por lo que hiciste.'} El ciclo ${state.ciclos.length + 1} arranca el ${fd(inicio)}.</p>
     <div class="marcas">${(MARCAS.some(k => p.rm[k] > 0 || recs[k]) ? MARCAS.filter(k => p.rm[k] > 0 || recs[k]) : MARCAS).map(k => campo('c-' + k, marcaLbl(k)[0], rmIni(k), marcaLbl(k)[1], 2.5)).join('')}${(SALTOS.some(k => p.salto[k] > 0) ? SALTOS.filter(k => p.salto[k] > 0) : SALTOS).map(k => campo('c-' + k, corto(k), saltoIni(k), 'cm', 1)).join('')}</div>
     <div class="dos-campos">
       <label class="campo">Enfoque<select id="c-enfoque">${Object.entries(ENFOQUES).map(([k, n]) => `<option value="${k}" ${p.enfoque === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
       <label class="campo">Duración<select id="c-dur">${[8, 10, 12, 16, 20, 24].map(x => `<option value="${x}" ${+p.duracion === x ? 'selected' : ''}>${x} semanas</option>`).join('')}</select></label>
     </div>`,
    `<button type="button" class="btn" data-act="cerrarHoja">Cancelar</button><button type="submit" class="btn primary">Empezar ciclo ${state.ciclos.length + 1} ${flecha}</button>`);
}
function cerrarCiclo() {
  const p = state.perfil, cy = activo(), plan = planDe(cy), antes = { ...p.rm, ...p.salto }, np = clone(p);
  MARCAS.forEach(k => { const el = $('#c-' + k); if (el && +el.value > 0) { np.rm[k] = +el.value; np.nose[k] = false; } });
  SALTOS.forEach(k => { const el = $('#c-' + k); if (el && +el.value > 0) { np.salto[k] = +el.value; np.nose[k] = false; } });
  np.enfoque = $('#c-enfoque').value; np.duracion = +$('#c-dur').value;
  cy.cierre = { fecha: iso(new Date()), semanas: plan.weeks.length, antes, despues: { ...np.rm, ...np.salto } };
  const hoy = lunes(new Date()), inicio = vueltaAbierta || new Date().getDay() === 1 ? hoy : addD(hoy, 7);
  if (vueltaAbierta) { const c = (cy.cortes || []).find(x => x.id === vueltaAbierta.id); if (c) c.decision = 'nuevo'; vueltaAbierta = null; }
  state.perfil = np;
  state.ciclos.push({ id: nid('c'), inicio: iso(inicio), comp: elegirComp(np, inicio), snap: clone({ perfil: np, objetivos: state.objetivos || [] }), overrides: {}, logs: {}, saltos: [], inicioRM: { ...np.rm, ...np.salto }, cierre: null });
  if (guardar()) { semVer = null; semSel = null; cerrarHoja(); location.hash = 'hoy'; render(); aviso(`¡Arrancó el ciclo ${state.ciclos.length}!`); }
}

/* ---------------- CICLO ---------------- */
let semSel = null;
function pCiclo(plan, cy) {
  const { raw, c } = semana(cy, plan), N = plan.weeks.length, max = Math.max(...plan.weeks.map(w => w.vol || w.sets * w.reps || 1));
  if (semSel == null || semSel >= N) semSel = c;
  const sw = plan.weeks[semSel], fases = plan.fases.map((f, i) => ({ f, n: plan.weeks.filter(w => w.fase === i).length })).filter(x => x.n);
  const prox = plan.weeks.findIndex((x, i) => i > c && x.tipo !== 'carga');
  const fin = addD(lunesDeSemana(cy, N - 1), 6);
  return `
  <section class="hero hero--corto" aria-labelledby="ci-h">
    <div class="hero-fx" id="hero-fx" data-efecto="dot-terrain" data-seed="31"></div>
    <div class="wrap hero-in"><div class="hero-txt">
      <p class="eyebrow">Ciclo ${state.ciclos.length} · ${esc(ENFOQUES[plan.p.enfoque])}</p>
      <h1 id="ci-h">${N} semanas, hasta el ${fd(fin)}</h1>
      <p class="lead">${plan.L} de carga y 1 de descarga. ${prox > 0 ? `Próxima descarga: semana ${prox + 1}.` : ''}${plan.comp ? ` Armado hacia ${esc(plan.comp.nombre)}.` : ''}</p>
      <div class="acciones"><button class="btn ${raw >= N - 1 ? 'primary' : ''}" data-act="cerrarCiclo">Cerrar el ciclo y empezar otro ${raw >= N - 1 ? flecha : ''}</button></div>
    </div></div>
  </section>
  <section class="wrap bloque" aria-labelledby="ola-h">
    <div class="cab"><h2 id="ola-h">La marea del ciclo <span class="muted">Cada barra es el trabajo de una semana. Tocá una para ver qué tiene.</span></h2></div>
    <div class="ola" id="ola">
      <div class="ola-fases" style="grid-template-columns:${fases.map(x => x.n + 'fr').join(' ')}">${fases.map(x => `<span>${esc(x.f.n)}</span>`).join('')}</div>
      <div class="ola-barras" style="grid-template-columns:repeat(${N},1fr)">${plan.weeks.map((w, i) => {
        const v = w.tipo === 'test' ? .3 : Math.max(.22, (w.vol || w.sets * w.reps || 1) / max);
        return `<button class="ob ${w.tipo} ${raw >= 0 && i < c ? 'pasada' : ''} ${i === c && raw >= 0 && raw < N ? 'hoy' : ''} ${i === semSel ? 'sel' : ''}" style="--h:${Math.round(v * 100)}%;--dl:${Math.round(i * Math.min(40, 450 / N))}ms" data-act="semana" data-i="${i}" aria-label="Semana ${i + 1}: ${TIPO[w.tipo]}"><i></i></button>`;
      }).join('')}</div>
      <div class="ola-ejes"><span>Semana 1</span><span>Semana ${N}</span></div>
      <div class="leyenda"><span><b class="carga"></b>Carga</span><span><b class="descarga"></b>Descarga</span><span><b class="test"></b>${plan.comp ? 'Competencia' : 'Test'}</span><span><b class="hoy"></b>Esta semana</span></div>
    </div>
    <div class="sem-det">
      <div><p class="eyebrow">Semana ${semSel + 1} · ${fd(lunesDeSemana(cy, semSel))}</p><h3>${TIPO[sw.tipo]} · ${esc(plan.fases[sw.fase].n)}</h3></div>
      <div class="stats">${(sw.tipo === 'test' ? [['Básicos', 'Test 1RM']] : [['Intensidad', `${Math.round(sw.int)}%`], ['Esquema', `${sw.sets}×${sw.reps}`], ['RPE', sw.tipo === 'descarga' ? '6' : rpeTxt(sw)]]).concat(sw.plyo ? [['Saltos', `${sw.plyo.c}`]] : []).map(([a, b]) => `<div class="stat"><span class="stat-l">${a}</span><span class="stat-n num">${b}</span></div>`).join('')}</div>
    </div>
  </section>
  <section class="wrap bloque" aria-labelledby="fa-h">
    <div class="cab"><h2 id="fa-h">Las fases</h2></div>
    <div class="fases">${plan.fases.map((f, i) => ({ f, i, ws: plan.weeks.map((w, k) => [w, k]).filter(([w]) => w.fase === i) })).filter(x => x.ws.length).map((x, j) => `
      <article class="fase"><span class="fase-n num">0${j + 1}</span><h3>${esc(x.f.n)}</h3><p class="muted">Semanas ${x.ws[0][1] + 1}–${x.ws[x.ws.length - 1][1] + 1}</p><p>${esc(x.f.obj)}</p></article>`).join('')}</div>
  </section>`;
}
// Las barras suben una vez al abrir la pantalla
function ola(primera) {
  const o = $('#ola'); if (!o) return;
  if (!primera || REDUCE.matches) { o.classList.add('sube', 'quieta'); return; }
  o.classList.add('lista'); requestAnimationFrame(() => requestAnimationFrame(() => o.classList.add('sube')));
}

/* ---------------- PROGRESO ---------------- */
function pProgreso(plan, cy) {
  const p = plan.p, keys = [...MARCAS.filter(k => p.rm[k] > 0 || puntosLift(plan, cy, k).length), ...SALTOS.filter(k => p.salto[k] > 0 || puntosSalto(cy, k).length)];
  const tarjetas = keys.map((k, n) => {
    const isJ = SALTOS.includes(k), u = isJ ? 'cm' : 'kg', pts = isJ ? puntosSalto(cy, k) : puntosLift(plan, cy, k);
    const start = (cy.inicioRM || {})[k] || 0, now = pts.length ? Math.max(...pts.map(x => x.v)) : start, pr = proyeccionAjustada(plan, cy, k);
    const red = v => isJ ? Math.round(v) : r25(v), diff = start > 0 ? red(now) - red(start) : 0;
    const proj = pr ? red(pr.proj) : red(now), meta = Math.max(proj, red(now)), fill = meta > start && start > 0 ? Math.min(1, Math.max(0, (now - start) / (meta - start))) : 0;
    return `<article class="lift ${n === 0 ? 'ancha' : ''}">
      <div class="lift-cab"><h3>${esc(corto(k))}</h3>${diff ? `<span class="chip ${diff > 0 ? 't-up' : 't-down'}">${diff > 0 ? '+' : ''}${fmt(diff, u)}</span>` : ''}</div>
      <p class="lift-n"><span class="num" data-rueda>${fmt(red(now), '')}</span><span class="u">${u}</span></p>
      <p class="muted">${pts.length ? (isJ ? 'Mejor marca' : '1RM estimado') + ' del ciclo' : 'Tu marca al empezar'}${start && pts.length ? ` · arrancaste en ${fmt(red(start), u)}` : ''}</p>
      ${spark(pts)}
      <div class="lift-meta"><span>Proyección al cierre</span><b class="num">${fmt(proj, u)}</b></div>
      <div class="pista"><i style="--w:${fill.toFixed(3)}"></i></div>
      ${isJ ? `<form class="medir" data-k="${k}" novalidate><label class="sr" for="med-${k}">Nueva medición de ${esc(corto(k))}</label><input id="med-${k}" type="number" inputmode="decimal" min="0" step="0.5" placeholder="cm"><button class="btn sm" type="submit">Anotar medición</button></form>` : ''}
    </article>`;
  }).join('');
  return `
  <section class="hero hero--corto" aria-labelledby="pr-h">
    <div class="hero-fx" id="hero-fx" data-efecto="caustics" data-seed="12"></div>
    <div class="wrap hero-in"><div class="hero-txt">
      <p class="eyebrow">Progreso del ciclo ${state.ciclos.length}</p>
      <h1 id="pr-h">Cómo vas</h1>
      <p class="lead">Cada serie que cargás estima tu 1RM. La proyección aprende de lo que venís haciendo.</p>
      <div class="acciones"><button class="btn primary" data-act="marcas">Editar mis marcas ${flecha}</button></div>
    </div></div>
  </section>
  <section class="wrap bloque"><div class="lifts">${tarjetas || '<p class="muted">Cuando cargues tus primeros entrenamientos, acá vas a ver cómo suben tus marcas.</p>'}</div></section>`;
}
function spark(pts) {
  if (pts.length < 2) return '<div class="spark vacia"></div>';
  const W = 320, H = 70, xs = pts.map(p => p.x), vs = pts.map(p => p.v), x0 = Math.min(...xs), x1 = Math.max(...xs), lo = Math.min(...vs), hi = Math.max(...vs) || 1;
  const X = x => 4 + (x - x0) / Math.max(1e-6, x1 - x0) * (W - 8), Y = v => H - 6 - (v - lo) / Math.max(1e-6, hi - lo) * (H - 14);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.v).toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="sp-area" d="${d} L${X(last.x).toFixed(1)} ${H} L${X(pts[0].x).toFixed(1)} ${H}Z"/><path class="sp-linea" d="${d}" pathLength="1"/><circle cx="${X(last.x).toFixed(1)}" cy="${Y(last.v).toFixed(1)}" r="4"/></svg>`;
}
function trazos() { if (REDUCE.matches) return; $$('.sp-linea').forEach((p, i) => { p.style.animationDelay = (i * 0.12) + 's'; p.classList.add('dibuja'); }); }

/* ---------------- PAUSAS ---------------- */
function pPausas(plan, cy) {
  const cs = cortesDe(cy), hoy = Math.floor((lunes(new Date()) - parse(cy.inicio)) / (7 * 864e5)), lunesHoy = iso(lunes(new Date()));
  return `
  <section class="hero hero--corto" aria-labelledby="pa-h">
    <div class="hero-fx" id="hero-fx" data-efecto="silk-folds" data-seed="58"></div>
    <div class="wrap hero-in"><div class="hero-txt">
      <p class="eyebrow">Pausas y vacaciones</p>
      <h1 id="pa-h">Semanas sin entrenar</h1>
      <p class="lead">El plan se corre esas semanas y retomás donde lo dejaste. Al volver te digo si conviene seguir o empezar de nuevo.</p>
    </div></div>
  </section>
  <section class="wrap bloque dos">
    <form class="panel-form" id="pausa-form" novalidate>
      <h2>Agregar una pausa</h2>
      <div class="motivos" role="radiogroup" aria-label="Motivo">${Object.entries(MOTIVOS).map(([k, n], i) => `<label class="mot"><input type="radio" name="motivo" value="${k}" ${i === 0 ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
      <label class="campo">Desde la semana del<input type="date" id="pz-desde" value="${lunesHoy > cy.inicio ? lunesHoy : cy.inicio}" min="${cy.inicio}"></label>
      <div class="campo">Cuántas semanas<div class="pasos-sem"><button type="button" data-act="semMenos" aria-label="Una semana menos">−</button><output id="pz-sem" class="num">1</output><button type="button" data-act="semMas" aria-label="Una semana más">+</button></div></div>
      <div class="pz-prev" id="pz-prev" role="status"></div>
      <p class="err" hidden></p>
      <button class="btn primary" type="submit">Guardar la pausa ${flecha}</button>
    </form>
    <div class="lista-pausas">
      <h2>Cargadas</h2>
      ${cs.length ? cs.map(c => { const pasada = hoy >= c.d + c.semanas, ahora = hoy >= c.d && !pasada; return `<div class="pz"><span class="pz-dot ${c.motivo}"></span><div><b>${MOTIVOS[c.motivo] || 'Pausa'}</b> <span class="muted">· ${c.semanas} semana${c.semanas > 1 ? 's' : ''}${ahora ? ' · ahora' : pasada ? ' · ya pasó' : ''}</span><p class="muted num">${fd(parse(c.desde))} – ${fd(finCorte(c))}</p></div>${pasada ? '' : `<button class="btn sm" data-act="quitarPausa" data-id="${c.id}">Quitar</button>`}</div>`; }).join('') : '<p class="muted">Ninguna por ahora.</p>'}
    </div>
  </section>`;
}
function leerPausa() { const d = $('#pz-desde').value; return { motivo: (document.querySelector('[name=motivo]:checked') || {}).value || 'vacaciones', desde: d ? iso(lunes(parse(d))) : '', semanas: +$('#pz-sem').value }; }
function chequear(cy, nz) {
  if (!nz.desde) return 'Elegí desde qué semana.';
  if (parse(nz.desde) < parse(cy.inicio)) return 'Esa semana es anterior al inicio del ciclo.';
  const d = Math.floor((lunes(parse(nz.desde)) - parse(cy.inicio)) / (7 * 864e5));
  if (cortesDe(cy).some(c => d < c.d + c.semanas && c.d < d + nz.semanas)) return 'Se superpone con otra pausa que ya cargaste.';
  return '';
}
function vistaPausa() {
  const box = $('#pz-prev'); if (!box) return;
  const cy = activo(), nz = leerPausa(), err = chequear(cy, nz);
  if (err) { box.textContent = err; return; }
  const prueba = { ...cy, cortes: [...(cy.cortes || []), { ...nz, id: '_' }] }, pl = planDe(prueba), idx = semanaDelPlan(prueba, parse(nz.desde)).raw;
  const rec = recomendarVuelta(pl, nz.semanas, idx, nz.motivo), vuelta = addD(parse(nz.desde), nz.semanas * 7);
  box.innerHTML = `<b>Volvés el lunes ${fd(vuelta)}${idx < pl.weeks.length ? ` con la semana ${idx + 1}` : ''}.</b> ${esc(rec.txt)}`;
}

/* ---------------- Avisos con Kilo ---------------- */
// tipo: 'ok' (un tilde que se dibuja), 'festejo' (Kilo salta: récords), 'error' (queda hasta que lo cerrás),
// accion: { txt, fn } agrega un botón (Deshacer). Los comunes se van solos a los 4 s; con botón, a los 7 s.
let avisoT = 0, avisoFn = null;
function aviso(txt, tipo = '', accion = null) {
  const a = $('#aviso');
  const tilde = '<svg class="tilde" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4L19 7" pathLength="1"/></svg>';
  a.className = 'aviso ' + tipo;
  a.innerHTML = `${tipo === 'ok' ? tilde : `<span class="kilo-mini">${kilo('', tipo === 'error' ? 'focus' : 'happy')}</span>`}<span class="aviso-t">${esc(txt)}</span>`
    + (accion ? `<button type="button" class="aviso-b" data-act="avisoAccion">${esc(accion.txt)}</button>` : '')
    + (tipo === 'error' ? '<button type="button" class="aviso-x" data-act="avisoCerrar" aria-label="Cerrar el aviso">×</button>' : '');
  avisoFn = accion ? accion.fn : null;
  a.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
  void a.offsetWidth; a.classList.add('on');
  clearTimeout(avisoT);
  if (tipo !== 'error') avisoT = setTimeout(() => a.classList.remove('on'), accion ? 7000 : 4000);
}
const cerrarAviso = () => { clearTimeout(avisoT); $('#aviso').classList.remove('on'); avisoFn = null; };

/* ---------------- Eventos ---------------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act;
  if (a === 'cargar') return hoja(el.dataset.s, el.dataset.w != null ? +el.dataset.w : null);
  if (a === 'marcas') return hojaMarcas();
  if (a === 'cerrarCiclo') return hojaCerrar();
  if (a === 'semVer' || a === 'semHoy') {
    const cy = activo(), plan = planDe(cy), N = plan.weeks.length;
    semVer = a === 'semHoy' ? semana(cy, plan).c : Math.max(0, Math.min(N - 1, (semVer ?? semana(cy, plan).c) + +el.dataset.d));
    const y = scrollY; render(false); scrollTo(0, y); return;
  }
  if (a === 'toggleDes' || a === 'adelantar') {
    const cy = activo(), i = +el.dataset.i; cy.overrides = cy.overrides || {};
    if (a === 'toggleDes' && cy.overrides[i]) delete cy.overrides[i]; else cy.overrides[i] = 'descarga';
    if (guardar()) { const y = scrollY; render(false); scrollTo(0, y); aviso(cy.overrides[i] ? `La semana ${i + 1} ahora es de descarga.` : `La semana ${i + 1} volvió a ser de carga.`); }
    return;
  }
  if (a === 'pausaSemana') {
    const cy = activo(), c = { id: nid('z'), motivo: 'otro', desde: iso(lunes(new Date())), semanas: 1 };
    cy.cortes = [...(cy.cortes || []), c];
    if (guardar()) { semVer = null; render(false); aviso('Listo, semana en pausa. Retomás el lunes donde lo dejaste.'); }
    return;
  }
  if (a === 'descartar') { el.dataset.id.split(',').forEach(id => descartados.add(id)); render(false); return; }
  if (a === 'vueltaSeguir') {
    const cy = activo(), c = (cy.cortes || []).find(x => x.id === el.dataset.id); if (!c) return;
    const pl = planDe(cy), cur = semana(cy, pl).c, bajar = $('#v-bajar') && $('#v-bajar').checked;
    c.decision = 'seguir';
    if (c.ov == null && pl.weeks[cur].tipo === 'carga' && !Object.keys((cy.logs || {})[cur] || {}).length) { cy.overrides = cy.overrides || {}; cy.overrides[cur] = 'descarga'; c.ov = cur; }
    if (bajar) MARCAS.forEach(k => { if (state.perfil.rm[k] > 0) { const v = r25(state.perfil.rm[k] * .95); state.perfil.rm[k] = v; cy.snap.perfil.rm[k] = v; } });
    if (guardar()) { render(false); aviso(`Seguimos. Esta semana es liviana para volver${bajar ? ' y bajé tus 1RM un 5%' : ''}.`); }
    return;
  }
  if (a === 'vueltaNuevo') return hojaCerrar({ id: el.dataset.id, bajar: !!($('#v-bajar') && $('#v-bajar').checked) });
  if (a === 'cerrarHoja') return cerrarHoja();
  if (a === 'masSerie') { const ser = el.previousElementSibling, last = ser.lastElementChild, n = last.cloneNode(true); n.querySelector('.si').textContent = ser.children.length + 1; n.querySelectorAll('input').forEach(i => { i.value = ''; i.setAttribute('aria-label', i.getAttribute('aria-label').replace(/\d+$/, ser.children.length + 1)); }); ser.append(n); n.querySelector('input').focus(); return; }
  if (a === 'sugerido') { $$('#hoja-form .ej:not(.skip) .serie input').forEach(i => { if (!i.value && /^[\d.]+$/.test(i.placeholder) && i.dataset.f !== 'marca') i.value = i.placeholder; }); guardarBorrador($('#hoja-form')); return; }
  if (a === 'usarRM') { const cy = activo(); el.dataset.rs.split(',').forEach(x => { const [k, v] = x.split(':'); state.perfil.rm[k] = +v; state.perfil.nose[k] = false; cy.snap.perfil.rm[k] = +v; }); if (guardar()) { render(false); aviso('¡Listo! Actualicé tus 1RM y recalculé las cargas.'); } return; }
  if (a === 'semana') { semSel = +el.dataset.i; const cy = activo(), y = scrollY; $('#main').innerHTML = pCiclo(planDe(cy), cy); $('#ola').classList.add('sube', 'quieta'); scrollTo(0, y); const f = $('#hero-fx'); liberar(); fondo(f, f.dataset.efecto, 31); return; }
  if (a === 'semMas' || a === 'semMenos') { const o = $('#pz-sem'); o.value = o.textContent = Math.max(1, Math.min(8, +o.textContent + (a === 'semMas' ? 1 : -1))); vistaPausa(); return; }
  // Quitar una pausa se puede deshacer (mejor que un «¿estás seguro?» que se acepta de memoria)
  if (a === 'quitarPausa') {
    const cy = activo(), c = (cy.cortes || []).find(x => x.id === el.dataset.id); if (!c) return;
    const ov = c.ov != null && cy.overrides ? cy.overrides[c.ov] : undefined;
    cy.cortes = cy.cortes.filter(x => x !== c); if (c.ov != null && cy.overrides) delete cy.overrides[c.ov];
    if (guardar()) {
      render(false);
      aviso('Quité la pausa: el plan volvió a sus fechas.', '', { txt: 'Deshacer', fn: () => { cy.cortes = [...(cy.cortes || []), c]; if (ov) { cy.overrides = cy.overrides || {}; cy.overrides[c.ov] = ov; } if (guardar()) { render(false); aviso('Listo, la pausa volvió.'); } } });
    }
    return;
  }
  if (a === 'avisoAccion') { const fn = avisoFn; cerrarAviso(); if (fn) fn(); return; }
  if (a === 'avisoCerrar') return cerrarAviso();
});
// Mientras cargás series: se guarda un borrador; Enter pasa al siguiente casillero (sin tener que tocar cada uno)
let borT = 0;
document.addEventListener('input', e => {
  const f = e.target.closest('#hoja-form'); if (!f) return;
  const er = f.querySelector('.err'); if (er && !er.hidden && e.target.value) er.hidden = true;
  clearTimeout(borT); borT = setTimeout(() => guardarBorrador(f), 250);
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.matches('#hoja-form input[type=number]')) return;
  e.preventDefault();
  const ins = [...$$('#hoja-form .ej:not(.skip) .serie input')], i = ins.indexOf(e.target);
  if (i >= 0 && i < ins.length - 1) { ins[i + 1].focus(); ins[i + 1].select && ins[i + 1].select(); }
  else e.target.blur();
});
document.addEventListener('change', e => {
  if (e.target.matches('[data-skip]')) { e.target.closest('.ej').classList.toggle('skip', e.target.checked); guardarBorrador(e.target.closest('#hoja-form')); }
  if (e.target.closest('#pausa-form')) vistaPausa();
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'hoja-form') return guardarHoja(e.target);
  if (e.target.id === 'marcas-form') return guardarMarcas();
  if (e.target.id === 'cerrar-form') return cerrarCiclo();
  if (e.target.classList.contains('medir')) {
    const k = e.target.dataset.k, v = parseFloat(e.target.querySelector('input').value); if (!(v > 0)) return;
    const cy = activo(), { c } = semana(cy, planDe(cy));
    cy.saltos.push({ k, wi: c, v, fecha: iso(new Date()) });
    if (!(state.perfil.salto[k] > 0)) { state.perfil.salto[k] = v; cy.snap.perfil.salto[k] = v; if (!(cy.inicioRM[k] > 0)) cy.inicioRM[k] = v; }
    if (guardar()) { render(false); aviso(`Anotado: ${fmt(v, 'cm')} de ${corto(k).toLowerCase()}.`); }
    return;
  }
  if (e.target.id === 'pausa-form') {
    const cy = activo(), nz = leerPausa(), err = chequear(cy, nz), er = e.target.querySelector('.err');
    if (err) { mostrarError(e.target, err, $('#pz-desde')); return; }
    const c = { id: nid('z'), ...nz }; cy.cortes = [...(cy.cortes || []), c];
    const pl = planDe(cy), idx = semanaDelPlan(cy, parse(c.desde)).raw, rec = recomendarVuelta(pl, c.semanas, idx, c.motivo);
    if (c.semanas >= 2 && rec.opcion === 'seguir' && pl.weeks[idx] && pl.weeks[idx].tipo === 'carga') { cy.overrides = cy.overrides || {}; cy.overrides[idx] = 'descarga'; c.ov = idx; }
    if (guardar()) { render(false); aviso(c.motivo === 'vacaciones' ? '¡Listo! Disfrutá: el plan te espera.' : 'Listo, pausa cargada.'); }
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#hoja').innerHTML) cerrarHoja(); });

/* ---------------- Arranque ---------------- */
render();
if ($('#pz-sem')) vistaPausa();
addEventListener('hashchange', () => { if ($('#pz-sem')) vistaPausa(); });
// El título grande del pie también es líquido
new MutationObserver(() => { const g = document.querySelector('[data-liquido]:not([data-moment])'); if (g) liquido(g); }).observe($('#main'), { childList: true });
liquido(document.querySelector('[data-liquido]'));

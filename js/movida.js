// Diseño «movida»: usa las piezas del kit de taste-skill que viven en /movida/assets (licencia MIT, sin servidores externos).
// - Fondo vivo detrás de toda la app: el efecto WebGL «caustics» (líneas de luz como en el fondo del agua).
//   Se monta una sola vez; el kit lo frena cuando la pestaña está oculta y muestra un cuadro quieto con movimiento reducido.
// - Al cambiar de pestaña: los números de la pantalla ruedan como un cuentakilómetros (momento «counter-rolls»)
//   y el contenido entra escalonado. El título de la escena se ondula como agua bajo el mouse («liquid-type»).
// - Pestañas con una píldora que se desliza hasta la elegida.
const BASE = new URL('../movida/assets/', import.meta.url).href;
const PALETA = { bg: '#0d161b', surface: '#152229', ink: '#e4edef', muted: '#93a5ac', accent: '#eea04c', accentInk: '#0d161b' };
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)');

let fondo = null, fondoCtrl = null, momentos = null, encendida = false, indX = null, indW = null;

const cargarMomentos = () => momentos || (momentos = (window.__momentsManual = true, import(BASE + 'moments/moments.js')).catch(() => null));

export async function iniciar() {
  encendida = true;
  if (!fondo) {
    fondo = document.createElement('div');
    fondo.id = 'fondo-fx';
    fondo.setAttribute('aria-hidden', 'true');
    document.body.prepend(fondo);
    try {
      const fx = await import(BASE + 'effects/fx.js');
      if (!encendida) return;
      fondoCtrl = await fx.mount(fondo, 'caustics', { palette: PALETA, seed: 21, params: { calmX: 0.5, calmY: 0.35 } });
    } catch (e) { /* sin WebGL o sin conexión la primera vez: queda el fondo liso */ }
  } else if (fondoCtrl && fondoCtrl.resume) fondoCtrl.resume();
  cargarMomentos();
}

export function apagar() {
  encendida = false;
  if (fondoCtrl && fondoCtrl.destroy) { try { fondoCtrl.destroy(); } catch (e) { /* ya no estaba */ } }
  fondoCtrl = null;
  if (fondo) { fondo.remove(); fondo = null; }
  document.documentElement.classList.remove('tabs-listas');
}

// Después de cada dibujo de la app
export async function trasRender(main, nuevaPestana) {
  if (!encendida || !main) return;
  pestanas();
  if (nuevaPestana && !REDUCE.matches) {
    main.classList.remove('cambia'); void main.offsetWidth; main.classList.add('cambia');
    setTimeout(() => main.classList.remove('cambia'), 900);
  }
  const mo = await cargarMomentos();
  if (!mo || !encendida) return;
  // El título de la escena: líquido bajo el mouse (en pantallas táctiles el kit lo deja quieto)
  const h1 = main.querySelector('.scene-txt h1');
  if (h1 && !h1.dataset.moment) { h1.dataset.moment = 'liquid-type'; h1.dataset.momentOpts = '{"strength":0.9,"radius":0.35}'; mo.mount(h1); }
  if (!nuevaPestana) return;
  // Los números ruedan: objetivos de la semana, proyecciones y marcas. El cargador del kit no anima nada dentro de
  // una tarjeta (su regla para páginas de presentación); acá se llama directo al módulo, con su misma biblioteca.
  const [cr, lib] = await Promise.all([rueda(), import(BASE + 'moments/lib.js')]).catch(() => []);
  if (!cr || !encendida) return;
  main.querySelectorAll('.week-goal dd, .dest-top .num b, .t-roll').forEach(el => {
    if (el.dataset.rueda || !/\d/.test(el.textContent)) return;
    el.dataset.rueda = '1'; el.dataset.count = '';
    try { cr.default(el, { duration: 1300, stagger: 70 }, lib); } catch (e) { /* queda el número quieto */ }
  });
}
let ruedaP = null;
const rueda = () => ruedaP || (ruedaP = import(BASE + 'moments/counter-rolls/moment.js'));

// La píldora de la pestaña elegida se desliza desde la anterior
function pestanas() {
  const t = document.getElementById('tabs'), on = t && t.querySelector('button.on');
  if (!t || !on || t.hidden) return;
  const ind = document.createElement('span');
  ind.className = 'tab-ind'; ind.setAttribute('aria-hidden', 'true');
  t.prepend(ind);
  const x = on.offsetLeft, w = on.offsetWidth;
  if (indX != null && !REDUCE.matches) {
    ind.style.transition = 'none'; ind.style.width = indW + 'px'; ind.style.transform = `translateX(${indX}px)`;
    void ind.offsetWidth; ind.style.transition = '';
  }
  ind.style.width = w + 'px'; ind.style.transform = `translateX(${x}px)`;
  indX = x; indW = w;
  document.documentElement.classList.add('tabs-listas');
}

// Página de presentación: Kilo en el teléfono y en el cierre, y la marea del ciclo
import { kilo, REDUCE } from './mascotas.js';

// Abierta desde la pantalla de inicio (instalada): directo a la app
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) location.replace('/app/');

document.querySelectorAll('[data-kilo]').forEach(el => { el.innerHTML = kilo('', el.dataset.kilo); });

// La marea del ciclo: 16 semanas (carga, descarga cada cuatro, test al final). Es el único momento animado
// de la página: las barras suben una sola vez cuando la sección llega a la pantalla. Sin JavaScript o con
// movimiento reducido, quedan quietas y completas.
const marea = document.getElementById('marea');
if (marea) {
  const semanas = [78, 84, 90, 96, 'd', 70, 76, 82, 88, 'd', 58, 64, 70, 76, 'd', 't'];
  marea.querySelector('.barras').innerHTML = semanas.map((v, i) => {
    const tipo = v === 'd' ? 'd' : v === 't' ? 't' : 'c', h = v === 'd' ? 36 : v === 't' ? 28 : v;
    return `<i class="${tipo}" style="--h:${h}%;--dl:${i * 45}ms"></i>`;
  }).join('');
  if (!REDUCE && 'IntersectionObserver' in window) {
    marea.classList.add('lista-anim');
    const io = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { io.disconnect(); requestAnimationFrame(() => marea.classList.add('sube')); }
    }, { threshold: .35 });
    io.observe(marea);
  }
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('/sw.js').catch(() => {});

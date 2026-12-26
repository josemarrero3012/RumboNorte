// La portada: el scroll lleva el avión de Madrid a Ámsterdam y, por el camino, el sueldo bruto de una
// semana baja hasta lo que queda limpio. Aquí se mueven los textos y la cifra; la escena está en
// js/vuelo-3d.js. Si no hay WebGL, los textos funcionan igual sobre la imagen fija.
//
// Solo se pinta cuando algo cambia: con la página quieta no gasta batería.

// Tramos del viaje en los que se lee cada texto: [aparece, entero, entero, desaparece].
const INTRO = [-1, -1, .07, .15];
const TRAMOS = [[.17, .23, .36, .42], [.44, .5, .62, .68], [.7, .78, 2, 3]];
const CAIDA = [.42, .74]; // mientras se vuela este trozo, la cifra baja del bruto al limpio

const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const seen = (t, x) => smooth(t[0], t[1], x) * (1 - smooth(t[2], t[3], x));

export async function mount() {
  const section = document.querySelector('.rn-vuelo');
  if (!section) return;
  const stage = section.querySelector('.rn-vuelo-stage');
  const intro = section.querySelector('.rn-vuelo-intro');
  const board = section.querySelector('.rn-vuelo-cuenta');
  const figure = section.querySelector('.rn-vuelo-cifra');
  const steps = [...section.querySelectorAll('.rn-vuelo-paso')];
  const from = +figure.dataset.bruto, to = +figure.dataset.limpio;
  const money = window.RumboNorte.dinero;
  let scene = null, at = 0, stroke = 0, frame = 0, last = 0, visible = true, dirty = true;

  const travel = () => clamp((window.scrollY - section.offsetTop) / Math.max(1, section.offsetHeight - window.innerHeight));

  function show(el, v, rise = 24) {
    el.style.opacity = v.toFixed(3);
    el.style.visibility = v < .02 ? 'hidden' : 'visible';
    el.style.transform = v < 1 ? `translateY(${((1 - v) * rise).toFixed(1)}px)` : '';
  }

  // En un móvil tumbado no hay alto para el viaje: portada.css la deja quieta, y aquí se quita lo que se movió.
  const tall = window.matchMedia('(min-height: 500px)');
  function rest() {
    [intro, board, ...steps].forEach((el) => el.removeAttribute('style'));
    section.classList.remove('is-day');
    if (scene) scene.render(0, 1);
  }

  function paint(p) {
    if (!tall.matches) { rest(); return; }
    show(intro, seen(INTRO, p), -40);
    steps.forEach((el, i) => show(el, seen(TRAMOS[i], p)));
    show(board, smooth(TRAMOS[0][0], TRAMOS[0][1], p));
    figure.textContent = money(Math.round(from + (to - from) * smooth(CAIDA[0], CAIDA[1], p)));
    if (!scene) return;
    const day = scene.render(p, stroke);
    section.classList.toggle('is-day', day > .7);
  }

  function tick(now) {
    frame = 0;
    const dt = Math.min(.05, (now - last) / 1000 || .016);
    last = now;
    const goal = travel();
    at += (goal - at) * (1 - Math.exp(-dt * 9));
    if (Math.abs(goal - at) < .0004) at = goal;
    if (scene && stroke < 1) stroke = Math.min(1, stroke + dt / 1.5);
    if (visible || dirty) paint(at);
    dirty = false;
    if (at !== goal || (scene && stroke < 1)) wake();
  }
  function wake() {
    if (frame) return;
    if (!last || performance.now() - last > 200) last = performance.now() - 16;
    frame = requestAnimationFrame(tick);
  }

  at = travel();
  paint(at);
  window.addEventListener('scroll', wake, { passive: true });
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; dirty = true; wake(); }).observe(section);

  tall.addEventListener('change', () => { dirty = true; wake(); });

  // Con el ahorro de datos activado se queda la imagen fija.
  if (navigator.connection && navigator.connection.saveData) return;
  try {
    const { mount: build } = await import('./vuelo-3d.js');
    const host = section.querySelector('.rn-vuelo-host');
    scene = await build(host);
    scene.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      scene = null;
      stage.classList.remove('is-ready');
      section.classList.remove('is-day');
    });
    if (at > .02) stroke = 1;
    new ResizeObserver(() => { if (scene) { scene.resize(); dirty = true; paint(at); } }).observe(host);
    scene.resize();
    paint(at);
    stage.classList.add('is-ready');
    wake();
  } catch (e) {
    console.warn('Vuelo 3D no disponible', e);
  }
}

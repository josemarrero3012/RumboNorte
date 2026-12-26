// Las cifras de Metas cuentan desde cero al llegar a ellas.
// Sirve para cualquier texto con números («1.250–1.500 €», «~50 €/año», «2 registros»): solo se mueven los números.
import { loadGsap } from './gsap.js';

// Miles con punto («1.250», español) o con coma («1,250», inglés): se cuenta conservando el separador.
const NUM = /\d{1,3}(?:[.,]\d{3})+|\d+/g;
const group = (n, sep) => (sep ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep) : String(n));

export async function mount() {
  const stats = [...document.querySelectorAll('.rn-stats-value')];
  if (!stats.length) return;
  const { gsap, ScrollTrigger } = await loadGsap();

  function frame(final, t) {
    let i = 0;
    const nums = [...final.matchAll(NUM)].map((m) => ({ v: +m[0].replace(/[.,]/g, ''), sep: (/[.,]/.exec(m[0]) || [''])[0] }));
    return final.replace(NUM, () => { const n = nums[i++]; return group(Math.round(n.v * t), n.sep); });
  }

  function count(el, delay = 0) {
    const final = el.dataset.final || (el.dataset.final = el.textContent);
    const p = { t: 0 };
    el.textContent = frame(final, 0);
    gsap.to(p, {
      t: 1, delay, duration: 1.1, ease: 'power2.out', overwrite: true,
      onUpdate: () => { el.textContent = frame(final, p.t); },
      onComplete: () => { el.textContent = final; }
    });
  }

  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    // Las de Metas que aún no se ven esperan a cero; las que ya están a la vista se dejan como están.
    const triggers = stats.filter((el) => el.getBoundingClientRect().top > window.innerHeight).map((el) => {
      el.dataset.final = el.dataset.final || el.textContent;
      el.textContent = frame(el.dataset.final, 0);
      return ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => count(el) });
    });

    return () => {
      triggers.forEach((t) => t.kill());
      stats.forEach((el) => {
        gsap.killTweensOf(el);
        if (el.dataset.final) el.textContent = el.dataset.final;
      });
    };
  });
}

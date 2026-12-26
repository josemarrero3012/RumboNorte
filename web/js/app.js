/* Monta cada página con los componentes y su contenido. */
(function () {
  var R = window.RumboNorte, C = window.RumboNorteContenido, P = window.RumboNortePaginas;
  var ROOT = (window.RumboNorteIdioma || {}).raiz || '';
  var h = React.createElement;

  function header(path) {
    return h(R.Header, Object.assign({}, C.comun.header, { current: path }));
  }

  function page(path, hero, sections, footer) {
    return h(React.Fragment, null,
      header(path),
      h(hero[0], hero[1]),
      h('main', { id: 'contenido' }, sections),
      h(R.Footer, Object.assign({}, C.comun.footer, footer)));
  }

  function section(component, props, key) {
    return h(component, Object.assign({ key: key }, props));
  }

  var BUILD = {
    inicio: function () {
      var d = C.inicio;
      return page('./', [R.Flight, d.hero], [
        section(R.Assurance, d.hero, 'garantias'),
        section(R.Calculator, d.cuentas, 'cuentas'),
        section(R.About, { photoSrc: d.hero.photoSrc, facts: d.facts, servicios: d.servicios }, 'presentacion'),
        section(R.Process, d.proceso, 'proceso'),
        section(R.Profiles, d.perfiles, 'perfiles'),
        section(R.Countries, d.destinos, 'destinos'),
        section(R.GuideCallout, Object.assign({ topics: d.topics }, d.aviso), 'aviso'),
        section(R.Faq, d.preguntas, 'preguntas'),
        section(R.Application, d.candidatura, 'candidatura')
      ]);
    },
    guia: function () {
      var d = C.guia;
      return page('guia.html', [R.PageHero, d.hero], [
        section(R.Article, { toc: d.toc, sections: d.sections }, 'guia')
      ], { extra: d.legalNote });
    },
    metas: function () {
      var d = C.metas;
      return page('metas.html', [R.PageHero, d.hero], [
        section(R.Reading, { blocks: [{ note: d.aviso }] }, 'aviso'),
        section(R.Reading, d.mapa, 'mapa'),
        section(R.Goals, d.metas, 'metas'),
        section(R.Reading, Object.assign({ tone: 'stone' }, d.final), 'final'),
        section(R.Cta, d.cta, 'cta')
      ], { extra: d.legalNote });
    },
    quien: function () {
      var d = C.quien;
      return page('quienes-somos.html', [R.PageHero, d.hero], [
        section(R.Story, d.historia, 'historia'),
        section(R.Limits, d.limites, 'limites'),
        section(R.Cta, d.cta, 'cta')
      ]);
    },
    privacidad: function () {
      var d = C.legal.privacidad;
      return page('privacidad.html', [R.PageHero, d.hero], [section(R.LegalPage, d, 'legal')]);
    },
    impressum: function () {
      var d = C.legal.impressum;
      return page('impressum.html', [R.PageHero, d.hero], [section(R.LegalPage, d, 'legal')]);
    },
    gracias: function () {
      var d = C.legal.gracias;
      return page('gracias.html', [R.PageHero, Object.assign({ actions: d.links }, d.hero)], []);
    },
    noencontrada: function () {
      var d = C.legal.noencontrada;
      return page('', [R.PageHero, Object.assign({ actions: d.links }, d.hero)], []);
    }
  };

  window.RumboNorteApp = function (name) {
    // El selector de idioma enlaza con esta misma página en los demás idiomas.
    if (window.RumboNorteIdioma) window.RumboNorteIdioma.archivo = P[name].file;
    return BUILD[name]();
  };
  if (typeof document === 'undefined') return;

  // Con JavaScript, la cabecera móvil pasa a la hamburguesa y las tarjetas a su versión que se abre.
  // Sin él (o si falla este script), el CSS deja el menú y el texto de las tarjetas a la vista.
  document.documentElement.classList.add('rn-js');

  var name = document.documentElement.getAttribute('data-page');
  if (!name) {
    var file = location.pathname.split('/').pop() || 'index.html';
    name = Object.keys(P).filter(function (k) { return P[k].file === file; })[0] || 'noencontrada';
    document.title = P[name].title;
  }

  var root = document.getElementById('root');
  if (root.firstChild) ReactDOM.hydrateRoot(root, window.RumboNorteApp(name));
  else ReactDOM.createRoot(root).render(window.RumboNorteApp(name));

  // Lo que se mueve, cuando la página ya ha cargado: los pasos del proceso, los desplegables, las cifras
  // y el recorrido de Metas, y en la guía la barra de lectura y la nómina que se va descontando.
  function load(file) {
    return import(new URL(ROOT + file, document.baseURI).href).then(function (m) { return m.mount(); })
      .catch(function (e) { console.warn('Animación no disponible', e); });
  }
  function later(file) { window.addEventListener('load', function () { load(file); }); }
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // El vuelo no espera a que cargue toda la página. Si falla, la portada se queda en su versión quieta.
  if (name === 'inicio' && !calm) {
    import(new URL(ROOT + 'js/vuelo.js', document.baseURI).href).then(function (m) { return m.mount(); })
      .catch(function (e) { document.documentElement.classList.remove('rn-vuela'); console.warn('Vuelo no disponible', e); });
  }
  if (name === 'inicio' && !calm) later('js/proceso.js');
  if (name === 'metas' && !calm) { later('js/cifras.js'); later('js/recorrido.js'); }
  if (!calm) later('js/desplegables.js');
  if (name === 'guia' && !calm) later('js/lectura.js');
  if (name === 'guia') later('js/nomina.js');
  // El asistente (la brújula) va en todas las páginas.
  later('js/asistente.js');
})();

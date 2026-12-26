// La escena del vuelo de la portada: Europa en relieve, de noche y con sus ciudades encendidas, que
// amanece mientras un avión va de Madrid a Ámsterdam. No sabe nada del scroll: js/vuelo.js le dice
// en cada momento por dónde va el viaje (0 = Madrid de noche, 1 = Ámsterdam de día).
//
// El mapa sale del mismo europa.svg que dibuja herramientas/mapa_europa.py y las luces, de
// herramientas/ciudades.py. Una unidad de la escena son 10 del mapa; el norte es -z.
import * as THREE from 'three';

const at = (f) => new URL(`../assets/mapa/${f}`, import.meta.url).href;
const MADRID = [17.67, 84.25], AMSTERDAM = [44.33, 43.77];

// Cada color a lo largo del viaje: noche, amanecer y día.
const TONES = {
  cielo: ['#050f20', '#173a66', '#9cc0e0'],
  horizonte: ['#1a3a66', '#a4533e', '#eef5fa'],
  mar: ['#081c36', '#2a527f', '#c4d9e8'],
  tierra: ['#17375f', '#4a6c92', '#ffffff'],
  canto: ['#2f5a8f', '#b9694c', '#9fbad0'],
  frontera: ['#0c2646', '#2c5079', '#c9d8e4'],
  destino: ['#c24400', '#fd5d03', '#fd5d03']
};

// Cámara en cada punto del viaje: [progreso, posición, a dónde mira]. En vertical (móvil) el texto va
// arriba y el mapa abajo; en horizontal, el texto va a la izquierda, sobre el Atlántico.
const WIDE = [
  [0, [13, 25, 121], [16, -1, 66]],
  [.3, [14, 15, 95], [26, 1, 60]],
  [.62, [23, 11, 73], [37, 1, 46]],
  [1, [31.5, 15, 60.5], [39.2, 0, 43.5]]
];
const TALL = [
  [0, [25, 27, 126], [25, 14.5, 66]],
  [.3, [19.5, 21, 105], [28.6, 8, 60]],
  [.62, [32, 16, 81], [40, 6, 46]],
  [1, [43, 22, 68], [44.2, 5.6, 43.5]]
];

const COMMON = `
  uniform float dia;
  vec3 tono(vec3 a, vec3 b, vec3 c) { return dia < .5 ? mix(a, b, dia * 2.) : mix(b, c, dia * 2. - 1.); }
`;

function tones(...names) {
  const u = {};
  names.forEach((n) => TONES[n].forEach((hex, i) => { u[n + i] = { value: new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace) }; }));
  return u;
}
const declare = (...names) => names.map((n) => `uniform vec3 ${n}0, ${n}1, ${n}2;`).join('\n');
const pick = (n) => `tono(${n}0, ${n}1, ${n}2)`;

// Los trazos del SVG son solo rectas (M, L y Z): cada «M…Z» es una isla o un continente.
function rings(d) {
  return d.split('M').filter(Boolean).map((r) => r.replace('Z', '').split('L').map((p) => p.trim().split(/\s+/).map(Number)));
}

function plate(list, height) {
  const shapes = list.map((r) => new THREE.Shape(r.map(([x, y]) => new THREE.Vector2(x / 10, -y / 10))));
  const g = new THREE.ExtrudeGeometry(shapes, { depth: height, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2);
  return g;
}

function outline(list, y) {
  const p = [];
  list.forEach((r) => r.forEach(([x, z], i) => {
    const [u, w] = r[(i + 1) % r.length];
    p.push(x / 10, y, z / 10, u / 10, y, w / 10);
  }));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return g;
}

function airplane() {
  const group = new THREE.Group();
  const white = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8fa9c6, emissiveIntensity: .45 });
  const orange = new THREE.MeshBasicMaterial({ color: new THREE.Color().setStyle('#fd5d03', THREE.LinearSRGBColorSpace) });
  const add = (g, m) => { const x = new THREE.Mesh(g, m); group.add(x); return x; };
  const flat = (points, depth, m) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false });
    return add(g, m);
  };
  // El morro mira a -z.
  const body = add(new THREE.CapsuleGeometry(.2, 2.3, 6, 14), white);
  body.rotation.x = Math.PI / 2;
  [1, -1].forEach((s) => {
    const wing = flat([[0, .35], [1.75 * s, -.55], [1.75 * s, -.8], [0, -.35]], .05, white);
    wing.rotation.x = -Math.PI / 2;
    wing.position.y = -.06;
    const tail = flat([[0, .1], [.62 * s, -.22], [.62 * s, -.36], [0, -.18]], .04, white);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, .04, 1.05);
    const engine = add(new THREE.CapsuleGeometry(.085, .26, 4, 10), orange);
    engine.rotation.x = Math.PI / 2;
    engine.position.set(.62 * s, -.16, -.05);
  });
  const fin = flat([[0, 0], [.52, 0], [.62, .6], [.42, .6]], .05, orange);
  fin.rotation.y = -Math.PI / 2;
  fin.position.set(.025, .12, .85);
  return group;
}

export async function mount(host) {
  const [svg, lights] = await Promise.all([
    fetch(at('europa.svg')).then((r) => r.text()),
    fetch(at('ciudades.json')).then((r) => r.json())
  ]);
  const paths = [...new DOMParser().parseFromString(svg, 'image/svg+xml').querySelectorAll('path')];
  const nl = rings(paths.find((p) => p.id === 'nl').getAttribute('d'));
  const rest = paths.filter((p) => p.id !== 'nl').flatMap((p) => rings(p.getAttribute('d')));

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // los colores ya son los de la web
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, .5, 600);
  const dia = { value: 0 };
  const fog = `
    float lejos = smoothstep(46., 118., distance(cameraPosition, mundo));
    c = mix(c, ${pick('horizonte')}, lejos);
  `;
  const VERT = 'varying vec3 mundo; varying vec3 cara; void main() { cara = normal; vec4 w = modelMatrix * vec4(position, 1.); mundo = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';

  // Cielo: del cenit al horizonte, con el sol saliendo por el este (la derecha).
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { dia, ...tones('cielo', 'horizonte') },
    vertexShader: 'varying vec3 dir; void main() { dir = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); }',
    fragmentShader: `varying vec3 dir; ${COMMON} ${declare('cielo', 'horizonte')}
      void main() {
        vec3 d = normalize(dir);
        vec3 c = mix(${pick('horizonte')}, ${pick('cielo')}, pow(clamp(d.y * 3.2, 0., 1.), .62));
        float sol = pow(max(dot(d, normalize(vec3(.75, .03, -.66))), 0.), 14.);
        c += vec3(1., .62, .3) * sol * .8 * smoothstep(.1, .5, dia) * (1. - smoothstep(.6, 1., dia));
        gl_FragColor = vec4(c, 1.);
      }`
  }));
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  scene.add(sky);

  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { dia, ...tones('mar', 'horizonte') }, vertexShader: VERT,
    fragmentShader: `varying vec3 mundo; ${COMMON} ${declare('mar', 'horizonte')}
      void main() { vec3 c = ${pick('mar')}; ${fog} gl_FragColor = vec4(c, 1.); }`
  }));
  scene.add(sea);

  function land(list, height, top) {
    const m = new THREE.Mesh(plate(list, height), new THREE.ShaderMaterial({
      uniforms: { dia, ...tones(top, 'canto', 'horizonte') }, vertexShader: VERT,
      fragmentShader: `varying vec3 mundo; varying vec3 cara; ${COMMON} ${declare(top, 'canto', 'horizonte')}
        void main() {
          vec3 c = cara.y > .5 ? ${pick(top)} : ${pick(top === 'destino' ? 'destino' : 'canto')} * (.72 + .28 * abs(cara.x));
          ${fog} gl_FragColor = vec4(c, 1.);
        }`
    }));
    scene.add(m);
  }
  land(rest, .5, 'tierra');
  land(nl, .95, 'destino');
  scene.add(new THREE.LineSegments(outline(rest, .515), new THREE.ShaderMaterial({
    uniforms: { dia, ...tones('frontera', 'horizonte') }, vertexShader: VERT.replace('normal', 'vec3(0.)'),
    fragmentShader: `varying vec3 mundo; ${COMMON} ${declare('frontera', 'horizonte')}
      void main() { vec3 c = ${pick('frontera')}; ${fog} gl_FragColor = vec4(c, 1.); }`
  })));

  // Ciudades encendidas: se apagan al amanecer.
  const n = lights.length / 3, pos = new Float32Array(n * 3), size = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos.set([lights[i * 3] / 10, .62, lights[i * 3 + 1] / 10], i * 3);
    size[i] = lights[i * 3 + 2];
  }
  const cities = new THREE.BufferGeometry();
  cities.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  cities.setAttribute('talla', new THREE.BufferAttribute(size, 1));
  const px = { value: 1 };
  const glow = new THREE.Points(cities, new THREE.ShaderMaterial({
    uniforms: { dia, px }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float talla; uniform float px; varying float brillo;
      void main() {
        vec4 v = viewMatrix * vec4(position, 1.);
        float s = talla * px / -v.z;
        gl_PointSize = max(s, 1.4);
        brillo = min(1., s / 1.4) * (1. - smoothstep(60., 125., -v.z)) * (talla > 2. ? .9 : .75);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `uniform float dia; varying float brillo;
      void main() {
        float r = length(gl_PointCoord - .5) * 2.;
        float a = pow(max(0., 1. - r), 1.8) * brillo * (1. - smoothstep(.15, .55, dia));
        gl_FragColor = vec4(vec3(1., .78, .48) * a, a);
      }`
  }));
  scene.add(glow);

  // La ruta: un arco que sale de Madrid, gana altura sobre Francia y baja a Ámsterdam.
  const [ax, az] = MADRID, [bx, bz] = AMSTERDAM;
  const route = new THREE.CubicBezierCurve3(
    new THREE.Vector3(ax, .6, az), new THREE.Vector3(ax + 5.5, 7, az - 15),
    new THREE.Vector3(bx - 3.5, 7.5, bz + 17), new THREE.Vector3(bx, 1.1, bz)
  );
  const drawn = { value: 0 }, flown = { value: 0 };
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(route, 160, .085, 6), new THREE.ShaderMaterial({
    uniforms: { drawn, flown }, transparent: true, depthWrite: false,
    vertexShader: 'varying float t; void main() { t = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying float t; uniform float drawn, flown;
      void main() {
        if (t > drawn) discard;
        if (t > flown && fract(t * 46.) > .56) discard;
        gl_FragColor = vec4(.992, .365, .012, 1.);
      }`
  })));
  const home = new THREE.Mesh(new THREE.RingGeometry(.42, .62, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color().setStyle('#fd5d03', THREE.LinearSRGBColorSpace) }));
  home.position.set(ax, .64, az);
  scene.add(home);

  const plane = airplane();
  scene.add(plane, new THREE.AmbientLight(0xffffff, 1.5));
  const sun = new THREE.DirectionalLight(0xffe2c8, 2);
  sun.position.set(40, 30, -10);
  scene.add(sun);

  let frames = WIDE;
  const p0 = new THREE.Vector3(), t0 = new THREE.Vector3(), next = new THREE.Vector3();
  const mix = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

  function shoot(p) {
    let i = 0;
    while (i < frames.length - 2 && p > frames[i + 1][0]) i++;
    const [a, pa, ta] = frames[i], [b, pb, tb] = frames[i + 1];
    // Hermite con tangentes de sus vecinos: la cámara no frena en cada punto.
    const k = (p - a) / (b - a), prev = frames[Math.max(0, i - 1)], post = frames[Math.min(frames.length - 1, i + 2)];
    const spline = (j, c) => {
      const y0 = frames[i][j][c], y1 = frames[i + 1][j][c];
      const m0 = i ? (y1 - prev[j][c]) / (b - prev[0]) * (b - a) : 0;
      const m1 = i < frames.length - 2 ? (post[j][c] - y0) / (post[0] - a) * (b - a) : 0;
      const k2 = k * k, k3 = k2 * k;
      return (2 * k3 - 3 * k2 + 1) * y0 + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * y1 + (k3 - k2) * m1;
    };
    p0.set(spline(1, 0), spline(1, 1), spline(1, 2));
    t0.set(spline(2, 0), spline(2, 1), spline(2, 2));
    camera.position.copy(p0);
    camera.lookAt(t0);
  }

  return {
    canvas: renderer.domElement,
    resize() {
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 800 ? 1.6 : 1.75));
      renderer.setSize(w, h);
      const wide = w / h > 1;
      frames = wide ? WIDE : TALL;
      camera.aspect = w / h;
      // Se conserva lo que se ve a lo ancho en pantallas intermedias; en móvil manda el alto.
      camera.fov = wide ? Math.min(52, 38 * Math.max(1, 1.5 / (w / h))) : 46;
      camera.updateProjectionMatrix();
      px.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y / (2 * Math.tan(camera.fov * Math.PI / 360)) * .36;
    },
    // viaje: 0…1 con el scroll. trazo: 0…1, la ruta que se dibuja una vez al cargar.
    render(viaje, trazo) {
      const t = smooth(.06, .94, viaje);
      dia.value = smooth(.22, .92, viaje);
      drawn.value = trazo;
      flown.value = t;
      shoot(viaje);
      route.getPointAt(Math.min(.999, t), plane.position);
      route.getPointAt(Math.min(1, t + .012), next);
      if (t >= .985) next.copy(plane.position).add(route.getTangentAt(1));
      plane.lookAt(next.sub(plane.position).multiplyScalar(-1).add(plane.position));
      plane.scale.setScalar(mix(.95, 1.1, t));
      plane.position.y += .25;
      renderer.render(scene, camera);
      return dia.value;
    },
    destroy() { renderer.dispose(); renderer.domElement.remove(); }
  };
}

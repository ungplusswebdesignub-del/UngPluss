// Heroen i 3D (Three.js): kote-terrenget med laptop og telefon som viser Furefjellet.
// Lastes fra main.ts etter første maling. Slik holdes den rask og ryddig:
// – maks 2× pikseltetthet (1,5× på berøringsskjerm)
// – tegner bare når noe endrer seg, og bare når heroen er synlig og fanen er åpen – ingen evig løkke
// – ingen nye objekter per bilde: tilstanden er tall og ferdig opprettede vektorer, og musetreffet regnes ut
//   langs strålen i stedet for med raycast mot en maske
// – geometrier, materialer og teksturer deles, og alt frigjøres (dispose) hvis WebGL-konteksten går tapt
// – mangler en modell eller et skjermbilde, står de flate skjermbildene igjen som før
import {
  Box3,
  Color,
  DirectionalLight,
  Mesh,
  NeutralToneMapping,
  type Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  type WebGLRenderTarget,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { type Enheter, lastEnheter } from './enheter';
import { høyde, lagTerreng, PLATÅHØYDE } from './terreng';

const LUKKET = 1.42; // lokket nesten lukket (rad) – startpunktet når laptopen kommer inn
const ÅPEN = -0.3; // lokket vippet ca. 17° bakover
const TELEFON = { x: -1.2, z: 0.7, dreiing: -0.12, helning: -0.1 };
const BASIS = { vinkel: -0.3, helning: 1.2 }; // kameraet: litt fra venstre, ca. 21° over bordet

// Myk kontaktskygge under hver enhet – ett felles materiale og én felles flate.
const skyggeVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const skyggeFragment = /* glsl */ `
  uniform vec3 uFarge;
  varying vec2 vUv;
  void main() {
    float a = 1.0 - smoothstep(0.0, 1.0, length(vUv - 0.5) * 2.0);
    gl_FragColor = vec4(uFarge, a * a * 0.45);
    #include <colorspace_fragment>
  }
`;

const myk = (x: number) => {
  const t = Math.min(Math.max(x, 0), 1);
  return t * t * (3 - 2 * t);
};

// Terrenghøyden der musestrålen treffer bakken, funnet ved å gå langs strålen. NaN hvis den bommer.
function treffHøyde(o: Vector3, d: Vector3, reis: number): number {
  let forrige = 0;
  for (let t = 0.1; t < 40; t += 0.1) {
    if (o.y + d.y * t < høyde(o.x + d.x * t, o.z + d.z * t) * reis) {
      let lav = forrige;
      let høy = t;
      for (let i = 0; i < 8; i++) {
        const m = (lav + høy) / 2;
        if (o.y + d.y * m < høyde(o.x + d.x * m, o.z + d.z * m) * reis) høy = m;
        else lav = m;
      }
      return høyde(o.x + d.x * høy, o.z + d.z * høy);
    }
    forrige = t;
  }
  return Number.NaN;
}

export function start(lerret: HTMLCanvasElement): void {
  const helt = lerret.parentElement!;
  const css = getComputedStyle(document.documentElement);
  const farge = (navn: string) => new Color(css.getPropertyValue(navn).trim());

  const renderer = new WebGLRenderer({ canvas: lerret, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = NeutralToneMapping; // holder metall og glass klare uten å bleke fargene

  const scene = new Scene();
  const terreng = lagTerreng(farge);
  scene.add(terreng.mesh);
  const sol = new DirectionalLight(0xffffff, 1.7);
  sol.position.set(-3, 6, 5);
  scene.add(sol);
  const kamera = new PerspectiveCamera(30, 1, 0.1, 100);
  const stråle = new Raycaster();

  // ---------- Tilstand: tall som dempes mot målet (ingen sprett) ----------
  const nå = { vinkel: BASIS.vinkel, helning: BASIS.helning, merket: 0.4, reis: 0.25, lokk: LUKKET, telefon: 0, avstand: 11, skyvX: 0, skyvY: 0 };
  const mål = { ...nå, reis: 1 };
  const TID = { vinkel: 0.12, helning: 0.12, merket: 0.12, reis: 0.25, lokk: 0.2, telefon: 0.28, avstand: 0.3, skyvX: 0.3, skyvY: 0.3 };
  const NØKLER = Object.keys(TID) as (keyof typeof TID)[];
  const sentrum = new Vector3(0, 0.6, 0); // kameraet ser hit
  const sentrumMål = sentrum.clone();
  const v = new Vector3(); // gjenbrukes i alle utregninger
  let punkter: Float32Array | null = null; // utvalgte hjørner på enhetene, ferdig åpnet (verdenskoordinater)
  let lerretB = 1;
  let lerretH = 1;

  const plasserKamera = (vinkel: number, helning: number, avstand: number, mot: Vector3) => {
    const sh = Math.sin(helning);
    kamera.position.set(mot.x + avstand * sh * Math.sin(vinkel), mot.y + avstand * Math.cos(helning), mot.z + avstand * sh * Math.cos(vinkel));
    kamera.lookAt(mot);
    kamera.updateMatrixWorld();
  };

  // ---------- Kamerautsnitt: enhetene fyller akkurat plassen der de flate skjermbildene står ----------
  const bilde = helt.querySelector<HTMLElement>('.helt-bilde');
  const tekst = helt.querySelector<HTMLElement>('.helt-tekst');
  const fot = helt.querySelector<HTMLElement>('.helt-fot');
  const rammer = [...helt.querySelectorAll<HTMLElement>('.nettleser, .telefon')];
  const område = { x: 0, y: 0, b: 1, h: 1 };
  const målOmråde = () => {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const r of rammer) {
      if (!r.offsetWidth) continue; // telefonen er skjult på smale skjermer
      x0 = Math.min(x0, r.offsetLeft);
      y0 = Math.min(y0, r.offsetTop);
      x1 = Math.max(x1, r.offsetLeft + r.offsetWidth);
      y1 = Math.max(y1, r.offsetTop + r.offsetHeight);
    }
    if (!bilde || x0 === Infinity) [x0, y0, x1, y1] = [lerret.clientWidth / 2, 0, lerret.clientWidth, lerret.clientHeight];
    if (fot) y1 = Math.min(y1, fot.offsetTop - 12); // over bildeteksten og visningsknappene
    // offsetLeft/offsetTop ser bort fra transform, så tilt og rulling flytter ikke utsnittet.
    område.x = (bilde?.offsetLeft ?? 0) + x0;
    område.y = (bilde?.offsetTop ?? 0) + y0;
    område.b = x1 - x0;
    område.h = y1 - y0;
  };
  // Finner kameraavstand og linseforskyvning som får enhetene til å fylle området (94 %) sett fra grunnvinkelen.
  // Punktene projiseres noen runder; størrelsen på skjermen er omtrent omvendt proporsjonal med avstanden.
  const tilpass = () => {
    const ax = område.x + område.b / 2;
    const ay = område.y + område.h / 2;
    let d = mål.avstand;
    let cx = 0;
    let cy = 0;
    if (punkter) {
      for (let runde = 0; runde < 4; runde++) {
        plasserKamera(BASIS.vinkel, BASIS.helning, d, sentrumMål);
        let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
        for (let i = 0; i < punkter.length; i += 3) {
          v.set(punkter[i], punkter[i + 1], punkter[i + 2]).project(kamera);
          x0 = Math.min(x0, v.x);
          x1 = Math.max(x1, v.x);
          y0 = Math.min(y0, v.y);
          y1 = Math.max(y1, v.y);
        }
        cx = (x0 + x1) / 2;
        cy = (y0 + y1) / 2;
        d *= Math.max(((x1 - x0) * lerretB) / (2 * område.b * 0.94), ((y1 - y0) * lerretH) / (2 * område.h * 0.94));
      }
    } else {
      // Før enhetene er lastet: et anslag ut fra omtrentlig størrelse, så terrenget står nesten der det skal.
      const tan = Math.tan((kamera.fov * Math.PI) / 360);
      d = (1.05 / tan) * (lerretH / Math.min(område.h, område.b / 1.5));
    }
    mål.avstand = d;
    // Linseforskyvning: midten av enhetene havner midt i området, uten å dreie kameraet.
    mål.skyvX = ((cx + 1) / 2) * lerretB - ax;
    mål.skyvY = ((1 - cy) / 2) * lerretH - ay;
  };

  let førstePlassering = true;
  const plasser = () => {
    lerretB = lerret.clientWidth;
    lerretH = lerret.clientHeight;
    if (!lerretB || !lerretH) return;
    renderer.setSize(lerretB, lerretH, false);
    målOmråde();
    kamera.aspect = lerretB / lerretH;
    kamera.clearViewOffset();
    tilpass();
    if (førstePlassering) Object.assign(nå, { avstand: mål.avstand, skyvX: mål.skyvX, skyvY: mål.skyvY });
    førstePlassering = false;
    // Terrenget viskes ut fra kanten av tekstkolonnen: til høyre for den på PC, under den på mobil.
    const bred = lerretB > 900;
    const kant = bred ? ((tekst?.offsetLeft ?? 0) + (tekst?.offsetWidth ?? lerretB * 0.45)) / lerretB : ((tekst?.offsetTop ?? 0) + (tekst?.offsetHeight ?? lerretH * 0.5)) / lerretH;
    const pr = renderer.getPixelRatio();
    terreng.uniforms.uFlate.value.set(lerretB * pr, lerretH * pr);
    terreng.uniforms.uMaske.value.set(bred ? 0 : 1, kant, kant + (bred ? 0.16 : 0.1));
  };

  // ---------- Enhetene (lastes etter terrenget) ----------
  let enheter: Enheter | null = null;
  let miljø: WebGLRenderTarget | null = null;
  const feilet = new Set<string>();
  const skyggeFlate = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const skyggeMateriale = new ShaderMaterial({
    vertexShader: skyggeVertex,
    fragmentShader: skyggeFragment,
    uniforms: { uFarge: { value: farge('--skifer') } },
    transparent: true,
    depthWrite: false,
  });
  const skygge = (x: number, z: number, b: number, d: number) => {
    const m = new Mesh(skyggeFlate, skyggeMateriale);
    m.position.set(x, PLATÅHØYDE + 0.003, z);
    m.scale.set(b, 1, d);
    m.renderOrder = 1; // etter terrenget
    return m;
  };
  const filnavn = (url: string) => url.slice(url.lastIndexOf('/') + 1);
  const visSkjermer = () => {
    if (enheter) lerret.dataset.skjermer = `${filnavn(enheter.skjermer[0].vist)} ${filnavn(enheter.skjermer[1].vist)}`;
  };

  // ---------- Tegneløkken ----------
  const peker = new Vector2();
  let pekerInne = false;
  let pekerFlyttet = false;
  let synlig = true;
  let aktiv = false;
  let stoppet = false;
  let forrige = 0;
  let bilder = 0;
  let ramme = 0;

  const tikk = (t: number) => {
    const dt = forrige ? Math.min((t - forrige) / 1000, 0.1) : 1 / 60;
    forrige = t;
    const rull = Math.min(scrollY / Math.max(helt.offsetHeight, 1), 1);
    mål.vinkel = BASIS.vinkel + (pekerInne ? peker.x * 0.12 : 0);
    mål.helning = BASIS.helning - (pekerInne ? peker.y * 0.05 : 0) - rull * 0.22;
    if (!pekerInne) mål.merket = 0.35 + rull * 1.5;

    let rest = 0;
    for (let i = 0; i < NØKLER.length; i++) {
      const n = NØKLER[i];
      nå[n] += (mål[n] - nå[n]) * (1 - Math.exp(-dt / TID[n]));
      rest = Math.max(rest, Math.abs(mål[n] - nå[n]));
    }
    sentrum.lerp(sentrumMål, 1 - Math.exp(-dt / 0.3));
    rest = Math.max(rest, sentrum.distanceTo(sentrumMål));

    kamera.setViewOffset(lerretB, lerretH, nå.skyvX, nå.skyvY, lerretB, lerretH);
    plasserKamera(nå.vinkel, nå.helning, nå.avstand, sentrum);

    if (pekerInne && pekerFlyttet) {
      pekerFlyttet = false;
      stråle.setFromCamera(peker, kamera);
      const h = treffHøyde(stråle.ray.origin, stråle.ray.direction, nå.reis);
      // Bare skråninger: på og like rundt det flate platået ville koten blitt et hakkete omriss.
      if (h > PLATÅHØYDE + 0.25) mål.merket = h;
    }

    if (enheter) {
      enheter.lokk.rotation.x = nå.lokk;
      enheter.telefon.rotation.y = TELEFON.dreiing - (1 - nå.telefon) * 1.5; // snur seg mot deg når den kommer inn
      const åpen = myk(((LUKKET - nå.lokk) / (LUKKET - ÅPEN) - 0.45) / 0.55); // skjermen våkner når lokket åpnes
      let byttet = false;
      for (let i = 0; i < enheter.skjermer.length; i++) {
        const s = enheter.skjermer[i];
        const venter = s.ønsket !== s.vist;
        if (venter && t >= s.fra) s.mål = 0; // demp skjermen, bytt bilde i mørket, skru opp igjen
        s.lys += (s.mål - s.lys) * (1 - Math.exp(-dt / 0.07));
        if (venter && s.lys < 0.04) {
          const tekstur = enheter.klare.get(s.ønsket);
          if (tekstur) {
            s.materiale.map = tekstur;
            s.vist = s.ønsket;
            s.mål = 1;
            byttet = true;
          } else if (feilet.has(s.ønsket)) {
            s.ønsket = s.vist; // bildet kunne ikke lastes – behold det gamle
            s.mål = 1;
          }
        }
        rest = Math.max(rest, Math.abs(s.mål - s.lys), venter && t < s.fra ? 1 : 0);
        s.materiale.color.setScalar(Math.max(0.03, s.lys * (i === 0 ? åpen : 1)));
      }
      if (byttet) visSkjermer();
    }

    terreng.uniforms.uMerketHoyde.value = nå.merket * nå.reis;
    terreng.uniforms.uReis.value = nå.reis;
    renderer.render(scene, kamera);
    bilder++;
    if (bilder === 1) lerret.classList.add('klar');

    if (rest > 1e-3 || pekerFlyttet) ramme = requestAnimationFrame(tikk);
    else {
      aktiv = false;
      forrige = 0;
      lerret.removeAttribute('data-tegner');
      // Målbart: tegnekall og trekanter i siste bilde, og hva som ligger på skjermkortet.
      const { render, memory } = renderer.info;
      lerret.dataset.bilder = String(bilder);
      lerret.dataset.ytelse = `kall:${render.calls} trekanter:${render.triangles} geometrier:${memory.geometries} teksturer:${memory.textures}`;
    }
  };

  // Ny runde bare når noe har endret seg, og bare når heroen er synlig og fanen er åpen.
  const vekk = () => {
    if (aktiv || !synlig || document.hidden || stoppet) return;
    aktiv = true;
    lerret.setAttribute('data-tegner', '');
    ramme = requestAnimationFrame(tikk);
  };

  // ---------- Hendelser (alle fjernes på én gang ved opprydding) ----------
  const avbryt = new AbortController();
  const { signal } = avbryt;
  helt.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return; // på berøringsskjerm styrer rullingen
      const r = lerret.getBoundingClientRect();
      peker.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      pekerInne = pekerFlyttet = true;
      vekk();
    },
    { signal },
  );
  helt.addEventListener(
    'pointerleave',
    () => {
      pekerInne = false;
      vekk();
    },
    { signal },
  );
  addEventListener('scroll', vekk, { passive: true, signal });
  document.addEventListener('visibilitychange', vekk, { signal });
  const io = new IntersectionObserver(([o]) => {
    synlig = o.isIntersecting;
    vekk();
  });
  io.observe(helt);
  const ro = new ResizeObserver(() => {
    plasser();
    vekk();
  });
  ro.observe(lerret);

  // Visningsknappene under bildene: bildet lastes allerede når du peker på knappen, og byttes når du klikker.
  for (const knapp of helt.querySelectorAll<HTMLButtonElement>('.visninger button')) {
    const forbered = () => {
      if (!enheter) return;
      for (const [s, url] of [[enheter.skjermer[0], knapp.dataset.pc], [enheter.skjermer[1], knapp.dataset.mobil]] as const) {
        if (!url) continue;
        enheter.hent(url, s.aspekt).then(vekk, () => {
          feilet.add(url);
          vekk();
        });
      }
    };
    knapp.addEventListener('pointerenter', forbered, { signal });
    knapp.addEventListener('focus', forbered, { signal });
    knapp.addEventListener(
      'click',
      () => {
        if (!enheter) return;
        forbered();
        const [pc, mobil] = enheter.skjermer;
        const tid = performance.now();
        if (knapp.dataset.pc) Object.assign(pc, { ønsket: knapp.dataset.pc, fra: tid });
        if (knapp.dataset.mobil) Object.assign(mobil, { ønsket: knapp.dataset.mobil, fra: tid + 120 }); // telefonen følger rett etter
        vekk();
      },
      { signal },
    );
  }

  // ---------- Opprydding: frigjør alt på skjermkortet og vis de flate bildene igjen ----------
  const frigjør = (...røtter: Object3D[]) => {
    const ressurser = new Set<{ dispose(): void }>();
    for (const rot of røtter) {
      rot.traverse((o) => {
        const m = o as Mesh;
        if (!m.isMesh) return;
        ressurser.add(m.geometry);
        for (const mat of [m.material].flat()) ressurser.add(mat);
      });
    }
    for (const t of enheter?.teksturer() ?? []) ressurser.add(t);
    if (miljø) ressurser.add(miljø);
    for (const r of ressurser) r.dispose();
  };
  const stopp = () => {
    if (stoppet) return;
    stoppet = true;
    cancelAnimationFrame(ramme);
    avbryt.abort();
    io.disconnect();
    ro.disconnect();
    frigjør(scene);
    const { memory } = renderer.info;
    lerret.dataset.minne = `geometrier:${memory.geometries} teksturer:${memory.textures}`;
    renderer.dispose();
    helt.classList.remove('med-3d');
  };
  lerret.addEventListener(
    'webglcontextlost',
    () => {
      stopp();
      lerret.remove();
    },
    { signal },
  );

  plasser();
  vekk();

  // Startbildene er de samme som de flate skjermbildene viser. Mangler ett av dem (plassholder), blir det ingen 3D-enheter.
  const pcStart = helt.querySelector('.nettleser img')?.getAttribute('src');
  const mobilStart = helt.querySelector('.telefon img')?.getAttribute('src');
  if (!pcStart || !mobilStart) {
    lerret.dataset.enheter = 'mangler';
    return;
  }
  lerret.dataset.enheter = 'laster';
  lastEnheter(renderer, farge, pcStart, mobilStart).then(
    (e) => {
      if (stoppet) {
        enheter = e;
        frigjør(e.laptop, e.telefon);
        return;
      }
      enheter = e;
      // Miljølys til refleksjoner i metall og glass – lages først nå, terrenget trenger det ikke.
      const pmrem = new PMREMGenerator(renderer);
      const rom = new RoomEnvironment();
      miljø = pmrem.fromScene(rom, 0.04);
      rom.dispose();
      pmrem.dispose();
      scene.environment = miljø.texture;
      scene.environmentIntensity = 0.9;

      e.laptop.position.y = PLATÅHØYDE;
      e.telefon.position.set(TELEFON.x, PLATÅHØYDE, TELEFON.z);
      e.telefon.rotation.order = 'YXZ'; // len bakover først, snu etterpå
      e.telefon.rotation.x = TELEFON.helning;
      scene.add(e.laptop, e.telefon, skygge(0, 0.02, 2.8, 1.95), skygge(TELEFON.x, TELEFON.z, 0.8, 0.36));

      // Utsnittet regnes ut med lokket åpent og telefonen på plass – slik det står når innkomsten er ferdig.
      e.lokk.rotation.x = ÅPEN;
      e.telefon.rotation.y = TELEFON.dreiing;
      e.laptop.updateMatrixWorld(true);
      e.telefon.updateMatrixWorld(true);
      new Box3().setFromObject(e.laptop).union(new Box3().setFromObject(e.telefon)).getCenter(sentrumMål);
      const liste: number[] = [];
      for (const modell of [e.laptop, e.telefon]) {
        modell.traverse((o) => {
          const m = o as Mesh;
          if (!m.isMesh) return;
          const p = m.geometry.attributes.position;
          for (let i = 0; i < p.count; i += 3) {
            v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
            liste.push(v.x, v.y, v.z);
          }
        });
      }
      punkter = new Float32Array(liste);
      plasser();

      helt.classList.add('med-3d');
      lerret.dataset.enheter = 'klar';
      // Laptopen åpner seg og skjermene våkner først når oppstartsskjermen toner ut – ellers skjer det bak den.
      const kom = () => {
        if (stoppet) return;
        mål.lokk = ÅPEN;
        mål.telefon = 1;
        visSkjermer();
        vekk();
      };
      const venter = document.querySelector('.oppstart') && document.documentElement.dataset.oppstart !== 'ute';
      if (venter) addEventListener('oppstart-ut', kom, { once: true });
      else kom();
    },
    () => {
      lerret.dataset.enheter = 'mangler'; // de flate skjermbildene står igjen
    },
  );
}

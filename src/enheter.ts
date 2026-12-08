// Laptopen og telefonen i heroen (public/assets/3d/*.glb, laget fra FBX-filene med npm.cmd run modeller).
// Fargene hentes fra CSS-variablene, og skjermene viser Furefjellet-bildene. Materialer og teksturer deles
// og gjenbrukes – sju materialer til ti deler – og hvert skjermbilde lastes bare én gang.
import {
  type Color,
  type Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  type Object3D,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  type WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MAPPE = `${import.meta.env.BASE_URL}assets/3d/`;

export type Skjerm = {
  materiale: MeshBasicMaterial;
  aspekt: number; // skjermflatens bredde/høyde
  vist: string; // bildet som vises nå
  ønsket: string; // bildet som skal vises
  fra: number; // tidspunkt (ms) byttet starter
  lys: number; // 0–1, dempes ned og opp ved bytte
  mål: number;
};

// Skjermbildet fyller skjermflaten som CSS «object-fit: cover», med toppen av siden synlig.
function dekk(t: Texture, aspekt: number) {
  const { width, height } = t.image as { width: number; height: number };
  const a = width / height;
  if (a > aspekt) t.repeat.set(aspekt / a, 1);
  else t.repeat.set(1, a / aspekt);
  t.offset.set((1 - t.repeat.x) / 2, 1 - t.repeat.y);
}

export async function lastEnheter(renderer: WebGLRenderer, farge: (navn: string) => Color, pc: string, mobil: string) {
  const bilder = new TextureLoader();
  const anisotropi = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const teksturer = new Map<string, Promise<Texture>>();
  const klare = new Map<string, Texture>();

  // Henter et skjermbilde én gang, tilpasser det skjermflaten og laster det opp til skjermkortet med en gang,
  // så selve byttet ikke hakker.
  const hent = (url: string, aspekt: number) => {
    let p = teksturer.get(url);
    if (!p) {
      p = bilder.loadAsync(url).then((t) => {
        t.colorSpace = SRGBColorSpace;
        t.anisotropy = anisotropi;
        dekk(t, aspekt);
        renderer.initTexture(t);
        klare.set(url, t);
        return t;
      });
      teksturer.set(url, p);
    }
    return p;
  };

  const gltf = new GLTFLoader();
  const [laptop, telefon, maske] = await Promise.all([
    gltf.loadAsync(`${MAPPE}laptop.glb`),
    gltf.loadAsync(`${MAPPE}telefon.glb`),
    bilder.loadAsync(`${MAPPE}laptop-taster.png`),
  ]);

  const skifer = farge('--skifer');
  // Mørk skifer-aluminium på lokk, telefon og knapper.
  const metall = new MeshStandardMaterial({ name: 'metall', color: skifer, metalness: 0.65, roughness: 0.34 });
  // Blank, nesten svart glassramme rundt skjermene og på kameralinsene.
  const glass = new MeshStandardMaterial({ name: 'glass', color: skifer.clone().multiplyScalar(0.22), metalness: 0.1, roughness: 0.12 });
  // Kameraøya og sideknappene på telefonen i merkevarens turkis – eneste fargeaksent på enhetene.
  const turkis = new MeshStandardMaterial({ name: 'turkis', color: farge('--turkis'), metalness: 0.35, roughness: 0.32 });
  const blits = new MeshStandardMaterial({ name: 'blits', color: farge('--papir'), metalness: 0, roughness: 0.3 });

  // Tastaturet: masken (svart = taster, grå = kropp, hvit = tegn og ventiler) fargelegges med paletten.
  maske.colorSpace = NoColorSpace;
  maske.anisotropy = anisotropi;
  const tastatur = new MeshStandardMaterial({ name: 'tastatur', map: maske, metalness: 0.65, roughness: 0.34 });
  const taster = skifer.clone().multiplyScalar(0.42);
  const merking = farge('--lys-dempet');
  tastatur.onBeforeCompile = (s) => {
    s.uniforms.uKropp = { value: skifer };
    s.uniforms.uTaster = { value: taster };
    s.uniforms.uMerking = { value: merking };
    s.fragmentShader = `uniform vec3 uKropp;\nuniform vec3 uTaster;\nuniform vec3 uMerking;\n${s.fragmentShader}`
      .replace(
        '#include <map_fragment>',
        `float maske = texture2D( map, vMapUv ).r;
        float tast = 1.0 - smoothstep( 0.12, 0.38, maske );
        vec3 palett = mix( uKropp, uTaster, tast );
        palett = mix( palett, uMerking, smoothstep( 0.62, 0.88, maske ) );
        diffuseColor.rgb *= palett;`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.6, tast );')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix( metalnessFactor, 0.0, tast );');
  };

  // Skjermene lyser selv: ingen skygge eller tonekartlegging, så skjermbildene vises med riktige farger.
  const skjerm = (navn: string) => new MeshBasicMaterial({ name: navn, toneMapped: false });
  const skjermPC = skjerm('skjerm-pc');
  const skjermMobil = skjerm('skjerm-mobil');

  const materialer: Record<string, Record<string, MeshStandardMaterial | MeshBasicMaterial>> = {
    laptop: { kropp: tastatur, lokk: metall, ramme: glass, skjerm: skjermPC },
    telefon: { kropp: metall, kamera: turkis, knapp: turkis, linse: glass, blits, skjerm: skjermMobil },
  };
  const aspekt = { pc: 1, mobil: 1 };
  for (const [navn, modell] of [['laptop', laptop.scene], ['telefon', telefon.scene]] as const) {
    modell.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      (m.material as MeshStandardMaterial).dispose(); // plassholderen fra GLB-filen
      m.material = materialer[navn][m.name] ?? metall; // ukjent del: samme metall som resten
      if (m.name === 'skjerm') aspekt[navn === 'laptop' ? 'pc' : 'mobil'] = m.userData.aspekt;
    });
  }

  const [pcBilde, mobilBilde] = await Promise.all([hent(pc, aspekt.pc), hent(mobil, aspekt.mobil)]);
  skjermPC.map = pcBilde;
  skjermMobil.map = mobilBilde;
  const ny = (materiale: MeshBasicMaterial, a: number, url: string): Skjerm => ({ materiale, aspekt: a, vist: url, ønsket: url, fra: 0, lys: 1, mål: 1 });

  return {
    laptop: laptop.scene,
    telefon: telefon.scene,
    lokk: laptop.scene.getObjectByName('hengsel') as Object3D,
    skjermer: [ny(skjermPC, aspekt.pc, pc), ny(skjermMobil, aspekt.mobil, mobil)] as const,
    hent,
    klare,
    teksturer: () => [maske, ...klare.values()],
  };
}

export type Enheter = Awaited<ReturnType<typeof lastEnheter>>;

// Kote-terrenget i heroen: et oppdiktet landskap tegnet som høydekurver, slik et kart viser terreng.
// Hver femte kote er tykkere og turkis (tellekote), og én petrol kote følger musen – eller klatrer oppover
// åsene når du ruller. Midt i ligger et flatt platå der laptopen og telefonen står.
import { type Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from 'three';

const AVSTAND = 0.16; // høyde mellom to koter, i scene-enheter
const BREDDE = 12;
const PLATÅ = 1.9; // radius på det flate området under enhetene
// Platået ligger midt mellom to koter, så det ikke blir farget av en kotelinje.
export const PLATÅHØYDE = AVSTAND / 2;

const myk = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

// Åser bak og til høyre for enhetene, en lav kolle foran, fjord i vest – samme type terreng som Furefjellet.
export function høyde(x: number, z: number): number {
  const topp = (cx: number, cz: number, r: number, h: number) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
  const landskap =
    1.3 *
    (topp(2.9, -2.9, 2.2, 1.8) +
      topp(-1.6, -3.9, 1.6, 1.1) +
      topp(4.3, 1.3, 1.6, 0.9) +
      topp(2.6, 3.4, 1.3, 0.55) +
      0.14 * Math.sin(x * 1.6 + z * 0.7) * Math.cos(z * 1.2 - x * 0.4) -
      1.2 * Math.exp(-((x + 4.4 + 0.5 * Math.sin(z * 0.8)) ** 2) / 2.2));
  const k = myk(PLATÅ, PLATÅ + 1.7, Math.hypot(x, z));
  return PLATÅHØYDE + (landskap - PLATÅHØYDE) * k;
}

const vertex = /* glsl */ `
  uniform float uReis;
  varying vec3 vPos;
  void main() {
    vPos = vec3(position.x, position.y * uReis, position.z);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uPapir;
  uniform vec3 uSkifer;
  uniform vec3 uTurkis;
  uniform vec3 uMerket;
  uniform float uAvstand;
  uniform float uMerketHoyde;
  uniform vec2 uFlate;  // lerretet i fysiske piksler
  uniform vec3 uMaske;  // retning (0 = fra venstre, 1 = ovenfra), fra, til
  varying vec3 vPos;

  // Antialiasert linje der v er et heltall; b er bredden i piksler. Flate partier (platået) får ingen linjer.
  float linje(float v, float b) {
    float w = fwidth(v);
    float d = abs(fract(v - 0.5) - 0.5) / max(w, 1e-4);
    return (1.0 - smoothstep(b * 0.5 - 0.5, b * 0.5 + 0.5, d)) * step(1e-5, w);
  }

  void main() {
    float h = vPos.y;
    float k = h / uAvstand;
    float under = step(h, 0.0);

    // Svak relieffskygge med lys fra nordvest gir volum uten å konkurrere med kotene.
    vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
    if (n.y < 0.0) n = -n;
    float lys = clamp(dot(n, normalize(vec3(-0.5, 0.8, -0.3))), 0.0, 1.0);

    vec3 farge = mix(uPapir, uSkifer, (1.0 - lys) * 0.12);
    farge = mix(farge, uTurkis, under * 0.07);
    farge = mix(farge, uSkifer, linje(k, 1.0) * mix(0.26, 0.08, under));
    farge = mix(farge, uTurkis, linje(k / 5.0, 1.7) * mix(0.8, 0.3, under));
    float wh = fwidth(h);
    float merket = (1.0 - smoothstep(0.6, 1.6, abs(h - uMerketHoyde) / max(wh, 1e-4))) * step(1e-5, wh);
    farge = mix(farge, uMerket, merket);

    // Kanten tones bort, og terrenget viskes ut under overskriften (venstre på PC, øverst på mobil).
    vec2 p = gl_FragCoord.xy / uFlate;
    float maske = smoothstep(uMaske.y, uMaske.z, mix(p.x, 1.0 - p.y, uMaske.x));
    gl_FragColor = vec4(farge, (1.0 - smoothstep(4.2, 6.0, length(vPos.xz))) * maske);
    #include <colorspace_fragment>
  }
`;

export function lagTerreng(farge: (navn: string) => Color) {
  const g = new PlaneGeometry(BREDDE, BREDDE, 160, 160);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, høyde(p.getX(i), p.getZ(i)));
  g.computeBoundingSphere();
  const uniforms = {
    uPapir: { value: farge('--hvit') },
    uSkifer: { value: farge('--skifer') },
    uTurkis: { value: farge('--turkis') },
    uMerket: { value: farge('--petrol') },
    uAvstand: { value: AVSTAND },
    uMerketHoyde: { value: 0.4 },
    uReis: { value: 0.25 },
    uFlate: { value: new Vector2(1, 1) },
    uMaske: { value: new Vector3(0, 0.34, 0.58) },
  };
  const mesh = new Mesh(g, new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms, transparent: true }));
  return { mesh, uniforms };
}

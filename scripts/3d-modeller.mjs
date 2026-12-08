// Gjør FBX-modellene av telefonen og laptopen om til lette GLB-filer for heroen:
//   npm.cmd run modeller -- "<utpakket low-poly-mobile-phone.zip>" "<utpakket laptop.zip>"
// Mappene er de utpakkede zip-filene (source/*.fbx og textures/*.png). Resultatet havner i public/assets/3d/.
// Her lagres bare form, deler og skjermflater. Fargene settes i nettleseren fra CSS-variablene (src/enheter.ts).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { Box3, BufferAttribute, Group, Matrix4, Mesh, MeshStandardMaterial, Vector2, Vector3 } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const [telefonMappe, laptopMappe] = process.argv.slice(2);
if (!telefonMappe || !laptopMappe) throw new Error('Bruk: npm.cmd run modeller -- "<telefon-mappe>" "<laptop-mappe>"');
const ut = 'public/assets/3d';
mkdirSync(ut, { recursive: true });

// FBXLoader og GLTFExporter er laget for nettleseren. I Node holder det med disse små erstatningene:
// et tomt bilde-objekt for teksturene (de brukes ikke) og en FileReader for å skrive den binære GLB-filen.
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, style: {} }) };
globalThis.window = { innerWidth: 1, innerHeight: 1 };
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((b) => {
      this.result = b;
      this.onloadend?.();
    });
  }
};

function les(fil) {
  const buf = readFileSync(fil);
  const gruppe = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
  gruppe.updateMatrixWorld(true);
  return gruppe;
}

// Masken i verdenskoordinater, uten indeks, så trekantene kan sorteres én og én.
const iVerden = (mesh) => {
  const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  return g.applyMatrix4(mesh.matrixWorld);
};

// Plukker ut trekantene der velg(i) er sann (i = første hjørne i trekanten).
function utvalg(g, velg) {
  const valgte = [];
  for (let i = 0; i < g.attributes.position.count; i += 3) if (velg(i)) valgte.push(i);
  const ny = g.clone();
  for (const [navn, attr] of Object.entries(g.attributes)) {
    const data = new attr.array.constructor(valgte.length * 3 * attr.itemSize);
    valgte.forEach((start, n) => data.set(attr.array.subarray(start * attr.itemSize, (start + 3) * attr.itemSize), n * 3 * attr.itemSize));
    ny.setAttribute(navn, new BufferAttribute(data, attr.itemSize));
  }
  ny.clearGroups();
  return ny;
}

const flatenormal = (g, i) => {
  const p = g.attributes.position;
  const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(p, i + k));
  return b.sub(a).cross(c.sub(a)).normalize();
};
const uvMidt = (g, i) => {
  const uv = g.attributes.uv;
  return [0, 1, 2].reduce((s, k) => s.add(new Vector2().fromBufferAttribute(uv, i + k)), new Vector2()).divideScalar(3);
};

// Skjermflaten får egne UV-er fra 0 til 1 over hele flaten (plan projeksjon), så skjermbildet passer uansett
// hvordan den opprinnelige teksturen var lagt ut. Forholdet bredde/høyde lagres, så nettleseren kan beskjære riktig.
function skjermUV(g) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (p.getX(i) - min.x) / (max.x - min.x);
    uv[i * 2 + 1] = (p.getY(i) - min.y) / (max.y - min.y);
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  return +((max.x - min.x) / (max.y - min.y)).toFixed(4);
}

// Slår sammen delene med samme rolle til én maske (færre tegnekall) og lager indeks av like hjørner.
function del(navn, deler, behold = ['position', 'normal']) {
  for (const g of deler) for (const a of Object.keys(g.attributes)) if (!behold.includes(a)) g.deleteAttribute(a);
  const g = mergeVertices(mergeGeometries(deler), 1e-5);
  const mesh = new Mesh(g, new MeshStandardMaterial({ name: navn }));
  mesh.name = navn;
  return mesh;
}

// Flytter og skalerer alt likt: midtstilt, nederst på y = 0, med ønsket størrelse langs én akse.
function normaliser(geometrier, akse, lengde, før = new Matrix4()) {
  for (const g of geometrier) g.applyMatrix4(før);
  const boks = new Box3();
  for (const g of geometrier) {
    g.computeBoundingBox();
    boks.union(g.boundingBox);
  }
  const s = lengde / boks.getSize(new Vector3())[akse];
  const m = new Matrix4().makeScale(s, s, s).multiply(new Matrix4().makeTranslation(-(boks.min.x + boks.max.x) / 2, -boks.min.y, -(boks.min.z + boks.max.z) / 2));
  for (const g of geometrier) g.applyMatrix4(m);
  return m;
}

// ---------- Telefonen: står oppreist med skjermen mot +z, 1 enhet høy ----------
const telefon = les(join(telefonMappe, 'source', 'Mobile Phone.fbx'));
const tDeler = { kropp: [], skjerm: [], kamera: [], knapp: [], linse: [], blits: [] };
const rolle = { Phone_Camera: 'kamera', Power_Button: 'knapp', Volume_Up: 'knapp', Volume_Down: 'knapp', Camera_Front: 'linse', Camera_1: 'linse', Camera_2: 'linse', Camera_Light: 'blits' };
telefon.traverse((o) => {
  if (!o.isMesh) return;
  const g = iVerden(o);
  if (o.name !== 'Phone_Case') return tDeler[rolle[o.name]].push(g);
  // Dekselet og den svarte frontflaten (skjermen) er samme maske, delt i materialgrupper.
  for (const gr of o.geometry.groups) {
    const erSkjerm = o.material[gr.materialIndex].name === 'PhoneFace_Mat';
    tDeler[erSkjerm ? 'skjerm' : 'kropp'].push(utvalg(g, (i) => i >= gr.start && i < gr.start + gr.count));
  }
});
// Modellen ligger vippet 45° bakover i filen – reis den opp.
normaliser(Object.values(tDeler).flat(), 'y', 1, new Matrix4().makeRotationX(Math.PI / 4));
const tSkjerm = mergeGeometries(tDeler.skjerm);
const tGruppe = new Group();
tGruppe.name = 'telefon';
for (const [navn, deler] of Object.entries(tDeler)) {
  if (navn === 'skjerm') continue;
  tGruppe.add(del(navn, deler));
}
const tAspekt = skjermUV(tSkjerm);
const tSkjermMesh = del('skjerm', [tSkjerm], ['position', 'normal', 'uv']);
tSkjermMesh.userData.aspekt = tAspekt;
tGruppe.add(tSkjermMesh);

// ---------- Laptopen: 2 enheter bred, lokket hengslet så det kan åpnes ----------
const laptop = les(join(laptopMappe, 'source', 'Laptop.fbx'));
const base = iVerden(laptop.getObjectByName('Frame'));
const lokkFBX = iVerden(laptop.getObjectByName('Screen'));
// Fremsiden av lokket (normal mot +z) er skjerm der UV-en peker på det hvite skjermfeltet øverst til høyre
// i LaptopScreenTexture.png, og svart ramme ellers. Resten er baksiden og kantene av lokket.
const forside = (i) => flatenormal(lokkFBX, i).z > 0.9;
const iSkjermfeltet = (i) => {
  const uv = uvMidt(lokkFBX, i);
  return uv.x > 0.45 && uv.y > 0.6;
};
const lSkjerm = utvalg(lokkFBX, (i) => forside(i) && iSkjermfeltet(i));
const lRamme = utvalg(lokkFBX, (i) => forside(i) && !iSkjermfeltet(i));
const lLokk = utvalg(lokkFBX, (i) => !forside(i));
const lBoks = new Box3().setFromBufferAttribute(lokkFBX.attributes.position);
// Hengselet: langs x, ved underkanten og midt i tykkelsen på lokket.
const hengsel = new Vector3(0, lBoks.min.y + 0.3, -10.77);
const m = normaliser([base, lSkjerm, lRamme, lLokk], 'x', 2);
hengsel.applyMatrix4(m);
const tilHengsel = new Matrix4().makeTranslation(-hengsel.x, -hengsel.y, -hengsel.z);
for (const g of [lSkjerm, lRamme, lLokk]) g.applyMatrix4(tilHengsel);

const lGruppe = new Group();
lGruppe.name = 'laptop';
lGruppe.add(del('kropp', [base], ['position', 'normal', 'uv'])); // UV-ene peker inn i tastaturmasken
const lokk = new Group();
lokk.name = 'hengsel'; // eget navn: GLTFLoader gir like navn et tillegg (lokk_1)
lokk.position.copy(hengsel);
const lAspekt = skjermUV(lSkjerm);
const lSkjermMesh = del('skjerm', [lSkjerm], ['position', 'normal', 'uv']);
lSkjermMesh.userData.aspekt = lAspekt;
lokk.add(del('lokk', [lLokk]), del('ramme', [lRamme]), lSkjermMesh);
lGruppe.add(lokk);

// ---------- Skriv GLB-filene ----------
for (const [gruppe, fil] of [[tGruppe, 'telefon.glb'], [lGruppe, 'laptop.glb']]) {
  const glb = await new GLTFExporter().parseAsync(gruppe, { binary: true });
  writeFileSync(join(ut, fil), Buffer.from(glb));
  const deler = [];
  gruppe.traverse((o) => o.isMesh && deler.push(`${o.name} ${o.geometry.index.count / 3} tr / ${o.geometry.attributes.position.count} hj`));
  console.log(`${fil}: ${(glb.byteLength / 1024).toFixed(0)} kB – ${deler.join(', ')}`);
}
console.log(`skjermforhold: telefon ${tAspekt}, laptop ${lAspekt}`);

// ---------- Tastaturmasken: LaptopFrameTexture.png nedskalert til 1024 px ----------
// Svart = taster, grå = kropp, hvit = tegn og ventiler. Nettleseren fargelegger den med paletten.
const browser = await chromium.launch();
try {
  const side = await browser.newPage();
  const kilde = readFileSync(join(laptopMappe, 'textures', 'LaptopFrameTexture.png')).toString('base64');
  const png = await side.evaluate(async (data) => {
    const bilde = new Image();
    bilde.src = `data:image/png;base64,${data}`;
    await bilde.decode();
    const lerret = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 });
    const ctx = lerret.getContext('2d');
    ctx.fillStyle = '#808080'; // utenfor øyene: samme grå som kroppen
    ctx.fillRect(0, 0, 1024, 1024);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bilde, 0, 0, 1024, 1024);
    return lerret.toDataURL('image/png').split(',')[1];
  }, kilde);
  writeFileSync(join(ut, 'laptop-taster.png'), Buffer.from(png, 'base64'));
  console.log(`laptop-taster.png: ${(Buffer.byteLength(png, 'base64') / 1024).toFixed(0)} kB`);
} finally {
  await browser.close();
}

import './style.css';

// Skjermbilder fra Oscar kommer senere: vis en plassholder med filnavnet til filen ligger i public/furefjellet/.
// decode() avvises bare når bildet mangler eller er ødelagt – også SVG uten width/height håndteres riktig.
for (const img of document.querySelectorAll<HTMLImageElement>('.skjerm img')) {
  img.decode().catch(() => img.closest('.skjerm')?.classList.add('mangler'));
}

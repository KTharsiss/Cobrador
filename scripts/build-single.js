// Genera dist/cobrador.html: un único archivo con CSS y JS embebidos, para compartir.
// Uso: node scripts/build-single.js
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p.split('?')[0]), 'utf8'); // sin el ?v= de index.html

let html = read('index.html');

html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, href) => {
  // Las fuentes van embebidas para que el archivo único no dependa de otros.
  const css = read(href).replace(/url\("([^"]+\.woff2)"\)/g, (_m, file) =>
    `url("data:font/woff2;base64,${fs.readFileSync(path.join(root, path.dirname(href), file)).toString('base64')}")`);
  return `<style>\n${css}\n</style>`;
});
html = html.replace(/<script src="(js\/[^"]+)"><\/script>/g, (_, src) => {
  const code = read(src).replace(/<\/script/gi, '<\\/script');
  return `<script>\n// ---- ${src} ----\n${code}\n</script>`;
});

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', 'cobrador.html');
fs.writeFileSync(out, html);
console.log(`OK → ${out} (${(fs.statSync(out).size / 1024).toFixed(1)} KB)`);

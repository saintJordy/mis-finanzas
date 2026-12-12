/* Empaquetado de la app:
   1) dist/mis-finanzas.html  → un solo archivo con TODO dentro (se abre con doble clic,
      se puede copiar a un celular por USB o correo y funciona sin internet).
   2) site/                   → carpeta lista para publicar (con manifest y service worker).

   Uso:  node build.js
*/

const fs = require('fs');
const path = require('path');

const RAIZ = __dirname;
const DIST = path.join(RAIZ, 'dist');
const SITE = path.join(RAIZ, 'site');

function leer(ruta) { return fs.readFileSync(path.join(RAIZ, ruta), 'utf8'); }

function copiarCarpeta(origen, destino, filtro) {
  fs.mkdirSync(destino, { recursive: true });
  for (const entrada of fs.readdirSync(origen, { withFileTypes: true })) {
    if (filtro && !filtro(entrada.name)) continue;
    const o = path.join(origen, entrada.name);
    const d = path.join(destino, entrada.name);
    if (entrada.isDirectory()) copiarCarpeta(o, d, filtro);
    else fs.copyFileSync(o, d);
  }
}

const ARCHIVOS_JS = fs.readdirSync(path.join(RAIZ, 'src'))
  .filter(function (n) { return n.endsWith('.js'); })
  .sort();

/* ---------- 1) archivo único autocontenido ---------- */

function construirAutocontenido() {
  let html = leer('index.html');
  const css = leer('app.css');
  const js = ARCHIVOS_JS.map(function (n) {
    return '/* ===== ' + n + ' ===== */\n' + leer(path.join('src', n));
  }).join('\n');

  const icono = fs.readFileSync(path.join(RAIZ, 'iconos', 'icono-192.png')).toString('base64');
  const dataIcono = 'data:image/png;base64,' + icono;

  /* Ojo: se usan funciones de reemplazo para que los "$" del código
     (por ejemplo 'US$') no se confundan con patrones de String.replace. */
  html = html.replace(
    '<link rel="stylesheet" href="app.css">',
    function () { return '<style>\n' + css + '\n</style>'; }
  );

  /* En el archivo único el ícono va incrustado para que no falte nada. */
  html = html.replace(/<link rel="icon"[^>]*>/, function () { return '<link rel="icon" type="image/png" href="' + dataIcono + '">'; });
  html = html.replace(/<link rel="apple-touch-icon"[^>]*>/, function () { return '<link rel="apple-touch-icon" href="' + dataIcono + '">'; });

  /* El manifest no aplica a un archivo suelto: se quita y el service worker
     tampoco se registra (solo funciona cuando se sirve por http/https). */
  html = html.replace(/<link rel="manifest"[^>]*>\s*/, function () { return ''; });

  const scripts = ARCHIVOS_JS.map(function (n) {
    return '<script src="src/' + n + '"></script>';
  }).join('\n');
  if (html.indexOf(scripts) === -1) {
    throw new Error('index.html no tiene los scripts esperados. Revisa la lista de <script src="src/..."> del HTML y la carpeta src/.');
  }
  html = html.replace(scripts, function () {
    return '<script>\n/* Archivo único: no incluye service worker, así que no se registra. */\n' +
      'window.__MF_SIN_SW = true;\n(function () {\n"use strict";\n' + js +
      '\n/* Envoltorio para depurar y para que la app sea controlable desde fuera. */\n' +
      'window.__MF = { get estado() { return ESTADO; }, get vista() { return vistaActual; } };\n' +
      '})();\n</script>';
  });

  if (html.indexOf('<script src="src/') !== -1) {
    throw new Error('El archivo único todavía referencia scripts externos.');
  }

  fs.mkdirSync(DIST, { recursive: true });
  const destino = path.join(DIST, 'mis-finanzas.html');
  fs.writeFileSync(destino, html, 'utf8');
  return { destino: destino, bytes: fs.statSync(destino).size };
}

/* ---------- 2) carpeta publicable ---------- */

function limpiarCarpeta(destino) {
  if (!fs.existsSync(destino)) return;
  for (const entrada of fs.readdirSync(destino, { withFileTypes: true })) {
    const d = path.join(destino, entrada.name);
    try {
      if (entrada.isDirectory()) { limpiarCarpeta(d); fs.rmdirSync(d); }
      else fs.unlinkSync(d);
    } catch (e) { /* archivo en uso: se sobrescribirá igual */ }
  }
}

function construirSitio() {
  limpiarCarpeta(SITE);
  fs.mkdirSync(SITE, { recursive: true });

  fs.copyFileSync(path.join(RAIZ, 'index.html'), path.join(SITE, 'index.html'));
  fs.copyFileSync(path.join(RAIZ, 'app.css'), path.join(SITE, 'app.css'));
  fs.copyFileSync(path.join(RAIZ, 'manifest.webmanifest'), path.join(SITE, 'manifest.webmanifest'));
  fs.copyFileSync(path.join(RAIZ, 'sw.js'), path.join(SITE, 'sw.js'));
  copiarCarpeta(path.join(RAIZ, 'src'), path.join(SITE, 'src'));
  copiarCarpeta(path.join(RAIZ, 'iconos'), path.join(SITE, 'iconos'), function (n) { return n.endsWith('.png'); });

  return SITE;
}

const a = construirAutocontenido();
const s = construirSitio();
console.log('Archivo único: ' + a.destino + '  (' + Math.round(a.bytes / 1024) + ' KB)');
console.log('Sitio listo:   ' + s);

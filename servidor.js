/* =========================================================
   Servidor local de Mis Finanzas.

   Hace dos cosas:
     1) Sirve la app (carpeta site/) para que el celular la abra en la red
        local de la casa (por http://192.168.x.x:puerto).
     2) Recibe lo que el celular manda y lo guarda en un archivo local, y se
        lo entrega a la PC cuando esta lo pide.

   Solo usa lo que ya viene con Node.js: no hay bibliotecas externas, no hay
   internet y nada sale de la red de la casa.
   ========================================================= */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const RAIZ = __dirname;
const SITIO = path.join(RAIZ, 'site');
const CARPETA_DATOS = path.join(RAIZ, 'datos');
const CARPETA_SYNC = path.join(CARPETA_DATOS, 'sincronizacion');
const ARCHIVO_REVISION = path.join(CARPETA_SYNC, '_revision.json');
const TAM_MAX_CUERPO = 16 * 1024 * 1024; /* 16 MB */

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.pdf': 'application/pdf'
};

/* ---------- argumentos ---------- */

function leerPuerto() {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--puerto' && args[i + 1]) return parseInt(args[i + 1], 10);
    if (args[i].indexOf('--puerto=') === 0) return parseInt(args[i].split('=')[1], 10);
  }
  return 8000;
}

const PUERTO = leerPuerto();

/* ---------- dirección de esta PC en la red local ---------- */

function ipLocal() {
  const interfaces = os.networkInterfaces();
  const candidatas = [];
  Object.keys(interfaces).forEach(function (nombre) {
    (interfaces[nombre] || []).forEach(function (info) {
      if (info.family !== 'IPv4' || info.internal) return;
      candidatas.push({ nombre: nombre, ip: info.address });
    });
  });
  /* Se prefiere la red de la casa (192.168.x.x o 10.x.x.x). */
  const casa = candidatas.find(function (c) { return /^192\.168\.|^10\./.test(c.ip); });
  return (casa || candidatas[0] || { ip: '', nombre: '' });
}

const LOCAL = ipLocal();

/* ---------- datos que llegan del celular ---------- */

function asegurarCarpetas() {
  if (!fs.existsSync(CARPETA_SYNC)) fs.mkdirSync(CARPETA_SYNC, { recursive: true });
}

function leerRevision() {
  try {
    const t = fs.readFileSync(ARCHIVO_REVISION, 'utf8');
    const n = parseInt(t, 10);
    return isFinite(n) ? n : 0;
  } catch (e) { return 0; }
}

function guardarRevision(n) {
  asegurarCarpetas();
  fs.writeFileSync(ARCHIVO_REVISION, String(n), 'utf8');
}

function idLimpio(id) {
  return String(id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60) || 'equipo';
}

function archivoEquipo(id) {
  return path.join(CARPETA_SYNC, idLimpio(id) + '.json');
}

function guardarEquipo(id, nombre, datos) {
  asegurarCarpetas();
  const revision = leerRevision() + 1;
  const registro = {
    id: idLimpio(id),
    nombre: String(nombre || 'Celular').slice(0, 40),
    recibido: new Date().toISOString(),
    revision: revision,
    datos: datos
  };
  const destino = archivoEquipo(id);
  const temporal = destino + '.tmp';
  fs.writeFileSync(temporal, JSON.stringify(registro), 'utf8');
  fs.renameSync(temporal, destino);
  guardarRevision(revision);
  return registro;
}

function leerEquipos() {
  let nombres = [];
  try { nombres = fs.readdirSync(CARPETA_SYNC); } catch (e) { return []; }
  const lista = [];
  nombres.forEach(function (n) {
    if (!n.endsWith('.json') || n.charAt(0) === '_') return;
    try {
      const registro = JSON.parse(fs.readFileSync(path.join(CARPETA_SYNC, n), 'utf8'));
      if (registro && registro.id && registro.datos) lista.push(registro);
    } catch (e) { /* archivo dañado: se ignora */ }
  });
  return lista;
}

/* ---------- respuestas ---------- */

function cabecerasComunes(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');
}

function responderJSON(res, objeto, codigo) {
  const texto = JSON.stringify(objeto);
  cabecerasComunes(res);
  res.writeHead(codigo || 200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(texto);
}

function servirArchivo(res, ruta) {
  fs.stat(ruta, function (err, datos) {
    if (err || !datos.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('No se encontró el archivo.');
      return;
    }
    const tipo = TIPOS[path.extname(ruta).toLowerCase()] || 'application/octet-stream';
    cabecerasComunes(res);
    res.writeHead(200, { 'Content-Type': tipo });
    fs.createReadStream(ruta).pipe(res);
  });
}

/* ---------- petición principal ---------- */

const servidor = http.createServer(function (peticion, respuesta) {
  const partes = urlParse(peticion.url);

  if (peticion.method === 'OPTIONS') {
    cabecerasComunes(respuesta);
    respuesta.writeHead(204);
    respuesta.end();
    return;
  }

  if (partes.ruta === '/api/sync/ping') {
    responderJSON(respuesta, {
      ok: true,
      app: 'Mis Finanzas',
      hora: new Date().toISOString(),
      direccion: LOCAL.ip ? 'http://' + LOCAL.ip + ':' + PUERTO : ('http://localhost:' + PUERTO),
      equipos: leerEquipos().length
    });
    return;
  }

  if (partes.ruta === '/api/sync/estado') {
    if (peticion.method === 'POST') {
      let cuerpo = '';
      let recibido = 0;
      peticion.on('data', function (trozo) {
        recibido += trozo.length;
        if (recibido > TAM_MAX_CUERPO) { peticion.destroy(); return; }
        cuerpo += trozo;
      });
      peticion.on('end', function () {
        let paquete = null;
        try { paquete = JSON.parse(cuerpo); } catch (e) { paquete = null; }
        if (!paquete || !paquete.datos || !Array.isArray(paquete.datos.movimientos)) {
          responderJSON(respuesta, { ok: false, error: 'datos no válidos' }, 400);
          return;
        }
        const equipo = paquete.equipo || {};
        const registro = guardarEquipo(equipo.id, equipo.nombre, paquete.datos);
        responderJSON(respuesta, {
          ok: true,
          revision: registro.revision,
          recibido: registro.recibido,
          equipos: leerEquipos().length
        });
      });
      return;
    }

    if (peticion.method === 'GET') {
      const revision = leerRevision();
      const desde = parseInt(partes.query.desde || '0', 10);
      /* Solo se omite el envío si la revisión es exactamente la misma:
         si el servidor se reinició o se borraron los datos, se manda todo. */
      if (isFinite(desde) && desde === revision && revision > 0) {
        responderJSON(respuesta, { ok: true, revision: revision, equipos: [] });
        return;
      }
      const equipos = leerEquipos().map(function (e) {
        return {
          id: e.id,
          nombre: e.nombre,
          recibido: e.recibido,
          revision: e.revision,
          datos: e.datos
        };
      });
      responderJSON(respuesta, { ok: true, revision: revision, equipos: equipos });
      return;
    }
  }

  /* ---- archivos de la app ---- */
  let ruta = decodeURIComponent(partes.ruta);
  if (ruta === '/' || ruta === '') ruta = '/index.html';
  const destino = path.normalize(path.join(SITIO, ruta));
  if (destino.indexOf(SITIO) !== 0) {
    respuesta.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    respuesta.end('No permitido.');
    return;
  }
  servirArchivo(respuesta, destino);
});

/* Descompone la dirección de la petición sin depender de nada externo. */
function urlParse(cruda) {
  const i = (cruda || '/').indexOf('?');
  const ruta = i >= 0 ? cruda.slice(0, i) : (cruda || '/');
  const query = {};
  if (i >= 0) {
    cruda.slice(i + 1).split('&').forEach(function (par) {
      if (!par) return;
      const p = par.split('=');
      query[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
    });
  }
  return { ruta: ruta, query: query };
}

/* ---------- arranque ---------- */

asegurarCarpetas();

servidor.on('error', function (err) {
  if (err && err.code === 'EADDRINUSE') {
    console.error('\n  El puerto ' + PUERTO + ' ya está ocupado por otro programa.');
    console.error('  Cierra el programa que lo está usando o ejecuta el lanzador otra vez.\n');
  } else {
    console.error('\n  No se pudo iniciar el servidor: ' + (err && err.message) + '\n');
  }
  process.exit(1);
});

servidor.listen(PUERTO, function () {
  console.log('');
  console.log('  Mis Finanzas se está abriendo en el navegador...');
  console.log('');
  console.log('  En ESTA PC:');
  console.log('    http://localhost:' + PUERTO);
  console.log('');
  console.log('  En el CELULAR (misma red wifi):');
  if (LOCAL.ip) {
    console.log('    http://' + LOCAL.ip + ':' + PUERTO);
    console.log('    (red: ' + LOCAL.nombre + ')');
  } else {
    console.log('    http://IP-DEL-PC:' + PUERTO + '   (ejecuta ipconfig y busca "Direccion IPv4")');
  }
  console.log('');
  console.log('  Sincronizacion lista: el celular puede mandar sus datos a esta PC.');
  console.log('  Lo que llega se guarda en: datos\\sincronizacion');
  console.log('');
  console.log('  Cierra esta ventana para detener el servidor.');
  console.log('');
});

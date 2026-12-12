/* Utilidades generales: formato de dinero, fechas, DOM y descarga de archivos. */

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

function $(sel, raiz) { return (raiz || document).querySelector(sel); }
function $$(sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); }

function uid(pre) {
  return (pre || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function pad2(n) { return String(n).padStart(2, '0'); }

function hoyISO() {
  const d = new Date();
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

function aISO(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

function deISO(iso) {
  const p = String(iso || '').split('-').map(Number);
  return new Date(p[0], (p[1] || 1) - 1, p[2] || 1);
}

function mesISO(iso) { return String(iso || '').slice(0, 7); }

function mesActualISO() { return hoyISO().slice(0, 7); }

function desplazarMes(mesISOtxt, n) {
  const p = String(mesISOtxt).split('-').map(Number);
  const d = new Date(p[0], p[1] - 1 + n, 1);
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
}

function sumarMeses(iso, n) {
  const d = deISO(iso);
  const dia = d.getDate();
  const nd = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const ultimo = new Date(nd.getFullYear(), nd.getMonth() + 1, 0).getDate();
  nd.setDate(Math.min(dia, ultimo));
  return aISO(nd);
}

function fechaCorta(iso) {
  if (!iso) return '—';
  const d = deISO(iso);
  return d.getDate() + ' ' + MESES_CORTOS[d.getMonth()] + ' ' + d.getFullYear();
}

function fechaLarga(iso) {
  if (!iso) return '—';
  const d = deISO(iso);
  return d.getDate() + ' de ' + MESES_LARGOS[d.getMonth()] + ' de ' + d.getFullYear();
}

function nombreMes(mesISOtxt) {
  const p = String(mesISOtxt).split('-').map(Number);
  return MESES_LARGOS[(p[1] || 1) - 1] + ' ' + p[0];
}

function numero(n, dec) {
  const d = dec == null ? 2 : dec;
  const v = isFinite(n) ? n : 0;
  const neg = v < 0;
  const partes = Math.abs(v).toFixed(d).split('.');
  partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-' : '') + partes[0] + (partes[1] ? '.' + partes[1] : '');
}

function simboloMoneda(cod) {
  const m = { COP: '$', USD: 'US$', EUR: '€', MXN: '$', ARS: '$', CLP: '$' };
  return m[cod] || cod + ' ';
}

function dinero(n, cod, dec) {
  return simboloMoneda(cod) + ' ' + numero(n, dec == null ? 2 : dec);
}

function redondear2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }

function pct(n) { return numero(n, 0) + '%'; }

function descargarArchivo(nombre, contenido, mime) {
  const blob = new Blob([contenido], { type: mime || 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1500);
}

function csvCampo(v) {
  const s = String(v == null ? '' : v);
  return '"' + s.replace(/"/g, '""') + '"';
}

function slugFecha() { return hoyISO().replace(/-/g, ''); }

/* Almacenamiento: usa localStorage cuando el navegador lo permite.
   Si el archivo se abrió como archivo local y el navegador lo bloquea,
   la app sigue funcionando en memoria (y avisa que use la copia .json). */
const ALMACEN = (function () {
  try {
    const prueba = '__prueba_mf__';
    localStorage.setItem(prueba, '1');
    localStorage.removeItem(prueba);
    return {
      ok: true,
      getItem: function (k) { return localStorage.getItem(k); },
      setItem: function (k, v) { localStorage.setItem(k, v); },
      removeItem: function (k) { localStorage.removeItem(k); }
    };
  } catch (e) {
    const memoria = {};
    return {
      ok: false,
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(memoria, k) ? memoria[k] : null; },
      setItem: function (k, v) { memoria[k] = String(v); },
      removeItem: function (k) { delete memoria[k]; }
    };
  }
})();

/* Redondeo "a la banca": evita que la suma de partes difiera del total. */
function repartir(total, n) {
  const base = Math.floor((total / n) * 100) / 100;
  const resto = redondear2(total - base * n);
  const partes = [];
  for (let i = 0; i < n; i++) partes.push(base);
  if (resto !== 0) partes[n - 1] = redondear2(partes[n - 1] + resto);
  return partes;
}

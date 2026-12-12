/* Arranque de la app: navegación entre pestañas, modo celular/PC, botones y
   registro del service worker. */

const VISTAS = [
  { id: 'resumen', etiqueta: 'Resumen', icono: '🏠', render: renderResumen },
  { id: 'movimientos', etiqueta: 'Movimientos', icono: '💸', render: renderMovimientos },
  { id: 'deudas', etiqueta: 'Deudas', icono: '💳', render: renderDeudas },
  { id: 'reportes', etiqueta: 'Reportes', icono: '📄', render: renderReportes },
  { id: 'extras', etiqueta: 'Extras', icono: '⚙️', render: renderExtras },
  { id: 'ajustes', etiqueta: 'Ajustes', icono: '🔧', render: renderAjustes }
];

/* Vista de captura: se usa sola en pantallas angostas (celular). */
const VISTA_CAPTURA = { id: 'captura', etiqueta: 'Capturar', icono: '💸', render: renderCaptura };

let vistaActual = 'resumen';
let vistaPreferidaPC = 'resumen';
let modoMovilAnterior = null;

/* ---------- modo celular / PC ---------- */

/* "auto" decide por el ancho de la pantalla; "movil" y "pc" lo fuerzan
   desde Ajustes (útil cuando el celular tiene la pantalla grande o al revés). */
function esModoMovil() {
  const modo = (ESTADO && ESTADO.ajustes && ESTADO.ajustes.modo) || 'auto';
  if (modo === 'movil') return true;
  if (modo === 'pc') return false;
  return window.innerWidth <= 700;
}

/* 'auto' | 'movil' | 'pc' */
function modoActual() {
  return (ESTADO && ESTADO.ajustes && ESTADO.ajustes.modo) || 'auto';
}

function irA(vista) {
  if (esModoMovil()) {
    /* En el celular solo existe la pantalla de captura. */
    if (vista !== 'captura') { sincroAbrirAjustesCelular(); return; }
  } else if (vista === 'captura') {
    vista = vistaPreferidaPC;
  }
  vistaActual = vista;
  if (vista !== 'captura') vistaPreferidaPC = vista;
  try { ALMACEN.setItem('finanzas_vista', vista); } catch (e) { /* sin almacenamiento */ }
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function render() {
  const movil = esModoMovil();
  document.body.classList.toggle('modo-movil', movil);

  if (movil) {
    vistaActual = 'captura';
  } else if (vistaActual === 'captura') {
    vistaActual = vistaPreferidaPC;
  }

  const lista = movil ? [VISTA_CAPTURA] : VISTAS;

  /* Todas las secciones quedan ocultas y se muestra solo la que toca. */
  VISTAS.forEach(function (v) {
    const seccion = $('#vista-' + v.id);
    if (seccion) seccion.classList.add('oculto');
  });
  const seccionCaptura = $('#vista-captura');
  if (seccionCaptura) seccionCaptura.classList.add('oculto');

  lista.forEach(function (v) {
    const seccion = $('#vista-' + v.id);
    if (seccion) seccion.classList.toggle('oculto', v.id !== vistaActual);
  });

  const actual = lista.find(function (v) { return v.id === vistaActual; });
  if (actual) actual.render();

  $$('[data-vista]').forEach(function (b) {
    b.classList.toggle('activo', b.getAttribute('data-vista') === vistaActual);
  });

  const fab = $('#fab');
  if (fab) fab.setAttribute('data-accion', vistaActual === 'deudas' ? 'deuda' : 'movimiento');

  actualizarChipSincro();
}

function construirNavegacion() {
  const nav = $('#nav-inferior');
  const escritorio = $('#nav-pestanas');
  const iconos = {
    resumen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
    movimientos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h13"/><path d="M4 12h9"/><path d="M4 17h6"/><path d="m17 9 4 3-4 3z"/></svg>',
    deudas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20"/></svg>',
    reportes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>',
    extras: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 8 19.4a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V2a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H22a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/></svg>',
    ajustes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M4 6h16M4 12h16M4 18h16"/></svg>'
  };

  nav.innerHTML = VISTAS.slice(0, 5).map(function (v) {
    return '<button type="button" data-vista="' + v.id + '">' + iconos[v.id] + '<span>' + v.etiqueta + '</span></button>';
  }).join('');

  escritorio.innerHTML = VISTAS.map(function (v) {
    return '<button type="button" data-vista="' + v.id + '">' + v.etiqueta + '</button>';
  }).join('');

  $$('[data-vista]').forEach(function (b) {
    b.addEventListener('click', function () { irA(b.getAttribute('data-vista')); });
  });
}

function registrarServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  /* El archivo único no incluye sw.js ni manifest: no se registra (evita el 404). */
  if (window.__MF_SIN_SW === true) return;
  if (!document.querySelector('link[rel="manifest"]')) return;
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return; /* abierto como archivo local */

  /* Cuando entra una version nueva del service worker, se recarga la pagina
     una sola vez para que el usuario vea el codigo actualizado y no el de la
     copia guardada (la que mostraba la moneda anterior cuando se cambio a COP). */
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    var ya = false;
    try { ya = sessionStorage.getItem('mf_sw_recargado') === '1'; } catch (e) { ya = false; }
    if (ya) return;
    try { sessionStorage.setItem('mf_sw_recargado', '1'); sessionStorage.setItem('mf_recarga_sw', '1'); } catch (e) { /* sin almacenamiento */ }
    location.reload();
  });

  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
    .then(function (reg) { reg.update(); })
    .catch(function (e) { console.warn('No se pudo registrar el service worker:', e); });
}

function iniciar() {
  cargarEstado();
  generarRecurrentes();

  try {
    const guardada = ALMACEN.getItem('finanzas_vista');
    if (guardada && VISTAS.some(function (v) { return v.id === guardada; })) vistaPreferidaPC = guardada;
  } catch (e) { /* sin almacenamiento */ }
  vistaActual = vistaPreferidaPC;

  if (!ALMACEN.ok) {
    const aviso = document.createElement('div');
    aviso.className = 'seccion aviso-caja mal';
    aviso.innerHTML = '<b>Atención:</b> este navegador no permite guardar los datos cuando la app se abre como archivo local. ' +
      'La app funciona, pero al cerrar se perderá lo que escribas. Ábrela desde el enlace publicado (o instálala) y usa ' +
      '<b>«Exportar copia de seguridad»</b> para llevar tus datos a otro dispositivo.';
    const envoltura = $('.envoltura');
    if (envoltura && envoltura.firstChild) envoltura.insertBefore(aviso, envoltura.firstChild);
  }

  construirNavegacion();
  render();
  modoMovilAnterior = esModoMovil();

  /* Si hay clave interna, la app abre bloqueada hasta escribirla.
     Excepción: la recarga automática que hace el service worker cuando entra
     una versión nueva (no vuelve a pedir la clave en ese caso). */
  let recargaDelSw = false;
  try { recargaDelSw = sessionStorage.getItem('mf_recarga_sw') === '1'; sessionStorage.removeItem('mf_recarga_sw'); } catch (e) { recargaDelSw = false; }
  if (!recargaDelSw) bloquearSiHayClave();

  const fab = $('#fab');
  fab.addEventListener('click', function () {
    if (fab.getAttribute('data-accion') === 'deuda') abrirFormDeuda();
    else abrirFormMovimiento();
  });

  $('#btn-ajustes-cabecera').addEventListener('click', function () {
    if (esModoMovil()) sincroAbrirAjustesCelular();
    else irA('ajustes');
  });

  /* Si el ancho de la pantalla cambia (por ejemplo, se gira el celular),
     se rehace la interfaz para el modo que corresponde. */
  let reloj = null;
  window.addEventListener('resize', function () {
    if (reloj) clearTimeout(reloj);
    reloj = setTimeout(function () {
      if (esModoMovil() !== modoMovilAnterior) {
        modoMovilAnterior = esModoMovil();
        render();
      }
    }, 200);
  });

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    eventoInstalacion = e;
    const b = $('#btn-instalar-cabecera');
    if (b) b.classList.remove('oculto');
  });

  window.addEventListener('appinstalled', function () {
    eventoInstalacion = null;
    const b = $('#btn-instalar-cabecera');
    if (b) b.classList.add('oculto');
    toast('App instalada', 'ok');
  });

  registrarServiceWorker();
  sincroIniciar();
}

document.addEventListener('DOMContentLoaded', iniciar);

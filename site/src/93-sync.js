/* =========================================================
   Sincronización por red local (wifi).

   - El celular manda lo que registra a la PC de la casa (por HTTP, solo
     dentro de la red local: no se usa internet ni ningún servicio de afuera).
   - La PC consulta periódicamente lo que llegó y lo aplica en su propio
     almacenamiento local.
   - Si algo falla no se pierde nada: el celular conserva sus datos y la PC
     guarda una copia local antes de aplicar lo que recibe.
   ========================================================= */

const CLAVE_DISPOSITIVO = 'finanzas_dispositivo';
const CLAVE_PC = 'finanzas_pc';
const CLAVE_SYNC = 'finanzas_sync';
const CLAVE_RESPALDO = 'finanzas_respaldo_sincronizacion';

const sincro = {
  direccion: '',        /* 'http://192.168.1.2:8000' */
  origen: '',           /* 'automatico' | 'manual' */
  ultimoEnvio: null,
  ultimoIntento: null,
  ultimoError: '',      /* '' | 'conexion' | 'tiempo' */
  envios: 0,
  recibidos: 0,
  ultimaRecepcion: null,
  revision: 0,
  huella: '',           /* para saber si hay algo nuevo que enviar */
  conectado: false
};

let temporizadorEnvio = null;      /* envío programado (2,5 s después de guardar) */
let temporizadorIntervalo = null;   /* revisión periódica */
let temporizadorRecepcion = null;   /* revisión periódica en la PC */

/* ---------- datos del equipo ---------- */

function sincroDispositivo() {
  let d = null;
  try { d = JSON.parse(ALMACEN.getItem(CLAVE_DISPOSITIVO) || 'null'); } catch (e) { d = null; }
  if (!d || !d.id) {
    d = { id: uid('eq'), nombre: esModoMovil() ? 'Celular' : 'PC', creado: ahoraISO() };
    try { ALMACEN.setItem(CLAVE_DISPOSITIVO, JSON.stringify(d)); } catch (e) { /* sin espacio */ }
  }
  return d;
}

function sincroRenombrarEquipo(nombre) {
  const d = sincroDispositivo();
  const limpio = String(nombre || '').trim();
  if (limpio && limpio !== d.nombre) {
    d.nombre = limpio;
    try { ALMACEN.setItem(CLAVE_DISPOSITIVO, JSON.stringify(d)); } catch (e) { /* sin espacio */ }
  }
  return d;
}

function sincroCargar() {
  try {
    const s = JSON.parse(ALMACEN.getItem(CLAVE_SYNC) || 'null');
    if (s) Object.assign(sincro, s);
  } catch (e) { /* sin datos guardados */ }
  try { sincro.direccion = ALMACEN.getItem(CLAVE_PC) || sincro.direccion || ''; } catch (e) { /* sin espacio */ }
}

function sincroGuardar() {
  try {
    ALMACEN.setItem(CLAVE_SYNC, JSON.stringify(sincro));
    ALMACEN.setItem(CLAVE_PC, sincro.direccion || '');
  } catch (e) { /* sin espacio */ }
}

/* ---------- dirección de la PC ---------- */

/* Dirección desde donde se está usando la app. Solo sirve si la app se abrió
   por http (la PC que la sirve). Con el archivo local no hay ninguna. */
function sincroBaseLocal() {
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return '';
  const base = location.origin;
  if (!base || base === 'null' || base.indexOf('://file') === 0) return '';
  return base;
}

/* Acepta '192.168.1.2', '192.168.1.2:8000' o 'http://192.168.1.2:8000'. */
function sincroNormalizar(txt) {
  let t = String(txt || '').trim();
  if (!t) return '';
  if (!/^https?:\/\//i.test(t)) t = 'http://' + t;
  t = t.replace(/\/+$/, '');
  const m = t.match(/^(https?:\/\/[^/:]+)(?::(\d+))?(\/.*)?$/i);
  if (m && !m[2]) t = t.replace(/^(https?:\/\/[^/]+)/i, '$1:8000');
  return t;
}

/* Si la app se abrió desde la PC (http://192.168...:8000) ya se sabe cuál es.
   No se pisa una dirección que el usuario haya escrito a mano. */
function sincroDetectarPC() {
  if (sincro.direccion && sincro.origen === 'manual') return;
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
  const host = String(location.hostname || '');
  if (!host) return;
  /* Solo se detectan direcciones de la red local (la PC de la casa).
     El origen interno del APK (appassets.androidplatform.net) no cuenta. */
  if (!sincroEsIpLocal(host)) return;
  if (!location.origin || location.origin === 'null') return;
  sincro.direccion = location.origin;
  sincro.origen = 'automatico';
}

/* ¿Es una dirección de la red local? (la PC de la casa) */
function sincroEsIpLocal(host) {
  const h = String(host || '').toLowerCase();
  if (h === 'localhost' || h === '127.0.0.1' || h === '::1') return false;
  if (h.endsWith('.local')) return true;
  if (/^192\.168\./.test(h)) return true;
  if (/^10\./.test(h)) return true;
  if (/^172\.(1[6-9]|2[0-9]|3[01])\./.test(h)) return true;
  return false;
}

/* ---------- estado que viaja ---------- */

function sincroHuella(datos) {
  const s = JSON.stringify(datos);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) & 0x7fffffff;
  return s.length + '-' + h;
}

/* Lo que se manda a la PC. Las fotos del comprobante no viajan por la red:
   se quedan en el celular (para verlas en la PC se lleva la copia .json). */
function sincroPaquete() {
  const datos = JSON.parse(JSON.stringify(ESTADO));
  (datos.movimientos || []).forEach(function (m) { m.comprobante = null; });
  const d = sincroDispositivo();
  return {
    app: 'Mis Finanzas',
    version: VERSION_DATOS,
    equipo: { id: d.id, nombre: d.nombre },
    enviado: ahoraISO(),
    datos: datos
  };
}

/* ---------- envío (celular → PC) ---------- */

function sincroEnviar(forzar, alTerminar) {
  if (!sincro.direccion) {
    if (alTerminar) alTerminar({ ok: false, motivo: 'sin-direccion' });
    return;
  }
  if (!/^https?:\/\//i.test(sincro.direccion)) {
    if (alTerminar) alTerminar({ ok: false, motivo: 'conexion' });
    return;
  }

  const paquete = sincroPaquete();
  const huella = sincroHuella(paquete.datos);
  if (!forzar && huella === sincro.huella) {
    if (alTerminar) alTerminar({ ok: true, motivo: 'sin-cambios' });
    return;
  }

  const control = (typeof AbortController !== 'undefined') ? new AbortController() : null;
  const reloj = control ? setTimeout(function () { control.abort(); }, 9000) : null;
  const opciones = { method: 'POST', body: JSON.stringify(paquete), cache: 'no-store' };
  if (control) opciones.signal = control.signal;

  sincro.ultimoIntento = ahoraISO();
  sincro.ultimoError = '';

  fetch(sincro.direccion + '/api/sync/estado', opciones)
    .then(function (r) {
      return r.text().then(function (texto) { return { ok: r.ok, texto: texto }; });
    })
    .then(function (r) {
      if (reloj) clearTimeout(reloj);
      if (!r.ok) throw new Error('sin confirmacion');
      let info = null;
      try { info = JSON.parse(r.texto); } catch (e) { info = null; }
      if (!info || info.ok !== true) throw new Error('sin confirmacion');
      sincro.huella = huella;
      sincro.ultimoEnvio = ahoraISO();
      sincro.envios++;
      sincro.conectado = true;
      sincroGuardar();
      if (alTerminar) alTerminar({ ok: true, motivo: 'enviado', info: info });
    })
    .catch(function (err) {
      if (reloj) clearTimeout(reloj);
      sincro.conectado = false;
      sincro.ultimoError = (err && err.name === 'AbortError') ? 'tiempo' : 'conexion';
      sincroGuardar();
      if (alTerminar) alTerminar({ ok: false, motivo: sincro.ultimoError });
    });
}

/* ---------- recepción (PC) ---------- */

/* Aviso grande que se ve en la PC mientras llegan y se aplican los datos.
   Se cierra solo y no tapa el uso de la app. */
let avisoSincroToken = 0;
let avisoSincroReloj = null;
let avisoSincroUltimoError = 0;

function mostrarAvisoSincro(texto, tipo, duracion) {
  const el = $('#aviso-sincro');
  if (!el) return;
  avisoSincroToken++;
  const token = avisoSincroToken;
  if (avisoSincroReloj) clearTimeout(avisoSincroReloj);
  el.textContent = texto;
  el.className = 'aviso-sincro ' + (tipo || '');
  el.classList.remove('oculto');
  if (duracion) {
    avisoSincroReloj = setTimeout(function () {
      if (token !== avisoSincroToken) return;
      el.classList.add('oculto');
    }, duracion);
  }
}

function ocultarAvisoSincro() {
  const el = $('#aviso-sincro');
  if (el) el.classList.add('oculto');
}

function sincroRecibir() {
  const base = sincroBaseLocal();
  if (!base) return;

  fetch(base + '/api/sync/estado?desde=' + sincro.revision, { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (info) {
      if (!info || info.ok !== true) return;
      if (info.revision) sincro.revision = info.revision;

      const mio = sincroDispositivo().id;
      const equipos = (info.equipos || []).filter(function (eq) { return eq.datos && eq.id !== mio; });
      if (!equipos.length) return;

      /* Hay algo del celular: se avisa que se está actualizando. */
      mostrarAvisoSincro('⏳ Actualizando…', 'cargando');
      const desde = Date.now();

      let total = 0;
      let nombres = [];
      let fallos = 0;
      equipos.forEach(function (eq) {
        const res = sincroAplicar(eq.datos, eq.nombre);
        if (res.error) fallos++;
        total += res.nuevos + res.actualizados;
        if (res.nuevos || res.actualizados) nombres.push(eq.nombre || 'el celular');
      });

      /* El aviso de "actualizando" se deja visible un momento, para que se vea. */
      const esperar = Math.max(0, 2500 - (Date.now() - desde));
      setTimeout(function () {
        if (fallos) {
          mostrarAvisoSincro('⚠️ Llegaron datos del celular pero no se pudieron guardar. Lo que ya tenías sigue intacto: exporta una copia de seguridad y vuelve a intentarlo. Los datos del celular no se han perdido.', 'mal', 12000);
          return;
        }
        if (total > 0) {
          mostrarAvisoSincro('✅ Actualización completada: llegaron ' + total + ' movimiento(s) de ' + nombres.join(', '), 'ok', 6000);
          toast('Actualización completada: ' + total + ' movimiento(s) nuevo(s) del celular', 'ok');
        } else {
          mostrarAvisoSincro('✅ Ya estaba al día', 'ok', 4000);
        }
        actualizarChipSincro();
      }, esperar);
      actualizarChipSincro();
    })
    .catch(function () {
      /* Si la PC no logra revisar, se avisa una vez cada tanto para no molestar. */
      const ahora = Date.now();
      if (ahora - avisoSincroUltimoError < 120000) return;
      avisoSincroUltimoError = ahora;
      mostrarAvisoSincro('⚠️ No se pudo revisar si el celular trajo datos. Los datos del celular no se han perdido: siguen guardados en el celular.', 'mal', 10000);
    });
}

/* Aplica lo que llegó del celular: agrega lo que falta y actualiza lo que
   es más nuevo. Nunca borra nada de la PC y nunca pisa una foto de comprobante. */
function sincroAplicar(datos, nombreEquipo) {
  if (!datos || !Array.isArray(datos.movimientos)) return { nuevos: 0, actualizados: 0 };

  /* Copia local antes de tocar nada: si algo sale mal se puede volver atrás. */
  try {
    ALMACEN.setItem(CLAVE_RESPALDO, JSON.stringify({
      fecha: ahoraISO(), equipo: nombreEquipo || '', datos: ESTADO
    }));
  } catch (e) { /* sin espacio: se sigue igual */ }

  if (datos.version && datos.version > VERSION_DATOS) {
    toast('El celular tiene una versión más nueva de la app. Actualiza la app en el celular para que todo quede igual.', 'mal');
  }

  const res = { nuevos: 0, actualizados: 0 };
  const porId = {};
  ESTADO.movimientos.forEach(function (m) { porId[m.id] = m; });

  (datos.movimientos || []).forEach(function (nuevo) {
    if (!nuevo || !nuevo.id) return;
    const actual = porId[nuevo.id];
    if (!actual) {
      const copia = JSON.parse(JSON.stringify(nuevo));
      copia.comprobante = null;
      ESTADO.movimientos.push(copia);
      porId[nuevo.id] = copia;
      res.nuevos++;
    } else {
      const fa = actual.modificado || actual.creado || '';
      const fb = nuevo.modificado || nuevo.creado || '';
      if (fb > fa) {
        const foto = actual.comprobante || null;
        Object.assign(actual, nuevo);
        if (!actual.comprobante) actual.comprobante = foto;
        res.actualizados++;
      }
    }
  });

  /* Categorías y cuentas que todavía no existen en la PC. */
  ['categorias', 'cuentas'].forEach(function (lista) {
    const ids = {};
    (ESTADO[lista] || []).forEach(function (x) { if (x && x.id) ids[x.id] = true; });
    (datos[lista] || []).forEach(function (x) {
      if (!x || !x.id || ids[x.id]) return;
      ESTADO[lista].push(JSON.parse(JSON.stringify(x)));
      ids[x.id] = true;
    });
  });

  if (!guardarEstado()) {
    toast('Hay datos más nuevos del celular que no se pudieron guardar. Lo que ya tenías sigue intacto: exporta una copia de seguridad y vuelve a intentarlo. Los datos del celular no se han perdido.', 'mal', 9000);
    mostrarAvisoSincro('⚠️ Llegaron datos del celular pero no se pudieron guardar. Lo que ya tenías sigue intacto: exporta una copia de seguridad y vuelve a intentarlo. Los datos del celular no se han perdido.', 'mal', 12000);
    res.error = true;
    return res;
  }

  if (res.nuevos || res.actualizados) {
    sincro.recibidos += res.nuevos + res.actualizados;
    sincro.ultimaRecepcion = ahoraISO();
    sincroGuardar();
    render();
  }
  return res;
}

/* ---------- textos para el usuario ---------- */

function sincroHaceCuanto(iso) {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (!t) return '';
  const seg = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (seg < 60) return 'hace un momento';
  if (seg < 3600) return 'hace ' + Math.floor(seg / 60) + ' min';
  if (seg < 86400) return 'hace ' + Math.floor(seg / 3600) + ' h';
  return 'hace ' + Math.floor(seg / 86400) + ' día(s)';
}

/* Estado que se ve en la pantalla de captura del celular. */
function sincroResumenCelular() {
  if (!sincro.direccion) {
    return {
      texto: 'Todavía no se encontró la PC',
      detalle: 'Toca "Actualizar la PC" y escribe la dirección que aparece en la ventana de Mis Finanzas de la PC.',
      clase: 'aviso'
    };
  }
  if (sincro.ultimoError === 'tiempo') {
    return {
      texto: 'La PC no respondió',
      detalle: 'Revisa que el celular y la PC estén en el mismo wifi y que en la PC esté abierto Mis Finanzas. Tus datos siguen guardados aquí.',
      clase: 'mal'
    };
  }
  if (sincro.ultimoError) {
    return {
      texto: 'No se pudo actualizar la PC',
      detalle: 'Revisa que estén en el mismo wifi y que en la PC esté abierto Mis Finanzas. Nada se perdió: sigue guardado en el celular.',
      clase: 'mal'
    };
  }
  if (sincro.ultimoEnvio) {
    return {
      texto: 'PC al día · ' + sincroHaceCuanto(sincro.ultimoEnvio),
      detalle: 'Lo que registras aquí se manda solo a la PC cuando están en el mismo wifi.',
      clase: 'ok'
    };
  }
  return {
    texto: 'PC lista para actualizar',
    detalle: 'Toca "Actualizar la PC" para mandar lo que registraste.',
    clase: 'pri'
  };
}

/* Estado que se ve en la cabecera de la PC. */
function sincroResumenPC() {
  if (!sincroBaseLocal()) {
    return { texto: 'Sin conexión con el celular', clase: 'aviso' };
  }
  if (sincro.ultimaRecepcion) {
    return { texto: 'Celular: ' + sincroHaceCuanto(sincro.ultimaRecepcion), clase: 'ok' };
  }
  return { texto: 'Esperando al celular', clase: '' };
}

function actualizarChipSincro() {
  const chip = $('#sync-chip');
  if (!chip) return;
  if (esModoMovil()) { chip.classList.add('oculto'); return; }
  const info = sincroResumenPC();
  chip.textContent = '📡 ' + info.texto;
  chip.className = 'chip ' + info.clase;
}

/* ---------- botón "Actualizar la PC" ---------- */

function sincroActualizarPC() {
  if (!sincro.direccion) {
    sincroPedirDireccion();
    return;
  }
  const boton = $('#btn-actualizar-pc');
  if (boton) {
    boton.disabled = true;
    boton.textContent = '⏳ Actualizando la PC…';
  }
  sincroEnviar(true, function (res) {
    if (boton) {
      boton.disabled = false;
      boton.textContent = '📡 Actualizar la PC';
    }
    if (res.ok) {
      toast('Listo: la PC ya tiene lo que registraste.', 'ok');
    } else if (res.motivo === 'tiempo') {
      toast('La PC no respondió a tiempo. Revisa que el celular y la PC estén en el mismo wifi y que en la PC esté abierto Mis Finanzas. Todo sigue guardado en el celular.', 'mal', 7000);
    } else {
      toast('No se pudo actualizar la PC. Revisa que estén en el mismo wifi y que en la PC esté abierto Mis Finanzas. Nada se perdió: sigue guardado en el celular.', 'mal', 7000);
    }
    render();
  });
}

/* Ventana para escribir la dirección de la PC (solo hace falta si no se detectó sola). */
function sincroPedirDireccion() {
  abrirModal({
    titulo: 'Conectar con tu PC',
    icono: '📡',
    cuerpo:
      '<div class="aviso-caja mb">Escribe la dirección que aparece en la ventana de <b>Mis Finanzas</b> en la PC (por ejemplo <b>192.168.1.2:8000</b>).</div>' +
      '<div class="campo"><label for="sc-dir">Dirección de la PC</label>' +
      '<input id="sc-dir" type="text" inputmode="url" placeholder="192.168.1.2:8000" value="' + esc(sincro.direccion) + '"></div>' +
      '<div class="pequeno">El celular y la PC deben estar conectados al mismo wifi. No hace falta internet.</div>',
    botonera: [
      { texto: 'Cancelar' },
      {
        texto: 'Guardar y actualizar', clase: 'primario',
        alClicar: function (mo) {
          const v = sincroNormalizar($('#sc-dir').value);
          if (!v) { toast('Escribe la dirección de la PC.', 'mal'); return; }
          sincro.direccion = v;
          sincro.origen = 'manual';
          sincroGuardar();
          mo.cerrar();
          sincroActualizarPC();
        }
      }
    ]
  });
}

/* ---------- ajustes del celular ---------- */

function sincroAbrirAjustesCelular() {
  const info = sincroResumenCelular();
  const d = sincroDispositivo();

  abrirModal({
    titulo: 'Ajustes del celular',
    icono: '⚙️',
    cuerpo:
      '<div class="aviso-caja mb"><b>Con la PC:</b> ' + esc(info.texto) + '</div>' +
      '<div class="campo"><label for="sc-dir2">Dirección de la PC</label>' +
      '<input id="sc-dir2" type="text" inputmode="url" placeholder="192.168.1.2:8000" value="' + esc(sincro.direccion) + '"></div>' +
      '<div class="pequeno mb">Déjala vacía si abriste la app desde la PC: se detecta sola. Solo escríbela si abriste el archivo copiado al celular.</div>' +
      '<div class="botonera mb">' +
      '<button type="button" class="btn primario" id="sc-actualizar">📡 Actualizar la PC</button>' +
      '<button type="button" class="btn" id="sc-guardar-dir">Guardar dirección</button>' +
      '</div>' +
      '<div class="seccion tarjeta mb"><h3>📦 Copia de seguridad</h3>' +
      '<div class="pequeno mb">Guarda tus datos en un archivo para llevarlos a otro equipo o para recuperarlos si algo se borra.</div>' +
      '<div class="botonera">' +
      '<button type="button" class="btn ok" id="sc-exportar">⬇️ Exportar copia</button>' +
      '<button type="button" class="btn" id="sc-importar">⬆️ Importar copia</button>' +
      '</div></div>' +
      '<div class="seccion tarjeta mb"><h3>📲 Instalar la app</h3>' +
      '<div class="botonera"><button type="button" class="btn" id="sc-instalar">⬇️ Instalar en el celular</button></div></div>' +
      '<div class="seccion tarjeta mb"><h3>🧪 Datos de ejemplo</h3>' +
      '<div class="botonera"><button type="button" class="btn" id="sc-demo">Cargar datos de ejemplo</button></div></div>' +
      '<div class="seccion tarjeta mb"><h3>🧹 Borrar todo</h3>' +
      '<div class="pequeno mb">Borra todo lo guardado en este celular. Exporta una copia antes si quieres conservarlo.</div>' +
      '<div class="botonera"><button type="button" class="btn peligro" id="sc-borrar">Borrar todos mis datos</button></div></div>' +
      '<div class="pequeno">Este equipo se llama "' + esc(d.nombre) + '" en la PC. ' +
      '<button type="button" class="btn chico fantasma" id="sc-ver-todo">Ver la app completa en este celular</button></div>',
    pie: true,
    botonera: [{ texto: 'Cerrar' }],
    alAbrir: function (api) {
      $('#sc-actualizar', api.elemento).addEventListener('click', function () {
        api.cerrar();
        sincroActualizarPC();
      });
      $('#sc-guardar-dir', api.elemento).addEventListener('click', function () {
        const v = sincroNormalizar($('#sc-dir2', api.elemento).value);
        if (!v) { toast('Escribe la dirección de la PC.', 'mal'); return; }
        sincro.direccion = v;
        sincro.origen = 'manual';
        sincroGuardar();
        toast('Dirección guardada', 'ok');
        api.cerrar();
        render();
      });
      $('#sc-exportar', api.elemento).addEventListener('click', function () { exportarCopia(); });
      $('#sc-importar', api.elemento).addEventListener('click', function () { api.cerrar(); importarCopia(); });
      $('#sc-instalar', api.elemento).addEventListener('click', function () { api.cerrar(); instalarApp(); });
      $('#sc-demo', api.elemento).addEventListener('click', function () {
        datosDemo();
        api.cerrar();
        toast('Datos de ejemplo cargados', 'ok');
        render();
      });
      $('#sc-borrar', api.elemento).addEventListener('click', function () {
        pedirClave({
          titulo: 'Dejar en blanco',
          texto: 'Escribe tu clave de 4 dígitos para borrar todos los datos de este celular.'
        }).then(function (ok) {
          if (!ok) return;
          confirmar('Borrar todos los datos', 'Se borrará toda tu información en ESTE celular. Si quieres conservarla, exporta una copia de seguridad antes.', 'Borrar todo')
            .then(function (ok2) {
              if (!ok2) return;
              borrarTodo();
              api.cerrar();
              render();
              toast('Todos los datos fueron borrados', 'ok');
            });
        });
      });
      $('#sc-ver-todo', api.elemento).addEventListener('click', function () {
        ESTADO.ajustes.modo = 'pc';
        guardarEstado();
        api.cerrar();
        render();
        toast('Ahora ves la app completa en este celular', 'ok');
      });
    }
  });
}

/* ---------- arranque ---------- */

function sincroIniciar() {
  sincroCargar();
  sincroDetectarPC();
  /* El nombre por defecto sigue al tipo de pantalla (celular o PC),
     pero si el usuario le puso otro nombre, se respeta. */
  const d = sincroDispositivo();
  if (d.nombre === 'PC' || d.nombre === 'Celular') {
    const porDefecto = esModoMovil() ? 'Celular' : 'PC';
    if (d.nombre !== porDefecto) sincroRenombrarEquipo(porDefecto);
  }
  sincroGuardar();
  actualizarChipSincro();

  if (esModoMovil()) {
    /* En el celular se manda solo lo que cambia, cada 20 segundos. */
    temporizadorIntervalo = setInterval(function () { sincroEnviar(false); }, 20000);
    /* Al volver a la app o al recuperar la red, se intenta de nuevo. */
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) sincroEnviar(false);
    });
    window.addEventListener('online', function () { sincroEnviar(false); });
  } else {
    /* En la PC se revisa cada 6 segundos lo que llegó del celular. */
    temporizadorRecepcion = setInterval(function () { sincroRecibir(); }, 6000);
    setTimeout(function () { sincroRecibir(); }, 1500);
    /* Y al volver a esta ventana, se revisa de una vez. */
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) sincroRecibir();
    });
    window.addEventListener('focus', function () { sincroRecibir(); });
  }
}

/* Se llama justo después de guardar algo en el celular: manda los datos a la
   PC si está a mano, sin esperar al siguiente turno. */
function sincroProgramarEnvio() {
  if (!esModoMovil()) return;
  if (temporizadorEnvio) clearTimeout(temporizadorEnvio);
  temporizadorEnvio = setTimeout(function () { sincroEnviar(false); }, 2500);
}

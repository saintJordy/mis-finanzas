/* Clave interna de 4 dígitos.
   Protege las acciones que borran información: restablecer la app (dejarla en
   blanco) y borrar todos los datos. La clave vive solo en este dispositivo,
   guardada como hash (no en texto plano) y nunca sale por la red. */

function hashClave(texto) {
  let h = 5381;
  for (let i = 0; i < texto.length; i++) h = ((h * 33) ^ texto.charCodeAt(i)) >>> 0;
  return String(h);
}

function claveConfigurada() {
  return !!(ESTADO && ESTADO.ajustes && ESTADO.ajustes.clave);
}

function guardarClave(pin) {
  if (!ESTADO.ajustes) ESTADO.ajustes = {};
  ESTADO.ajustes.clave = hashClave(pin);
  guardarEstado();
}

function quitarClave() {
  if (ESTADO.ajustes) ESTADO.ajustes.clave = '';
  guardarEstado();
}

function claveEsCorrecta(pin) {
  return claveConfigurada() && ESTADO.ajustes.clave === hashClave(pin);
}

/* Cierra el modal y resuelve false si el usuario lo cierra sin confirmar. */
function resolverSiSeCierra(api, resolve) {
  const obs = new MutationObserver(function () {
    if (!document.body.contains(api.velo)) { obs.disconnect(); resolve(false); }
  });
  obs.observe(document.body, { childList: true, subtree: true });
}

/* ---------- crear o cambiar la clave ---------- */

function crearClave(motivo) {
  return new Promise(function (resolve) {
    const api = abrirModal({
      titulo: 'Clave de 4 dígitos',
      icono: '🔐',
      cuerpo: '<p style="margin:0 0 8px">' +
        (motivo || 'Crea una clave de 4 dígitos. Sirve para confirmar las acciones que borran datos.') + '</p>' +
        '<div class="campo"><label for="pin-a">Clave</label>' +
        '<input id="pin-a" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="new-password" placeholder="4 dígitos"></div>' +
        '<div class="campo"><label for="pin-b">Repite la clave</label>' +
        '<input id="pin-b" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="new-password" placeholder="4 dígitos"></div>' +
        '<div class="pequeno">Solo números. Guárdala: si la olvidas, no se puede recuperar.</div>',
      botonera: [
        { texto: 'Cancelar' },
        {
          texto: 'Guardar clave', clase: 'primario',
          alClicar: function (m) {
            const a = ($('#pin-a', m.cuerpo).value || '').trim();
            const b = ($('#pin-b', m.cuerpo).value || '').trim();
            if (!/^[0-9]{4}$/.test(a)) { toast('La clave son 4 dígitos, solo números.', 'mal'); return; }
            if (a !== b) { toast('Las dos claves no son iguales.', 'mal'); return; }
            guardarClave(a);
            m.cerrar();
            resolve(true);
            toast('Clave guardada en este dispositivo', 'ok');
          }
        }
      ]
    });
    resolverSiSeCierra(api, resolve);
  });
}

/* ---------- pedir la clave ---------- */

function pedirClave(opciones) {
  const opts = opciones || {};
  return new Promise(function (resolve) {
    /* Si todavía no hay clave, primero se crea. */
    if (!claveConfigurada()) {
      crearClave('Crea tu clave de 4 dígitos para poder confirmar esta acción.').then(function (ok) {
        resolve(ok);
      });
      return;
    }

    const api = abrirModal({
      titulo: opts.titulo || 'Clave de 4 dígitos',
      icono: '🔒',
      cuerpo: '<p style="margin:0 0 8px">' + (opts.texto || 'Escribe tu clave para continuar.') + '</p>' +
        '<div class="campo"><label for="pin-1">Clave</label>' +
        '<input id="pin-1" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" placeholder="4 dígitos"></div>',
      botonera: [
        { texto: 'Cancelar' },
        {
          texto: 'Confirmar', clase: 'primario',
          alClicar: function (m) {
            const v = ($('#pin-1', m.cuerpo).value || '').trim();
            if (!/^[0-9]{4}$/.test(v)) { toast('La clave son 4 dígitos, solo números.', 'mal'); return; }
            if (!claveEsCorrecta(v)) { toast('Clave incorrecta.', 'mal'); return; }
            m.cerrar();
            resolve(true);
          }
        }
      ]
    });
    resolverSiSeCierra(api, resolve);
  });
}

/* ---------- restablecer: dejar la app en blanco ---------- */

function restablecerEnBlanco() {
  pedirClave({
    titulo: 'Dejar la app en blanco',
    texto: 'Escribe tu clave de 4 dígitos para dejar la app en blanco.'
  }).then(function (ok) {
    if (!ok) return;
    confirmar('Dejar la app en blanco',
      'Se borra TODO en este dispositivo: movimientos, deudas, presupuestos, metas, ajustes y la clave. La app queda como recién instalada. Exporta una copia antes si quieres conservarlo.',
      'Dejar en blanco')
      .then(function (ok2) {
        if (!ok2) return;
        borrarTodo();
        render();
        toast('App restablecida: quedó en blanco', 'ok');
      });
  });
}

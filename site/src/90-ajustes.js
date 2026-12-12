/* Ajustes: moneda, tipo de cambio, categorías, cuentas, copia de seguridad e instalación. */

let eventoInstalacion = null;

function renderAjustes() {
  const cont = $('#vista-ajustes');
  if (!cont) return;

  let html = '';

  html += '<div class="seccion tarjeta"><h3>💱 Moneda</h3>' +
    '<div class="fila">' +
      '<div><label for="aj-moneda">Moneda por defecto</label><select id="aj-moneda">' + opcionesMonedas(ESTADO.moneda) + '</select></div>' +
      '<div><label for="aj-tasa">Tipo de cambio (1 ' + esc(simboloMoneda('USD')) + ' = ? ' + esc(simboloMoneda('COP')) + ')</label>' +
      '<input id="aj-tasa" type="number" step="0.001" min="0.001" value="' + (ESTADO.tipoCambio.USD || 4300) + '"></div>' +
    '</div>' +
    '<div class="pequeno mt">Los totales del resumen se convierten a la moneda por defecto. Los movimientos guardan su propia moneda.</div>' +
    '</div>';

  html += '<div class="seccion tarjeta"><h3>🏷️ Categorías <span class="contador">' + ESTADO.categorias.length + '</span></h3>' +
    '<div class="lista">';
  ESTADO.categorias.forEach(function (c) {
    html += '<div class="item"><div class="ico" style="background:' + (c.color || '#2f5bea') + '22;color:' + (c.color || '#2f5bea') + '">' + (c.icono || '•') + '</div>' +
      '<div class="cuerpo"><div class="titulo">' + esc(c.nombre) + '</div>' +
      '<div class="sub">' + (c.tipo === 'ingreso' ? 'Ingreso' : 'Gasto') + '</div></div>' +
      '<div class="der"><div class="botonera" style="margin:0">' +
      '<button class="btn chico" data-cat="editar" data-id="' + c.id + '">Editar</button>' +
      '<button class="btn chico peligro" data-cat="borrar" data-id="' + c.id + '">Borrar</button>' +
      '</div></div></div>';
  });
  html += '</div><div class="botonera"><button class="btn primario" id="btn-cat-nueva">+ Nueva categoría</button></div></div>';

  html += '<div class="seccion tarjeta"><h3>🏦 Cuentas <span class="contador">' + ESTADO.cuentas.length + '</span></h3>' +
    '<div class="lista">';
  ESTADO.cuentas.forEach(function (k) {
    html += '<div class="item"><div class="ico">🏦</div><div class="cuerpo"><div class="titulo">' + esc(k.nombre) + '</div>' +
      '<div class="sub">' + esc(k.tipo || 'otro') + '</div></div>' +
      '<div class="der"><button class="btn chico" data-cuenta="editar" data-id="' + k.id + '">Editar</button></div></div>';
  });
  html += '</div><div class="botonera"><button class="btn primario" id="btn-cuenta-nueva">+ Nueva cuenta</button></div></div>';

  html += '<div class="seccion tarjeta"><h3>📦 Copia de seguridad (llevar los datos a otro dispositivo)</h3>' +
    '<div class="pequeno mb">Exporta un archivo <b>.json</b> con toda tu información. Envíatelo por WhatsApp, correo o USB e impórtalo en el otro dispositivo. ' +
    'Los datos de cada dispositivo se guardan solos; la copia solo sirve para llevarlos de un equipo a otro.</div>' +
    '<div class="botonera">' +
    '<button class="btn ok" id="btn-exportar-json">⬇️ Exportar copia de seguridad</button>' +
    '<button class="btn" id="btn-importar-json">⬆️ Importar copia de seguridad</button>' +
    '</div></div>';

  html += '<div class="seccion tarjeta"><h3>📡 Sincronización con el celular</h3>' +
    '<div class="pequeno mb">Cuando el celular y esta PC están en el mismo wifi, lo que registres en el celular llega aquí solo, sin que hagas nada. ' +
    'No hace falta internet. Para que ocurra, en el celular debe estar abierta la app (o instalada) y la PC debe tener abierto <b>Mis Finanzas</b>.</div>' +
    '<div class="fila-info"><span>Estado</span><b>' + esc(sincroResumenPC().texto) + '</b></div>' +
    '<div class="fila-info"><span>Última actualización recibida</span><b>' + esc(sincro.ultimaRecepcion ? sincroHaceCuanto(sincro.ultimaRecepcion) : 'todavía ninguna') + '</b></div>' +
    '<div class="fila-info"><span>Movimientos recibidos</span><b>' + (sincro.recibidos || 0) + '</b></div>' +
    '<div class="campo mt"><label for="aj-pc-nombre">Nombre de esta PC (para reconocerla en el celular)</label>' +
    '<input id="aj-pc-nombre" type="text" value="' + esc(sincroDispositivo().nombre) + '"></div>' +
    '<div class="botonera">' +
    '<button class="btn" id="btn-probar-sincro">📡 Ver la dirección de esta PC</button>' +
    '<button class="btn chico" id="btn-restaurar-respaldo">↩️ Restaurar la copia anterior a la última sincronización</button>' +
    '</div>' +
    '<div id="aj-sincro-info" class="pequeno mt"></div>' +
    '</div>';

  html += '<div class="seccion tarjeta"><h3>📱 Modo de la interfaz</h3>' +
    '<div class="pequeno mb">En pantallas angostas la app se vuelve la pantalla simple de captura (registrar ingresos y gastos). ' +
    'En pantallas anchas se ve todo: resumen, deudas, presupuestos, metas y PDF.</div>' +
    '<div class="interruptor" id="aj-modo">' +
    '<button type="button" data-v="auto" class="' + (modoActual() === 'auto' ? 'activo' : '') + '">Automático</button>' +
    '<button type="button" data-v="movil" class="' + (modoActual() === 'movil' ? 'activo' : '') + '">Celular</button>' +
    '<button type="button" data-v="pc" class="' + (modoActual() === 'pc' ? 'activo' : '') + '">PC</button>' +
    '</div></div>';

  html += '<div class="seccion tarjeta"><h3>📲 Instalar la app</h3>' +
    '<div class="pequeno mb">En el celular: abre el menú del navegador y elige <b>«Agregar a la pantalla de inicio»</b>. ' +
    'En el PC (Chrome o Edge): pulsa el botón de abajo o el ícono de instalar que aparece en la barra de direcciones.</div>' +
    '<div class="botonera"><button class="btn primario" id="btn-instalar">⬇️ Instalar la app</button>' +
    '<button class="btn" id="btn-pwa-info">Cómo hacerlo en Android / iPhone / PC</button></div></div>';

  html += '<div class="seccion tarjeta"><h3>🧪 Datos de demostración</h3>' +
    '<div class="pequeno mb">Carga movimientos, deudas, presupuestos y metas de ejemplo para explorar la app. Luego puedes borrarlo todo.</div>' +
    '<div class="botonera">' +
    '<button class="btn" id="btn-demo-cargar">Cargar datos de demo</button>' +
    '<button class="btn" id="btn-demo-borrar">Quitar los datos de demo</button>' +
    '</div></div>';

  html += '<div class="seccion tarjeta"><h3>🧹 Borrar todo</h3>' +
    '<div class="pequeno mb">Elimina todos los movimientos, deudas, metas y ajustes de este dispositivo. Exporta una copia antes si quieres conservarlos.</div>' +
    '<div class="botonera"><button class="btn peligro" id="btn-borrar-todo">Borrar todos mis datos</button></div></div>';

  html += '<div class="seccion tarjeta"><h3>🔐 Clave interna</h3>' +
    '<div class="pequeno mb">Clave de 4 dígitos que pides para dejar la app en blanco o borrar todo. Se guarda solo en este dispositivo, como hash, y nunca sale por la red.</div>' +
    '<div class="fila-info"><span>Estado</span><b>' + (claveConfigurada() ? 'Clave configurada' : 'Sin clave') + '</b></div>' +
    '<div class="botonera">' +
      '<button class="btn" id="btn-clave">' + (claveConfigurada() ? 'Cambiar la clave' : 'Establecer clave') + '</button>' +
      (claveConfigurada() ? '<button class="btn chico peligro" id="btn-quitar-clave">Quitar la clave</button>' : '') +
    '</div></div>';

  html += '<div class="seccion tarjeta"><h3>♻️ Dejar la app en blanco</h3>' +
    '<div class="pequeno mb">Borra todo lo que hay en este dispositivo (movimientos, deudas, presupuestos, metas, ajustes y la clave) y deja la app como recién instalada. Pide tu clave de 4 dígitos.</div>' +
    '<div class="botonera"><button class="btn peligro" id="btn-restablecer">Dejar la app en blanco</button></div></div>';

  html += '<div class="seccion centrado pequeno">Mis Finanzas · funciona sin conexión · los datos viven en este dispositivo<br>Versión 1.0 · ' +
    ESTADO.movimientos.length + ' movimiento(s) · ' + ESTADO.deudas.length + ' deuda(s)</div>';

  cont.innerHTML = html;

  $('#aj-moneda', cont).addEventListener('change', function (e) {
    ESTADO.moneda = e.target.value;
    guardarEstado();
    render();
    toast('Moneda por defecto: ' + ESTADO.monedas[ESTADO.moneda].nombre, 'ok');
  });
  $('#aj-tasa', cont).addEventListener('change', function (e) {
    const v = Number(e.target.value);
    if (v > 0) { ESTADO.tipoCambio.USD = v; guardarEstado(); render(); toast('Tipo de cambio actualizado', 'ok'); }
  });
  $('#btn-cat-nueva', cont).addEventListener('click', function () { abrirFormCategoria(); });
  $('#btn-cuenta-nueva', cont).addEventListener('click', function () { abrirFormCuenta(); });
  $('#btn-exportar-json', cont).addEventListener('click', exportarCopia);
  $('#btn-importar-json', cont).addEventListener('click', importarCopia);

  $('#btn-probar-sincro', cont).addEventListener('click', function () {
    const caja = $('#aj-sincro-info', cont);
    const base = sincroBaseLocal();
    if (!base) {
      caja.innerHTML = '<b>Para sincronizar, abre la app con el acceso directo "Mis Finanzas" del escritorio</b> (doble clic). Así esta PC queda escuchando y el celular puede mandarle los datos.';
      return;
    }
    caja.textContent = 'Buscando…';
    fetch(base + '/api/sync/ping', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (info) {
        caja.innerHTML = '<b>La PC está escuchando.</b><br>En el celular, abre la app y toca <b>"Actualizar la PC"</b>. ' +
          'Si te pide la dirección, escribe: <b>' + esc(info.direccion || base) + '</b>';
      })
      .catch(function () {
        caja.innerHTML = '<b>No se pudo leer la dirección.</b> Abre la app con el acceso directo "Mis Finanzas" del escritorio (doble clic) y vuelve a intentarlo.';
      });
  });

  $('#btn-restaurar-respaldo', cont).addEventListener('click', function () {
    let copia = null;
    try { copia = JSON.parse(ALMACEN.getItem(CLAVE_RESPALDO) || 'null'); } catch (e) { copia = null; }
    if (!copia || !copia.datos) { toast('No hay ninguna copia anterior guardada.', 'mal'); return; }
    confirmar('Restaurar la copia anterior',
      'Esta PC volverá a como estaba antes de la última sincronización (' + fechaCorta(copia.fecha) + '). Lo que llegó del celular después se quitará de esta PC.',
      'Restaurar').then(function (ok) {
        if (!ok) return;
        reemplazarEstado(copia.datos);
        render();
        toast('Copia anterior restaurada', 'ok');
      });
  });

  $('#aj-pc-nombre', cont).addEventListener('change', function (e) {
    const v = e.target.value.trim();
    if (v) { sincroRenombrarEquipo(v); toast('Nombre guardado: ' + v, 'ok'); }
  });

  $$('#aj-modo button', cont).forEach(function (b) {
    b.addEventListener('click', function () {
      ESTADO.ajustes.modo = b.getAttribute('data-v');
      guardarEstado();
      render();
      toast('Modo de la interfaz: ' + b.getAttribute('data-v'), 'ok');
    });
  });
  $('#btn-instalar', cont).addEventListener('click', instalarApp);
  $('#btn-pwa-info', cont).addEventListener('click', mostrarInstruccionesPWA);
  $('#btn-demo-cargar', cont).addEventListener('click', function () {
    datosDemo();
    toast('Datos de demo cargados', 'ok');
    render();
  });
  $('#btn-demo-borrar', cont).addEventListener('click', function () {
    confirmar('Quitar los datos de demo', 'Se borrarán los movimientos, deudas, presupuestos y metas de ejemplo de este dispositivo.', 'Quitar').then(function (ok) {
      if (!ok) return;
      ESTADO.movimientos = [];
      ESTADO.deudas = [];
      ESTADO.presupuestos = [];
      ESTADO.metas = [];
      ESTADO.recurrentes = [];
      ESTADO.ajustes.demo = false;
      guardarEstado();
      render();
      toast('Datos de demo eliminados', 'ok');
    });
  });
  $('#btn-borrar-todo', cont).addEventListener('click', function () {
    pedirClave({
      titulo: 'Borrar todos los datos',
      texto: 'Escribe tu clave de 4 dígitos para borrar todos los datos de este dispositivo.'
    }).then(function (ok) {
      if (!ok) return;
      confirmar('Borrar todos los datos', 'Se borrará toda tu información en ESTE dispositivo. Si quieres conservarla, exporta una copia de seguridad antes.', 'Borrar todo')
        .then(function (ok2) {
          if (!ok2) return;
          borrarTodo();
          render();
          toast('Todos los datos fueron borrados', 'ok');
        });
    });
  });

  $('#btn-clave', cont).addEventListener('click', function () {
    crearClave(claveConfigurada() ? 'Escribe la nueva clave de 4 dígitos.' : 'Crea una clave de 4 dígitos para proteger el borrado de datos.').then(function (ok) {
      if (ok) render();
    });
  });

  const btnQuitarClave = $('#btn-quitar-clave', cont);
  if (btnQuitarClave) {
    btnQuitarClave.addEventListener('click', function () {
      confirmar('Quitar la clave', 'Las acciones que borran datos volverán a pedir confirmación sin clave.', 'Quitar').then(function (ok) {
        if (!ok) return;
        quitarClave();
        render();
        toast('Clave quitada', 'ok');
      });
    });
  }

  $('#btn-restablecer', cont).addEventListener('click', restablecerEnBlanco);

  $$('[data-cat]', cont).forEach(function (b) {
    b.addEventListener('click', function () {
      const id = b.getAttribute('data-id');
      if (b.getAttribute('data-cat') === 'editar') abrirFormCategoria(id);
      else {
        const c = categoriaPorId(id);
        const usados = ESTADO.movimientos.filter(function (m) { return m.categoriaId === id; }).length;
        confirmar('Borrar categoría', 'Se borrará "' + c.nombre + '".' + (usados ? ' Hay ' + usados + ' movimiento(s) con esa categoría; quedarán como "Sin categoría".' : ''), 'Borrar').then(function (ok) {
          if (!ok) return;
          ESTADO.categorias = ESTADO.categorias.filter(function (x) { return x.id !== id; });
          ESTADO.presupuestos = ESTADO.presupuestos.filter(function (x) { return x.categoriaId !== id; });
          ESTADO.movimientos.forEach(function (m) { if (m.categoriaId === id) m.categoriaId = ''; });
          guardarEstado();
          render();
        });
      }
    });
  });

  $$('[data-cuenta]', cont).forEach(function (b) {
    b.addEventListener('click', function () { abrirFormCuenta(b.getAttribute('data-id')); });
  });
}

function abrirFormCategoria(id) {
  const c = id ? ESTADO.categorias.find(function (x) { return x.id === id; }) : null;
  abrirModal({
    titulo: c ? 'Editar categoría' : 'Nueva categoría',
    cuerpo:
      '<div class="campo"><label for="ct-nombre">Nombre</label><input id="ct-nombre" type="text" required placeholder="Ej.: Salud" value="' + esc(c ? c.nombre : '') + '"></div>' +
      '<div class="fila"><div><label for="ct-tipo">Tipo</label><select id="ct-tipo">' +
      '<option value="gasto"' + (!c || c.tipo === 'gasto' ? ' selected' : '') + '>Gasto</option>' +
      '<option value="ingreso"' + (c && c.tipo === 'ingreso' ? ' selected' : '') + '>Ingreso</option></select></div>' +
      '<div><label for="ct-icono">Icono (emoji)</label><input id="ct-icono" type="text" maxlength="4" value="' + esc(c ? (c.icono || '') : '') + '" placeholder="🛒"></div>' +
      '<div><label for="ct-color">Color</label><input id="ct-color" type="text" value="' + esc(c ? (c.color || '#2f5bea') : '#2f5bea') + '" placeholder="#2f5bea"></div></div>',
    botonera: [
      { texto: 'Cancelar' },
      {
        texto: 'Guardar', clase: 'primario',
        alClicar: function (mo) {
          const nombre = $('#ct-nombre').value.trim();
          if (!nombre) { toast('Escribe un nombre.', 'mal'); return; }
          const datos = {
            nombre: nombre,
            tipo: $('#ct-tipo').value,
            icono: $('#ct-icono').value.trim() || (($('#ct-tipo').value === 'ingreso') ? '💰' : '➖'),
            color: $('#ct-color').value.trim() || '#2f5bea'
          };
          if (c) Object.assign(c, datos);
          else { datos.id = uid('c'); ESTADO.categorias.push(datos); }
          guardarEstado();
          mo.cerrar();
          render();
          toast('Categoría guardada', 'ok');
        }
      }
    ]
  });
}

function abrirFormCuenta(id) {
  const k = id ? ESTADO.cuentas.find(function (x) { return x.id === id; }) : null;
  abrirModal({
    titulo: k ? 'Editar cuenta' : 'Nueva cuenta',
    cuerpo:
      '<div class="campo"><label for="cu-nombre">Nombre</label><input id="cu-nombre" type="text" required placeholder="Ej.: Banco principal" value="' + esc(k ? k.nombre : '') + '"></div>' +
      '<div class="campo"><label for="cu-tipo">Tipo</label><select id="cu-tipo">' +
      ['banco', 'efectivo', 'tarjeta', 'digital', 'otro'].map(function (t) {
        return '<option value="' + t + '"' + (k && k.tipo === t ? ' selected' : '') + '>' + t + '</option>';
      }).join('') + '</select></div>',
    botonera: [
      { texto: 'Cancelar' },
      {
        texto: 'Guardar', clase: 'primario',
        alClicar: function (mo) {
          const nombre = $('#cu-nombre').value.trim();
          if (!nombre) { toast('Escribe un nombre.', 'mal'); return; }
          const datos = { nombre: nombre, tipo: $('#cu-tipo').value };
          if (k) Object.assign(k, datos);
          else { datos.id = uid('k'); ESTADO.cuentas.push(datos); }
          guardarEstado();
          mo.cerrar();
          render();
          toast('Cuenta guardada', 'ok');
        }
      }
    ]
  });
}

/* ---------- copia de seguridad ---------- */

function exportarCopia() {
  const copia = {
    app: 'Mis Finanzas',
    version: VERSION_DATOS,
    exportado: ahoraISO(),
    datos: ESTADO
  };
  const texto = JSON.stringify(copia, null, 2);
  descargarArchivo('mis-finanzas-copia-' + slugFecha() + '.json', texto, 'application/json');
  toast('Copia de seguridad descargada', 'ok');
}

function importarCopia() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.addEventListener('change', function () {
    const f = input.files && input.files[0];
    if (!f) return;
    const lector = new FileReader();
    lector.onload = function (ev) { prepararImportacionJSON(String(ev.target.result)); };
    lector.readAsText(f, 'utf-8');
  });
  input.click();
}

function prepararImportacionJSON(texto) {
  let archivo;
  try { archivo = JSON.parse(texto); } catch (e) { toast('El archivo no es un JSON válido.', 'mal'); return; }
  const datos = archivo.datos || archivo;
  if (!datos || !Array.isArray(datos.movimientos)) {
    toast('El archivo no parece una copia de Mis Finanzas.', 'mal');
    return;
  }

  const resumen = [
    ['Movimientos', (datos.movimientos || []).length],
    ['Deudas', (datos.deudas || []).length],
    ['Categorías', (datos.categorias || []).length],
    ['Cuentas', (datos.cuentas || []).length],
    ['Presupuestos', (datos.presupuestos || []).length],
    ['Metas', (datos.metas || []).length],
    ['Gastos recurrentes', (datos.recurrentes || []).length]
  ];

  const api = abrirModal({
    titulo: 'Importar copia de seguridad',
    cuerpo:
      '<div class="aviso-caja mb"><b>Elige qué hacer con los datos de este archivo:</b></div>' +
      '<div class="aviso-caja mb"><b>Fusionar (recomendado).</b> Se agregan a este dispositivo solo los registros que faltaban. ' +
      'Los que ya existen se conservan con su información más reciente. <b>No se borra nada y no se duplica nada.</b></div>' +
      '<div class="aviso-caja mal mb"><b>Reemplazar todo.</b> Se borra TODO lo que hay ahora en este dispositivo y queda solo el contenido del archivo. ' +
      'Hazlo solo si quieres dejar este dispositivo con una copia exacta.</div>' +
      '<div class="desplazable"><table class="tabla"><thead><tr><th>Contenido del archivo</th><th class="num">Registros</th></tr></thead><tbody>' +
      resumen.map(function (x) { return '<tr><td>' + x[0] + '</td><td class="num">' + x[1] + '</td></tr>'; }).join('') +
      '</tbody></table></div>',
    botonera: [
      { texto: 'Cancelar' },
      {
        texto: 'Fusionar', clase: 'ok',
        alClicar: function (mo) {
          const res = fusionarDatos(datos);
          guardarEstado();
          mo.cerrar();
          render();
          toast('Fusionado: ' + res.nuevos + ' nuevo(s), ' + res.actualizados + ' actualizado(s), ' + res.duplicados + ' sin cambios', 'ok');
        }
      },
      {
        texto: 'Reemplazar todo', clase: 'peligro',
        alClicar: function (mo) {
          reemplazarEstado(datos);
          mo.cerrar();
          render();
          toast('Datos reemplazados por la copia importada', 'ok');
        }
      }
    ]
  });
  void api;
}

/* Fusiona por identificador: nunca duplica y conserva lo más reciente. */
function fusionarDatos(datos) {
  const resultado = { nuevos: 0, actualizados: 0, duplicados: 0 };
  const listas = ['movimientos', 'deudas', 'categorias', 'cuentas', 'presupuestos', 'metas', 'recurrentes'];

  listas.forEach(function (lista) {
    const existentes = ESTADO[lista] || [];
    const porId = {};
    existentes.forEach(function (x) { if (x && x.id) porId[x.id] = x; });
    (datos[lista] || []).forEach(function (nuevo) {
      if (!nuevo || !nuevo.id) return;
      const actual = porId[nuevo.id];
      if (!actual) {
        existentes.push(nuevo);
        porId[nuevo.id] = nuevo;
        resultado.nuevos++;
      } else {
        const fa = actual.modificado || actual.creado || '';
        const fb = nuevo.modificado || nuevo.creado || '';
        if (fb > fa) {
          Object.assign(actual, nuevo);
          resultado.actualizados++;
        } else {
          resultado.duplicados++;
        }
      }
    });
    ESTADO[lista] = existentes;
  });

  /* Los ajustes del archivo se adoptan si el de este dispositivo está vacío. */
  if (datos.moneda) ESTADO.moneda = datos.moneda;
  if (datos.tipoCambio) ESTADO.tipoCambio = Object.assign(ESTADO.tipoCambio, datos.tipoCambio);
  if (datos.monedas) ESTADO.monedas = Object.assign(ESTADO.monedas, datos.monedas);

  return resultado;
}

/* ---------- instalación PWA ---------- */

function instalarApp() {
  if (eventoInstalacion) {
    eventoInstalacion.prompt();
    eventoInstalacion.userChoice.then(function () { eventoInstalacion = null; render(); });
    return;
  }
  mostrarInstruccionesPWA();
}

function mostrarInstruccionesPWA() {
  abrirModal({
    titulo: 'Instalar Mis Finanzas',
    cuerpo:
      '<div class="aviso-caja mb"><b>En el celular (Android, Chrome):</b> abre el menú ⋮ del navegador → <b>«Agregar a la pantalla de inicio»</b> o <b>«Instalar aplicación»</b>.</div>' +
      '<div class="aviso-caja mb"><b>En iPhone (Safari):</b> toca el botón de compartir (↑) → <b>«Añadir a pantalla de inicio»</b>. En iOS no se puede instalar desde otro navegador.</div>' +
      '<div class="aviso-caja mb"><b>En el PC (Chrome o Edge):</b> haz clic en el ícono de instalar (⊕) que aparece en la barra de direcciones, o en el botón de abajo.</div>' +
      '<div class="pequeno">Al instalarla, la app queda en tu escritorio o en tu pantalla de inicio y funciona sin conexión, como una app normal.</div>',
    botonera: [
      { texto: 'Entendido' },
      {
        texto: 'Intentar instalar ahora', clase: 'primario',
        alClicar: function (mo) {
          if (eventoInstalacion) {
            eventoInstalacion.prompt();
            eventoInstalacion.userChoice.then(function () { eventoInstalacion = null; render(); });
          } else {
            toast('Tu navegador no ofrece la instalación aquí. Usa las instrucciones de arriba.', 'mal');
          }
          mo.cerrar();
        }
      }
    ]
  });
}

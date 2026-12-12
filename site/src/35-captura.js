/* =========================================================
   Vista de captura (modo celular).

   En pantallas angostas la app muestra esta pantalla: registrar ingresos y
   gastos en pocos pasos, con botones grandes, teclado numérico, categoría y
   guardar. Los datos se guardan en este dispositivo y se pueden mandar a la
   PC de la casa con el botón "Actualizar la PC" (ver 93-sync.js).

   Es la misma base de código de la app: en pantallas anchas esta vista no se
   muestra y sigue todo lo de siempre (resumen, deudas, PDF, etc.).
   ========================================================= */

const captura = {
  tipo: 'gasto',
  monto: '',
  categoriaId: '',
  cuentaId: '',
  fecha: '',
  nota: ''
};

/* ---------- ayudas del formulario ---------- */

function capturaTecla(tecla) {
  if (tecla === 'C') { captura.monto = ''; return; }
  if (tecla === '⌫') { captura.monto = captura.monto.slice(0, -1); return; }
  if (tecla === '.') {
    captura.monto = captura.monto ? (captura.monto.indexOf('.') >= 0 ? captura.monto : captura.monto + '.') : '0.';
    return;
  }
  if (!/^\d$/.test(tecla)) return;

  let texto = captura.monto;
  const partes = texto.split('.');
  if (partes.length > 1) {
    if (partes[1].length >= 2) return;      /* máximo dos decimales */
  } else if (texto.replace(/\D/g, '').length >= 9) {
    return;                                   /* monto máximo */
  }
  if (texto === '0') texto = '';
  captura.monto = texto + tecla;
}

function capturaValor() {
  const v = Number(captura.monto);
  return isFinite(v) ? v : 0;
}

function capturaUltimos(cantidad) {
  return ESTADO.movimientos.slice().sort(function (a, b) {
    if (a.fecha !== b.fecha) return a.fecha < b.fecha ? 1 : -1;
    return (a.creado || '') < (b.creado || '') ? 1 : -1;
  }).slice(0, cantidad || 8);
}

/* ---------- guardar ---------- */

function capturaGuardar() {
  const monto = capturaValor();
  if (!monto || monto <= 0) {
    toast('Escribe el monto con el teclado.', 'mal');
    return;
  }
  if (!captura.categoriaId) {
    toast('Elige una categoría.', 'mal');
    return;
  }

  crearMovimiento({
    tipo: captura.tipo,
    monto: monto,
    moneda: ESTADO.moneda,
    fecha: captura.fecha || hoyISO(),
    categoriaId: captura.categoriaId,
    cuentaId: captura.cuentaId,
    nota: captura.nota.trim(),
    estado: 'pagado',
    comprobante: null
  });

  const eraGasto = captura.tipo === 'gasto';
  captura.monto = '';
  captura.nota = '';

  toast(eraGasto ? 'Gasto guardado en este celular' : 'Ingreso guardado en este celular', 'ok');
  render();

  /* Si la PC está a mano, se manda de una vez. */
  sincroProgramarEnvio();
}

/* ---------- pintar ---------- */

function renderCaptura() {
  const cont = $('#vista-captura');
  if (!cont) return;

  const cats = categoriasPorTipo(captura.tipo);
  if (!cats.some(function (c) { return c.id === captura.categoriaId; })) {
    captura.categoriaId = cats.length ? cats[0].id : '';
  }
  if (!ESTADO.cuentas.some(function (k) { return k.id === captura.cuentaId; })) {
    captura.cuentaId = (ESTADO.cuentas[0] || {}).id || '';
  }
  if (!captura.fecha) captura.fecha = hoyISO();

  const esGasto = captura.tipo === 'gasto';
  const info = sincroResumenCelular();

  let html = '';

  /* --- Estado con la PC y botón grande para actualizarla --- */
  html += '<div class="seccion tarjeta cap-sincro">';
  html += '<div class="cap-sincro-cab"><span class="cap-punto ' + info.clase + '"></span>' +
    '<b>' + esc(info.texto) + '</b></div>';
  html += '<div class="pequeno cap-sincro-detalle">' + esc(info.detalle) + '</div>';
  html += '<button type="button" class="btn bloque cap-btn-pc" id="btn-actualizar-pc">📡 Actualizar la PC</button>';
  html += '<button type="button" class="btn chico fantasma cap-cambiar-pc" id="btn-cambiar-pc">Cambiar la dirección de la PC</button>';
  html += '</div>';

  /* --- Ingreso o gasto --- */
  html += '<div class="seccion interruptor cap-tipo" id="cap-tipo">';
  html += '<button type="button" data-v="gasto" class="' + (esGasto ? 'activo' : '') + '">💸 Gasto</button>';
  html += '<button type="button" data-v="ingreso" class="' + (!esGasto ? 'activo' : '') + '">💰 Ingreso</button>';
  html += '</div>';

  /* --- Monto con teclado numérico --- */
  html += '<div class="seccion tarjeta cap-monto-tarjeta">';
  html += '<div class="cap-monto-cab"><div><div class="cap-etq">Monto</div>' +
    '<div class="cap-monto' + (esGasto ? ' mal' : ' ok') + '" id="cap-monto">' + esc(numero(capturaValor(), 2)) + '</div></div>' +
    '<button type="button" class="btn chico" id="cap-limpiar">Borrar</button></div>';
  html += '<div class="teclado" id="cap-teclado">';
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'].forEach(function (t) {
    html += '<button type="button" data-tecla="' + esc(t) + '" aria-label="' + esc(t === '.' ? 'coma' : t) + '">' +
      (t === '.' ? ',' : t) + '</button>';
  });
  html += '</div></div>';

  /* --- Categoría --- */
  html += '<div class="seccion tarjeta"><h3>🏷️ Categoría</h3><div class="cap-cats">';
  if (!cats.length) {
    html += '<div class="vacio">No hay categorías de este tipo en este dispositivo.</div>';
  } else {
    cats.forEach(function (c) {
      html += '<button type="button" class="cap-cat' + (c.id === captura.categoriaId ? ' activo' : '') + '" data-cat="' + esc(c.id) + '">' +
        '<span class="cap-cat-ico">' + (c.icono || '•') + '</span><span>' + esc(c.nombre) + '</span></button>';
    });
  }
  html += '</div></div>';

  /* --- Cuenta y fecha --- */
  html += '<div class="seccion tarjeta"><div class="fila">';
  html += '<div><label for="cap-cuenta">Cuenta o banco</label><select id="cap-cuenta">' +
    opcionesCuentas(captura.cuentaId) + '</select></div>';
  html += '<div><label for="cap-fecha">Fecha</label><input id="cap-fecha" type="date" value="' + esc(captura.fecha) + '"></div>';
  html += '</div>';
  html += '<div class="campo mt"><label for="cap-nota">Nota (opcional)</label>' +
    '<input id="cap-nota" type="text" placeholder="Ej.: compra del súper" value="' + esc(captura.nota) + '"></div>';
  html += '</div>';

  /* --- Guardar --- */
  html += '<div class="seccion"><button type="button" class="btn primario bloque cap-guardar" id="cap-guardar">' +
    (esGasto ? '💾 Guardar el gasto' : '💾 Guardar el ingreso') + '</button></div>';

  /* --- Lo último registrado --- */
  const ultimos = capturaUltimos(8);
  html += '<div class="seccion"><h3 class="cap-titulo">Lo último que registraste</h3>';
  if (!ultimos.length) {
    html += '<div class="vacio">Todavía no has registrado nada en este celular.</div>';
  } else {
    html += '<div class="lista">';
    ultimos.forEach(function (m) {
      const c = categoriaPorId(m.categoriaId);
      const valor = convertir(m.monto, m.moneda, ESTADO.moneda);
      html += '<div class="item" data-mov="' + esc(m.id) + '">' +
        '<div class="ico" style="background:' + (c.color || '#2f5bea') + '22;color:' + (c.color || '#2f5bea') + '">' + (c.icono || '•') + '</div>' +
        '<div class="cuerpo"><div class="titulo">' + esc(m.nota || c.nombre) + '</div>' +
        '<div class="sub">' + esc(c.nombre) + ' · ' + fechaCorta(m.fecha) + '</div></div>' +
        '<div class="der"><div class="monto ' + (m.tipo === 'ingreso' ? 'ok' : 'mal') + '">' +
        (m.tipo === 'ingreso' ? '+' : '−') + dinero(valor, ESTADO.moneda) + '</div></div></div>';
    });
    html += '</div>';
  }
  html += '</div>';

  cont.innerHTML = html;

  /* --- eventos --- */
  $$('#cap-tipo button', cont).forEach(function (b) {
    b.addEventListener('click', function () {
      captura.tipo = b.getAttribute('data-v');
      captura.categoriaId = '';
      render();
    });
  });

  $$('#cap-teclado button', cont).forEach(function (b) {
    b.addEventListener('click', function () {
      capturaTecla(b.getAttribute('data-tecla'));
      const pantalla = $('#cap-monto');
      if (pantalla) {
        pantalla.textContent = numero(capturaValor(), 2);
        pantalla.className = 'cap-monto ' + (captura.tipo === 'gasto' ? 'mal' : 'ok');
      }
    });
  });

  $('#cap-limpiar', cont).addEventListener('click', function () {
    captura.monto = '';
    render();
  });

  $$('[data-cat]', cont).forEach(function (b) {
    b.addEventListener('click', function () {
      captura.categoriaId = b.getAttribute('data-cat');
      render();
    });
  });

  $('#cap-cuenta', cont).addEventListener('change', function (e) { captura.cuentaId = e.target.value; });
  $('#cap-fecha', cont).addEventListener('change', function (e) { captura.fecha = e.target.value; });
  $('#cap-nota', cont).addEventListener('input', function (e) { captura.nota = e.target.value; });

  $('#cap-guardar', cont).addEventListener('click', capturaGuardar);

  const btnPc = $('#btn-actualizar-pc', cont);
  if (btnPc) btnPc.addEventListener('click', sincroActualizarPC);
  const btnCambiar = $('#btn-cambiar-pc', cont);
  if (btnCambiar) btnCambiar.addEventListener('click', sincroPedirDireccion);

  $$('[data-mov]', cont).forEach(function (f) {
    f.addEventListener('click', function () {
      abrirFormMovimiento(f.getAttribute('data-mov'));
    });
  });
}

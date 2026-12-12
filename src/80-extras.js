/* Extras: presupuestos por categoría, gastos recurrentes, metas de ahorro e importación/exportación CSV. */

const extraTab = { activa: 'presupuestos' };

function renderExtras() {
  const cont = $('#vista-extras');
  if (!cont) return;

  let html = '';
  html += '<div class="seccion tarjeta"><h3>Extras</h3><div class="interruptor" id="extra-tabs">' +
    '<button type="button" data-v="presupuestos" class="' + (extraTab.activa === 'presupuestos' ? 'activo' : '') + '">📌 Presupuestos</button>' +
    '<button type="button" data-v="recurrentes" class="' + (extraTab.activa === 'recurrentes' ? 'activo' : '') + '">🔁 Recurrentes</button>' +
    '<button type="button" data-v="metas" class="' + (extraTab.activa === 'metas' ? 'activo' : '') + '">🎯 Metas</button>' +
    '<button type="button" data-v="csv" class="' + (extraTab.activa === 'csv' ? 'activo' : '') + '">📄 CSV</button>' +
    '</div></div>';

  html += '<div id="extra-cuerpo"></div>';
  cont.innerHTML = html;

  $$('#extra-tabs button', cont).forEach(function (b) {
    b.addEventListener('click', function () { extraTab.activa = b.getAttribute('data-v'); render(); });
  });

  if (extraTab.activa === 'presupuestos') renderPresupuestos($('#extra-cuerpo', cont));
  else if (extraTab.activa === 'recurrentes') renderRecurrentes($('#extra-cuerpo', cont));
  else if (extraTab.activa === 'metas') renderMetas($('#extra-cuerpo', cont));
  else renderCSV($('#extra-cuerpo', cont));
}

/* ---------- presupuestos ---------- */

function renderPresupuestos(caja) {
  let html = '<div class="seccion tarjeta"><h3>📌 Presupuestos por categoría <span class="contador">' + ESTADO.presupuestos.length + '</span></h3>';
  if (!ESTADO.presupuestos.length) {
    html += '<div class="vacio">Sin presupuestos. Crea uno para que la app te avise cuando te acerques al límite.</div>';
  } else {
    html += '<div class="lista">';
    ESTADO.presupuestos.forEach(function (p) {
      const c = categoriaPorId(p.categoriaId);
      const gastado = redondear2(movimientosDe(mesActualISO())
        .filter(function (m) { return m.tipo === 'gasto' && m.categoriaId === p.categoriaId; })
        .reduce(function (s, m) { return s + convertir(m.monto, m.moneda, p.moneda || ESTADO.moneda); }, 0));
      const limite = p.limite;
      const pctv = limite > 0 ? (gastado / limite) * 100 : 0;
      const estado = pctv >= 100 ? 'mal' : (pctv >= 80 ? 'aviso' : 'ok');
      html += '<div class="item"><div class="ico">📌</div><div class="cuerpo">' +
        '<div class="titulo">' + esc(c.nombre) + '</div>' +
        '<div class="sub">Límite de ' + dinero(limite, p.moneda || ESTADO.moneda) + ' · gastado ' + dinero(gastado, p.moneda || ESTADO.moneda) +
        (pctv >= 80 ? ' · <span class="chip ' + estado + '">' + (pctv >= 100 ? 'excedido' : 'cerca del límite') + '</span>' : '') + '</div>' +
        '<div class="barra" style="margin-top:6px"><i class="' + estado + '" style="width:' + Math.min(100, pctv) + '%"></i></div>' +
        '</div><div class="der"><div class="botonera" style="margin:0">' +
        '<button class="btn chico" data-presup="editar" data-id="' + p.id + '">Editar</button>' +
        '<button class="btn chico peligro" data-presup="borrar" data-id="' + p.id + '">Borrar</button>' +
        '</div></div></div>';
    });
    html += '</div>';
  }
  html += '<div class="botonera"><button class="btn primario" id="btn-presup-nuevo">+ Nuevo presupuesto</button></div></div>';
  caja.innerHTML = html;

  $('#btn-presup-nuevo', caja).addEventListener('click', function () { abrirFormPresupuesto(); });
  $$('[data-presup]', caja).forEach(function (b) {
    b.addEventListener('click', function () {
      const id = b.getAttribute('data-id');
      if (b.getAttribute('data-presup') === 'editar') abrirFormPresupuesto(id);
      else {
        confirmar('Borrar presupuesto', 'Se eliminará el presupuesto de esta categoría.', 'Borrar').then(function (ok) {
          if (!ok) return;
          ESTADO.presupuestos = ESTADO.presupuestos.filter(function (x) { return x.id !== id; });
          guardarEstado();
          render();
        });
      }
    });
  });
}

function abrirFormPresupuesto(id) {
  const p = id ? ESTADO.presupuestos.find(function (x) { return x.id === id; }) : null;
  const catsGasto = categoriasPorTipo('gasto');
  const api = abrirModal({
    titulo: p ? 'Editar presupuesto' : 'Nuevo presupuesto',
    cuerpo:
      '<div class="campo"><label for="pr-cat">Categoría</label><select id="pr-cat">' +
      catsGasto.map(function (c) {
        const sel = p ? p.categoriaId === c.id : (c.id === (catsGasto[0] || {}).id);
        return '<option value="' + esc(c.id) + '"' + (sel ? ' selected' : '') + '>' + esc(c.nombre) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="fila"><div><label for="pr-limite">Límite mensual</label><input id="pr-limite" type="number" step="0.01" min="0" required value="' + (p ? p.limite : '') + '"></div>' +
      '<div><label for="pr-moneda">Moneda</label><select id="pr-moneda">' + opcionesMonedas(p ? p.moneda : ESTADO.moneda) + '</select></div></div>' +
      '<div class="pequeno">La app te avisa cuando gastes el 80% o más de este límite.</div>',
    botonera: [
      { texto: 'Cancelar' },
      {
        texto: 'Guardar', clase: 'primario',
        alClicar: function (mo) {
          const categoriaId = $('#pr-cat').value;
          const limite = Number($('#pr-limite').value);
          const moneda = $('#pr-moneda').value;
          if (!limite || limite <= 0) { toast('Escribe un límite mayor que cero.', 'mal'); return; }
          if (p) { p.categoriaId = categoriaId; p.limite = limite; p.moneda = moneda; }
          else ESTADO.presupuestos.push({ id: uid('p'), categoriaId: categoriaId, limite: limite, moneda: moneda });
          guardarEstado();
          mo.cerrar();
          render();
          toast('Presupuesto guardado', 'ok');
        }
      }
    ]
  });
  void api;
}

/* ---------- gastos recurrentes ---------- */

function renderRecurrentes(caja) {
  let html = '<div class="seccion tarjeta"><h3>🔁 Gastos recurrentes <span class="contador">' + ESTADO.recurrentes.length + '</span></h3>';
  html += '<div class="pequeno mb">Se generan solos cada mes (renta, servicios, suscripciones…). No se duplican: cada mes se registra una sola vez.</div>';
  if (!ESTADO.recurrentes.length) {
    html += '<div class="vacio">Sin gastos recurrentes.</div>';
  } else {
    html += '<div class="lista">';
    ESTADO.recurrentes.forEach(function (r) {
      const c = categoriaPorId(r.categoriaId);
      html += '<div class="item"><div class="ico">🔁</div><div class="cuerpo">' +
        '<div class="titulo">' + esc(r.nombre) + (r.activo ? '' : ' <span class="chip">pausado</span>') + '</div>' +
        '<div class="sub">' + dinero(r.monto, r.moneda) + ' · día ' + r.diaMes + ' de cada mes · ' + esc(c.nombre) + '</div>' +
        '<div class="sub">' + esc(cuentaPorId(r.cuentaId).nombre) + (r.ultimoGenerado ? ' · último: ' + nombreMes(r.ultimoGenerado) : '') + '</div>' +
        '</div><div class="der"><div class="botonera" style="margin:0">' +
        '<button class="btn chico" data-rec="editar" data-id="' + r.id + '">Editar</button>' +
        '<button class="btn chico" data-rec="toggle" data-id="' + r.id + '">' + (r.activo ? 'Pausar' : 'Activar') + '</button>' +
        '<button class="btn chico peligro" data-rec="borrar" data-id="' + r.id + '">Borrar</button>' +
        '</div></div></div>';
    });
    html += '</div>';
  }
  html += '<div class="botonera"><button class="btn primario" id="btn-rec-nuevo">+ Nuevo gasto recurrente</button>' +
    '<button class="btn" id="btn-rec-generar">Generar los meses pendientes</button></div></div>';
  caja.innerHTML = html;

  $('#btn-rec-nuevo', caja).addEventListener('click', function () { abrirFormRecurrente(); });
  $('#btn-rec-generar', caja).addEventListener('click', function () {
    const n = generarRecurrentes();
    render();
    toast(n ? n + ' movimiento(s) generado(s)' : 'No había meses pendientes', 'ok');
  });
  $$('[data-rec]', caja).forEach(function (b) {
    b.addEventListener('click', function () {
      const id = b.getAttribute('data-id');
      const acc = b.getAttribute('data-rec');
      const r = ESTADO.recurrentes.find(function (x) { return x.id === id; });
      if (!r) return;
      if (acc === 'editar') abrirFormRecurrente(id);
      else if (acc === 'toggle') { r.activo = !r.activo; guardarEstado(); render(); }
      else {
        confirmar('Borrar gasto recurrente', 'Se eliminará "' + r.nombre + '" y ya no se generará automáticamente.', 'Borrar').then(function (ok) {
          if (!ok) return;
          ESTADO.recurrentes = ESTADO.recurrentes.filter(function (x) { return x.id !== id; });
          guardarEstado();
          render();
        });
      }
    });
  });
}

function abrirFormRecurrente(id) {
  const r = id ? ESTADO.recurrentes.find(function (x) { return x.id === id; }) : null;
  abrirModal({
    titulo: r ? 'Editar gasto recurrente' : 'Nuevo gasto recurrente',
    cuerpo:
      '<div class="campo"><label for="rc-nombre">Nombre</label><input id="rc-nombre" type="text" required placeholder="Ej.: Alquiler" value="' + esc(r ? r.nombre : '') + '"></div>' +
      '<div class="fila"><div><label for="rc-monto">Monto</label><input id="rc-monto" type="number" step="0.01" min="0" required value="' + (r ? r.monto : '') + '"></div>' +
      '<div><label for="rc-moneda">Moneda</label><select id="rc-moneda">' + opcionesMonedas(r ? r.moneda : ESTADO.moneda) + '</select></div></div>' +
      '<div class="fila"><div><label for="rc-dia">Día del mes</label><input id="rc-dia" type="number" min="1" max="31" required value="' + (r ? r.diaMes : 1) + '"></div>' +
      '<div><label for="rc-categoria">Categoría</label><select id="rc-categoria">' + opcionesCategorias('gasto', r ? r.categoriaId : '') + '</select></div></div>' +
      '<div class="campo"><label for="rc-cuenta">Cuenta</label><select id="rc-cuenta">' + opcionesCuentas(r ? r.cuentaId : (ESTADO.cuentas[0] || {}).id) + '</select></div>',
    botonera: [
      { texto: 'Cancelar' },
      {
        texto: 'Guardar', clase: 'primario',
        alClicar: function (mo) {
          const datos = {
            nombre: $('#rc-nombre').value.trim(),
            tipo: 'gasto',
            monto: Number($('#rc-monto').value),
            moneda: $('#rc-moneda').value,
            diaMes: Math.min(31, Math.max(1, parseInt($('#rc-dia').value, 10) || 1)),
            categoriaId: $('#rc-categoria').value,
            cuentaId: $('#rc-cuenta').value,
            nota: $('#rc-nombre').value.trim()
          };
          if (!datos.nombre) { toast('Escribe un nombre.', 'mal'); return; }
          if (!datos.monto || datos.monto <= 0) { toast('Escribe un monto mayor que cero.', 'mal'); return; }
          if (r) Object.assign(r, datos);
          else {
            datos.id = uid('r');
            datos.activo = true;
            datos.desde = mesActualISO();
            datos.ultimoGenerado = '';
            ESTADO.recurrentes.push(datos);
          }
          guardarEstado();
          mo.cerrar();
          generarRecurrentes();
          render();
          toast('Gasto recurrente guardado', 'ok');
        }
      }
    ]
  });
}

/* ---------- metas de ahorro ---------- */

function renderMetas(caja) {
  let html = '<div class="seccion tarjeta"><h3>🎯 Metas de ahorro <span class="contador">' + ESTADO.metas.length + '</span></h3>';
  if (!ESTADO.metas.length) {
    html += '<div class="vacio">Sin metas de ahorro.</div>';
  } else {
    html += '<div class="lista">';
    ESTADO.metas.forEach(function (m) {
      const ahorrado = ahorroDe(m);
      const pctv = m.objetivo > 0 ? (ahorrado / m.objetivo) * 100 : 0;
      html += '<div class="item"><div class="ico">🎯</div><div class="cuerpo">' +
        '<div class="titulo">' + esc(m.nombre) + '</div>' +
        '<div class="sub">' + dinero(ahorrado, m.moneda) + ' de ' + dinero(m.objetivo, m.moneda) + ' · objetivo ' + fechaCorta(m.fechaObjetivo) + '</div>' +
        '<div class="barra" style="margin-top:6px"><i class="' + (pctv >= 100 ? 'ok' : '') + '" style="width:' + Math.min(100, pctv) + '%"></i></div>' +
        '<div class="sub">' + numero(pctv, 0) + '% completado</div>' +
        '</div><div class="der"><div class="botonera" style="margin:0">' +
        '<button class="btn chico ok" data-meta="depositar" data-id="' + m.id + '">+ Depositar</button>' +
        '<button class="btn chico" data-meta="editar" data-id="' + m.id + '">Editar</button>' +
        '<button class="btn chico peligro" data-meta="borrar" data-id="' + m.id + '">Borrar</button>' +
        '</div></div></div>';
    });
    html += '</div>';
  }
  html += '<div class="botonera"><button class="btn primario" id="btn-meta-nueva">+ Nueva meta</button></div></div>';
  caja.innerHTML = html;

  $('#btn-meta-nueva', caja).addEventListener('click', function () { abrirFormMeta(); });
  $$('[data-meta]', caja).forEach(function (b) {
    b.addEventListener('click', function () {
      const id = b.getAttribute('data-id');
      const acc = b.getAttribute('data-meta');
      if (acc === 'editar') abrirFormMeta(id);
      else if (acc === 'depositar') abrirDepositoMeta(id);
      else {
        confirmar('Borrar meta', 'Se eliminará la meta y sus depósitos.', 'Borrar').then(function (ok) {
          if (!ok) return;
          ESTADO.metas = ESTADO.metas.filter(function (x) { return x.id !== id; });
          guardarEstado();
          render();
        });
      }
    });
  });
}

function abrirFormMeta(id) {
  const m = id ? ESTADO.metas.find(function (x) { return x.id === id; }) : null;
  abrirModal({
    titulo: m ? 'Editar meta' : 'Nueva meta de ahorro',
    cuerpo:
      '<div class="campo"><label for="mt-nombre">Nombre de la meta</label><input id="mt-nombre" type="text" required placeholder="Ej.: Fondo de emergencia" value="' + esc(m ? m.nombre : '') + '"></div>' +
      '<div class="fila"><div><label for="mt-objetivo">Monto objetivo</label><input id="mt-objetivo" type="number" step="0.01" min="0" required value="' + (m ? m.objetivo : '') + '"></div>' +
      '<div><label for="mt-moneda">Moneda</label><select id="mt-moneda">' + opcionesMonedas(m ? m.moneda : ESTADO.moneda) + '</select></div></div>' +
      '<div class="campo"><label for="mt-fecha">Fecha objetivo</label><input id="mt-fecha" type="date" value="' + esc(m ? (m.fechaObjetivo || '') : '') + '"></div>',
    botonera: [
      { texto: 'Cancelar' },
      {
        texto: 'Guardar', clase: 'primario',
        alClicar: function (mo) {
          const datos = {
            nombre: $('#mt-nombre').value.trim(),
            objetivo: Number($('#mt-objetivo').value),
            moneda: $('#mt-moneda').value,
            fechaObjetivo: $('#mt-fecha').value
          };
          if (!datos.nombre) { toast('Escribe un nombre.', 'mal'); return; }
          if (!datos.objetivo || datos.objetivo <= 0) { toast('Escribe un monto objetivo mayor que cero.', 'mal'); return; }
          if (m) Object.assign(m, datos);
          else {
            datos.id = uid('m');
            datos.depositos = [];
            ESTADO.metas.push(datos);
          }
          guardarEstado();
          mo.cerrar();
          render();
          toast('Meta guardada', 'ok');
        }
      }
    ]
  });
}

function abrirDepositoMeta(id) {
  const m = ESTADO.metas.find(function (x) { return x.id === id; });
  if (!m) return;
  abrirModal({
    titulo: 'Depositar en "' + m.nombre + '"',
    cuerpo:
      '<div class="fila"><div><label for="dp-monto">Monto</label><input id="dp-monto" type="number" step="0.01" min="0" required placeholder="0.00"></div>' +
      '<div><label for="dp-fecha">Fecha</label><input id="dp-fecha" type="date" value="' + hoyISO() + '"></div></div>' +
      '<div class="pequeno">Hoy llevas ' + dinero(ahorroDe(m), m.moneda) + ' de ' + dinero(m.objetivo, m.moneda) + '.</div>',
    botonera: [
      { texto: 'Cancelar' },
      {
        texto: 'Depositar', clase: 'ok',
        alClicar: function (mo) {
          const monto = Number($('#dp-monto').value);
          if (!monto || monto <= 0) { toast('Escribe un monto mayor que cero.', 'mal'); return; }
          m.depositos = m.depositos || [];
          m.depositos.push({ fecha: $('#dp-fecha').value || hoyISO(), monto: monto });
          guardarEstado();
          mo.cerrar();
          render();
          toast('Depósito registrado', 'ok');
        }
      }
    ]
  });
}

/* ---------- CSV ---------- */

function renderCSV(caja) {
  let html = '<div class="seccion tarjeta"><h3>📄 Importar / exportar CSV</h3>' +
    '<div class="pequeno mb">El CSV se abre con Excel o Google Sheets. Está separado por punto y coma para que las tildes y las comas no se mezclen.</div>' +
    '<div class="botonera">' +
    '<button class="btn primario" id="btn-csv-export">⬇️ Exportar movimientos (CSV)</button>' +
    '<button class="btn" id="btn-csv-import">⬆️ Importar movimientos (CSV)</button>' +
    '</div>' +
    '<div class="mt"><div class="fila-info"><span>Movimientos registrados</span><b>' + ESTADO.movimientos.length + '</b></div>' +
    '<div class="fila-info"><span>Se exportarán (filtro actual)</span><b>' + movimientosFiltrados().length + '</b></div></div>' +
    '</div>';
  caja.innerHTML = html;

  $('#btn-csv-export', caja).addEventListener('click', exportarCSV);
  $('#btn-csv-import', caja).addEventListener('click', abrirImportarCSV);
}

function exportarCSV() {
  const lista = movimientosFiltrados();
  if (!lista.length) { toast('No hay movimientos para exportar con este filtro.', 'mal'); return; }
  const filas = [['tipo', 'monto', 'moneda', 'fecha', 'categoria', 'cuenta', 'nota', 'estado']];
  lista.forEach(function (m) {
    filas.push([
      m.tipo === 'ingreso' ? 'ingreso' : 'gasto',
      numero(m.monto, 2).replace(',', '.'),
      m.moneda,
      m.fecha,
      categoriaPorId(m.categoriaId).nombre,
      cuentaPorId(m.cuentaId).nombre,
      m.nota || '',
      m.estado
    ]);
  });
  const csv = '\uFEFF' + filas.map(function (f) { return f.map(csvCampo).join(';'); }).join('\r\n');
  descargarArchivo('movimientos-' + slugFecha() + '.csv', csv, 'text/csv;charset=utf-8');
  toast('CSV exportado (' + lista.length + ' movimientos)', 'ok');
}

function abrirImportarCSV() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.csv,text/csv,text/plain';
  input.addEventListener('change', function () {
    const f = input.files && input.files[0];
    if (!f) return;
    const lector = new FileReader();
    lector.onload = function (ev) { prepararImportarCSV(String(ev.target.result)); };
    lector.readAsText(f, 'utf-8');
  });
  input.click();
}

function prepararImportarCSV(texto) {
  const filas = texto.split(/\r?\n/).filter(function (l) { return l.trim() !== ''; });
  if (!filas.length) { toast('El archivo está vacío.', 'mal'); return; }

  function partir(linea) {
    const salida = [];
    let actual = '';
    let enComillas = false;
    for (let i = 0; i < linea.length; i++) {
      const c = linea[i];
      if (c === '"') {
        if (enComillas && linea[i + 1] === '"') { actual += '"'; i++; }
        else enComillas = !enComillas;
      } else if (c === ';' && !enComillas) { salida.push(actual); actual = ''; }
      else actual += c;
    }
    salida.push(actual);
    return salida.map(function (s) { return s.trim(); });
  }

  let cabeceras = partir(filas[0]).map(function (s) { return s.toLowerCase(); });
  let inicio = 1;
  if (!cabeceras.indexOf('tipo')) {
    /* el archivo trae encabezados */
  } else {
    cabeceras = ['tipo', 'monto', 'moneda', 'fecha', 'categoria', 'cuenta', 'nota', 'estado'];
    inicio = 0;
  }

  const registros = [];
  for (let i = inicio; i < filas.length; i++) {
    const c = partir(filas[i]);
    const obj = {};
    cabeceras.forEach(function (h, j) { obj[h] = c[j] !== undefined ? c[j] : ''; });
    if (!obj.tipo && !obj.monto) continue;
    registros.push(obj);
  }

  if (!registros.length) { toast('No se encontraron filas para importar.', 'mal'); return; }

  const api = abrirModal({
    titulo: 'Importar movimientos desde CSV',
    cuerpo:
      '<div class="aviso-caja mb">Se detectaron <b>' + registros.length + '</b> fila(s). ' +
      'Se añadirán a tus movimientos actuales <b>sin borrar nada</b> y sin duplicar: si ya existe un movimiento con la misma fecha, tipo, monto y nota, se omite.</div>' +
      '<div class="desplazable"><table class="tabla"><thead><tr><th>Tipo</th><th class="num">Monto</th><th>Fecha</th><th>Categoría</th></tr></thead><tbody>' +
      registros.slice(0, 8).map(function (r) {
        return '<tr><td>' + esc(r.tipo || '—') + '</td><td class="num">' + esc(r.monto || '0') + '</td><td>' + esc(r.fecha || '—') + '</td><td>' + esc(r.categoria || '—') + '</td></tr>';
      }).join('') +
      '</tbody></table></div>' +
      (registros.length > 8 ? '<div class="pequeno mt">… y ' + (registros.length - 8) + ' fila(s) más.</div>' : ''),
    botonera: [
      { texto: 'Cancelar' },
      {
        texto: 'Importar', clase: 'primario',
        alClicar: function (mo) {
          let nuevos = 0, omitidos = 0;
          registros.forEach(function (r) {
            const tipo = (r.tipo || 'gasto').toLowerCase().indexOf('ing') >= 0 ? 'ingreso' : 'gasto';
            const monto = Number(String(r.monto || '0').replace(',', '.'));
            if (!monto || !r.fecha) { omitidos++; return; }
            const fecha = normalizarFecha(r.fecha);
            if (!fecha) { omitidos++; return; }
            const nota = r.nota || '';
            const existe = ESTADO.movimientos.some(function (m) {
              return m.fecha === fecha && m.tipo === tipo && redondear2(m.monto) === redondear2(monto) && (m.nota || '') === nota;
            });
            if (existe) { omitidos++; return; }
            let catId = '';
            const cat = ESTADO.categorias.find(function (c) { return c.nombre.toLowerCase() === String(r.categoria || '').toLowerCase(); });
            if (cat) catId = cat.id;
            else {
              if (r.categoria) {
                const nueva = { id: uid('c'), nombre: r.categoria, tipo: tipo, icono: tipo === 'ingreso' ? '💰' : '➖', color: '#6b7280' };
                ESTADO.categorias.push(nueva);
                catId = nueva.id;
              }
            }
            let cuentaId = '';
            const cue = ESTADO.cuentas.find(function (c) { return c.nombre.toLowerCase() === String(r.cuenta || '').toLowerCase(); });
            if (cue) cuentaId = cue.id;
            else if (r.cuenta) {
              const nueva = { id: uid('k'), nombre: r.cuenta, tipo: 'otro' };
              ESTADO.cuentas.push(nueva);
              cuentaId = nueva.id;
            }
            ESTADO.movimientos.push({
              id: uid('m'), tipo: tipo, monto: redondear2(monto),
              moneda: (ESTADO.monedas[r.moneda] ? r.moneda : ESTADO.moneda),
              fecha: fecha, categoriaId: catId, cuentaId: cuentaId, nota: nota,
              estado: r.estado === 'pendiente' ? 'pendiente' : 'pagado',
              comprobante: null, recurrenteId: null, creado: ahoraISO(), modificado: ahoraISO()
            });
            nuevos++;
          });
          guardarEstado();
          mo.cerrar();
          render();
          toast('Importados ' + nuevos + ' movimiento(s)' + (omitidos ? ', omitidos ' + omitidos : ''), 'ok');
        }
      }
    ]
  });
  void api;
}

function normalizarFecha(v) {
  const s = String(v || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const p = s.split(/[-\/]/).map(function (x) { return x.trim(); });
  if (p.length === 3) {
    if (p[0].length === 4) return p[0] + '-' + pad2(Number(p[1])) + '-' + pad2(Number(p[2]));
    if (p[2].length === 4) return p[2] + '-' + pad2(Number(p[1])) + '-' + pad2(Number(p[0]));
  }
  return null;
}

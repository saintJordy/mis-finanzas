/* Pestaña de ingresos y gastos: formulario rápido, filtros, edición y foto de comprobante. */

const filtroMov = {
  mes: mesActualISO(),
  tipo: 'todos',
  categoria: '',
  busqueda: ''
};

function movimientosFiltrados() {
  let lista = ESTADO.movimientos.slice();
  if (filtroMov.mes === '__todos__') {
    /* se usan todos */
  } else if (filtroMov.mes) {
    const m = filtroMov.mes;
    lista = lista.filter(function (x) { return mesISO(x.fecha) === m; });
  }
  if (filtroMov.tipo !== 'todos') lista = lista.filter(function (x) { return x.tipo === filtroMov.tipo; });
  if (filtroMov.categoria) lista = lista.filter(function (x) { return x.categoriaId === filtroMov.categoria; });
  if (filtroMov.busqueda) {
    const q = filtroMov.busqueda.toLowerCase();
    lista = lista.filter(function (x) {
      const c = categoriaPorId(x.categoriaId).nombre.toLowerCase();
      const k = cuentaPorId(x.cuentaId).nombre.toLowerCase();
      return (x.nota || '').toLowerCase().indexOf(q) >= 0 || c.indexOf(q) >= 0 || k.indexOf(q) >= 0;
    });
  }
  return lista.sort(function (a, b) { return a.fecha < b.fecha ? 1 : (a.fecha > b.fecha ? -1 : 0); });
}

function renderMovimientos() {
  const cont = $('#vista-movimientos');
  if (!cont) return;
  const lista = movimientosFiltrados();
  const tot = totalesDe(lista, ESTADO.moneda);

  let html = '';

  html += '<div class="seccion grid g3">';
  html += '<div class="kpi"><div class="etq">Ingresos del filtro</div><div class="val ok">' + dinero(tot.ingresos, ESTADO.moneda) + '</div></div>';
  html += '<div class="kpi"><div class="etq">Gastos del filtro</div><div class="val mal">' + dinero(tot.gastos, ESTADO.moneda) + '</div></div>';
  html += '<div class="kpi"><div class="etq">Balance</div><div class="val ' + (tot.balance >= 0 ? 'ok' : 'mal') + '">' + dinero(tot.balance, ESTADO.moneda) + '</div></div>';
  html += '</div>';

  /* Registro rápido, arriba de la lista */
  html += '<div class="seccion tarjeta"><h3>➕ Registrar</h3>' +
    '<div class="botonera">' +
      '<button type="button" class="btn peligro" id="mov-gasto">💸 Nuevo gasto</button>' +
      '<button type="button" class="btn ok" id="mov-ingreso">💰 Nuevo ingreso</button>' +
    '</div>' +
  '</div>';

  html += '<div class="seccion tarjeta"><h3>Filtros <span class="contador">' + lista.length + ' movimiento(s)</span></h3>';
  html += '<div class="fila">';
  html += '<div><label for="f-mes">Mes</label><select id="f-mes">' +
    '<option value="__todos__"' + (filtroMov.mes === '__todos__' ? ' selected' : '') + '>Todos los meses</option>' +
    opcionesMeses(filtroMov.mes) + '</select></div>';
  html += '<div><label for="f-tipo">Tipo</label><select id="f-tipo">' +
    '<option value="todos"' + (filtroMov.tipo === 'todos' ? ' selected' : '') + '>Todos</option>' +
    '<option value="ingreso"' + (filtroMov.tipo === 'ingreso' ? ' selected' : '') + '>Ingresos</option>' +
    '<option value="gasto"' + (filtroMov.tipo === 'gasto' ? ' selected' : '') + '>Gastos</option></select></div>';
  html += '<div><label for="f-cat">Categoría</label><select id="f-cat"><option value="">Todas</option>' +
    ESTADO.categorias.map(function (c) {
      return '<option value="' + esc(c.id) + '"' + (filtroMov.categoria === c.id ? ' selected' : '') + '>' + esc(c.nombre) + '</option>';
    }).join('') + '</select></div>';
  html += '<div><label for="f-bus">Buscar</label><input id="f-bus" type="text" placeholder="nota, categoría o cuenta" value="' + esc(filtroMov.busqueda) + '"></div>';
  html += '</div>';
  html += '<div class="botonera"><button class="btn" id="btn-limpiar-filtros">Limpiar filtros</button>' +
    '<button class="btn" id="btn-exportar-csv">Exportar CSV</button>' +
    '<button class="btn" id="btn-importar-csv">Importar CSV</button></div>';
  html += '</div>';

  html += '<div class="seccion">';
  if (!lista.length) {
    html += '<div class="vacio">No hay movimientos con estos filtros.<br>Toca <b>Nuevo gasto</b> o <b>Nuevo ingreso</b> para registrar el primero.</div>';
  } else {
    html += '<div class="lista">';
    lista.forEach(function (m) {
      const c = categoriaPorId(m.categoriaId);
      const k = cuentaPorId(m.cuentaId);
      const valor = convertir(m.monto, m.moneda, ESTADO.moneda);
      html += '<div class="item" data-mov="' + m.id + '">' +
        '<div class="ico" style="background:' + (c.color || '#2f5bea') + '22;color:' + (c.color || '#2f5bea') + '">' + (c.icono || '•') + '</div>' +
        '<div class="cuerpo">' +
          '<div class="titulo">' + esc(m.nota || c.nombre) + '</div>' +
          '<div class="sub">' + esc(c.nombre) + ' · ' + esc(k.nombre) + ' · ' + fechaCorta(m.fecha) + '</div>' +
          '<div class="sub">' + (m.moneda !== ESTADO.moneda ? '<span class="chip">' + esc(simboloMoneda(m.moneda)) + ' ' + numero(m.monto) + '</span> ' : '') +
            (m.estado === 'pendiente' ? '<span class="chip aviso">Pendiente</span>' : '') +
            (m.comprobante ? '<span class="chip pri">Comprobante</span>' : '') + '</div>' +
        '</div>' +
        '<div class="der">' +
          '<div class="monto ' + (m.tipo === 'ingreso' ? 'ok' : 'mal') + '">' + (m.tipo === 'ingreso' ? '+' : '−') + dinero(valor, ESTADO.moneda) + '</div>' +
          '<div class="botonera" style="margin:0">' +
            '<button class="btn chico" data-accion="editar" data-id="' + m.id + '">Editar</button>' +
            '<button class="btn chico" data-accion="estado" data-id="' + m.id + '">' + (m.estado === 'pagado' ? 'Pendiente' : 'Marcar pagado') + '</button>' +
            '<button class="btn chico peligro" data-accion="borrar" data-id="' + m.id + '">Borrar</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    });
    html += '</div>';
  }
  html += '</div>';

  cont.innerHTML = html;

  $('#f-mes').addEventListener('change', function (e) { filtroMov.mes = e.target.value; render(); });
  $('#f-tipo').addEventListener('change', function (e) { filtroMov.tipo = e.target.value; render(); });
  $('#f-cat').addEventListener('change', function (e) { filtroMov.categoria = e.target.value; render(); });
  let t = null;
  $('#f-bus').addEventListener('input', function (e) {
    clearTimeout(t);
    const v = e.target.value;
    t = setTimeout(function () { filtroMov.busqueda = v; render(); }, 300);
  });
  $('#btn-limpiar-filtros').addEventListener('click', function () {
    filtroMov.mes = mesActualISO(); filtroMov.tipo = 'todos'; filtroMov.categoria = ''; filtroMov.busqueda = '';
    render();
  });
  $('#btn-exportar-csv').addEventListener('click', exportarCSV);
  $('#btn-importar-csv').addEventListener('click', abrirImportarCSV);
  $('#mov-gasto').addEventListener('click', function () { abrirFormMovimiento(null, 'gasto'); });
  $('#mov-ingreso').addEventListener('click', function () { abrirFormMovimiento(null, 'ingreso'); });

  $$('[data-accion]', cont).forEach(function (b) {
    b.addEventListener('click', function () {
      const id = b.getAttribute('data-id');
      const acc = b.getAttribute('data-accion');
      if (acc === 'editar') abrirFormMovimiento(id);
      else if (acc === 'estado') {
        const m = ESTADO.movimientos.find(function (x) { return x.id === id; });
        if (m) {
          actualizarMovimiento(id, { estado: m.estado === 'pagado' ? 'pendiente' : 'pagado' });
          render();
        }
      } else if (acc === 'borrar') {
        confirmar('Borrar movimiento', 'Se eliminará este movimiento y no se podrá recuperar (salvo que tengas una copia de seguridad).', 'Borrar')
          .then(function (ok) { if (ok) { eliminarMovimiento(id); render(); toast('Movimiento borrado', 'ok'); } });
      }
    });
  });
}

/* ---------- formulario de alta / edición ---------- */

function abrirFormMovimiento(id, tipoPorDefecto) {
  const m = id ? ESTADO.movimientos.find(function (x) { return x.id === id; }) : null;
  const tipo = m ? m.tipo : (tipoPorDefecto || 'gasto');

  let cuerpo = '<form id="form-mov" autocomplete="off">' +
    '<div class="interruptor mb" id="fm-tipo" style="width:100%">' +
      '<button type="button" data-v="gasto" class="' + (tipo === 'gasto' ? 'activo' : '') + '" style="flex:1">Gasto</button>' +
      '<button type="button" data-v="ingreso" class="' + (tipo === 'ingreso' ? 'activo' : '') + '" style="flex:1">Ingreso</button>' +
    '</div>' +
    '<input type="hidden" id="fm-id" value="' + esc(id || '') + '">' +
    '<input type="hidden" id="fm-tipo-val" value="' + tipo + '">' +
    '<div class="fila">' +
      '<div><label for="fm-monto">Monto</label><input id="fm-monto" type="number" inputmode="decimal" step="0.01" min="0" required placeholder="0.00" value="' + (m ? m.monto : '') + '"></div>' +
      '<div><label for="fm-moneda">Moneda</label><select id="fm-moneda">' + opcionesMonedas(m ? m.moneda : ESTADO.moneda) + '</select></div>' +
    '</div>' +
    '<div class="fila">' +
      '<div><label for="fm-fecha">Fecha</label><input id="fm-fecha" type="date" required value="' + esc(m ? m.fecha : hoyISO()) + '"></div>' +
      '<div><label for="fm-estado">Estado</label><select id="fm-estado">' +
        '<option value="pagado"' + (!m || m.estado === 'pagado' ? ' selected' : '') + '>Pagado / cobrado</option>' +
        '<option value="pendiente"' + (m && m.estado === 'pendiente' ? ' selected' : '') + '>Pendiente</option>' +
      '</select></div>' +
    '</div>' +
    '<div class="campo"><label for="fm-categoria">Categoría</label><select id="fm-categoria">' + opcionesCategorias(tipo, m ? m.categoriaId : '') + '</select></div>' +
    '<div class="campo"><label for="fm-cuenta">Cuenta o banco</label><select id="fm-cuenta">' + opcionesCuentas(m ? m.cuentaId : (ESTADO.cuentas[0] || {}).id) + '</select></div>' +
    '<div class="campo"><label for="fm-nota">Nota</label><input id="fm-nota" type="text" placeholder="Ej.: compra del súper" value="' + esc(m ? m.nota : '') + '"></div>' +
    '<div class="campo"><label>Comprobante (foto)</label>' +
      '<div id="fm-foto-zona" class="marco-foto">' +
        '<div id="fm-foto-vista"></div>' +
        '<div style="margin-top:8px"><button type="button" class="btn chico" id="fm-foto-btn">📷 Tomar o elegir foto</button> ' +
        '<button type="button" class="btn chico peligro" id="fm-foto-quitar">Quitar</button></div>' +
        '<input type="file" id="fm-foto" accept="image/*" class="sr">' +
      '</div>' +
    '</div>' +
    '</form>';

  let foto = m ? m.comprobante : null;

  const api = abrirModal({
    titulo: m ? 'Editar movimiento' : 'Nuevo movimiento',
    icono: m ? '✏️' : '➕',
    cuerpo: cuerpo,
    botonera: [
      { texto: 'Cancelar' },
      {
        texto: m ? 'Guardar cambios' : 'Guardar', clase: 'primario',
        alClicar: function (mo) {
          const form = $('#form-mov');
          if (!form.reportValidity()) return;
          const datos = {
            tipo: $('#fm-tipo-val').value,
            monto: Number($('#fm-monto').value),
            moneda: $('#fm-moneda').value,
            fecha: $('#fm-fecha').value,
            estado: $('#fm-estado').value,
            categoriaId: $('#fm-categoria').value,
            cuentaId: $('#fm-cuenta').value,
            nota: $('#fm-nota').value.trim(),
            comprobante: foto
          };
          if (!datos.monto || datos.monto <= 0) { toast('Escribe un monto mayor que cero.', 'mal'); return; }
          if (m) { actualizarMovimiento(m.id, datos); toast('Movimiento actualizado', 'ok'); }
          else { crearMovimiento(datos); toast('Movimiento guardado', 'ok'); }
          mo.cerrar();
          render();
        }
      }
    ]
  });

  function pintarFoto() {
    const zona = $('#fm-foto-vista');
    if (!zona) return;
    zona.innerHTML = foto
      ? '<img class="miniatura" src="' + foto + '" alt="Comprobante"> <span class="pequeno">Foto adjunta (se guarda comprimida)</span>'
      : '<span class="pequeno">Sin foto. Se guarda comprimida para no ocupar espacio.</span>';
  }
  pintarFoto();

  $$('#fm-tipo button', api.elemento).forEach(function (b) {
    b.addEventListener('click', function () {
      $$('#fm-tipo button', api.elemento).forEach(function (x) { x.classList.remove('activo'); });
      b.classList.add('activo');
      $('#fm-tipo-val').value = b.getAttribute('data-v');
      const sel = $('#fm-categoria');
      sel.innerHTML = opcionesCategorias(b.getAttribute('data-v'), sel.value);
    });
  });

  $('#fm-foto-btn', api.elemento).addEventListener('click', function () { $('#fm-foto', api.elemento).click(); });
  $('#fm-foto-quitar', api.elemento).addEventListener('click', function () { foto = null; pintarFoto(); });
  $('#fm-foto', api.elemento).addEventListener('change', function (e) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const lector = new FileReader();
    lector.onload = function (ev) {
      comprimirFoto(ev.target.result).then(function (comprimida) {
        foto = comprimida;
        pintarFoto();
        toast('Foto lista para guardar', 'ok');
      });
    };
    lector.readAsDataURL(f);
  });
}

/* Reduce la foto a un tamaño razonable (JPEG comprimido) para no llenar el almacenamiento. */
function comprimirFoto(dataUrl) {
  return new Promise(function (resolver) {
    const img = new Image();
    img.onload = function () {
      const maxLado = 900;
      let w = img.width, h = img.height;
      if (w > maxLado || h > maxLado) {
        const factor = Math.min(maxLado / w, maxLado / h);
        w = Math.round(w * factor);
        h = Math.round(h * factor);
      }
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      resolver(c.toDataURL('image/jpeg', 0.6));
    };
    img.onerror = function () { resolver(dataUrl); };
    img.src = dataUrl;
  });
}

/* Reportes: consolidado del periodo, vista A4 imprimible, PDF y botones de compartir. */

const filtroReporte = {
  modo: 'mes',
  mes: mesActualISO(),
  desde: mesActualISO() + '-01',
  hasta: hoyISO()
};

function rangoReporte() {
  if (filtroReporte.modo === 'rango') return { desde: filtroReporte.desde, hasta: filtroReporte.hasta };
  const m = filtroReporte.mes;
  const ultimo = new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0).getDate();
  return { desde: m + '-01', hasta: m + '-' + pad2(ultimo) };
}

function textoResumenReporte() {
  const r = rangoReporte();
  const movs = movimientosEntre(r.desde, r.hasta);
  const t = totalesDe(movs, ESTADO.moneda);
  const etiqueta = filtroReporte.modo === 'rango'
    ? 'del ' + fechaCorta(r.desde) + ' al ' + fechaCorta(r.hasta)
    : 'de ' + nombreMes(filtroReporte.mes);
  const lineas = [
    'Mis Finanzas — resumen ' + etiqueta,
    '',
    'Ingresos: ' + dinero(t.ingresos, ESTADO.moneda),
    'Gastos: ' + dinero(t.gastos, ESTADO.moneda),
    'Balance: ' + dinero(t.balance, ESTADO.moneda),
    ''
  ];
  const cats = desglosePorCategoria(movs, 'gasto', ESTADO.moneda);
  if (cats.length) {
    lineas.push('Gastos por categoría:');
    cats.forEach(function (c) { lineas.push('• ' + c.nombre + ': ' + dinero(c.total, ESTADO.moneda)); });
    lineas.push('');
  }
  const saldo = totalDeudas(ESTADO.moneda);
  lineas.push('Saldo de deudas pendiente: ' + dinero(saldo, ESTADO.moneda));
  const prox = proximosVencimientos(3);
  if (prox.length) {
    lineas.push('Próximos vencimientos:');
    prox.forEach(function (p) {
      lineas.push('• ' + p.deuda.acreedor + ' cuota ' + p.cuota.n + ' — ' + fechaCorta(p.cuota.fecha) + ' — ' + dinero(convertir(p.cuota.monto, p.deuda.moneda, ESTADO.moneda), ESTADO.moneda));
    });
  }
  lineas.push('');
  lineas.push('Generado desde la app Mis Finanzas.');
  return lineas.join('\n');
}

/* Datos del reporte: los usa la vista A4 (HTML) y también el PDF descargable,
   para que ambos muestren exactamente lo mismo. */
function datosReporte() {
  const r = rangoReporte();
  const movs = movimientosEntre(r.desde, r.hasta).sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });
  const t = totalesDe(movs, ESTADO.moneda);
  const etiqueta = filtroReporte.modo === 'rango'
    ? 'Del ' + fechaCorta(r.desde) + ' al ' + fechaCorta(r.hasta)
    : nombreMes(filtroReporte.mes);

  const evolucion = [];
  for (let i = 5; i >= 0; i--) {
    const mes = desplazarMes(filtroReporte.mes, -i);
    const t2 = totalesDe(movimientosDe(mes), ESTADO.moneda);
    evolucion.push({ mes: mes, etiqueta: MESES_CORTOS[Number(mes.slice(5, 7)) - 1], ingresos: t2.ingresos, gastos: t2.gastos });
  }

  const deudas = ESTADO.deudas.map(function (d) {
    const plan = planDeCuotas(d);
    return {
      acreedor: d.acreedor, numCuotas: d.numCuotas, pagadas: plan.pagadas,
      total: convertir(plan.total, d.moneda, ESTADO.moneda),
      pagado: convertir(plan.pagado, d.moneda, ESTADO.moneda),
      resta: convertir(plan.resta, d.moneda, ESTADO.moneda)
    };
  });

  const vencimientos = proximosVencimientos(8).map(function (p) {
    return {
      acreedor: p.deuda.acreedor, cuota: p.cuota.n + ' de ' + p.deuda.numCuotas,
      fecha: fechaCorta(p.cuota.fecha), monto: convertir(p.cuota.monto, p.deuda.moneda, ESTADO.moneda)
    };
  });

  return {
    rango: r,
    movimientos: movs,
    totales: t,
    etiqueta: etiqueta,
    evolucion: evolucion,
    catsGasto: desglosePorCategoria(movs, 'gasto', ESTADO.moneda),
    catsIngreso: desglosePorCategoria(movs, 'ingreso', ESTADO.moneda),
    deudas: deudas,
    vencimientos: vencimientos,
    saldoDeudas: totalDeudas(ESTADO.moneda),
    moneda: {
      codigo: ESTADO.moneda,
      nombre: ESTADO.monedas[ESTADO.moneda].nombre,
      simbolo: simboloMoneda(ESTADO.moneda)
    }
  };
}

function construirReporteHTML() {
  const d = datosReporte();
  const movs = d.movimientos;
  const t = d.totales;
  const etiqueta = d.etiqueta;
  const evolucion = d.evolucion;
  const cats = d.catsGasto;
  const catsIng = d.catsIngreso;

  let h = '';

  h += '<div class="rep-enc">' +
    '<h1>Mis Finanzas — reporte consolidado</h1>' +
    '<div class="linea">Periodo: ' + esc(etiqueta) + ' · Moneda: ' + esc(d.moneda.nombre) + ' (' + esc(d.moneda.simbolo) + ') · Generado el ' + fechaCorta(hoyISO()) + '</div>' +
    '</div>';

  h += '<div class="rep-seccion"><h2>Totales del periodo</h2><div class="rep-kpis">' +
    '<div class="rep-kpi"><div class="e">Ingresos</div><div class="v">' + dinero(t.ingresos, ESTADO.moneda) + '</div></div>' +
    '<div class="rep-kpi"><div class="e">Gastos</div><div class="v">' + dinero(t.gastos, ESTADO.moneda) + '</div></div>' +
    '<div class="rep-kpi"><div class="e">Balance</div><div class="v">' + dinero(t.balance, ESTADO.moneda) + '</div></div>' +
    '<div class="rep-kpi"><div class="e">Saldo de deudas</div><div class="v">' + dinero(d.saldoDeudas, ESTADO.moneda) + '</div></div>' +
    '</div></div>';

  h += '<div class="rep-seccion"><h2>Evolución de los últimos 6 meses</h2>' + graficaEvolucion(evolucion) + '</div>';

  h += '<div class="rep-seccion"><h2>Gastos por categoría</h2>';
  if (cats.length) {
    h += '<div class="desplazable"><table class="rep-tabla"><thead><tr><th>Categoría</th><th class="num">Movimientos</th><th class="num">Total</th></tr></thead><tbody>';
    cats.forEach(function (c) {
      h += '<tr><td>' + esc(c.nombre) + '</td><td class="num">' + c.cuenta + '</td><td class="num">' + dinero(c.total, ESTADO.moneda) + '</td></tr>';
    });
    h += '<tr><td><b>Total</b></td><td class="num"></td><td class="num"><b>' + dinero(t.gastos, ESTADO.moneda) + '</b></td></tr></tbody></table></div>';
  } else {
    h += '<p>Sin gastos registrados en el periodo.</p>';
  }
  h += '</div>';

  h += '<div class="rep-seccion"><h2>Ingresos por categoría</h2>';
  if (catsIng.length) {
    h += '<div class="desplazable"><table class="rep-tabla"><thead><tr><th>Categoría</th><th class="num">Total</th></tr></thead><tbody>';
    catsIng.forEach(function (c) { h += '<tr><td>' + esc(c.nombre) + '</td><td class="num">' + dinero(c.total, ESTADO.moneda) + '</td></tr>'; });
    h += '<tr><td><b>Total</b></td><td class="num"><b>' + dinero(t.ingresos, ESTADO.moneda) + '</b></td></tr></tbody></table></div>';
  } else {
    h += '<p>Sin ingresos registrados en el periodo.</p>';
  }
  h += '</div>';

  h += '<div class="rep-seccion"><h2>Movimientos del periodo (' + movs.length + ')</h2>';
  if (movs.length) {
    h += '<div class="desplazable"><table class="rep-tabla"><thead><tr><th>Fecha</th><th>Tipo</th><th>Categoría</th><th>Cuenta</th><th>Nota</th><th class="num">Monto</th></tr></thead><tbody>';
    movs.forEach(function (m) {
      const c = categoriaPorId(m.categoriaId);
      h += '<tr><td>' + fechaCorta(m.fecha) + '</td><td>' + (m.tipo === 'ingreso' ? 'Ingreso' : 'Gasto') + '</td>' +
        '<td>' + esc(c.nombre) + '</td><td>' + esc(cuentaPorId(m.cuentaId).nombre) + '</td>' +
        '<td>' + esc(m.nota || '') + '</td><td class="num">' + (m.tipo === 'ingreso' ? '' : '−') + dinero(convertir(m.monto, m.moneda, ESTADO.moneda), ESTADO.moneda) + '</td></tr>';
    });
    h += '</tbody></table></div>';
  } else {
    h += '<p>No hay movimientos en el periodo.</p>';
  }
  h += '</div>';

  h += '<div class="rep-seccion"><h2>Estado de las deudas</h2>';
  if (d.deudas.length) {
    h += '<div class="desplazable"><table class="rep-tabla"><thead><tr><th>Acreedor</th><th class="num">Cuotas</th><th class="num">Total</th><th class="num">Pagado</th><th class="num">Saldo</th></tr></thead><tbody>';
    d.deudas.forEach(function (x) {
      h += '<tr><td>' + esc(x.acreedor) + '</td><td class="num">' + x.pagadas + '/' + x.numCuotas + '</td>' +
        '<td class="num">' + dinero(x.total, ESTADO.moneda) + '</td>' +
        '<td class="num">' + dinero(x.pagado, ESTADO.moneda) + '</td>' +
        '<td class="num">' + dinero(x.resta, ESTADO.moneda) + '</td></tr>';
    });
    h += '</tbody></table></div>';
  } else {
    h += '<p>No hay deudas registradas.</p>';
  }
  h += '</div>';

  h += '<div class="rep-seccion"><h2>Próximos vencimientos</h2>';
  if (d.vencimientos.length) {
    h += '<div class="desplazable"><table class="rep-tabla"><thead><tr><th>Acreedor</th><th>Cuota</th><th>Vence</th><th class="num">Monto</th></tr></thead><tbody>';
    d.vencimientos.forEach(function (v) {
      h += '<tr><td>' + esc(v.acreedor) + '</td><td>' + esc(v.cuota) + '</td>' +
        '<td>' + v.fecha + '</td><td class="num">' + dinero(v.monto, ESTADO.moneda) + '</td></tr>';
    });
    h += '</tbody></table></div>';
  } else {
    h += '<p>No hay cuotas por vencer.</p>';
  }
  h += '</div>';

  h += '<div class="rep-pie">Generado con Mis Finanzas el ' + fechaLarga(hoyISO()) + '. Los importes están convertidos a ' +
    esc(d.moneda.nombre) + ' (' + esc(d.moneda.simbolo) + ').</div>';

  return h;
}

function renderReportes() {
  const cont = $('#vista-reportes');
  if (!cont) return;

  let html = '';
  html += '<div class="seccion tarjeta"><h3>Periodo del reporte</h3>' +
    '<div class="selector-mes">' +
      '<div class="interruptor" id="rep-modo">' +
        '<button type="button" data-v="mes" class="' + (filtroReporte.modo === 'mes' ? 'activo' : '') + '">Mes</button>' +
        '<button type="button" data-v="rango" class="' + (filtroReporte.modo === 'rango' ? 'activo' : '') + '">Rango de fechas</button>' +
      '</div>' +
      '<select id="rep-mes">' + opcionesMeses(filtroReporte.mes) + '</select>' +
      '<input id="rep-desde" type="date" value="' + esc(filtroReporte.desde) + '" class="oculto">' +
      '<input id="rep-hasta" type="date" value="' + esc(filtroReporte.hasta) + '" class="oculto">' +
    '</div>' +
    '<div class="botonera">' +
      '<button class="btn primario" id="btn-pdf">⬇️ Descargar PDF</button>' +
      '<button class="btn" id="btn-imprimir">🖨️ Imprimir / Guardar como PDF</button>' +
      '<button class="btn ok" id="btn-wa">💬 Compartir por WhatsApp</button>' +
      '<button class="btn" id="btn-mail">✉️ Compartir por correo</button>' +
    '</div>' +
    '<div class="pequeno mt"><b>Descargar PDF</b> genera el archivo .pdf en el dispositivo (listo para adjuntar y mandar por WhatsApp o correo). ' +
    '<b>Imprimir</b> abre la vista A4 para guardarlo como PDF desde el navegador. Las dos opciones funcionan sin internet.</div>' +
    '</div>';

  html += '<div class="seccion"><h3 style="font-size:.95rem;margin:0 0 8px">Vista previa del reporte</h3><div id="reporte-preview" class="vista-reporte"></div></div>';

  cont.innerHTML = html;

  const reporteHTML = construirReporteHTML();
  $('#reporte-preview', cont).innerHTML = reporteHTML;
  $('#reporte').innerHTML = reporteHTML;

  $$('#rep-modo button', cont).forEach(function (b) {
    b.addEventListener('click', function () { filtroReporte.modo = b.getAttribute('data-v'); render(); });
  });
  $('#rep-mes', cont).addEventListener('change', function (e) { filtroReporte.mes = e.target.value; render(); });
  $('#rep-desde', cont).addEventListener('change', function (e) { filtroReporte.desde = e.target.value; render(); });
  $('#rep-hasta', cont).addEventListener('change', function (e) { filtroReporte.hasta = e.target.value; render(); });
  if (filtroReporte.modo === 'rango') {
    $('#rep-mes', cont).classList.add('oculto');
    $('#rep-desde', cont).classList.remove('oculto');
    $('#rep-hasta', cont).classList.remove('oculto');
  }

  $('#btn-pdf', cont).addEventListener('click', function () { descargarPDFReporte(); });
  $('#btn-imprimir', cont).addEventListener('click', imprimirReporte);
  $('#btn-wa', cont).addEventListener('click', function () {
    const texto = textoResumenReporte();
    window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank');
  });
  $('#btn-mail', cont).addEventListener('click', function () {
    const texto = textoResumenReporte();
    window.location.href = 'mailto:?subject=' + encodeURIComponent('Resumen de mis finanzas') + '&body=' + encodeURIComponent(texto);
  });
}

function imprimirReporte() {
  /* Al imprimir se oculta la app y solo se ve el reporte (reglas en app.css). */
  $('#reporte').innerHTML = construirReporteHTML();
  window.print();
}

/* Genera el archivo .pdf y lo descarga en el dispositivo. */
function descargarPDFReporte() {
  try {
    const bytes = pdfGenerarReporte(datosReporte());
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const nombre = 'reporte-finanzas-' + slugFecha() + '.pdf';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1500);
    toast('PDF descargado: ' + nombre, 'ok');
  } catch (e) {
    toast('No se pudo generar el PDF. Usa «Imprimir / Guardar como PDF».', 'mal');
  }
}

/* Si el usuario imprime con Ctrl+P desde otra pestaña, se arma el reporte al momento. */
window.addEventListener('beforeprint', function () {
  const caja = $('#reporte');
  if (caja && !caja.innerHTML.trim()) caja.innerHTML = construirReporteHTML();
});

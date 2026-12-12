/* Resumen (dashboard): totales del periodo, gráficas, categorías, presupuestos y metas. */

const filtroResumen = {
  modo: 'mes',            /* 'mes' | 'rango' */
  mes: mesActualISO(),
  desde: mesActualISO() + '-01',
  hasta: hoyISO()
};

function rangoResumen() {
  if (filtroResumen.modo === 'rango') return { desde: filtroResumen.desde, hasta: filtroResumen.hasta };
  const m = filtroResumen.mes;
  const ultimo = new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0).getDate();
  return { desde: m + '-01', hasta: m + '-' + pad2(ultimo) };
}

function etiquetaResumen() {
  if (filtroResumen.modo === 'rango') return 'Del ' + fechaCorta(filtroResumen.desde) + ' al ' + fechaCorta(filtroResumen.hasta);
  return nombreMes(filtroResumen.mes);
}

function renderResumen() {
  const cont = $('#vista-resumen');
  if (!cont) return;

  const r = rangoResumen();
  const movs = movimientosEntre(r.desde, r.hasta);
  const tot = totalesDe(movs, ESTADO.moneda);
  const saldoDeudas = totalDeudas(ESTADO.moneda);
  const cuotasMes = cuotasDelMes(mesActualISO());

  let html = '';

  /* Selector de periodo */
  html += '<div class="seccion tarjeta"><h3>Periodo <span class="contador">' + esc(etiquetaResumen()) + '</span></h3>' +
    '<div class="selector-mes">' +
      '<div class="interruptor" id="res-modo">' +
        '<button type="button" data-v="mes" class="' + (filtroResumen.modo === 'mes' ? 'activo' : '') + '">Mes</button>' +
        '<button type="button" data-v="rango" class="' + (filtroResumen.modo === 'rango' ? 'activo' : '') + '">Rango de fechas</button>' +
      '</div>' +
      '<select id="res-mes">' + opcionesMeses(filtroResumen.mes) + '</select>' +
      '<input id="res-desde" type="date" value="' + esc(filtroResumen.desde) + '" class="oculto">' +
      '<input id="res-hasta" type="date" value="' + esc(filtroResumen.hasta) + '" class="oculto">' +
    '</div></div>';

  /* Indicadores */
  html += '<div class="seccion grid g4">';
  html += '<div class="kpi"><div class="etq">Ingresos</div><div class="val ok">' + dinero(tot.ingresos, ESTADO.moneda) + '</div><div class="pie">' + movs.filter(function (m) { return m.tipo === 'ingreso'; }).length + ' registro(s)</div></div>';
  html += '<div class="kpi"><div class="etq">Gastos</div><div class="val mal">' + dinero(tot.gastos, ESTADO.moneda) + '</div><div class="pie">' + movs.filter(function (m) { return m.tipo === 'gasto'; }).length + ' registro(s)</div></div>';
  html += '<div class="kpi"><div class="etq">Balance</div><div class="val ' + (tot.balance >= 0 ? 'ok' : 'mal') + '">' + dinero(tot.balance, ESTADO.moneda) + '</div><div class="pie">ingresos − gastos</div></div>';
  html += '<div class="kpi"><div class="etq">Saldo de deudas</div><div class="val ' + (saldoDeudas > 0 ? 'mal' : 'ok') + '">' + dinero(saldoDeudas, ESTADO.moneda) + '</div><div class="pie">' + cuotasMes.length + ' cuota(s) este mes</div></div>';
  html += '</div>';

  /* Registro rápido: los dos botones que se ven de entrada */
  html += '<div class="seccion tarjeta"><h3>➕ Registrar</h3>' +
    '<div class="botonera">' +
      '<button type="button" class="btn peligro" id="res-gasto">💸 Registrar un gasto</button>' +
      '<button type="button" class="btn ok" id="res-ingreso">💰 Registrar un ingreso</button>' +
    '</div>' +
    '<div class="pequeno mt">Es el mismo formulario del botón <b>+</b> de la esquina inferior derecha, pero con el tipo ya elegido.</div>' +
  '</div>';

  /* La app arranca en blanco: si no hay datos, se explica cómo empezar. */
  if (!ESTADO.movimientos.length) {
    html += '<div class="seccion"><div class="aviso-caja">' +
      '<b>Todavía no hay nada registrado.</b> Usa <b>Registrar un gasto</b> o <b>Registrar un ingreso</b> (están arriba) para empezar. ' +
      'Si solo quieres ver cómo se ve la app llena, puedes cargar datos de ejemplo desde <b>Ajustes</b>.' +
      '</div></div>';
  }

  /* Evolución mes a mes */
  const evolucion = [];
  for (let i = 11; i >= 0; i--) {
    const m = desplazarMes(mesActualISO(), -i);
    const mm = movimientosDe(m);
    const t = totalesDe(mm, ESTADO.moneda);
    evolucion.push({ mes: m, etiqueta: MESES_CORTOS[Number(m.slice(5, 7)) - 1], ingresos: t.ingresos, gastos: t.gastos });
  }
  html += '<div class="seccion tarjeta"><h3>📈 Evolución mes a mes <span class="contador">últimos 12 meses</span></h3>' +
    graficaEvolucion(evolucion) +
    '<div class="leyenda"><span><i style="background:' + COLOR_INGRESOS + '"></i>Ingresos</span><span><i style="background:' + COLOR_GASTOS + '"></i>Gastos</span></div>' +
    '</div>';

  /* Desglose por categoría */
  const gastosCat = desglosePorCategoria(movs, 'gasto', ESTADO.moneda);
  const ingresosCat = desglosePorCategoria(movs, 'ingreso', ESTADO.moneda);
  html += '<div class="seccion grid g2">';
  html += '<div class="tarjeta"><h3>🏷️ Gastos por categoría</h3>' +
    (gastosCat.length ? graficaDona(gastosCat.map(function (c) { return { nombre: c.nombre, valor: c.total, color: c.color }; })) +
      '<div class="leyenda">' + gastosCat.slice(0, 8).map(function (c) {
        return '<span><i style="background:' + c.color + '"></i>' + esc(c.nombre) + ' ' + dinero(c.total, ESTADO.moneda) + '</span>';
      }).join('') + '</div>'
      : '<div class="vacio">Sin gastos en este periodo.</div>') + '</div>';
  html += '<div class="tarjeta"><h3>💰 Ingresos por categoría</h3>' +
    (ingresosCat.length ? '<div class="lista">' + ingresosCat.map(function (c) {
      return '<div class="fila-info"><span>' + esc(c.nombre) + '</span><b>' + dinero(c.total, ESTADO.moneda) + '</b></div>';
    }).join('') + '</div>' : '<div class="vacio">Sin ingresos en este periodo.</div>') + '</div>';
  html += '</div>';

  /* Totales por moneda */
  const porMoneda = totalesPorMoneda(movs);
  const claves = Object.keys(porMoneda);
  if (claves.length > 1) {
    html += '<div class="seccion tarjeta"><h3>💱 Totales por moneda</h3>';
    claves.forEach(function (c) {
      html += '<div class="fila-info"><span>' + esc(ESTADO.monedas[c] ? ESTADO.monedas[c].nombre : c) + ' (' + esc(simboloMoneda(c)) + ')</span>' +
        '<b>' + dinero(porMoneda[c].ingresos, c) + ' / ' + dinero(porMoneda[c].gastos, c) + '</b></div>';
    });
    html += '<div class="pequeno mt">Los totales del resumen están convertidos a ' + esc(ESTADO.monedas[ESTADO.moneda].nombre) + ' (' + esc(simboloMoneda(ESTADO.moneda)) + ') usando el tipo de cambio de Ajustes.</div>';
    html += '</div>';
  }

  /* Presupuestos */
  const presup = ESTADO.presupuestos.map(function (p) {
    const gastado = redondear2(movs.filter(function (m) { return m.tipo === 'gasto' && m.categoriaId === p.categoriaId; })
      .reduce(function (s, m) { return s + convertir(m.monto, m.moneda, p.moneda || ESTADO.moneda); }, 0));
    const limite = convertir(p.limite, p.moneda || ESTADO.moneda, p.moneda || ESTADO.moneda);
    return { p: p, gastado: gastado, limite: limite, pct: limite > 0 ? (gastado / limite) * 100 : 0 };
  });
  html += '<div class="seccion tarjeta"><h3>📌 Presupuestos por categoría <span class="contador">' + presup.length + '</span></h3>';
  if (!presup.length) {
    html += '<div class="vacio">Aún no has definido presupuestos. Créalos en la pestaña <b>Extras</b>.</div>';
  } else {
    html += '<div class="lista">';
    presup.forEach(function (x) {
      const c = categoriaPorId(x.p.categoriaId);
      const estado = x.pct >= 100 ? 'mal' : (x.pct >= 80 ? 'aviso' : 'ok');
      html += '<div style="padding:6px 0">' +
        '<div class="fila-info"><span>' + esc(c.icono + ' ' + c.nombre) + (x.pct >= 80 ? ' <span class="chip ' + estado + '">' + (x.pct >= 100 ? 'excedido' : 'cerca del límite') + '</span>' : '') + '</span>' +
        '<b>' + dinero(x.gastado, x.p.moneda || ESTADO.moneda) + ' / ' + dinero(x.limite, x.p.moneda || ESTADO.moneda) + '</b></div>' +
        '<div class="barra" style="margin-top:4px"><i class="' + estado + '" style="width:' + Math.min(100, x.pct) + '%"></i></div>' +
        '</div>';
    });
    html += '</div>';
  }
  html += '</div>';

  /* Metas de ahorro */
  html += '<div class="seccion tarjeta"><h3>🎯 Metas de ahorro <span class="contador">' + ESTADO.metas.length + '</span></h3>';
  if (!ESTADO.metas.length) {
    html += '<div class="vacio">No tienes metas de ahorro. Créalas en la pestaña <b>Extras</b>.</div>';
  } else {
    html += '<div class="lista">';
    ESTADO.metas.forEach(function (m) {
      const ahorrado = ahorroDe(m);
      const p = m.objetivo > 0 ? (ahorrado / m.objetivo) * 100 : 0;
      html += '<div style="padding:6px 0"><div class="fila-info"><span>' + esc(m.nombre) + '</span><b>' + dinero(ahorrado, m.moneda) + ' / ' + dinero(m.objetivo, m.moneda) + '</b></div>' +
        '<div class="barra" style="margin-top:4px"><i class="' + (p >= 100 ? 'ok' : '') + '" style="width:' + Math.min(100, p) + '%"></i></div>' +
        '<div class="pequeno">' + numero(p, 0) + '% · objetivo ' + fechaCorta(m.fechaObjetivo) + '</div></div>';
    });
    html += '</div>';
  }
  html += '</div>';

  cont.innerHTML = html;

  /* eventos */
  $$('#res-modo button', cont).forEach(function (b) {
    b.addEventListener('click', function () {
      filtroResumen.modo = b.getAttribute('data-v');
      render();
    });
  });
  $('#res-mes', cont).addEventListener('change', function (e) { filtroResumen.mes = e.target.value; render(); });
  $('#res-desde', cont).addEventListener('change', function (e) { filtroResumen.desde = e.target.value; render(); });
  $('#res-hasta', cont).addEventListener('change', function (e) { filtroResumen.hasta = e.target.value; render(); });

  if (filtroResumen.modo === 'rango') {
    $('#res-mes', cont).classList.add('oculto');
    $('#res-desde', cont).classList.remove('oculto');
    $('#res-hasta', cont).classList.remove('oculto');
  }

  const btnGasto = $('#res-gasto', cont);
  if (btnGasto) {
    btnGasto.addEventListener('click', function () { abrirFormMovimiento(null, 'gasto'); });
  }
  const btnIngreso = $('#res-ingreso', cont);
  if (btnIngreso) {
    btnIngreso.addEventListener('click', function () { abrirFormMovimiento(null, 'ingreso'); });
  }
}

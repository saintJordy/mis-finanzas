/* Pestaña de deudas: alta de préstamo, plan de cuotas mes a mes, marcado de pagos y saldo pendiente. */

/* Recorda qué planes de cuotas están abiertos para no cerrarlos al actualizar. */
const planesAbiertos = {};

function planDeCuotas(deuda) {
  const cuotas = deuda.cuotas || [];
  const pagadas = cuotas.filter(function (c) { return c.pagada; });
  const total = cuotaTotal(deuda);
  return {
    total: total,
    pagadas: pagadas.length,
    pendiente: cuotas.length - pagadas.length,
    pagado: redondear2(pagadas.reduce(function (s, c) { return s + c.monto; }, 0)),
    resta: redondear2(total - pagadas.reduce(function (s, c) { return s + c.monto; }, 0))
  };
}

function cuotaTotal(deuda) {
  return redondear2((deuda.cuotas || []).reduce(function (s, c) { return s + c.monto; }, 0));
}

function renderDeudas() {
  const cont = $('#vista-deudas');
  if (!cont) return;

  const saldoTotal = totalDeudas(ESTADO.moneda);
  const delMes = cuotasDelMes(mesActualISO());
  let cuotasMes = 0;
  delMes.forEach(function (x) { cuotasMes += convertir(x.cuota.monto, x.deuda.moneda, ESTADO.moneda); });

  let html = '';
  html += '<div class="seccion grid g3">';
  html += '<div class="kpi"><div class="etq">Saldo de deudas</div><div class="val ' + (saldoTotal > 0 ? 'mal' : 'ok') + '">' + dinero(saldoTotal, ESTADO.moneda) + '</div></div>';
  html += '<div class="kpi"><div class="etq">Cuotas del mes</div><div class="val neu">' + dinero(cuotasMes, ESTADO.moneda) + '</div><div class="pie">' + delMes.length + ' cuota(s) por pagar</div></div>';
  html += '<div class="kpi"><div class="etq">Deudas registradas</div><div class="val neu">' + ESTADO.deudas.length + '</div><div class="pie">préstamos y tarjetas</div></div>';
  html += '</div>';

  const proximos = proximosVencimientos(6);
  html += '<div class="seccion tarjeta"><h3>📅 Próximos vencimientos</h3>';
  if (!proximos.length) {
    html += '<div class="vacio">No hay cuotas por vencer.</div>';
  } else {
    html += '<div class="lista">';
    proximos.forEach(function (p) {
      const dias = Math.round((deISO(p.cuota.fecha) - deISO(hoyISO())) / 86400000);
      html += '<div class="item">' +
        '<div class="ico">📆</div>' +
        '<div class="cuerpo"><div class="titulo">' + esc(p.deuda.acreedor) + '</div>' +
        '<div class="sub">Cuota ' + p.cuota.n + ' de ' + p.deuda.numCuotas + ' · ' + fechaCorta(p.cuota.fecha) +
        (dias <= 3 ? ' · <span class="vence">vence en ' + dias + ' día(s)</span>' : '') + '</div></div>' +
        '<div class="der"><div class="monto">' + dinero(convertir(p.cuota.monto, p.deuda.moneda, ESTADO.moneda), ESTADO.moneda) + '</div></div>' +
      '</div>';
    });
    html += '</div>';
  }
  html += '</div>';

  html += '<div class="seccion tarjeta"><h3>💳 Préstamos y tarjetas <span class="contador">' + ESTADO.deudas.length + '</span></h3>';
  if (!ESTADO.deudas.length) {
    html += '<div class="vacio">Todavía no registras deudas.<br>Toca <b>+ Deuda</b> para crear el primer plan de cuotas.</div>';
  } else {
    html += '<div class="lista">';
    ESTADO.deudas.slice().sort(function (a, b) { return saldoDeuda(b) - saldoDeuda(a); }).forEach(function (d) {
      const plan = planDeCuotas(d);
      const pctPagado = plan.total > 0 ? Math.round((plan.pagado / plan.total) * 100) : 0;
      const vencida = (d.cuotas || []).some(function (c) { return !c.pagada && c.fecha < hoyISO(); });
      html += '<div class="cuenta-tarjeta" data-deuda="' + d.id + '">' +
        '<div class="cab">' +
          '<div><div class="acreedor">' + esc(d.acreedor) + '</div>' +
            '<div class="meta">' + (d.tipoAcreedor === 'banco' ? 'Banco' : d.tipoAcreedor === 'tarjeta' ? 'Tarjeta' : 'Persona') +
            ' · ' + d.numCuotas + ' cuotas' + (d.tasaAnual ? ' · ' + numero(d.tasaAnual, 2) + '% anual' : ' · sin interés') + '</div></div>' +
          '<div class="der"><div class="monto">' + dinero(convertir(plan.resta, d.moneda, ESTADO.moneda), ESTADO.moneda) + '</div>' +
            '<div class="meta">de ' + dinero(convertir(plan.total, d.moneda, ESTADO.moneda), ESTADO.moneda) + '</div></div>' +
        '</div>' +
        '<div class="barra mt" style="margin-top:8px"><i class="' + (vencida ? 'mal' : 'ok') + '" style="width:' + pctPagado + '%"></i></div>' +
        '<div class="meta" style="margin-top:4px">' + plan.pagadas + ' de ' + d.numCuotas + ' cuotas pagadas (' + pctPagado + '%)' +
          (vencida ? ' · <span class="vence">tiene cuotas vencidas</span>' : '') + '</div>' +
        '<div class="botonera" style="margin-top:10px">' +
          '<button class="btn chico" data-deuda-accion="plan" data-id="' + d.id + '">Ver plan de cuotas</button>' +
          '<button class="btn chico" data-deuda-accion="editar" data-id="' + d.id + '">Editar</button>' +
          '<button class="btn chico peligro" data-deuda-accion="borrar" data-id="' + d.id + '">Borrar</button>' +
        '</div>' +
        '<div class="oculto plan-cuotas" id="plan-' + d.id + '"></div>' +
      '</div>';
    });
    html += '</div>';
  }
  html += '</div>';

  cont.innerHTML = html;

  /* Volver a abrir los planes de cuotas que el usuario tenía abiertos. */
  Object.keys(planesAbiertos).forEach(function (id) {
    if (!planesAbiertos[id]) return;
    const deuda = ESTADO.deudas.find(function (x) { return x.id === id; });
    const caja = $('#plan-' + id, cont);
    if (!deuda || !caja) return;
    pintarPlanCuotas(deuda, caja);
    caja.classList.remove('oculto');
  });

  $$('[data-deuda-accion]', cont).forEach(function (b) {
    b.addEventListener('click', function () {
      const id = b.getAttribute('data-id');
      const acc = b.getAttribute('data-deuda-accion');
      const deuda = ESTADO.deudas.find(function (x) { return x.id === id; });
      if (!deuda) return;
      if (acc === 'plan') {
        const caja = $('#plan-' + id, cont);
        if (caja.classList.contains('oculto')) { pintarPlanCuotas(deuda, caja); caja.classList.remove('oculto'); planesAbiertos[id] = true; }
        else { caja.classList.add('oculto'); planesAbiertos[id] = false; }
      } else if (acc === 'editar') {
        abrirFormDeuda(id);
      } else if (acc === 'borrar') {
        confirmar('Borrar deuda', 'Se eliminará "' + deuda.acreedor + '" y todo su plan de cuotas.', 'Borrar')
          .then(function (ok) {
            if (!ok) return;
            ESTADO.deudas = ESTADO.deudas.filter(function (x) { return x.id !== id; });
            guardarEstado();
            render();
            toast('Deuda borrada', 'ok');
          });
      }
    });
  });
}

function pintarPlanCuotas(deuda, caja) {
  let html = '<div class="mb" style="border-top:1px solid var(--linea);padding-top:10px;margin-top:10px">';
  (deuda.cuotas || []).forEach(function (c) {
    const vencida = !c.pagada && c.fecha < hoyISO();
    html += '<div class="cuota-fila ' + (c.pagada ? 'pagada' : '') + '">' +
      '<div class="n">' + (c.pagada ? '✓' : c.n) + '</div>' +
      '<div class="d"><div style="font-size:.84rem">' + fechaCorta(c.fecha) + '</div>' +
      '<div class="pequeno">' + (c.interes ? 'interés ' + numero(c.interes) + ' + capital ' + numero(c.capital) : 'capital ' + numero(c.capital)) +
      (c.pagada ? ' · pagada el ' + fechaCorta(c.fechaPago) : (vencida ? ' · <span class="vence">vencida</span>' : '')) + '</div></div>' +
      '<div class="m">' + dinero(convertir(c.monto, deuda.moneda, ESTADO.moneda), ESTADO.moneda) + '</div>' +
      '<div class="cuota-pago">' +
      '<input type="date" class="cuota-fecha" data-n="' + c.n + '" value="' + esc(c.fechaPago || hoyISO()) + '" aria-label="Fecha de pago de la cuota ' + c.n + '">' +
      '<button class="btn chico ' + (c.pagada ? '' : 'ok') + '" data-cuota="' + deuda.id + '" data-n="' + c.n + '">' +
        (c.pagada ? 'Deshacer' : 'Marcar pagada') + '</button></div>' +
    '</div>';
  });
  html += '</div>';
  caja.innerHTML = html;

  $$('[data-cuota]', caja).forEach(function (b) {
    b.addEventListener('click', function () {
      const idDeuda = b.getAttribute('data-cuota');
      const n = parseInt(b.getAttribute('data-n'), 10);
      const d = ESTADO.deudas.find(function (x) { return x.id === idDeuda; });
      if (!d) return;
      const c = (d.cuotas || []).find(function (x) { return x.n === n; });
      if (!c) return;
      if (c.pagada) {
        c.pagada = false; c.fechaPago = null;
      } else {
        const campo = caja.querySelector('.cuota-fecha[data-n="' + n + '"]');
        c.pagada = true;
        c.fechaPago = (campo && campo.value) ? campo.value : hoyISO();
      }
      d.modificado = ahoraISO();
      guardarEstado();
      render();
      toast(c.pagada ? 'Cuota ' + n + ' marcada como pagada' : 'Cuota ' + n + ' revertida', 'ok');
    });
  });
}

/* ---------- alta / edición de deuda ---------- */

function abrirFormDeuda(id) {
  const d = id ? ESTADO.deudas.find(function (x) { return x.id === id; }) : null;

  let cuerpo = '<form id="form-deuda" autocomplete="off">' +
    '<div class="fila">' +
      '<div><label for="fd-acreedor">Acreedor</label><input id="fd-acreedor" type="text" required placeholder="Banco, tarjeta o persona" value="' + esc(d ? d.acreedor : '') + '"></div>' +
      '<div><label for="fd-tipo">Tipo</label><select id="fd-tipo">' +
        '<option value="banco"' + (d && d.tipoAcreedor === 'banco' ? ' selected' : '') + '>Banco</option>' +
        '<option value="tarjeta"' + (d && d.tipoAcreedor === 'tarjeta' ? ' selected' : '') + '>Tarjeta</option>' +
        '<option value="persona"' + (!d || d.tipoAcreedor === 'persona' ? ' selected' : '') + '>Persona</option>' +
      '</select></div>' +
    '</div>' +
    '<div class="fila">' +
      '<div><label for="fd-monto">Monto total</label><input id="fd-monto" type="number" inputmode="decimal" step="0.01" min="0" required placeholder="0.00" value="' + (d ? d.montoTotal : '') + '"></div>' +
      '<div><label for="fd-moneda">Moneda</label><select id="fd-moneda">' + opcionesMonedas(d ? d.moneda : ESTADO.moneda) + '</select></div>' +
    '</div>' +
    '<div class="fila">' +
      '<div><label for="fd-cuotas">Número de cuotas</label><input id="fd-cuotas" type="number" min="1" max="360" step="1" required value="' + (d ? d.numCuotas : 12) + '"></div>' +
      '<div><label for="fd-tasa">Tasa de interés anual (%)</label><input id="fd-tasa" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0 = sin interés" value="' + (d ? (d.tasaAnual || '') : '') + '"></div>' +
    '</div>' +
    '<div class="fila">' +
      '<div><label for="fd-inicio">Fecha de inicio</label><input id="fd-inicio" type="date" required value="' + esc(d ? d.fechaInicio : hoyISO()) + '"></div>' +
      '<div><label for="fd-vencimiento">Fecha de vencimiento</label><input id="fd-vencimiento" type="date" value="' + esc(d ? (d.fechaVencimiento || '') : '') + '"></div>' +
    '</div>' +
    '<div class="campo"><label for="fd-notas">Notas</label><input id="fd-notas" type="text" placeholder="Ej.: préstamo del banco a 12 meses" value="' + esc(d ? (d.notas || '') : '') + '"></div>' +
    '<div id="fd-preview" class="aviso-caja mb">Completa los datos para ver la cuota calculada.</div>' +
    '</form>';

  const api = abrirModal({
    titulo: d ? 'Editar deuda' : 'Nueva deuda',
    icono: d ? '✏️' : '💳',
    cuerpo: cuerpo,
    botonera: [
      { texto: 'Cancelar' },
      {
        texto: d ? 'Guardar cambios' : 'Crear plan de cuotas', clase: 'primario',
        alClicar: function (mo) {
          const form = $('#form-deuda');
          if (!form.reportValidity()) return;
          const datos = {
            acreedor: $('#fd-acreedor').value.trim(),
            tipoAcreedor: $('#fd-tipo').value,
            montoTotal: Number($('#fd-monto').value),
            moneda: $('#fd-moneda').value,
            numCuotas: parseInt($('#fd-cuotas').value, 10),
            tasaAnual: Number($('#fd-tasa').value) || 0,
            fechaInicio: $('#fd-inicio').value,
            fechaVencimiento: $('#fd-vencimiento').value,
            notas: $('#fd-notas').value.trim()
          };
          if (!datos.montoTotal || datos.montoTotal <= 0) { toast('Escribe un monto mayor que cero.', 'mal'); return; }
          if (!datos.numCuotas || datos.numCuotas < 1) { toast('Debe haber al menos una cuota.', 'mal'); return; }
          if (d) {
            const deuda = ESTADO.deudas.find(function (x) { return x.id === d.id; });
            const pagos = {};
            (deuda.cuotas || []).forEach(function (c) { pagos[c.n] = c; });
            Object.assign(deuda, datos, { modificado: ahoraISO() });
            deuda.cuotas = calcularCuotas(deuda);
            deuda.cuotas.forEach(function (c) {
              const prev = pagos[c.n];
              if (prev && prev.pagada) { c.pagada = true; c.fechaPago = prev.fechaPago; }
            });
            guardarEstado();
            toast('Deuda actualizada', 'ok');
          } else {
            crearDeuda(datos);
            toast('Plan de cuotas creado', 'ok');
          }
          mo.cerrar();
          render();
        }
      }
    ]
  });

  function previsualizar() {
    const monto = Number($('#fd-monto').value) || 0;
    const n = parseInt($('#fd-cuotas').value, 10) || 1;
    const tasa = Number($('#fd-tasa').value) || 0;
    const moneda = $('#fd-moneda').value;
    const inicio = $('#fd-inicio').value || hoyISO();
    const caja = $('#fd-preview');
    if (!monto) { caja.textContent = 'Completa los datos para ver la cuota calculada.'; return; }
    const sim = { montoTotal: monto, moneda: moneda, numCuotas: n, tasaAnual: tasa, fechaInicio: inicio };
    const cuotas = calcularCuotas(sim);
    const total = redondear2(cuotas.reduce(function (s, c) { return s + c.monto; }, 0));
    const ultima = cuotas[cuotas.length - 1];
    caja.innerHTML = '<b>' + n + ' cuota(s) de ' + dinero(cuotas[0].monto, moneda) + '</b><br>' +
      (tasa ? 'Con amortización a ' + numero(tasa, 2) + '% anual. Total a pagar: ' + dinero(total, moneda) +
        ' (intereses ' + dinero(redondear2(total - monto), moneda) + ').' +
        '<br>Última cuota: ' + dinero(ultima.monto, moneda) + ' el ' + fechaCorta(ultima.fecha) + '.'
        : 'Sin interés: ' + dinero(cuotas[0].monto, moneda) + ' por cuota, hasta ' + fechaCorta(ultima.fecha) + '.');
  }

  ['#fd-monto', '#fd-cuotas', '#fd-tasa', '#fd-moneda', '#fd-inicio'].forEach(function (sel) {
    const el = $(sel, api.elemento);
    if (el) el.addEventListener('input', previsualizar);
    if (el) el.addEventListener('change', previsualizar);
  });
  previsualizar();
}

/* Almacén local (localStorage) y modelo de datos de la app. Sin cuentas ni servidor. */

const CLAVE_DATOS = 'finanzas_v1';
const VERSION_DATOS = 1;

const CATEGORIAS_INICIALES = [
  { id: 'c_sueldo', nombre: 'Sueldo', tipo: 'ingreso', icono: '💼', color: '#12805c' },
  { id: 'c_venta', nombre: 'Ventas', tipo: 'ingreso', icono: '🛒', color: '#2f5bea' },
  { id: 'c_freelance', nombre: 'Freelance', tipo: 'ingreso', icono: '💻', color: '#7a3fd1' },
  { id: 'c_otros_ing', nombre: 'Otros ingresos', tipo: 'ingreso', icono: '➕', color: '#b26a00' },
  { id: 'c_alimentacion', nombre: 'Alimentación', tipo: 'gasto', icono: '🍽️', color: '#e06c2b' },
  { id: 'c_transporte', nombre: 'Transporte', tipo: 'gasto', icono: '🚌', color: '#2f5bea' },
  { id: 'c_vivienda', nombre: 'Vivienda', tipo: 'gasto', icono: '🏠', color: '#7a3fd1' },
  { id: 'c_servicios', nombre: 'Servicios', tipo: 'gasto', icono: '💡', color: '#0f8fa8' },
  { id: 'c_salud', nombre: 'Salud', tipo: 'gasto', icono: '🩺', color: '#c62828' },
  { id: 'c_ocio', nombre: 'Entretenimiento', tipo: 'gasto', icono: '🎬', color: '#b0269b' },
  { id: 'c_educacion', nombre: 'Educación', tipo: 'gasto', icono: '📚', color: '#4a7d1e' },
  { id: 'c_compras', nombre: 'Compras', tipo: 'gasto', icono: '🛍️', color: '#8a5a2b' },
  { id: 'c_suscripciones', nombre: 'Suscripciones', tipo: 'gasto', icono: '🔁', color: '#5b6676' },
  { id: 'c_impuestos', nombre: 'Impuestos y pagos', tipo: 'gasto', icono: '🧾', color: '#8a3f3f' },
  { id: 'c_otros_gas', nombre: 'Otros gastos', tipo: 'gasto', icono: '➖', color: '#6b7280' }
];

const CUENTAS_INICIALES = [
  { id: 'k_efectivo', nombre: 'Efectivo', tipo: 'efectivo' },
  { id: 'k_principal', nombre: 'Banco principal', tipo: 'banco' },
  { id: 'k_digital', nombre: 'Banco digital', tipo: 'banco' },
  { id: 'k_ahorro', nombre: 'Cuenta de ahorro', tipo: 'banco' },
  { id: 'k_tarjeta', nombre: 'Tarjeta de crédito', tipo: 'tarjeta' },
  { id: 'k_movil', nombre: 'Billetera movil', tipo: 'digital' },
  { id: 'k_otro', nombre: 'Otra cuenta', tipo: 'otro' }
];

const MONEDAS_INICIALES = {
  COP: { nombre: 'Peso colombiano', simbolo: '$' },
  USD: { nombre: 'Dólar americano', simbolo: 'US$' }
};

let ESTADO = null;

/* ---------- persistencia ---------- */

function estadoVacio() {
  return {
    version: VERSION_DATOS,
    creado: new Date().toISOString(),
    moneda: 'COP',
    monedas: JSON.parse(JSON.stringify(MONEDAS_INICIALES)),
    tipoCambio: { COP: 1, USD: 4300 },
    categorias: JSON.parse(JSON.stringify(CATEGORIAS_INICIALES)),
    cuentas: JSON.parse(JSON.stringify(CUENTAS_INICIALES)),
    movimientos: [],
    deudas: [],
    recurrentes: [],
    presupuestos: [],
    metas: [],
    ajustes: { instalable: false, demo: false, modo: 'auto', clave: '' }
  };
}

/* Migracion de la moneda: la app antes usaba soles (PEN) y ahora usa pesos
   colombianos (COP). Se cambia la moneda de lo que ya estaba guardado SIN
   tocar los montos, para que el usuario no pierda lo que ya registro.
   (Si los montos estaban en soles, la app avisa y se pueden convertir.) */
function migrarMoneda(datos) {
  if (!datos || !datos.monedas) return datos;
  const tieneSoles = datos.monedas.PEN || datos.moneda === 'PEN';
  if (!tieneSoles) return datos;

  if (!datos.monedas.COP) datos.monedas.COP = { nombre: 'Peso colombiano', simbolo: '$' };
  delete datos.monedas.PEN;

  datos.moneda = 'COP';
  if (!datos.tipoCambio) datos.tipoCambio = {};
  datos.tipoCambio.COP = 1;
  /* El tipo de cambio del dolar tambien cambia: antes era "1 USD = 3.75 PEN",
     ahora es "1 USD = 4300 COP". */
  datos.tipoCambio.USD = 4300;
  delete datos.tipoCambio.PEN;

  ['movimientos', 'deudas', 'presupuestos', 'metas', 'recurrentes'].forEach(function (k) {
    (datos[k] || []).forEach(function (x) {
      if (x.moneda === 'PEN') x.moneda = 'COP';
    });
  });

  datos.migrado_a_cop = true;
  return datos;
}

function cargarEstado() {
  let datos = null;
  try { datos = JSON.parse(ALMACEN.getItem(CLAVE_DATOS) || 'null'); } catch (e) { datos = null; }
  if (!datos || !datos.version) {
    ESTADO = estadoVacio();
    guardarEstado();
    return ESTADO;
  }
  datos = migrarMoneda(datos);
  const base = estadoVacio();
  ESTADO = Object.assign(base, datos);
  ESTADO.monedas = Object.assign(JSON.parse(JSON.stringify(MONEDAS_INICIALES)), datos.monedas || {});
  ESTADO.tipoCambio = Object.assign({ COP: 1, USD: 4300 }, datos.tipoCambio || {});
  ESTADO.ajustes = Object.assign({ instalable: false, demo: false, modo: 'auto', clave: '' }, datos.ajustes || {});
  ['categorias', 'cuentas', 'movimientos', 'deudas', 'recurrentes', 'presupuestos', 'metas'].forEach(function (k) {
    if (!Array.isArray(ESTADO[k])) ESTADO[k] = [];
  });
  if (ESTADO.migrado_a_cop) {
    delete ESTADO.migrado_a_cop;
    guardarEstado();
    setTimeout(function () {
      toast('La moneda pasó de soles a pesos. Tus montos quedaron igual; dime si quieres convertirlos.', 'ok', 6);
    }, 700);
  }
  return ESTADO;
}

function guardarEstado() {
  try {
    ALMACEN.setItem(CLAVE_DATOS, JSON.stringify(ESTADO));
    return true;
  } catch (e) {
    toast('No se pudo guardar: almacenamiento lleno. Borra fotos de comprobantes o exporta una copia.', 'mal');
    return false;
  }
}

function ahoraISO() { return new Date().toISOString(); }

/* ---------- categorías y cuentas ---------- */

function categoriaPorId(id) {
  for (let i = 0; i < ESTADO.categorias.length; i++) if (ESTADO.categorias[i].id === id) return ESTADO.categorias[i];
  return { id: id, nombre: 'Sin categoría', tipo: 'gasto', icono: '❓', color: '#6b7280' };
}

function cuentaPorId(id) {
  for (let i = 0; i < ESTADO.cuentas.length; i++) if (ESTADO.cuentas[i].id === id) return ESTADO.cuentas[i];
  return { id: id, nombre: 'Sin cuenta', tipo: 'otro' };
}

function categoriasPorTipo(tipo) {
  return ESTADO.categorias.filter(function (c) { return c.tipo === tipo; });
}

/* ---------- moneda ---------- */

function tasa(moneda) {
  const t = ESTADO.tipoCambio[moneda];
  return t && t > 0 ? t : 1;
}

function convertir(monto, moneda, destino) {
  const d = destino || ESTADO.moneda;
  if (!moneda || moneda === d) return redondear2(monto);
  return redondear2((moneda === 'COP' ? monto : monto * tasa(moneda)) / tasa(d));
}

function aMonedaBase(monto, moneda) {
  return moneda === 'COP' ? redondear2(monto) : redondear2(monto * tasa(moneda));
}

function simbolosMoneda() {
  return Object.keys(ESTADO.monedas);
}

/* ---------- movimientos ---------- */

function crearMovimiento(datos) {
  const m = {
    id: uid('m'),
    tipo: datos.tipo === 'ingreso' ? 'ingreso' : 'gasto',
    monto: redondear2(Number(datos.monto) || 0),
    moneda: datos.moneda || ESTADO.moneda,
    fecha: datos.fecha || hoyISO(),
    categoriaId: datos.categoriaId || '',
    cuentaId: datos.cuentaId || '',
    nota: datos.nota || '',
    estado: datos.estado === 'pendiente' ? 'pendiente' : 'pagado',
    comprobante: datos.comprobante || null,
    recurrenteId: datos.recurrenteId || null,
    creado: ahoraISO(),
    modificado: ahoraISO()
  };
  ESTADO.movimientos.push(m);
  guardarEstado();
  return m;
}

function actualizarMovimiento(id, cambios) {
  const m = ESTADO.movimientos.find(function (x) { return x.id === id; });
  if (!m) return null;
  Object.assign(m, cambios, { modificado: ahoraISO() });
  guardarEstado();
  return m;
}

function eliminarMovimiento(id) {
  ESTADO.movimientos = ESTADO.movimientos.filter(function (x) { return x.id !== id; });
  guardarEstado();
}

function movimientosDe(mesISOtxt) {
  return ESTADO.movimientos.filter(function (m) { return mesISO(m.fecha) === mesISOtxt; });
}

function movimientosEntre(desde, hasta) {
  return ESTADO.movimientos.filter(function (m) { return m.fecha >= desde && m.fecha <= hasta; });
}

function totalesDe(movs, monedaDestino) {
  const d = monedaDestino || ESTADO.moneda;
  let ingresos = 0, gastos = 0, pendIngresos = 0, pendGastos = 0;
  movs.forEach(function (m) {
    const v = convertir(m.monto, m.moneda, d);
    if (m.tipo === 'ingreso') {
      ingresos += v;
      if (m.estado === 'pendiente') pendIngresos += v;
    } else {
      gastos += v;
      if (m.estado === 'pendiente') pendGastos += v;
    }
  });
  return {
    ingresos: redondear2(ingresos),
    gastos: redondear2(gastos),
    balance: redondear2(ingresos - gastos),
    ingresosPendientes: redondear2(pendIngresos),
    gastosPendientes: redondear2(pendGastos)
  };
}

function totalesPorMoneda(movs) {
  const res = {};
  movs.forEach(function (m) {
    const c = m.moneda || 'COP';
    if (!res[c]) res[c] = { ingresos: 0, gastos: 0 };
    if (m.tipo === 'ingreso') res[c].ingresos = redondear2(res[c].ingresos + m.monto);
    else res[c].gastos = redondear2(res[c].gastos + m.monto);
  });
  Object.keys(res).forEach(function (c) { res[c].balance = redondear2(res[c].ingresos - res[c].gastos); });
  return res;
}

function desglosePorCategoria(movs, tipo, monedaDestino) {
  const d = monedaDestino || ESTADO.moneda;
  const mapa = {};
  movs.forEach(function (m) {
    if (m.tipo !== tipo) return;
    const v = convertir(m.monto, m.moneda, d);
    if (!mapa[m.categoriaId]) mapa[m.categoriaId] = { categoriaId: m.categoriaId, total: 0, cuenta: 0 };
    mapa[m.categoriaId].total = redondear2(mapa[m.categoriaId].total + v);
    mapa[m.categoriaId].cuenta++;
  });
  return Object.keys(mapa).map(function (k) {
    const c = categoriaPorId(mapa[k].categoriaId);
    return { id: mapa[k].categoriaId, nombre: c.nombre, color: c.color, icono: c.icono, total: mapa[k].total, cuenta: mapa[k].cuenta };
  }).sort(function (a, b) { return b.total - a.total; });
}

/* ---------- deudas ---------- */

function crearDeuda(datos) {
  const d = {
    id: uid('d'),
    acreedor: datos.acreedor || 'Sin nombre',
    tipoAcreedor: datos.tipoAcreedor || 'persona',
    montoTotal: redondear2(Number(datos.montoTotal) || 0),
    moneda: datos.moneda || ESTADO.moneda,
    tasaAnual: Number(datos.tasaAnual) || 0,
    numCuotas: Math.max(1, parseInt(datos.numCuotas, 10) || 1),
    fechaInicio: datos.fechaInicio || hoyISO(),
    fechaVencimiento: datos.fechaVencimiento || '',
    notas: datos.notas || '',
    creado: ahoraISO(),
    modificado: ahoraISO()
  };
  d.cuotas = calcularCuotas(d);
  ESTADO.deudas.push(d);
  guardarEstado();
  return d;
}

/* Plan de cuotas: con tasa de interés usa amortización (sistema francés);
   sin tasa, divide el total en partes iguales. */
function calcularCuotas(deuda) {
  const n = deuda.numCuotas;
  const P = deuda.montoTotal;
  const cuotas = [];
  if (!P || n < 1) return cuotas;

  let i = 0;
  let cuotaFija = 0;
  if (deuda.tasaAnual && deuda.tasaAnual > 0) {
    i = Math.pow(1 + deuda.tasaAnual / 100, 1 / 12) - 1;
    cuotaFija = i === 0 ? P / n : (P * i) / (1 - Math.pow(1 + i, -n));
    cuotaFija = redondear2(cuotaFija);
  }

  let saldo = P;
  let fecha = deuda.fechaInicio;
  for (let k = 1; k <= n; k++) {
    fecha = sumarMeses(deuda.fechaInicio, k - 1);
    let capital, interes, monto;
    if (deuda.tasaAnual && deuda.tasaAnual > 0) {
      interes = redondear2(saldo * i);
      if (k === n) {
        monto = redondear2(saldo + interes);
        capital = redondear2(saldo);
      } else {
        monto = cuotaFija;
        capital = redondear2(monto - interes);
      }
    } else {
      const partes = repartir(P, n);
      capital = partes[k - 1];
      interes = 0;
      monto = capital;
    }
    saldo = redondear2(saldo - capital);
    cuotas.push({
      n: k,
      fecha: fecha,
      monto: monto,
      capital: capital,
      interes: interes,
      pagada: false,
      fechaPago: null
    });
  }
  return cuotas;
}

function saldoDeuda(deuda) {
  let s = 0;
  (deuda.cuotas || []).forEach(function (c) {
    if (!c.pagada) s += c.monto;
  });
  return redondear2(s);
}

function totalPagadoDeuda(deuda) {
  let s = 0;
  (deuda.cuotas || []).forEach(function (c) { if (c.pagada) s += c.monto; });
  return redondear2(s);
}

function totalDeudas(monedaDestino) {
  const d = monedaDestino || ESTADO.moneda;
  let s = 0;
  ESTADO.deudas.forEach(function (x) { s += convertir(saldoDeuda(x), x.moneda, d); });
  return redondear2(s);
}

function cuotasDelMes(mesISOtxt) {
  const lista = [];
  ESTADO.deudas.forEach(function (x) {
    (x.cuotas || []).forEach(function (c) {
      if (!c.pagada && mesISO(c.fecha) === mesISOtxt) {
        lista.push({ deuda: x, cuota: c });
      }
    });
  });
  return lista;
}

function proximosVencimientos(cantidad) {
  const lista = [];
  const hoy = hoyISO();
  ESTADO.deudas.forEach(function (x) {
    (x.cuotas || []).forEach(function (c) {
      if (!c.pagada && c.fecha >= hoy) lista.push({ deuda: x, cuota: c });
    });
  });
  lista.sort(function (a, b) { return a.cuota.fecha < b.cuota.fecha ? -1 : 1; });
  return lista.slice(0, cantidad || 5);
}

/* ---------- gastos recurrentes ---------- */

function generarRecurrentes() {
  const hoyMes = mesActualISO();
  let generados = 0;
  ESTADO.recurrentes.forEach(function (r) {
    if (!r.activo) return;
    const dia = r.diaMes || 1;
    let mes = r.desde || hoyMes;
    if (mes > hoyMes) return;
    let guardia = 0;
    while (mes <= hoyMes && guardia < 240) {
      const ultimo = r.ultimoGenerado || '';
      if (!ultimo || ultimo < mes) {
        const ultimoDia = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0).getDate();
        const fecha = mes + '-' + pad2(Math.min(dia, ultimoDia));
        if (fecha <= hoyISO()) {
          const existe = ESTADO.movimientos.some(function (m) {
            return m.recurrenteId === r.id && m.fecha === fecha;
          });
          if (!existe) {
            ESTADO.movimientos.push({
              id: uid('m'), tipo: r.tipo || 'gasto', monto: redondear2(r.monto), moneda: r.moneda || ESTADO.moneda,
              fecha: fecha, categoriaId: r.categoriaId, cuentaId: r.cuentaId, nota: r.nota || r.nombre,
              estado: 'pagado', comprobante: null, recurrenteId: r.id, creado: ahoraISO(), modificado: ahoraISO()
            });
            generados++;
          }
          r.ultimoGenerado = mes;
        }
      }
      mes = desplazarMes(mes, 1);
      guardia++;
    }
  });
  if (generados) guardarEstado();
  return generados;
}

/* ---------- presupuestos ---------- */

function presupuestoDe(categoriaId) {
  for (let i = 0; i < ESTADO.presupuestos.length; i++) {
    if (ESTADO.presupuestos[i].categoriaId === categoriaId) return ESTADO.presupuestos[i];
  }
  return null;
}

/* ---------- metas de ahorro ---------- */

function ahorroDe(meta) {
  return redondear2((meta.depositos || []).reduce(function (s, d) { return s + Number(d.monto || 0); }, 0));
}

/* ---------- datos de demostración ---------- */

function datosDemo() {
  const cat = function (id) { return id; };
  const mov = [];
  const meses = [desplazarMes(mesActualISO(), -2), desplazarMes(mesActualISO(), -1), mesActualISO()];
  const factores = [0.78, 0.9, 1];

  meses.forEach(function (m, idx) {
    mov.push({ tipo: 'ingreso', monto: 3200000, moneda: 'COP', fecha: m + '-05', categoriaId: cat('c_sueldo'), cuentaId: 'k_principal', nota: 'Sueldo mensual', estado: 'pagado' });
    if (idx === 2) {
      mov.push({ tipo: 'ingreso', monto: 850, moneda: 'USD', fecha: m + '-14', categoriaId: cat('c_freelance'), cuentaId: 'k_movil', nota: 'Trabajo por la tarde', estado: 'pagado' });
    }
    const gastos = [
      ['c_alimentacion', 620000, 'k_efectivo', 'Supermercado y mercado'],
      ['c_transporte', 180000, 'k_movil', 'Gasolina y pasajes'],
      ['c_vivienda', 1450000, 'k_principal', 'Alquiler'],
      ['c_servicios', 310000, 'k_principal', 'Luz, agua e internet'],
      ['c_ocio', 260000, 'k_tarjeta', 'Salidas y cine'],
      ['c_suscripciones', 95000, 'k_tarjeta', 'Streaming y apps']
    ];
    gastos.forEach(function (g, gi) {
      const dia = String(3 + gi * 3 + idx).padStart(2, '0');
      mov.push({ tipo: 'gasto', monto: Math.round(g[1] * factores[idx]), moneda: 'COP', fecha: m + '-' + dia, categoriaId: cat(g[0]), cuentaId: g[2], nota: g[3], estado: 'pagado' });
    });
    mov.push({ tipo: 'gasto', monto: 120000, moneda: 'COP', fecha: m + '-20', categoriaId: cat('c_salud'), cuentaId: 'k_efectivo', nota: 'Farmacia', estado: 'pagado' });
  });

  const mes1 = desplazarMes(mesActualISO(), -1);
  mov.push({ tipo: 'gasto', monto: 430000, moneda: 'COP', fecha: mes1 + '-18', categoriaId: cat('c_compras'), cuentaId: 'k_tarjeta', nota: 'Zapatillas', estado: 'pendiente' });

  const cuotas = [];
  const debtDefs = [
    { acreedor: 'Banco principal', tipoAcreedor: 'banco', montoTotal: 6000000, moneda: 'COP', tasaAnual: 18, numCuotas: 12, fechaInicio: desplazarMes(mesActualISO(), -3) + '-05' },
    { acreedor: 'Tarjeta de credito', tipoAcreedor: 'tarjeta', montoTotal: 2400000, moneda: 'COP', tasaAnual: 0, numCuotas: 6, fechaInicio: desplazarMes(mesActualISO(), -2) + '-10' }
  ];
  const deudas = debtDefs.map(function (def) {
    const d = Object.assign({ id: uid('d'), notas: '', creado: ahoraISO(), modificado: ahoraISO() }, def);
    d.cuotas = calcularCuotas(d);
    (d.cuotas || []).forEach(function (c, k) {
      if (k < 2) { c.pagada = true; c.fechaPago = c.fecha; }
    });
    return d;
  });

  ESTADO.movimientos = mov.map(function (m) {
    return Object.assign({ id: uid('m'), estado: 'pagado', comprobante: null, recurrenteId: null, creado: ahoraISO(), modificado: ahoraISO() }, m);
  });
  ESTADO.deudas = deudas;
  ESTADO.presupuestos = [
    { id: uid('p'), categoriaId: 'c_alimentacion', limite: 700000, moneda: 'COP' },
    { id: uid('p'), categoriaId: 'c_ocio', limite: 300000, moneda: 'COP' },
    { id: uid('p'), categoriaId: 'c_transporte', limite: 250000, moneda: 'COP' }
  ];
  ESTADO.metas = [
    { id: uid('m'), nombre: 'Fondo de emergencia', objetivo: 12000000, moneda: 'COP', fechaObjetivo: desplazarMes(mesActualISO(), 8) + '-30', depositos: [{ fecha: hoyISO(), monto: 2400000 }] }
  ];
  ESTADO.recurrentes = [
    { id: uid('r'), nombre: 'Alquiler', tipo: 'gasto', monto: 1450000, moneda: 'COP', categoriaId: 'c_vivienda', cuentaId: 'k_principal', diaMes: 5, activo: true, desde: desplazarMes(mesActualISO(), -3), ultimoGenerado: mesActualISO(), nota: 'Alquiler mensual' }
  ];
  ESTADO.ajustes.demo = true;
  guardarEstado();
}

function borrarTodo() {
  const nuevo = estadoVacio();
  ESTADO = nuevo;
  guardarEstado();
}

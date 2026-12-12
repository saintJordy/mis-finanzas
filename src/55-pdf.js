/* Generador de PDF propio: arma el reporte del periodo como archivo .pdf descargable.
   No usa librerías ni CDN (la app debe funcionar sin conexión).
   Usa las fuentes estándar Helvetica/Helvetica-Bold con codificación WinAnsi. */

/* --- Anchos de las fuentes (unidades de 1/1000 em, tabla estándar de Adobe) --- */

const PDF_ANCHOS = {
  normal: [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
    667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584],
  bold: [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278,
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
    975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
    667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
    333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
    611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584]
};

/* Las letras acentuadas miden igual que su letra base. */
const PDF_BASE_TILDE = {
  192: 65, 193: 65, 194: 65, 195: 65, 196: 65, 197: 65, 199: 67, 200: 69, 201: 69, 202: 69,
  203: 73, 204: 73, 205: 73, 206: 73, 207: 73, 209: 78, 210: 79, 211: 79, 212: 79, 213: 79,
  214: 79, 217: 85, 218: 85, 219: 85, 220: 85, 221: 89,
  224: 97, 225: 97, 226: 97, 227: 97, 228: 97, 229: 97, 231: 99, 232: 101, 233: 101, 234: 101,
  235: 105, 236: 105, 237: 105, 238: 105, 239: 105, 241: 110, 242: 111, 243: 111, 244: 111,
  245: 111, 246: 111, 248: 111, 249: 117, 250: 117, 251: 117, 252: 117, 253: 121, 255: 121,
  158: 46, 149: 45, 150: 45, 151: 45, 147: 45, 148: 45, 145: 39, 146: 39, 142: 44, 139: 39,
  136: 44, 152: 96, 133: 43, 131: 44, 132: 44, 134: 44, 135: 44, 130: 44, 145: 39, 146: 39
};

/* Caracteres tipográficos que sí existen en WinAnsi. */
const PDF_WINANSI = {
  0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87,
  0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91,
  0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98,
  0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F
};

const PDF_PAGINA = { w: 595.28, h: 841.89, margen: 40, arriba: 46, abajo: 46 };

/* --- Conversión de texto a bytes WinAnsi --- */

function pdfLimpia(texto) {
  /* Quita lo que no existe en WinAnsi (emoji, símbolos) para que no salga "?" en el PDF. */
  return String(texto == null ? '' : texto).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{FE0F}]/gu, '')
    .replace(/\u2713/g, 'OK').replace(/\u2717/g, 'x').replace(/\u2718/g, 'x');
}

function pdfBytes(texto) {
  const limpio = pdfLimpia(texto);
  const salida = [];
  for (let i = 0; i < limpio.length; i++) {
    const code = limpio.charCodeAt(i);
    if (code < 128) { salida.push(code); continue; }
    if (PDF_WINANSI[code] !== undefined) { salida.push(PDF_WINANSI[code]); continue; }
    if (code >= 160 && code <= 255) { salida.push(code); continue; }
    if (code < 160) { salida.push(63); continue; }
    salida.push(63);
  }
  return salida;
}

function pdfAncho(texto, tam, bold) {
  const tabla = PDF_ANCHOS[bold ? 'bold' : 'normal'];
  const limpio = pdfLimpia(texto);
  let total = 0;
  for (let i = 0; i < limpio.length; i++) {
    const code = limpio.charCodeAt(i);
    let ancho;
    if (code >= 32 && code <= 126) ancho = tabla[code - 32];
    else if (PDF_BASE_TILDE[code] !== undefined) ancho = tabla[PDF_BASE_TILDE[code] - 32];
    else if (code >= 160 && code <= 255) ancho = tabla[0];
    else ancho = tabla[0];
    total += ancho;
  }
  return (total / 1000) * tam;
}

function pdfRecorta(texto, anchoMax, tam, bold) {
  let t = String(texto == null ? '' : texto);
  if (pdfAncho(t, tam, bold) <= anchoMax) return t;
  const puntos = '...';
  while (t.length > 1 && pdfAncho(t + puntos, tam, bold) > anchoMax) t = t.slice(0, -1);
  return t + puntos;
}

/* --- Documento --- */

function pdfNuevoDoc() {
  return {
    paginas: [[]],
    pagina: 0,
    y: PDF_PAGINA.arriba,
    titulo: 'Mis Finanzas'
  };
}

function pdfOps(doc) { return doc.paginas[doc.pagina]; }

function pdfY(y) { return PDF_PAGINA.h - y; }

function pdfNuevaPagina(doc) {
  doc.paginas.push([]);
  doc.pagina = doc.paginas.length - 1;
  doc.y = PDF_PAGINA.arriba;
  return doc;
}

function pdfLimite(doc) { return PDF_PAGINA.h - PDF_PAGINA.abajo; }

function pdfEspacio(doc, alto) {
  if (doc.y + alto > pdfLimite(doc)) pdfNuevaPagina(doc);
}

function pdfColor(r, g, b, modo) {
  return pdfBytes(r + ' ' + g + ' ' + b + ' ' + modo + '\n');
}

function pdfRect(doc, x, y, w, h, color, relleno) {
  pdfOps(doc).push.apply(pdfOps(doc), pdfColor(color[0], color[1], color[2], relleno ? 'rg' : 'RG'));
  pdfOps(doc).push.apply(pdfOps(doc), pdfBytes(x + ' ' + pdfY(y + h) + ' ' + w + ' ' + h + ' re ' + (relleno ? 'f' : 'S') + '\n'));
}

function pdfLinea(doc, x1, y1, x2, y2, color, grosor) {
  pdfOps(doc).push.apply(pdfOps(doc), pdfColor(color[0], color[1], color[2], 'RG'));
  pdfOps(doc).push.apply(pdfOps(doc), pdfBytes((grosor || 0.6) + ' w\n'));
  pdfOps(doc).push.apply(pdfOps(doc), pdfBytes(x1 + ' ' + pdfY(y1) + ' m ' + x2 + ' ' + pdfY(y2) + ' l S\n'));
}

function pdfTexto(doc, x, y, texto, opciones) {
  const o = opciones || {};
  const tam = o.tam || 9;
  const bold = !!o.bold;
  const color = o.color || [0.09, 0.12, 0.18];
  let cadena = pdfLimpia(texto);
  if (o.maxW) cadena = pdfRecorta(cadena, o.maxW, tam, bold);
  let px = x;
  if (o.align === 'center') px = x - pdfAncho(cadena, tam, bold) / 2;
  else if (o.align === 'right') px = x - pdfAncho(cadena, tam, bold);

  pdfOps(doc).push.apply(pdfOps(doc), pdfColor(color[0], color[1], color[2], 'rg'));
  pdfOps(doc).push.apply(pdfOps(doc), pdfBytes('BT\n/F' + (bold ? '2' : '1') + ' ' + tam + ' Tf\n1 0 0 1 ' + px.toFixed(2) + ' ' + pdfY(y).toFixed(2) + ' Tm\n('));
  /* Escapa (, ) y \ anteponiendo la barra (sin perder el carácter). */
  const escapados = [];
  pdfBytes(cadena).forEach(function (b) {
    if (b === 40 || b === 41 || b === 92) escapados.push(92);
    escapados.push(b);
  });
  pdfOps(doc).push.apply(pdfOps(doc), escapados);
  pdfOps(doc).push.apply(pdfOps(doc), pdfBytes(') Tj\nET\n'));
}

/* --- Bloques del reporte --- */

function pdfTituloSeccion(doc, texto) {
  pdfEspacio(doc, 32);
  pdfRect(doc, PDF_PAGINA.margen, doc.y - 8, 3, 12, [0.05, 0.09, 0.15], true);
  pdfTexto(doc, PDF_PAGINA.margen + 9, doc.y, texto, { tam: 11, bold: true });
  doc.y += 22;
}

function pdfKpis(doc, kpis) {
  const util = PDF_PAGINA.w - PDF_PAGINA.margen * 2;
  const ancho = (util - (kpis.length - 1) * 8) / kpis.length;
  pdfEspacio(doc, 44);
  const y = doc.y;
  kpis.forEach(function (k, i) {
    const x = PDF_PAGINA.margen + i * (ancho + 8);
    pdfRect(doc, x, y, ancho, 36, [0.85, 0.87, 0.9], true);
    pdfRect(doc, x, y, ancho, 36, [0.55, 0.58, 0.63], false);
    pdfTexto(doc, x + 6, y + 10, k.etiqueta.toUpperCase(), { tam: 6.5, color: [0.36, 0.4, 0.46] });
    pdfTexto(doc, x + 6, y + 24, k.valor, { tam: 11, bold: true, maxW: ancho - 12 });
  });
  doc.y += 48;
}

function pdfGraficaEvolucion(doc, evolucion) {
  const util = PDF_PAGINA.w - PDF_PAGINA.margen * 2;
  const alto = 105;
  pdfEspacio(doc, alto + 26);
  const base = doc.y + alto;
  let max = 0;
  evolucion.forEach(function (d) { max = Math.max(max, d.ingresos || 0, d.gastos || 0); });
  if (max <= 0) max = 1;

  for (let g = 0; g <= 4; g++) {
    const y = base - (alto / 4) * g;
    pdfLinea(doc, PDF_PAGINA.margen, y, PDF_PAGINA.margen + util, y, [0.88, 0.9, 0.93], 0.5);
    pdfTexto(doc, PDF_PAGINA.margen - 4, y - 3, numero(max * g / 4, 0), { tam: 6, align: 'right', color: [0.4, 0.44, 0.5] });
  }

  const paso = util / evolucion.length;
  const anchoBarra = Math.min(9, paso * 0.26);
  evolucion.forEach(function (d, i) {
    const centro = PDF_PAGINA.margen + paso * i + paso / 2;
    const hi = (d.ingresos || 0) / max * alto;
    const hg = (d.gastos || 0) / max * alto;
    if (hi > 0) pdfRect(doc, centro - anchoBarra - 1, base - hi, anchoBarra, hi, [0.07, 0.5, 0.36], true);
    if (hg > 0) pdfRect(doc, centro + 1, base - hg, anchoBarra, hg, [0.78, 0.15, 0.15], true);
    pdfTexto(doc, centro, base + 10, d.etiqueta || '', { tam: 6, align: 'center', color: [0.4, 0.44, 0.5] });
  });
  pdfLinea(doc, PDF_PAGINA.margen, base, PDF_PAGINA.margen + util, base, [0.6, 0.63, 0.68], 0.7);

  pdfRect(doc, PDF_PAGINA.margen, base + 30, 6, 5, [0.07, 0.5, 0.36], true);
  pdfTexto(doc, PDF_PAGINA.margen + 9, base + 29, 'Ingresos', { tam: 6.5, color: [0.4, 0.44, 0.5] });
  pdfRect(doc, PDF_PAGINA.margen + 45, base + 30, 6, 5, [0.78, 0.15, 0.15], true);
  pdfTexto(doc, PDF_PAGINA.margen + 54, base + 29, 'Gastos', { tam: 6.5, color: [0.4, 0.44, 0.5] });

  doc.y = base + 42;
}

function pdfTabla(doc, columnas, filas, opciones) {
  const o = opciones || {};
  const util = PDF_PAGINA.w - PDF_PAGINA.margen * 2;
  const suma = columnas.reduce(function (s, c) { return s + c.ancho; }, 0);
  const factor = util / suma;
  const anchos = columnas.map(function (c) { return c.ancho * factor; });
  const altoFila = o.altoFila || 15;

  function pintarEncabezado() {
    pdfEspacio(doc, altoFila * 2);
    const y = doc.y;
    pdfRect(doc, PDF_PAGINA.margen, y, util, altoFila, [0.93, 0.93, 0.93], true);
    let x = PDF_PAGINA.margen;
    columnas.forEach(function (c, i) {
      const px = c.align === 'right' ? x + anchos[i] - 4 : x + 4;
      pdfTexto(doc, px, y + 10, c.etiqueta.toUpperCase(), {
        tam: 6.5, bold: true, align: c.align === 'right' ? 'right' : 'left', maxW: anchos[i] - 8
      });
      x += anchos[i];
    });
    doc.y = y + altoFila;
  }

  function pintarFila(fila, esTotal) {
    const y = doc.y;
    let x = PDF_PAGINA.margen;
    columnas.forEach(function (c, i) {
      const valor = fila[i];
      if (c.etiqueta) {
        const px = c.align === 'right' ? x + anchos[i] - 4 : x + 4;
        pdfTexto(doc, px, y + 10, valor, {
          tam: c.tam || 7.5, bold: esTotal ? true : !!c.bold, align: c.align === 'right' ? 'right' : 'left',
          maxW: anchos[i] - 8, color: c.color
        });
      }
      x += anchos[i];
    });
    doc.y = y + altoFila;
    pdfLinea(doc, PDF_PAGINA.margen, doc.y, PDF_PAGINA.margen + util, doc.y, esTotal ? [0.5, 0.53, 0.58] : [0.85, 0.87, 0.9], esTotal ? 1 : 0.4);
  }

  pintarEncabezado();

  filas.forEach(function (fila) {
    if (doc.y + altoFila > pdfLimite(doc)) {
      pdfNuevaPagina(doc);
      pintarEncabezado();
    }
    pintarFila(fila, false);
  });

  if (o.filaTotal) {
    if (doc.y + altoFila > pdfLimite(doc)) {
      pdfNuevaPagina(doc);
      pintarEncabezado();
    }
    pintarFila(o.filaTotal, true);
  }

  doc.y += 10;
}

/* --- Ensamblado del archivo --- */

function pdfArmar(doc) {
  const objetos = [];
  objetos[0] = pdfBytes('<< /Type /Catalog /Pages 2 0 R >>');
  objetos[1] = null;
  objetos[2] = pdfBytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objetos[3] = pdfBytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  const refs = [];
  doc.paginas.forEach(function (contenido) {
    const numPagina = objetos.length + 1;
    objetos.push(null);
    const numContenido = objetos.length + 1;
    objetos.push(null);
    refs.push(numPagina);
    objetos[numPagina - 1] = pdfBytes(
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PDF_PAGINA.w + ' ' + PDF_PAGINA.h + '] ' +
      '/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + numContenido + ' 0 R >>'
    );
    objetos[numContenido - 1] = pdfBytes('<< /Length ' + contenido.length + ' >>\nstream\n')
      .concat(contenido, pdfBytes('\nendstream'));
  });

  objetos[1] = pdfBytes('<< /Type /Pages /Kids [' + refs.map(function (r) { return r + ' 0 R'; }).join(' ') + '] /Count ' + refs.length + ' >>');

  const salida = [];
  const empujar = function (bytes) { for (let i = 0; i < bytes.length; i++) salida.push(bytes[i]); };
  empujar(pdfBytes('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'));

  const offsets = [];
  for (let i = 0; i < objetos.length; i++) {
    offsets.push(salida.length);
    empujar(pdfBytes((i + 1) + ' 0 obj\n'));
    empujar(objetos[i]);
    empujar(pdfBytes('\nendobj\n'));
  }

  const posXref = salida.length;
  empujar(pdfBytes('xref\n0 ' + (objetos.length + 1) + '\n'));
  empujar(pdfBytes('0000000000 65535 f \n'));
  offsets.forEach(function (o) {
    empujar(pdfBytes(String(o).padStart(10, '0') + ' 00000 n \n'));
  });
  empujar(pdfBytes('trailer\n<< /Size ' + (objetos.length + 1) + ' /Root 1 0 R /Info << /Title (Mis Finanzas) /Producer (Mis Finanzas) >> >>\nstartxref\n' + posXref + '\n%%EOF\n'));

  return new Uint8Array(salida);
}

/* --- Reporte completo en PDF --- */

function pdfGenerarReporte(datos) {
  const doc = pdfNuevoDoc();
  const util = PDF_PAGINA.w - PDF_PAGINA.margen * 2;
  const m = datos.moneda;

  /* Encabezado */
  pdfTexto(doc, PDF_PAGINA.margen, doc.y, 'Mis Finanzas - reporte consolidado', { tam: 15, bold: true });
  doc.y += 17;
  pdfTexto(doc, PDF_PAGINA.margen, doc.y, 'Periodo: ' + datos.etiqueta + '  |  Moneda: ' + m.nombre + ' (' + m.simbolo + ')  |  Generado el ' + fechaCorta(hoyISO()), {
    tam: 8, color: [0.35, 0.39, 0.45]
  });
  doc.y += 12;
  pdfLinea(doc, PDF_PAGINA.margen, doc.y, PDF_PAGINA.margen + util, doc.y, [0.08, 0.1, 0.15], 1.2);
  doc.y += 16;

  /* Totales */
  pdfTituloSeccion(doc, 'Totales del periodo');
  pdfKpis(doc, [
    { etiqueta: 'Ingresos', valor: dinero(datos.totales.ingresos, m.codigo) },
    { etiqueta: 'Gastos', valor: dinero(datos.totales.gastos, m.codigo) },
    { etiqueta: 'Balance', valor: dinero(datos.totales.balance, m.codigo) },
    { etiqueta: 'Saldo de deudas', valor: dinero(datos.saldoDeudas, m.codigo) }
  ]);

  /* Evolución */
  pdfTituloSeccion(doc, 'Evolución de los últimos 6 meses');
  pdfGraficaEvolucion(doc, datos.evolucion);

  /* Gastos por categoría */
  pdfTituloSeccion(doc, 'Gastos por categoría');
  if (datos.catsGasto.length) {
    pdfTabla(doc,
      [{ etiqueta: 'Categoría', ancho: 200 }, { etiqueta: 'Movimientos', ancho: 90, align: 'right' }, { etiqueta: 'Total', ancho: 110, align: 'right', bold: true }],
      datos.catsGasto.map(function (c) { return [c.nombre, String(c.cuenta), dinero(c.total, m.codigo)]; }),
      { filaTotal: ['Total de gastos', '', dinero(datos.totales.gastos, m.codigo)] }
    );
  } else {
    pdfTexto(doc, PDF_PAGINA.margen, doc.y, 'Sin gastos registrados en el periodo.', { tam: 8, color: [0.4, 0.44, 0.5] });
    doc.y += 14;
  }

  /* Ingresos por categoría */
  pdfTituloSeccion(doc, 'Ingresos por categoría');
  if (datos.catsIngreso.length) {
    pdfTabla(doc,
      [{ etiqueta: 'Categoría', ancho: 290 }, { etiqueta: 'Total', ancho: 110, align: 'right', bold: true }],
      datos.catsIngreso.map(function (c) { return [c.nombre, dinero(c.total, m.codigo)]; }),
      { filaTotal: ['Total de ingresos', dinero(datos.totales.ingresos, m.codigo)] }
    );
  } else {
    pdfTexto(doc, PDF_PAGINA.margen, doc.y, 'Sin ingresos registrados en el periodo.', { tam: 8, color: [0.4, 0.44, 0.5] });
    doc.y += 14;
  }

  /* Movimientos */
  pdfTituloSeccion(doc, 'Movimientos del periodo (' + datos.movimientos.length + ')');
  if (datos.movimientos.length) {
    pdfTabla(doc,
      [
        { etiqueta: 'Fecha', ancho: 70 },
        { etiqueta: 'Tipo', ancho: 55 },
        { etiqueta: 'Categoría', ancho: 85 },
        { etiqueta: 'Cuenta', ancho: 85 },
        { etiqueta: 'Nota', ancho: 120 },
        { etiqueta: 'Monto', ancho: 85, align: 'right', bold: true }
      ],
      datos.movimientos.map(function (mv) {
        return [
          fechaCorta(mv.fecha),
          mv.tipo === 'ingreso' ? 'Ingreso' : 'Gasto',
          categoriaPorId(mv.categoriaId).nombre,
          cuentaPorId(mv.cuentaId).nombre,
          mv.nota || '',
          (mv.tipo === 'ingreso' ? '' : '-') + dinero(convertir(mv.monto, mv.moneda, m.codigo), m.codigo)
        ];
      }),
      { altoFila: 13 }
    );
  } else {
    pdfTexto(doc, PDF_PAGINA.margen, doc.y, 'No hay movimientos en el periodo.', { tam: 8, color: [0.4, 0.44, 0.5] });
    doc.y += 14;
  }

  /* Deudas */
  pdfTituloSeccion(doc, 'Estado de las deudas');
  if (datos.deudas.length) {
    pdfTabla(doc,
      [
        { etiqueta: 'Acreedor', ancho: 120 },
        { etiqueta: 'Cuotas', ancho: 55, align: 'right' },
        { etiqueta: 'Total', ancho: 80, align: 'right' },
        { etiqueta: 'Pagado', ancho: 80, align: 'right' },
        { etiqueta: 'Saldo', ancho: 80, align: 'right', bold: true }
      ],
      datos.deudas.map(function (d) {
        return [
          d.acreedor,
          d.pagadas + '/' + d.numCuotas,
          dinero(d.total, m.codigo),
          dinero(d.pagado, m.codigo),
          dinero(d.resta, m.codigo)
        ];
      })
    );
  } else {
    pdfTexto(doc, PDF_PAGINA.margen, doc.y, 'No hay deudas registradas.', { tam: 8, color: [0.4, 0.44, 0.5] });
    doc.y += 14;
  }

  /* Próximos vencimientos */
  pdfTituloSeccion(doc, 'Próximos vencimientos');
  if (datos.vencimientos.length) {
    pdfTabla(doc,
      [
        { etiqueta: 'Acreedor', ancho: 150 },
        { etiqueta: 'Cuota', ancho: 70 },
        { etiqueta: 'Vence', ancho: 90 },
        { etiqueta: 'Monto', ancho: 90, align: 'right', bold: true }
      ],
      datos.vencimientos.map(function (v) {
        return [v.acreedor, v.cuota, v.fecha, dinero(v.monto, m.codigo)];
      })
    );
  } else {
    pdfTexto(doc, PDF_PAGINA.margen, doc.y, 'No hay cuotas por vencer.', { tam: 8, color: [0.4, 0.44, 0.5] });
    doc.y += 14;
  }

  /* Pie de página en todas las páginas */
  doc.paginas.forEach(function (contenido, i) {
    const yPie = PDF_PAGINA.h - 28;
    const ops = doc.paginas[i];
    const antes = ops.length;
    ops.push.apply(ops, pdfColor(0.45, 0.48, 0.54, 'rg'));
    ops.push.apply(ops, pdfBytes('BT\n/F1 6.5 Tf\n1 0 0 1 ' + PDF_PAGINA.margen + ' ' + pdfY(yPie).toFixed(2) + ' Tm\n('));
    ops.push.apply(ops, pdfBytes('Generado con Mis Finanzas el ' + fechaLarga(hoyISO()) + '. Importes convertidos a ' + m.nombre + ' (' + m.simbolo + ').'));
    ops.push.apply(ops, pdfBytes(') Tj\nET\n'));
    ops.push.apply(ops, pdfBytes('BT\n/F1 6.5 Tf\n1 0 0 1 ' + (PDF_PAGINA.w - PDF_PAGINA.margen).toFixed(2) + ' ' + pdfY(yPie).toFixed(2) + ' Tm\n('));
    ops.push.apply(ops, pdfBytes('Página ' + (i + 1) + ' de ' + doc.paginas.length));
    ops.push.apply(ops, pdfBytes(') Tj\nET\n'));
    void antes;
  });

  return pdfArmar(doc);
}

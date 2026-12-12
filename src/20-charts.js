/* Gráficas en SVG puro (sin librerías externas: la app funciona sin conexión). */

const COLOR_INGRESOS = '#12805c';
const COLOR_GASTOS = '#c62828';
const COLOR_PALETA = ['#2f5bea', '#e06c2b', '#12805c', '#7a3fd1', '#0f8fa8', '#b0269b', '#8a5a2b', '#c62828', '#4a7d1e', '#6b7280'];

/* Barras agrupadas: ingresos vs gastos mes a mes. */
function graficaEvolucion(datos) {
  const W = 640, H = 280, mL = 58, mR = 10, mT = 14, mB = 48;
  const ancho = W - mL - mR, alto = H - mT - mB;
  if (!datos.length) return svgVacio('Sin datos para graficar');

  let max = 0;
  datos.forEach(function (d) { max = Math.max(max, d.ingresos || 0, d.gastos || 0); });
  if (max <= 0) return svgVacio('Todavía no hay ingresos ni gastos en estos meses.');
  max = maxRedondo(max);

  const n = datos.length;
  const paso = ancho / n;
  const anchoBarra = Math.max(6, Math.min(26, paso * 0.32));

  let svg = '<svg class="grafica" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Evolución mensual de ingresos y gastos">';
  svg += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#ffffff" rx="8"/>';

  for (let g = 0; g <= 4; g++) {
    const y = mT + alto - (alto / 4) * g;
    svg += '<line x1="' + mL + '" y1="' + y + '" x2="' + (W - mR) + '" y2="' + y + '" stroke="#dfe4ec" stroke-width="1"/>';
    svg += '<text x="' + (mL - 6) + '" y="' + (y + 4) + '" font-size="10" text-anchor="end" fill="#5b6676">' + numero(max * g / 4, 0) + '</text>';
  }

  datos.forEach(function (d, i) {
    const cx = mL + paso * i + paso / 2;
    const hi = (d.ingresos || 0) / max * alto;
    const hg = (d.gastos || 0) / max * alto;
    svg += '<rect x="' + (cx - anchoBarra - 2) + '" y="' + (mT + alto - hi) + '" width="' + anchoBarra + '" height="' + Math.max(0, hi) + '" rx="3" fill="' + COLOR_INGRESOS + '"><title>Ingresos: ' + numero(d.ingresos) + '</title></rect>';
    svg += '<rect x="' + (cx + 2) + '" y="' + (mT + alto - hg) + '" width="' + anchoBarra + '" height="' + Math.max(0, hg) + '" rx="3" fill="' + COLOR_GASTOS + '"><title>Gastos: ' + numero(d.gastos) + '</title></rect>';
    const etq = d.etiqueta || d.mes || '';
    svg += '<text x="' + cx + '" y="' + (H - 28) + '" font-size="10" text-anchor="middle" fill="#5b6676">' + esc(etq) + '</text>';
  });

  svg += '<rect x="' + mL + '" y="' + (H - 12) + '" width="10" height="8" rx="2" fill="' + COLOR_INGRESOS + '"/>';
  svg += '<text x="' + (mL + 15) + '" y="' + (H - 4) + '" font-size="10" fill="#5b6676">Ingresos</text>';
  svg += '<rect x="' + (mL + 80) + '" y="' + (H - 12) + '" width="10" height="8" rx="2" fill="' + COLOR_GASTOS + '"/>';
  svg += '<text x="' + (mL + 95) + '" y="' + (H - 4) + '" font-size="10" fill="#5b6676">Gastos</text>';
  svg += '</svg>';
  return svg;
}

/* Redondea el tope del eje a un número "limpio" (1, 2, 2.5, 5 × 10^n). */
function maxRedondo(valor) {
  const exp = Math.floor(Math.log10(valor));
  const base = Math.pow(10, exp);
  const n = valor / base;
  let paso;
  if (n <= 1) paso = 1;
  else if (n <= 2) paso = 2;
  else if (n <= 2.5) paso = 2.5;
  else if (n <= 5) paso = 5;
  else paso = 10;
  return paso * base;
}

/* Dona por categoría. */
function graficaDona(items) {
  const total = items.reduce(function (s, i) { return s + i.valor; }, 0);
  if (!items.length || total <= 0) return svgVacio('Sin datos para graficar');

  const W = 320, H = 220, cx = 110, cy = 110, r = 78, grosor = 30;
  let ang = -Math.PI / 2;
  let svg = '<svg class="grafica" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Distribución por categoría">';
  svg += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#ffffff" rx="8"/>';

  items.forEach(function (it, i) {
    const frac = it.valor / total;
    const fin = ang + frac * Math.PI * 2;
    const grande = frac > 0.5 ? 1 : 0;
    const x1 = cx + r * Math.cos(ang), y1 = cy + r * Math.sin(ang);
    const x2 = cx + r * Math.cos(fin), y2 = cy + r * Math.sin(fin);
    const x3 = cx + (r - grosor) * Math.cos(fin), y3 = cy + (r - grosor) * Math.sin(fin);
    const x4 = cx + (r - grosor) * Math.cos(ang), y4 = cy + (r - grosor) * Math.sin(ang);
    const color = it.color || COLOR_PALETA[i % COLOR_PALETA.length];
    const d = 'M ' + x1 + ' ' + y1 + ' A ' + r + ' ' + r + ' 0 ' + grande + ' 1 ' + x2 + ' ' + y2 +
      ' L ' + x3 + ' ' + y3 + ' A ' + (r - grosor) + ' ' + (r - grosor) + ' 0 ' + grande + ' 0 ' + x4 + ' ' + y4 + ' Z';
    svg += '<path d="' + d + '" fill="' + color + '" stroke="#ffffff" stroke-width="1"><title>' + esc(it.nombre) + ': ' + numero(it.valor) + '</title></path>';
    ang = fin;
  });

  svg += '<text x="' + cx + '" y="' + (cy - 2) + '" font-size="12" text-anchor="middle" fill="#5b6676">Total</text>';
  svg += '<text x="' + cx + '" y="' + (cy + 16) + '" font-size="15" font-weight="700" text-anchor="middle" fill="#16202f">' + numero(total, 0) + '</text>';
  svg += '</svg>';
  return svg;
}

/* Barra horizontal (uso en metas y presupuestos dentro del PDF). */
function barraHorizontalSVG(valor, maximo, color) {
  const pctMax = maximo > 0 ? Math.min(1, valor / maximo) : 0;
  const W = 400, H = 18;
  return '<svg class="grafica" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" style="height:16px">' +
    '<rect x="0" y="2" width="' + W + '" height="14" rx="7" fill="#e6eaf2"/>' +
    '<rect x="0" y="2" width="' + (W * pctMax) + '" height="14" rx="7" fill="' + (color || '#2f5bea') + '"/>' +
    '</svg>';
}

function svgVacio(mensaje) {
  return '<div class="vacio">' + esc(mensaje) + '</div>';
}

/* Piezas de interfaz compartidas: avisos flotantes, modales y confirmaciones. */

function toast(mensaje, tipo, segundos) {
  const viejo = $('.aviso-flotante');
  if (viejo) viejo.remove();
  const el = document.createElement('div');
  el.className = 'aviso-flotante' + (tipo ? ' ' + tipo : '');
  el.setAttribute('role', 'status');
  el.textContent = mensaje;
  document.body.appendChild(el);
  setTimeout(function () { if (el.parentNode) el.remove(); }, (segundos || 3.2) * 1000);
}

let modalActual = null;

function abrirModal(opciones) {
  cerrarModal();
  const velo = document.createElement('div');
  velo.className = 'velo';
  velo.innerHTML =
    '<div class="modal" role="dialog" aria-modal="true" aria-label="' + esc(opciones.titulo || 'Diálogo') + '">' +
      '<div class="titulo">' + (opciones.icono ? esc(opciones.icono) + ' ' : '') + esc(opciones.titulo || '') +
      '<button type="button" data-cerrar aria-label="Cerrar">×</button></div>' +
      '<div class="modal-cuerpo">' + (opciones.cuerpo || '') + '</div>' +
      (opciones.pie === false ? '' : '<div class="botonera modal-pie"></div>') +
    '</div>';

  document.body.appendChild(velo);
  document.body.style.overflow = 'hidden';

  const api = {
    velo: velo,
    elemento: velo.querySelector('.modal'),
    cuerpo: velo.querySelector('.modal-cuerpo'),
    pie: velo.querySelector('.modal-pie'),
    cerrar: cerrarModal
  };

  velo.addEventListener('click', function (ev) {
    if (ev.target === velo && opciones.cerrarAlTocarFuera !== false) cerrarModal();
  });
  velo.querySelector('[data-cerrar]').addEventListener('click', function () { cerrarModal(); });

  if (opciones.pie !== false && opciones.botonera) {
    opciones.botonera.forEach(function (b) {
      const btn = document.createElement('button');
      btn.className = 'btn ' + (b.clase || '');
      btn.type = 'button';
      btn.textContent = b.texto;
      btn.addEventListener('click', function () {
        if (b.alClicar) b.alClicar(api); else cerrarModal();
      });
      api.pie.appendChild(btn);
    });
  }

  if (opciones.alAbrir) opciones.alAbrir(api);
  const primero = velo.querySelector('input, select, textarea, button.btn');
  if (primero && !('ontouchstart' in window)) setTimeout(function () { primero.focus(); }, 60);

  modalActual = api;
  return api;
}

function cerrarModal() {
  if (modalActual) {
    if (modalActual.velo.parentNode) modalActual.velo.parentNode.removeChild(modalActual.velo);
    modalActual = null;
    document.body.style.overflow = '';
  }
}

function confirmar(titulo, mensaje, textoOk) {
  return new Promise(function (resolve) {
    const api = abrirModal({
      titulo: titulo,
      cuerpo: '<p style="margin:0 0 4px">' + mensaje + '</p>',
      botonera: [
        { texto: 'Cancelar', clase: '' },
        {
          texto: textoOk || 'Sí, continuar', clase: 'peligro',
          alClicar: function (m) { m.cerrar(); resolve(true); }
        }
      ]
    });
    const obs = new MutationObserver(function () {
      if (!document.body.contains(api.velo)) { obs.disconnect(); resolve(false); }
    });
    obs.observe(document.body, { childList: true, subtree: true });
  });
}

/* Listas de <option> para los formularios. */
function opcionesCategorias(tipo, seleccionado) {
  return categoriasPorTipo(tipo).map(function (c) {
    return '<option value="' + esc(c.id) + '"' + (c.id === seleccionado ? ' selected' : '') + '>' + esc(c.icono + ' ' + c.nombre) + '</option>';
  }).join('');
}

function opcionesCuentas(seleccionado) {
  return ESTADO.cuentas.map(function (c) {
    return '<option value="' + esc(c.id) + '"' + (c.id === seleccionado ? ' selected' : '') + '>' + esc(c.nombre) + '</option>';
  }).join('');
}

function opcionesMonedas(seleccionado) {
  return simbolosMoneda().map(function (m) {
    return '<option value="' + m + '"' + (m === seleccionado ? ' selected' : '') + '>' + esc(ESTADO.monedas[m].nombre + ' (' + simboloMoneda(m) + ')') + '</option>';
  }).join('');
}

function opcionesMeses(seleccionado) {
  const n = 18;
  let html = '';
  for (let i = 0; i < n; i++) {
    const m = desplazarMes(mesActualISO(), -i);
    html += '<option value="' + m + '"' + (m === seleccionado ? ' selected' : '') + '>' + esc(nombreMes(m)) + '</option>';
  }
  return html;
}

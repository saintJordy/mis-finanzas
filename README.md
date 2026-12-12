# Mis Finanzas — control de finanzas personales

Aplicación web para llevar tus ingresos, gastos y deudas **en el celular y en la PC**, sin crear cuentas y sin internet.

- Los datos viven **en cada dispositivo**: el celular guarda lo que registras y la PC guarda su propia información.
- Cuando el celular y la PC están en la **misma red wifi**, **lo que registras en el celular llega solo a la PC** (o con un botón: **«Actualizar la PC»**).
- Funciona **sin conexión**: en el celular se puede registrar aunque no haya internet ni la PC esté encendida.
- Se puede **instalar como app** (PWA) en Android, iPhone y PC, y además viene un **archivo HTML único** para copiar a cualquier equipo.
- El **PDF del reporte se genera dentro de la app**, sin librerías externas y sin internet.

![Resumen de la app](docs/resumen.png)

---

## Qué resuelve

El problema real de llevar las finanzas personales: la hoja de cálculo se desordena, la app del celular no manda los datos a la PC y el reporte hay que armarlo a mano.

Esta app lo resuelve con tres piezas:

| Necesidad | Cómo lo resuelve |
|---|---|
| Registrar rápido en el celular | Pantalla simple con teclado numérico y botones grandes |
| Tener todo en la PC | La PC se actualiza sola cuando el celular llega a la misma red |
| No depender de internet ni de cuentas | Todo se guarda en el propio dispositivo; el PDF se arma dentro de la app |
| No perder datos | Copia de seguridad en `.json`, con opción de fusionar o reemplazar |

## Funciones

- **Resumen** con ingresos, gastos, balance, evolución de los últimos 12 meses, desección por categoría, presupuestos y metas de ahorro, y los botones **Registrar un gasto** / **Registrar un ingreso** a la vista.
- **Movimientos**: monto, moneda, fecha, categoría, cuenta, nota y **foto del comprobante**. Filtros por mes, tipo y categoría, búsqueda, editar, borrar, marcar pendiente o cobrado, e importar/exportar CSV.
- **Deudas**: préstamos de banco, tarjeta o persona. Genera el **plan de cuotas mes a mes** (con amortización si hay interés o en partes iguales si no), permite marcar cada cuota como pagada, recalcula el saldo y muestra los **próximos vencimientos**.
- **Reportes**: consolidado del periodo en A4, **PDF descargable** generado dentro de la app, vista imprimible y compartir por WhatsApp o correo.
- **Extras**: **presupuestos** por categoría con aviso al llegar al 80 %, **gastos recurrentes** que se autogeneran cada mes y **metas de ahorro** con progreso.
- **Ajustes**: moneda por defecto (pes o dólares) y tipo de cambio, categorías y cuentas editables, **sincronización con el celular**, copia de seguridad `.json`, instalación de la app y borrado de datos.
- **Multimoneda**: cada movimiento guarda su propia moneda; los totales del resumen se convierten a la moneda por defecto.

## Las dos vistas

**En la PC** está todo: gráficas, deudas, presupuestos, metas y el PDF.

![Vista de PC](docs/extras.png)

**En el celular** está la pantalla de captura: registrar en segundos y mandar a la PC.

![Vista de celular](docs/celular-captura.png)

## La moneda

La app usa **pesos colombianos (COP)** y, como segunda opción, **dólares (US$)**. Cada movimiento
guarda la moneda en la que lo registraste; los totales del Resumen se convierten a la moneda por
defecto usando el tipo de cambio de Ajustes.

Si venías de una versión anterior que usaba soles, la app **migra tus datos al abrir**: cambia la
moneda de lo que ya tenías guardado **sin tocar los montos** y te avisa con un mensaje. Si esos
montos estaban en soles, puedes convertirlos con el tipo de cambio que tengas en Ajustes.

## La clave interna, el acceso y el reseteo

La app arranca **en blanco**: no trae datos de ejemplo, así que lo que ves es lo que registras.

Para proteger la información hay una **clave interna de 4 dígitos** (Ajustes → *Clave interna*). Esa misma clave hace dos cosas:

| Dónde | Qué pasa |
|---|---|
| **Al abrir la app** | Si hay clave, la app **arranca bloqueada**: pide los 4 dígitos antes de dejarte usar nada. Sin la clave correcta no se ve ni un dato. |
| **Al dejar la app en blanco** | Borra todo lo del dispositivo (movimientos, deudas, presupuestos, metas, ajustes y la propia clave) y deja la app como recién instalada. Pide la clave y después una confirmación. |
| **Al borrar todos los datos** | También pide la clave (en PC y en celular). |

Detalles que importan:

| | |
|---|---|
| La clave se guarda **como hash**, no en texto plano | En el archivo local del dispositivo queda `2085881665`, nunca `1234` |
| Solo son **4 dígitos**, validados | Si no son 4 números, la app lo dice y no deja seguir |
| **Nunca sale por la red** | Es local, como todo lo demás de la app |
| Si no hay clave todavía | La app abre normal y la clave se crea en Ajustes; a partir de ahí, la app sí queda bloqueada |
| Si se olvida la clave | No hay recuperación: hay que borrar los datos del sitio en el navegador y empezar de cero (por eso conviene exportar la copia de seguridad de vez en cuando) |

## Cómo se usa en 30 segundos

1. **En la PC**: doble clic en `iniciar-servidor.bat`. Se abre una ventana con las direcciones exactas:
   ```
   En ESTA PC:      http://localhost:8000
   En el CELULAR:   http://192.168.1.2:8000
   ```
   Si el puerto 8000 está ocupado, el lanzador usa el siguiente libre y te dice cuál.
2. **En el celular**: abre la dirección de la red local (mismo wifi) o instala el **APK** (ver más abajo).
3. **Registra** un ingreso o un gasto en el celular.
4. **Llega a la PC**: la PC se actualiza sola. También puedes tocar **«Actualizar la PC»** en el celular.

### Sin servidor: el archivo único

Abre `dist/mis-finanzas.html` con doble clic, o cópialo al celular. Funciona igual, pero en ese caso la PC **no** recibe lo del celular (para eso hace falta el lanzador abierto).

### Instalar como app

La app se puede instalar desde el navegador (botón **«Instalar»** en la esquina superior derecha). En Android hay además un **APK** ya firmado, que además funciona **sin internet** y trae el botón **«Actualizar la PC»**.

## Cómo está hecho

**Sin framework y sin dependencias externas**: HTML, CSS y JavaScript plano, modularizado en archivos numerados que se cargan en orden. Todo lo que se ve está hecho a mano, incluidas las gráficas y el generador de PDF.

| Pieza | Detalle |
|---|---|
| Frontend | HTML + CSS + JavaScript plano, sin librerías ni CDN |
| Gráficas | SVG generado por el propio código (`src/20-charts.js`) |
| PDF | Generador propio que arma el `.pdf` byte a byte (`src/55-pdf.js`) |
| Sincronización | `POST` a la PC por la red local (`src/93-sync.js` + `servidor.js`) |
| Servidor | Node.js sin dependencias, en `servidor.js` |
| Sin conexión | Service worker (`sw.js`) + manifest de PWA |
| Instalable en Android | Proyecto Java propio, compilado con las herramientas del SDK (sin Gradle) |

### Estructura

```
index.html              página de la app (con CSS y JS externos)
app.css                 estilos
src/                    código de la app, por módulos
  00-util.js             utilidades (formato de números, moneda, archivos)
  05-clave.js            clave interna de 4 dígitos y reseteo de la app
  10-store.js            estado, persistencia y datos de ejemplo
  20-charts.js           gráficas en SVG
  30-ui.js               componentes de interfaz
  35-captura.js          pantalla simple de captura del celular
  40-movimientos.js      registrar, filtrar y exportar movimientos
  50-deudas.js           deudas y plan de cuotas
  55-pdf.js              generador de PDF propio (sin CDN)
  60-resumen.js          resumen con gráficas y presupuestos
  70-reportes.js         reporte en A4, PDF y compartir
  80-extras.js           presupuestos, recurrentes y metas
  90-ajustes.js          moneda, categorías, cuentas, copia de seguridad
  93-sync.js             sincronización por red local (celular ⇄ PC)
  95-app.js              arranque, navegación y modo celular/PC
servidor.js             servidor local: sirve la app y recibe lo del celular
site/                   lo que se sirve por http (PWA instalable)
dist/mis-finanzas.html  archivo único, todo dentro, para copiar a cualquier equipo
build.js                arma el archivo único y la carpeta site/
iniciar-servidor.bat    lanzador de la PC (doble clic)
manifest.webmanifest    datos de la PWA
sw.js                   service worker: guarda la app para trabajar sin conexión
iconos/                 íconos de la app
docs/                   capturas de pantalla
```

## Ejecutar o modificar

```bash
node build.js        # regenera dist/mis-finanzas.html y la carpeta site/
node servidor.js     # levanta el servidor local en el puerto 8000
```

Los datos que llegan del celular se guardan en la carpeta `datos/` (se crea sola) y no se versionan.

## Autor

**Jorge Eliecer Laguna Arenas**
- GitHub: [@saintJordy](https://github.com/saintJordy)
- Correo: jorgeuke@gmail.com
- LinkedIn: [linkedin.com/in/jorge-eliecer-laguna-arenas-86876359](https://www.linkedin.com/in/jorge-eliecer-laguna-arenas-86876359)

## Licencia

MIT. Ver el archivo [LICENSE](LICENSE).

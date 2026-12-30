# Puduhue Terreno: mapa del código y reglas fijas

App de terreno de Puduhue (PWA) en https://puduhue.github.io/puduhue-terreno/. Este repositorio es **público**.
El proceso para hacer una versión (scripts, pruebas, vista previa, historial de decisiones) está en el repositorio
privado puduhue/puduhue-terreno-herramientas: leer su CLAUDE.md y su README antes de tocar el código.

## Archivos
- `index.html`: HTML y el código general (sesión, OneDrive, base local, bloques transversales, Actas de vivienda, Inicio)
  y el arranque. ~250 KB desde la v103.
- `estilos.css`: todo el CSS (desde la v103), ~105 KB. El de cada versión se agregó al final.
- `modulos/`: un archivo por módulo (desde la v102-v103). Cada uno termina con `window.MOD_…=true` (no quitar):
  - `checklist.js` (~110 KB): catálogo y MÓDULO: Check list de cumplimiento (v113): visitas a predios, bodegas (v58) y camionetas
    (v113), con los predios (v91). Los tres usan el mismo motor (`CLK`, `tipoDe`, `enTipo`).
  - `bodega.js` (~55 KB): MÓDULO: Stock y MÓDULO: Control de bodega.
  - `rendiciones.js` (~220 KB): Rendiciones completo, con el fondo por rendir y la lectura de boletas.
  - `actas-entrega.js` (~100 KB): Actas de entrega de vehículos y activos fijos (v72) y registro de capacitaciones (v109).
  - `ordena.js` (~60 KB, desde la v268): Ordeña, antes la app aparte Puduhue Lechería (puduhue/puduhue-lecheria). Modo sala
    (`ORD_SALA`, `OS`, `os…`): el check list de ordeña sin cuenta Microsoft, al abrir el QR de la sala (`?k=`) o, sin sesión, con la
    sala guardada en el teléfono; usa el almacenamiento de Lechería (IndexedDB «lecheria», `lec.k`, `lec.sala`, `lec.dev`, `lec.quien`,
    `lec.admin`) y las fotos solo con la cámara y recién tomadas. Panel, vista «ord» (`ORD`, `ord…`, acciones `odn…` en `ordClick`):
    Hoy, Hallazgos, Historial, Informes (PDF y Excel), Salas y QR, Personas, para la lista de acceso del servidor de Lechería
    (`ordRevisarAcceso` al cargar; `pdh-ord-yo` la guarda). Los datos siguen en el servidor «puduhue-lecheria» (Cloudflare, repositorio
    de Lechería) y en OneDrive, Apps de terreno / Check list ordeña.
    Desde la v269: puntos A13 (manovacuómetro), A14 (unidades de ordeña) y B9 (pre-enfriador, con `medida` {entrada, salida} en °C y
    «Cómo hacerlo», `ORD_AYUDA`), al final de cada parte para no cambiar los números anteriores; `ordSecF(S,fecha,registro)` da los
    puntos de cada registro (antes de `ORD_NUEVOS_DESDE`, los 20 de entonces). El servidor de Lechería v13 los acepta.
    Desde la v270: sin la pestaña «Personas». Quién ve Ordeña (y qué salas, el encargado de campo) se define en Administración ›
    Permisos, columna «Ordeña» (`ordPermCelda`, `ordPermHojaHTML` en `permHoja`, `ordPermGuardar`, acciones `permOrd` y `permOrdSala`
    en `permClick`; `ordPersCargar` trae la lista): guarda la misma lista de acceso del servidor de Lechería (PUT de la lista entera).
    Los QR de las salas salen en un PDF A4, una hoja por sala (`ordQrPdf`, con jsPDF y qrcode-generator), porque `window.print` no
    funciona en la app instalada del iPhone.
    Desde la v271, la pantalla sigue el orden de Rendiciones y Check list: arriba solo la barra (`.top` sin pestañas); en el contenido el
    título «Ordeña», el nivel (`.odn-quien`), las pestañas como las de Rendiciones (`.filt.odn-tabs` con `.fb`, «Hallazgos (N)») y cada
    pestaña dentro de `.odn-cuerpo`. Historial: el cuadro empieza por el final (`ordTras`), «–» en los días sin ningún control enviado
    y la lista agrupada por día (`.odn-hd`); Hallazgos usa `.smord` para Abiertos/Cerrados/Todos; «Reemplazar QR» está en la hoja de
    `ordVerQR`. El CSS de la v271 está al final de estilos.css.
    Desde la v272 (pedidos de terreno): «Después de ordeñar» sin B1, B3 y B8 (`ORD_QUITADOS`, desde el 09-12-2026); A14 solo los lunes
    en el turno AM (`ORD_SOLO`, `ordAplica`; `ordSecF(S,fecha,registro,turno)`); A15 nuevo (válvulas drenadoras); los números que se
    ven son correlativos (`ordNro`), el código interno no cambia. Varias fotos por punto (`ORD_FOTOS`: A5 dos, A15 cuatro; en el
    teléfono la primera en `foto`/`fotoLocal` y las demás en `mas`; al servidor van en `fotos`); A4 y A6 con foto opcional
    (`ORD_FOTO_OPC`). Administrador del campo de cada sala (Salas y QR › «Administrador», `ordSalaAdmHoja`; el teléfono lo recibe en
    `/api/sala`). Aviso de cada «No cumple»: `osAvisarNC` pide al servidor de Terreno `/ord/aviso`; a quién se avisa se marca en
    Permisos › Ordeña (`ordAvisoCasillaHTML`, `/ord/avisos`). `?ord=hall` abre Ordeña › Hallazgos (`ordAbrir`). Los datos reales
    de Lechería están en el OneDrive que usa su servidor (`DRIVE_USER`), no en el sitio PuduhueTerreno-Datos (allí hay una copia
    antigua del 20-11-2026).
    Desde la v273: los hallazgos los cierra solo quien tiene «Cierra hallazgos» (`cierra: true` en la lista de acceso de Lechería v15;
    casilla en Permisos › Ordeña, acción `permOrdCierra`; `ordCierra`, y `ORD.cierran` de `/api/admin/yo` para decir quién cierra).
    Al cerrar (`ordCerrarH`, hoja propia; `ordCerrarOk`) se puede agregar una foto de la solución: Cámara y Galería en el teléfono,
    «Subir foto» en el computador (`ordSolFotoHTML`, `compress`); se sube a `/api/admin/foto` y queda en `seguimiento.foto`.
    Desde la v281, la lista de acceso (`ordPermGuardar`) y la de avisos (`ordAvisosGuardar`) se vuelven a leer justo antes de guardarlas
    (se guardan enteras); si no se pueden leer, no se guardan.
    Desde la v284 (servidor de Lechería v16): A16 «Ordeñar con el generador (prueba semanal)», al final de «Antes de ordeñar», solo los
    viernes en el turno AM (`ORD_SOLO`) y desde el 18-12-2026 (`ORD_DESDE`, en `ordAplica`); con «Cumple» pide las horas del horómetro
    (medida `{ horas }`) y la foto del panel; con «No cumple» las horas son opcionales. `ORD_MED` dice qué punto tiene medida y de qué
    tipo (B9 temperaturas, A16 horas; `ordHoras`, `ordMedTxt`, `ordMedCorto`, `ordMedParen`, `ordMedEnvio`); las horas se ven en el
    detalle, Hallazgos e Informes. El aviso de «No cumple» lo nombra «Ordeña con el generador» (servidor v243.5, `ITEMS` en
    servidor/ordena.js). «Falta la observación» (`.ods-req`) se esconde al escribir.
    Desde la v285 (servidor de Lechería v17): sin A4 (equipo electrógeno) desde el 16-12-2026 (`ORD_QUITADOS_K`, fecha por punto, en
    `ordAplica`; en el servidor `QUITADOS_K`): el generador se prueba en A16. Los registros que traen A4 lo conservan.
    Desde la v286, A16 con «No cumple» tiene la foto opcional (`ORD_FOTO_OPC_NC`; `ordFotosMin(k,it)` mira el estado); con «Cumple»
    siguen obligatorias la foto y las horas.
    Desde la v287 (servidor de Lechería v18, Terreno v243.6): prueba del generador de 4 horas. A16 (viernes AM, antes) es el inicio y
    B10 (viernes PM, después, desde el 18-12-2026) el cierre: B10 trae las horas de la mañana (`osHorasIni`: control AM del servidor
    o el borrador AM del teléfono, `OS.amLocal`; `osGenIni` las guarda como `medida.inicio`) y con menos de `ORD_GEN_MIN` (4) horas
    no deja «Cumple» (`osGenMal`, `osGenDifTxt`, `osGenAviso`); `ordGenDia` da las horas en el día para el panel e informes.
    «Informe del día (PDF)» en cada sala de Hoy y en la hoja del día (`ordVerDia`): acción `odnInfDia`, el mismo `ordPdf`.
    Desde la v288, el check list de la sala va paso a paso (`OS.paso`: null es la pantalla 1 con día, turno, parte y nombres; un
    número es una pregunta; "fin" es «Revisa y envía»). «Comenzar»/«Continuar» (`odnSComenzar`) pide los dos nombres; «Siguiente»
    (`odnSSig`) no avanza hasta completar la pregunta (`osFaltaTxt` dice qué falta); «Anterior» (`odnSAnt`); `odnSIr` va a una
    pregunta, a la pantalla 1 o al final. `osPieHTML` arma la barra de abajo de cada paso y `osGuardar` (Enviar) vuelve a la pantalla 1.
    La pregunta se ve grande (`.ods-una`: texto de 20 px y «Cumple», «No cumple» y «N/A» uno debajo del otro, de 52 px).
    Desde la v289, el informe PDF (`ordPdf`) tiene el formato del informe del Check list de cumplimiento (`clPdf`): logo a la izquierda,
    título azul, datos del control, recuadro de cumplimiento, «Resumen» en tabla clara, «Check list (N puntos)» con una franja por parte
    y los resultados en recuadros de color, observaciones y horas bajo cada punto, «Hallazgos del día» con foto y estado, y
    «Página i de n» al pie.
    Desde la v290, la sala abre siempre en modo día (`ordSalaArranque` pone `data-theme="light"` sin guardarlo).
    Desde la v292 (servidor de Lechería v19): la foto es obligatoria solo con «No cumple» (`ordFotosMin`; A15 sigue pidiendo 4, y A6
    también la pide); con «Cumple» y «N/A», opcional. El generador no cambia: A16 y B10 piden la foto con «Cumple» y es opcional con
    «No cumple». El generador pide también los kWh del medidor (`medida.kwh`, `ordKwh`; obligatorios con «Cumple», como las horas) y
    B10 trae los de la mañana (`kwhIni`, `osKwhIni`) y muestra los kWh del día (`ordKwhDia`, `osKwhDifTxt`; menores que los de la
    mañana, `osKwhMal`, no deja enviar).
    Desde la v293, Informes › «Informe de generadores» (`ordGenHTML`, PDF `ordGenPdf`, Excel `ordGenXls`; acciones `odnGenPdf` y
    `odnGenXls`): por cada viernes con prueba (`ordGenViernes`, desde `ORD_DESDE.A16`) y sala (`ordGenFila`): horómetro y kWh de inicio
    (A16) y de cierre (B10), horas y kWh del día y resultado (`ORD_GEN_RES`: Cumple, No cumple, N/A, Sin cierre, Sin control), quién
    hizo cada control, observaciones y fotos del panel; resumen (`ordGenDatos`) y, con más de un viernes, «Por sala». Fechas y sala en
    `ORD.gDesde`, `ORD.gHasta`, `ORD.gSala` (por defecto el último viernes, `ordUltViernes`). `?ord=gen` abre Informes en el informe.
    Desde la v299 (servidor v243.12): copia en el teléfono de los controles de los últimos 45 días, solo texto (`ordIdb` «kv», clave
    `ORD_COPIA_K`, con el correo de la sesión; `ordCopiaLeer`, `ordCopiaGuardar`, se reemplaza en cada actualización): Ordeña se ve al
    tiro («Lo guardado en este teléfono…», `ordCopiaAvisoHTML`) y `ordActualizar` la pone al día (reemplaza los meses traídos). Al abrir
    la app, `ordRevisarAcceso` la actualiza por detrás (número rojo y «Para hoy» al día); dentro de Ordeña, cada 5 minutos (`ORD_ACT_MIN`).
    Quien tiene «Cierra hallazgos» (`ordCierraYo`) ve «N hallazgos de ordeña por cerrar» en «Para hoy» (`ordParaHoy`, acción `odnHallIr`)
    y la primera vez en la sesión Ordeña abre en Hallazgos › Abiertos (`ORD.entro`). El administrador ve si quien recibe los avisos tiene
    las notificaciones activas (`ordEqCorto`, `ordEqLargo`) y el último aviso (`ordUltAvisoTxt`); en Informes › generadores, a quién le
    llega la notificación de los viernes y «Enviarme una prueba» (`ordGenAvisoHTML`, acción `odnGenPrueba`).
    Desde la v300, los PDF los arman funciones que reciben los datos y no usan `ORD` ni la pantalla: `ordPdfDoc` y `ordGenPdfDoc` (jsPDF,
    datos y opciones: sala, logo, cargador de fotos, pie), `ordDatosDiaDe`, `ordSlotDe`, `ordGenFilaDe`, `ordGenDatosDe` y `ordFD`; la app
    las llama con `ordPdf`, `ordGenPdf`, `ordDatosDia`… y los PDF salen iguales. Las usan también los informes por correo (ver `informes/`).
    Desde la v301, si el teléfono corta la conexión con su memoria (iPhone, app en segundo plano), `ordIdb` la abre de nuevo y reintenta;
    si aun así no guarda (sin espacio), lo deja en memoria y el control se envía igual mientras la app esté abierta (`ordIdb.err`,
    `ordIdb.enMem`). Los avisos dicen la causa y un código (`osCausa`, `osMsgHTML`, `osNoEnviado`; `OS.msgEnv`). Las fotos se guardan
    como datos (`{tipo,buf}`), no como Blob. Un control de más de 7 días sin enviar, o uno que el servidor rechaza, no bloquea a los demás
    (`osSync`). La base general también se abre de nuevo (`IDB.tx`, `IDB.tx1` en index.html).
  - `diseno.js` (~15 KB, desde la v274): sistema de diseño (etapa 1 de 7 del rediseño pedido el 09-12-2026). Piezas de pantalla
    definidas una sola vez: `dsBtn` (tipos pri/sec/txt/pel; tamaños s 36, m 44, l 52 px), `dsCifras` (la tarjeta de cifras de arriba
    de cada módulo), `dsLista`/`dsFila` (filas de 56 px con «›»), `dsPestanas` (2 a 4 vistas, role=tab), `dsFiltros` (píldoras),
    `dsEstado`, `dsAviso`, `dsCampo`, `dsFotoBotones` (Cámara y Galería / Subir foto), `dsTitulo`, `dsSeccion`; y la pantalla
    Administración › Sistema de diseño (vista «dsg», `dsGuiaHTML`, acciones `dsg…` en `dsClick`). Sus estilos («ds-…») y medidas
    («--ds-…»: letra 12/13/15/17/20/26/32, pesos 400/600/700, radios 8/12/20/píldora, campos de 48, espacios 4 a 32 y colores con
    nombre que usan los de siempre) están al final de estilos.css (sección v274), con `:is(#app,.modal)` para ganarle a las reglas
    generales anteriores. Las pantallas se pasan a estas piezas por etapas: 2 Inicio, barra de abajo, menú y Cuenta; 3 Rendiciones;
    4 Check list; 5 Actas y Capacitaciones; 6 Bodega y Stock; 7 Ordeña y Administración (cada una con vista previa y aprobación).
    Etapa 2 (v275): el Inicio, la barra de arriba de todas las pantallas, la barra de abajo, el menú del computador y las hojas
    «Nuevo» y «Cuenta» usan las medidas del sistema (sección v275 al final de estilos.css; solo medidas, no cambia qué hay ni dónde).
    Una sola flecha en toda la app: `ICO.arrow` es «›» (`svg.ico-chev`). En teléfonos de menos de 360 px con «Tamaño de letra» Grande
    o Más grande, las etiquetas de los módulos se quedan en 12 px en la pantalla (`calc(… / var(--letra))`).
    Etapa 3 (v276): Rendiciones completo y las piezas comunes de toda la app (sección v276 de estilos.css): un solo botón `.btn`
    (radio 12; 44 px, 52 la barra de acciones `.accb`, «Agregar documento» y el principal solo en su fila, 36 los chicos con 44 para
    el dedo), filtros `.fb` y pestañas `.smord` de 36, avisos `.tip`, estados `.xp`, filas `.bod`, `h1` 26, `h2` 20, notas 13. En el
    computador las pestañas `.filt .fb` siguen subrayadas (v223) y «volver» de la primera pantalla de un módulo sigue siendo solo la flecha.
    Etapas 4 a 7 (v277, en una sola versión): Check list, Actas y Capacitaciones, Bodega, Stock, Ordeña (también el modo sala) y
    Administración (sección v277 de estilos.css). Campos de 17 px con radio 12 (`#app main input/select/textarea`); nombres de campo 13.
    Tarjeta de cifras única: `.smres`, `.lx-stats` (en el teléfono la primera a lo ancho, 32 px) y `.jr-kpi` (Ordeña › Hoy y Resumen:
    un bloque con separadores, sin bordes por tarjeta). Los títulos de área o de paso con `style="font-size:22px"` pasaron a
    `class="ds-f-seccion"` (20 px) y el texto de las descargas a `ds-f-nota`. Con esto toda la app usa el sistema de diseño. En la v278, la
    fecha de las filas `.row .when` (Viviendas y Vehículos) quedó en 13 px también en el computador. Desde la v279, en el
    computador, Actas (`axHubPanelHTML`, actas-entrega.js) y Check list (`clHubPanelHTML`, checklist.js) muestran debajo de las
    tarjetas «Por terminar»/«En curso» (borradores o visitas sin cerrar, con su avance) y «Lo último» (cerradas), hasta `HUB_MAX` (6)
    cada uno, con las filas del Inicio (`.lx-cont`, `disItAx`, `disItActa`, `disItVis`) dentro de `.hubpan`; solo con `latAncho()`.
- `sw.js`: service worker. Guarda la app para abrir sin señal (index.html, estilos.css y los módulos, en la caché de la versión),
  separa las bibliotecas en cachés propias y muestra las notificaciones.
- `lib/<biblioteca>-<versión>/`: bibliotecas de terceros, sin cambios: MSAL 3.30.0 (inicio de sesión), SheetJS 0.20.3 mini (Excel; desde la v140, M-30; la carpeta de la 0.18.5 queda para los teléfonos sin actualizar),
  jsPDF 2.5.1 (PDF), pdf.js 6.3.289 (ver PDF), zxing-wasm 3.1.4 (código del SII), qrcode-generator 1.4.4 (QR de las salas de ordeña, desde la v268; se carga al usarlo) y heic2any 0.0.4
  (fotos HEIC a JPEG, desde la v125; se carga solo cuando hace falta, desde `compress()` en index.html). Además, `lib/marca-puduhue-2/marcas.js` (desde la v184: `MARCA_HZ` con el símbolo a color en un círculo blanco y la palabra en blanco; la carpeta `marca-puduhue-1` queda para los teléfonos sin actualizar) define
  los logos en base64 (`MARCA`, `MARCA_HZ` y `LOGO`, este último para los PDF), desde la v101.
- `informes/` (desde la v300): `ordena-pdf.mjs` (las funciones de los PDF de Ordeña) y `marca.mjs` (el logo en JPEG), generados desde
  `modulos/ordena.js` y `lib/marca-puduhue-2` con `extraer_ordpdf.js` y `marca_informes.py` (herramientas). No se editan a mano y la app no
  los carga: los usa el reporte «Ordeña» de puduhue/reportes-puduhue (privado), que todos los días a las 20:00 manda por correo el informe
  diario y, los viernes, el de generadores. Ese reporte baja la rama main de este repositorio en cada corrida: si cambia algo de los PDF
  o de los puntos del check list en `modulos/ordena.js`, volver a generar estos dos archivos en la misma versión (lo revisa t300.py).
- `servidor/`: Cloudflare Worker «puduhue-terreno» (notificaciones, recordatorios, aviso del pago del reembolso desde la v186, Finnegans, lectura de boletas). Desde la v141 (M-26), la app le habla con un token propio (ámbito `api://<id de la app>/Acceso`, srvFetch en index.html) y el servidor lo revisa él mismo (verificarTokenApi en worker.js); el token de Graph se sigue aceptando hasta que todos tengan la v141. Desde el servidor v193.1, `onedrive.js` entra a OneDrive
  con su propia credencial (aplicación «Puduhue Terreno Servidor» con certificado, secreto `OD_CLAVE_PRIVADA`, escritura solo en
  «Apps de terreno»); desde el v194, `rendod.js` guarda los registros de Rendiciones (`POST /od/rend`) y, desde el v195, sus archivos (`/od/subida`, sesión de carga; `/od/maestros`, `/od/celdas`, `/od/borrar`), y revisa quién puede cambiar
  qué (`revisarRendicion`; `OD_MODO` aviso/bloquear; `/od/avisos`). Desde el v196, `rendlee.js` también lee por las personas
  (`/od/rend/bajar` con copia en el Durable Object, `/od/rend/leer`, `/od/maestros/leer`, `/od/permisos/leer`, `/od/archivo`):
  cada uno ve solo lo suyo y nadie necesita acceso a la carpeta (`OD_LEE`; `/yo` dice `odLee`). Desde el v243.4, la copia de
  Rendiciones en el Durable Object no queda a medias: `rlAplicar` guarda en orden (número, datos, lugar en el registro, índice) y
  `conciliar` vuelve a leer primero las que quedaron con índice pero sin datos o sin lugar en el registro (`rlRevisar`); desde la
  v282, la app pide Rendiciones desde el principio cada 12 horas (`RLT_K`, en `pullColCambios`). En la app (v194-v196):
  `odRendCol`, `odLeeCol`, `pullColSrv`, `metaRegistro`, `leerArchivo`, `odPedir` antes de
  `guardarConflicto` en index.html; `/yo` dice `odRend`. Plan completo: docs/plan_servidor_onedrive.md en herramientas. Se publica solo con
  GitHub Actions al subir cambios de `servidor/` a main. Desde el v243, `ordena.js` avisa cada «No cumple» del check list de ordeña
  (`/ord/aviso`, sin cuenta: revisa la clave de la sala y el registro en el servidor de Lechería; `/ord/avisos`, la lista de
  destinatarios, solo el administrador; se guarda en el Durable Object). Desde el v243.1 llega a Lechería por el enlace directo
  `LECHERIA` ([[services]] en wrangler.toml: un Worker no puede llamar a otro de la misma cuenta por workers.dev) y, desde el v243.2,
  mientras la lista no se cambie desde la app, vale la de «Apps de terreno»/_config/Ordena_avisos.json (`{ correos }`).
  Desde el v243.8, `fondo.js` asigna a mano las líneas de los fondos que entran a Finnegans sin organización (en la 110105, desde
  2026, las rendiciones y los ajustes van sin persona y la app sumaba lo pagado sin restar lo rendido): lista en «Apps de terreno»/
  _config/Fondo_asignaciones.json (`{ lineas: [{ cuenta, doc, debe | haber | monto, texto?, rut | org }] }`; desde el v243.9 la línea toma la
  organización de otra línea de la misma persona; `validarAsignaciones`,
  `asignar`, aplicada en `mayorFondo` después de la caché; se lee cada 5 minutos; `/fondo?diag=1` dice `asignadas`). Nombres y
  RUT van solo en ese archivo.
  Desde el v243.10, si una línea trae «Organización» y «Organizacion transaccion» distintas, manda «Organización» (la que usa
  Contabilidad): así quedaron bien las dos órdenes de pago de 2023 y 2024 que dejaban a cuatro personas con un fondo fijo que no tienen.
  En la 110105 casi todas las rendiciones traen solo «Organización»; la lista de asignaciones es para líneas sin ninguna de las dos.
  Desde el v243.12, `/ord/avisos` devuelve también cuántos equipos con notificaciones tiene cada persona (`equipos`), los últimos 10
  avisos de «No cumple» (`ultimos`; `Avisos.ordLogAnotar`) y el informe de generadores (`gen`). Informe de generadores: los viernes desde
  las 20:00 de Santiago (tarea de cada hora, `informeGeneradores` en servidor/ordena.js, una vez por viernes) una notificación con el
  resultado de cada sala (`genFila`, como `ordGenFila` de la app; `textoGeneradores`) a «Apps de terreno»/_config/Ordena_generadores.json
  (`{ correos }`). Lee los controles directo de OneDrive («Apps de terreno»/Check list ordeña/_datos: salas.json y registros/<sala>/
  <AAAA-MM>.json). `/ord/generadores` (administrador): GET da el informe del último viernes sin enviarlo; POST lo envía solo a quien lo pide.
  Ojo (v243.13): el archivo de cada mes guarda los controles por «fecha_turno» (con el id adentro); `porId` los deja por su id
  («sala_fecha_turno»), como `ORD.regs` en la app. El v243.12 los buscaba por id en el archivo y el informe decía «Sin control».
  Desde el v243.15, `/od/rend/dupver` ({rid, k, foto?}; `dupVisible` en rendlee.js): quien rinde, con su rendición en borrador o
  devuelta, ve el documento que choca con el suyo (N°, fecha, hora, total y foto, nada más de la otra rendición). Cuál es lo busca el
  servidor en su copia; el teléfono no lo elige. Tope de 60 fotos al día por persona. La v243.14 está reservada (sin publicar).
  Desde el v243.16, `/od/rend/dupver` lo usa también la jefatura de esa rendición, solo con la rendición en «enviada» (`dupVisible`).
  Desde el v243.17, la lista de puntos del Check list (Visitas a predios/_config/Catalogo_check_list.xlsx, un solo archivo para todos los
  tipos) la lee quien ve cualquiera de los check list (`esListaPuntos` en odmod.js, en `/od/mod/info` y `/od/mod/archivo`). Antes, a quien
  solo ve Bodegas o Camionetas le daba 403 y la app seguía, sin aviso, con la lista inicial del código. Cambiarla es solo del administrador.
- «Tamaño de letra» (v295): con Grande, Más grande o Automático agrandado, el zoom va en el contenido (`#app` menos `.foot`, dentro de
  `.foot` y de cada `.modal`; sección v295 de estilos.css), nunca en algo fijo ni en lo que lo contiene: en el iPhone, lo fijo dentro de
  algo con zoom (antes `body`) se corría al bajar. La barra de abajo no lleva zoom (su texto crece con `--letra`).
- `manifest.json`, `icon-*.png`, `badge-96.png`: instalación y notificaciones.
- `VERSIONES.md`: historial de versiones publicadas (versión, fecha y commit de main, con enlace para ver o recuperar cada una).
- `prueba/` (solo mientras se prueba una versión): copia para probar en el teléfono antes de publicar. Se arma con `armar_prueba.py` (herramientas).

## Cómo leer el código sin gastar de más
- Leer solo el archivo del módulo en que se trabaja. De index.html, solo lo que se busque con grep (render(), barra, Inicio);
  sacar su código con `extraer_app.py` (herramientas). No leer index.html ni estilos.css enteros.
- Las bibliotecas de `lib/` no se leen ni se modifican.

## Carga
`<head>`: metas, manifest, `<script src="lib/...">` de MSAL, SheetJS y jsPDF (normales: la app los usa al cargar) y
`<link rel="stylesheet" href="estilos.css?v=NN">`. `<body>`: `<div id="app">` con «Cargando…» y, en este orden:
`lib/marca-puduhue-2/marcas.js` → código general (inline) → `modulos/checklist.js` → `bodega.js` → `rendiciones.js` →
`actas-entrega.js` → `ordena.js` (v268) → `diseno.js` (v274) → arranque (inline: registro del service worker e `init()`; con `?k=` entra al modo sala de Ordeña). Todos son scripts normales y comparten las
variables globales; el orden es el mismo que tenían en el archivo único. Si falta un módulo, el arranque muestra «No se pudo cargar
la app» con «Reintentar». Los escuchadores globales (`document/window.addEventListener`) de los módulos se quedaron en index.html,
en su lugar, para no cambiar el orden en que reaccionan. Al mover código entre archivos, revisar el orden con
`analiza_division.js`/`carga_modulos.js` (herramientas).

## Mapa del código general (index.html, líneas aproximadas en la v103)
Ordenado por versión. Donde salió un módulo queda una línea `/* v102/v103: «…» está en modulos/… */`.

| Líneas | Título de sección (buscar) | Qué hay |
|---|---|---|
| 1-91 | `const APP_VER=`, `Datos fijos del protocolo`, `Utilidades` | Constantes, utilidades |
| 92-409 | `Microsoft 365: inicio de sesión`, `Almacenamiento: primero en el teléfono` | MSAL, OneDrive (Graph), base local (IndexedDB) y sincronización |
| 410-911 | `v93:` a `v99:` | Transversal: barra de navegación (v93), Administración (v95), diseño nativo y gestos (v96), hojas (v97), fila de notificaciones (v99); escuchadores del botón «Rendir» y del buscador del fondo |
| 912-1843 | `Render`, `Acciones`, `Firma`, `Fotos`, `PDF`, `Pantalla de inicio: elegir versión`, `Traspaso por archivo` | Actas de vivienda; pantalla de sincronización e importar desde archivo |
| 1844-1972 | `Excel: reintentos`, `Excel consolidado de actas de vivienda`, `Servidor Puduhue (Cloudflare)` | Reintentos de Excel (todos los módulos), Excel de actas de vivienda, servidor |
| 1973-1979 | (escuchadores de Stock y Control de bodega) | |
| 1981-2421 | `v83: notificaciones`, `v85`, `v86: instalar`, `v87`, `v88: diseño`, `v89`, `v90` | Transversal |
| (v121, tras Administración) | `v121: permisos por persona y módulo` | Permisos por persona (Administración › Permisos): PERM, permVe/permAgrega, vista perm; se guarda en OneDrive en Apps de terreno/_config/Permisos_app.json |
| (v122, tras «Datos fijos del protocolo») | `v122: casa de familia o casa de huéspedes` | Tipo de vivienda de las actas (`a.casa`: familia/huespedes, `esHuesp`), reglamento de convivencia (`REGL`, `REGL_PLAN`, `reglHTML`); en el PDF, `secReglamento` (Anexo 4) junto a «PDF» |
| (v139, tras `function status()`) | `v139: número en el ícono de la app` | Número en el ícono (insignia/insigniaYa, setAppBadge; base «puduhue-insignia» que lee sw.js; el servidor manda el número con insigniaDe en servidor/push.js) y hoja «Subiendo fotos» al cerrar (esperarFotos, llamada en los 5 cierres) |
| (v132 y v192, antes de `function errSubida`) | `sin acceso a la carpeta de un módulo` | Sin acceso a una carpeta de OneDrive, los demás módulos siguen: `SIN_ACCESO[col]` («forbidden», «not_found» o «escritura»), `pullAcceso`, `sinAccesoTxt(col)` (el aviso) y `sinAccesoTrasRender` (aviso arriba de la pantalla del módulo). Desde la v192 el aviso general no nombra los módulos que la persona no ve (`sinAccesoVe`, `COL_PERM`), sin acceso a ninguna carpeta usa el texto general de `errMsg`, y no se repite arriba si lo pendiente (`pendHTML`) ya lo dice |
| (v184, antes de `const TB_RAIZ=`) | `escritorio: menú lateral` | Solo con 1.100 px de ancho o más: menú fijo a la izquierda (`#lateral`, `latSync` después de `tbSync` en cada render; `latAncho`, `latModDe`) en lugar de la barra de abajo. Sus botones usan la acción `latIr` (al inicio de `onClickAccion`): guarda con `flush`, suelta el registro abierto (`cur`, `clv`, `cbv`, `rdv`, `rdd`) y sigue con la acción de siempre. `body.conlat` y `body[data-pant]` (la pantalla abierta) solo existen con el menú. El CSS está al final de estilos.css, todo dentro de `@media (min-width:1100px)`: bajo ese ancho no cambia nada |
| (v281, antes de «Excel consolidado de actas de vivienda») | `v281: todos los Excel consolidados al día` | `excelesAlDia` (al final de cada `pull`, después de `reintentarExcel`): cada Excel consolidado de `xlsLista` (Actas de vivienda, Vehículos, Activos fijos, Capacitaciones, Check list por tipo y predio, Rendiciones por mes) tiene una firma con lo que muestra (`xlsFirma`, `xlsFila`: de un borrador solo cuenta que exista); el equipo del administrador o de Contabilidad (con «agregar» en el módulo o tipo; en Rendiciones, Contabilidad) lo rearma si cambió desde la última vez que lo escribió (`pdh-xls-firma:<clave>`), solo justo después de una sincronización completa, como mucho 3 por vez y cada uno cada 3 minutos (`pdh-xls-hora:<clave>`). Desde la v283 van primero los que cambiaron desde la última vez que se escribieron y después los que se rearman por primera vez en el equipo; en cada grupo, Rendiciones primero (del mes más reciente al más antiguo). Los teléfonos de terreno no rearman nada (por defecto todos tienen «agregar»): quien hace algo lo sigue escribiendo como antes. La primera vez en un equipo, solo el administrador (todos) y Contabilidad (Rendiciones) escriben; los demás toman la firma como punto de partida. `subirExcel` no escribe si la sincronización no pudo leer la carpeta del módulo (`xlsCol`, `SIN_ACCESO`). Permisos por persona: `permSubir` lee antes la versión del servidor y, si cambió, guarda esa con lo cambiado aquí encima (`PERM_BASE`, `permMezclar`) |
| (v312, antes de `pdfsPendientes`) | `v312: informes por subir` | El informe PDF de una visita (Check list), de un conteo (Control de bodega, con su Excel) y de una rendición se sube por una lista guardada en el teléfono: al cerrar o aprobar, `pdfMarca("vis:id" / "cont:id" / "rend:id")` lo anota (`PDFP`, clave `pdh-pdf-pend`) y sale solo cuando OneDrive lo recibió. `pdfsEnCola` la revisa después de cada sincronización, de a uno: si la app se cerró antes, falló o no había señal, se vuelve a intentar (espera de 3, 6, 12… hasta 60 minutos; 12 intentos o 30 días; sin señal no cuenta). `PDF_COLA` dice, por tipo, cuándo corresponde y cómo se sube. Si se vuelve a pedir mientras sube, sube de nuevo; si faltó bajar una foto, se rehace hasta 3 veces. Actas sigue con su marca en el acta (`a.pdfs`, `pdfsPendientes`) |
| (v317, tras `guardarPDF`) | `v317: el informe que ya está guardado en OneDrive` | Bajar un informe PDF. `guardarPDF(doc,nombre,ok,IM)` arma el archivo y `guardarBlobPDF` lo entrega: quita los avisos (`toastFin`; antes «Bajando las fotos: 23 de 23…» quedaba un minuto), en el teléfono abre la hoja «PDF listo» y en el computador lo baja y dice «Informe descargado. Está en Descargas.»; con `IM`, dice cuántas fotos faltaron. `esperarFoto` vuelve a pedir dos veces una foto que falla y sigue (antes esperaba 20 segundos). En visitas (Check list) y actas cerradas, `pdfGuardado(o,{mod,tipo,ruta,nombre},nombre,ok)` baja el PDF que ya está en OneDrive (`/od/mod/info` y `/od/mod/archivo`), sin bajar las fotos; si no está, falla, tarda o no corresponde (`pdfVale`), se arma como siempre. `pdfSello` deja en el PDF que se sube la huella del registro (`pdfHuella`, sin nombres de fotos, fechas técnicas ni marcas de sincronización; «sinfotos» si le faltó alguna); los PDF de antes no la tienen y vale la fecha: hechos hasta 15 minutos antes del último cambio, sin margen si se anuló o se reabrió. Un campo técnico nuevo en visitas o actas va en `NO` de `pdfHuella`. Una sola sección, los borradores, Rendiciones y Control de bodega se arman siempre |
| 2423-2498 | `---------- Inicio ----------` | Pantalla de inicio |
| 2499-fin | `Actualización automática` | Aviso de versión nueva |

## Mapa de los módulos (líneas aproximadas en la v103)
- `checklist.js` (v113): 5 catálogo inicial (con `CM_ITEMS`, los ítems de camionetas) · 182 catálogo en OneDrive · 293 `MÓDULO: Check list de
  visitas` · 315 camionetas desde las actas de vehículo (v113) · 363 traspaso al check list de bodega (v58) · 402 predios (v91) ·
  457 pantalla «Check list de cumplimiento» (v113) · 580 la visita · 674 administración del catálogo · 735 acciones · 815 OneDrive ·
  867 informe PDF.
  Desde la v308, el hallazgo abierto de un punto retirado del catálogo queda con estado «retirado» (`hallazgos0`): no cuenta como abierto
  en ninguna pantalla ni en la hoja «Hallazgos abiertos» del Excel (en «Check list» dice «Punto retirado»), y la pantalla del predio dice
  cuántos hay (`hzRetTxt`). Si el punto se reactiva, vuelve a contar. La firma del Excel (`xlsLista`) los incluye para que se rearme.
  Desde la v316, el ranking (`clrk`) va por grupo (Benja, 30-12-2026): Crianza son Cadenasso Crianza, San Miguel, Coipomó y San Francisco
  (`RK_CRIANZA`, sin acentos ni mayúsculas) y todo lo demás es Lechería (`rkGrupoDe`, `rkGrupo`, acción `clRkGru`); las camionetas no se separan
  (`rkG`). La pestaña «Consolidado» (tipo `cons`, solo para quien ve Predios y Bodegas) junta las dos: la bodega es una sección más y la nota es
  el promedio de las secciones revisadas del predio (`rkConsUnidad`, `rkConsDatos`; solo secciones con puntos en el catálogo). Se arma cuando
  todos los predios del grupo tienen visita de predio y bodega cerradas (`R.listo`); antes muestra «Listos» y «Por completar», sin lugares.
  `RK_SIN_BODEGA`: predios sin bodega propia (vacío). Al tocar un predio, `rkConsHoja` dice de dónde sale su nota. PDF en una hoja
  (`rkConsPdf`) y Excel (`rkConsXlsx`), uno por grupo. Predios y Bodegas se calculan por puntos, como siempre. El Resumen de tu equipo también
  separa los grupos. El Excel de cada check list ahora sí muestra «Visitas anuladas (no cuentan)» (`clXlsxBuild`).
- `bodega.js`: 6 `MÓDULO: Stock` · 122 `MÓDULO: Control de bodega` · 171 pantallas · 269 acciones · 345 OneDrive, Excel e informe.
- `rendiciones.js`: 7 fondo por rendir (v94) · 192 botón «Rendir» y tarjeta (v96) · 270 lectura de boletas (v98) · 496 `MÓDULO:
  Rendiciones` (tipos de gasto, maestros, roles) · 665 avisos por correo (v78) y agenda (v84) · 823 link ?rd=, motor contable, lectura
  con IA · 1052 pantallas (v92) · 1580 acciones y PDF (v81) · 1780 OneDrive y Excel mensual. Desde la v280, el Excel del mes
  (`Rendiciones_AAAA-MM.xlsx`) se rearma en los equipos de Contabilidad y del administrador justo después de cada sincronización
  completa (sin errores, con Rendiciones leída y nada del equipo por subir), si cambió algo de ese mes (`rdExcelAlDia`, `rdFirmaMes`,
  firma guardada en `pdh-rdxls-firma:<mes>` al escribir con `rdXlsxUpload`); antes solo cuando Contabilidad hacía algo en su equipo.
  `subirExcel` (index.html) no escribe el de Rendiciones si la sincronización no pudo leer esa carpeta (`SIN_ACCESO.rendiciones`).
  Desde la v281 eso vale para todos los Excel consolidados (ver «v281: todos los Excel consolidados al día» en el mapa del código general) y el PDF de la
  rendición en OneDrive se rehace al contabilizarla (`rdArchivos`, con el N° de asiento).
  Desde la v283, la tarjeta del fondo de «Mis rendiciones» (`fdTarjeta`) se lee como una cuenta: arriba del número dice qué es
  («Te queda por rendir», «A tu favor» o «Te deben»), debajo una línea lo explica (`fdFavorTxt`) y, con algo en revisión, muestra
  «Fondo que tienes sin rendir», «Rendición enviada, en revisión» y el resultado (`fdCuentaHTML`; con saldo a favor ya
  contabilizado, la cuenta suma). Antes decía «Saldo en Contabilidad» y el número parecía plata para gastar.
  Desde la v291, fondos pedidos en la app (prefijo `sf`, al final de rendiciones.js): quien tiene «Puede pedir fondos» (`pideFondo`,
  Colaboradores, columna «Pide fondos» del Excel; lo marca Contabilidad) pide un fondo (`sfPedir`: monto, para qué, centro, para
  cuándo; sin monto máximo ni plazo). Es un registro más de Rendiciones con `tipo:"fondo"` (`sfEs`): mismo guardado, permisos del
  servidor y avisos (`rdAvisar`, `sfCorreo`). Estados: enviada (jefatura) → revcont (por pagar) → contabilizada (pagado, `pago`);
  observada = rechazado; Contabilidad puede cerrarlo (`cierre`). Se abre como una rendición (rdv; `renderRDV` → `sfVerHTML`); acciones
  `rdSf…` en `sfClick`. `rendVals()` son las rendiciones sin las solicitudes: reemplaza a `Object.values(REND)` en todo el código.
  La rendición guarda de qué fondo se descuenta (`fondoId`, "" = sin fondo; `sfIdDe`, `sfDe`): con un solo fondo abierto, sin
  preguntar (`sfAuto`); con varios, `sfHoja` pregunta al empezarla o al enviarla. Si gasta más, la diferencia se reembolsa como hoy.
  Desde la v294 (servidor v243.7): el fondo se contabiliza como una rendición. Estados: enviada → revcont (por contabilizar) →
  contabilizada sin `pago` (por pagar, `sfPorPagar`) → pagado (`sfPagado`: con `pago`). Contabilidad elige la partida (`f.imp`, `rdSfPart`,
  `rdSfCentro`; la última por centro en `pdh-sf-part:`) y el asiento (`sfAsiento`: 110106 al debe y 210205 al haber, tercero, centro y
  partida en las dos líneas, sin producto; «FONDO POR RENDIR - NOMBRE», «FONDO POR RENDIR MOTIVO - NOMBRE», fecha dd-mm-aaaa) va a
  FinnegansGO (`sfFinn`, idExt «RD-F…») o al Excel (`sfImportXlsx`), o se marca a mano (`rdSfMarcarCont`). El pago lo ve la app en
  Finnegans (`sfPagosAuto`, servidor `/fondo/porpagar`: órdenes de pago al debe de la 210205 por persona) y lo marca pagado; «Marcar
  pagado» queda a mano. Ya no hay `sfAuto`: a quien tiene fondos vigentes (`sfHabil`: «Puede pedir fondos» o fondos abiertos) la
  rendición le pregunta siempre (`sfDebePreguntar`, `sfOpciones`: pedidos, aprobados, contabilizados y pagados con saldo, o «No»).
  Fondo rechazado: en borrador vuelve a preguntar; enviada queda sin fondo (`sfIdDe`, `sfValidoPara`). Contabilidad cambia el fondo
  en revisión contable. Mientras el fondo no se contabiliza, la rendición no queda como reembolso pendiente (`sfEspera`).
  Desde la v296 (servidor v243.11; revisión completa de Rendiciones): las notificaciones de fondos ya las acepta el servidor
  (TITULOS_PUSH) y el pago detectado avisa con `rdAvisar` (correo y notificación). `sfPagosAuto` usa cada orden de pago una vez (los
  pagados a mano apartan una del mismo monto), busca desde el pedido (`sfFecha`) y devuelve -1/-2/-3 si falló, si ya busca o sin señal;
  el servidor no entrega reversas. El fondo de una rendición es de la misma persona y la devuelta después del cierre lo conserva
  (`sfValidoPara`); lo rendido no cuenta borradores (`sfRendiciones`; `sfRendTodas` para la lista). `sfPuedeContab` como `puedeContab`
  (sin `aprobeJef`, `contPropiaOk`). Los fondos pendientes suman en `tbPendRd`, «Para hoy», la agenda (`fondo: true`; el servidor dice
  «Fondo…») y los cuadros de Contabilidad (`sfContHTML(F)`). A: «No» sigue disponible; con un fondo pagado con saldo
  (`sfSinNo`) avisa que Contabilidad decide si se reembolsa o se descuenta, y la rendición de un fondo va contra la 110106 (`ctaF` en `rdAsiento`). B: «Retirar solicitud» (`rdSfRetirar`, `anulada.retirada`,
  permitido por el servidor en «enviada») y Contabilidad rechaza en enviada, revcont y por pagar (`sfPuedeRechCont`, `rechazoPor`).
  La tarjeta del fondo por rendir no cuenta el asiento de un fondo sin pagar (`fdEsAsFondo`, `fdFondoPend`; servidor `esAsientoFondo`).
  Desde la v297, `sfPagosAuto` también reconoce un pago igual a la suma de dos o más fondos por pagar de la misma persona, pedidos antes
  del pago (la nómina pagó tres fondos en una transferencia); los marca pagados juntos (`pago.junto` con los ids).
  Desde la v303, «Mis rendiciones» es más corta (`rdMiasHTML`, antes de `rdPlazoTipHTML`; Benja, 23-12-2026): primero los botones
  «Nueva rendición» (o «Seguir la rendición» / «Corregir la rendición») y «Pedir fondo»; después una tarjeta baja con el fondo de Finnegans
  y los fondos pedidos abiertos (`rdFondoHTML`; con varias personas en la cuenta, cargando o sin datos sigue `fdTarjeta`), que abre
  «Movimientos»; el mes en curso en filas de dos líneas (`rdFila`, `sfFila`, `rfFila`: comercio con `rdQue` y `rdEmi`, monto, estado con
  `rdEstMio`, rojo solo si hay que corregir, y lo que falta por subir, `rfSubir`); «De meses anteriores, sin terminar» y la fila
  «Anteriores», que abre la vista `rdant` (`renderRDAnt`): lo terminado (`rdTerminada`: contabilizado y sin pago pendiente) por mes, con
  su total, y los fondos cerrados. Lo que se abre desde ahí vuelve ahí (`RD_ANT`). Ya no existen `fdCuentaHTML` ni `sfMisHTML`. «Por
  aprobar» y «Contabilidad» siguen con `rdCard` y `sfCard`. Estilos `.rf…` en la sección v303 de estilos.css.
  Desde la v304, a quien pidió un fondo, el que está pagado y con saldo (`sfPorRendir`) le dice «Falta rendir» o «Faltan $X de $Y»
  (`sfMioTxt`, en la fila y arriba en la pantalla del fondo); Contabilidad sigue viendo «Pagado» (`sfEstadoTxt`). La pantalla del fondo
  tiene abajo «Rendir este fondo» (acción `rdSfRendir`, `sfRendirEste`): sigue la rendición sin enviar que ya usa el fondo (`sfAbierta`,
  de cualquier mes; «Seguir la rendición» o «Corregir la rendición») o empieza la del mes con `fondoId` puesto, sin preguntar. Sigue
  habiendo una sola sin enviar por mes y persona: si la abierta tiene documentos y no tiene fondo, pregunta «Es de este fondo» o «Es de
  otra cosa»; si es de otro fondo, pide enviarla primero. `sfElige` es la hoja de opciones, también la de `sfHoja`.
  Desde la v305, «Mis rendiciones» y «Anteriores» van de la más reciente a la más antigua (`rdNuevas`, por `creado` y N°); en «Mis
  rendiciones», antes van lo devuelto para corregir y lo que está sin enviar (`rdOrden`, `rdTurno`).
  Desde la v306, la pestaña Contabilidad va por pasos (`rdContHTML`, prefijo `rc…`, antes de `rdPick`; Benja, 23-12-2026): «Por revisar»,
  «Por contabilizar» y «Por pagar» (`rdContF`: rev, apr o pago; vacío abre el primero con algo), y se ve solo la lista del paso, con los
  fondos que le tocan. `rcDatos` reparte: `rev` es lo que quien mira puede revisar y `revO` lo suyo o lo que aprobó como jefatura («Las
  revisa otra persona»). Tres o más rendiciones de una persona van en una fila que se abre (`rcGrupos`; `RC_AB` guarda las filas abiertas),
  la que más espera primero. «Esperan a otros» resume lo que está en jefatura, devuelto o en fondos pagados por rendir; «Consultas y Excel»
  tiene las herramientas de antes. «Contabilizadas» (vista `rdhis`, `renderRDHis`) las muestra por el mes en que se contabilizaron, con las
  anuladas y eliminadas al final. Al contabilizar una abierta desde ahí, abajo aparece «Siguiente» (`RC_COLA`, `rcSig`, `rcSigBar`). Las
  acciones nuevas empiezan con «rd» (`rdRcPaso`, `rdRcAb`, `rdHis`) porque index.html solo manda a `rdClick` las que empiezan así. Ya no
  existen `rdSinPagoCard`, `rdSinPagoHTML` ni `sfContHTML`. Estilos `.rc…` en la sección v306 de estilos.css.
  Desde la v307, la fila «En jefatura» de «Esperan a otros» está siempre; sin nada esperando dice «Ninguna por ahora» (`rcNada`).
  Desde la v309, un solo aviso de documento duplicado (sección «v309: un solo aviso»): `dupInfo` dice con cuál choca (la misma
  rendición, otra del teléfono o lo que responde el servidor), `dupVer` es la única hoja (las dos fotos, «Las dos | La tuya | La de X»,
  la tabla de N°, fecha, hora y total, y dos botones según quién mira), `dupAvisar` la abre una vez por documento (`d.dupPreg`),
  `dupBoxHTML` es el recuadro de la rendición (una fila y «Comparar») y `dupBandaHTML` la línea de la ficha. «No, es otra» (`dupOtro`)
  guarda `noDup` y `noDup2` y vale para los dos avisos, el del teléfono y el del servidor (`dupResp`). `rdDupPar`: con otra hora impresa,
  o con otro N° y sin la misma hora, no es duplicado. La foto del documento de otra persona la entrega el servidor (`dupTraer`,
  `/od/rend/dupver`) y queda solo en la memoria (`DUPDOC`, `FOTO["d:…"]`). Ya no existen `dupModal`, `dupComp` ni `rdPreguntarDup`.
  Desde la v310, el posible duplicado que quien rinde ya contestó («No, es otra») sigue arriba para quien revisa (`dupVeDijo`: la
  jefatura y Contabilidad, con la rendición en jefatura o en revisión contable; quien rinde no), en ámbar (`.dupbox.dijo`): «Pedro dijo
  que es otra compra» y «Comparar». Se cierra cuando quien revisa toca «No, es otra» (`noDup2.rev`, y queda en `hist`). No impide aprobar.
  Desde la v311 (servidor v243.16), la jefatura también pide al servidor el documento que choca (`dupPideDoc`: quien rinde o la jefatura
  mientras la rendición espera su aprobación), así que compara con las dos fotos aunque la otra persona no sea de su equipo.
  Desde la v313 (servidor v243.18), si el otro documento está en una rendición que todavía no se envía, el aviso no dice «ya lo rindió»:
  dice «<nombre> lo tiene en una rendición sin enviar» (`dupSinEnv`, `dupUnoSin`, `dupBor`; `o.bor` en `dupInfo`), el título «… ya está en otra
  rendición» y el recuadro «N documentos repetidos». Sigue bloqueando igual. Contabilidad no ve las rendiciones sin enviar, por eso antes
  parecía un error. La devolución automática del servidor dice lo mismo (`devolucionAuto`).
  Desde la v314, la rendición abierta es más corta (Benja, 29-12-2026: «¿no encuentras que aparecen demasiadas cosas?»). `renderRDV` elige: quien
  rinde, `rmVerHTML` (prefijo `rm…`; `rmEs`); quien revisa, `rvVerHTML` (prefijo `rv…`; `rvEs`); las anuladas, la pantalla de antes.
  Quien rinde: Cámara, Galería y PDF arriba; «Por corregir» y «Otros documentos» en filas (`rmFila`; `rmPend` dice en una línea qué falta, y si es
  un documento repetido la fila abre «Comparar»); el fondo en una línea (`rmFondo`); una línea por día de colación sobre el tope (`rmCol`, abre la
  hoja del día); los pasos solo ya enviada. No hay «Guardar borrador»: la app guarda sola, también al volver atrás. Abajo, «Corregir N
  documentos» o «Enviar a aprobación». Quien revisa: la jefatura ve los documentos (por corregir, por revisar, revisados); Contabilidad,
  además, la pestaña «Asiento contable» (`RV_ASI`, acción `rdRvAsi`), donde cada cuenta abre sus documentos (`rvDocs`, `RV_LIN`, acción
  `rdRvLin`, «Ver los N documentos»). Lo que se usa poco está en «⋯» (`rmMenu`): PDF, Excel, marcar contabilizada a mano, volver a revisión,
  kilometraje a mano, eliminar o anular. Si falta adjuntar algo en FinnegansGO, «Adjuntar N archivos» sale abajo antes que «Siguiente».
  «Siguiente» y «Está bien» van al siguiente por corregir o por revisar (`rdPorHacer`, `rdSigHacer`, `RD_PEND`), no al que sigue en la lista.
  En Contabilidad, «N por corregir» cuenta documentos y lo que está listo va sin etiqueta (`rcEst`, `rcFila`). `rdPasosHTML(r,corto)`: corto, sin la frase.
  Desde la v315, en las filas de dos líneas (`.rf`) la etiqueta (`dsEstado`) va siempre a la derecha, bajo el monto: si el texto es largo,
  se parte el texto (`.rf-s`, mínimo 116 px) y no baja la etiqueta. En la fila de Contabilidad, los documentos en dólares dicen «US$».
  Tope de colación (v225; personas desde la v238): `colDia(r,fecha)` suma las colaciones de la persona en esa fecha, de todas sus
  rendiciones; desde la v298 el tope del día es el tope por persona por las personas distintas del día (`colGente`: una boleta sin
  personas es de quien rinde; la misma persona en dos boletas cuenta una vez, por RUT o por nombre). Antes era el de la boleta con
  más personas. Cada día del recuadro «Colación sobre el tope», el aviso del documento y la nota del formulario abren la hoja
  «Colación del …» (`colHoja`, acción `rdTopeDia`): suma, tope, personas y cada documento con su rendición y estado; se abre con
  `rdAbrirDoc`.
  Desde la v117, cerca de la línea 1613: editar colaboradores y aprobadores
  (vista rdcol, rdColClick; escribe celda por celda en el Excel de _maestros con la API de Excel). Desde la v183, antes de
  `disConfHTML`: datos por corregir (`rdcItems` junta lo que falta, lo pedido al revisar y las reglas contables; `rdcResumenHTML` es el
  resumen arriba de la foto; `rdcMarca` marca la fila del dato; `RD_ELIGE` es el documento en que quien revisa elige el dato de
  «Pedir corrección», que se guarda en `d.obsCampo` y `d.obsValor`). Desde la v189, junto a `docAntes`: posibles duplicados
  (`rdDupDe` compara mismo total y fecha, o mismo total y N°; al terminar la lectura pregunta «¿Documento repetido?»; `d.noDup` si la
  persona dijo que es otro gasto y `d.dupPreg` para no volver a preguntar). Desde la v191, antes de `disModoConf`: `rdLeyendo(d,P)` dice si la app
  todavía está leyendo la foto; mientras tanto no se avisa que faltan datos (resumen de arriba de la foto, barra de abajo y lista
  de la rendición), solo «Leyendo el documento…». Desde la v193, en `rdEnviar` (acciones) y `rdPasos`: si no se pudo leer la
  lista de colaboradores (`colabs()` vacía), no se envía («Todavía no se puede enviar», con «Sincronizar») y la jefatura dice
  «por confirmar», para que la rendición no pase directo a Contabilidad saltándose a la jefatura. Desde la v185, antes de la tarjeta del fondo
  (`«Mis rendiciones»: tarjeta del fondo`): pago del reembolso. `fdPago(r)` dice si a una rendición contabilizada le falta el pago, si
  ya se pagó o si se descontó del fondo, con los movimientos de la persona en Finnegans en la cuenta del asiento (los pagos cubren
  primero lo más antiguo); `fdPagoHTML` es la línea bajo el seguimiento; `fdDeuda` separa el saldo a favor en por pagar y en revisión
  (`fdFavorTxt`, `fdFavorTu`, `fdFavorCorto`); `fdP` escribe los negativos con el signo antes del peso y `fdCtasSaldo` deja solo las
  cuentas con saldo; `fdAutoT` consulta los fondos de todos una vez por sesión (Contabilidad). Desde la v186, aviso cuando llega
  el pago: lo manda el servidor (`servidor/fondo.js`: `avisosDePago` en la tarea de cada hora, `pagosRecientes`, `textoPago`, ruta
  `/fondo/pagos`; `Avisos.avisarPagos` en `servidor/push.js` guarda los pagos ya vistos); la app manda el interruptor «Mostrar a cada
  persona su saldo» con la lista de colaboradores (`fdPadronDatos`) y en el Inicio dice «Te pagaron el reembolso…» por 7 días
  (`fdSiguiente`). Desde la v187, en «Movimientos»: `fdDM` (día y mes; el año va en el título del mes) y `fdReemb`
  (un pago que cubre un saldo a favor sin superarlo es un «Reembolso pagado», no un «Fondo entregado»: `fdTipoMov`; `fdCalc` lo deja
  fuera de «Último fondo»). Desde la v188 los textos dicen «Pago registrado» y «Pago de reembolso», no «pagada»: la app y el servidor
  ven la orden de pago en el libro mayor de Finnegans, no la transferencia del banco.
- Actas, desde la v290: «Reabrir acta» en el «⋯» de un acta cerrada y no anulada, solo para el administrador y con motivo (`reabrirActa`
  en index.html para viviendas, `axReabrir` en actas-entrega.js para vehículos, activos y capacitaciones; `a.reabierta`), como «Reabrir
  visita» del Check list (v162). El pie de los PDF (`pieAutoria`) lo dice y muestra hasta dos líneas.
- `actas-entrega.js` (v109): 18 textos del acta · 68 capacitaciones (v109) · 97 devoluciones (v77) · 113 datos comunes · 181 pantallas · 441 eventos · 536 PDF · 779 Excel.

## Carpetas de OneDrive (desde la v118, como en la app)
En «Apps de terreno»: `Actas/` con `Viviendas`, `Vehículos` y `Activos fijos` (cada una: {Predio}/Entregas|Devoluciones/{fecha …}
con Fotos y PDF, más su Excel consolidado) y `Capacitaciones/{fecha tema}`; `Check list de cumplimiento/` con `Visitas a predios`,
`Bodegas` y `Camionetas` ({predio o patente}/{fecha Visita N}). Cada una guarda sus datos en `_datos` (un JSON por registro).
La raíz de Actas y las de visitas y bodegas se ubican por id (`M365.root`, `CLK…root`): se pueden mover o renombrar sin tocar el código;
la de camionetas se busca por nombre junto a la de visitas. Carpeta de un acta: `carpetaActa` (index.html). Si se mueven carpetas,
`urlsAlDia` corrige los enlaces de fotos guardados (fotoUrl) al escribir el Excel siguiente.

Funcionamiento general: el estado vive en variables globales (`view`, `cur`, `ACTAS`, `VIS`, `REND`, `MAE`…); `go(vista)` cambia
de pantalla y `render()` dibuja; los botones llevan `data-a="acción"` y cada módulo los atiende en su sección «Acciones».
Ojo: `saludo` y `fechaLarga` están definidas dos veces (cerca de «Pantalla de inicio: elegir versión»); vale la segunda.

## Reglas fijas
- **Versión:** en cada versión subir juntos `APP_VER` (index.html), `VER` de sw.js (`"actas-vNN"`) y el `?v=NN` de `estilos.css`
  y de cada `modulos/*.js`, con el mismo número. Si no cambia sw.js, el teléfono no se entera de la versión nueva.
- **Archivo nuevo:** todo archivo propio que la app cargue al abrir va en `FILES` de sw.js y en el control del arranque (`MOD_OK`).
- **Bibliotecas:** nunca cambiar un archivo dentro de una carpeta de `lib/` que ya existe (el teléfono lo tiene guardado y no lo
  vuelve a bajar). Para actualizar una: carpeta nueva con la versión en el nombre, agregarla a `LIBS` en sw.js (y a `LIB_INICIO`
  si la app la usa al abrir) y cambiar el `<script src>`.
- **Paridad entre módulos:** cuando se agrega o corrige algo en un módulo (eliminar borrador, anular con motivo, Excel consolidado,
  «⋯», fotos), revisar los demás módulos y dejarlos iguales.
- **Fotos:** botones Cámara y Galería en cada campo de foto; en el computador, «Subir foto».
- **Computador (v184):** lo que sea solo para el computador va dentro de `@media (min-width:1100px)` y con `body.conlat`, para no tocar el teléfono; un módulo o un botón nuevo de la barra de abajo se agrega también al menú (`latSync`).
- **Sistema de diseño (v274):** lo nuevo y lo que se rehace usa las piezas de modulos/diseno.js y las medidas `--ds-…`; no se
  agregan tamaños de letra, radios, alturas de botón ni colores sueltos. El zoom con dos dedos sigue bloqueado (decisión de la v90;
  la app tiene «Tamaño de letra» en Cuenta). app/auditoria_diseno.py (herramientas) mide cada pantalla y corre axe.
- **Diseño:** sensación de app nativa, buen contraste en modo noche y día, y que se vea bien en el computador. Cambios visuales grandes,
  primero en vista previa con aprobación de Benja.
- **Textos:** español neutro, simple, sin modismos chilenos.
- **Repositorio público:** sin nombres ni RUT de colaboradores, sin claves ni tokens (las claves van como secretos en Cloudflare o GitHub).
- **Historial de versiones:** al publicar, agregar arriba en `VERSIONES.md` la fila de la versión con el commit de publicación.
  Las ramas `vNN` son solo para probar; después de publicar las borra Benja (esta sesión no puede borrar ramas ni crear etiquetas).
- **Copia de prueba:** el service worker reconoce la carpeta `prueba/` y usa cachés con prefijo `prueba-`, sin tocar las de la app real.
  Comparte con la app real los datos del teléfono (misma dirección): lo que se hace en la prueba es real.

## Código sobrante
En la v103 se borró el código sin uso (16 declaraciones, entre ellas `OFFLINE` y `CLOUD`; se buscan con `muertos.js` en herramientas).
La sección `Traspaso por archivo` sigue en uso: arma la pantalla de sincronización («Sincronizar ahora», «Importar actas desde archivo»)
y funciones para compartir y descargar archivos. Quitar «Importar actas desde archivo» cambia lo que ve el usuario: requiere la
aprobación de Benja.

## Reorganización para gastar menos (desde la v100) ✓
v100 bibliotecas a `lib/` · v101 logos a `lib/marca-puduhue-1/` · v102 Rendiciones a `modulos/` · v103 Check list, Stock/Bodega
y Actas de entrega a `modulos/`, CSS a `estilos.css` y código sin uso borrado.

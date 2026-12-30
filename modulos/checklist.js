/* Puduhue Terreno: módulo Check list de visitas (desde la v103 vive en este archivo, aparte de index.html).
   Se carga como script normal después del código general de index.html y antes del arranque (init()), así que comparte
   las mismas variables y funciones globales. Sus escuchadores globales (document/window.addEventListener) quedaron en
   index.html, en su lugar de siempre. El service worker lo guarda junto con index.html. Ver el mapa en CLAUDE.md. */
/* ===== Catálogo del check list ===== */
const OBS="Observación en terreno", SH="15. Estándar de Servicios Higiénicos", LH="13. Estándar de Limpieza e Higiene", OA="11. Orden y Aseo";
const banos=(s)=>[
 [s+1,1,"Baño limpio: inodoro, lavamanos, piso y paredes sin suciedad ni malos olores",SH,OBS],
 [s+2,0,"Jabón, papel higiénico y toallas de papel disponibles; basurero con tapa",SH,OBS],
 [s+3,0,"Artefactos operativos (descarga, llaves, luz, puerta con seguro) y sin filtraciones",SH,OBS],
 [s+4,0,"Verificación semanal del baño registrada (check-list firmado)",SH,"Check-list semanal"]];
// sheet: cl = hoja «Check List»; oa-xx = hojas «Orden y Aseo»

/* v113: Check list de camionetas. Ítems con los puntos del Acta de entrega de vehículo (modulos/actas-entrega.js: VEH_ACC,
   VEH_DOC y responsabilidades). La clave cm-acc-<k> / cm-doc-<k> une el ítem con lo que dice el acta («Entrega: Sí/No»). */
const CM_ACTA="Acta de entrega de vehículo";
const CM_ITEMS=[
 ["Accesorios",[
  ["cm-acc-rueda",1,"Rueda de repuesto a bordo y en buen estado","ítem 1"],
  ["cm-acc-gata",0,"Gata a bordo","ítem 2"],
  ["cm-acc-llave",0,"Llave de rueda a bordo","ítem 3"],
  ["cm-acc-triangulos",1,"Triángulos de seguridad a bordo","ítem 4"],
  ["cm-acc-chaleco",1,"Chaleco reflectante a bordo","ítem 5"],
  ["cm-acc-extintor",1,"Extintor a bordo, cargado y vigente","ítem 6"],
  ["cm-acc-botiquin",1,"Botiquín a bordo y completo","ítem 7"],
  ["cm-acc-manual",0,"Manual del conductor a bordo","ítem 8"],
  ["cm-acc-tag",0,"TAG instalado","ítem 9"],
  ["cm-acc-llaves",0,"Llaves: la misma cantidad que se entregó","ítem 10"],
  ["cm-acc-permiso",1,"Permiso de circulación vigente a bordo","ítem 11"]]],
 ["Documentación",[
  ["cm-doc-rt",1,"Revisión técnica vigente","ítem 12"],
  ["cm-doc-gases",1,"Revisión de gases vigente","ítem 12"],
  ["cm-doc-soap",1,"SOAP vigente","ítem 12"],
  ["cm-doc-poliza",1,"Póliza de seguro vigente","ítem 12"]]],
 ["Estado general",[
  ["cm-est-carroceria",0,"Carrocería sin daños nuevos (comparar con el estado del acta)","ítem 13"],
  ["cm-est-neumaticos",1,"Neumáticos en buen estado: desgaste parejo y presión correcta","ítem 13 y punto 2.5"],
  ["cm-est-luces",1,"Luces funcionando: altas, bajas, freno, intermitentes y retroceso","ítem 13 y punto 2.5"],
  ["cm-est-parabrisas",0,"Parabrisas y espejos sin trizaduras","ítem 13 y punto 2.5"],
  ["cm-est-interior",0,"Interior limpio y ordenado","ítem 13"]]],
 ["Uso y responsabilidades del conductor",[
  ["cm-uso-mantencion",1,"Mantenciones al día: se presentó en un taller autorizado por Salfa Rent cada 10.000 km (tolerancia de 500 km)","punto 2.6"],
  ["cm-uso-siniestros",1,"Choques o daños avisados de inmediato a la jefatura, con la documentación del siniestro dentro de 24 horas (sin daños: N/A)","puntos 2.9 y 2.13"],
  ["cm-uso-preop",0,"Chequeo diario preoperacional: niveles, neumáticos, luces, frenos, cinturones, parabrisas y alarma de retroceso","punto 2.5"],
  ["cm-uso-interior",0,"Sin señales de fumar o vapear; carga amarrada y bien estibada, sin personas en la pickup","puntos 2.4 y 2.7"]]]];
/* v151: ítems del Check list de casas de huéspedes: [clave, clave?, texto, referencia, cómo verificar, grupo, área] */
const CH_ITEMS=[["ch-1", 0, "Las camas son suficientes para la capacidad definida y se encuentran firmes y en buen estado.", "Punto 1.1", "", "Dormitorios y habitabilidad", "hu-dor"], ["ch-2", 0, "Colchones y almohadas están limpios, secos y sin deterioro.", "Punto 1.2", "", "Dormitorios y habitabilidad", "hu-dor"], ["ch-3", 0, "Existe ropa de cama limpia y en condiciones adecuadas.", "Punto 1.3", "", "Dormitorios y habitabilidad", "hu-dor"], ["ch-4", 0, "El dormitorio cuenta con ventilación natural o sistema de ventilación operativo.", "Punto 1.4", "", "Dormitorios y habitabilidad", "hu-dor"], ["ch-5", 0, "Existe iluminación suficiente y segura.", "Punto 1.5", "", "Dormitorios y habitabilidad", "hu-dor"], ["ch-6", 0, "Pisos, muros, cielos y puertas se encuentran en buen estado, sin humedad, filtraciones ni daños relevantes.", "Punto 1.6", "", "Dormitorios y habitabilidad", "hu-dor"], ["ch-7", 0, "Se dispone de espacio suficiente para circular y guardar pertenencias sin obstruir accesos.", "Punto 1.7", "", "Dormitorios y habitabilidad", "hu-dor"], ["ch-8", 0, "Se mantiene limpieza general y no se observan plagas, roedores ni evidencia de infestación.", "Punto 1.8", "", "Dormitorios y habitabilidad", "hu-dor"], ["ch-9", 0, "Las ventanas y puertas cierran correctamente y permiten resguardar la privacidad.", "Punto 1.9", "", "Dormitorios y habitabilidad", "hu-dor"], ["ch-10", 0, "Hay baños suficientes para la cantidad de personas que utilizan la casa.", "Punto 2.1", "", "Baños y servicios higiénicos", "hu-ban"], ["ch-11", 0, "Cuando corresponda por uso mixto de trabajadores, existen servicios higiénicos independientes y separados para hombres y mujeres; verificar la excepción legal de hasta 10 trabajadores indicada en la nota normativa.", "Punto 2.2", "Ver la nota normativa (D.S. N.º 594/1999, art. 21 y 22)", "Baños y servicios higiénicos", "hu-ban"], ["ch-12", 0, "Los baños cuentan con excusado (WC) y lavamanos operativos.", "Punto 2.3", "", "Baños y servicios higiénicos", "hu-ban"], ["ch-13", 0, "Las duchas funcionan y disponen de agua fría y caliente cuando corresponda.", "Punto 2.4", "", "Baños y servicios higiénicos", "hu-ban"], ["ch-14", 0, "Existe agua potable disponible para higiene personal.", "Punto 2.5", "", "Baños y servicios higiénicos", "hu-ban"], ["ch-15", 0, "Hay jabón líquido, papel higiénico y elementos desechables para secado de manos en cantidad suficiente.", "Punto 2.6", "", "Baños y servicios higiénicos", "hu-ban"], ["ch-16", 0, "Los baños cuentan con ventilación natural o artificial.", "Punto 2.7", "", "Baños y servicios higiénicos", "hu-ban"], ["ch-17", 0, "Puertas, pestillos y cierres permiten privacidad y funcionan correctamente.", "Punto 2.8", "", "Baños y servicios higiénicos", "hu-ban"], ["ch-18", 0, "Artefactos sanitarios, griferías y desagües están limpios, sin fugas ni obstrucciones.", "Punto 2.9", "", "Baños y servicios higiénicos", "hu-ban"], ["ch-19", 0, "No se observan filtraciones, malos olores persistentes, hongos ni presencia de vectores.", "Punto 2.10", "", "Baños y servicios higiénicos", "hu-ban"], ["ch-20", 0, "Existe una rutina de limpieza y reposición de insumos.", "Punto 2.11", "", "Baños y servicios higiénicos", "hu-ban"], ["ch-21", 0, "La cocina se encuentra limpia, ordenada y libre de plagas.", "Punto 3.1", "", "Cocina, comedor y alimentación", "hu-coc"], ["ch-22", 0, "Mesones y superficies de preparación son lavables y están en buen estado.", "Punto 3.2", "", "Cocina, comedor y alimentación", "hu-coc"], ["ch-23", 0, "El refrigerador funciona correctamente y se mantiene limpio.", "Punto 3.3", "", "Cocina, comedor y alimentación", "hu-coc"], ["ch-24", 0, "Existe lavaplatos operativo y disponibilidad de agua potable.", "Punto 3.4", "", "Cocina, comedor y alimentación", "hu-coc"], ["ch-25", 0, "Los alimentos se almacenan protegidos y separados de productos químicos.", "Punto 3.5", "", "Cocina, comedor y alimentación", "hu-coc"], ["ch-26", 0, "Los utensilios y equipos se encuentran limpios y en condiciones de uso.", "Punto 3.6", "", "Cocina, comedor y alimentación", "hu-coc"], ["ch-27", 0, "El comedor dispone de mesas y sillas en buen estado y superficies de fácil limpieza.", "Punto 3.7", "", "Cocina, comedor y alimentación", "hu-coc"], ["ch-28", 0, "Los residuos se depositan en recipientes adecuados, con retiro periódico.", "Punto 3.8", "", "Cocina, comedor y alimentación", "hu-coc"], ["ch-29", 0, "Instalación eléctrica, enchufes e interruptores están en buen estado, sin cables expuestos.", "Punto 4.1", "", "Instalaciones y seguridad", "hu-ins"], ["ch-30", 0, "Calefacción y equipos de agua caliente son seguros y cuentan con ventilación o evacuación de gases cuando corresponda.", "Punto 4.2", "", "Instalaciones y seguridad", "hu-ins"], ["ch-31", 0, "Extintor disponible, vigente, señalizado y de fácil acceso.", "Punto 4.3", "", "Instalaciones y seguridad", "hu-ins"], ["ch-32", 0, "Vías de circulación y salidas se encuentran despejadas.", "Punto 4.4", "", "Instalaciones y seguridad", "hu-ins"], ["ch-33", 0, "Existe señalización básica de emergencia y números de contacto visibles.", "Punto 4.5", "", "Instalaciones y seguridad", "hu-ins"], ["ch-34", 0, "Escaleras, barandas, pisos y accesos no presentan riesgos evidentes de caída.", "Punto 4.6", "", "Instalaciones y seguridad", "hu-ins"], ["ch-35", 0, "Productos de limpieza y sustancias químicas se guardan identificados y fuera del alcance de alimentos.", "Punto 4.7", "", "Instalaciones y seguridad", "hu-ins"], ["ch-36", 0, "Se cuenta con iluminación exterior suficiente en accesos y zonas de circulación.", "Punto 4.8", "", "Instalaciones y seguridad", "hu-ins"], ["ch-37", 0, "El suministro de agua para consumo e higiene es potable y está disponible.", "Punto 5.1", "", "Agua, residuos y mantención", "hu-agu"], ["ch-38", 0, "Si existe sistema particular de agua, se dispone de antecedentes de control o autorización sanitaria cuando corresponda.", "Punto 5.2", "", "Agua, residuos y mantención", "hu-agu"], ["ch-39", 0, "Las aguas servidas se conducen a alcantarillado o a un sistema particular autorizado y operativo.", "Punto 5.3", "", "Agua, residuos y mantención", "hu-agu"], ["ch-40", 0, "Los basureros están disponibles, limpios y con retiro frecuente.", "Punto 5.4", "", "Agua, residuos y mantención", "hu-agu"], ["ch-41", 0, "El patio y el entorno inmediato se mantienen ordenados, sin acumulación de basura, maleza o elementos en desuso.", "Punto 5.5", "", "Agua, residuos y mantención", "hu-agu"], ["ch-42", 0, "No hay aguas estancadas ni condiciones que favorezcan vectores.", "Punto 5.6", "", "Agua, residuos y mantención", "hu-agu"], ["ch-43", 0, "Se registran y atienden oportunamente las fallas de infraestructura y mantención.", "Punto 5.7", "", "Agua, residuos y mantención", "hu-agu"]];
const CH_NOTA="El D.S. N.º 594/1999 del Ministerio de Salud regula las condiciones sanitarias y ambientales básicas en los lugares de trabajo. Sus artículos 21 y 22 establecen servicios higiénicos con excusado y lavatorio y, cuando en el lugar de trabajo laboran hombres y mujeres, servicios higiénicos independientes y separados. El artículo 22 contempla una excepción: si el total de trabajadores y trabajadoras es de diez o menos, el empleador puede habilitar un servicio higiénico de uso universal, con cierre interior y cumpliendo las demás condiciones del artículo. Por tanto, no debe afirmarse que toda casa de huéspedes mixta está obligada automáticamente a tener un baño exclusivo de hombres y otro de mujeres: la exigencia citada aplica a servicios higiénicos en lugares de trabajo y debe analizarse según quiénes los utilizan y la situación concreta. Este check list es una herramienta de control interno y no reemplaza una revisión de la autoridad sanitaria ni asesoría legal.";
const CM_EVID={"Accesorios":"Revisión de la camioneta","Documentación":"Documentos en la camioneta (fechas de vencimiento)","Estado general":"Revisión de la camioneta con fotos","Uso y responsabilidades del conductor":"Entrevista al conductor y registros"};
const AREAS=[
{id:"oficina",name:"Oficina",blocks:[
 {sheet:"cl",fam:"Control y gestión",groups:[
  ["Gestión y control",[
   [1,1,"Tabla de rutinas del campo publicada, vigente y con registro de cumplimiento (firmas/visto bueno)","Rutinas del predio (solicitud Gerencia)","Tabla visible + registro firmado"],
   [2,1,"Usuarios del predio usan Finnegans / AgroApp / APP Puduhue con clave personal (no compartida)","21. Confidencialidad e Información Privilegiada","Entrevista + revisión de usuarios"],
   [3,0,"Personal del predio sabe registrar en AgroApp / APP Puduhue lo que le corresponde (sin registros en papel pendientes de traspaso)","Registros de los planes ganaderos (38–55)","Entrevista a 2–3 operarios"],
   [4,1,"Procedimientos del predio en su versión vigente (sin versiones antiguas en uso)","ISO 45001 cl. 7.5 — Información documentada","Carpeta de procedimientos"],
   [5,1,"Plan de acción de hallazgos anteriores con responsable, plazo y avance","ISO 45001 cl. 10.2 (no conformidades)","Plan de acción"],
   [6,1,"Hallazgos de Finanzas, Inventario y Stock y RRHH de esta visita consolidados en un solo plan de acción","Coordinación de la visita (solicitud Gerencia)","Plan de acción consolidado"],
   [7,0,"Reportes del predio a Gerencia enviados en plazo","Gestión interna","Correos / reportes"],
   [8,0,"Protocolo de comunicación interna difundido con listado de firmas","32. Comunicación Interna","Listado de firmas"],
   [9,1,"Registro de control de acceso de contratistas al día","16. Control de Acceso de Contratistas","Registro de ingreso"],
   [10,0,"Nuevos ingresos (propios y contratistas) con inducción SSO / ODI y RIOHS entregado bajo firma","33. Ingreso de Colaborador Nuevo","Registro de inducción"],
   [11,0,"Camionetas con documentación al día (SOAP, permiso de circulación, revisión técnica) en SalfaFree","Siniestros de Camionetas","Consulta SalfaFree por patente"],
   [12,0,"Siniestros de camionetas declarados y gestionados según procedimiento","Siniestros de Camionetas","Registro de siniestros"],
   [13,0,"Robos, extravíos o abigeato reportados con formulario y denuncia","30. Prevención y Gestión de Robos","Anexo 1 + denuncia"]]],
  ["Cumplimiento y probidad",[
   [14,1,"Compromisos de confidencialidad firmados por quienes acceden a información sensible","21. Confidencialidad","Compromisos firmados"],
   [15,0,"Declaraciones de conflicto de interés firmadas por jefaturas y quienes compran","25. Conflicto de Interés (Anexo 1)","Declaraciones firmadas"],
   [16,0,"Canal de reporte de irregularidades conocido por el personal","24. Fraude y Probidad","Entrevista a 3 trabajadores"],
   [17,1,"Manual de Prevención del Delito difundido con registro de firmas","Manual de Prevención del Delito Rev. 06","Lista de difusión"],
   [18,0,"Sin indicios de fraude en seguros (siniestros coherentes con registros)","23. Fraude en Seguros","Revisión de casos"]]],
  ["Seguridad y EPP",[
   [19,1,"Pizarras de prevención actualizadas: fecha, contactos de emergencia, charlas, días sin accidentes","Estándar SSO / RIOHS","Pizarra con fecha de la semana"],
   [20,0,"Procedimientos de Trabajo Seguro vigentes disponibles en terreno y con registro de difusión firmado","Formulario «Difusión PST» (todos los PST)","Carpeta PST + listas de firma"],
   [21,1,"Registro individual de entrega de EPP por trabajador actualizado y firmado","9. Entrega de EPP","Registro de entrega"],
   [22,0,"Extintor vigente, señalizado y accesible; botiquín completo; plano de evacuación visible","Estándar SSO / RIOHS (por confirmar)","Observación en terreno + fecha de carga del extintor"]]]]},
 {sheet:"oa-of",fam:"Orden y aseo",title:"Orden y Aseo - Oficina",groups:[
  ["Orden",[
   [1,1,"Archivadores ordenados y rotulados por tema y año, sin documentos sueltos","11. Orden y Aseo de Oficinas","Archivadores rotulados; índice en el lomo"],
   [2,1,"Escritorios y superficies despejados, sin documentos ni materiales acumulados","11. Orden y Aseo de Oficinas",OBS],
   [3,1,"Pasillos y vías de escape libres, sin materiales ni cajas en el suelo","11. Orden y Aseo de Oficinas",OBS],
   [4,0,"Cables ordenados y sin enchufes sobrecargados (alargadores en cadena)","11. Orden y Aseo de Oficinas",OBS]]],
  ["Aseo y limpieza",[
   [5,0,"Piso, ventanas y basureros limpios; basura retirada diariamente",LH,OBS],
   [6,0,"Comedor / cocina (si aplica) limpio, sin alimentos vencidos ni loza sucia acumulada",LH,OBS]]],
  ["Baños (servicios higiénicos)",banos(6)],
  ["Registros",[[11,1,"Check-list de apertura/cierre y bitácora semanal de limpieza al día",LH,"Check-lists y bitácora"]]]]}]},
{id:"sala",name:"Sala de ordeña",blocks:[
 {sheet:"cl",fam:"Control y gestión",groups:[
  ["Gestión y control",[
   [23,0,"Registros AgroApp al día (sin atraso > 48 h): tratamientos, secados, mastitis, cojas","38, 41, 46, 55","Revisión de fechas en AgroApp"],
   [24,0,"Tratamientos veterinarios registrados con resguardo de leche (período de carencia)","46. Salud Mamaria / 50. Animales Enfermos","Registro de tratamientos"],
   [25,0,"Vacas en tratamiento identificadas (marca/cinta) y ordeñadas al final, con leche descartada","46. Salud Mamaria","Observación de la ordeña"],
   [26,0,"Rutina de ordeña aplicada: despunte, presellado, secado y sellado","46. Salud Mamaria","Observación de la ordeña"],
   [27,0,"Medición de cloro registrada vía código QR según frecuencia","6. Medición de Cloro","Registro digital QR"],
   [28,0,"Temperatura del estanque de leche registrada en cada ordeña","Buena práctica — por confirmar","Registro de temperatura"],
   [29,0,"Mantención del equipo de ordeña registrada (pezoneras, pulsadores, vacío)","Buena práctica — por confirmar","Bitácora de mantención"],
   [30,0,"Farmacia veterinaria ordenada, con lista de chequeo, control de vencimientos y cadena de frío","10. Farmacia Veterinaria","Lista de chequeo farmacia"]]],
  ["Seguridad y EPP",[
   [31,0,"Trabajadores usando el EPP que exige el estándar al momento de la visita","14. Estándar de EPP",OBS],
   [32,0,"Detergentes y químicos de lavado con hoja de seguridad (HDS), rotulados y trasvasijados según procedimiento","48. Trasvase de Productos Químicos","HDS disponibles; envases rotulados"]]]]},
 {sheet:"oa-so",fam:"Orden y aseo",title:"Orden y Aseo - Sala Ordeña",groups:[
  ["Orden",[
   [1,1,"Sala de leche y estanque sin elementos ajenos (herramientas, ropa, químicos fuera de lugar)",OA,OBS],
   [2,0,"Mangueras, utensilios y paños ordenados y colgados, no en el suelo",OA,OBS],
   [3,0,"Químicos de lavado en su lugar asignado, cerrados y rotulados","48. Trasvase de Productos Químicos",OBS]]],
  ["Aseo y limpieza",[
   [4,1,"Sala, fosos y pisos lavados después de cada ordeña, sin acumulación de guano ni leche",LH,OBS],
   [5,1,"Equipo de ordeña lavado (prelavado, lavado alcalino/ácido, enjuague) después de cada ordeña",LH,"Observación + registro de lavado"],
   [6,0,"Estanque de leche limpio por dentro y por fuera después de cada retiro",LH,"Observación + registro de lavado"],
   [7,0,"Patio de espera y pediluvio limpios y operativos",LH,OBS],
   [8,0,"Sin moscas ni roedores en exceso; cebos y trampas en su lugar","64. Control de Vectores","Observación + plano de cebos"]]],
  ["Baños (servicios higiénicos)",[...banos(8),[13,0,"Vestidor / duchas (si aplica) limpios, con ropa de trabajo colgada y sin objetos en el piso",SH,OBS]]],
  ["Registros",[
   [14,1,"Check-list de apertura/cierre y bitácora semanal de limpieza al día",LH,"Check-lists y bitácora"],
   [15,0,"Registro de lavado del equipo de ordeña y del estanque al día",LH,"Registro de lavado"]]]]}]},
{id:"ternerera",name:"Ternerera",blocks:[
 {sheet:"cl",fam:"Control y gestión",groups:[
  ["Gestión y control",[
   [33,1,"Ingreso de partos: hoja de partos coincide con AgroApp (DIIO, fecha, sexo, calostro)","43. Atención de Parto y Recién Nacido","Hoja de partos vs AgroApp (muestra 10)"],
   [34,0,"Calostro registrado: calidad (calostrímetro / Brix), cantidad y hora de entrega","43. Atención de Parto y Recién Nacido","Registro de calostro"],
   [35,0,"Terneros identificados con DIIO y curación de ombligo registrada","43. Atención de Parto y Recién Nacido","Observación + registro"],
   [36,0,"Programa de alimentación de terneros publicado (leche/sustituto, concentrado, agua)","Buena práctica — por confirmar","Programa visible en ternerera"],
   [37,0,"Enfermedades y tratamientos de terneros (diarreas, neumonías) registrados en AgroApp","50. Animales Enfermos","Registro AgroApp"],
   [38,0,"Muertes registradas con DIIO en AgroApp y cadáveres dispuestos según procedimiento","47. Disposición de Cadáveres","Registro AgroApp + registro de disposición"]]],
  ["Seguridad y EPP",[
   [39,0,"Trabajadores usando EPP en ternerera (botas, guantes al manejar animales enfermos)","14. Estándar de EPP",OBS]]]]},
 {sheet:"oa-te",fam:"Orden y aseo",title:"Orden y Aseo - Ternerera",groups:[
  ["Orden",[
   [1,0,"Pasillos despejados, sin herramientas ni insumos en el suelo",OA,OBS],
   [2,0,"Área de preparación de leche / sustituto ordenada y con insumos rotulados",OA,OBS],
   [3,0,"Cadáveres retirados el mismo día, sin acopio en la ternerera","47. Disposición de Cadáveres",OBS]]],
  ["Aseo y limpieza",[
   [4,1,"Cunas / corrales con cama seca y limpia, renovada según frecuencia",LH,OBS],
   [5,1,"Baldes, mamaderas y chupetes lavados y desinfectados después de cada uso",LH,OBS],
   [6,0,"Bebederos limpios y con agua disponible",LH,OBS],
   [7,0,"Cunas desocupadas lavadas y desinfectadas antes de ingresar un ternero nuevo (vacío sanitario)",LH,"Observación + registro"],
   [8,0,"Sin moscas ni roedores en exceso; cebos y trampas en su lugar","64. Control de Vectores","Observación + plano de cebos"]]],
  ["Baños (servicios higiénicos)",[...banos(8),[13,0,"Si la ternerera no tiene baño propio: el personal tiene acceso a uno cercano (indicar cuál en observaciones)",SH,OBS]]],
  ["Registros",[[14,1,"Bitácora semanal de limpieza y desinfección de la ternerera al día",LH,"Bitácora"]]]]}]},
{id:"bodega",name:"Bodega",blocks:[
 {sheet:"cl",fam:"Control y gestión",groups:[
  ["Gestión y control",[
   [40,0,"Inventario de herramientas, radios y equipos menores con responsable asignado y registro de entrega","8. Radiotransmisores (Anexo R5)","Registro de entrega"],
   [41,0,"Residuos peligrosos y sólidos acopiados correctamente, con guías y declaración SIDREP/SINADER","66 / 67. Retiro de Residuos","Guías + comprobantes"]]],
  ["Seguridad y EPP",[
   [42,0,"Productos químicos con hoja de seguridad (HDS), rotulados y trasvasijados según procedimiento","48. Trasvase de Productos Químicos","HDS disponibles; envases rotulados"],
   [43,0,"Combustibles y lubricantes en zona ventilada, con bandeja antiderrame y lejos de fuentes de ignición","Buena práctica — por confirmar",OBS],
   [44,0,"Estanterías estables, carga pesada abajo; extintor vigente y señalizado","Estándar SSO / RIOHS (por confirmar)",OBS]]]]},
 {sheet:"oa-bo",fam:"Orden y aseo",title:"Orden y Aseo - Bodega",groups:[
  ["Orden",[
   [1,1,"Estanterías rotuladas por tipo de insumo, sin productos en el piso",OA,OBS],
   [2,1,"Pasillos y salidas libres, sin materiales que obstruyan",OA,OBS],
   [3,0,"Químicos separados de alimentos, medicamentos y EPP","48. Trasvase de Productos Químicos",OBS],
   [4,0,"Herramientas en su lugar asignado (panel o estante)",OA,OBS],
   [5,0,"Envases vacíos de químicos (con triple lavado) acopiados en zona definida","66 / 67. Retiro de Residuos",OBS]]],
  ["Aseo y limpieza",[
   [6,0,"Piso limpio, sin derrames de aceite, combustible ni químicos",LH,OBS],
   [7,0,"Residuos sólidos y peligrosos separados y rotulados en su punto de acopio","66 / 67. Retiro de Residuos",OBS],
   [8,0,"Sin roedores ni daño por plagas; cebos en su lugar","64. Control de Vectores","Observación + plano de cebos"]]],
  ["Baños (servicios higiénicos)",[...banos(8),[13,0,"Si la bodega no tiene baño propio: el personal tiene acceso a uno cercano (indicar cuál en observaciones)",SH,OBS]]],
  ["Registros",[[14,1,"Bitácora semanal de limpieza de bodega al día",LH,"Bitácora"]]]]}]},
{id:"casa",name:"Casa de huéspedes",blocks:[]}, /* v152: sección de Visitas a predios (ítems de CH_ITEMS, desde el catálogo) */
{id:"predio",name:"Predio general",blocks:[
 {sheet:"cl",fam:"Control y gestión",groups:[
  ["Maquinaria y vehículos",[
   [45,1,"Listado de maquinaria y equipos con estado (operativo / en falla / fuera de servicio) y fallas reportadas","7. Permiso Trabajo con Maquinaria / 62. Ingreso Maquinaria","Listado actualizado"],
   [46,0,"Registro de mantenciones e intervalos de servicio de tractores al día","61. Conducción de Tractor Kubota","Bitácora de mantención"],
   [47,0,"Maquinaria de terceros con permiso de trabajo emitido antes de operar","7. Permiso de Trabajo con Maquinaria","Permisos firmados"],
   [48,1,"Registro de ingreso de camiones y maquinaria al predio al día","57. Ingreso de Camiones y Maquinaria","Formulario de ingreso"],
   [49,0,"Grupo electrógeno con bitácora de mantenciones y cargas de combustible","60. Grupo Electrógeno","Bitácora del generador"]]],
  ["Perímetro y control sanitario",[
   [50,0,"Control perimetral: cercos y portones en buen estado, inspección quincenal registrada","4. Control Perimetral","Bitácora quincenal"],
   [51,0,"Control de vectores con calendario de servicio y registros del proveedor","64. Control de Vectores","Calendario + informes"]]],
  ["Ganado",[
   [52,0,"Conteo físico de ganado cuadra con inventario AgroApp","AgroApp / 47. Disposición de Cadáveres","Acta de conteo"],
   [53,0,"Ventas de ganado con planilla de control y guía de despacho, cuadradas con AgroApp","51. Venta de Ganado","Planilla Anexo + guías"]]]]}]},
{id:"camioneta",name:"Camioneta",blocks:[]}, /* v113: Check list de camionetas (ítems en CM_ITEMS, por la tanda de CL_NUEVOS) */
/* v151: Check list de casas de huéspedes: una área por sección del check list de Benja (ítems en CH_ITEMS, por la tanda de CL_NUEVOS) */
{id:"hu-dor",name:"Dormitorios y habitabilidad",blocks:[]},
{id:"hu-ban",name:"Baños y servicios higiénicos",blocks:[]},
{id:"hu-coc",name:"Cocina, comedor y alimentación",blocks:[]},
{id:"hu-ins",name:"Instalaciones y seguridad",blocks:[]},
{id:"hu-agu",name:"Agua, residuos y mantención",blocks:[]}
];
// índice plano
const CL_ITEMS=[]; const CL_BYKEY={}; const CL_DEFAULT=[];
AREAS.forEach(a=>a.blocks.forEach(b=>b.groups.forEach(([g,list])=>list.forEach(r=>{
  const it={key:b.sheet+"-"+r[0],n:r[0],star:!!r[1],txt:r[2],prot:r[3],evid:r[4],area:a.id,areaName:a.name,sheet:b.sheet,fam:b.fam,group:g};
  it.orden=CL_DEFAULT.length;CL_DEFAULT.push(it);}))));
/* ===== Catálogo del check list: vive en OneDrive (_config/Catalogo_check_list.xlsx); el de arriba es el valor inicial ===== */
const AREA_NAME={};AREAS.forEach(a=>AREA_NAME[a.id]=a.name);
const OA_CODE={oficina:"of",sala:"so",ternerera:"te",bodega:"bo",predio:"pr",camioneta:"cm"};
const esAreaHu=a=>/^hu-/.test(String(a||"")); /* v151: áreas de casas de huéspedes */
/* hoja de un ítem de Control y gestión según su área: «cm» en camionetas (códigos CM-NN), «cl» en las demás */
const hojaCG=area=>area==="camioneta"?"cm":esAreaHu(area)||area==="casa"?"ch":"cl";
const CATK="actas-cl-catalogo";let CAT_ETAG="",CAT_ORIGEN="inicial";
/* v71: ítems que se agregan una sola vez al catálogo (también al que está en OneDrive), sin tocar los existentes.
   Si alguno de una tanda ya está en el catálogo (aunque esté retirado), la tanda no se vuelve a agregar. */
const CL_NUEVOS=[{tanda:"v71-camionetas",area:"predio",group:"Camionetas",despues:"cl-49",items:[
 ["cl-cam1",1,"Cada camioneta del predio tiene su Acta de entrega y responsabilidad de vehículo firmada por el conductor (patente, kilometraje de entrega y estado inicial)","Acta de entrega de vehículo — Flota Salfa Rent","Copia del acta firmada; anotar la patente en observaciones"],
 ["cl-cam2",0,"Accesorios de seguridad a bordo: rueda de repuesto, gata, llave de rueda, triángulos, chaleco reflectante, extintor vigente y botiquín","Acta de entrega de vehículo, ítems 1 a 7","Revisión de la camioneta"],
 ["cl-cam3",0,"Manual del conductor, TAG y llaves según lo entregado en el acta","Acta de entrega de vehículo, ítems 8 a 10","Revisión de la camioneta"],
 ["cl-cam4",1,"Documentos a bordo y vigentes: permiso de circulación, revisión técnica, revisión de gases, SOAP y póliza de seguro","Acta de entrega de vehículo, ítems 11 y 12","Documentos en la camioneta (fechas de vencimiento)"],
 ["cl-cam5",1,"Mantenciones al día: la camioneta se presentó en un taller autorizado por Salfa Rent cada 10.000 km (tolerancia máxima de 500 km)","Acta de entrega de vehículo, punto 2.6","Kilometraje actual vs. última mantención (registro Salfa Rent o libro de servicio)"],
 ["cl-cam6",1,"Si la camioneta tiene choques o daños visibles: el administrador avisó de inmediato a su jefatura y entregó la documentación del siniestro dentro de 24 horas (sin daños: marcar N/A)","Acta de entrega de vehículo, puntos 2.9 y 2.13","Observación de la camioneta + preguntar al administrador si avisó"],
 ["cl-cam7",0,"Chequeo diario preoperacional realizado: niveles, neumáticos, luces, frenos, cinturones, parabrisas y alarma de retroceso","Acta de entrega de vehículo, punto 2.5","Entrevista al conductor"],
 ["cl-cam8",0,"Interior sin señales de fumar o vapear; carga amarrada y bien estibada, sin personas en la pickup","Acta de entrega de vehículo, puntos 2.4 y 2.7",OBS]]},
 /* v112: estado de cada camioneta, revisado por quien hace la visita (pedido por Benja el 19-10-2026) */
 {tanda:"v112-estado-camionetas",area:"predio",group:"Camionetas",despues:"cl-cam8",items:[
 ["cl-cam9",0,"Estado general de cada camioneta: carrocería, neumáticos, luces, parabrisas y limpieza interior (marcar las patentes con problemas y anotar el kilometraje en la observación)","Acta de entrega de vehículo, puntos 2.5 y 2.13","Revisión de la camioneta con fotos"]]},
 /* v113: el Check list de camionetas (aparte); al agregarse, retira del check list de visitas el grupo Camionetas */
 {tanda:"v113-check-list-camionetas",area:"camioneta",sheet:"cm",grupos:CM_ITEMS,retira:["cl-cam1","cl-cam2","cl-cam3","cl-cam4","cl-cam5","cl-cam6","cl-cam7","cl-cam8","cl-cam9"]},
 /* v151: Check list de casas de huéspedes (cada ítem trae su área) */
 {tanda:"v151-casas-de-huespedes",area:"hu-agu",sheet:"ch",fam:"Casa de huéspedes",items:CH_ITEMS}];
let CAT_AGREGADO=false;
function agregarNuevos(lista){let out=lista.map(i=>Object.assign({},i)),add=false;
  for(const t of CL_NUEVOS){const sh=t.sheet||"cl";
    /* v113: una tanda puede traer grupos ([grupo,[[clave,clave?,texto,punto del acta]]]) en vez de items */
    const filas=t.items||[].concat(...t.grupos.map(([g,L])=>L.map(x=>[x[0],x[1],x[2],`${CM_ACTA}, ${x[3]}`,CM_EVID[g]||OBS,g])));
    if(filas.some(x=>out.some(i=>i.key===x[0])))continue;
    let n=Math.max(0,...out.filter(i=>i.sheet===sh).map(i=>+i.n||0));
    const ord=out.sort((a,b)=>(a.orden||0)-(b.orden||0));
    let pos=ord.findIndex(i=>i.key===t.despues);
    if(pos<0){const ps=ord.map((i,k)=>i.area===t.area?k:-1).filter(k=>k>=0);pos=ps.length?ps[ps.length-1]:ord.length-1}
    ord.splice(pos+1,0,...filas.map(x=>({key:x[0],area:x[6]||t.area,sheet:sh,fam:t.fam||"Control y gestión",group:x[5]||t.group,n:++n,txt:x[2],prot:x[3],evid:x[4],star:!!x[1]})));
    (t.retira||[]).forEach(k=>{const i=ord.find(x=>x.key===k);if(i)i.retirado=true});
    ord.forEach((i,k)=>i.orden=k);out=ord;add=true}
  /* v152: los puntos de casa de huéspedes (áreas hu-* de la v151) pasan a la sección «Casa de huéspedes» de Visitas a predios */
  out.forEach(i=>{if(esAreaHu(i.area)){i.area="casa";i.fam="Casa de huéspedes";add=true}});
  return {lista:out,add}}
function catalogoSet(lista){const ag=agregarNuevos(lista);lista=ag.lista;if(ag.add)CAT_AGREGADO=true;CL_ITEMS.length=0;for(const k of Object.keys(CL_BYKEY))delete CL_BYKEY[k];
  lista.slice().sort((a,b)=>(a.orden||0)-(b.orden||0)).forEach((x,i)=>{const it=Object.assign({},x,{orden:i,areaName:AREA_NAME[x.area]||x.area});CL_ITEMS.push(it);CL_BYKEY[it.key]=it})}
catalogoSet(CL_DEFAULT);
try{const c=JSON.parse(localStorage.getItem(CATK)||"null");if(c&&c.items&&c.items.length){catalogoSet(c.items);CAT_ETAG=c.etag||"";CAT_ORIGEN="onedrive"}}catch(e){}
const catalogoActivo=()=>CL_ITEMS.filter(i=>!i.retirado);
const compactar=i=>[i.key,i.area,i.sheet,i.fam,i.group,i.n,i.txt,i.prot||"",i.evid||"",i.star?1:0];
const expandir=r=>({key:r[0],area:r[1],areaName:AREA_NAME[r[1]]||r[1],sheet:r[2],fam:r[3],group:r[4],n:r[5],txt:r[6],prot:r[7],evid:r[8],star:!!r[9]});
/* Dos check list con el mismo motor (desde la v58): "visitas" (Control y Gestión, todas las áreas menos Bodega) y "bodega" */
const CLK={
  visitas:{tipo:"visitas",act:"cl",titulo:"Check list de visitas",root:"01RAJ2KQCX5EEP6HGCTBA2KO2DSGC4F7LS",carpeta:"Visitas a predios",acomp:"Administrador(a) del campo",acompPh:"Quien acompaña la visita",acompX:"Administrador",pdf:"Check list de visitas · Control y Gestión",archivo:"visita",excel:"Check_list_"},
  bodega:{tipo:"bodega",act:"clb",titulo:"Check list de bodega",root:"01RAJ2KQCDFWQKAL4FGVGIAV7CDLCSWXQW",carpeta:"Bodegas",acomp:"Encargado(a) de bodega",acompPh:"Quien acompaña la revisión",acompX:"Encargado de bodega",pdf:"Check list de bodega · Orden, aseo y seguridad",archivo:"bodega",excel:"Check_list_bodega_"},
  /* v113: la carpeta de OneDrive se busca (o se crea) junto a la de visitas la primera vez (root:null).
     v118: las tres están en «Check list de cumplimiento» y se llaman como en la app (Visitas a predios, Bodegas, Camionetas) */
  camionetas:{tipo:"camionetas",act:"clc",titulo:"Check list de camionetas",root:null,carpeta:"Camionetas",acomp:"Conductor(a)",acompPh:"Quien usa la camioneta",acompX:"Conductor",pdf:"Check list de camioneta · Acta de entrega de vehículo",archivo:"camioneta",excel:"Check_list_camioneta_",
    uni:"camioneta",unis:"camionetas",Unis:"Camionetas"},
  /* v151: casas de huéspedes, por predio; la carpeta se busca o se crea junto a la de visitas (como camionetas) */
  huespedes:{tipo:"huespedes",act:"clh",titulo:"Check list de casas de huéspedes",root:null,carpeta:"Casas de huéspedes",acomp:"Encargado(a) de la casa",acompPh:"Quien acompaña la revisión",acompX:"Encargado de la casa",pdf:"Check list de inspección · Casas de huéspedes",archivo:"casa_huespedes",excel:"Check_list_casa_huespedes_",
    uni:"predio",unis:"predios",Unis:"Predios",rev:"Responsable de inspección"}
};
["visitas","bodega"].forEach(t=>Object.assign(CLK[t],{uni:"predio",unis:"predios",Unis:"Predios"}));
const tipoDe=v=>v&&v.tipo==="bodega"?"bodega":v&&v.tipo==="camionetas"?"camionetas":v&&v.tipo==="huespedes"?"huespedes":"visitas";
/* v151: el check list al que pertenece cada área */
const tipoArea=a=>a==="bodega"?"bodega":a==="camioneta"?"camionetas":esAreaHu(a)?"huespedes":"visitas";
const enTipo=(tipo,area)=>tipoArea(area)===tipo;
let clTipo="visitas";const KC=()=>CLK[clTipo];
const areasDe=tipo=>AREAS.filter(a=>enTipo(tipo,a.id));
/* v198: predios con su propia lista de puntos en el check list de visitas, todos en una sola sección «Predio» (pedido de Benja,
   18-11-2026). San Francisco: todos los de Oficina y 3 de Sala de ordeña. Los demás predios y el catálogo no cambian. */
const AREA_UNICA={id:"unico",name:"Predio",blocks:[]};
const PRED_SOLO={"san francisco":{areas:["oficina"],claves:["cl-30","cl-31","cl-32"]}};
/* v250: predios sin alguna sección (Benja, 27-11-2026: «Tradicional no tiene casa de huéspedes»): esas áreas no aparecen en sus visitas */
const PRED_SIN={"tradicional":["casa"]};
const predSin=p=>PRED_SIN[String(p||"").trim().toLowerCase()]||null;
const PRED_SIN_C=new WeakMap();
function predSinItems(L,Z){let m=PRED_SIN_C.get(L);if(!m){m={};PRED_SIN_C.set(L,m)}const k=Z.join("|");return m[k]||(m[k]=L.filter(i=>!Z.includes(i.area)))}
const predSolo=p=>PRED_SOLO[String(p||"").trim().toLowerCase()]||null;
/* áreas para las pestañas, el informe y el Excel: las del catálogo más «Predio» */
const areasVis=tipo=>tipo==="visitas"?[AREA_UNICA].concat(areasDe(tipo)):areasDe(tipo);
const PRED_CACHE=new WeakMap();
function predItems(L,P){let o=PRED_CACHE.get(L);if(o)return o;
  const sel=L.filter(i=>P.areas.includes(i.area)||P.claves.includes(i.key));
  const fams=[],grs=[];sel.forEach(i=>{if(!fams.includes(i.fam))fams.push(i.fam);const g=i.fam+"|"+i.group;if(!grs.includes(g))grs.push(g)});
  o=sel.map((i,k)=>({i,k})).sort((a,b)=>(fams.indexOf(a.i.fam)-fams.indexOf(b.i.fam))||(grs.indexOf(a.i.fam+"|"+a.i.group)-grs.indexOf(b.i.fam+"|"+b.i.group))||(a.k-b.k))
    .map(x=>Object.assign({},x.i,{area:AREA_UNICA.id,areaName:AREA_UNICA.name,areaOrig:x.i.area}));
  PRED_CACHE.set(L,o);return o}
/* Cómo se nombra un ítem en listas: por área en el check list de visitas; por grupo en el de bodega (tiene una sola área) */
const etqIt=(it,tipo)=>(tipo||clTipo)!=="visitas"?it.group:it.areaName;
/* Secciones para resúmenes: las áreas, o los tipos de ítem cuando hay una sola área (bodega) */
function seccionesDe(tipo,items){const as=areasVis(tipo).filter(a=>items.some(i=>i.area===a.id));let S;
  if(as.length>1||as.some(a=>a===AREA_UNICA)){S=as.map(a=>({name:a.name,f:i=>i.area===a.id}));S.col="Área"}else{S=[...new Set(items.map(i=>i.fam))].map(f=>({name:f,f:i=>i.fam===f}));S.col="Tipo"}return S}
/* Ítems de una visita: su copia propia (desde la v46) o el catálogo vigente, más los ítems retirados que esa visita sí evaluó; solo los de su check list */
/* v116: los ítems del catálogo guardado en cada visita se arman una vez por visita (se usaban en cada tarjeta y predio) */
const ITEMS_CAT=new WeakMap();
function itemsDe(v){const L=itemsDe0(v),P=v&&tipoDe(v)==="visitas"&&predSolo(v.predio);if(P)return predItems(L,P);const Z=v&&tipoDe(v)==="visitas"&&predSin(v.predio);return Z?predSinItems(L,Z):L}
function itemsDe0(v){const t=tipoDe(v);if(v&&v.catalogo){let m=ITEMS_CAT.get(v.catalogo);if(!m){m={};ITEMS_CAT.set(v.catalogo,m)}return m[t]||(m[t]=v.catalogo.map(expandir).filter(i=>enTipo(t,i.area)))}return CL_ITEMS.filter(i=>enTipo(t,i.area)&&(!i.retirado||(v&&v.items&&v.items[i.key]&&v.items[i.key].e)))}
function itemDe(v,key){if(v&&tipoDe(v)==="visitas"&&(predSolo(v.predio)||predSin(v.predio)))return itemsDe(v).find(i=>i.key===key)||null; /* v250 */if(v&&v.catalogo){const r=v.catalogo.find(x=>x[0]===key);if(r)return expandir(r)}return CL_BYKEY[key]||null}
function catalogoUnion(vs,tipo,predio){const P=(tipo||"visitas")==="visitas"&&predSolo(predio);if(P)return predItems(catalogoUnion(vs,tipo),P).map(i=>Object.assign({},i));
  tipo=tipo||"visitas";const m={};CL_ITEMS.forEach(i=>{if(enTipo(tipo,i.area))m[i.key]=i});vs.forEach(v=>itemsDe(v).forEach(i=>{if(!m[i.key])m[i.key]=Object.assign({},i,{retirado:true})}));const Z=tipo==="visitas"&&predSin(predio);return Object.values(m).filter(i=>!Z||!Z.includes(i.area)).sort((a,b)=>(a.orden??999)-(b.orden??999))} /* v250 */
const CAT_HEAD=["Código","Área","Tipo","Grupo","Nº","Ítem","Referencia","Cómo verificar","Clave","Retirado","Orden"];
function catalogoAExcel(){const wb=XLSX.utils.book_new();const rows=[CAT_HEAD];
  CL_ITEMS.forEach(i=>rows.push([i.key,i.areaName,i.fam,i.group,i.n,i.txt,i.prot||"",i.evid||"",i.star?"Sí":"",i.retirado?"Sí":"",i.orden]));
  const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=[10,14,18,26,5,70,34,30,6,8,6].map(w=>({wch:w}));ws["!freeze"]={xSplit:0,ySplit:1};XLSX.utils.book_append_sheet(wb,ws,"Catalogo");
  const ay=XLSX.utils.aoa_to_sheet([["Cómo editar este catálogo"],[""],["Cada fila es un ítem del check list. Puedes cambiar el texto, la referencia, cómo verificar, el grupo, el área, la marca de ítem clave (Sí) y retirar un ítem (Sí en Retirado)."],["Para agregar un ítem, agrega una fila y deja Código en blanco: la app le asigna uno al leer el archivo. No cambies el Código de los ítems existentes, porque es lo que une cada ítem con su historial."],["Áreas válidas: "+AREAS.map(a=>a.name).join(", ")+". Tipos válidos: Control y gestión, Orden y aseo."],["La app toma los cambios en la siguiente sincronización. Cada visita guarda su propia copia del catálogo del día, así que los cambios no alteran visitas cerradas."]]);ay["!cols"]=[{wch:120}];XLSX.utils.book_append_sheet(wb,ay,"Instrucciones");
  return XLSX.write(wb,{bookType:"xlsx",type:"array"})}
function catalogoDesdeExcel(buf){const wb=XLSX.read(buf,{type:"array"});const ws=wb.Sheets["Catalogo"]||wb.Sheets[wb.SheetNames[0]];const rows=XLSX.utils.sheet_to_json(ws,{header:1,defval:""});
  const head=rows[0].map(x=>String(x).trim().toLowerCase());const col=n=>head.findIndex(h=>h.startsWith(n));
  const C={key:col("c"),area:col("área")>=0?col("área"):col("area"),fam:col("tipo"),group:col("grupo"),n:col("nº")>=0?col("nº"):col("n"),txt:col("ítem")>=0?col("ítem"):col("item"),prot:col("ref"),evid:col("cómo")>=0?col("cómo"):col("como"),star:col("clave"),ret:col("retirado"),orden:col("orden")};
  if(C.txt<0||C.area<0)throw new Error("El archivo del catálogo no tiene las columnas esperadas.");
  const out=[];const usados=new Set();
  rows.slice(1).forEach((r,i)=>{const txt=String(r[C.txt]||"").trim();if(!txt)return;
    const areaName=String(r[C.area]||"").trim();const ar=AREAS.find(a=>a.name.toLowerCase()===areaName.toLowerCase()||a.id===areaName.toLowerCase());if(!ar)return;
    const fam=String(r[C.fam]||"").trim();const esOA=/orden/i.test(fam);const sheet=esOA?"oa-"+OA_CODE[ar.id]:hojaCG(ar.id);
    let key=String(r[C.key]||"").trim();let n=parseInt(r[C.n]);
    if(!n||isNaN(n)){n=1;while(usados.has(sheet+"-"+n)||out.some(x=>x.sheet===sheet&&x.n===n))n++}
    if(!key){key=sheet+"-"+n;let k=2;while(usados.has(key)){key=sheet+"-"+n+"-"+(k++)}}
    if(usados.has(key))return;usados.add(key);
    out.push({key,area:ar.id,sheet,fam:fam||(esOA?"Orden y aseo":"Control y gestión"),group:String(r[C.group]||"").trim()||"General",n,txt,prot:String(r[C.prot]||"").trim(),evid:String(r[C.evid]||"").trim(),star:/^s/i.test(String(r[C.star]||"")),retirado:/^s/i.test(String(r[C.ret]||"")),orden:C.orden>=0&&r[C.orden]!==""?+r[C.orden]:i})});
  if(!out.length)throw new Error("El catálogo está vacío.");return out}
const CAT_PATH=["_config"],CAT_FILE="Catalogo_check_list.xlsx";
async function cargarCatalogo(){
  if(!DB||navigator.onLine===false)return false;
  if(!permVe("cl"))return false; /* v215: sin acceso a Check list, no se pide */
  let meta=null;try{meta=await odPedir("/od/mod/info",{mod:"cl",tipo:"visitas",ruta:CAT_PATH,nombre:CAT_FILE})}catch(e){if(e.code!=="not_found")throw e} /* v215 */
  if(!meta){if(esAdmin()){await guardarCatalogo(false);return true}return false}
  if(meta.eTag===CAT_ETAG){if(CAT_AGREGADO&&esAdmin()){CAT_AGREGADO=false;await guardarCatalogo(false)}return false}
  const r=await odArchivoMod(meta.id);const buf=await r.arrayBuffer(); /* v215 */
  const lista=catalogoDesdeExcel(buf);CAT_AGREGADO=false;catalogoSet(lista);CAT_ETAG=meta.eTag;CAT_ORIGEN="onedrive";
  if(CAT_AGREGADO&&esAdmin()){CAT_AGREGADO=false;await guardarCatalogo(false);return true}
  try{localStorage.setItem(CATK,JSON.stringify({etag:CAT_ETAG,items:CL_ITEMS.map(i=>({key:i.key,area:i.area,sheet:i.sheet,fam:i.fam,group:i.group,n:i.n,txt:i.txt,prot:i.prot,evid:i.evid,star:i.star,retirado:i.retirado,orden:i.orden}))}))}catch(e){}
  return true}
async function guardarCatalogo(manual){
  if(!esAdmin()){toast("Solo el administrador puede modificar el catálogo.");return false}
  if(!DB||navigator.onLine===false){toast("Sin señal: el catálogo se guarda en OneDrive cuando haya conexión.");CAT_PEND=true;return false}
  try{const buf=catalogoAExcel();const r=await clSubir(CAT_PATH,CAT_FILE,new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");CAT_ETAG=r.eTag||"";CAT_ORIGEN="onedrive";CAT_PEND=false;
    try{localStorage.setItem(CATK,JSON.stringify({etag:CAT_ETAG,items:CL_ITEMS.map(i=>({key:i.key,area:i.area,sheet:i.sheet,fam:i.fam,group:i.group,n:i.n,txt:i.txt,prot:i.prot,evid:i.evid,star:i.star,retirado:i.retirado,orden:i.orden}))}))}catch(e){}
    if(manual)toast("Catálogo guardado en OneDrive.");return true}
  catch(e){console.error(e);if(excelBloqueado(e))toast("El archivo del catálogo está abierto en Excel por alguien. Ciérralo y vuelve a guardar.");else toast("No se pudo guardar el catálogo: "+errMsg(e));CAT_PEND=true;return false}
}
let CAT_PEND=false;
function itemConHistorial(key){return Object.values(VIS).some(v=>v.items&&v.items[key]&&v.items[key].e)}
const CL_LABEL={C:"Cumple",P:"Parcial",N:"No cumple",NA:"N/A"};
/* v151: en casas de huéspedes las respuestas eran Sí / No / N/A (se guardan como C / N / NA).
   v164: Cumple / Parcial / No cumple / N/A, como el resto (lo guardado no cambia: «Sí» se ve como Cumple y «No» como No cumple) */
const lblE=(e,it)=>CL_LABEL[e];
const lblT=(e,t)=>CL_LABEL[e];
/* resultado de la inspección: lo propone la app y quien revisa lo puede cambiar */
const CH_RES={conf:"Conforme",obs:"Conforme con observaciones",no:"No conforme / requiere medidas inmediatas"};
const chItems=v=>itemsDe(v).filter(i=>i.sheet==="ch"); /* v152: en visitas, solo la sección Casa de huéspedes */
const chEval=v=>chItems(v).some(i=>{const e=((v.items||{})[i.key]||{}).e;return e&&e!=="NA"}); /* se revisó la casa */
const chResProp=v=>chItems(v).some(i=>esHallazgo(((v.items||{})[i.key]||{}).e))?"obs":"conf"; /* v164: Parcial o No cumple */
const chRes=v=>CH_RES[v.resultado]?v.resultado:chResProp(v);
const SCORE={C:1,P:.5,N:0};


/* ============================================================
   MÓDULO: Check list de visitas (Control y Gestión)
   Visitas ilimitadas por predio, hallazgos con seguimiento entre visitas,
   fotos y Excel/PDF en OneDrive.
   ============================================================ */
const CL={root:"01RAJ2KQCX5EEP6HGCTBA2KO2DSGC4F7LS",datos:"_datos"}; /* carpeta "Check list de visitas" en Apps de terreno */
/* v138 (B-15): el administrador lo dice el servidor (rolesSrv, index.html); el código público ya no trae su correo */
const esAdmin=()=>!!(ME&&ME.correo&&rolesSrv().admin);
const RESP=["Administrador del campo","RR.HH.","Prevención de Riesgos","Finanzas","Control y Gestión"];
const respDe=t=>t==="bodega"?["Encargado de bodega"].concat(RESP):RESP;
const codigo=it=>(it.sheet==="cl"?"CG-":it.sheet==="cm"?"CM-":it.sheet==="ch"?"CH-":"OA-")+String(it.n).padStart(2,"0");
let VIS={},clv=null,clPredio=null,clArea="oficina",clFiltro="all";
const esHallazgo=e=>e==="P"||e==="N";
/* v112: ítems con patentes (estado de las camionetas): se marcan las que tienen problemas; van en la observación del PDF,
   del Excel y de los hallazgos como «Patentes: …» */
const CL_PAT=["cl-cam9"];
const clObs=r=>[r&&r.pat&&r.pat.length?"Patentes: "+r.pat.join(", "):"",String(r&&r.obs||"").trim()].filter(Boolean).join(". ");
const normPat=x=>String(x||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
/* patentes con acta de entrega de vehículo vigente (sin devolución cerrada) en el predio */
function patentesPredio(pre){try{return [...new Set(Object.values(ACTAS).filter(a=>a.tipo==="vehiculo"&&a.mov!=="devolucion"&&!a.anulada&&predioDe(a)===pre&&!(a.devolucionId&&ACTAS[a.devolucionId]&&ACTAS[a.devolucionId].estado==="cerrada")).map(a=>normPat((a.veh||{}).patente)).filter(Boolean))].sort()}catch(e){return[]}}
function clPatHTML(v,it,r,ro){const L=patentesPredio(v.predio),sel=r.pat||[],T=[...new Set(L.concat(sel))];
  return `<div class="f clpat" style="margin:8px 0 14px"><label>Camionetas con problemas (patente)</label><div class="filt" style="margin:4px 0 0">${T.map(p=>`<button type="button" class="fb" data-a="clPat" data-k="${esc(it.key)}" data-v="${esc(p)}" aria-pressed="${sel.includes(p)}" ${ro?"disabled":""}>${esc(p)}</button>`).join("")}${ro?"":`<button type="button" class="fb" data-a="clPatOtra" data-k="${esc(it.key)}">+ Otra</button>`}</div>${T.length?"":`<span class="hint">No hay actas de vehículo de este predio en la app; agrega la patente con «+ Otra».</span>`}</div>`}

/* ---------- v113: camionetas (patentes) desde las actas de entrega de vehículo ---------- */
/* acta de entrega más reciente de una patente (no anulada) */
function actaPatente(p){try{const L=Object.values(ACTAS).filter(a=>a.tipo==="vehiculo"&&a.mov!=="devolucion"&&!a.anulada&&normPat((a.veh||{}).patente)===p);
  L.sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));return L[0]||null}catch(e){return null}}
/* camionetas del check list: las que tienen acta de entrega sin devolución cerrada, más las que ya tienen revisiones */
function patentesCL(){const s=new Set();try{Object.values(ACTAS).forEach(a=>{if(a.tipo==="vehiculo"&&a.mov!=="devolucion"&&!a.anulada&&!(a.devolucionId&&ACTAS[a.devolucionId]&&ACTAS[a.devolucionId].estado==="cerrada")){const p=normPat((a.veh||{}).patente);if(p)s.add(p)}})}catch(e){}
  Object.values(VIS).forEach(v=>{if(v&&!v.anulada&&v.tipo==="camionetas"&&v.predio)s.add(v.predio)});return [...s].sort()}
/* v124: el check list de bodega suma bodegas que no son predios (Corte Alto, pedido por Benja el 27-10-2026) */
const BODEGAS_EXTRA=["Corte Alto"];
const unidadesCL=tipo=>{const t=tipo||clTipo;if(t==="camionetas")return patentesCL();const L=prediosCL(t);
  return t==="bodega"?L.concat(BODEGAS_EXTRA.filter(b=>!L.includes(b))).sort((a,b)=>a.localeCompare(b,"es")):L};
const cmDesc=p=>{const a=actaPatente(p);if(!a)return"Sin acta de entrega en la app";const ve=a.veh||{};return [[ve.marca,ve.modelo,ve.anio].filter(Boolean).join(" "),predioDe(a),a.conductor].filter(Boolean).join(" · ")};
const kmNum=x=>+String(x||"").replace(/[^0-9]/g,"")||0;
/* kilometraje: lo recorrido desde la entrega y la próxima mantención de los 10.000 km (±500) */
function cmKmInfo(v){const a=actaPatente(v.predio),ke=a?kmNum((a.veh||{}).km):0,k=kmNum(v.km);if(!k)return null;
  const m=Math.ceil(k/10000)*10000,falta=m-k,pasado=k%10000,toca=pasado>0&&pasado<=500?Math.floor(k/10000)*10000:0;
  return {k,ke,rec:ke&&k>=ke?k-ke:null,menor:ke&&k<ke,prox:m===k?m+10000:m,falta:m===k?10000:falta,toca}}
function cmKmTxt(i){if(!i)return"";return [i.menor?"El km es menor que el del acta de entrega":i.rec!=null?`Recorrido desde la entrega: ${i.rec.toLocaleString("es-CL")} km`:"",
  i.toca?`Le toca la mantención de los ${i.toca.toLocaleString("es-CL")} km (±500)`:`Próxima mantención: ${i.prox.toLocaleString("es-CL")} km (faltan ${i.falta.toLocaleString("es-CL")} km)`].filter(Boolean).join(" · ")}
/* lo que dice el acta de entrega de un ítem cm-acc-<k> o cm-doc-<k>: "si", "no" o "" */
function cmEntrega(v,key){const m=/^cm-(acc|doc)-(.+)$/.exec(key);if(!m)return null;const a=actaPatente(v.predio);if(!a)return null;return ((m[1]==="acc"?a.acc:a.docs)||{})[m[2]]||""}

/* ---------- Datos ---------- */
function visitasDe(predio,tipo){tipo=tipo||clTipo;return Object.values(VIS).filter(v=>v.predio===predio&&tipoDe(v)===tipo).sort((a,b)=>(a.n-b.n)||String(a.fecha).localeCompare(String(b.fecha)))}
const validas=(predio,tipo)=>visitasDe(predio,tipo).filter(v=>!v.anulada);
function visitaAbierta(predio,tipo){return validas(predio,tipo).find(v=>v.estado!=="cerrada")||null}
function visitaAnterior(v){const L=validas(v.predio,tipoDe(v)).filter(x=>x.estado==="cerrada"&&x.id!==v.id&&(x.n<v.n));return L[L.length-1]||null}
function puntaje(v,filtro){
  let s=0,n=0,rev=0;itemsDe(v).forEach(it=>{if(filtro&&!filtro(it))return;const r=v.items&&v.items[it.key];if(!r||!r.e)return;rev++;if(r.e==="NA")return;s+=SCORE[r.e];n++});
  return{pct:n?Math.round(s/n*100):null,n,rev,s};
}
/* Hallazgos derivados del historial de visitas cerradas: un ítem está abierto si su última evaluación fue Parcial o No cumple */
function hallazgos(predio,tipo){
  const mk=predio+"|"+(tipo||clTipo);if(RENDER_MEMO&&RENDER_MEMO.has(mk))return RENDER_MEMO.get(mk);const out=hallazgos0(predio,tipo);if(RENDER_MEMO)RENDER_MEMO.set(mk,out);return out}
function hallazgos0(predio,tipo){
  const vs=validas(predio,tipo).filter(v=>v.estado==="cerrada");const out={};
  vs.forEach(v=>itemsDe(v).forEach(it=>{const r=v.items&&v.items[it.key];if(!r||!r.e)return;
    const h=out[it.key]||(out[it.key]={key:it.key,it,estado:"ok",desde:null,visitas:0,ultima:null,plan:{},cerrado:null,hist:[]});h.it=it;
    h.hist.push({v:v.n,fecha:v.fecha,e:r.e,obs:clObs(r)});
    if(esHallazgo(r.e)){if(h.estado!=="abierto"){h.estado="abierto";h.desde={v:v.n,fecha:v.fecha};h.visitas=0;h.cerrado=null}h.visitas++;h.ultima={v:v.n,fecha:v.fecha,e:r.e,obs:clObs(r)};h.plan={acc:r.acc||"",resp:r.resp||"",plazo:r.plazo||""}}
    else if(h.estado==="abierto"&&r.e==="C"){h.estado="cerrado";h.cerrado={v:v.n,fecha:v.fecha,e:r.e}} /* v136 (M-08): solo «Cumple» cierra; «N/A» no */
  }));
  /* v308: un punto retirado del catálogo no aparece en las visitas nuevas, así que su hallazgo no se podría cerrar: deja de contar como abierto */
  Object.values(out).forEach(h=>{const c=CL_BYKEY[h.key];if(h.estado==="abierto"&&c&&c.retirado)h.estado="retirado"});
  return out;
}
const hzRetTxt=H=>{const n=H.filter(h=>h.estado==="retirado").length;return n?` ${n===1?"Hay 1 de un punto que ya no está en el check list: no se cuenta.":`Hay ${n} de puntos que ya no están en el check list: no se cuentan.`}`:""}; /* v308 */
const abiertos=(predio,tipo)=>Object.values(hallazgos(predio,tipo)).filter(h=>h.estado==="abierto");
function nuevaVisita(predio,tipo){tipo=tipo||clTipo;
  const vs=visitasDe(predio,tipo),n=(vs.length?Math.max(...vs.map(v=>v.n||0)):0)+1;
  const v={id:uid(),_col:"visitas",predio,n,fecha:today(),revisor:ME?ME.nombre:"",estado:"abierta",items:{},catalogo:catalogoActivo().filter(i=>enTipo(tipo,i.area)).map(compactar),creadoPor:yo(),creado:new Date().toISOString(),actualizado:new Date().toISOString()};if(tipo==="bodega")v.tipo="bodega";
  if(tipo==="huespedes")v.tipo="huespedes";
  /* v152: si en la visita anterior el predio no tenía casa de huéspedes (todo en N/A), la sección viene en N/A */
  if(tipo==="visitas"){const ant=validas(predio,"visitas").filter(x=>x.estado==="cerrada").pop(),Lc=v.catalogo.filter(r=>r[1]==="casa");
    if(ant&&Lc.length){const ev=chItems(ant).map(i=>((ant.items||{})[i.key]||{}).e).filter(Boolean);
      if(ev.length&&ev.every(e=>e==="NA")){Lc.forEach(r=>{v.items[r[0]]={e:"NA"}});v.sinCasa=true;v.sinCasaDe=ant.n}}}
  if(tipo==="camionetas"){v.tipo="camionetas";const a=actaPatente(predio);if(a){v.administrador=a.conductor||"";v.predioCampo=predioDe(a)||""}}
  /* el plan de acción de los hallazgos abiertos viene prellenado para no reescribirlo */
  Object.values(hallazgos(predio,tipo)).forEach(h=>{if(h.estado==="abierto")v.items[h.key]={acc:h.plan.acc,resp:h.plan.resp,plazo:h.plan.plazo}});
  return v;
}
/* ---------- Traspaso al Check list de bodega (v58) ----------
   Lo revisado de bodega dentro de una visita del check list general pasa a una visita del Check list de bodega
   con la misma fecha, revisor, respuestas, fotos y plan de acción. Una visita cerrada no se modifica; una en curso
   entrega sus respuestas de bodega. Solo se traspasa si hay algo revisado (no si todo quedó en N/A). */
const infoBod=r=>!!r&&((r.e&&r.e!=="NA")||!!(r.obs||"").trim()||(r.fotos||[]).length>0||!!(r.acc||"").trim());
function clavesBodega(v){const cat=v.catalogo?v.catalogo.map(expandir):CL_ITEMS;const ks=new Set(cat.filter(i=>i.area==="bodega").map(i=>i.key));
  Object.keys(v.items||{}).forEach(k=>{const it=CL_BYKEY[k];if(it&&it.area==="bodega")ks.add(k)});return [...ks].filter(k=>v.items&&v.items[k])}
/* v136 (M-12): dos visitas del mismo predio y tipo con el mismo número (abiertas en dos teléfonos sin señal): la abierta más
   nueva creada en este teléfono pasa al número siguiente. Las cerradas no se renumeran (su número está en el nombre de la carpeta). */
function clRenumerar(){
  if(!ME)return 0;let n=0;const G={};
  Object.values(VIS).forEach(v=>{if(!v||v.anulada||!v.predio)return;(G[v.predio+"|"+tipoDe(v)]=G[v.predio+"|"+tipoDe(v)]||[]).push(v)});
  for(const L of Object.values(G)){const porN={};L.forEach(v=>{(porN[v.n]=porN[v.n]||[]).push(v)});
    for(const D of Object.values(porN)){if(D.length<2)continue;
      D.sort((a,b)=>String(a.creado||"").localeCompare(String(b.creado||""))||String(a.id).localeCompare(String(b.id)));
      for(const v of D.slice(1)){if(v.estado==="cerrada"||!v.creadoPor||v.creadoPor.id!==ME.id||clv===v)continue;
        const antes=v.n;v.n=Math.max(...L.map(x=>+x.n||0))+1;v.actualizado=new Date().toISOString();saveVis(v);n++;
        toast(`La visita ${antes} a ${v.predio} ya existía en otro teléfono: la tuya pasó a ser la visita ${v.n}.`,6000)}}}
  return n}
function traspasarBodega(){
  if(!loaded)return 0;let n=0;try{clRenumerar()}catch(e){console.warn("renumerar",e)}
  /* v136 (M-13): solo visitas cerradas o creadas por quien usa la app (no se editan visitas abiertas de otras personas) */
  const fuentes=Object.values(VIS).filter(v=>tipoDe(v)==="visitas"&&(v.estado==="cerrada"||(ME&&v.creadoPor&&v.creadoPor.id===ME.id))&&!VIS["bod-"+v.id]&&!DELQ.has("visitas/bod-"+v.id)&&clavesBodega(v).some(k=>infoBod(v.items[k])))
    .sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha))||(a.n-b.n));
  for(const v of fuentes){
    const ks=clavesBodega(v),abierta=v.estado!=="cerrada";
    if(abierta&&clv&&clv.id===v.id)continue;
    if(abierta&&ks.some(k=>(v.items[k].fotos||[]).some(f=>!/^a:/.test(f))))continue; /* fotos todavía sin subir: se traspasa después */
    const copia=k=>JSON.parse(JSON.stringify(v.items[k]));
    const urls=k=>{const o={};(v.items[k].fotos||[]).forEach(f=>{if(v.fotoUrl&&v.fotoUrl[f])o[f]=v.fotoUrl[f]});return o};
    const ahora=new Date().toISOString();let b=abierta?visitaAbierta(v.predio,"bodega"):null;
    if(b){ks.forEach(k=>{if(!b.items[k]||!b.items[k].e)b.items[k]=copia(k);b.fotoUrl=Object.assign(b.fotoUrl||{},urls(k))});b.actualizado=ahora;saveVis(b)}
    else{const vb=visitasDe(v.predio,"bodega");
      b={id:"bod-"+v.id,_col:"visitas",tipo:"bodega",predio:v.predio,n:(vb.length?Math.max(...vb.map(x=>x.n||0)):0)+1,fecha:v.fecha,revisor:v.revisor||"",administrador:v.administrador||"",
        estado:abierta?"abierta":"cerrada",items:{},catalogo:v.catalogo?v.catalogo.filter(r=>r[1]==="bodega"):CL_ITEMS.filter(i=>i.area==="bodega"&&(!i.retirado||ks.includes(i.key))).map(compactar),
        traspaso:{visita:v.id,n:v.n,fecha:ahora},creado:v.creado||ahora,actualizado:ahora};
      const por=yo();if(por)b.traspaso.por=por;if(v.creadoPor)b.creadoPor=v.creadoPor;if(v.cerrada)b.cerrada=v.cerrada;if(v.cerradoPor)b.cerradoPor=v.cerradoPor;if(v.anulada)b.anulada=Object.assign({},v.anulada);
      ks.forEach(k=>{b.items[k]=copia(k);const u=urls(k);if(Object.keys(u).length)b.fotoUrl=Object.assign(b.fotoUrl||{},u)});
      saveVis(b)}
    if(abierta){ks.forEach(k=>delete v.items[k]);v.actualizado=ahora;saveVis(v)}
    n++}
  /* v162: visita reabierta y vuelta a cerrar: su copia en el check list de bodega toma lo de bodega (cuando las fotos ya se subieron) */
  for(const v of Object.values(VIS)){if(!v||!v.bodPend||v.estado!=="cerrada"||tipoDe(v)!=="visitas")continue;const b=VIS["bod-"+v.id];
    if(!b){delete v.bodPend;saveVis(v);continue}const ks=clavesBodega(v);if(ks.some(k=>(v.items[k].fotos||[]).some(f=>!/^a:/.test(f))))continue;
    ks.forEach(k=>{b.items[k]=JSON.parse(JSON.stringify(v.items[k]));(v.items[k].fotos||[]).forEach(f=>{if(v.fotoUrl&&v.fotoUrl[f])(b.fotoUrl=b.fotoUrl||{})[f]=v.fotoUrl[f]})});
    b.fecha=v.fecha;b.revisor=v.revisor||"";b.administrador=v.administrador||"";if(v.cerrada)b.cerrada=v.cerrada;if(v.cerradoPor)b.cerradoPor=v.cerradoPor;b.actualizado=new Date().toISOString();saveVis(b);
    delete v.bodPend;v.actualizado=b.actualizado;saveVis(v);n++;if(DB&&navigator.onLine!==false)setTimeout(()=>clXlsx(b.predio,false,"bodega").catch(()=>{}),3000)}
  if(n&&(view==="cl"||view==="clp"||view==="launch"))render();
  return n}
function saveVis(v,deb){
  v._col="visitas";VIS[v.id]=v;LOCAL[v.id]=v;status();clearTimeout(LT[v.id]);
  const run=()=>{delete LT[v.id];return localPut(v).then(ok=>{if(!ok&&STORE_OK!==false)toast("No queda espacio en el teléfono para guardar.");schedSync(1000);status()})};
  if(deb){LT[v.id]=setTimeout(run,250);return Promise.resolve()}
  return run();
}
function clTouch(){if(!clv)return;clv.actualizado=new Date().toISOString();if(ME)clv.modificadoPor=yo();saveVis(clv,true)}
const clRO=()=>!!clv&&(clv.estado==="cerrada"||!permAgregaT(tipoDe(clv))); /* v264: según el tipo */ /* v121: con «Solo ve», como cerrada */

/* ---------- v91: lista de predios con semáforo y orden a elección ----------
   - Cada predio muestra el % de su última visita cerrada en un anillo de color: verde 90 % o más, ámbar 80 a 89 %,
     rojo bajo 80 %. Al lado: plazos vencidos, plazos que vencen en los próximos 7 días y hallazgos abiertos.
   - Arriba, un resumen: acciones con plazo vencido, hallazgos abiertos y predios sin visita.
   - Se ordena por urgencia, por fecha de visita o por campo (A-Z). Cada teléfono recuerda el último orden elegido.
   - La lista tiene siempre una fila por predio: las visitas nuevas se acumulan dentro de cada predio, no aquí.
     Los predios sin visita van juntos en un solo recuadro (en urgencia y fecha) para no alargar la lista. */
const CL_ORD_K="actas-cl-orden";
const CL_ORDENES=[["urg","Urgencia"],["fecha","Fecha de visita"],["campo","Campo"]];
function clOrden(){try{const o=localStorage.getItem(CL_ORD_K);if(CL_ORDENES.some(x=>x[0]===o))return o}catch(e){}return"urg"}
function clOrdenSet(o){if(!CL_ORDENES.some(x=>x[0]===o))return;try{localStorage.setItem(CL_ORD_K,o)}catch(e){}}
const semColor=p=>p===null||p===undefined?"n":p>=90?"v":p>=80?"a":"r";
const SEM_INK={v:"var(--sm-v)",a:"var(--sm-a-ink)",r:"var(--sm-r)",n:"var(--muted)"};
function semAnillo(p){const c=semColor(p),C=119.4;
  return `<svg class="smr ${c}" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><circle cx="24" cy="24" r="19" class="bg"/>${c==="n"?"":`<circle cx="24" cy="24" r="19" class="fg" stroke-dasharray="${esc(C)}" stroke-dashoffset="${(C*(1-p/100)).toFixed(1)}" transform="rotate(-90 24 24)"/>`}<text x="24" y="28.5" text-anchor="middle"${p===100?' class="cien"':""}>${c==="n"?"–":p+"%"}</text></svg>`}
function sumarDias(iso,n){const d=new Date(iso+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function haceDias(f){if(!f)return"";const d=Math.round((new Date(today()+"T12:00:00Z")-new Date(String(f).slice(0,10)+"T12:00:00Z"))/864e5);
  return d<=0?"hoy":d===1?"ayer":`hace ${d} días`}
function semInfo(p){
  const vs=validas(p),ab=visitaAbierta(p),cer=vs.filter(v=>v.estado==="cerrada"),ult=cer[cer.length-1]||null;
  const H=abiertos(p),hoy=today(),lim=sumarDias(hoy,7),pz=h=>h.plan&&h.plan.plazo||"";
  const fechas=vs.map(v=>v.fecha).filter(Boolean).sort();
  return {p,ab,ult,pct:ult?puntaje(ult).pct:null,ha:H.length,
    venc:H.filter(h=>pz(h)&&pz(h)<hoy).length,prox:H.filter(h=>pz(h)&&pz(h)>=hoy&&pz(h)<=lim).length,
    fecha:fechas[fechas.length-1]||null,sin:!vs.length}
}
function semOrdenar(L,o){
  const nom=(a,b)=>a.p.localeCompare(b.p,"es");
  if(o==="campo")return{lista:L.slice().sort(nom),sin:[]};
  const con=L.filter(x=>!x.sin),sin=L.filter(x=>x.sin).sort(nom);
  if(o==="fecha")con.sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha))||nom(a,b));
  else con.sort((a,b)=>(b.venc-a.venc)||(b.prox-a.prox)||((a.pct===null?101:a.pct)-(b.pct===null?101:b.pct))||nom(a,b));
  return{lista:con,sin};
}
const SEM_CHEV=`<svg class="smv" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>`;
function semFila(x){
  const ch=[];
  if(x.ab)ch.push(`<span class="smc cur">Visita ${esc(x.ab.n)} en curso</span>`);
  if(x.venc)ch.push(`<span class="smc rr">${x.venc} ${x.venc===1?"vencido":"vencidos"}</span>`);
  if(x.prox)ch.push(`<span class="smc aa">${x.prox} ${x.prox===1?"vence":"vencen"} esta semana</span>`);
  if(x.ult)ch.push(x.ha?`<span class="smc nn">${x.ha} ${x.ha===1?"hallazgo abierto":"hallazgos abiertos"}</span>`:`<span class="smc vv">Sin hallazgos</span>`);
  const sub=x.ult?`Visita ${esc(x.ult.n)} · ${fmtD(x.ult.fecha)} · ${haceDias(x.ult.fecha)}`:x.ab?`Primera visita${x.ab.revisor?` · ${esc(x.ab.revisor)}`:""}`:"Todavía no se ha visitado";
  return `<button class="smrow" data-a="clPredio" data-p="${esc(x.p)}">${semAnillo(x.pct)}<span class="smt"><b>${esc(x.p)}</b>${clTipo==="camionetas"?`<span class="sms">${esc(cmDesc(x.p))}</span>`:""}<span class="sms">${sub}</span>${ch.length?`<span class="smch">${ch.join("")}</span>`:""}</span>${SEM_CHEV}</button>`;
}
function semListaHTML(){
  const info=unidadesCL().map(semInfo),o=clOrden(),{lista,sin}=semOrdenar(info,o); /* v105: más los predios antiguos con visitas; v113: patentes en camionetas */
  const tv=info.reduce((n,x)=>n+x.venc,0),th=info.reduce((n,x)=>n+x.ha,0),ts=info.filter(x=>x.sin).length;
  return `<div class="smres"><div${tv?' class="rr"':""}><b>${tv}</b><span>${tv===1?"acción con plazo vencido":"acciones con plazo vencido"}</span></div><div><b>${th}</b><span>${th===1?"hallazgo abierto":"hallazgos abiertos"}</span></div><div><b>${ts}</b><span>${ts===1?KC().uni+" sin visita":KC().unis+" sin visita"}</span></div></div>
    <div class="smol" id="smol">Ordenar por</div>
    <div class="smord" role="group" aria-labelledby="smol">${CL_ORDENES.map(([k,t])=>`<button data-a="clOrden" data-o="${esc(k)}" aria-pressed="${k===o}">${t}</button>`).join("")}</div>
    <div class="smley"><span><i class="v"></i>90 % o más</span><span><i class="a"></i>80 a 89 %</span><span><i class="r"></i>menos de 80 %</span></div>
    <div class="list smlist">${lista.map(semFila).join("")}</div>${sin.length?`<div class="smsep">Sin visita <b>${sin.length}</b></div><div class="smsin">${sin.map(x=>`<button class="smsc" data-a="clPredio" data-p="${esc(x.p)}">${esc(x.p)}</button>`).join("")}</div>`:""}`;
}

/* ---------- Pantalla: predios ---------- */
/* v113: «Check list de cumplimiento»: un solo módulo con los tres check list (pedido por Benja el 19-10-2026) */
const CL_HUB=[["visitas","cl","Visitas a predios","Control y Gestión, con la casa de huéspedes"],
  ["bodega","clb","Bodegas","Orden, aseo y seguridad de cada bodega"],
  ["camionetas","clc","Camionetas","Revisión con los puntos del acta de entrega"],
  ["huespedes","clh","Casas de huéspedes","Inspección de la casa de cada predio"]];
/* resumen de un check list (t) o de todos (null): visitas, en curso y hallazgos abiertos */
/* v152: casas de huéspedes ahora es una sección de Visitas a predios; la opción aparte solo sigue si ya hay revisiones de ese tipo */
/* v176: nombre de cada lista, igual al de su acceso («Visitas a predios», «Bodegas», «Camionetas») */
const clNom=t=>(CL_HUB.find(x=>x[0]===t)||[])[2]||CLK[t].titulo;
const clHubVer=()=>CL_HUB.filter(x=>(x[0]!=="huespedes"||Object.values(VIS).some(v=>v&&tipoDe(v)==="huespedes"))&&permVeT(x[0])); /* v264: solo los tipos que ve */
function clHubCnt(t){const T=t?[t]:clHubVer().map(x=>x[0]);const vs=Object.values(VIS).filter(v=>!v.anulada&&T.includes(tipoDe(v)));const ab=vs.filter(v=>v.estado!=="cerrada").length;
  const ha=T.reduce((n,x)=>n+unidadesCL(x).reduce((m,p)=>m+abiertos(p,x).length,0),0);
  return vs.length?`${vs.length} ${vs.length===1?"visita":"visitas"}${ab?` · ${ab} en curso`:""}${ha?` · ${ha} ${ha===1?"hallazgo":"hallazgos"}`:""}`:t?"Sin visitas todavía":"Abrir"}
function renderCLHub(){
  return band("Check list")+`<main class="wrap"><div class="pendslot">${slotHTML()}</div>
    <h1>Check list de cumplimiento</h1>
    <p class="lead">Elige qué vas a revisar.</p>
    <div class="start" style="grid-template-columns:1fr">
      ${clHubVer().map(([t,a,nom,desc],i)=>`<button class="big ${i===1?"dev":"ent"}" data-a="${esc(a)}"><strong>${nom}</strong><span>${desc}</span><span><b>${clHubCnt(t)}</b></span></button>`).join("")}
    </div>
    ${(t=>t?rkEntrada(t):"")(clHubVer().map(x=>x[0])[0])} <!-- v264: el ranking del primer tipo que ve -->
    ${typeof latAncho==="function"&&latAncho()?clHubPanelHTML():""}
  </main>`;
}
/* v279: en el computador, «En curso» (visitas sin cerrar, con su avance) y «Lo último» (las últimas cerradas, con su puntaje) */
function clHubPanelHTML(){try{
  const TV=["visitas","huespedes","bodega","camionetas"].filter(t=>permVeT(t)),f=v=>String(v.actualizado||v.fecha||""),fc=v=>String(v.cerrada||v.fecha||"");
  const L=Object.values(VIS).filter(v=>v&&!v.anulada&&CLK[tipoDe(v)]&&TV.includes(tipoDe(v)));
  const cur=L.filter(v=>v.estado!=="cerrada").sort((a,b)=>f(b).localeCompare(f(a))),ult=L.filter(v=>v.estado==="cerrada").sort((a,b)=>fc(b).localeCompare(fc(a))).slice(0,HUB_MAX);
  const fila=v=>{const sc=puntaje(v),T=itemsDe(v).length,pct=T?Math.round(sc.rev/T*100):0;
    return `<button class="lx-cont" data-a="clAbrir" data-id="${esc(v.id)}">${anillo(pct)}<span class="lx-ctx"><span class="lx-ct">Visita ${esc(v.n)} · ${esc(v.predio)}</span><span class="lx-cw">${esc([CLK[tipoDe(v)].titulo,fmtD(v.fecha),v.revisor].filter(Boolean).join(" · "))}</span><span class="lx-cn">${sc.rev} de ${T} ítems revisados</span></span>${ICO.arrow}</button>`};
  return `<div class="hubpan">
    <section class="lx-sec lx-hoy" aria-label="En curso"><h2 class="lx-h2">En curso<span class="cnt">${cur.length}</span></h2>${cur.length?`<div class="lx-conts">${cur.slice(0,HUB_MAX).map(fila).join("")}</div>${cur.length>HUB_MAX?`<p class="note hubmas">Y ${cur.length-HUB_MAX} más, en cada tipo de check list.</p>`:""}`:`<p class="hubvacio">No hay visitas sin cerrar.</p>`}</section>
    <section class="ini-ult" aria-label="Lo último"><h2 class="lx-h2">Lo último</h2>${ult.length?`<div class="ini-ultl">${ult.map(disItVis).join("")}</div>`:`<p class="hubvacio">Todavía no hay visitas cerradas.</p>`}</section>
  </div>`}catch(e){console.warn("check list, en curso",e);return ""}}
function renderCL(){
  if(!permVeT(clTipo)){const h=clHubVer()[0];if(h)clTipo=h[0]} /* v264: un tipo que no ve no se muestra */
  const K=KC(),nAct=catalogoActivo().filter(i=>enTipo(clTipo,i.area)).length,nTot=CL_ITEMS.filter(i=>enTipo(clTipo,i.area)).length;
  return `${band(clNom(K.tipo),"clHub","Check list")}
  <main class="wrap"><div class="pendslot">${slotHTML()}</div>
    <h1>${clNom(K.tipo)}</h1>
    ${rkEntrada(K.tipo,true)}
    ${semListaHTML()}
    <p class="note">${clTipo==="bodega"?`Orden, aseo y seguridad de la bodega de cada predio: ${nAct} ítems.`:clTipo==="camionetas"?`Revisión de cada camioneta con los puntos del acta de entrega: ${nAct} ítems. Aparecen las camionetas con acta de entrega en la app.`:clTipo==="huespedes"?`Inspección de la casa de huéspedes de cada predio: ${nAct} puntos con Cumple, Parcial, No cumple o N/A.`:`Control y Gestión: ${nAct} ítems por predio.`}</p>
    ${clTipo==="camionetas"?`<div class="btns"><button class="btn" data-a="clcOtra">+ Camioneta sin acta en la app</button></div>`:""}
    ${esAdmin()?`<p class="note">Catálogo: ${nAct} ítems activos${nTot-nAct?` y ${nTot-nAct} retirados`:""} · <button class="lnk" data-a="clCat">Editar catálogo</button></p>`:""}
  </main>`;
}

/* ---------- v205: ranking de cumplimiento (pedido de Benja, 19-11-2026) ----------
   «Una sección donde se pueda ver el ranking desde que empezaron los check list: todas las visitas con sus porcentajes y un
   ponderado a la fecha, un puntaje al total a la fecha… que se pueda extraer un informe».
   Puntaje a la fecha de cada predio (o bodega o camioneta): todos los puntos revisados en sus visitas cerradas del período,
   con el mismo valor que el porcentaje de una visita (Cumple 1, Parcial 0,5, No cumple 0; N/A no cuenta). Es un promedio
   ponderado: cada punto pesa lo mismo, así una visita con más puntos revisados pesa más que una con pocos.
   Pantalla «clrk» (desde el inicio del Check list y desde cada lista), informe PDF y Excel. Las visitas anuladas y las que
   siguen en curso no cuentan. */
let rkTipo="visitas",rkPer="todo",rkVolver="clHub",clPVolver=null,rkMD="",rkMH="";
/* v316 (Benja, 30-12-2026): Lechería y Crianza por separado. Crianza son estos cuatro predios; los demás son Lechería. */
const RK_GRUPOS=[["lecheria","Lechería"],["crianza","Crianza"]],RK_CRIANZA=["cadenasso crianza","san miguel","coipomo","san francisco"];
/* predios sin bodega propia: en Consolidado su nota sale solo de sus otras secciones */
const RK_SIN_BODEGA=[];
let rkGrupo="lecheria";
const rkGrupoDe=u=>RK_CRIANZA.includes(hzNorm(u))?"crianza":"lecheria",rkGrupoNom=g=>(RK_GRUPOS.find(x=>x[0]===g)||["",""])[1];
const rkVolNom=()=>{const k=Object.values(CLK).find(x=>x.act===rkVolver);return k?clNom(k.tipo):"Check list"};
const rkConGrupo=t=>t!=="camionetas",rkG=t=>rkConGrupo(t)?rkGrupo:""; /* las camionetas no son de un predio: sin separar */
/* período: [clave, texto largo, texto del botón]; «Meses» (pedido de Benja): de un mes a otro, elegidos en dos listas */
const RK_PER=[["todo","Desde el inicio","Todo"],["anio","Este año","Este año"],["90","Últimos 90 días","90 días"],["meses","Elegir meses","Meses"]];
const RK_MES=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
const rkMesTxt=k=>RK_MES[+k.slice(5,7)-1]+" "+k.slice(0,4);
/* meses que se pueden elegir: desde el de la primera visita cerrada de ese check list hasta el mes actual */
function rkMesesDisp(tipo){
  const f=Object.values(VIS).filter(v=>v&&!v.anulada&&v.estado==="cerrada"&&(tipo==="cons"?["visitas","bodega"].includes(tipoDe(v)):tipoDe(v)===tipo)&&/^\d{4}-\d\d/.test(String(v.fecha||""))).map(v=>String(v.fecha).slice(0,7)).sort();
  const b=today().slice(0,7);let a=f[0]&&f[0]<b?f[0]:b;const L=[];
  while(a<=b&&L.length<240){L.push(a);let y=+a.slice(0,4),m=+a.slice(5,7)+1;if(m>12){m=1;y++}a=`${y}-${String(m).padStart(2,"0")}`}
  return L}
/* rango de fechas del período (desde y hasta inclusive, AAAA-MM-DD; vacío = sin límite) */
function rkRango(per,tipo){
  if(per==="anio")return{desde:today().slice(0,4)+"-01-01",hasta:""};
  if(per==="90")return{desde:sumarDias(today(),-90),hasta:""};
  if(per==="meses"){const L=rkMesesDisp(tipo);let d=L.includes(rkMD)?rkMD:L[Math.max(0,L.length-3)],h=L.includes(rkMH)?rkMH:L[L.length-1];if(d>h){const t=d;d=h;h=t}
    return{desde:d+"-01",hasta:h+"-31",md:d,mh:h,L}}
  return{desde:"",hasta:""}}
const rkPerTxt=(per,R)=>{const g=R&&R.rg||{};return per==="anio"?`Año ${today().slice(0,4)}`:per==="90"?"Últimos 90 días":per==="meses"&&g.md?(g.md===g.mh?rkMesTxt(g.md):`De ${rkMesTxt(g.md)} a ${rkMesTxt(g.mh)}`):`Desde el inicio${R&&R.desde?` (${fmtD(R.desde)})`:""}`};
const rkNum=x=>x===null||x===undefined?"–":(Math.round(x*10)/10).toLocaleString("es-CL",{minimumFractionDigits:1,maximumFractionDigits:1});
/* v316: «Consolidado» junta Visitas a predios y Bodegas: solo para quien ve los dos */
const rkTipos=()=>{const T=clHubVer().map(x=>x[0]);return T.includes("visitas")&&T.includes("bodega")?["cons",...T]:T};
const RK_CORTO={cons:"Consolidado",visitas:"Predios",bodega:"Bodegas",camionetas:"Camionetas",huespedes:"Casas"};
const rkFc=f=>{const t=fmtD(f);return t.length===10?t.slice(0,6)+t.slice(8):t}; /* 19-11-26 */
const rkFcH=f=>`<span class="rknw">${esc(rkFc(f))}</span>`; /* en pantalla, sin cortar la fecha en el guion */
const RK_ICO=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v5.5a4 4 0 0 1-8 0V4z"/><path d="M8 6.5H5.2v1.2A3.3 3.3 0 0 0 8.4 11M16 6.5h2.8v1.2a3.3 3.3 0 0 1-3.2 3.3M12 13.5V17M9 20h6M10 17h4v3h-4z"/></svg>`;
function rkUnidad(u,tipo,rg){
  const vs=validas(u,tipo).filter(v=>{const f=String(v.fecha||"");return v.estado==="cerrada"&&(!rg.desde||f>=rg.desde)&&(!rg.hasta||f<=rg.hasta)});
  let s=0,n=0;const L=vs.map(v=>{const p=puntaje(v);s+=p.s;n+=p.n;return{id:v.id,n:v.n,fecha:v.fecha,revisor:v.revisor||"",pct:p.pct,s:p.s,nn:p.n}});
  const C=L.filter(x=>x.pct!==null),ult=C[C.length-1]||null,ant=C[C.length-2]||null,pri=C[0]||null;
  return{u,vis:L,s,n,acc:n?s/n*100:null,ult,ant,pri,dif:ult&&ant?ult.pct-ant.pct:null,mejora:ult&&pri&&C.length>1?ult.pct-pri.pct:null,
    mejor:C.length?Math.max(...C.map(x=>x.pct)):null,peor:C.length?Math.min(...C.map(x=>x.pct)):null,ha:abiertos(u,tipo).length};
}
function rkDatos(tipo,per,grupo){ /* v316: grupo («lecheria» o «crianza»); sin grupo, todos */
  if(tipo==="cons")return rkConsDatos(per,grupo);
  const rg=rkRango(per,tipo),U=new Set(unidadesCL(tipo));
  Object.values(VIS).forEach(v=>{if(v&&!v.anulada&&v.estado==="cerrada"&&tipoDe(v)===tipo&&v.predio)U.add(v.predio)});
  const all=[...U].filter(u=>!grupo||rkGrupoDe(u)===grupo).map(u=>rkUnidad(u,tipo,rg));
  const con=all.filter(x=>x.acc!==null).sort((a,b)=>(b.acc-a.acc)||((b.ult?b.ult.pct:0)-(a.ult?a.ult.pct:0))||a.u.localeCompare(b.u,"es"));
  let pos=0,prev=null;con.forEach((x,i)=>{const r=Math.round(x.acc*10);if(r!==prev){pos=i+1;prev=r}x.pos=pos});
  const sin=all.filter(x=>x.acc===null).map(x=>x.u).sort((a,b)=>a.localeCompare(b,"es"));
  const S=con.reduce((t,x)=>t+x.s,0),N=con.reduce((t,x)=>t+x.n,0),V=[].concat(...con.map(x=>x.vis.map(v=>Object.assign({u:x.u},v))));
  const M={};V.forEach(v=>{const k=String(v.fecha||"").slice(0,7);if(!/^\d{4}-\d\d$/.test(k))return;const m=M[k]||(M[k]={k,s:0,n:0,c:0});m.s+=v.s;m.n+=v.nn;m.c++});
  const meses=Object.values(M).sort((a,b)=>a.k.localeCompare(b.k)).map(m=>Object.assign(m,{pct:m.n?m.s/m.n*100:null}));
  const fechas=V.map(v=>v.fecha).filter(Boolean).sort();
  const mej=con.filter(x=>x.mejora!==null&&x.mejora>0).sort((a,b)=>b.mejora-a.mejora)[0]||null;
  return{tipo,per,rg,grupo:grupo||"",con,sin,gen:N?S/N*100:null,nv:V.length,V,meses,desde:fechas[0]||"",hasta:fechas[fechas.length-1]||"",mej,
    bajo:con.filter(x=>Math.round(x.acc)<80).length,sobre:con.filter(x=>Math.round(x.acc)>=90).length};
}
/* ---------- v316: «Consolidado»: Visitas a predios y Bodegas en una sola nota ----------
   La bodega cuenta como una sección más (idea de Benja, 30-12-2026). Nota = promedio de las secciones revisadas del predio, todas con el mismo
   peso; cada sección junta los puntos de todas sus visitas cerradas del período. Solo secciones con puntos en el check list de hoy («Predio
   general» ya no tiene). El ranking se arma cuando todos los predios del grupo tienen visita de predio y de bodega cerradas. */
const RK_SEC_CORTO={oficina:"Oficina",sala:"Ordeña",ternerera:"Ternerera",casa:"Casa",unico:"Predio",bodega:"Bodega"};
const rkSecNom=a=>a===AREA_UNICA.id?"Predio (San Francisco)":(AREA_NAME[a]||a); /* «Predio» es la lista propia de San Francisco (v198) */
function rkConsUnidad(u,rg){
  const P=rkUnidad(u,"visitas",rg),B=rkUnidad(u,"bodega",rg),act=new Set(catalogoActivo().map(i=>i.area)),M={};
  [[P,rkSec],[B,()=>"bodega"]].forEach(([x,f])=>x.vis.forEach(q=>{const v=VIS[q.id];itemsDe(v).forEach(it=>{const a=f(it),r=v.items&&v.items[it.key];if(!r||!r.e||r.e==="NA"||(a!==AREA_UNICA.id&&!act.has(a)))return;
    const m=M[a]||(M[a]={id:a,s:0,n:0});m.s+=SCORE[r.e];m.n++})}));
  const orden=AREAS.map(a=>a.id).filter(a=>a!=="bodega").concat([AREA_UNICA.id,"bodega"]),sec=Object.values(M).sort((a,b)=>orden.indexOf(a.id)-orden.indexOf(b.id)).map(m=>Object.assign(m,{nom:rkSecNom(m.id),corto:RK_SEC_CORTO[m.id]||rkSecNom(m.id),pct:m.s/m.n*100}));
  const sinBod=RK_SIN_BODEGA.includes(hzNorm(u)),falta=!P.n?"visita":!B.n&&!sinBod?"bodega":"";
  const ab=falta?visitaAbierta(u,falta==="visita"?"visitas":"bodega"):null;
  return{u,P,B,sec,sinBod,falta,enCurso:ab?{rev:puntaje(ab).rev,tot:itemsDe(ab).length}:null,acc:falta||!sec.length?null:sec.reduce((t,x)=>t+x.pct,0)/sec.length};
}
function rkConsDatos(per,grupo){
  const rg=rkRango(per,"cons"),U=new Set(unidadesCL("visitas"));Object.values(VIS).forEach(v=>{if(v&&!v.anulada&&v.estado==="cerrada"&&tipoDe(v)==="visitas"&&v.predio)U.add(v.predio)});
  const all=[...U].filter(u=>!grupo||rkGrupoDe(u)===grupo).map(u=>rkConsUnidad(u,rg));
  const con=all.filter(x=>x.acc!==null).sort((a,b)=>(b.acc-a.acc)||a.u.localeCompare(b.u,"es")),falt=all.filter(x=>x.acc===null).sort((a,b)=>(b.enCurso?1:0)-(a.enCurso?1:0)||a.u.localeCompare(b.u,"es"));
  let pos=0,prev=null;con.forEach((x,i)=>{const r=Math.round(x.acc*10);if(r!==prev){pos=i+1;prev=r}x.pos=pos});
  const listo=!!con.length&&!falt.length,SEC=[];
  all.forEach(x=>x.sec.forEach(q=>{let z=SEC.find(y=>y.id===q.id);if(!z)SEC.push(z={id:q.id,nom:q.nom,corto:q.corto,t:0,c:0});z.t+=q.pct;z.c++}));
  const orden=AREAS.map(a=>a.id).filter(a=>a!=="bodega").concat([AREA_UNICA.id,"bodega"]);SEC.sort((a,b)=>orden.indexOf(a.id)-orden.indexOf(b.id)).forEach(z=>z.pct=z.t/z.c);
  const F=[].concat(...all.map(x=>x.P.vis.concat(x.B.vis))).map(v=>v.fecha).filter(Boolean).sort(),dist=L=>new Set(L).size>1;
  return{tipo:"cons",per,rg,grupo:grupo||"",con,falt,sin:[],tot:all.length,listo,SEC,gen:con.length?con.reduce((t,x)=>t+x.acc,0)/con.length:null,
    disparejo:dist(con.map(x=>x.P.vis.length))||dist(con.filter(x=>!x.sinBod).map(x=>x.B.vis.length)),nP:all.reduce((t,x)=>t+x.P.vis.length,0),nB:all.reduce((t,x)=>t+x.B.vis.length,0),
    desde:F[0]||"",hasta:F[F.length-1]||"",sobre:con.filter(x=>Math.round(x.acc)>=90).length,bajo:con.filter(x=>Math.round(x.acc)<80).length,
    V:[].concat(...all.map(x=>x.P.vis.concat(x.B.vis).map(v=>Object.assign({u:x.u},v))))};
}
const rkLista=L=>L.length<2?L.join(""):L.slice(0,-1).join(", ")+" y "+L[L.length-1];
const rkConsVis=x=>`${x.P.vis.length} ${x.P.vis.length===1?"visita":"visitas"} de predio`+(x.sinBod?" · sin bodega propia":x.B.vis.length?` · ${x.B.vis.length} de bodega`:"");
const rkConsFalta=x=>x.enCurso?`${x.falta==="visita"?"Visita al predio":"Bodega"} en curso: ${x.enCurso.rev} de ${x.enCurso.tot} puntos`:x.falta==="visita"?"Falta la visita al predio":"Falta la bodega";
const rkSecChips=x=>`<span class="rkvs rksc">${x.sec.map(q=>`<span class="rkv ${semColor(Math.round(q.pct))}">${esc(q.corto)} <b>${Math.round(q.pct)}</b></span>`).join("")}</span>`;
function rkConsFila(x,listo){const c=x.acc===null?"n":semColor(Math.round(x.acc));
  return `<button class="rkrow rkcf${listo?"":" sinpos"}" data-a="clRkCons" data-p="${esc(x.u)}">${listo?`<span class="rkpos${x.pos<=3?" p"+x.pos:""}">${x.pos}</span>`:""}
    <span class="rkt"><b>${esc(x.u)}</b><span class="rks">${esc(x.enCurso?rkConsFalta(x):rkConsVis(x))}</span>${rkSecChips(x)}</span>
    <span class="rkp">${x.acc===null?dsEstado(x.enCurso?"En curso":x.falta==="visita"?"Falta visita":"Falta bodega",x.enCurso?"info":"av"):`<b class="${c}">${rkNum(x.acc)}<small> %</small></b>`}</span></button>`}
function rkConsHTML(R){
  if(!R.tot)return`<div class="empty">Todavía no hay visitas cerradas.</div>`;
  const G=rkGrupoNom(R.grupo),n=R.con.length;
  const hero=R.listo?`<div class="rkhero"><div class="rkg"><span class="rkgl">Nota de ${esc(G)}</span><b class="${semColor(Math.round(R.gen))}">${rkNum(R.gen)}<small> %</small></b>
      <span class="rkgs">Promedio de ${R.tot===1?"1 predio":`los ${R.tot} predios`} · ${R.nP} visitas de predio y ${R.nB} de bodega</span></div>
      <div class="smres rkres"><div><b class="v">${R.sobre}</b><span>con 90 % o más</span></div><div${R.bajo?' class="rr"':""}><b>${R.bajo}</b><span>bajo 80 %</span></div>${(z=>`<div><b class="${semColor(Math.round(z.pct))}">${Math.round(z.pct)}%</b><span>sección más baja: ${esc(z.corto)}</span></div>`)(R.SEC.slice().sort((a,b)=>a.pct-b.pct)[0])}</div></div>`
    :`<div class="rkhero"><div class="rkg"><span class="rkgl">Predios listos en ${esc(G)}</span><b>${n}<small> de ${R.tot}</small></b><span class="rkbar" aria-hidden="true"><i class="v" style="width:${(n/R.tot*100).toFixed(1)}%"></i></span>
      <span class="rkgs">El ranking se arma cuando los ${R.tot} tengan su visita de predio y su bodega cerradas. ${R.falt.length===1?"Falta":"Faltan"}: ${esc(rkLista(R.falt.map(x=>x.u).sort((a,b)=>a.localeCompare(b,"es"))))}.</span></div></div>`;
  const av=R.listo&&R.disparejo?dsAviso("No todos tienen la misma cantidad de visitas. Cada fila dice cuántas lleva.","info"):"";
  const ley=`<div class="smley"><span><i class="v"></i>90 % o más</span><span><i class="a"></i>80 a 89 %</span><span><i class="r"></i>menos de 80 %</span></div>`;
  return hero+av+(R.listo?`${rkPodio(R.con).replace(/data-a="clRkPredio"/g,'data-a="clRkCons"')}<h2 class="rkh">Ranking</h2>${ley}<div class="list rklist">${R.con.map(x=>rkConsFila(x,true)).join("")}</div>`
    :`${n?`<h2 class="rkh">Listos (${n})</h2>${ley}<div class="list rklist">${R.con.map(x=>rkConsFila(x,false)).join("")}</div>`:""}<h2 class="rkh">Por completar (${R.falt.length})</h2><div class="list rklist">${R.falt.map(x=>rkConsFila(x,false)).join("")}</div>`)+rkConsSecHTML(R);
}
/* secciones del grupo: promedio de los predios y, al tocar, los puntos que se revisan */
const rkConsAreas=R=>[].concat(rkAreas({tipo:"visitas",V:R.V.filter(x=>VIS[x.id]&&tipoDe(VIS[x.id])==="visitas")}),rkAreas({tipo:"bodega",V:R.V.filter(x=>VIS[x.id]&&tipoDe(VIS[x.id])==="bodega")})).map(a=>Object.assign(a,{z:R.SEC.find(z=>z.id===a.id)||null})).filter(a=>a.z);
function rkConsSecHTML(R){const A=rkConsAreas(R);if(!A.length)return"";
  return `<h2 class="rkh">Secciones de ${esc(rkGrupoNom(R.grupo))}</h2><p class="rksub">Promedio de los predios en cada sección. Toca una para ver sus puntos.</p>
    <div class="rkareas">${A.map(a=>{const p=Math.round(a.z.pct),c=semColor(p);let g0="";
      return `<details class="rkar"><summary><span class="rkat"><b>${esc(a.z.nom)}</b><span>${a.n} ${a.n===1?"punto":"puntos"} · ${a.z.c} ${a.z.c===1?"predio":"predios"}</span>
        <span class="rkbar" aria-hidden="true"><i class="${c}" style="width:${Math.max(2,p)}%"></i></span></span><span class="rkap ${c}">${p} %</span></summary>
        <div class="rkai">${a.items.map(it=>{const h=it.group!==g0?`${g0?"</ul>":""}<p class="rkag">${esc(it.group||"")}</p><ul>`:"";g0=it.group;return `${h}<li><span class="rkcod">${esc(codigo(it))}</span>${esc(it.txt)}</li>`}).join("")}</ul></div></details>`}).join("")}</div>`}
/* hoja de un predio: de dónde sale su nota */
function rkConsHoja(u){if(document.querySelector(".rkcm"))return;const R=rkDatos("cons",rkPer,rkGrupo),x=R.con.concat(R.falt).find(y=>y.u===u);if(!x)return;
  const m=document.createElement("div");m.className="modal rkcm";
  m.innerHTML=`<div class="sheet rkcs" role="dialog" aria-modal="true" aria-label="Nota de ${esc(u)}"><div class="jrs-cab"><div><h3>${esc(u)}</h3><p>${esc(rkGrupoNom(R.grupo))}${R.listo?` · ${x.pos}.º de ${R.tot}`:""} · ${esc(rkConsVis(x))}</p></div><button type="button" class="btn" data-m="cerrar">Cerrar</button></div>
    ${x.falta?dsAviso(rkConsFalta(x)+". Su nota sale cuando se cierre.","av"):`<div class="rkg rkcn"><span class="rkgl">Nota consolidada</span><b class="${semColor(Math.round(x.acc))}">${rkNum(x.acc)}<small> %</small></b></div>`}
    <div class="rkcl">${x.sec.map(q=>{const c=semColor(Math.round(q.pct));return `<div class="rkcq"><span class="rkat"><b>${esc(q.nom)}</b><span class="rkbar" aria-hidden="true"><i class="${c}" style="width:${Math.max(2,q.pct).toFixed(1)}%"></i></span></span><span class="rkap ${c}">${rkNum(q.pct)} %</span></div>`}).join("")}</div>
    ${x.falta?"":`<p class="ds-f-nota rkcx">Promedio de sus ${x.sec.length} secciones: (${x.sec.map(q=>rkNum(q.pct)).join(" + ")}) ÷ ${x.sec.length} = ${rkNum(x.acc)} %.</p>`}
    <div class="btns rkbtns"><button type="button" class="btn" data-m="visitas">Visitas al predio</button>${x.sinBod?"":`<button type="button" class="btn" data-m="bodega">Bodega</button>`}</div></div>`;
  document.body.appendChild(m);document.body.style.overflow="hidden";const cerrar=()=>{m.remove();document.body.style.overflow=""};
  m.addEventListener("click",e=>{e.stopPropagation();const a=e.target.closest("[data-m]"),v=a&&a.dataset.m;if(!v){if(e.target===m)cerrar();return}
    cerrar();if(v!=="cerrar"){clTipo=v;clPredio=u;clPTab="vis";clHzF="todos";clHzQ="";clPVolver="rk";go("clp");window.scrollTo(0,0)}});
  m.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();cerrar()}});const b=m.querySelector('[data-m="cerrar"]');if(b)b.focus()}
/* tarjeta de acceso (inicio del Check list y cada lista) */
function rkEntrada(tipo,corta){
  /* v316: una línea por grupo; en el inicio, si Consolidado todavía no está completo, cuántos predios van listos */
  if(!corta&&rkTipos()[0]==="cons")tipo="cons";
  const lin=(g,n)=>{const R=rkDatos(tipo,"todo",g),T=R.con.slice(0,n);if(tipo==="cons"&&!R.listo)return R.tot?`${R.con.length} de ${R.tot} predios listos`:"";return T.map(x=>`${x.pos}.º ${esc(x.u)} ${rkNum(x.acc)} %`).join(" · ")};
  let sub="";try{sub=rkConGrupo(tipo)?RK_GRUPOS.map(([g,n])=>(t=>t?`<span class="rkeg"><b>${n}:</b> ${t}</span>`:"")(lin(g,2))).join(""):lin("",3)}catch(e){console.warn(e)}
  sub=sub||`Se arma con las visitas cerradas de cada ${esc(CLK[tipo]?CLK[tipo].uni:"predio")}`;
  return `<button class="rkent${corta?" corta":""}" data-a="clRk" data-t="${esc(tipo)}"><span class="rkico">${RK_ICO}</span><span class="rkxt"><b>Ranking${corta?"":" de cumplimiento"}</b><span>${sub}</span></span>${SEM_CHEV}</button>`;
}
function rkVisChips(x){
  const L=x.vis.filter(v=>v.pct!==null),ver=L.slice(-8),resto=L.length-ver.length;
  return `<span class="rkvs" aria-label="Cumplimiento por visita">${resto?`<span class="rkmas">+${resto}</span>`:""}${ver.map(v=>`<span class="rkv ${semColor(v.pct)}" title="Visita ${esc(v.n)} · ${fmtD(v.fecha)}: ${v.pct} %"><small>V${esc(v.n)}</small>${v.pct}</span>`).join("")}</span>`;
}
function rkFila(x){
  const c=semColor(Math.round(x.acc)),nv=x.vis.length,d=x.dif;
  const tr=d===null?"":`<span class="rktr ${d>0?"sube":d<0?"baja":"igual"}" title="Última visita comparada con la anterior">${d>0?"↑":d<0?"↓":"="} ${d===0?"igual":Math.abs(d)+(Math.abs(d)===1?" pt":" pts")}</span>`;
  return `<button class="rkrow" data-a="clRkPredio" data-p="${esc(x.u)}"><span class="rkpos${x.pos<=3?" p"+x.pos:""}">${x.pos}</span>
    <span class="rkt"><b>${esc(x.u)}</b><span class="rks">${nv===1?`1 visita · ${rkFcH(x.ult.fecha)}`:`${nv} visitas · última ${x.ult.pct} % el ${rkFcH(x.ult.fecha)}`}</span>
      <span class="rkbar" aria-hidden="true"><i class="${c}" style="width:${Math.max(2,Math.min(100,x.acc)).toFixed(1)}%"></i></span>${rkVisChips(x)}</span>
    <span class="rkp"><b class="${c}">${rkNum(x.acc)}<small> %</small></b>${tr}</span></button>`;
}
function rkPodio(con){
  if(con.length<3)return"";const P=[con[1],con[0],con[2]];
  return `<div class="rkpod" aria-label="Primeros lugares">${P.map(x=>`<button class="rkpd p${x.pos<=3?x.pos:3}" data-a="clRkPredio" data-p="${esc(x.u)}"><span class="rkmed">${x.pos}</span><b>${esc(x.u)}</b><span class="rkpv">${rkNum(x.acc)} %</span><i aria-hidden="true"></i></button>`).join("")}</div>`;
}
function rkMesesHTML(meses,GN){
  const L=meses.slice(-12);if(L.length<2)return"";const anios=new Set(L.map(m=>m.k.slice(0,4))).size>1;
  const alto=p=>p===null?0:Math.min(100,Math.max(4,(p-40)/60*100));
  return `<div class="evo rkevo"><div class="evt"><span>Puntaje general por mes · ${esc(GN||"Compañía")}</span><span class="evl">- - meta 90 %</span></div>
    <div class="evb">${L.map(m=>{const p=m.pct===null?null:Math.round(m.pct),k=semColor(p),mm=RK_MES[+m.k.slice(5,7)-1]+(anios?" "+m.k.slice(2,4):"");
      return `<div class="evc" role="img" aria-label="${mm}: ${p===null?"sin puntaje":p+" %"}, ${m.c} ${m.c===1?"visita":"visitas"}"><span class="evp ${k}">${p===null?"–":p}</span><span class="evr"><i class="${esc(k)}" style="height:${alto(p)}%"></i></span><span class="evn">${mm}</span></div>`}).join("")}</div></div>`;
}
/* v206: «Qué se revisa» en el ranking (pedido de Benja, 19-11-2026: que quien vea el ranking entienda qué se está revisando, con un
   mini resumen de cada área: Oficina, Sala de ordeña…). Áreas del catálogo activo de ese check list, con sus puntos y sus grupos, y
   el cumplimiento de todas las visitas del período en cada área (Cumple 1, Parcial 0,5, No cumple 0; N/A no cuenta).
   v245: los predios con lista propia (San Francisco) cuentan solo en su sección «Predio», como en su check list (antes contaban en
   el área de origen de cada punto: Oficina y Sala de ordeña). */
const rkSec=it=>it.area===AREA_UNICA.id?AREA_UNICA.id:(it.areaOrig||it.area);
const rkMin=(t,i)=>i&&!/^[A-ZÁÉÍÓÚÑ]{2}/.test(t)?t.charAt(0).toLowerCase()+t.slice(1):t; /* «Seguridad y EPP» → «seguridad y EPP» */
function rkAreas(R){
  const M={},orden=AREAS.map(a=>a.id).concat([AREA_UNICA.id]);
  catalogoActivo().filter(i=>enTipo(R.tipo,i.area)).forEach(i=>{const a=M[i.area]||(M[i.area]={id:i.area,nom:AREA_NAME[i.area]||i.areaName||i.area,n:0,grupos:[],items:[],s:0,e:0});
    a.n++;a.items.push(i);if(i.group&&!a.grupos.includes(i.group))a.grupos.push(i.group)});
  if(R.tipo==="visitas"){const PS=[...new Set(R.V.map(x=>VIS[x.id]).filter(v=>v&&predSolo(v.predio)).map(v=>v.predio))]; /* v245 */
    if(PS.length){const L=predItems(catalogoActivo().filter(i=>enTipo("visitas",i.area)),predSolo(PS[0])),a=M[AREA_UNICA.id]={id:AREA_UNICA.id,nom:AREA_UNICA.name,n:L.length,grupos:[],items:L,s:0,e:0,solo:PS};
      L.forEach(i=>{if(i.group&&!a.grupos.includes(i.group))a.grupos.push(i.group)})}}
  R.V.forEach(x=>{const v=VIS[x.id];if(!v)return;itemsDe(v).forEach(it=>{const a=M[rkSec(it)],r=v.items&&v.items[it.key];if(!a||!r||!r.e||r.e==="NA")return;a.s+=SCORE[r.e];a.e++})});
  return Object.values(M).filter(a=>a.n).sort((a,b)=>orden.indexOf(a.id)-orden.indexOf(b.id)).map(a=>Object.assign(a,{pct:a.e?a.s/a.e*100:null,
    resumen:(a.solo?`lista propia de ${a.solo.join(", ")}: `:"")+a.grupos.map((g,i)=>rkMin(g,i||!!a.solo)).join(", ")}));
}
function rkAreasHTML(R){
  const A=rkAreas(R);if(!A.length)return"";const A0=A.filter(a=>!a.solo),T=A0.reduce((t,a)=>t+a.n,0); /* v245: sin la lista propia */
  return `<h2 class="rkh">Qué se revisa</h2>
    <p class="rksub">El check list tiene ${T} puntos en ${A0.length} ${A0.length===1?"área":"áreas"}${A.length>A0.length?` (más la lista propia de ${esc(A.find(a=>a.solo).solo.join(", "))}, en «Predio»)`:""} (los que no aplican se marcan N/A y no cuentan). El porcentaje es el cumplimiento de todas las visitas del período en esa área. Toca un área para ver sus puntos.</p>
    <div class="rkareas">${A.map(a=>{const p=a.pct===null?null:Math.round(a.pct),c=semColor(p);let g0="";
      return `<details class="rkar"><summary><span class="rkat"><b>${esc(a.nom)}</b><span>${a.n} ${a.n===1?"punto":"puntos"} · ${esc(a.resumen)}</span>
        <span class="rkbar" aria-hidden="true">${p===null?"":`<i class="${c}" style="width:${Math.max(2,p)}%"></i>`}</span></span><span class="rkap ${c}">${p===null?"–":p+" %"}</span></summary>
        <div class="rkai">${a.items.map(it=>{const h=it.group!==g0?`${g0?"</ul>":""}<p class="rkag">${esc(it.group||"")}</p><ul>`:"";g0=it.group;return `${h}<li><span class="rkcod">${esc(codigo(it))}</span>${esc(it.txt)}</li>`}).join("")}</ul></div></details>`}).join("")}</div>`;
}
function renderCLRank(){
  const T=rkTipos().includes(rkTipo)?rkTipo:"visitas",CO=T==="cons",K=CLK[CO?"visitas":T],R=rkDatos(T,rkPer,rkG(T)),tipos=rkTipos(),GN=rkGrupoNom(rkG(T));
  const g=R.rg,op=(L,v)=>L.map(k=>`<option value="${esc(k)}"${k===v?" selected":""}>${esc(rkMesTxt(k))}</option>`).join("");
  const per=`<div class="smord rkper" role="group" aria-label="Período">${RK_PER.map(([k,t,c])=>`<button data-a="clRkPer" data-o="${k}" aria-pressed="${k===rkPer}" title="${esc(t)}">${c}</button>`).join("")}</div>${rkPer==="meses"&&g.L?`<div class="rkmeses">
      <div class="f"><label for="rkMD">Desde</label><select id="rkMD" data-rk="md">${op(g.L,g.md)}</select></div><div class="f"><label for="rkMH">Hasta</label><select id="rkMH" data-rk="mh">${op(g.L,g.mh)}</select></div></div>`:""}`;
  const sel=tipos.length>1?`<div class="smord rktipo n${tipos.length}" role="group" aria-label="Check list" style="grid-template-columns:repeat(${tipos.length},auto)">${tipos.map(t=>`<button data-a="clRkTipo" data-t="${t}" aria-pressed="${t===T}">${esc(RK_CORTO[t]||clNom(t))}</button>`).join("")}</div>`:"";
  const gru=rkConGrupo(T)?`<div class="filt rkgru" role="group" aria-label="Lechería o Crianza">${RK_GRUPOS.map(([k,n])=>`<button class="fb" data-a="clRkGru" data-g="${k}" aria-pressed="${k===rkGrupo}">${n}</button>`).join("")}</div>`:""; /* v316 */
  if(CO)return `${band("Ranking",rkVolver,rkVolNom())}
  <main class="wrap rkwrap"><div class="pendslot">${slotHTML()}</div>
    <h1>Ranking de cumplimiento</h1>
    <p class="lead">Predio y bodega en una sola nota · ${esc(rkPerTxt(rkPer,R))}</p>
    ${gru}${sel}${per}${rkConsHTML(R)}
    <details class="info rkcomo"><summary><b>¿Cómo se calcula?</b></summary>
      <p>La bodega cuenta como <b>una sección más</b>, junto a Oficina, Sala de ordeña, Ternerera y Casa de huéspedes. La nota es el promedio de las secciones revisadas del predio: todas pesan lo mismo.</p>
      <p>Cada sección junta los puntos de todas sus visitas cerradas: <b>Cumple</b> 1, <b>Parcial</b> 0,5 y <b>No cumple</b> 0. Los <b>N/A</b> no cuentan.</p>
      ${rkGrupo==="crianza"?`<p>San Francisco tiene una sola lista de predio, así que su nota es el promedio de «Predio» y «Bodega».</p>`:""}
      <p>En las pestañas Predios y Bodegas el puntaje se calcula por puntos, como siempre: por eso puede variar un poco con el de sus secciones. Las visitas en curso y las anuladas no cuentan.</p></details>
    <div class="btns rkbtns"><button class="btn pri" data-a="clRkPdf" ${R.con.length?"":"disabled"}>Informe PDF</button><button class="btn" data-a="clRkXlsx" ${R.con.length?"":"disabled"}>Excel</button></div>
  </main>`;
  const gc=semColor(R.gen===null?null:Math.round(R.gen));
  const hero=R.con.length?`<div class="rkhero"><div class="rkg"><span class="rkgl">${GN?`Puntaje de ${esc(GN)}`:"Puntaje general"}</span><b class="${gc}">${rkNum(R.gen)}<small> %</small></b>
      <span class="rkgs">${R.nv} ${R.nv===1?"visita cerrada":"visitas cerradas"} en ${R.con.length} ${R.con.length===1?K.uni:K.unis}${R.desde?` · ${R.desde===R.hasta?rkFcH(R.desde):`${rkFcH(R.desde)} al ${rkFcH(R.hasta)}`}`:""}</span></div>
      <div class="smres rkres"><div><b class="v">${R.sobre}</b><span>con 90 % o más</span></div><div${R.bajo?' class="rr"':""}><b>${R.bajo}</b><span>bajo 80 %</span></div><div><b>${R.mej?`+${R.mej.mejora}`:"–"}</b><span>${R.mej?`mayor mejora: ${esc(R.mej.u)}`:"mayor mejora"}</span></div></div></div>`:"";
  const lista=R.con.length?`${rkPodio(R.con)}<h2 class="rkh">Ranking</h2>
      <div class="smley"><span><i class="v"></i>90 % o más</span><span><i class="a"></i>80 a 89 %</span><span><i class="r"></i>menos de 80 %</span></div>
      <div class="list rklist">${R.con.map(rkFila).join("")}</div>`
    :`<div class="empty">${rkPer==="todo"?`Todavía no hay visitas cerradas en ${esc(clNom(T))}.`:"No hay visitas cerradas en este período."}</div>`;
  const sin=R.sin.length&&R.con.length?`<div class="smsep">${rkPer==="todo"?"Sin visitas cerradas":"Sin visitas cerradas en el período"} <b>${R.sin.length}</b></div><div class="smsin">${R.sin.map(u=>`<button class="smsc" data-a="clRkPredio" data-p="${esc(u)}">${esc(u)}</button>`).join("")}</div>`:"";
  return `${band("Ranking",rkVolver,rkVolNom())}
  <main class="wrap rkwrap"><div class="pendslot">${slotHTML()}</div>
    <h1>Ranking de cumplimiento</h1>
    <p class="lead">${esc(clNom(T))} · ${esc(rkPerTxt(rkPer,R))}</p>
    ${gru}${sel}${per}${hero}${lista}${rkAreasHTML(R)}${rkMesesHTML(R.meses,GN)}${sin}
    <details class="info rkcomo"><summary><b>¿Cómo se calcula?</b></summary>
      <p>Cada punto revisado vale: <b>Cumple</b> 1, <b>Parcial</b> 0,5 y <b>No cumple</b> 0. Los <b>N/A</b> no cuentan.</p>
      <p>El <b>puntaje a la fecha</b> junta todos los puntos de todas las visitas cerradas del ${esc(K.uni)} en el período: puntos obtenidos dividido por puntos revisados. Es un promedio ponderado: cada punto pesa lo mismo, así una visita con más puntos revisados pesa más.</p>
      <p>Ejemplo: una visita con 40 puntos y 36 obtenidos (90 %) y otra con 20 puntos y 14 obtenidos (70 %) dan (36 + 14) ÷ (40 + 20) = <b>83,3 %</b>.</p>
      <p>Las visitas en curso y las anuladas no cuentan. Las flechas comparan la última visita con la anterior.</p></details>
    <div class="btns rkbtns"><button class="btn pri" data-a="clRkPdf" ${R.con.length?"":"disabled"}>Informe PDF</button><button class="btn" data-a="clRkXlsx" ${R.con.length?"":"disabled"}>Excel</button></div>
  </main>`;
}
/* «Meses»: al elegir un mes en «Desde» o «Hasta» (si quedan al revés, el otro se mueve al mismo mes) */
function rkChange(ev){const t=ev.target;if(!t||!t.dataset||!t.dataset.rk)return;const g=rkRango("meses",rkTipo);let d=g.md,h=g.mh;
  if(t.dataset.rk==="md"){d=t.value;if(h<d)h=d}else{h=t.value;if(d>h)d=h}rkMD=d;rkMH=h;render()}
/* Excel: ranking, todas las visitas y el puntaje por mes */
function rkXlsxBuild(R){
  const K=CLK[R.tipo],U=K.Unis.replace(/s$/,""),wb=XLSX.utils.book_new(),pct=x=>x===null||x===undefined?"":Math.round(x*10)/1000;
  const r1=[["Posición",U,"Visitas cerradas","Puntaje a la fecha","Puntos obtenidos","Puntos revisados","Primera visita","Última visita","Última visita: cumplimiento","Visita anterior: cumplimiento","Cambio (puntos)","Mejor visita","Peor visita","Mejora desde la primera (puntos)","Hallazgos abiertos hoy"]];
  R.con.forEach(x=>r1.push([x.pos,x.u,x.vis.length,pct(x.acc),Math.round(x.s*10)/10,x.n,x.pri?fmtD(x.pri.fecha):"",x.ult?fmtD(x.ult.fecha):"",x.ult?x.ult.pct/100:"",x.ant?x.ant.pct/100:"",x.dif===null?"":x.dif,x.mejor===null?"":x.mejor/100,x.peor===null?"":x.peor/100,x.mejora===null?"":x.mejora,x.ha]));
  R.sin.forEach(u=>r1.push(["",u,0,"","","","","","","","","","","",""]));
  r1.push([]);r1.push(["Puntaje general","",R.nv,pct(R.gen)]);if(R.grupo)r1.push(["Grupo",rkGrupoNom(R.grupo)]);r1.push(["Período",rkPerTxt(R.per,R)]);r1.push(["Emitido",fmtD(today())]);
  r1.push(["Cálculo","Cumple 1, Parcial 0,5, No cumple 0; N/A no cuenta. Puntaje a la fecha = puntos obtenidos ÷ puntos revisados de todas las visitas cerradas del período."]);
  const w1=XLSX.utils.aoa_to_sheet(r1);w1["!cols"]=[8,22,10,12,12,12,13,13,14,14,10,11,11,14,12].map(w=>({wch:w}));
  for(let r=1;r<r1.length;r++)[3,8,9,11,12].forEach(c=>{const cell=w1[XLSX.utils.encode_cell({r,c})];if(cell&&typeof cell.v==="number")cell.z=c===3?"0.0%":"0%"});
  XLSX.utils.book_append_sheet(wb,w1,"Ranking");
  const r2=[[U,"Posición en el ranking","Visita","Fecha","Revisor","Cumplimiento","Puntos obtenidos","Puntos revisados"]];
  R.con.forEach(x=>x.vis.forEach(v=>r2.push([x.u,x.pos,v.n,fmtD(v.fecha),v.revisor,v.pct===null?"":v.pct/100,Math.round(v.s*10)/10,v.nn])));
  const w2=XLSX.utils.aoa_to_sheet(r2);w2["!cols"]=[22,10,8,12,24,13,12,12].map(w=>({wch:w}));
  for(let r=1;r<r2.length;r++){const cell=w2[XLSX.utils.encode_cell({r,c:5})];if(cell&&typeof cell.v==="number")cell.z="0%"}
  XLSX.utils.book_append_sheet(wb,w2,"Todas las visitas");
  const r3=[["Mes","Visitas cerradas","Puntaje general"]];R.meses.forEach(m=>r3.push([RK_MES[+m.k.slice(5,7)-1]+" "+m.k.slice(0,4),m.c,pct(m.pct)]));
  const w3=XLSX.utils.aoa_to_sheet(r3);w3["!cols"]=[{wch:12},{wch:14},{wch:14}];
  for(let r=1;r<r3.length;r++){const cell=w3[XLSX.utils.encode_cell({r,c:2})];if(cell&&typeof cell.v==="number")cell.z="0.0%"}
  XLSX.utils.book_append_sheet(wb,w3,"Por mes");
  /* v206: qué se revisa (resumen por área) y todos los puntos */
  {const A=rkAreas(R);const r4=[["Área","Puntos","Qué incluye","Cumplimiento del período","Puntos evaluados en el período"]];
    A.forEach(a=>r4.push([a.nom,a.n,a.resumen,a.pct===null?"":Math.round(a.pct*10)/1000,a.e]));
    const w4=XLSX.utils.aoa_to_sheet(r4);w4["!cols"]=[{wch:24},{wch:8},{wch:70},{wch:14},{wch:14}];
    for(let r=1;r<r4.length;r++){const cell=w4[XLSX.utils.encode_cell({r,c:3})];if(cell&&typeof cell.v==="number")cell.z="0.0%"}
    XLSX.utils.book_append_sheet(wb,w4,"Qué se revisa");
    const r5=[["Área","Grupo","Código","Punto","Cómo verificar"]];A.forEach(a=>a.items.forEach(it=>r5.push([a.nom,it.group||"",codigo(it),it.txt,it.evid||""])));
    const w5=XLSX.utils.aoa_to_sheet(r5);w5["!cols"]=[{wch:20},{wch:24},{wch:8},{wch:80},{wch:30}];XLSX.utils.book_append_sheet(wb,w5,"Puntos del check list")}
  return XLSX.write(wb,{bookType:"xlsx",type:"array"});
}
const rkArchivo=(R,ext)=>`Ranking_check_list_${(RK_CORTO[R.tipo]||R.tipo).toLowerCase()}_${R.grupo?R.grupo+"_":""}${R.per==="todo"?"desde_el_inicio":R.per==="anio"?today().slice(0,4):R.per==="meses"&&R.rg.md?(R.rg.md===R.rg.mh?R.rg.md:R.rg.md+"_a_"+R.rg.mh):"90_dias"}_${fmtD(today())}.${ext}`.replace(/[\/\\]/g,"-");
/* v316: Excel de «Consolidado», un grupo por archivo */
function rkConsXlsx(R){
  const wb=XLSX.utils.book_new(),pct=x=>x===null||x===undefined?"":Math.round(x*10)/1000,S=R.SEC,G=rkGrupoNom(R.grupo);
  const hoja=(rows,w,nom,cp)=>{const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=w.map(x=>({wch:x}));for(let r=1;r<rows.length;r++)cp.forEach(([c,z])=>{const q=ws[XLSX.utils.encode_cell({r,c})];if(q&&typeof q.v==="number")q.z=z});XLSX.utils.book_append_sheet(wb,ws,nom)};
  const r1=[["Lugar","Predio","Visitas de predio","Visitas de bodega"].concat(S.map(z=>z.nom),["Nota","Estado"])];
  R.con.concat(R.falt).forEach(x=>r1.push([R.listo?x.pos:"",x.u,x.P.vis.length,x.B.vis.length].concat(S.map(z=>{const q=x.sec.find(a=>a.id===z.id);return q?pct(q.pct):""}),[pct(x.acc),x.falta?rkConsFalta(x):x.sinBod?"Listo (sin bodega propia)":"Listo"])));
  r1.push(["","Promedio","",""].concat(S.map(z=>pct(z.pct)),[R.listo?pct(R.gen):"",""]));
  r1.push([],["Grupo",G],["Período",rkPerTxt(R.per,R)],["Emitido",fmtD(today())]);if(!R.listo)r1.push(["Aviso",`En preparación: ${R.con.length} de ${R.tot} predios listos. El ranking se arma cuando todos tengan su visita de predio y su bodega cerradas.`]);
  r1.push(["Cálculo","Nota = promedio de las secciones revisadas del predio; la bodega es una más y todas pesan lo mismo. Cada sección: Cumple 1, Parcial 0,5, No cumple 0; N/A no cuenta."]);
  hoja(r1,[9,24,10,10].concat(S.map(()=>14),[10,34]),"Consolidado",S.map((z,i)=>[4+i,"0.0%"]).concat([[4+S.length,"0.0%"]]));
  const r2=[["Predio","Sección","Puntos obtenidos","Puntos revisados","Cumplimiento"]];R.con.concat(R.falt).forEach(x=>x.sec.forEach(q=>r2.push([x.u,q.nom,Math.round(q.s*10)/10,q.n,pct(q.pct)])));
  hoja(r2,[24,24,12,12,13],"Por sección",[[4,"0.0%"]]);
  const r3=[["Predio","Check list","Visita","Fecha","Revisor","Cumplimiento","Puntos obtenidos","Puntos revisados"]];
  R.con.concat(R.falt).forEach(x=>[["Predio",x.P],["Bodega",x.B]].forEach(([t,y])=>y.vis.forEach(v=>r3.push([x.u,t,v.n,fmtD(v.fecha),v.revisor,v.pct===null?"":v.pct/100,Math.round(v.s*10)/10,v.nn]))));
  hoja(r3,[24,11,8,12,24,13,12,12],"Todas las visitas",[[5,"0%"]]);
  const A=rkConsAreas(R),r4=[["Sección","Puntos","Qué incluye","Promedio de los predios"]],r5=[["Sección","Grupo","Código","Punto","Cómo verificar"]];
  A.forEach(a=>{r4.push([a.z.nom,a.n,a.resumen,pct(a.z.pct)]);a.items.forEach(it=>r5.push([a.z.nom,it.group||"",codigo(it),it.txt,it.evid||""]))});
  hoja(r4,[24,8,70,14],"Qué se revisa",[[3,"0.0%"]]);hoja(r5,[22,24,8,80,30],"Puntos del check list",[]);
  return XLSX.write(wb,{bookType:"xlsx",type:"array"});
}
async function rkXlsx(){
  const R=rkDatos(rkTipo,rkPer,rkG(rkTipo));if(!R.con.length)return;
  const buf=(R.tipo==="cons"?rkConsXlsx:rkXlsxBuild)(R);await compartirBlob(new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),rkArchivo(R,"xlsx"),"Excel del ranking listo.");
}
/* Informe PDF: resumen, ranking, todas las visitas y puntaje por mes */
/* v241: datos de una sección (área) para el ranking: cada predio con sus visitas y el puntaje de esa sección */
function rkAreaDatos(R,aid){
  const g=it=>rkSec(it)===aid;
  const con=R.con.map(x=>{let s=0,n=0;const pts=[];x.vis.forEach(vv=>{const v=VIS[vv.id];if(!v)return;const p=puntaje(v,g);if(!p.n)return;s+=p.s;n+=p.n;pts.push({id:vv.id,n:vv.n,fecha:vv.fecha,pct:p.pct,s:p.s,nn:p.n})});
      const ult=pts[pts.length-1]||null,ant=pts[pts.length-2]||null,P=pts.map(q=>q.pct);
      return{u:x.u,vis:pts,s,n,acc:n?s/n*100:null,ult,dif:ult&&ant?ult.pct-ant.pct:null,mejor:P.length?Math.max(...P):null,peor:P.length?Math.min(...P):null}})
    .filter(x=>x.acc!==null).sort((a,b)=>(b.acc-a.acc)||a.u.localeCompare(b.u,"es"));
  let pos=0,prev=null;con.forEach((x,i)=>{const r=Math.round(x.acc*10);if(r!==prev){pos=i+1;prev=r}x.pos=pos});
  const S=con.reduce((t,x)=>t+x.s,0),N=con.reduce((t,x)=>t+x.n,0),M={};
  con.forEach(x=>x.vis.forEach(q=>{const k=String(q.fecha||"").slice(0,7);if(!/^\d{4}-\d\d$/.test(k))return;const m=M[k]||(M[k]={k,s:0,n:0,c:0});m.s+=q.s;m.n+=q.nn;m.c++}));
  const meses=Object.values(M).sort((a,b)=>a.k.localeCompare(b.k)).map(m=>Object.assign(m,{pct:m.n?m.s/m.n*100:null}));
  return{con,gen:N?S/N*100:null,meses,sobre:con.filter(x=>Math.round(x.acc)>=90).length,bajo:con.filter(x=>Math.round(x.acc)<80).length};
}
function rkPdfBuild(R){ /* v241: más grande; consolidado, tendencias en gráficos y lo mismo por cada sección */
  const {jsPDF}=window.jspdf;const d=new jsPDF({unit:"mm",format:"a4"});const L=15,W=180;let y=10;
  const K=CLK[R.tipo],U=K.Unis.replace(/s$/,"");
  const nueva=()=>{d.addPage();y=16};const chk=h=>{if(y+h>282){nueva();return true}return false};
  const COL={v:[30,110,50],a:[150,110,20],r:[170,40,40],n:[110,110,110]},FILL={v:[226,240,224],a:[244,236,206],r:[246,222,222],n:[240,240,240]};
  const AZ=[44,76,164],VE=[36,140,60],CA=[100,60,20],GR=[90,90,90];
  const sc=p=>semColor(p===null||p===undefined?null:Math.round(p));
  const titulo=(t,sub)=>{chk(40);d.setFont("helvetica","bold");d.setFontSize(15);d.setTextColor(...AZ);d.text(t,L,y);d.setTextColor(0);y+=4;
    d.setFillColor(...AZ);d.rect(L,y,W,0.7,"F");y+=5;if(sub){d.setFont("helvetica","normal");d.setFontSize(9.5);d.setTextColor(...GR);const l=d.splitTextToSize(sub,W);d.text(l,L,y);y+=l.length*4.3+2;d.setTextColor(0)}};
  const sub2=(t,extra,need)=>{chk(14+(need||0));d.setFont("helvetica","bold");d.setFontSize(12);d.setTextColor(50);d.text(t,L,y);if(extra){d.setFont("helvetica","normal");d.setFontSize(9);d.setTextColor(...GR);d.text(extra,L+W,y,{align:"right"})}d.setTextColor(0);y+=6.5};
  const nota=t=>{d.setFont("helvetica","italic");d.setFontSize(8.3);d.setTextColor(...GR);const l=d.splitTextToSize(t,W);chk(l.length*3.8+2);d.text(l,L,y);y+=l.length*3.8+2;d.setTextColor(0);d.setFont("helvetica","normal")};
  /* resumen: puntaje y 4 indicadores */
  const resumen=(gen,nv,nu,top,sobre,bajo,mej)=>{chk(32);const gc=sc(gen);d.setFillColor(242,245,248);d.roundedRect(L,y-2,W,29,2,2,"F");
    d.setFont("helvetica","normal");d.setFontSize(9);d.setTextColor(...GR);d.text("Puntaje general",L+4,y+3.5);
    d.setFont("helvetica","bold");d.setFontSize(24);d.setTextColor(...COL[gc]);d.text(rkNum(gen)+" %",L+4,y+14);
    d.setFont("helvetica","normal");d.setFontSize(8.8);d.setTextColor(...GR);d.text(`${nv} ${nv===1?"visita cerrada":"visitas cerradas"} · ${nu} ${nu===1?K.uni:K.unis}`,L+4,y+21.5);
    const KP=[["Primer lugar",top?top.u:"-",top?rkNum(top.acc)+" %":"",COL.v],["Con 90 % o más",String(sobre),sobre===1?K.uni:K.unis,COL.v],["Bajo 80 %",String(bajo),bajo===1?K.uni:K.unis,bajo?COL.r:GR]].concat(mej!==undefined?[["Mayor mejora",mej?mej.u:"-",mej?`+${mej.mejora} puntos`:"",AZ]]:[]);
    const w0=(W-62)/KP.length;
    KP.forEach(([t,v,s2,c],i)=>{const x=L+62+i*w0;d.setFillColor(255);d.roundedRect(x,y,w0-1.5,23,1.5,1.5,"F");d.setFont("helvetica","normal");d.setFontSize(7.5);d.setTextColor(...GR);d.text(t,x+(w0-1.5)/2,y+4.8,{align:"center"});
      d.setFont("helvetica","bold");let fs=v.length>4?10:17;d.setFontSize(fs);while(d.getTextWidth(v)>w0-4&&fs>6.5){fs-=0.5;d.setFontSize(fs)}d.setTextColor(...c);d.text(v,x+(w0-1.5)/2,y+(v.length>4?13:14),{align:"center"});
      d.setFont("helvetica","normal");d.setFontSize(7.5);d.setTextColor(...GR);d.text(s2,x+(w0-1.5)/2,y+19.5,{align:"center"})});
    d.setTextColor(0);y+=33};
  /* tabla del ranking */
  const MED=[[201,162,39],[150,160,170],[184,115,51]];
  const tabla=(con)=>{const cR=[{t:"N.º",w:11,c:1},{t:U,w:42},{t:"Visitas",w:15,c:1},{t:"Puntaje a la fecha",w:46},{t:"Última visita",w:25,c:1},{t:"Cambio",w:16,c:1},{t:"Mejor / peor",w:25,c:1}];
    const th=()=>{chk(9);d.setFillColor(228,234,248);d.rect(L,y-4.8,W,7,"F");d.setFont("helvetica","bold");d.setFontSize(8.8);let x=L;cR.forEach(c=>{c.c?d.text(c.t,x+c.w/2,y,{align:"center"}):d.text(c.t,x+1.5,y);x+=c.w});d.setFont("helvetica","normal");y+=4};
    th();
    con.forEach(x=>{const h=9.5;if(chk(h))th();const yc=y+5.8;let cx=L;const c=sc(x.acc);
      if(x.pos<=3){d.setFillColor(...MED[x.pos-1]);d.circle(cx+5.5,yc-1.4,3.2,"F");d.setTextColor(255)}else d.setTextColor(60);
      d.setFont("helvetica","bold");d.setFontSize(9);d.text(String(x.pos),cx+5.5,yc,{align:"center"});d.setTextColor(0);cx+=cR[0].w;
      d.setFontSize(9.8);d.text(d.splitTextToSize(x.u,cR[1].w-2)[0],cx+1.5,yc);cx+=cR[1].w;
      d.setFont("helvetica","normal");d.setFontSize(9.5);d.text(String(x.vis.length),cx+cR[2].w/2,yc,{align:"center"});cx+=cR[2].w;
      d.setFillColor(236,239,243);d.roundedRect(cx+1.5,yc-3.2,27,3.8,1,1,"F");d.setFillColor(...COL[c]);d.roundedRect(cx+1.5,yc-3.2,Math.max(1,27*Math.min(100,x.acc)/100),3.8,1,1,"F");
      d.setFont("helvetica","bold");d.setTextColor(...COL[c]);d.text(rkNum(x.acc)+" %",cx+cR[3].w-1.5,yc,{align:"right"});d.setTextColor(0);d.setFont("helvetica","normal");cx+=cR[3].w;
      d.setFontSize(9);d.text(x.ult?`${x.ult.pct} % · ${fmtD(x.ult.fecha).slice(0,5)}`:"-",cx+cR[4].w/2,yc,{align:"center"});cx+=cR[4].w;
      if(x.dif!==null){d.setTextColor(...(x.dif>0?COL.v:x.dif<0?COL.r:GR));d.text(x.dif===0?"igual":(x.dif>0?"+":"-")+Math.abs(x.dif)+(Math.abs(x.dif)===1?" pt":" pts"),cx+cR[5].w/2,yc,{align:"center"});d.setTextColor(0)}else d.text("-",cx+cR[5].w/2,yc,{align:"center"});cx+=cR[5].w;
      d.text(x.mejor===null?"-":`${x.mejor} % / ${x.peor} %`,cx+cR[6].w/2,yc,{align:"center"});
      d.setDrawColor(225);d.line(L,y+h,L+W,y+h);d.setDrawColor(0);y+=h});
    y+=5};
  /* eje del puntaje: de 40 % a 100 % (lo bajo 40 % queda en la base) */
  const yP=(p,top,h)=>top+h-Math.min(1,Math.max(0,(p-40)/60))*h;
  /* tendencia por mes (línea) */
  const lineaMeses=(MS0,et)=>{const MS=et?MS0.slice(0,12):MS0.slice(-12);if(MS.length<2){nota(et?`Hace falta más de una visita por ${K.uni} para ver la tendencia por visita.`:"Hace falta más de un mes con visitas para ver la tendencia por mes.");y+=2;return} /* v247: et = etiquetas propias (por visita) */
    chk(48);const H=30,x0=L+12,wP=W-16,top=y+4,base=top+H,dx=wP/(MS.length-1||1),xs=MS.map((m,i)=>x0+i*dx);
    d.setFont("helvetica","normal");d.setFontSize(7.5);d.setTextColor(140);
    [40,60,80,100].forEach(p=>{const yy=yP(p,top,H);d.setDrawColor(232);d.line(x0,yy,x0+wP,yy);d.text(p+" %",L,yy+1)});
    d.setDrawColor(120,160,120);d.setLineDashPattern([1.2,1.2],0);const y9=yP(90,top,H);d.line(x0,y9,x0+wP,y9);d.setLineDashPattern([],0);d.setTextColor(...COL.v);d.text("90 %",L,y9+1);
    d.setDrawColor(...AZ);d.setLineWidth(0.7);let pr=null;MS.forEach((m,i)=>{if(m.pct===null){pr=null;return}const pt=[xs[i],yP(m.pct,top,H)];if(pr)d.line(pr[0],pr[1],pt[0],pt[1]);pr=pt});d.setLineWidth(0.2);
    const anios=new Set(MS.map(m=>m.k.slice(0,4))).size>1;
    MS.forEach((m,i)=>{const p=m.pct===null?null:Math.round(m.pct),k=sc(p);if(p!==null){const yy=yP(p,top,H);d.setFillColor(...COL[k]);d.circle(xs[i],yy,1.4,"F");d.setFont("helvetica","bold");d.setFontSize(8.5);d.setTextColor(...COL[k]);d.text(et?rkNum(m.pct)+" %":p+" %",xs[i],yy-2.6,{align:"center"})} /* v247: por visita, con un decimal */
      d.setFont("helvetica","normal");d.setFontSize(7.8);d.setTextColor(...GR);const E=et?et(m):[RK_MES[+m.k.slice(5,7)-1]+(anios?" "+m.k.slice(2,4):""),`${m.c} ${m.c===1?"visita":"visitas"}`];d.text(E[0],xs[i],base+5,{align:"center"});d.setFontSize(6.8);d.text(E[1],xs[i],base+8.5,{align:"center"})});
    d.setTextColor(0);d.setDrawColor(0);y=base+14};
  /* v242: cuadro «Todas las visitas» (una fila por predio, una columna por visita; de a 10 columnas), como hasta la v240 */
  const cuadro=(con)=>{const maxV=Math.max(1,...con.map(x=>x.vis.length)),POR=10;
    for(let b=0;b<maxV;b+=POR){const nC=Math.min(POR,maxV-b),wU=40,wA=20,wc=Math.min(28,(W-wU-wA)/Math.max(nC,3)); /* v244 */
      sub2(b===0?`Todas las visitas${maxV>POR?` (visitas 1 a ${Math.min(POR,maxV)})`:""}`:`Todas las visitas (visitas ${b+1} a ${b+nC})`,"puntaje de cada visita",Math.min(236,10+con.length*9.2)); /* v244: sin cortarse si cabe */
      const th=()=>{chk(8);d.setFillColor(228,234,248);d.rect(L,y-4.8,W,7,"F");d.setFont("helvetica","bold");d.setFontSize(8.6);d.text(U,L+1.5,y);for(let i=0;i<nC;i++)d.text(`${b+i+1}.ª`,L+wU+i*wc+wc/2,y,{align:"center"});d.text("A la fecha",L+W-wA/2,y,{align:"center"});d.setFont("helvetica","normal");y+=3};
      th();
      con.forEach(x=>{const h=9.2;if(chk(h))th();d.setFont("helvetica","bold");d.setFontSize(9);d.text(d.splitTextToSize(`${x.pos}. ${x.u}`,wU-2)[0],L+1.5,y+5.7);
        for(let i=0;i<nC;i++){const v=x.vis[b+i];const cx=L+wU+i*wc;if(!v)continue;const k=semColor(v.pct);d.setFillColor(...FILL[k]);d.roundedRect(cx+0.6,y+1,wc-1.2,h-2,1,1,"F");
          d.setFont("helvetica","bold");d.setFontSize(8.8);d.setTextColor(...COL[k]);d.text(v.pct===null?"-":v.pct+" %",cx+wc/2,y+4.6,{align:"center"});d.setFont("helvetica","normal");d.setFontSize(6.6);d.setTextColor(90);d.text(rkFc(v.fecha),cx+wc/2,y+7.7,{align:"center"});d.setTextColor(0)}
        const k=semColor(Math.round(x.acc));d.setFont("helvetica","bold");d.setFontSize(9.5);d.setTextColor(...COL[k]);d.text(rkNum(x.acc)+" %",L+W-wA/2,y+5.7,{align:"center"});d.setTextColor(0);d.setFont("helvetica","normal");
        d.setDrawColor(230);d.line(L,y+h,L+W,y+h);d.setDrawColor(0);y+=h});
      y+=6}};
  /* v242: un cuadro pequeño por predio: sus secciones (filas) en cada visita (columnas, las últimas 8), el total y «A la fecha» */
  const VMAX=8,AC=A=>Object.fromEntries(A.map(a=>[a.id,Object.fromEntries(rkAreaDatos(R,a.id).con.map(z=>[z.u,z.acc]))]));
  /* v244: cuadro de un predio dibujado en (X0,Y0); sin dib solo mide. El ancho se ajusta a sus visitas, para poner dos lado a lado */
  const campo=(x,A,ACC,X0,Y0,dib)=>{const P=x.vis.slice(-VMAX),wS=34,wc=12.5,wA=17,h=7;
    const filas=A.map(a=>{const g=it=>rkSec(it)===a.id;return{nom:a.nom,c:P.map(q=>{const v=VIS[q.id];if(!v)return null;const p=puntaje(v,g);return p.n?p.pct:null}),acc:ACC[a.id][x.u]}}).filter(f=>f.acc!==undefined&&f.acc!==null);
    const ancho=Math.max(wS+P.length*wc+wA,78),mas=x.vis.length>VMAX,alto=6.5+8.5+(filas.length+1)*h+(mas?4.5:0);
    if(!dib)return{w:ancho,h:alto};
    let yy=Y0+4;const xA=X0+ancho-wA;
    d.setFont("helvetica","bold");d.setFontSize(10);d.setTextColor(30);d.text(d.splitTextToSize(`${x.pos}. ${x.u}`,ancho)[0],X0,yy);yy+=2.5; /* v251: sin «N visitas · X %» (Benja) */
    d.setFillColor(236,240,250);d.rect(X0,yy,ancho,8.5,"F");d.setFont("helvetica","bold");d.setFontSize(8);d.setTextColor(50);d.text("Sección",X0+1.5,yy+5.4);
    P.forEach((q,i)=>{const cx=X0+wS+i*wc+wc/2;d.setFont("helvetica","bold");d.setFontSize(8);d.text(`${x.vis.length-P.length+i+1}.ª`,cx,yy+3.8,{align:"center"}); /* v247: por orden, como «Todas las visitas» */d.setFont("helvetica","normal");d.setFontSize(6.5);d.text(rkFc(q.fecha),cx,yy+7.2,{align:"center"})});
    d.setFont("helvetica","bold");d.setFontSize(8);d.text("A la fecha",xA+wA/2,yy+5.4,{align:"center"});yy+=8.5;
    const fila=(nom,c,acc,tot)=>{if(tot){d.setDrawColor(150);d.line(X0,yy,X0+ancho,yy)}d.setFont("helvetica",tot?"bold":"normal");d.setFontSize(8.2);d.setTextColor(30);d.text(d.splitTextToSize(nom,wS-2)[0],X0+1.5,yy+4.7);
      c.forEach((p,i)=>{const cx=X0+wS+i*wc;if(p===null||p===undefined){d.setTextColor(170);d.setFontSize(8);d.text("-",cx+wc/2,yy+4.7,{align:"center"});return}const k=semColor(p);d.setFillColor(...FILL[k]);d.roundedRect(cx+0.5,yy+0.6,wc-1,h-1.2,0.8,0.8,"F");
        d.setFont("helvetica","bold");d.setFontSize(8.2);d.setTextColor(...COL[k]);d.text(p+" %",cx+wc/2,yy+4.7,{align:"center"})});
      const k=sc(acc);d.setFont("helvetica","bold");d.setFontSize(8.6);d.setTextColor(...COL[k]);d.text(rkNum(acc)+" %",xA+wA/2,yy+4.7,{align:"center"});d.setTextColor(0);
      d.setDrawColor(232);d.line(X0,yy+h,X0+ancho,yy+h);d.setDrawColor(0);yy+=h};
    filas.forEach(f=>fila(f.nom,f.c,f.acc));fila("Total de la visita",P.map(q=>q.pct),x.acc,true);
    if(mas){d.setFont("helvetica","italic");d.setFontSize(7.3);d.setTextColor(...GR);d.text(`Últimas ${VMAX} de ${x.vis.length} visitas; «A la fecha» cuenta todas.`,X0,yy+3.5);d.setTextColor(0)}
    d.setFont("helvetica","normal");return{w:ancho,h:alto}};
  /* v244: los cuadros de los predios, uno al lado del otro cuando caben */
  const detalle=(L2,A,ACC)=>{let cx=L,rh=0;y-=3;
    L2.forEach(x=>{const m=campo(x,A,ACC,0,0,false);
      if(cx>L&&cx+m.w>L+W+0.1){y+=rh+5;cx=L;rh=0}
      if(y+m.h>282){if(cx>L){y+=rh+5;cx=L;rh=0}if(y+m.h>282){nueva();cx=L;rh=0}}
      campo(x,A,ACC,cx,y,true);cx+=m.w+6;rh=Math.max(rh,m.h)});
    y+=rh+6};
  /* v244: un cuadro con todos los predios (filas) y las secciones (columnas), con el puntaje a la fecha */
  const matriz=(A0,ACC)=>{const A=A0.filter(a=>R.con.some(x=>ACC[a.id][x.u]!==undefined&&ACC[a.id][x.u]!==null));if(!A.length)return;const wU=44,wT=20,wc=(W-wU-wT)/A.length,h=8;d.setFont("helvetica","bold");d.setFontSize(8);
    const NL=A.map(a=>d.splitTextToSize(a.nom,wc-2)),hh=Math.max(...NL.map(l=>l.length))*3.4+4;
    const th=()=>{chk(hh+h);d.setFillColor(228,234,248);d.rect(L,y,W,hh,"F");d.setFont("helvetica","bold");d.setFontSize(8);d.setTextColor(30);d.text(U,L+1.5,y+hh/2+1.2);
      NL.forEach((l,i)=>d.text(l,L+wU+i*wc+wc/2,y+hh/2+1.2-(l.length-1)*1.7,{align:"center"}));d.text("Total",L+W-wT/2,y+hh/2+1.2,{align:"center"});y+=hh};
    y-=4.5;chk(Math.min(236,hh+R.con.length*h+2));th();
    R.con.forEach(x=>{if(chk(h))th();d.setFont("helvetica","bold");d.setFontSize(9);d.setTextColor(30);d.text(d.splitTextToSize(`${x.pos}. ${x.u}`,wU-2)[0],L+1.5,y+5.3);
      A.forEach((a,i)=>{const p=ACC[a.id][x.u],cx=L+wU+i*wc;if(p===undefined||p===null){d.setFont("helvetica","normal");d.setFontSize(8.5);d.setTextColor(170);d.text("-",cx+wc/2,y+5.3,{align:"center"});return}
        const k=sc(p);d.setFillColor(...FILL[k]);d.roundedRect(cx+0.8,y+0.8,wc-1.6,h-1.6,1,1,"F");d.setFont("helvetica","bold");d.setFontSize(8.8);d.setTextColor(...COL[k]);d.text(rkNum(p)+" %",cx+wc/2,y+5.3,{align:"center"})});
      const k=sc(x.acc);d.setFont("helvetica","bold");d.setFontSize(9.3);d.setTextColor(...COL[k]);d.text(rkNum(x.acc)+" %",L+W-wT/2,y+5.3,{align:"center"});d.setTextColor(0);
      d.setDrawColor(230);d.line(L,y+h,L+W,y+h);d.setDrawColor(0);y+=h});
    d.setFont("helvetica","normal");y+=6};
  /* encabezado */
  try{d.addImage(MARCA,"PNG",L,y,22.5,20.3)}catch(e){}
  d.setFont("helvetica","bold");d.setFontSize(16);d.setTextColor(...AZ);d.text("Ranking de cumplimiento · "+clNom(R.tipo)+(R.grupo?" · "+rkGrupoNom(R.grupo):""),L+28,y+9);
  d.setTextColor(...GR);d.setFontSize(10.5);d.setFont("helvetica","normal");
  d.text(`${rkPerTxt(R.per,R)}${R.hasta?` · última visita ${fmtD(R.hasta)}`:""} · emitido el ${fmtD(today())}`,L+28,y+16);d.setTextColor(0);
  d.setFillColor(...AZ);d.rect(L,y+23.5,W*0.5,1.6,"F");d.setFillColor(...VE);d.rect(L+W*0.5,y+23.5,W*0.3,1.6,"F");d.setFillColor(...CA);d.rect(L+W*0.8,y+23.5,W*0.2,1.6,"F");y+=33;
  /* 1. consolidado */
  const A=rkAreas(R);
  const conCampo=A.length>1;let np=1;
  titulo(`${np++}. Resultado general`,`Todas las secciones del check list juntas.${conCampo?` Después, cada ${K.uni} con el puntaje de sus secciones en cada visita.`:""}`);
  resumen(R.gen,R.nv,R.con.length,R.con[0],R.sobre,R.bajo,R.mej);
  sub2(`Ranking (${R.con.length})`);tabla(R.con);
  if(R.sin.length)nota(`Sin visitas cerradas${R.per==="todo"?"":" en el período"}: ${R.sin.join(", ")}.`);
  { /* v247: por visita (1.ª de todos, 2.ª de todos…), en vez de por mes */
    const RON=[];R.con.forEach(x=>x.vis.forEach((q,i)=>{const o=RON[i]||(RON[i]={k:"v"+(i+1),i:i+1,s:0,n:0,c:0});o.s+=q.s;o.n+=q.nn;o.c++}));RON.forEach(o=>{o.pct=o.n?o.s/o.n*100:null});
    sub2(`Puntaje general por visita · ${rkGrupoNom(R.grupo)||"Compañía"}`,`todos los ${K.unis} · línea punteada: meta 90 %`,40);lineaMeses(RON,m=>[`${m.i}.ª visita`,`${m.c} ${m.c===1?K.uni:K.unis}`])}
  cuadro(R.con);
  /* 2. por campo */
  if(conCampo){const ACC=AC(A);chk(Math.min(236,36+R.con.length*8));y+=2;titulo(`${np++}. Cada ${K.uni} por sección`,`Puntaje a la fecha de cada sección (todas las visitas cerradas del período). Un guion (-) es una sección que no se revisó.`); /* v244 */
    y+=4.5;matriz(A,ACC);
    const V2=R.con.filter(x=>x.vis.length>1);
    if(V2.length){sub2("Detalle por visita",`${K.unis} con 2 visitas o más`,50);detalle(V2,A,ACC)}}
  /* 3. qué se revisa */
  if(A.length){chk(28+A.length*14);y+=2;titulo(`${np++}. Qué se revisa (${A.length} ${A.length===1?"sección":"secciones"})`,`Cumplimiento de cada sección en todas las visitas del período. Cada punto, con su código y cómo verificarlo, está en el Excel (hoja «Puntos del check list»).`);
    const cw=[40,16,100,24];
    const th=()=>{chk(9);d.setFillColor(228,234,248);d.rect(L,y-4.8,W,7,"F");d.setFont("helvetica","bold");d.setFontSize(8.8);d.text("Sección",L+1.5,y);d.text("Puntos",L+cw[0]+cw[1]/2,y,{align:"center"});d.text("Qué incluye",L+cw[0]+cw[1]+1.5,y);d.text("Cumplimiento",L+W-cw[3]/2,y,{align:"center"});d.setFont("helvetica","normal");y+=4};
    th();
    A.forEach(a=>{d.setFontSize(8.6);const tl=d.splitTextToSize(a.resumen.charAt(0).toUpperCase()+a.resumen.slice(1)+".",cw[2]-3);const h=Math.max(8,tl.length*3.9+3.8);if(chk(h))th();const yc=y+5;
      d.setFont("helvetica","bold");d.setFontSize(9.5);d.text(d.splitTextToSize(a.nom,cw[0]-2)[0],L+1.5,yc);d.setFont("helvetica","normal");d.setFontSize(9);d.text(String(a.n),L+cw[0]+cw[1]/2,yc,{align:"center"});
      d.setFontSize(8.6);d.setTextColor(60);d.text(tl,L+cw[0]+cw[1]+1.5,yc,{lineHeightFactor:1.25});d.setTextColor(0);
      const p=a.pct===null?null:Math.round(a.pct),k=semColor(p);d.setFont("helvetica","bold");d.setFontSize(9.5);d.setTextColor(...COL[k]);d.text(p===null?"-":p+" %",L+W-cw[3]/2,yc,{align:"center"});d.setTextColor(0);d.setFont("helvetica","normal");
      d.setDrawColor(225);d.line(L,y+h,L+W,y+h);d.setDrawColor(0);y+=h});
    y+=6}
  /* 4. cómo se calcula */
  chk(30);titulo(`${np++}. Cómo se calcula`);d.setFont("helvetica","normal");d.setFontSize(9);d.setTextColor(60);
  const tx=`Cada punto revisado vale: Cumple 1, Parcial 0,5 y No cumple 0; los N/A no cuentan. El puntaje a la fecha de cada ${K.uni} junta todos los puntos de todas sus visitas cerradas del período: puntos obtenidos dividido por puntos revisados (promedio ponderado: cada punto pesa lo mismo, así una visita con más puntos revisados pesa más). El puntaje general hace lo mismo con todas las visitas. En cada sección se cuentan solo los puntos de esa sección; un guion (-) es una sección que esa visita no revisó. El gráfico por visita junta la 1.ª visita de todos los ${K.unis}, la 2.ª, etc. (por orden de fecha), y su línea punteada es la meta de 90 %; las columnas 1.ª, 2.ª… también van por orden de fecha. Las visitas en curso y las anuladas no cuentan.`;
  const nl=d.splitTextToSize(tx,W);chk(nl.length*4+4);d.text(nl,L,y,{lineHeightFactor:1.25});y+=nl.length*4+3;d.setTextColor(0);
  const n=d.getNumberOfPages();const por=ME&&ME.nombre?`Emitido por ${ME.nombre} el ${fmtD(today())}`:`Emitido el ${fmtD(today())}`;
  for(let i=1;i<=n;i++){d.setPage(i);d.setFont("helvetica","normal");d.setFontSize(7.5);d.setTextColor(110);d.text(`Página ${i} de ${n}`,195,289,{align:"right"});d.text(por,15,289);d.setTextColor(0)}
  return d;
}
/* v316: informe PDF de «Consolidado», un grupo por informe (Lechería o Crianza) */
/* en una hoja: si no entra, se arma de nuevo con las filas más bajas (fino) */
function rkConsPdf(R,fino){
  const {jsPDF}=window.jspdf;const d=new jsPDF({unit:"mm",format:"a4"});const L=15,W=180;let y=10;const G=rkGrupoNom(R.grupo);
  const COL={v:[30,110,50],a:[150,110,20],r:[170,40,40],n:[110,110,110]},FILL={v:[226,240,224],a:[244,236,206],r:[246,222,222],n:[240,240,240]},AZ=[44,76,164],VE=[36,140,60],CA=[100,60,20],GR=[90,90,90],MED=[[201,162,39],[150,160,170],[184,115,51]];
  const sc=p=>semColor(p===null||p===undefined?null:Math.round(p)),chk=h=>{if(y+h>282){d.addPage();y=16;return true}return false};
  const F=(b,s,c)=>{d.setFont("helvetica",b?"bold":"normal");d.setFontSize(s);d.setTextColor(...(Array.isArray(c)?c:[c||0,c||0,c||0]))};
  const titulo=(t,sub)=>{chk(34);F(1,15,AZ);d.text(t,L,y);y+=4;d.setFillColor(...AZ);d.rect(L,y,W,0.7,"F");y+=5;if(sub){F(0,9.5,GR);const l=d.splitTextToSize(sub,W);d.text(l,L,y);y+=l.length*4.3+2}};
  try{d.addImage(MARCA,"PNG",L,y,22.5,20.3)}catch(e){}
  F(1,16,AZ);d.text("Ranking de cumplimiento · "+G,L+28,y+9);F(0,10.5,GR);d.text(`Predio y bodega en una sola nota · ${rkPerTxt(R.per,R)} · emitido el ${fmtD(today())}`,L+28,y+16);
  d.setFillColor(...AZ);d.rect(L,y+23.5,W*0.5,1.6,"F");d.setFillColor(...VE);d.rect(L+W*0.5,y+23.5,W*0.3,1.6,"F");d.setFillColor(...CA);d.rect(L+W*0.8,y+23.5,W*0.2,1.6,"F");y+=33;
  /* resumen */
  if(R.listo){const low=R.SEC.slice().sort((a,b)=>a.pct-b.pct)[0];d.setFillColor(242,245,248);d.roundedRect(L,y-2,W,29,2,2,"F");F(0,9,GR);d.text("Nota de "+G,L+4,y+3.5);F(1,24,COL[sc(R.gen)]);d.text(rkNum(R.gen)+" %",L+4,y+14);F(0,8.8,GR);d.text(`${R.tot} predios · ${R.nP+R.nB} visitas cerradas`,L+4,y+21.5);
    const KP=[["Primer lugar",R.con[0].u,rkNum(R.con[0].acc)+" %",COL.v],["Con 90 % o más",String(R.sobre),R.sobre===1?"predio":"predios",COL.v],["Bajo 80 %",String(R.bajo),R.bajo===1?"predio":"predios",R.bajo?COL.r:GR],["Sección más baja",low.nom,rkNum(low.pct)+" %",COL[sc(low.pct)]]],w0=(W-62)/KP.length;
    KP.forEach(([t,v,s2,c],i)=>{const x=L+62+i*w0;d.setFillColor(255);d.roundedRect(x,y,w0-1.5,23,1.5,1.5,"F");F(0,7.5,GR);d.text(t,x+(w0-1.5)/2,y+4.8,{align:"center"});let fs=v.length>4?10:17;F(1,fs,c);while(d.getTextWidth(v)>w0-4&&fs>6.5){fs-=0.5;d.setFontSize(fs)}d.text(v,x+(w0-1.5)/2,y+(v.length>4?13:14),{align:"center"});F(0,7.5,GR);d.text(s2,x+(w0-1.5)/2,y+19.5,{align:"center"})});y+=35}
  else{F(0,9.5,[110,80,10]);const l=d.splitTextToSize(`En preparación: ${R.con.length} de ${R.tot} predios tienen su visita de predio y su bodega cerradas. El ranking se arma cuando estén todos. ${R.falt.length===1?"Falta":"Faltan"}: ${rkLista(R.falt.map(x=>x.u).sort((a,b)=>a.localeCompare(b,"es")))}.`,W-8);d.setFillColor(250,243,222);d.roundedRect(L,y-2,W,l.length*4.4+6,2,2,"F");d.text(l,L+4,y+3.5);y+=l.length*4.4+12}
  /* tabla: un predio por fila y una sección por columna */
  const S=R.SEC,wN=R.listo?11:2,wU=36,wV=17,wT=17,wc=(W-wN-wU-wV-wT)/S.length;let fc=7.8;F(1,fc);while(fc>5.5&&S.some(z=>z.nom.split(" ").some(w=>d.getTextWidth(w)>wc-1)))F(1,fc-=0.2); /* que ninguna palabra se corte */
  const NL=S.map(z=>d.splitTextToSize(z.nom,wc-0.6)),hh=Math.max(...NL.map(l=>l.length),2)*3.5+4;
  titulo(R.listo?"1. Ranking":"1. Cómo va cada predio","Cada columna es una sección del check list. La bodega cuenta como una más. La nota es el promedio de las secciones del predio; un guion (-) es una sección que el predio no tiene o no se ha revisado.");
  const th=()=>{d.setFillColor(228,234,248);d.rect(L,y,W,hh,"F");F(1,7.8,30);if(R.listo)d.text("N.º",L+wN/2,y+hh/2+1.2,{align:"center"});d.text("Predio",L+wN+1.5,y+hh/2+1.2);const xv=L+wN+wU;d.text("Visitas",xv+wV/2,y+hh/2-0.4,{align:"center"});F(0,6.2,60);d.text("predio y bod.",xv+wV/2,y+hh/2+2.8,{align:"center"});F(1,7.8,30);
    F(1,fc,30);NL.forEach((l,i)=>d.text(l,xv+wV+i*wc+wc/2,y+hh/2+1.2-(l.length-1)*1.75,{align:"center"}));F(1,7.8,30);d.text("Nota",L+W-wT/2,y+hh/2+1.2,{align:"center"});y+=hh};
  chk(hh+20);th();
  const fila=x=>{const h=fino?7.4:8.8;if(chk(h))th();const xv=L+wN+wU,yc=y+h/2+1.2;if(R.listo){if(x.pos<=3){d.setFillColor(...MED[x.pos-1]);d.circle(L+wN/2,yc-1.4,3.2,"F");F(1,9,255)}else F(1,9,60);d.text(String(x.pos),L+wN/2,yc,{align:"center"})}
    F(1,9.6,20);d.text(d.splitTextToSize(x.u,wU-2)[0],L+wN+1.5,yc);F(0,9,60);d.text(x.sinBod?`${x.P.vis.length}`:`${x.P.vis.length} y ${x.B.vis.length}`,xv+wV/2,yc,{align:"center"});
    S.forEach((z,i)=>{const q=x.sec.find(a=>a.id===z.id),cx=xv+wV+i*wc;if(!q){if(z.id==="bodega"&&x.falta==="bodega"){F(1,7.4,[150,110,20]);d.text(x.enCurso?"En curso":"Falta",cx+wc/2,yc,{align:"center"})}else{F(0,9,170);d.text("-",cx+wc/2,yc,{align:"center"})}return}
      const k=sc(q.pct);d.setFillColor(...FILL[k]);d.roundedRect(cx+0.6,y+0.9,wc-1.2,h-1.8,1,1,"F");F(1,8.6,COL[k]);d.text(rkNum(q.pct)+" %",cx+wc/2,yc,{align:"center"})});
    if(x.acc!==null){F(1,11,COL[sc(x.acc)]);d.text(rkNum(x.acc)+" %",L+W-wT/2,yc,{align:"center"})}else{F(0,9,170);d.text("-",L+W-wT/2,yc,{align:"center"})}d.setDrawColor(225);d.line(L,y+h,L+W,y+h);y+=h};
  R.con.concat(R.falt).forEach(fila);
  { const h=fino?7.4:8.8;chk(h);d.setFillColor(244,246,250);d.rect(L,y,W,h,"F");const xv=L+wN+wU,yc=y+h/2+1.2;F(1,8.8,40);d.text("Promedio",L+wN+1.5,yc);S.forEach((z,i)=>{F(1,8.8,COL[sc(z.pct)]);d.text(rkNum(z.pct)+" %",xv+wV+i*wc+wc/2,yc,{align:"center"})});if(R.listo){F(1,10.5,COL[sc(R.gen)]);d.text(rkNum(R.gen)+" %",L+W-wT/2,yc,{align:"center"})}y+=h+5}
  if(R.listo&&R.disparejo){F(0,8.5,GR);d.setFont("helvetica","italic");d.text("No todos tienen la misma cantidad de visitas (columna «Visitas»).",L,y);y+=6}
  y+=3;
  /* qué se revisa */
  const A=rkConsAreas(R);titulo(`2. Qué se revisa (${A.length} secciones)`,"Promedio de los predios en cada sección. Los puntos, con su código y cómo verificarlos, están en el Excel.");
  A.forEach(a=>{F(0,8.4);const tl=d.splitTextToSize(a.resumen.charAt(0).toUpperCase()+a.resumen.slice(1)+".",98),h=Math.max(9.6,tl.length*3.7+(fino?2.8:3.2));chk(h);const yc=y+5.2,k=sc(a.z.pct);F(1,9.5,20);d.text(a.z.nom,L+1.5,yc);F(0,8,GR);d.text(`${a.n} puntos`,L+1.5,yc+3.6);
    F(0,8.4,60);d.text(tl,L+42,yc,{lineHeightFactor:1.22});d.setFillColor(236,239,243);d.roundedRect(L+143,yc-3,20,3.4,1,1,"F");d.setFillColor(...COL[k]);d.roundedRect(L+143,yc-3,20*a.z.pct/100,3.4,1,1,"F");F(1,9.5,COL[k]);d.text(rkNum(a.z.pct)+" %",L+W-1,yc,{align:"right"});d.setDrawColor(225);d.line(L,y+h,L+W,y+h);y+=h});
  y+=fino?4.5:6;F(0,8.2);
  const nl=d.splitTextToSize(`Cada punto revisado vale: Cumple 1, Parcial 0,5 y No cumple 0; los N/A no cuentan. Cada sección junta los puntos de todas sus visitas cerradas del período. La nota del predio es el promedio de sus secciones: todas pesan lo mismo y la bodega es una más, aunque tenga menos visitas.${R.grupo==="crianza"?" San Francisco tiene una sola lista de predio, así que su nota es el promedio de «Predio» y «Bodega».":""} El ranking se arma cuando todos los predios del grupo tienen su visita de predio y su bodega cerradas. Las visitas en curso y las anuladas no cuentan.`,W);chk(nl.length*3.55+2);F(1,9,60);d.text("Cómo se calcula",L,y);y+=4;F(0,8.2,80);d.text(nl,L,y,{lineHeightFactor:1.22});
  if(!fino&&d.getNumberOfPages()>1)return rkConsPdf(R,true);
  const n=d.getNumberOfPages(),por=ME&&ME.nombre?`Emitido por ${ME.nombre} el ${fmtD(today())}`:`Emitido el ${fmtD(today())}`;for(let i=1;i<=n;i++){d.setPage(i);F(0,7.5,110);d.text(`Página ${i} de ${n}`,195,289,{align:"right"});d.text(por,15,289)}
  return d;
}
async function rkPdf(){
  if(!window.jspdf){toast("No se pudo cargar el generador de PDF.");return}
  const R=rkDatos(rkTipo,rkPer,rkG(rkTipo));if(!R.con.length)return;toast("Preparando el informe…");
  let d;try{d=(R.tipo==="cons"?rkConsPdf:rkPdfBuild)(R)}catch(e){console.error(e);toast("No se pudo generar el informe: "+((e&&e.message)||e),8000);return} /* v242: con el motivo */
  await guardarPDF(d,rkArchivo(R,"pdf"),"Informe listo.");
}

/* ---------- Pantalla: un predio (visitas, hallazgos, Excel) ---------- */
/* ---------- v91: pantalla de un predio pensada para muchas visitas ----------
   - Dos pestañas: «Hallazgos» y «Visitas», para no tener que bajar por todos los hallazgos para llegar a las visitas.
   - Hallazgos en tarjetas cortas, primero los vencidos, con filtros: vencidos, vencen esta semana y sin plan de acción.
   - Visitas: gráfico del cumplimiento de las últimas visitas, las 5 más recientes a la vista y el resto con «Ver anteriores»,
     separadas por año. */
let clPTab=null,clHzF="todos",clHzQ="";const clVisTodas={};
const hzNorm=t=>String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s+/g," ").trim();
const hzCoincide=(q,txt)=>!q||hzNorm(q).split(" ").every(w=>txt.includes(w));
/* buscador de hallazgos: filtra en vivo, sin volver a dibujar la pantalla (así no se cierra el teclado) */
function hzBuscar(q){clHzQ=q;let n=0;document.querySelectorAll(".hzr[data-q]").forEach(r=>{const ok=hzCoincide(q,r.dataset.q);r.hidden=!ok;if(ok)n++});
  const z=document.getElementById("hznada");if(z)z.hidden=!!n}
function hzPlazo(h){const pz=h.plan&&h.plan.plazo||"",hoy=today();
  if(!pz)return{k:"sin",t:"Sin plazo"};
  if(pz<hoy)return{k:"venc",t:`Vencido el ${fmtD(pz)}`};
  if(pz<=sumarDias(hoy,7))return{k:"sem",t:`Vence el ${fmtD(pz)}`};
  return{k:"ok",t:`Plazo ${fmtD(pz)}`};
}
const hzSinPlan=h=>!(h.plan&&(h.plan.acc||h.plan.resp||h.plan.plazo));
const HZ_FILTROS=[["todos","Todos",()=>true],["venc","Vencidos",h=>hzPlazo(h).k==="venc"],["sem","Vencen esta semana",h=>hzPlazo(h).k==="sem"],["sinplan","Sin plan de acción",hzSinPlan]];
function hzFilaHTML(h){const pz=hzPlazo(h);
  const q=hzNorm([codigo(h.it),etqIt(h.it),h.it.txt,h.plan&&h.plan.resp,h.plan&&h.plan.acc,h.ultima&&h.ultima.obs,lblE(h.ultima.e,h.it)].join(" "));
  return `<button class="it hz hzb hzr ${h.ultima.e}" data-a="clHall" data-k="${esc(h.key)}" data-q="${esc(q)}"${hzCoincide(clHzQ,q)?"":" hidden"}><div class="nm"><span>${esc(etqIt(h.it))} · ${codigo(h.it)}</span><span class="chip ${h.ultima.e==="N"?"M":"R"}">${lblE(h.ultima.e,h.it)}</span></div>
    <div class="hzt">${esc(h.it.txt)}</div>
    <div class="hzq">${hzSinPlan(h)?`<span class="pz sinplan">Sin plan de acción</span>`:`<span class="pz ${pz.k}">${pz.t}</span>${h.plan.resp?`<span>${esc(h.plan.resp)}</span>`:""}`}${h.visitas>1?`<span>${h.visitas} visitas seguidas</span>`:""}</div></button>`;
}
function evolHTML(vv){
  const c=vv.filter(v=>v.estado==="cerrada").slice(-12);if(c.length<2)return"";
  const alto=p=>p===null?0:Math.min(100,Math.max(4,(p-40)/60*100));
  return `<div class="evo"><div class="evt"><span>Cumplimiento ${c.length<vv.filter(v=>v.estado==="cerrada").length?`de las últimas ${c.length} visitas`:"por visita"}</span><span class="evl">- - meta 90 %</span></div>
    <div class="evb">${c.map(v=>{const p=puntaje(v).pct,k=semColor(p);
      return `<button class="evc" data-a="clAbrir" data-id="${esc(v.id)}" aria-label="Visita ${esc(v.n)}, ${fmtD(v.fecha)}: ${p===null?"sin porcentaje":p+" %"}"><span class="evp ${k}">${p===null?"–":p}</span><span class="evr"><i class="${esc(k)}" style="height:${alto(p)}%"></i></span><span class="evn">V${esc(v.n)}</span></button>`}).join("")}</div></div>`;
}
function visitaFilaHTML(v){const sc=puntaje(v);const c=v.estado==="cerrada",an=!!v.anulada;
  /* fila corta: el estado de sincronización solo aparece si falta subir algo, y «Registrada por» solo si no fue el mismo revisor */
  const sy=chipSync(v),syOk=sy.includes("xp ok"),au=autoriaTxt(v),auOtro=au&&v.creadoPor&&quien(v.creadoPor)!==v.revisor;
  const by=`${syOk?"":sy}${an?` <span class="aut">Anulada el ${fmtD(v.anulada.fecha)} por ${esc(quien(v.anulada.por))}${v.anulada.motivo?`: ${esc(v.anulada.motivo)}`:""}</span>`:auOtro?` <span class="aut">${autoriaHTML(v)}</span>`:""}`.trim();
  return `<div class="card vcard${an?" anulada":""}"><button class="row" data-a="clAbrir" data-id="${esc(v.id)}">
      <span class="tag ${an?"none":c?"cerrada":"borrador"}">${an?"Anulada":c?"Cerrada":"En curso"}</span>
      <span class="who">Visita ${esc(v.n)}</span>
      <span class="where">${fmtD(v.fecha)}${v.revisor?` · ${esc(v.revisor)}`:""}${!c&&sc.rev?` · ${sc.rev} de ${itemsDe(v).length} ítems`:""}</span>
      <span class="st">${!an&&sc.pct!==null?`<b style="color:${SEM_INK[semColor(sc.pct)]}">${sc.pct} %</b>`:""}</span>
      ${by?`<span class="by">${by}</span>`:""}</button>
      <button class="vmenu" data-a="clVMenu" data-id="${esc(v.id)}" aria-label="Opciones de la visita ${esc(v.n)}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></button></div>`;
}
/* «⋯» de una visita: informe PDF y, según el caso, eliminar, anular o restaurar */
function clVMenu(v){if(!v)return;const c=v.estado==="cerrada",an=!!v.anulada;
  const ops=[["clPdf","Informe PDF"]];if(!c)ops.push(["clDel","Eliminar visita",1]);if(c&&esAdmin()&&!an)ops.push(["clReabrir","Reabrir visita"]);if(c&&esAdmin())ops.push(an?["clRestaurar","Restaurar visita"]:["clAnular","Anular visita",1]); /* v162: reabrir */
  const m=document.createElement("div");m.className="modal";
  m.innerHTML=`<div class="sheet vmsheet" role="dialog" aria-modal="true" aria-label="Visita ${esc(v.n)}"><h3>Visita ${esc(v.n)} · ${fmtD(v.fecha)}</h3><div class="vmops">${ops.map(o=>`<button class="btn${o[2]?" danger":""}" data-x="${o[0]}">${o[1]}</button>`).join("")}<button class="btn cancel" data-x="no">Cancelar</button></div></div>`;
  document.body.appendChild(m);
  m.addEventListener("click",e=>{e.stopPropagation();const t=e.target.closest&&e.target.closest("[data-x]");
    if(e.target===m||(t&&t.dataset.x==="no")){m.remove();return}
    if(!t)return;m.remove();Promise.resolve(clClick(t.dataset.x,{dataset:{id:v.id}})).catch(err=>{console.error(err);toast("Error: "+((err&&err.message)||err))})});
  const f=m.querySelector("[data-x]");if(f)f.focus();
}
function visitasListaHTML(p,vs){
  const L=vs.slice().reverse(),todas=!!clVisTodas[clTipo+"|"+p],ver=todas?L:L.slice(0,5),resto=L.length-ver.length;
  const anios=new Set(L.map(v=>String(v.fecha||"").slice(0,4)));let a0=null;
  const filas=ver.map(v=>{const a=String(v.fecha||"").slice(0,4);const h=anios.size>1&&a!==a0?`<div class="smsep vya">${a}</div>`:"";a0=a;return h+visitaFilaHTML(v)}).join("");
  return `<div class="list">${filas||`<div class="empty">Todavía no hay visitas.</div>`}</div>${resto?`<button class="btn vmas" data-a="clVisTodas">Ver ${resto===1?"la visita anterior":`las ${resto} visitas anteriores`}</button>`:""}`;
}
function renderCLPredio(){
  const p=clPredio,vs=visitasDe(p),ab=visitaAbierta(p),H=Object.values(hallazgos(p)),ha=H.filter(h=>h.estado==="abierto");const vv=validas(p);
  const tab=clPTab||(ha.length?"hz":"vis");
  const cerr=H.filter(h=>h.estado==="cerrado").length;
  const orden=x=>{const k=hzPlazo(x).k;return({venc:0,sem:1,ok:2,sin:3})[k]};
  ha.sort((a,b)=>(orden(a)-orden(b))||String(a.plan.plazo||"9").localeCompare(String(b.plan.plazo||"9"))||String(codigo(a.it)).localeCompare(String(codigo(b.it))));
  const f=HZ_FILTROS.find(x=>x[0]===clHzF)||HZ_FILTROS[0],cuenta=x=>ha.filter(x[2]).length;
  const hzVis=ha.filter(f[2]);
  const nVis=hzVis.filter(h=>hzCoincide(clHzQ,hzNorm([codigo(h.it),etqIt(h.it),h.it.txt,h.plan&&h.plan.resp,h.plan&&h.plan.acc,h.ultima&&h.ultima.obs,lblE(h.ultima.e,h.it)].join(" ")))).length;
  const panelHz=ha.length?`${ha.length>8?`<div class="hzbus"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="hzbus" type="search" value="${esc(clHzQ)}" placeholder="Buscar: texto, código o responsable" aria-label="Buscar hallazgo" autocomplete="off" enterkeyhint="search"></div>`:""}${ha.length>3?`<div class="hzfs" role="group" aria-label="Filtrar hallazgos">${HZ_FILTROS.filter(x=>x[0]==="todos"||cuenta(x)||x[0]===f[0]).map(x=>`<button class="hzf${x[0]==="venc"?" rr":x[0]==="sem"?" aa":""}" data-a="clHzF" data-f="${x[0]}" aria-pressed="${x[0]===f[0]}">${x[1]} <b>${cuenta(x)}</b></button>`).join("")}</div>`:""}
      ${hzVis.map(hzFilaHTML).join("")}${hzVis.length?`<div class="empty" id="hznada"${nVis?" hidden":""}>Ningún hallazgo coincide con la búsqueda.</div>`:`<div class="empty">No hay hallazgos en este filtro.</div>`}
      <p class="note">Ítems en Parcial o No cumple en la última visita cerrada. Se cierran solos cuando en una visita posterior quedan en Cumple.${cerr?` Ya se han corregido ${cerr}.`:""}${hzRetTxt(H)}</p>`
    :`<div class="empty">${vv.filter(v=>v.estado==="cerrada").length?`No hay hallazgos abiertos.${cerr?` Se han corregido ${cerr}.`:""}${hzRetTxt(H)}`:"Aún no hay visitas cerradas."}</div>`;
  const panelVis=`${evolHTML(vv)}${visitasListaHTML(p,vs)}
    <h2>Archivos en OneDrive</h2>
    <p class="note" style="margin-top:0">Carpeta <b>Check list de cumplimiento / ${KC().carpeta} / ${esc(p)}</b>: un Excel con todas las visitas (una columna por visita, hoja de hallazgos y hoja de fotos con enlaces) y una carpeta por visita con sus fotos y el informe PDF. El Excel se actualiza solo al cerrar una visita.</p>
    <div class="btns" style="margin-top:8px"><button class="btn" data-a="clXlsx" data-p="${esc(p)}" ${vv.some(v=>v.estado==="cerrada")&&DB?"":"disabled"}>Actualizar Excel ahora</button></div>
    ${esAdmin()?`${disTip("mnvis","En el «⋯» de una visita cerrada puedes <b>anularla</b>: deja de contar para los hallazgos y el porcentaje, pero queda registrada. Se puede restaurar.")}`:""}`;
  return `<div class="top"><div class="in"><div class="bar" style="padding-bottom:10px">${clPVolver==="rk"?`<button class="back" data-a="clRk">Ranking</button>`:`<button class="back" data-a="${KC().act}">${KC().Unis}</button>`}<div class="ttl">${clTipo==="bodega"?"Bodega · ":clTipo==="camionetas"?"Camioneta · ":clTipo==="huespedes"?"Casa de huéspedes · ":""}${esc(p)}</div>${estadoChip()}</div></div></div>
  <main class="wrap"><div class="pendslot">${slotHTML()}</div>
    <h1>${esc(p)}</h1>${clTipo==="camionetas"?`<p class="lead" style="margin-top:-6px">${esc(cmDesc(p))}</p>`:""}
    <div class="start" style="grid-template-columns:1fr">
      ${ab?`<button class="big dev acc" data-a="clAbrir" data-id="${esc(ab.id)}"><strong>Continuar visita ${esc(ab.n)}</strong><span>Iniciada el ${fmtD(ab.fecha)}${ab.revisor?` por ${esc(ab.revisor)}`:""} · ${puntaje(ab).rev} de ${itemsDe(ab).length} ítems</span></button>`
          :`<button class="big ent acc" data-a="clNueva" data-p="${esc(p)}"><strong>Nueva visita</strong><span>${vs.length?`Será la visita ${esc(Math.max(...vs.map(v=>+v.n||0))+1)}`:`Primera visita a esta ${clTipo==="camionetas"?"camioneta":"unidad"}`.replace("esta unidad","este predio")}</span></button>`}
    </div>
    <div class="smord dos ptabs" role="tablist"><button role="tab" data-a="clPTab" data-t="hz" aria-selected="${tab==="hz"}">Hallazgos <b>${ha.length}</b></button><button role="tab" data-a="clPTab" data-t="vis" aria-selected="${tab==="vis"}">Visitas <b>${vs.length}</b></button></div>
    <div class="ppanel">${tab==="hz"?panelHz:panelVis}</div>
  </main>`;
}

/* ---------- Pantalla: la visita ---------- */
function clItemHTML(it){
  if(clColapsado(clv,it.key))return clItemCortoHTML(it);
  const v=clv,r=v.items[it.key]||{},prev=visitaAnterior(v),pr=prev&&prev.items&&prev.items[it.key],ro=clRO();
  const antes=pr&&pr.e?pr:null;
  const mejor=antes&&r.e&&esHallazgo(antes.e)&&r.e==="C",peor=antes&&r.e&&antes.e==="C"&&esHallazgo(r.e),sigue=antes&&r.e&&esHallazgo(antes.e)&&esHallazgo(r.e);
  const prevHTML=antes?`<div class="prev ${antes.e}"><span class="chip ${antes.e==="N"?"M":antes.e==="P"?"R":antes.e==="C"?"B":"none"}">Visita ${esc(prev.n)}: ${lblE(antes.e,it)}</span>${antes.obs?`<span class="pobs">${esc(antes.obs)}</span>`:""}${(antes.fotos||[]).length?`<div class="strip">${antes.fotos.map(f=>thumb(f,it.key,false,true)).join("")}</div>`:""}${mejor?`<span class="res ok">Corregido</span>`:peor?`<span class="res bad">Empeoró</span>`:sigue?`<span class="res bad">Sigue sin corregirse</span>`:""}</div>`:"";
  const fotos=(r.fotos||[]);const canAdd=!ro&&fotos.length<MAXF;
  const plan=(esHallazgo(r.e)||(!r.e&&(r.acc||r.resp||r.plazo)))?`<div class="plan">
    <input class="obs" data-clf="acc" data-k="${esc(it.key)}" value="${esc(r.acc)}" placeholder="Acción correctiva" ${ro?"disabled":""}>
    <div class="plan2"><select data-clf="resp" data-k="${esc(it.key)}" aria-label="Responsable" ${ro?"disabled":""}><option value="">Responsable</option>${respDe(tipoDe(v)).map(x=>`<option ${r.resp===x?"selected":""}>${x}</option>`).join("")}</select><input type="date" data-clf="plazo" data-k="${esc(it.key)}" value="${esc(r.plazo||"")}" aria-label="Plazo" ${ro?"disabled":""}></div></div>`:"";
  const falta=tipoDe(v)==="camionetas"&&cmEntrega(v,it.key)==="si"&&r.e==="N";
  return `<div class="it cli${peor||sigue||falta?" worse":""}${it.key===clFocoDe(v)?" cli-actual":""}" id="cli-${it.key}">
    <div class="nm"><span class="cod">${codigo(it)}${it.star?' <span class="star" title="Ítem clave"><svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.8z"/></svg></span>':""}</span>${canAdd?`<span class="addms">${ESCRITORIO()?`<label class="addf addm">${ICO_GAL}<span>Subir foto</span><input class="vh" type="file" accept="image/*" multiple data-clfoto="${esc(it.key)}"></label>`:`<label class="addf addm">${ICO_CAM}<span>Cámara</span><input class="vh" type="file" accept="image/*" capture="environment" data-clfoto="${esc(it.key)}"></label><label class="addf addm gal">${ICO_GAL}<span>Galería</span><input class="vh" type="file" accept="image/*" multiple data-clfoto="${esc(it.key)}"></label>`}</span>`:`<span class="grp">${esc(it.group)}</span>`}</div>
    <div class="txt">${esc(it.txt)}</div>
    <div class="ref">${esc(it.prot)}${it.evid?` · <i>${esc(it.evid)}</i>`:""}</div>
    ${prevHTML}
    ${CL_PAT.includes(it.key)?clPatHTML(v,it,r,ro):""}
    ${(()=>{const en=tipoDe(v)==="camionetas"?cmEntrega(v,it.key):null;if(en===null)return"";return `<div class="cment"><span class="chip ${en==="si"?"B":en==="no"?"M":"none"}">Acta de entrega: ${en==="si"?"Sí":en==="no"?"No":"sin dato"}</span>${en==="no"?`<span class="note" style="margin:0">No se entregó: si sigue sin estar, marca N/A.</span>`:""}</div>`})()}
    <div class="seg seg4" role="group">${["C","P","N","NA"].map(e=>`<button data-a="clRate" data-k="${esc(it.key)}" data-e="${esc(e)}" aria-pressed="${r.e===e}" ${ro?"disabled":""}><span class="sgi" aria-hidden="true">${CL_ICO[e]}</span><span class="sgt">${lblE(e,it)}</span></button>`).join("")}</div>
    ${fotos.length?`<div class="fotos"><div class="strip">${fotos.map(f=>ro?thumb(f,it.key,true,false):`<span class="thw">${thumb(f,it.key,true,false)}<button class="thx" data-a="clDelFoto" data-ref="${esc(f)}" data-k="${esc(it.key)}" aria-label="Eliminar foto">✕</button></span>`).join("")}</div></div>`:""}
    ${r.e||r.obs||ro?`<input class="obs" data-clf="obs" data-k="${esc(it.key)}" value="${esc(r.obs)}" placeholder="Observación" ${ro?"disabled":""}>`:""}
    ${plan}
  </div>`;
}
/* v113: datos de la camioneta en la revisión: acta, predio y kilometraje actual */
function cmInfoHTML(v,ro){const a=actaPatente(v.predio),ve=(a&&a.veh)||{},i=cmKmInfo(v);
  return `<div class="info cminfo"><b>${esc(v.predio)}</b>${a?` · ${esc([ve.tipoVeh,ve.marca,ve.modelo,ve.anio].filter(Boolean).join(" "))}<br><span class="note" style="margin:0">Acta de entrega del ${fmtD(a.fecha)}${a.conductor?` a ${esc(a.conductor)}`:""}${ve.km?` · ${kmNum(ve.km).toLocaleString("es-CL")} km`:""}</span> <button class="lnk" data-a="axOpen" data-id="${esc(a.id)}">Ver acta</button>`:`<br><span class="note" style="margin:0">No hay acta de entrega de esta camioneta en la app.</span>`}</div>
  <div class="grid2"><div class="f"><label for="cmkm">Kilometraje actual</label><input id="cmkm" data-clenc="km" inputmode="numeric" value="${esc(v.km||"")}" placeholder="Lo que marca el tablero" ${ro?"disabled":""}></div>
    <div class="f"><label for="cmpre">Predio</label><select id="cmpre" data-clenc="predioCampo" ${ro?"disabled":""}><option value="">Elige</option>${(typeof AX_PREDIOS!=="undefined"?AX_PREDIOS:PREDIOS).map(p=>`<option ${v.predioCampo===p?"selected":""}>${esc(p)}</option>`).join("")}${v.predioCampo&&!(typeof AX_PREDIOS!=="undefined"?AX_PREDIOS:PREDIOS).includes(v.predioCampo)?`<option selected>${esc(v.predioCampo)}</option>`:""}</select></div></div>
  <p class="note" id="cmkmtx" style="margin-top:-4px">${esc(cmKmTxt(i))}</p>`}
function clProgHTML(){const sc=puntaje(clv),T=itemsDe(clv).length;const pct=Math.round(sc.rev/T*100);return `<div class="prog" id="clprog"><span>${sc.rev} de ${T} revisados</span><span class="meter"><i style="width:${pct}%"></i></span><span>${sc.pct!==null?`${sc.pct} % cumpl.`:""}</span></div>`}
function renderCLV(){
  const v=clv,prev=visitaAnterior(v),ro=clRO();const TODOS=itemsDe(v),KV=CLK[tipoDe(v)];
  const AR=areasVis(tipoDe(v)).filter(a=>TODOS.some(i=>i.area===a.id));if(AR.length&&!AR.some(a=>a.id===clArea))clArea=AR[0].id;
  const areaItems=TODOS.filter(i=>i.area===clArea);
  /* v136 (M-09): «Hallazgos anteriores» = hallazgos abiertos de las visitas cerradas (no solo de la visita anterior) */
  const HZ=hallazgos(v.predio,tipoDe(v)),hzAb=k=>!!(HZ[k]&&HZ[k].estado==="abierto");
  const items=areaItems.filter(it=>{const r=v.items[it.key]||{};
    if(clFiltro==="pend")return!r.e;if(clFiltro==="hall")return hzAb(it.key);if(clFiltro==="mal")return esHallazgo(r.e);return true});
  const tabs=AR.map(a=>{const sc=puntaje(v,i=>i.area===a.id);const tot=TODOS.filter(i=>i.area===a.id).length;return `<button role="tab" class="tab${tot&&sc.rev===tot?" lista":""}" data-a="clArea" data-area="${esc(a.id)}" aria-selected="${a.id===clArea}">${esc(a.name)}<small>${tot&&sc.rev===tot?"✓ ":""}${sc.rev}/${tot}</small></button>`}).join("");
  const nHall=areaItems.filter(it=>hzAb(it.key)).length;
  const groups=[];items.forEach(it=>{const g=groups.find(x=>x.b===it.sheet&&x.g===it.group);if(g)g.items.push(it);else groups.push({b:it.sheet,fam:it.fam,g:it.group,items:[it]})});
  const body=(clArea==="hu-ban"?chNotaHTML():"")+groups.map(g=>`${g.b==="ch"&&g.g==="Baños y servicios higiénicos"&&clArea==="casa"?chNotaHTML():""}<section class="sec">${g.b==="ch"?(clArea==="casa"?`<h3>${esc(g.g)}</h3>`:""):`<h3>${g.b==="cm"?"":esc(g.fam)+" · "}${esc(g.g)}</h3>`}${g.g==="Camionetas"?camionetasPanel(v):""}${g.items.map(clItemHTML).join("")}</section>`).join("")||`<div class="empty">${clFiltro==="pend"?"Todo revisado en esta área.":clFiltro==="hall"?"No hay hallazgos de la visita anterior en esta área.":"Nada que mostrar."}</div>`;
  return `<div class="top"><div class="in">
    <div class="bar"><button class="back" data-a="clPredioBack">${esc(v.predio)}</button><div class="ttl">Visita ${esc(v.n)}</div>${estadoChip()}</div>
    ${AR.length>1?`<nav class="tabs" role="tablist" aria-label="Áreas">${tabs}</nav>`:""}</div></div>
  <main class="wrap"><div class="pendslot">${slotHTML()}</div>
    ${v.anulada?`<div class="info netbox"><b>Visita anulada</b> el ${fmtD(v.anulada.fecha)} por ${esc(quien(v.anulada.por))}${v.anulada.motivo?`: ${esc(v.anulada.motivo)}`:""}. No cuenta para los hallazgos ni el porcentaje.</div>`:ro?`<div class="info lock">Visita cerrada el ${fmtD(v.cerrada)}. Ya no se puede modificar.</div>`:""}
    ${!v.anulada&&v.estado!=="cerrada"&&v.reabierta&&v.reabierta.length?(()=>{const r=v.reabierta[v.reabierta.length-1];return `<div class="info">Visita reabierta el ${fmtD(r.fecha)} por ${esc(quien(r.por))}${r.motivo?`: ${esc(r.motivo)}`:""}. Al cerrarla de nuevo se actualizan el informe PDF y el Excel.</div>`})():""}
    ${v.traspaso?`<div class="info">Traspasada desde la visita ${esc(v.traspaso.n)} del Check list de visitas, donde se revisó la bodega.</div>`:VIS["bod-"+v.id]?`<div class="info">Lo revisado de bodega en esta visita está ahora en el Check list de bodega (visita ${VIS["bod-"+v.id].n}). <button class="lnk" data-a="clAbrir" data-id="bod-${esc(v.id)}">Abrir</button></div>`:""}
    ${clEncHTML(v,ro,KV)}
    ${tipoDe(v)==="camionetas"?cmInfoHTML(v,ro):""}
    ${prev?`<p class="note" style="margin-top:0">Comparando con la visita ${esc(prev.n)} (${fmtD(prev.fecha)}).</p>`:`<p class="note" style="margin-top:0">Primera visita a ${tipoDe(v)==="camionetas"?"esta camioneta":"este predio"}: no hay comparación anterior.</p>`}
    ${clProgHTML()}
    ${ro?"":disUnoSwitchHTML()}
    <div class="filt"${DIS.uno&&!ro?" hidden":""}>${[["all","Todos"],["pend",`Sin revisar${(()=>{const n=areaItems.filter(i=>!(v.items[i.key]||{}).e).length;return n?` (${n})`:""})()}`],["hall",`Hallazgos anteriores${nHall?` (${nHall})`:""}`],["mal","Parcial / No cumple"]].map(([k,t])=>`<button class="fb" data-a="clFiltro" data-f="${esc(k)}" aria-pressed="${clFiltro===k}">${t}</button>`).join("")}</div>
    <h1 class="ds-f-seccion">${esc(AREA_NAME[clArea])}</h1>
    ${clArea==="casa"&&tipoDe(v)==="visitas"?chCasaHTML(v,ro):""}
    ${DIS.uno&&!ro?disUnoHTML(v):body}
    ${tipoDe(v)==="huespedes"||(clArea==="casa"&&!v.sinCasa)?chResHTML(v,ro):""}
    <div class="btns">${ro?`<button class="btn" data-a="clPdf" data-id="${esc(v.id)}">Informe PDF</button><button class="btn pri" data-a="clPredioBack">Volver al predio</button>`:`<button class="btn" data-a="clPdf" data-id="${esc(v.id)}">Informe PDF (borrador)</button><button class="btn pri" data-a="clCerrar">Cerrar visita</button>`}</div>
    ${ro?"":`<div class="btns" style="margin-top:10px"><button class="btn danger" data-a="clDel" data-id="${esc(v.id)}" style="border-color:var(--m-ink);color:var(--m-ink)">Eliminar esta visita</button></div>${disTip("cldel",`Si la abriste por error, elimínala: se borran sus respuestas y fotos. Para salir sin cerrar, usa «${esc(v.predio)}» arriba; la visita queda en curso.`)}`}
  </main>${clBarHTML()}`;
}
function clRefreshItem(v,k){if(clv!==v||view!=="clv")return;const el=$("#cli-"+k);const it=itemDe(v,k);if(el&&it)el.outerHTML=clItemHTML(it);const p=$("#clprog");if(p)p.outerHTML=clProgHTML();const cb=$("#clbar");if(cb)cb.outerHTML=clBarHTML();const fp=document.querySelector('[data-a="clFiltro"][data-f="pend"]');if(fp){const n=itemsDe(v).filter(i=>i.area===clArea&&!(v.items[i.key]||{}).e).length;fp.textContent="Sin revisar"+(n?` (${n})`:"")}}

/* v151: nota normativa (área de baños) y resultado de la inspección de una casa de huéspedes */
function chNotaHTML(){return `<details class="info chnota"><summary><b>Nota normativa: baños separados para hombres y mujeres</b></summary><p>${esc(CH_NOTA)}</p></details>`}
function chResHTML(v,ro){const ev=tipoDe(v)==="huespedes"||chEval(v),pr=chResProp(v),r=CH_RES[v.resultado]?v.resultado:ev?pr:"",elegido=CH_RES[v.resultado]&&v.resultado!==pr; /* v152: sin puntos respondidos, todavía no propone */
  const nN=chItems(v).filter(i=>esHallazgo(((v.items||{})[i.key]||{}).e)).length; /* v164 */
  return `<section class="sec chres" id="chres"><h3>Resultado de inspección</h3>
    <div class="reps chreps" role="group" aria-label="Resultado de inspección">${Object.entries(CH_RES).map(([k,t])=>`<button data-a="clRes" data-r="${k}" aria-pressed="${r===k}" class="chr-${k}" ${ro?"disabled":""}>${esc(t)}</button>`).join("")}</div>
    <p class="note" style="margin:6px 0 0">${elegido?`Elegido por quien revisa. La app propone «${esc(CH_RES[pr])}». ${ro?"":`<button class="lnk" data-a="clRes" data-r="">Usar lo que propone la app</button>`}`:(ev?`Propuesto por la app: ${nN?`hay ${nN} ${nN===1?"punto":"puntos"} en Parcial o No cumple`:"ningún punto en Parcial o No cumple"}. Si hay riesgos que requieren medidas inmediatas, elige «No conforme».`:"La app lo propone cuando respondas los puntos de la casa.")}</p></section>`}
/* v152: arriba de la sección Casa de huéspedes de una visita: datos de la casa y «no tiene casa» */
function chCasaHTML(v,ro){const L=chItems(v),sin=L.filter(i=>!((v.items||{})[i.key]||{}).e).length,opc=(k,O)=>`<option value="">Elige</option>${O.map(x=>`<option ${v[k]===x?"selected":""}>${esc(x)}</option>`).join("")}`;
  if(v.sinCasa){const nA=v.estado==="cerrada"?0:chOcupActas(v.predio).length;return `<div class="info chsin" id="chcasa-box"><b>Este predio no tiene casa de huéspedes</b><br>Los ${L.length} puntos quedaron en N/A${v.sinCasaDe?` porque en la visita ${esc(v.sinCasaDe)} tampoco tenía`:""}. ${ro?"":`<button class="lnk" data-a="clConCasa">Sí tiene casa: revisarla</button>`}${nA?`<br><b class="chop-mas">Ojo: hay ${nA} ${nA===1?"acta":"actas"} de entrega de casa de huéspedes de este predio sin devolución.</b>`:""}</div>`}
  return `<div class="chcasa" id="chcasa-box"><div class="grid2"><div class="f"><label for="chcasa">Casa</label><input id="chcasa" data-clenc="casa" value="${esc(v.casa||"")}" placeholder="Si hay más de una, cuál" ${ro?"disabled":""}></div>
    <div class="f"><label for="chcap">Capacidad (personas)</label><input id="chcap" data-clenc="capacidad" inputmode="numeric" value="${esc(v.capacidad||"")}" placeholder="Ej.: 6" ${ro?"disabled":""}></div></div>
    <div class="grid2"><div class="f"><label for="chuso">Tipo de uso</label><select id="chuso" data-clenc="uso" ${ro?"disabled":""}>${opc("uso",["Huéspedes","Trabajadores","Mixto"])}</select></div>
    <div class="f"><label for="chocu">Ocupación</label><select id="chocu" data-clenc="ocup" ${ro?"disabled":""}>${opc("ocup",["Hombres","Mujeres","Mixta"])}</select></div></div>
    ${ro||!sin?"":`<div class="btns" style="margin-top:4px"><button class="btn" data-a="clSinCasa">Este predio no tiene casa de huéspedes</button></div>`}
    ${chOcupHTML(v,ro)}</div>`}
/* v160: personas en la casa de huéspedes: las actas de entrega de vivienda «Casa de huéspedes» cerradas del predio sin devolución vigente,
   más las agregadas a mano en la visita (sin acta). Marcas: v.huespE {"a:<acta>":{esta}}; agregadas: v.huespX; al cerrar: v.huespFoto */
function chOcupActas(predio){try{return Object.values(ACTAS||{}).filter(a=>a&&a.tipo==="entrega"&&!a.anulada&&a.estado==="cerrada"&&esHuesp(a)&&predioDe(a)===predio&&!devVig(a))
  .sort((a,b)=>String(a.vivienda||"").localeCompare(String(b.vivienda||""),"es")||String(a.trabajador||"").localeCompare(String(b.trabajador||""),"es"))}catch(e){return []}}
function chOcupantes(v){if(v.estado==="cerrada"&&Array.isArray(v.huespFoto))return v.huespFoto;const M=v.huespE||{};
  return chOcupActas(v.predio).map(a=>{const m=M["a:"+a.id]||{};return {k:"a:"+a.id,actaId:a.id,nombre:a.trabajador||"",rut:a.rut||"",vivienda:a.vivienda||"",desde:a.fecha||"",esta:m.esta===true?true:m.esta===false?false:null,sinActa:false}})
    .concat((v.huespX||[]).map(x=>({k:"m:"+x.id,id:x.id,nombre:x.nombre||"",rut:x.rut||"",vivienda:x.vivienda||"",desde:"",esta:true,sinActa:true})))}
const chOcupTxt=x=>x.sinActa?"Sin acta de entrega":x.esta===true?"Está":x.esta===false?"Ya no está: falta el acta de devolución":"Sin marcar";
function chOcupHTML(v,ro){const L=chOcupantes(v),cerrada=v.estado==="cerrada",n=L.filter(x=>x.esta!==false).length,sin=L.filter(x=>x.sinActa).length,cap=+v.capacidad||0;
  const fila=x=>`<div class="chop${x.esta===false?" fuera":""}"><div class="chop-t"><b>${esc(x.nombre||"Sin nombre")}</b><small>${esc([x.vivienda||"Vivienda sin indicar",x.desde?"desde el "+fmtD(x.desde):""].filter(Boolean).join(" · "))}</small>
    ${x.sinActa?`<span class="chop-av sin">Sin acta de entrega</span>`:x.esta===false?`<span class="chop-av">Falta el acta de devolución de la vivienda.${x.actaId&&!cerrada?` <button type="button" class="lnk" data-a="open" data-id="${esc(x.actaId)}">Ver acta</button>`:""}</span>`:""}</div>
    ${x.sinActa?(ro?"":`<button type="button" class="lnk chop-q" data-a="clOcupQuitar" data-id="${esc(x.id)}">Quitar</button>`)
      :`<div class="reps r2 chop-e" role="group" aria-label="${esc(x.nombre)}"><button type="button" data-a="clOcup" data-k="${esc(x.k)}" data-e="si" aria-pressed="${x.esta===true}" ${ro?"disabled":""}>Está</button><button type="button" data-a="clOcup" data-k="${esc(x.k)}" data-e="no" aria-pressed="${x.esta===false}" ${ro?"disabled":""}>Ya no está</button></div>`}</div>`;
  return `<div class="chocup" id="chocup"><h4>Personas en la casa</h4>
    <p class="note" style="margin:0 0 8px">${cerrada?"Como quedó al cerrar la visita.":`Según las actas de entrega de casa de huéspedes de ${esc(v.predio)} que no tienen devolución. Marca si cada persona sigue en la casa.`}</p>
    ${L.length?L.map(fila).join(""):`<div class="empty" style="margin:0 0 8px">${cerrada?"No se registraron personas.":"No hay actas de entrega de casa de huéspedes abiertas en este predio."}</div>`}
    ${L.length?`<p class="chop-res">${n} ${n===1?"persona":"personas"} en la casa${sin?` · ${sin} sin acta de entrega`:""}${cap&&n>cap?` · <b class="chop-mas">más que la capacidad (${cap})</b>`:""}</p>`:""}
    ${ro?"":`<div class="btns" style="margin-top:6px"><button type="button" class="btn" data-a="clOcupAgregar">+ Agregar persona sin acta</button></div>`}</div>`}
/* v152: una visita en curso creada sin la sección Casa de huéspedes la recibe al abrirla (solo quien la creó) */
function chAgregarSeccion(v){try{if(!v||tipoDe(v)!=="visitas"||v.estado==="cerrada"||v.anulada||!v.catalogo||!ME||!v.creadoPor||v.creadoPor.id!==ME.id)return false;
  if(v.catalogo.some(r=>r[1]==="casa"||esAreaHu(r[1])))return false;const add=catalogoActivo().filter(i=>i.area==="casa").map(compactar);if(!add.length)return false;
  v.catalogo=v.catalogo.concat(add);v.actualizado=new Date().toISOString();saveVis(v);return true}catch(e){console.warn("casa",e);return false}}
/* ---------- Detalle de un hallazgo ---------- */
function clHallazgoModal(p,k){
  const H=hallazgos(p)[k];const it=(H&&H.it)||CL_BYKEY[k];if(!it)return;const vs=visitasDe(p).filter(v=>v.estado==="cerrada");const ab=visitaAbierta(p);
  const hist=vs.map(v=>{const r=v.items&&v.items[k];if(!r||!r.e)return"";const fotos=(r.fotos||[]);const cls=r.e==="N"?"M":r.e==="P"?"R":r.e==="C"?"B":"none";
    return `<div class="hh ${r.e}"><div class="hhl"><span class="chip ${cls}">${lblE(r.e,it)}</span><b>Visita ${esc(v.n)}</b><span class="hhd">${fmtD(v.fecha)}${v.revisor?` · ${esc(v.revisor)}`:""}</span></div>
      ${clObs(r)?`<div class="hho">${esc(clObs(r))}</div>`:""}
      ${(r.acc||r.resp||r.plazo)&&esHallazgo(r.e)?`<div class="hhp">${r.acc?`<b>Acción:</b> ${esc(r.acc)}. `:""}${r.resp?`<b>Resp.:</b> ${esc(r.resp)}. `:""}${r.plazo?`<b>Plazo:</b> ${fmtD(r.plazo)}`:""}</div>`:""}
      ${fotos.length?`<div class="strip">${fotos.map(f=>thumb(f,k,false,false)).join("")}</div>`:""}
      <div class="hhb"><button class="mini" data-m="visita" data-id="${esc(v.id)}">Abrir visita ${esc(v.n)}</button></div></div>`}).filter(Boolean).reverse().join("");
  const estado=H?(H.estado==="abierto"?`<span class="xp camb">Abierto desde la visita ${H.desde.v} (${fmtD(H.desde.fecha)})${H.visitas>1?` · ${H.visitas} visitas seguidas`:""}</span>`:H.estado==="cerrado"?`<span class="xp ok">Corregido en la visita ${H.cerrado.v} (${fmtD(H.cerrado.fecha)})</span>`:H.estado==="retirado"?`<span class="xp neu">Punto retirado del check list</span>`:`<span class="xp ok">Sin hallazgo</span>`):"";
  const m=document.createElement("div");m.className="modal";
  m.innerHTML=`<div class="sheet hzs" role="dialog" aria-modal="true" aria-label="Detalle del hallazgo">
    <div class="nm"><span class="cod">${codigo(it)}${it.star?' <span class="star"><svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.8z"/></svg></span>':""} · ${esc(it.areaName)}</span><button class="thx" data-m="close" aria-label="Cerrar" style="position:static">✕</button></div>
    <h3 style="margin:4px 0 6px">${esc(it.txt)}</h3>
    <p class="ref" style="margin:0 0 8px;font-size:13px;color:var(--muted)">${it.sheet==="cm"?"":esc(it.fam)+" · "}${esc(it.group)}<br>${esc(it.prot)}${it.evid?` · <i>${esc(it.evid)}</i>`:""}</p>
    <div style="margin-bottom:10px">${estado}</div>
    ${H&&H.estado==="abierto"&&(H.plan.acc||H.plan.resp||H.plan.plazo)?`<div class="info" style="margin:0 0 12px"><b>Plan de acción vigente</b><br>${H.plan.acc?`${esc(H.plan.acc)}<br>`:""}${H.plan.resp?`Responsable: ${esc(H.plan.resp)}`:""}${H.plan.plazo?` · Plazo: <span class="${H.plan.plazo<today()?"venc":""}">${fmtD(H.plan.plazo)}${H.plan.plazo<today()?" (vencido)":""}</span>`:""}</div>`:""}
    <h4 class="lx-h2" style="margin:0 0 8px">Historial</h4>
    <div class="hhist">${hist||`<div class="empty">Sin evaluaciones en visitas cerradas.</div>`}</div>
    <div class="btns">${ab?`<button class="btn pri" data-m="visita" data-id="${esc(ab.id)}" style="flex:1">Ir a la visita ${esc(ab.n)} en curso</button>`:`<button class="btn pri" data-m="nueva" style="flex:1">Nueva visita para revisarlo</button>`}</div>
  </div>`;
  document.body.appendChild(m);document.body.style.overflow="hidden";
  const close=()=>{m.remove();document.body.style.overflow=""};
  m.addEventListener("click",async e=>{const t=e.target.closest("[data-m],[data-a]");if(e.target===m){close();return}if(!t)return;
    if(t.dataset.a==="foto"){e.stopPropagation();const src=fotoSrc(t.dataset.ref);if(!src){toast("La foto todavía se está descargando.");return}
      if(typeof visorAbrir==="function"){VIS_GAL=visGaleria(t);visorAbrir({ref:t.dataset.ref,titulo:codigo(it),sub:it.txt,alt:it.txt});return} /* v151: visor de la v150 */
      const z=document.createElement("div");z.className="modal";z.style.zIndex="60";z.innerHTML=`<div class="sheet"><img src="${esc(src)}" alt="" style="width:100%;border-radius:10px"><div class="btns"><button class="btn pri" data-z="c" style="flex:1">Cerrar</button></div></div>`;document.body.appendChild(z);z.addEventListener("click",ev=>{if(ev.target===z||(ev.target.dataset&&ev.target.dataset.z))z.remove()});return}
    const a=t.dataset.m;if(a==="close")close();
    if(a==="visita"){close();const v=VIS[t.dataset.id];if(!v)return;clTipo=tipoDe(v);clv=v;clPredio=v.predio;if(!clv.items)clv.items={};clArea=it.area;clFiltro="all";go("clv");setTimeout(()=>{const el=$("#cli-"+k);if(el){el.scrollIntoView({block:"center"});el.classList.add("hl");setTimeout(()=>el.classList.remove("hl"),2200)}},80)}
    if(a==="nueva"){close();const v=nuevaVisita(p);clv=v;clPredio=p;clArea=it.area;clFiltro="hall";await saveVis(v);go("clv");setTimeout(()=>{const el=$("#cli-"+k);if(el)el.scrollIntoView({block:"center"})},80)}
  });
}

/* ---------- Administración del catálogo (solo administrador) ---------- */
let catArea="oficina",catQ="",catNuevo=null;
function renderCLCat(){
  const q=catQ.trim().toLowerCase();
  const lista=CL_ITEMS.filter(i=>i.area===catArea&&(!q||[i.txt,i.group,i.prot,codigo(i)].join(" ").toLowerCase().includes(q)));
  const grupos=[];lista.forEach(i=>{const g=grupos.find(x=>x.sheet===i.sheet&&x.g===i.group);if(g)g.items.push(i);else grupos.push({sheet:i.sheet,fam:i.fam,g:i.group,items:[i]})});
  const ARC=areasDe(clTipo);const tabs=ARC.map(a=>`<button role="tab" class="tab" data-a="clCatArea" data-area="${esc(a.id)}" aria-selected="${a.id===catArea}">${esc(a.name)}<small>${CL_ITEMS.filter(i=>i.area===a.id&&!i.retirado).length}</small></button>`).join("");
  const card=i=>{const hist=itemConHistorial(i.key);return `<div class="it cat${i.retirado?" ret":""}" id="cat-${esc(i.key)}">
    <div class="nm"><span class="cod">${codigo(i)}${i.retirado?' <span class="xp nueva">Retirado</span>':""}</span><label class="chk"><input type="checkbox" data-cat="star" data-k="${esc(i.key)}" ${i.star?"checked":""}> Ítem clave ★</label></div>
    <label class="f"><span>Ítem</span><textarea data-cat="txt" data-k="${esc(i.key)}" rows="2">${esc(i.txt)}</textarea></label>
    <div class="plan2"><label class="f"><span>Referencia</span><input data-cat="prot" data-k="${esc(i.key)}" value="${esc(i.prot||"")}"></label><label class="f"><span>Cómo verificar</span><input data-cat="evid" data-k="${esc(i.key)}" value="${esc(i.evid||"")}"></label></div>
    <div class="plan2"><label class="f"><span>Grupo</span><input data-cat="group" data-k="${esc(i.key)}" value="${esc(i.group)}" list="dl-grupos"></label><label class="f"><span>Área</span><select data-cat="area" data-k="${esc(i.key)}">${AREAS.map(a=>`<option value="${esc(a.id)}" ${a.id===i.area?"selected":""}>${esc(a.name)}</option>`).join("")}</select></label></div>
    <div class="acts">${i.retirado?`<button class="mini" data-a="clCatRest" data-k="${esc(i.key)}">Volver a activar</button>`:hist?`<button class="mini danger" data-a="clCatRet" data-k="${esc(i.key)}">Retirar</button>`:`<button class="mini danger" data-a="clCatDel" data-k="${esc(i.key)}">Eliminar</button>`}${hist?`<span class="note" style="margin:0;align-self:center">Con historial en visitas</span>`:""}</div></div>`};
  const body=grupos.map(g=>`<section class="sec"><h3>${esc(g.fam)} · ${esc(g.g)}</h3>${g.items.map(card).join("")}</section>`).join("")||`<div class="empty">Ningún ítem coincide.</div>`;
  const grupos_dl=[...new Set(CL_ITEMS.map(i=>i.group))].map(g=>`<option value="${esc(g)}">`).join("");
  const nuevo=catNuevo?`<div class="it cat nuevo"><h3 style="margin:0 0 8px">Nuevo ítem en ${esc(AREA_NAME[catArea])}</h3>
    <label class="f"><span>Tipo</span><select data-nuevo="fam"><option value="Control y gestión" ${catNuevo.fam!=="Orden y aseo"?"selected":""}>Control y gestión</option><option value="Orden y aseo" ${catNuevo.fam==="Orden y aseo"?"selected":""}>Orden y aseo</option></select></label>
    <label class="f"><span>Grupo</span><input data-nuevo="group" value="${esc(catNuevo.group||"")}" list="dl-grupos" placeholder="Ej.: Gestión y control"></label>
    <label class="f"><span>Ítem</span><textarea data-nuevo="txt" rows="2" placeholder="Qué se revisa">${esc(catNuevo.txt||"")}</textarea></label>
    <div class="plan2"><label class="f"><span>Referencia</span><input data-nuevo="prot" value="${esc(catNuevo.prot||"")}" placeholder="Procedimiento o norma"></label><label class="f"><span>Cómo verificar</span><input data-nuevo="evid" value="${esc(catNuevo.evid||"")}"></label></div>
    <label class="chk"><input type="checkbox" data-nuevo="star" ${catNuevo.star?"checked":""}> Ítem clave ★</label>
    <div class="btns"><button class="btn" data-a="clCatCancel">Cancelar</button><button class="btn pri" data-a="clCatAdd" style="flex:1">Agregar ítem</button></div></div>`:`<div class="btns"><button class="btn pri" data-a="clCatNuevo">+ Agregar ítem en ${esc(AREA_NAME[catArea])}</button></div>`;
  return `<div class="top"><div class="in"><div class="bar"><button class="back" data-a="clCatSalir">Check list</button><div class="ttl">Catálogo</div><span class="saved">${CAT_PEND?"Sin guardar":"Guardado"}</span></div>${ARC.length>1?`<nav class="tabs" role="tablist" aria-label="Áreas">${tabs}</nav>`:""}</div></div>
  <main class="wrap"><div class="pendslot">${slotHTML()}</div>
    <div class="info" style="margin-top:12px">Los cambios se guardan en <b>_config / Catalogo_check_list.xlsx</b> y valen para las visitas nuevas; las que ya existen conservan su catálogo.</div>
    <input class="search" type="search" placeholder="Buscar ítem, grupo o código" value="${esc(catQ)}" data-catq="1">
    <datalist id="dl-grupos">${grupos_dl}</datalist>
    ${nuevo}
    <h1 class="ds-f-seccion">${esc(AREA_NAME[catArea])}</h1>
    ${body}
    <div class="btns"><button class="btn pri" data-a="clCatGuardar" style="flex:1">Guardar en OneDrive</button></div>
  </main>`;
}
let catSaveT=null,catqT=null;
function catTocado(){CAT_PEND=true;const s=$(".saved");if(s)s.textContent="Sin guardar";clearTimeout(catSaveT);catSaveT=setTimeout(()=>{guardarCatalogo(false).then(ok=>{const s2=$(".saved");if(s2)s2.textContent=ok?"Guardado":"Sin guardar"})},2500)}
function catInput(ev){const t=ev.target;
  if(t.dataset.catq!==undefined){catQ=t.value;clearTimeout(catqT);catqT=setTimeout(()=>{render();const i=$("[data-catq]");if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}},250);return true}
  if(t.dataset.nuevo){catNuevo=catNuevo||{};catNuevo[t.dataset.nuevo]=t.type==="checkbox"?t.checked:t.value;return true}
  if(t.dataset.cat){const it=CL_BYKEY[t.dataset.k];if(!it)return true;const f=t.dataset.cat;
    if(f==="star")it.star=t.checked;else if(f==="area"){it.area=t.value;it.areaName=AREA_NAME[t.value];if(/^oa-/.test(it.sheet)&&OA_CODE[t.value])it.sheet="oa-"+OA_CODE[t.value]} /* v151: solo los de Orden y aseo cambian de hoja */else it[f]=t.value;
    catTocado();if(f==="area")render();return true}
  return false}
async function catClick(A,b){
  if(A==="clCat"){if(!esAdmin())return true;catNuevo=null;const AR=areasDe(clTipo);if(!AR.some(a=>a.id===catArea))catArea=AR[0].id;go("clcat");return true}
  if(A==="clCatSalir"){clearTimeout(catSaveT);if(CAT_PEND)await guardarCatalogo(false);go("cl");return true}
  if(A==="clCatArea"){catArea=b.dataset.area;catNuevo=null;render();return true}
  if(A==="clCatNuevo"){catNuevo={fam:"Control y gestión"};render();setTimeout(()=>{const e=$("[data-nuevo=txt]");if(e)e.focus()},50);return true}
  if(A==="clCatCancel"){catNuevo=null;render();return true}
  if(A==="clCatAdd"){const nv=catNuevo||{};if(!(nv.txt||"").trim()){toast("Escribe el texto del ítem.");return true}
    const esOA=nv.fam==="Orden y aseo";const sheet=esOA?"oa-"+OA_CODE[catArea]:hojaCG(catArea);const nums=CL_ITEMS.filter(i=>i.sheet===sheet).map(i=>+i.n||0);const n=(nums.length?Math.max(...nums):0)+1;
    let key=sheet+"-"+n;while(CL_BYKEY[key])key+="-x";
    const group=(nv.group||"").trim()||"General";const mismo=CL_ITEMS.filter(i=>i.area===catArea&&i.sheet===sheet&&i.group===group);const orden=mismo.length?Math.max(...mismo.map(i=>i.orden))+0.5:CL_ITEMS.length;
    const it={key,area:catArea,sheet,fam:esOA?"Orden y aseo":esAreaHu(catArea)?"Casa de huéspedes":"Control y gestión",group,n,txt:nv.txt.trim(),prot:(nv.prot||"").trim(),evid:(nv.evid||"").trim(),star:!!nv.star,retirado:false,orden};
    catalogoSet(CL_ITEMS.concat([it]));catNuevo=null;catTocado();render();toast(`Ítem ${codigo(it)} agregado.`);setTimeout(()=>{const e=$("#cat-"+CSS.escape(key));if(e)e.scrollIntoView({block:"center"})},60);return true}
  if(A==="clCatRet"){const it=CL_BYKEY[b.dataset.k];if(!it)return true;if(!(await ask(`¿Retirar ${codigo(it)}?`,"Dejará de aparecer en las visitas nuevas. Las visitas que ya lo evaluaron lo conservan, igual que su historial. Se puede volver a activar.","Retirar",true)))return true;it.retirado=true;catTocado();render();return true}
  if(A==="clCatRest"){const it=CL_BYKEY[b.dataset.k];if(it){it.retirado=false;catTocado();render()}return true}
  if(A==="clCatDel"){const it=CL_BYKEY[b.dataset.k];if(!it)return true;if(itemConHistorial(it.key)){toast("Este ítem tiene historial; solo se puede retirar.");return true}
    if(!(await ask(`¿Eliminar ${codigo(it)}?`,"Nunca se ha evaluado, así que se elimina del catálogo. No se puede deshacer.","Eliminar",true)))return true;catalogoSet(CL_ITEMS.filter(i=>i.key!==it.key));catTocado();render();return true}
  if(A==="clCatGuardar"){clearTimeout(catSaveT);await guardarCatalogo(true);render();return true}
  return false}

/* ---------- Acciones ---------- */
async function clClick(A,b){
  if(A.startsWith("clCat")){return catClick(A,b)}
  if(A==="clHall"){clHallazgoModal(clPredio,b.dataset.k);return true}
  if(A==="clHub"){await flush();clv=null;clPVolver=null;go("clhub");return true}
  if(A==="cl"||A==="clb"||A==="clc"||A==="clh"){const t=A==="clb"?"bodega":A==="clc"?"camionetas":A==="clh"?"huespedes":"visitas";if(!permVeT(t)){toast(`No tienes acceso al ${PERM_MOD[clPermK(t)].t.toLowerCase()}.`);return true} /* v264 */
    await flush();clv=null;clPVolver=null;clTipo=t;go("cl");return true}
  if(A==="clRes"){if(clRO()||!["huespedes","visitas"].includes(tipoDe(clv)))return true; /* v152: también en Visitas a predios */const r=b.dataset.r;if(CH_RES[r]&&r!==chResProp(clv))clv.resultado=r;else delete clv.resultado;clTouch();const s=$("#chres");if(s)s.outerHTML=chResHTML(clv,false);return true}
  if(A==="clcOtra"){const o=await askVal("Camioneta sin acta","Escribe la patente. Conviene registrar también su acta de entrega en Actas → Entrega y devolución de vehículos.","Seguir",`<div class="f"><label for="cmPatIn">Patente</label><input id="cmPatIn" data-v="pat" autocapitalize="characters" autocomplete="off" placeholder="Ej.: WBHD30"></div>`);
    const p=normPat(o&&o.pat);if(!p)return true;clPredio=p;clPTab=null;clHzF="todos";clHzQ="";go("clp");window.scrollTo(0,0);return true}
  if(A==="clPredio"){clPVolver=null;clPredio=b.dataset.p;clPTab=null;clHzF="todos";clHzQ="";go("clp");window.scrollTo(0,0);return true}
  if(A==="clOrden"){clOrdenSet(b.dataset.o);render();return true}
  /* v204: ranking */
  if(A==="clRk"){await flush();clv=null;const t=b.dataset.t||rkTipo;rkTipo=rkTipos().includes(t)?t:(rkTipos()[0]||"visitas"); /* v264 */
    if(view==="cl")rkVolver=KC().act;else if(view==="clhub")rkVolver="clHub";go("clrk");return true}
  if(A==="clRkTipo"){if(rkTipos().includes(b.dataset.t))rkTipo=b.dataset.t;render();return true}
  if(A==="clRkGru"){if(RK_GRUPOS.some(x=>x[0]===b.dataset.g))rkGrupo=b.dataset.g;render();return true} /* v316 */
  if(A==="clRkCons"){rkConsHoja(b.dataset.p);return true}
  if(A==="clRkPer"){if(RK_PER.some(x=>x[0]===b.dataset.o))rkPer=b.dataset.o;render();return true}
  if(A==="clRkPredio"){clTipo=rkTipo;clPredio=b.dataset.p;clPTab="vis";clHzF="todos";clHzQ="";clPVolver="rk";go("clp");window.scrollTo(0,0);return true}
  if(A==="clRkPdf"){await rkPdf();return true}
  if(A==="clRkXlsx"){await rkXlsx();return true}
  if(A==="clPTab"){clPTab=b.dataset.t==="vis"?"vis":"hz";render();return true}
  if(A==="clHzF"){clHzF=b.dataset.f||"todos";render();return true}
  if(A==="clVisTodas"){clVisTodas[clTipo+"|"+clPredio]=true;render();return true}
  if(A==="clVMenu"){clVMenu(VIS[b.dataset.id]);return true}
  if(A==="clPredioBack"){await flush();clv=null;go("clp");return true}
  if(A==="clNueva"){const p=b.dataset.p;if(!permAgregaT(clTipo)){toast(`En el ${PERM_MOD[clPermK(clTipo)].t.toLowerCase()} tienes acceso solo para ver.`);return true} /* v264 */if(visitaAbierta(p)){toast(clTipo==="camionetas"?"Ya hay una visita en curso de esta camioneta.":"Ya hay una visita en curso en este predio.");return true}
    const v=nuevaVisita(p);clv=v;clPredio=p;clArea=areasDe(clTipo)[0].id;clFiltro=abiertos(p,clTipo).length?"hall":"all";await saveVis(v);go("clv");
    if(clFiltro==="hall")toast("Partimos por los hallazgos que siguen abiertos.");return true}
  if(A==="clAbrir"){await flush();const v=VIS[b.dataset.id];if(!v)return true;clTipo=tipoDe(v);clv=v;clPredio=v.predio;if(!clv.items)clv.items={};clFiltro="all";const nueva=chAgregarSeccion(v);go("clv");if(nueva)toast("Se agregó la sección Casa de huéspedes a esta visita.");return true}
  if(A==="clSinCasa"){if(clRO())return true;const v=clv,L=chItems(v).filter(i=>!((v.items||{})[i.key]||{}).e);if(!L.length)return true;
    L.forEach(i=>{v.items[i.key]=Object.assign(v.items[i.key]||{},{e:"NA"})});v.sinCasa=true;delete v.sinCasaDe;clTouch();render();
    deshacer(`Casa de huéspedes: ${L.length} puntos en N/A.`,()=>{if(clv!==v)return;L.forEach(i=>{const r=v.items[i.key];if(r&&r.e==="NA"){delete r.e;if(!Object.keys(r).length)delete v.items[i.key]}});delete v.sinCasa;clTouch();render()},()=>{});return true}
  if(A==="clOcup"){if(clRO())return true;const v=clv,k=b.dataset.k,e=b.dataset.e==="si";v.huespE=v.huespE||{};const m=v.huespE[k]||{};
    if(m.esta===e)delete v.huespE[k];else v.huespE[k]={esta:e};clTouch();const x=$("#chocup");if(x)x.outerHTML=chOcupHTML(v,false);return true}
  if(A==="clOcupAgregar"){if(clRO())return true;const v=clv,vs=[...new Set(chOcupActas(v.predio).map(a=>a.vivienda).filter(Boolean))];
    const o=await askVal("Persona sin acta de entrega","Quien vive en la casa de huéspedes pero no tiene acta de entrega en la app.","Agregar",`<div class="f"><label for="chopN">Nombre</label><input id="chopN" data-v="nombre" autocomplete="off" placeholder="Nombre y apellido"></div>
      <div class="f"><label for="chopR">RUT (opcional)</label><input id="chopR" data-v="rut" autocomplete="off" placeholder="12.345.678-9"></div>
      <div class="f"><label for="chopV">Vivienda</label><input id="chopV" data-v="vivienda" list="chopVL" autocomplete="off" value="${esc(v.casa||"")}" placeholder="Ej.: Casa 2, pieza 3"><datalist id="chopVL">${vs.map(x=>`<option value="${esc(x)}">`).join("")}</datalist></div>`);
    if(!o)return true;const nom=String(o.nombre||"").trim();if(!nom){toast("Escribe el nombre de la persona.");return true}
    v.huespX=(v.huespX||[]).concat([{id:uid().slice(-8),nombre:nom,rut:String(o.rut||"").trim(),vivienda:String(o.vivienda||"").trim()}]);clTouch();const x=$("#chocup");if(x)x.outerHTML=chOcupHTML(v,false);return true}
  if(A==="clOcupQuitar"){if(clRO())return true;const v=clv,id=b.dataset.id,L=v.huespX||[],i=L.findIndex(x=>x.id===id);if(i<0)return true;const q=L[i];
    v.huespX=L.filter(x=>x.id!==id);clTouch();{const x=$("#chocup");if(x)x.outerHTML=chOcupHTML(v,false)}
    deshacer(`Se quitó a ${q.nombre}.`,()=>{if(clv!==v)return;v.huespX=(v.huespX||[]).slice();v.huespX.splice(Math.min(i,v.huespX.length),0,q);clTouch();const x=$("#chocup");if(x)x.outerHTML=chOcupHTML(v,false)},()=>{});return true}
  if(A==="clConCasa"){if(clRO())return true;const v=clv;chItems(v).forEach(i=>{const r=v.items[i.key];if(r&&r.e==="NA"){delete r.e;if(!Object.keys(r).length)delete v.items[i.key]}});delete v.sinCasa;delete v.sinCasaDe;clTouch();render();return true}
  if(A==="clArea"){clArea=b.dataset.area;window.scrollTo(0,0);render();return true}
  if(A==="clFiltro"){clFiltro=b.dataset.f;render();return true}
  if(A==="clPat"){if(clRO())return true;const k=b.dataset.k,p=b.dataset.v,r=clv.items[k]||{};const S=new Set(r.pat||[]);S.has(p)?S.delete(p):S.add(p);r.pat=[...S].sort();if(!r.pat.length)delete r.pat;clv.items[k]=r;clTouch();clRefreshItem(clv,k);return true}
  if(A==="clPatOtra"){if(clRO())return true;const k=b.dataset.k;const o=await askVal("Otra patente","Escribe la patente de la camioneta.","Agregar",`<div class="f"><label for="clPatIn">Patente</label><input id="clPatIn" data-v="pat" autocapitalize="characters" autocomplete="off" placeholder="Ej.: WBHD30"></div>`);
    const p=normPat(o&&o.pat);if(!p)return true;const r=clv.items[k]||{};r.pat=[...new Set((r.pat||[]).concat([p]))].sort();clv.items[k]=r;clTouch();clRefreshItem(clv,k);return true}
  if(A==="clRate"){if(clRO())return true;clEncAuto();const k=b.dataset.k,e=b.dataset.e;const r=clv.items[k]||{};r.e=r.e===e?undefined:e;if(!r.e)delete r.e;clv.items[k]=r;clTouch();clFocoA(k);clRefreshItem(clv,k);{const s=$("#chres");if(s)s.outerHTML=chResHTML(clv,false)}if(DIS.uno&&(r.e==="C"||r.e==="NA"))disUnoAuto(k);return true}
  if(A==="clAbrirIt"){clAbrirIt(b.dataset.k);return true}
  if(A==="clEncEd"){clEncAb[clv.id]=true;render();const f=$("#clfecha");if(f)f.focus();return true}
  if(A==="clEncOk"){clEncAb[clv.id]=false;render();return true}
  if(A==="clDelFoto"){if(clRO())return true;const k=b.dataset.k,ref=b.dataset.ref;const v=clv,r=v.items[k];
    if(!r||!r.fotos){borrarFotoRef(ref);clTouch();clRefreshItem(v,k);return true}
    /* v148: deshacer en vez de confirmar */
    const i=r.fotos.indexOf(ref);r.fotos=r.fotos.filter(x=>x!==ref);clTouch();clRefreshItem(v,k);
    deshacer("Foto eliminada.",()=>{if(clv!==v)return;if(!r.fotos.includes(ref))r.fotos.splice(Math.max(0,i),0,ref);clTouch();clRefreshItem(v,k)},()=>borrarFotoRef(ref));return true}
  if(A==="clDel"){const v=VIS[b.dataset.id];if(!v||v.estado==="cerrada")return true;if(!permAgregaT(tipoDe(v))){toast(`En el ${PERM_MOD[clPermK(tipoDe(v))].t.toLowerCase()} tienes acceso solo para ver.`);return true} /* v264 */if(!puedeBorrar(v)){toast(NO_BORRAR);return true}
    if(!(await ask("¿Eliminar esta visita?",`Visita ${esc(v.n)} a ${v.predio}. Se borran las respuestas y las fotos. No se puede deshacer.`,"Eliminar",true)))return true;
    clearTimeout(LT[v.id]);delete LT[v.id];delete VIS[v.id];delete LOCAL[v.id];await localDel(v.id);if(DB){colaBorrar("visitas/"+v.id,v);schedSync(200)}
    Object.values(v.items||{}).forEach(r=>(r.fotos||[]).forEach(f=>borrarFotoRef(f)));const enVisita=clv&&clv.id===v.id;if(enVisita){clv=null;clPredio=v.predio;go("clp")}else{status();render()}toast("Visita eliminada.");return true}
  if(A==="clCerrar"){if(clRO())return true;const sc=puntaje(clv);
    /* v136 (M-10): no se cierra vacía, sin fecha o sin revisor */
    if(!sc.rev){toast("No se puede cerrar: no hay ítems revisados.");return true}
    if(!clv.fecha){toast("No se puede cerrar: falta la fecha de la visita.");return true}
    if(!String(clv.revisor||"").trim()){toast("No se puede cerrar: falta quién hizo la revisión (revisor).");return true}
    const falt=itemsDe(clv).filter(it=>{const r=clv.items[it.key];return r&&esHallazgo(r.e)&&(!r.acc||!r.resp||!r.plazo)}).length;
    const CHX=tipoDe(clv)==="huespedes"||chEval(clv);
    const msg=`${sc.rev} de ${itemsDe(clv).length} ítems revisados${sc.pct!==null?`, ${sc.pct} % de cumplimiento`:""}.${CHX?` ${tipoDe(clv)==="huespedes"?"Resultado":"Casa de huéspedes"}: «${CH_RES[chRes(clv)]}».`:""}${falt?` ${falt} ${falt===1?"hallazgo no tiene":"hallazgos no tienen"} acción, responsable o plazo completos.`:""} Al cerrar, los ítems en Parcial o No cumple quedan como hallazgos abiertos y la visita ya no se puede modificar.`;
    if(!(await ask("¿Cerrar la visita?",msg,"Cerrar visita")))return true;
    if(tipoDe(clv)==="visitas"&&!clv.sinCasa&&chItems(clv).length)clv.huespFoto=chOcupantes(clv).map(x=>({nombre:x.nombre,rut:x.rut,vivienda:x.vivienda,desde:x.desde,actaId:x.actaId||"",esta:x.esta,sinActa:x.sinActa})); /* v160 */
    if(clv.reabierta&&VIS["bod-"+clv.id])clv.bodPend=true; /* v162: la copia en el check list de bodega se actualiza (traspasarBodega) */
    clv.estado="cerrada";clv.cerrada=today();clv.actualizado=new Date().toISOString();if(ME)clv.cerradoPor=yo();await saveVis(clv);pdfMarca("vis:"+clv.id); /* v312 */
    const vv=clv,p=clv.predio;exito("Visita cerrada","Los hallazgos quedaron en seguimiento.");esperarFotos(vv.id);clv=null;clPredio=p;go("clp");
    if(DB&&navigator.onLine!==false)clTrasCierre(p,vv);return true}
  if(A==="clAnular"){const v=VIS[b.dataset.id];if(!v||!esAdmin()||v.estado!=="cerrada")return true;
    const ok=await ask(`¿Anular la visita ${esc(v.n)} a ${v.predio}?`,"Dejará de contar para los hallazgos y el porcentaje. Queda registrada como anulada con el motivo y tu nombre; se puede restaurar.","Anular",true,`<div class="f"><label for="motAn">Motivo</label><input id="motAn" data-obl="3" placeholder="Ej.: visita de prueba"></div>`);
    if(!ok)return true;const mot=(document.querySelector("#motAn")||{}).value||"";
    v.anulada={por:yo(),fecha:today(),motivo:mot.trim()};v.actualizado=new Date().toISOString();await saveVis(v);
    {const bo=VIS["bod-"+v.id];if(bo&&!bo.anulada){bo.anulada=Object.assign({},v.anulada);bo.actualizado=v.actualizado;await saveVis(bo);if(DB&&navigator.onLine!==false)clXlsx(bo.predio,false,"bodega")}} /* v136 (M-11) */
    render();toast(`Visita ${esc(v.n)} anulada.`);if(DB&&navigator.onLine!==false)clXlsx(v.predio,false,tipoDe(v));return true}
  /* v162: reabrir una visita cerrada (solo el administrador, la última del predio y sin otra en curso; con motivo) */
  if(A==="clReabrir"){const v=VIS[b.dataset.id];if(!v||!esAdmin()||v.estado!=="cerrada"||v.anulada)return true;
    const T=tipoDe(v),ult=validas(v.predio,T).filter(x=>x.estado==="cerrada").sort((a,b)=>(+b.n||0)-(+a.n||0))[0],ab=visitaAbierta(v.predio,T);
    if(v.traspaso&&VIS[v.traspaso.visita]){toast(`Esta visita viene de la visita ${esc(v.traspaso.n)} de Visitas a predios: reabre esa.`,6000);return true}
    if(ab){toast(`Ya hay una visita en curso (visita ${esc(ab.n)}). Ciérrala o elimínala antes de reabrir esta.`,6000);return true}
    if(ult&&ult.id!==v.id){toast(`Solo se puede reabrir la última visita (la visita ${esc(ult.n)}).`,6000);return true}
    const ok=await ask(`¿Reabrir la visita ${esc(v.n)} a ${v.predio}?`,"Vuelve a quedar en curso para corregirla. Al cerrarla de nuevo se actualizan el informe PDF y el Excel. Queda anotado el motivo y tu nombre.","Reabrir",false,`<div class="f"><label for="motAn">Motivo</label><input id="motAn" data-obl="3" placeholder="Ej.: corregir un ítem mal marcado"></div>`);
    if(!ok)return true;const mot=((document.querySelector("#motAn")||{}).value||"").trim();
    v.reabierta=(v.reabierta||[]).concat([{por:yo(),fecha:today(),motivo:mot,cerrada:v.cerrada||"",cerradoPor:v.cerradoPor||null}]);
    v.estado="abierta";delete v.cerrada;delete v.cerradoPor;delete v.huespFoto;v.actualizado=new Date().toISOString();await saveVis(v);
    clTipo=T;clv=v;clPredio=v.predio;if(!clv.items)clv.items={};clFiltro="all";go("clv");toast(`Visita ${esc(v.n)} reabierta. Cuando termines, ciérrala de nuevo.`,5000);return true}
  if(A==="clRestaurar"){const v=VIS[b.dataset.id];if(!v||!esAdmin())return true;
    if(!(await ask(`¿Restaurar la visita ${esc(v.n)}?`,"Volverá a contar para los hallazgos y el porcentaje.","Restaurar")))return true;
    delete v.anulada;v.actualizado=new Date().toISOString();await saveVis(v);
    {const bo=VIS["bod-"+v.id];if(bo&&bo.anulada){delete bo.anulada;bo.actualizado=v.actualizado;await saveVis(bo);if(DB&&navigator.onLine!==false)clXlsx(bo.predio,false,"bodega")}} /* v136 (M-11) */
    render();toast(`Visita ${esc(v.n)} restaurada.`);if(DB&&navigator.onLine!==false)clXlsx(v.predio,false,tipoDe(v));return true}
  if(A==="clPdf"){const v=VIS[b.dataset.id];if(!v)return true; /* v241: todo el informe o solo una sección (hoja como la del «⋯») */
    const IT=itemsDe(v),S=seccionesDe(tipoDe(v),IT).filter(x=>IT.some(i=>x.f(i)&&!(v.items&&v.items[i.key]&&v.items[i.key].e==="NA")));
    if(S.length>1&&typeof mnHoja==="function"){mnHoja("Informe PDF",`${v.predio} · Visita ${v.n} · elige qué incluir`,[{a:"clPdfSec",id:v.id,t:"Todo el informe"}].concat(S.map(x=>({a:"clPdfSec",id:v.id,t:`Solo «${x.name}»`,t2:x.name}))));return true}
    await clPdf(v);return true}
  if(A==="clPdfSec"){const v=VIS[b.dataset.id];if(!v)return true;toast("Preparando el informe…"); /* v242 */
    try{await clPdf(v,false,b.dataset.t||"")}catch(e){console.error(e);toast("No se pudo generar el informe: "+((e&&e.message)||e),8000)}return true}
  if(A==="clXlsx"){await clXlsx(b.dataset.p,true,clTipo);return true}
  return false;
}
function clInput(ev){
  const t=ev.target;if(!clv||clRO())return;
  if(t.dataset.clenc==="km"){clv.km=String(t.value).replace(/[^0-9]/g,"");clTouch();const n=$("#cmkmtx");if(n)n.textContent=cmKmTxt(cmKmInfo(clv));return}
  if(t.dataset.clenc==="capacidad"){clv.capacidad=String(t.value).replace(/[^0-9]/g,"");clTouch();return}
  if(t.dataset.clenc){clv[t.dataset.clenc]=t.value;clTouch();return}
  if(t.dataset.clf){const k=t.dataset.k,r=clv.items[k]||{};r[t.dataset.clf]=t.value;clv.items[k]=r;clTouch();return}
}
function clChange(ev){
  const t=ev.target;if(!clv||clRO())return;
  if(t.dataset.clfoto){const files=[...t.files];t.value="";clAddFotos(clv,t.dataset.clfoto,files);return}
  if(t.dataset.clf==="resp"||t.dataset.clf==="plazo"){const k=t.dataset.k,r=clv.items[k]||{};r[t.dataset.clf]=t.value;clv.items[k]=r;clTouch();return}
  if(t.dataset.clenc==="fecha"){clv.fecha=t.value;clTouch()}
  if(t.dataset.clenc==="predioCampo"){clv.predioCampo=t.value;clTouch()}
  if(t.dataset.clenc==="km"){const k=kmNum(t.value);t.value=k?k.toLocaleString("es-CL"):"";clv.km=k?String(k):"";clTouch()}
}
async function clAddFotos(v,k,files){
  for(const f of files){
    const r=v.items[k]||(v.items[k]={});r.fotos=r.fotos||[];
    if(r.fotos.length>=MAXF){toast(`Máximo ${MAXF} fotos por ítem.`);break}
    let img;try{img=await compress(f,1600,0.75)}catch(e){toast(msgImg(e,f),7000);continue}
    let ref=null;
    if(IDB.db){const t="q:"+uid();try{const buf=await img.blob.arrayBuffer();await IDB.put("fotos",t,{data:buf,type:"image/jpeg",actaId:v.id,k,col:"visitas"});QF[t]={actaId:v.id,k,col:"visitas"};ref=t}catch(e){}}
    if(!ref){ref=refSinEspacio();if(!ref)continue} /* v106 (C-04) */
    FOTO[ref]=img.dataURL;r.fotos.push(ref);
    clTouch();clRefreshItem(v,k);
  }
  schedSync(800);
}
/* v161: la foto marcada (marcarFoto, en index.html) reemplaza a la original en el mismo lugar y se sube como foto nueva. Con
   «Deshacer» vuelve la original; al terminar el plazo, la original se borra (del teléfono y, si ya estaba subida, de OneDrive).
   Mientras tanto la original no se sube (se saca de la cola y vuelve a ella con «Deshacer»). */
async function clMarcarFoto(v,k,ref){
  if(!v||v.estado==="cerrada"||clRO())return;
  const src=fotoSrc(ref);if(!src){toast("La foto todavía se está descargando.");return}
  const img=await marcarFoto(src);if(!img)return;
  ref=refAhora(ref); /* pudo subirse mientras se marcaba */
  const r=v.items&&v.items[k];if(!r||!(r.fotos||[]).includes(ref)||v.estado==="cerrada"){toast("La foto ya no está en el ítem.");return}
  let nref=null;
  if(IDB.db){const t="q:"+uid();try{const buf=await img.blob.arrayBuffer();await IDB.put("fotos",t,{data:buf,type:"image/jpeg",actaId:v.id,k,col:"visitas"});QF[t]={actaId:v.id,k,col:"visitas"};nref=t}catch(e){}}
  if(!nref){nref=refSinEspacio();if(!nref)return}
  FOTO[nref]=img.dataURL;
  const i=r.fotos.indexOf(ref),qOrig=QF[ref];if(qOrig)delete QF[ref];
  r.fotos[i]=nref;clTouch();clRefreshItem(v,k);schedSync(800);
  deshacer("Foto marcada.",()=>{
    /* la marcada pudo subirse ya (su ref pasó de q: a a:) */
    const nueva=refAhora(nref),pos=r.fotos.indexOf(nueva);
    if(pos>=0)r.fotos[pos]=ref;else if(!r.fotos.includes(ref))r.fotos.splice(Math.min(i,r.fotos.length),0,ref);
    borrarFotoRef(nueva);if(nueva!==nref)borrarFotoRef(nref);if(qOrig)QF[ref]=qOrig;
    if(clv===v){clTouch();clRefreshItem(v,k)}else{v.actualizado=new Date().toISOString();saveVis(v)}schedSync(800)},
    ()=>borrarFotoRef(ref));
}
async function clTrasCierre(p,v){try{await new Promise(r=>setTimeout(r,2500));await clXlsx(p,false,tipoDe(v));if(v)await pdfsEnCola()}catch(e){console.warn(e)}}

/* ---------- OneDrive: carpetas y Excel ---------- */
const carpetaVisita=v=>[v.predio,`${v.fecha} Visita ${esc(v.n)}`];
async function clSubir(segs,name,blob,type,tipo){const s=await odPedir("/od/mod/subida",{mod:"cl",tipo:tipo||"visitas",ruta:segs,nombre:name});return subirPorSesion(s,blob)} /* v213: el servidor abre la carga */
function clXlsxBuild(p,tipo){tipo=tipo||"visitas";
  const vs=validas(p,tipo).filter(v=>v.estado==="cerrada");const wb=XLSX.utils.book_new();const anul=visitasDe(p,tipo).filter(v=>v.anulada);
  const H=hallazgos(p,tipo);
  const head=["Área","Tipo","Código","Ítem","Referencia","Cómo verificar"].concat(vs.map(v=>`V${esc(v.n)} ${fmtD(v.fecha)}`)).concat(["Estado hallazgo","Abierto desde","Acción","Responsable","Plazo","Última observación"]);
  const rows=[head];const UNION=catalogoUnion(vs,tipo,p);const SEC=seccionesDe(tipo,UNION);
  UNION.forEach(it=>{const h=H[it.key];rows.push([it.areaName,it.fam,codigo(it)+(it.star?" ★":"")+(it.retirado?" (retirado)":""),it.txt,it.prot,it.evid].concat(vs.map(v=>{const r=v.items&&v.items[it.key];return r&&r.e?lblE(r.e,it):""})).concat([h?(h.estado==="abierto"?"Abierto":h.estado==="cerrado"?`Corregido en V${h.cerrado.v}`:h.estado==="retirado"?"Punto retirado":"OK"):"",h&&h.estado==="abierto"?`V${h.desde.v} ${fmtD(h.desde.fecha)}`:"",h&&h.estado==="abierto"?h.plan.acc:"",h&&h.estado==="abierto"?h.plan.resp:"",h&&h.estado==="abierto"?fmtD(h.plan.plazo):"",h&&h.ultima?h.ultima.obs:""]))});
  const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=[{wch:14},{wch:16},{wch:9},{wch:60},{wch:32},{wch:30}].concat(vs.map(()=>({wch:14}))).concat([{wch:18},{wch:16},{wch:40},{wch:22},{wch:12},{wch:40}]);ws["!freeze"]={xSplit:4,ySplit:1};
  XLSX.utils.book_append_sheet(wb,ws,"Check list");
  /* Resumen por visita y área */
  const CMX=tipo==="camionetas",CHX=tipo==="huespedes",CHV=tipo==="visitas"&&vs.some(chEval); /* v152: casa de huéspedes en visitas */
  const res=[["Visita","Fecha",CHX?CLK[tipo].rev:"Revisor",CLK[tipo].acompX].concat(SEC.map(a=>a.name)).concat(["Total","Ítems revisados",CHX?"Puntos en No":"Hallazgos (P/N)"]).concat(CMX?["Predio","Kilometraje","Recorrido desde la entrega"]:[]).concat(CHX?["Resultado de inspección","Casa","Capacidad (personas)","Tipo de uso","Ocupación"]:[]).concat(CHV?["Casa de huéspedes: resultado","Casa","Capacidad (personas)","Tipo de uso","Ocupación"]:[]).concat(CHV?["Personas en la casa"]:[]).concat(["Reabierta"])]; /* v162 */
  vs.forEach(v=>{const t=puntaje(v),ki=CMX?cmKmInfo(v):null;res.push([`V${esc(v.n)}`,fmtD(v.fecha),v.revisor||"",v.administrador||""].concat(SEC.map(a=>{const s=puntaje(v,a.f);return s.pct===null?"":s.pct/100})).concat([t.pct===null?"":t.pct/100,t.rev,itemsDe(v).filter(i=>{const r=v.items&&v.items[i.key];return r&&esHallazgo(r.e)}).length]).concat(CMX?[v.predioCampo||"",ki?ki.k:"",ki&&ki.rec!=null?ki.rec:""]:[]).concat(CHX?[CH_RES[chRes(v)],v.casa||"",v.capacidad?+v.capacidad:"",v.uso||"",v.ocup||""]:[]).concat(CHV?(chEval(v)?[CH_RES[chRes(v)],v.casa||"",v.capacidad?+v.capacidad:"",v.uso||"",v.ocup||""]:[v.sinCasa?"No tiene":"","","","",""]):[]).concat(CHV?[Array.isArray(v.huespFoto)?v.huespFoto.filter(x=>x.esta!==false).length:""]:[]).concat([v.reabierta&&v.reabierta.length?(r=>`${fmtD(r.fecha)} por ${quien(r.por)}${r.motivo?": "+r.motivo:""}`)(v.reabierta[v.reabierta.length-1]):""]))});
  if(anul.length){res.push([]);res.push(["Visitas anuladas (no cuentan)"]);anul.forEach(v=>res.push([`V${esc(v.n)}`,fmtD(v.fecha),v.revisor||"",`Anulada el ${fmtD(v.anulada.fecha)} por ${quien(v.anulada.por)}${v.anulada.motivo?": "+v.anulada.motivo:""}`]))}
  const wr=XLSX.utils.aoa_to_sheet(res);for(let r=1;r<=vs.length;r++)for(let c=4;c<4+SEC.length+1;c++){const cell=wr[XLSX.utils.encode_cell({r,c})];if(cell&&typeof cell.v==="number")cell.z="0%"}
  XLSX.utils.book_append_sheet(wb,wr,"Resumen");
  /* Hallazgos abiertos */
  const hz=[["Área","Código","Ítem","Estado","Abierto desde","Visitas seguidas","Última observación","Acción","Responsable","Plazo","Vencido"]];
  Object.values(H).filter(h=>h.estado==="abierto").forEach(h=>hz.push([h.it.areaName,codigo(h.it),h.it.txt,lblE(h.ultima.e,h.it),`V${h.desde.v} ${fmtD(h.desde.fecha)}`,h.visitas,h.ultima.obs,h.plan.acc,h.plan.resp,fmtD(h.plan.plazo),h.plan.plazo&&h.plan.plazo<today()?"Sí":""]));
  const wh=XLSX.utils.aoa_to_sheet(hz);wh["!cols"]=[{wch:14},{wch:9},{wch:60},{wch:12},{wch:18},{wch:9},{wch:40},{wch:40},{wch:22},{wch:12},{wch:8}];
  XLSX.utils.book_append_sheet(wb,wh,"Hallazgos abiertos");
  /* Fotos con enlace */
  const fr=[["Visita","Fecha","Área","Código","Ítem","Resultado","Observación","Foto"]];const links=[];
  vs.forEach(v=>itemsDe(v).forEach(it=>{const r=v.items&&v.items[it.key];if(!r||!(r.fotos||[]).length)return;r.fotos.forEach(f=>{const u=v.fotoUrl&&v.fotoUrl[f];fr.push([`V${esc(v.n)}`,fmtD(v.fecha),it.areaName,codigo(it),it.txt,r.e?lblE(r.e,it):"",r.obs||"",u?"Abrir foto":"(pendiente de subir)"]);if(u)links.push([fr.length-1,u])})}));
  const wf=XLSX.utils.aoa_to_sheet(fr);wf["!cols"]=[{wch:8},{wch:12},{wch:14},{wch:9},{wch:50},{wch:12},{wch:40},{wch:14}];
  links.forEach(([r,u])=>{const c=wf[XLSX.utils.encode_cell({r,c:7})];if(c)c.l={Target:u,Tooltip:"Abrir en OneDrive"}});
  XLSX.utils.book_append_sheet(wb,wf,"Fotos");
  /* v160: personas en la casa de huéspedes, como quedaron al cerrar cada visita */
  if(tipo==="visitas"&&vs.some(v=>Array.isArray(v.huespFoto)&&v.huespFoto.length)){const hp=[["Visita","Fecha","Vivienda","Persona","RUT","Acta de entrega","En la visita"]];
    vs.forEach(v=>(v.huespFoto||[]).forEach(x=>hp.push([`V${esc(v.n)}`,fmtD(v.fecha),x.vivienda||"",x.nombre||"",x.rut||"",x.sinActa?"Sin acta":x.desde?fmtD(x.desde):"Sí",chOcupTxt(x)])));
    const wp=XLSX.utils.aoa_to_sheet(hp);wp["!cols"]=[{wch:8},{wch:12},{wch:24},{wch:30},{wch:14},{wch:16},{wch:36}];XLSX.utils.book_append_sheet(wb,wp,"Personas en la casa")}
  return XLSX.write(wb,{bookType:"xlsx",type:"array"});
}
async function clXlsxUpload(p,tipo){tipo=tipo||"visitas";
  await urlsAlDia(visitasDe(p,tipo),()=>"/Check%20list%20de%20cumplimiento/",saveVis); /* v118 */
  const buf=clXlsxBuild(p,tipo);await clSubir([p],`${CLK[tipo].excel}${p.replace(/\s+/g,"_")}.xlsx`,new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",tipo)}
function clXlsx(p,manual,tipo){tipo=tipo||"visitas";return subirExcel(tipo+":"+p,manual,()=>clXlsxUpload(p,tipo))}

/* ---------- Informe PDF de la visita ---------- */
const clPdfNombre=(v,S)=>`Informe_${CLK[tipoDe(v)].archivo}_${esc(v.n)}_${v.predio.replace(/\s+/g,"_")}${S?"_"+S.name.replace(/[^\wÁÉÍÓÚÑáéíóúñ]+/g,"_"):""}_${fmtD(v.fecha)}.pdf`;
async function clPdf(v,subir,sec){ /* v241: sec = nombre de una sección del resumen (solo esa) */
  if(!window.jspdf){toast("No se pudo cargar el generador de PDF.");return}
  await flush();if(!subir)toast("Preparando el informe…");
  if(!subir&&!sec&&v.estado==="cerrada"){const n=clPdfNombre(v);if(await pdfGuardado(v,{mod:"cl",tipo:tipoDe(v),ruta:carpetaVisita(v),nombre:n},n,"Informe listo."))return;toast("Preparando el informe…")} /* v317 */
  const TV=tipoDe(v),KV=CLK[TV];const prev=visitaAnterior(v),H=hallazgos(v.predio,TV);
  const SEC0=sec?seccionesDe(TV,itemsDe(v)).find(x=>x.name===sec)||null:null; /* v241 */
  const ITV=SEC0?itemsDe(v).filter(SEC0.f):itemsDe(v);
  const PJ=(x,g)=>puntaje(x,SEC0?(g?(i=>SEC0.f(i)&&g(i)):SEC0.f):g);
  /* v82: el informe muestra solo los puntos que aplican; los N/A y las áreas donde no aplica ninguno se omiten */
  const esNA=it=>{const r=v.items&&v.items[it.key];return !!(r&&r.e==="NA")};
  const ITA=ITV.filter(it=>!esNA(it)),nNA=ITV.length-ITA.length;
  const conObs=ITA.filter(it=>{const r=v.items&&v.items[it.key];return r&&(clObs(r)||(r.fotos||[]).length||(esHallazgo(r.e)&&(r.acc||r.resp||r.plazo)))});
  const refs=[];conObs.forEach(it=>((v.items[it.key]||{}).fotos||[]).forEach(f=>refs.push(f)));
  const IM=await pdfImgs(refs,!subir); /* v248 */
  const {jsPDF}=window.jspdf;const d=new jsPDF({unit:"mm",format:"a4"});const L=15,W=180;let y=10;
  const nueva=()=>{d.addPage();y=15};const chk=h=>{if(y+h>282)nueva()};
  const COL={C:[30,110,50],P:[150,110,20],N:[170,40,40],NA:[110,110,110]};const FILL={C:[226,240,224],P:[244,236,206],N:[246,222,222],NA:[236,238,240]};
  const titulo=t=>{chk(14);d.setFont("helvetica","bold");d.setFontSize(12);d.setTextColor(44,76,164);d.text(t,L,y);d.setTextColor(0);y+=6.5};
  /* encabezado */
  const AZ=[44,76,164],VE=[36,140,60],CA=[100,60,20];try{d.addImage(MARCA,"PNG",L,y,22.5,20.3)}catch(e){}
  d.setFont("helvetica","bold");{let fs=15;d.setFontSize(fs);while(d.getTextWidth(KV.pdf)>W-30&&fs>10){fs-=0.5;d.setFontSize(fs)}}d.setTextColor(...AZ);d.text(KV.pdf,L+28,y+9);d.setTextColor(90);d.setFontSize(10);d.setFont("helvetica","normal");d.text(`${v.predio} · Visita ${esc(v.n)} · ${fmtD(v.fecha)}${SEC0?" · Solo «"+SEC0.name+"»":""}${v.anulada?" · ANULADA":v.estado!=="cerrada"?" · BORRADOR":""}`,L+28,y+16);d.setTextColor(0);d.setFillColor(...AZ);d.rect(L,y+23.5,W*0.5,1.6,"F");d.setFillColor(...VE);d.rect(L+W*0.5,y+23.5,W*0.3,1.6,"F");d.setFillColor(...CA);d.rect(L+W*0.8,y+23.5,W*0.2,1.6,"F");y+=31;
  d.setFontSize(9.5);d.text(`${KV.rev||"Revisor(es)"}: ${v.revisor||"-"}`,L,y);d.text(`${KV.acomp}: ${v.administrador||"-"}`,L+95,y);y+=5;
  if(v.reabierta&&v.reabierta.length){const r=v.reabierta[v.reabierta.length-1];d.setFontSize(8.5);d.setTextColor(90);const ls=d.splitTextToSize(`Reabierta el ${fmtD(r.fecha)} por ${quien(r.por)}${r.motivo?": "+r.motivo:""}${v.reabierta.length>1?` (reabierta ${v.reabierta.length} veces)`:""}.`,175);d.text(ls,L,y);y+=ls.length*3.8+1;d.setTextColor(0);d.setFontSize(9.5)} /* v162 */
  const CHP=(TV==="huespedes"||chEval(v))&&(!SEC0||TV==="huespedes"||chItems(v).some(SEC0.f)); /* v241: con una sección que no es la casa, sin los datos de la casa */ /* v152: también en Visitas a predios, si se revisó la casa */
  if(CHP){d.text(`${TV==="huespedes"?"":"Casa de huéspedes: "}Casa: ${v.casa||"-"} · Capacidad: ${v.capacidad?v.capacidad+" personas":"-"} · Tipo de uso: ${v.uso||"-"} · Ocupación: ${v.ocup||"-"}`,L,y);y+=5;
    const rr=chRes(v),rc=rr==="conf"?[30,110,50]:rr==="obs"?[150,110,20]:[170,40,40];d.setFont("helvetica","bold");const rt=TV==="huespedes"?"Resultado de inspección:":"Casa de huéspedes, resultado:";d.text(rt,L,y);const xr=L+d.getTextWidth(rt+" ");d.setTextColor(...rc);d.text(CH_RES[rr]+(v.resultado&&v.resultado!==chResProp(v)?" (elegido por quien revisa)":""),xr,y);d.setTextColor(0);d.setFont("helvetica","normal");y+=5}
  if(TV==="camionetas"){const a=actaPatente(v.predio),ve=(a&&a.veh)||{},ki=cmKmInfo(v);
    d.text(`Camioneta: ${[ve.tipoVeh,ve.marca,ve.modelo,ve.anio].filter(Boolean).join(" ")||"-"} · Predio: ${v.predioCampo||"-"}${a?` · Acta de entrega del ${fmtD(a.fecha)}`:" · sin acta de entrega en la app"}`,L,y);y+=5;
    d.text(`Kilometraje: ${ki?ki.k.toLocaleString("es-CL")+" km":"-"}${ki?" · "+cmKmTxt(ki):""}`,L,y);y+=5}
  d.text(`Comparado con: ${prev?`visita ${esc(prev.n)} del ${fmtD(prev.fecha)}`:"sin visita anterior"}`,L,y);y+=8;
  const EV=it=>{const r=v.items&&v.items[it.key];return r&&r.e},PV=it=>{const r=prev&&prev.items&&prev.items[it.key];return r&&r.e},RK={C:0,P:1,N:2};
  const CK={};if(prev)ITA.forEach(it=>{const a=PV(it),b=EV(it);let k="";if(a&&a!=="NA"&&b&&b!=="NA"){if(esHallazgo(a)&&b==="C")k="corr";else if(RK[b]>RK[a])k="emp";else if(esHallazgo(a)&&esHallazgo(b))k=RK[b]<RK[a]?"mej":"sig"}else if(b&&esHallazgo(b))k="nue";CK[it.key]=k});
  const nK=(...ks)=>Object.values(CK).filter(k=>ks.includes(k)).length;
  const P0=prev?PJ(prev).pct:null,P1=PJ(v).pct;
  if(prev){chk(34);d.setFillColor(242,245,248);d.roundedRect(L,y-2,W,27,2,2,"F");
    d.setFont("helvetica","normal");d.setFontSize(8.5);d.setTextColor(90);d.text("Cumplimiento",L+4,y+3);
    d.setFont("helvetica","bold");d.setFontSize(22);d.setTextColor(44,76,164);d.text(P1===null?"-":P1+" %",L+4,y+13);
    if(P0!==null&&P1!==null){const df=P1-P0;d.setFontSize(8.5);d.setTextColor(...(df>0?COL.C:df<0?COL.N:[90,90,90]));d.text(`Visita ${esc(prev.n)}: ${P0} % · ${df>0?"sube "+df:df<0?"baja "+(-df):"igual"}${df?(Math.abs(df)===1?" punto":" puntos"):""}`,L+4,y+20)}
    const K=[["Corregidos",nK("corr"),COL.C],["Empeoraron",nK("emp"),COL.N],["Siguen abiertos",nK("sig","mej"),COL.P],["Nuevos",nK("nue"),[90,90,90]]];
    K.forEach(([t,nn,c],i)=>{const x=L+62+i*29.5;d.setFillColor(255);d.roundedRect(x,y,27.5,21,1.5,1.5,"F");d.setFont("helvetica","bold");d.setFontSize(17);d.setTextColor(...c);d.text(String(nn),x+13.75,y+10,{align:"center"});d.setFont("helvetica","normal");d.setFontSize(7.5);d.setTextColor(70);d.text(t,x+13.75,y+16.5,{align:"center"})});
    d.setTextColor(0);y+=29;
    const hist=validas(v.predio,TV).filter(x=>!x.anulada&&(x.estado==="cerrada"||x.id===v.id)&&(+x.n||0)<=(+v.n||0)).sort((a,b)=>(+a.n||0)-(+b.n||0)).slice(-6);
    if(hist.length>1){d.setFont("helvetica","normal");d.setFontSize(8.5);d.setTextColor(70);d.text("Últimas visitas: "+hist.map(x=>`visita ${esc(x.n)} ${PJ(x).pct===null?"-":PJ(x).pct+" %"}`).join("  ->  "),L,y);d.setTextColor(0);y+=7}
  }
  /* 1. resumen por área */
  titulo("Resumen");d.setFontSize(8.5);
  const colsR=prev?[42,17,17,21,20,26,18,19]:[60,24,24,24,24,24]; /* v164: también en casas de huéspedes (antes, Sí / No) */const SECV=seccionesDe(TV,ITV);const headR=[SECV.col].concat(["Cumple","Parcial","No cumple"]).concat(["Evaluados","Cumplimiento"]).concat(prev?[`Visita ${esc(prev.n)}`,"Cambio"]:[]);
  const dl=(a,b)=>a===null||b===null?"-":{t:b===a?"igual":(b-a>0?"+":"")+(b-a)+" pts",c:b-a>0?COL.C:b-a<0?COL.N:[90,90,90]};
  const sinAplicar=SECV.filter(a=>ITV.some(a.f)&&!ITA.some(a.f)).map(a=>a.name);
  const fila=(cells,bold,fill)=>{chk(7);let x=L;if(fill){d.setFillColor(...fill);d.rect(L,y-4.2,W,6.5,"F")}d.setFont("helvetica",bold?"bold":"normal");cells.forEach((c,i)=>{if(c&&typeof c==="object"){d.setTextColor(...c.c);d.text(String(c.t),x+1.5,y);d.setTextColor(0)}else d.text(String(c),x+1.5,y);x+=colsR[i]});y+=6.5};
  fila(headR,true,[228,234,248]);
  const cnt=(f,e)=>ITV.filter(i=>f(i)&&v.items&&v.items[i.key]&&v.items[i.key].e===e).length;
  SECV.forEach(a=>{const f=a.f;if(!ITA.some(f))return;const s=PJ(v,f);const s0=prev?PJ(prev,f).pct:null;fila([a.name].concat([cnt(f,"C"),cnt(f,"P"),cnt(f,"N")]).concat([s.n,s.pct===null?"-":s.pct+" %"]).concat(prev?[s0===null?"-":s0+" %",dl(s0,s.pct)]:[]),false,null)});
  const T=PJ(v);fila(["Total"].concat([cnt(()=>true,"C"),cnt(()=>true,"P"),cnt(()=>true,"N")]).concat([T.n,T.pct===null?"-":T.pct+" %"]).concat(prev?[P0===null?"-":P0+" %",dl(P0,T.pct)]:[]),true,[242,245,248]);
  y+=5;
  /* 2. check list completo: cada punto con su resultado */
  titulo(`Check list (${ITA.length} ${ITA.length===1?"punto que aplica":"puntos que aplican"})`);
  if(nNA){const q=sinAplicar.length?` ${sinAplicar.length===1?sinAplicar[0]+" no aparece":sinAplicar.slice(0,-1).join(", ")+" y "+sinAplicar[sinAplicar.length-1]+" no aparecen"} porque ningún punto aplicaba.`:"";
    d.setFont("helvetica","italic");d.setFontSize(8.5);d.setTextColor(90);const l=d.splitTextToSize(`No se incluyen ${nNA===1?"el punto marcado":"los "+nNA+" puntos marcados"} como N/A (no aplica).${q}`,W);d.text(l,L,y-1);y+=l.length*3.8+2.5;d.setTextColor(0);d.setFont("helvetica","normal")}
  if(!ITA.length){d.setFontSize(9.5);d.text("Ningún punto aplicaba en esta visita.",L,y+2);y+=8}
  const cmp=!!prev;
  const cols=cmp?[{t:"Código",w:15},{t:"Punto revisado",w:101},{t:`Visita ${esc(prev.n)}`,w:32,c:1},{t:`Visita ${esc(v.n)} (actual)`,w:32,c:1,a:1}]:[{t:"Código",w:15},{t:"Punto revisado",w:133},{t:`Visita ${esc(v.n)} (actual)`,w:32,c:1,a:1}];
  const thead=()=>{chk(8);d.setFillColor(228,234,248);d.rect(L,y-4.5,W,6.5,"F");d.setFont("helvetica","bold");d.setFontSize(8.5);let x=L;cols.forEach(c=>{if(c.a)d.setTextColor(44,76,164);if(c.c)d.text(c.t,x+c.w/2,y,{align:"center"});else d.text(c.t,x+1.5,y);d.setTextColor(0);x+=c.w});d.setFont("helvetica","normal");y+=4};
  const chip=(e,x,w,yy,it)=>{const t=e?(it?lblE(e,it):lblT(e,TV)):"Sin revisar";const fc=e?FILL[e]:[245,245,245],tc=e?COL[e]:[130,130,130];d.setFillColor(...fc);d.roundedRect(x+1,yy-3.6,w-2,5,1.2,1.2,"F");d.setFont("helvetica","bold");d.setFontSize(7.8);d.setTextColor(...tc);d.text(t,x+w/2,yy,{align:"center"});d.setTextColor(0);d.setFont("helvetica","normal")};
  SECV.forEach(a=>{
    const its=ITA.filter(a.f);if(!its.length)return;
    chk(16);d.setFont("helvetica","bold");d.setFontSize(10);d.setFillColor(242,245,248);d.rect(L,y,W,6.5,"F");d.text(a.name,L+2,y+4.6);y+=10.5;thead();
    let grupo="";
    its.forEach(it=>{
      const r=(v.items||{})[it.key]||{},pr=prev&&prev.items&&prev.items[it.key];
      if(it.group!==grupo&&!(it.sheet==="ch"&&esAreaHu(it.area))){grupo=it.group;chk(10);d.setFont("helvetica","bolditalic");d.setFontSize(8);d.setTextColor(90);d.text(it.sheet==="ch"?it.group:`${it.fam} · ${it.group}`,L+1.5,y+3);d.setTextColor(0);y+=5}
      d.setFontSize(8.3);const tl=d.splitTextToSize((it.star?"(Clave) ":"")+it.txt,cols[1].w-3);
      const ob=clObs(r);const ol=ob?d.splitTextToSize("Obs.: "+ob,cols[1].w-3):[];
      const mk=cmp?CK[it.key]:"";const h=Math.max(mk==="emp"||mk==="corr"||mk==="mej"?9:6,tl.length*3.6+ol.length*3.3+2.4);
      if(y+h>282){nueva();thead()}
      d.setDrawColor(225);d.line(L,y+h,L+W,y+h);d.setDrawColor(0);
      let x=L;d.setFont("helvetica","normal");d.setFontSize(8);d.setTextColor(31,78,121);d.text(codigo(it),x+1.5,y+3.8);d.setTextColor(0);if(mk==="emp"||mk==="corr"||mk==="mej"){d.setFont("helvetica","bold");d.setFontSize(6.6);d.setTextColor(...(mk==="emp"?COL.N:mk==="mej"?COL.P:COL.C));d.text(mk==="emp"?"Empeoró":mk==="mej"?"Mejoró":"Corregido",x+1.5,y+7.3);d.setTextColor(0);d.setFont("helvetica","normal");d.setFontSize(8)}x+=cols[0].w;
      d.setFontSize(8.3);d.text(tl,x+1.5,y+3.8,{lineHeightFactor:1.25});
      if(ol.length){d.setFont("helvetica","italic");d.setFontSize(7.6);d.setTextColor(90);d.text(ol,x+1.5,y+3.8+tl.length*3.6,{lineHeightFactor:1.2});d.setTextColor(0);d.setFont("helvetica","normal")}
      x+=cols[1].w;
      if(cmp){chip(pr&&pr.e,x,cols[2].w,y+3.9,it);x+=cols[2].w}
      chip(r.e,x,cols[cols.length-1].w,y+3.9,it);
      y+=h;
    });
    y+=4;
  });
  /* 3. hallazgos y plan de acción */
  const hall=ITA.filter(it=>{const r=v.items&&v.items[it.key];return r&&esHallazgo(r.e)});
  const corr=prev?ITA.filter(it=>{const r=v.items&&v.items[it.key],pr=prev.items&&prev.items[it.key];return r&&r.e==="C"&&pr&&esHallazgo(pr.e)}):[];
  titulo(`Hallazgos y plan de acción (${hall.length})`);
  if(!hall.length){d.setFont("helvetica","normal");d.setFontSize(9.5);d.text("Sin puntos en Parcial o No cumple.",L,y);y+=7}
  hall.forEach(it=>{const r=v.items[it.key];const pr=prev&&prev.items&&prev.items[it.key];const hh=H[it.key];
    d.setFontSize(8.8);const lines=d.splitTextToSize(it.txt,W-34);
    const meta=[];if(pr&&pr.e)meta.push(`Visita ${esc(prev.n)}: ${lblE(pr.e,it)}${{emp:" (empeoró)",mej:" (mejoró, sigue abierto)",sig:" (sigue abierto)"}[CK[it.key]]||" (nuevo)"}`);else if(prev)meta.push("Nuevo");if(hh&&hh.estado==="abierto"&&v.estado==="cerrada"&&hh.desde.v<v.n)meta.push(`Abierto desde la visita ${hh.desde.v} (${fmtD(hh.desde.fecha)})`);
    const plan=[r.acc?"Acción: "+r.acc:"",r.resp?"Responsable: "+r.resp:"",r.plazo?"Plazo: "+fmtD(r.plazo):""].filter(Boolean).join("   ");
    const pl=plan?d.splitTextToSize(plan,W-6):[d.splitTextToSize("Sin plan de acción definido.",W-6)[0]];
    const h=5+lines.length*4+(meta.length?4.5:0)+pl.length*4+3;chk(h+2);
    d.setFillColor(...FILL[r.e]);d.roundedRect(L,y-1,W,h,1.5,1.5,"F");
    d.setFont("helvetica","bold");d.setFontSize(8.8);d.text(`${codigo(it)} · ${etqIt(it,TV)}`,L+2,y+3);d.setTextColor(...COL[r.e]);d.text(lblE(r.e,it),L+W-2,y+3,{align:"right"});d.setTextColor(0);let yy=y+7.5;
    d.setFont("helvetica","normal");d.text(lines,L+2,yy,{lineHeightFactor:1.25});yy+=lines.length*4;
    if(meta.length){d.setFontSize(8);if(CK[it.key]==="emp"){d.setFont("helvetica","bold");d.setTextColor(...COL.N)}else d.setTextColor(90);d.text(meta.join("   "),L+2,yy);d.setTextColor(0);d.setFont("helvetica","normal");yy+=4.5}
    d.setFontSize(8.3);d.setFont("helvetica",plan?"bold":"italic");d.text(pl,L+2,yy,{lineHeightFactor:1.2});d.setFont("helvetica","normal");
    y+=h+3});
  if(corr.length){y+=2;titulo(`Corregidos desde la visita anterior (${corr.length})`);d.setFont("helvetica","normal");d.setFontSize(8.8);
    corr.forEach(it=>{const l=d.splitTextToSize(`${codigo(it)} · ${it.txt}`,W-4);chk(l.length*4+1.5);d.text(l,L+2,y);y+=l.length*4+1.5});y+=3}
  /* 4. al final: observaciones con sus fotografías */
  if(conObs.length){
    nueva();titulo(`Observaciones y fotografías (${conObs.length})`);
    conObs.forEach(it=>{const r=v.items[it.key]||{};const ob=clObs(r);const fs=(r.fotos||[]).map(f=>IM[f]).filter(Boolean);
      d.setFontSize(9);const tl=d.splitTextToSize(it.txt,W-36);const ol=ob?d.splitTextToSize(ob,W-4):[];
      const IW=(W-8)/3,MH=50;const filasF=Math.ceil(Math.min(fs.length,6)/3);
      chk(8+tl.length*4.2+ol.length*4+(filasF?MH+4:0));
      d.setDrawColor(200);d.line(L,y-2,L+W,y-2);d.setDrawColor(0);
      d.setFont("helvetica","bold");d.setFontSize(9);d.text(`${codigo(it)} · ${etqIt(it,TV)}`,L,y+2);
      if(r.e){d.setTextColor(...COL[r.e]);d.text(lblE(r.e,it),L+W,y+2,{align:"right"});d.setTextColor(0)}
      y+=6.5;d.setFont("helvetica","normal");d.text(tl,L,y,{lineHeightFactor:1.25});y+=tl.length*4.2;
      if(ol.length){d.setFont("helvetica","italic");d.setFontSize(8.8);d.setTextColor(60);d.text(ol,L,y+0.5,{lineHeightFactor:1.25});d.setTextColor(0);d.setFont("helvetica","normal");y+=ol.length*4+1.5}
      if(fs.length){let x=L,n=0;fs.slice(0,6).forEach((im,i)=>{if(i===3){y+=MH+3;chk(MH+4);x=L}let w=IW,hh=w*im.h/im.w;if(hh>MH){hh=MH;w=hh*im.w/im.h}try{d.addImage(im.data,"JPEG",x+(IW-w)/2,y,w,hh)}catch(e){}x+=IW+4;n=i});y+=MH+4;if(fs.length>6){d.setFontSize(7.5);d.setTextColor(110);d.text(`(${fs.length-6} fotos más en la carpeta de OneDrive)`,L,y);d.setTextColor(0);y+=4}}
      else if((r.fotos||[]).length){d.setFontSize(8);d.setTextColor(110);d.text("Las fotos no se pudieron cargar; están en la carpeta de OneDrive.",L,y+1);d.setTextColor(0);y+=5}
      y+=5});
  }
  /* v151: casas de huéspedes: fecha de cierre y nota normativa al final */
  if(CHP){chk(40);y+=4;d.setFont("helvetica","normal");d.setFontSize(9.5);d.text(`Fecha de cierre: ${v.estado==="cerrada"&&v.cerrada?fmtD(v.cerrada):"-"}`,L,y);y+=9;
    {const PO=TV==="visitas"?chOcupantes(v):[];if(PO.length){ /* v160: personas en la casa de huéspedes */
      titulo(`Personas en la casa de huéspedes (${PO.filter(x=>x.esta!==false).length})`);const cw=[44,52,26,24,34];let x0;
      const fh=(cells,b)=>{chk(7);x0=L;d.setFont("helvetica",b?"bold":"normal");d.setFontSize(8.3);if(b){d.setFillColor(228,234,248);d.rect(L,y-4.2,W,6.2,"F")}
        let hmax=1;const ls=cells.map((c,i)=>{const t=d.splitTextToSize(String(c==null?"":c),cw[i]-2.5);hmax=Math.max(hmax,t.length);return t});
        ls.forEach((t,i)=>{const warn=!b&&i===4&&/^(Ya no|Sin acta)/.test(cells[4]);if(warn)d.setTextColor(170,40,40);d.text(t,x0+1.5,y);if(warn)d.setTextColor(0);x0+=cw[i]});y+=Math.max(6.2,hmax*3.7+2.2)};
      fh(["Vivienda","Persona","RUT","Acta de entrega","En la visita"],true);
      PO.forEach(x=>fh([x.vivienda||"-",x.nombre||"-",x.rut?rutFmt(x.rut):"-",x.sinActa?"Sin acta":x.desde?fmtD(x.desde):"Sí",chOcupTxt(x)],false));
      d.setFont("helvetica","normal");y+=4}}
    titulo("Referencia normativa y aclaración sobre baños mixtos");d.setFont("helvetica","normal");d.setFontSize(8.5);d.setTextColor(60);const nl=d.splitTextToSize(CH_NOTA,W);chk(nl.length*3.8+8);d.text(nl,L,y,{lineHeightFactor:1.25});y+=nl.length*3.8+3;
    d.text("Texto vigente consultado: D.S. N.º 594/1999, Biblioteca del Congreso Nacional (Ley Chile).",L,y);d.setTextColor(0);y+=6}
  const n=d.getNumberOfPages();for(let i=1;i<=n;i++){d.setPage(i);d.setFont("helvetica","normal");d.setFontSize(7.5);d.setTextColor(110);d.text(`Página ${i} de ${n}`,195,289,{align:"right"});const a=autoriaTxt(v);if(a)d.text(d.splitTextToSize("Registro en la app: "+a.charAt(0).toLowerCase()+a.slice(1),150)[0],15,289);d.setTextColor(0)}
  const name=clPdfNombre(v,SEC0);
  if(subir){pdfSello(d,v,pdfFotosOk(refs,IM)===true); /* v317 */
    await clSubir(carpetaVisita(v),name,d.output("blob"),"application/pdf",TV);return pdfFotosOk(refs,IM)} /* v312: si falla, queda en la lista (pdfsEnCola) */
  await guardarPDF(d,name,"Informe listo.",IM);
}

/* marca de que el módulo cargó completo (la revisa el arranque en index.html) */
window.MOD_CHECKLIST=true;
window.MODV=window.MODV||{};window.MODV["checklist"]="317"; /* v137 (M-29): versión del módulo (se sube con APP_VER en cada versión) */

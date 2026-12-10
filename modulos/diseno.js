/* Puduhue Terreno · modulos/diseno.js (desde la v274): sistema de diseño.
   Las piezas de pantalla, definidas una sola vez. Sus estilos («ds-…») y medidas («--ds-…») están al final de estilos.css
   (sección v274). Administración › Sistema de diseño (vista «dsg») las muestra todas, de día y de noche.
   Reglas: letra de 12, 13, 15, 17, 20, 26 y 32 px; pesos 400, 600 y 700; radios de 8, 12 y 20 px y píldora; botones de 36, 44
   y 52 px (el chico con 44 px para el dedo); campos de 48 px; espacios de 4, 8, 12, 16, 24 y 32 px; colores solo por nombre.
   Las pantallas se pasan a estas piezas por etapas: 2 Inicio, barra de abajo, menú y Cuenta; 3 Rendiciones; 4 Check list;
   5 Actas y Capacitaciones; 6 Bodega y Stock; 7 Ordeña y Administración. */
const DS_ICO={
  chev:`<svg class="ds-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5"/></svg>`,
  info:`<svg class="ds-ai" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>`,
  av:`<svg class="ds-ai" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17h.01"/></svg>`,
  mal:`<svg class="ds-ai" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/></svg>`,
  ok:`<svg class="ds-ai" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.7L16 9.8"/></svg>`,
  volver:`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`
};
/* atributos extra: {"data-k":"x", disabled:true} */
const dsAt=o=>Object.entries(o||{}).filter(([,v])=>v!==undefined&&v!==null&&v!==false).map(([k,v])=>v===true?` ${k}`:` ${k}="${esc(String(v))}"`).join("");
const dsAccion=a=>a?` data-a="${esc(a)}"`:"";
/* título de la pantalla y su bajada */
const dsTitulo=(t,sub)=>`<div class="ds-titulo"><h1>${esc(t)}</h1>${sub?`<p>${esc(sub)}</p>`:""}</div>`;
/* título de una sección, con algo a la derecha (por ejemplo un botón chico) */
const dsSeccion=(t,der)=>`<div class="ds-seccion"><h2>${esc(t)}</h2>${der||""}</div>`;
/* botón. tipo: "pri" (principal, uno por pantalla), "sec" (secundario, por defecto), "txt" (solo texto), "pel" (borrar o anular).
   tam: "s" (36 px, con 44 para el dedo), "m" (44 px, por defecto), "l" (52 px; en el teléfono, de lado a lado) */
function dsBtn(t,o={}){const c=["ds-btn","ds-"+(o.tipo||"sec"),"ds-"+(o.tam||"m")].concat(o.cls?[o.cls]:[]).join(" ");
  return `<button type="button" class="${c}"${dsAccion(o.a)}${dsAt(o.at)}${o.off?" disabled":""}>${o.ico||""}<span>${esc(t)}</span></button>`}
/* estado (píldora). tipo: "ok", "av" (aviso), "mal", "info" o nada (neutro) */
const dsEstado=(t,tipo)=>`<span class="ds-estado${tipo?" ds-"+tipo:""}">${esc(t)}</span>`;
/* tarjeta de cifras: [{v:"84,8 %", t:"Puntaje general", s:"julio a diciembre", est:"ok"|"av"|"mal", principal:true, a, at}].
   La principal va arriba y a lo ancho (32 px). Las demás, en columnas (26 px); en el teléfono, de a dos, salvo tres cifras cortas. */
function dsCifras(L,o={}){const R=L.filter(x=>!x.principal),corta=R.length===3&&R.every(x=>String(x.v).length<=5);
  return `<div class="ds-cifras${corta?" ds-cortas":""}${o.cls?" "+o.cls:""}" data-n="${R.length}">${L.map(x=>{const tag=x.a?"button":"div";
    return `<${tag}${x.a?` type="button"${dsAccion(x.a)}`:""}${dsAt(x.at)} class="ds-cifra${x.principal?" ds-principal":""}${x.est?" ds-"+x.est:""}"><b>${esc(x.v)}</b><span>${esc(x.t)}</span>${x.s?`<small>${esc(x.s)}</small>`:""}</${tag}>`}).join("")}</div>`}
/* fila de una lista: {t, s, ico, est:{t,tipo}, meta, a, at}. Con acción termina en «›» */
function dsFila(x){const tag=x.a?"button":"div";
  return `<${tag} class="ds-fila"${x.a?` type="button"${dsAccion(x.a)}`:""}${dsAt(x.at)}>${x.ico?`<span class="ds-fila-ico">${x.ico}</span>`:""}<span class="ds-fila-t"><b>${esc(x.t)}</b>${x.s?`<span>${esc(x.s)}</span>`:""}</span>${x.est?dsEstado(x.est.t,x.est.tipo):""}${x.meta?`<span class="ds-fila-m">${esc(x.meta)}</span>`:""}${x.a?DS_ICO.chev:""}</${tag}>`}
const dsLista=L=>`<div class="ds-lista">${L.map(dsFila).join("")}</div>`;
/* tarjeta simple */
const dsTarjeta=(t,txt,pie)=>`<div class="ds-tarjeta">${t?`<h3>${esc(t)}</h3>`:""}${txt?`<p>${esc(txt)}</p>`:""}${pie?`<div class="ds-tarjeta-pie">${pie}</div>`:""}</div>`;
/* pestañas: 2 a 4 vistas de una misma pantalla. L: [{v, t, n}] */
const dsPestanas=(L,sel,a,etq)=>`<div class="ds-pestanas" role="tablist"${etq?` aria-label="${esc(etq)}"`:""}>${L.map(x=>`<button type="button" role="tab"${dsAccion(a)} data-v="${esc(x.v)}" aria-selected="${x.v===sel}">${esc(x.t)}${x.n!=null?` <b>${esc(x.n)}</b>`:""}</button>`).join("")}</div>`;
/* filtros de una lista (píldoras con contador; si no caben, se deslizan) */
const dsFiltros=(L,sel,a,etq)=>`<div class="ds-filtros" role="group"${etq?` aria-label="${esc(etq)}"`:""}>${L.map(x=>`<button type="button" class="ds-filtro"${dsAccion(a)} data-v="${esc(x.v)}" aria-pressed="${x.v===sel}">${esc(x.t)}${x.n!=null?`<b>${esc(x.n)}</b>`:""}</button>`).join("")}</div>`;
/* aviso dentro de la pantalla. tipo: "info" (por defecto), "av", "mal", "ok" */
const dsAviso=(txt,tipo,tit)=>`<div class="ds-aviso ds-${tipo||"info"}">${DS_ICO[tipo||"info"]||DS_ICO.info}<div>${tit?`<b>${esc(tit)}</b>`:""}<span>${esc(txt)}</span></div></div>`;
/* campo con su nombre arriba. html: el <input>, <select> o <textarea>; error: texto en rojo abajo */
const dsCampo=(etq,html,o={})=>`<label class="ds-campo${o.error?" ds-mal":""}"><span>${esc(etq)}</span>${html}${o.error?`<small>${esc(o.error)}</small>`:o.ayuda?`<small>${esc(o.ayuda)}</small>`:""}</label>`;
/* botones de foto (regla fija): en el teléfono Cámara y Galería; en el computador, «Subir foto». at: atributos del <input type=file> */
function dsFotoBotones(at,mult){const A=dsAt(at),m=mult?" multiple":"";
  return ESCRITORIO()?`<label class="ds-foto-btn">${ICO_GAL}<span>Subir foto</span><input class="vh" type="file" accept="image/*"${m}${A}></label>`
    :`<label class="ds-foto-btn">${ICO_CAM}<span>Cámara</span><input class="vh" type="file" accept="image/*" capture="environment"${A}></label><label class="ds-foto-btn">${ICO_GAL}<span>Galería</span><input class="vh" type="file" accept="image/*"${m}${A}></label>`}

/* ---------- Administración › Sistema de diseño (vista «dsg») ---------- */
const DSG={tab:"hall",fil:"rev"};
function dsgEj(nota,html){return `<div class="dsg-ej">${html}</div>${nota?`<p class="dsg-nota">${esc(nota)}</p>`:""}`}
function dsGuiaHTML(){
  const C=[["Fondo","--ds-fondo","detrás de todo"],["Superficie","--ds-superficie","tarjetas, filas y hojas"],["Suave","--ds-suave","pestañas y estados neutros"],
    ["Línea","--ds-linea","bordes y separadores"],["Tinta","--ds-tinta","texto principal"],["Secundario","--ds-sec","texto de apoyo"],
    ["Enlace","--ds-enlace","acciones y botón principal"],["Barra","--ds-barra","barra de arriba y menú"],["Éxito","--ds-exito","cumple, al día"],
    ["Aviso","--ds-aviso","por revisar, en curso"],["Peligro","--ds-peligro","no cumple, errores"]];
  const T=[["cifra","Cifra","32 px · negrita","$3.356.630"],["titulo","Título de pantalla","26 px · negrita","Visitas a predios"],["seccion","Sección","20 px · negrita","Por revisar"],
    ["fila","Fila y tarjeta","17 px · semi","Bodega Central Osorno"],["texto","Texto","15 px · normal","Todas las bodegas al 09-12-2026."],
    ["nota","Nota","13 px · normal","Actualizado hace 5 minutos"],["etiqueta","Etiqueta","12 px · semi","Barra de abajo, estados"]];
  const E=[4,8,12,16,24,32],R=[["s","8 px","miniaturas"],["m","12 px","tarjetas, campos y botones"],["l","20 px","hojas"],["pildora","Píldora","filtros y estados"]];
  const icoB=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 4l9 6.5V20H3z"/><path d="M9 20v-6h6v6"/></svg>`;
  const icoR=`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>`;
  const icoC=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4h6v3H9z"/><path d="M7 5.5H5.5v15h13v-15H17"/><path d="m9 13 2 2 4-4"/></svg>`;
  const sel=`<select><option>Administrador del campo</option><option>Encargado de bodega</option></select>`;
  return band("Sistema de diseño","adm","Administración")+`<main class="wrap dsg">
    ${dsTitulo("Sistema de diseño","Las piezas de la app, definidas una sola vez. Las pantallas se pasan a este sistema por etapas; esta es la etapa 1 de 7.")}
    ${dsSeccion("Colores")}
    ${dsgEj("Cada color tiene un nombre y se usa solo para lo suyo. De noche cambian solos.",`<div class="dsg-col">${C.map(([n,v,u])=>`<div class="dsg-sw"><i style="background:var(${v})"></i><span><b>${n}</b><small>${u}</small></span></div>`).join("")}</div>`)}
    ${dsSeccion("Letra")}
    ${dsgEj("Siete tamaños y tres pesos (normal, semi y negrita). Nada bajo 12 px.",`<div class="dsg-tip">${T.map(([k,n,m,ej])=>`<div class="dsg-t"><span class="dsg-tm ds-f-${k}">${esc(ej)}</span><small><b>${n}</b> · ${m}</small></div>`).join("")}</div>`)}
    ${dsSeccion("Espacios y bordes")}
    ${dsgEj("Seis espacios: 16 px de margen en el teléfono y dentro de las tarjetas, 12 px entre tarjetas y 32 px entre secciones.",`<div class="dsg-esp">${E.map(x=>`<div><i style="width:${x}px"></i><small>${x} px</small></div>`).join("")}</div>`)}
    ${dsgEj("Cuatro radios.",`<div class="dsg-rad">${R.map(([k,n,u])=>`<div><i style="border-radius:var(--ds-r-${k})"></i><small><b>${n}</b> ${u}</small></div>`).join("")}</div>`)}
    ${dsSeccion("Botones")}
    ${dsgEj("Tres tamaños: grande (52 px) para la acción principal de la pantalla, normal (44 px) y chico (36 px, con 44 px para el dedo). Una forma para todos.",
      `<div class="dsg-btns">${dsBtn("Enviar a aprobación",{tipo:"pri",tam:"l",a:"dsgNada"})}
      <div class="dsg-fila">${dsBtn("Guardar",{tipo:"pri",a:"dsgNada"})}${dsBtn("Ver detalle",{a:"dsgNada"})}${dsBtn("Eliminar borrador",{tipo:"pel",a:"dsgNada"})}${dsBtn("Cancelar",{tipo:"txt",a:"dsgNada"})}</div>
      <div class="dsg-fila">${dsBtn("Agregar",{tipo:"pri",tam:"s",a:"dsgNada"})}${dsBtn("Excel",{tam:"s",a:"dsgNada"})}${dsBtn("Actualizar",{tam:"s",a:"dsgNada"})}${dsBtn("Enviar",{tipo:"pri",off:true})}</div></div>`)}
    <p class="dsg-nota">Principal: una por pantalla. Secundario: el resto. Solo texto: cancelar o volver. Peligro: borrar o anular.</p>
    ${dsSeccion("Tarjeta de cifras")}
    ${dsgEj("Una sola tarjeta para las cifras de arriba de cada módulo (hoy hay cuatro diseños). La cifra principal va a lo ancho.",
      dsCifras([{v:"$3.356.630",t:"Por rendir",s:"10 personas",principal:true},{v:"10",t:"Personas"},{v:"3",t:"Sin movimiento en 30 días",est:"av"}]))}
    ${dsgEj("",dsCifras([{v:"84,8 %",t:"Puntaje general",s:"Julio a diciembre",principal:true,est:"ok"},{v:"5",t:"Visitas"},{v:"1",t:"Hallazgo abierto",est:"mal"},{v:"+13",t:"Mejoras",est:"ok"}]))}
    ${dsgEj("",dsCifras([{v:"25 de 32",t:"Controles de hoy"},{v:"5",t:"Hallazgos abiertos",est:"mal"},{v:"12",t:"Cerrados este mes",est:"ok"},{v:"97 %",t:"Cumplimiento"}]))}
    ${dsgEj("Con valores largos, en el teléfono la primera va a lo ancho.",dsCifras([{v:"$26.505.800",t:"Valor del stock"},{v:"60",t:"Productos"},{v:"10",t:"Bajo reposición",est:"av"}]))}
    ${dsSeccion("Lista")}
    ${dsgEj("Filas de 56 px o más: nombre (17 px), detalle (13 px), estado o dato a la derecha y «›» cuando se abren. Una sola flecha en toda la app.",dsLista([
      {ico:icoB,t:"Bodega Central Osorno",s:"32 productos · contado hoy",est:{t:"Al día",tipo:"ok"},a:"dsgNada"},
      {ico:icoR,t:"Octubre de 2026",s:"8 documentos · $418.100",est:{t:"Por revisar",tipo:"av"},a:"dsgNada"},
      {ico:icoC,t:"Casa Anita",s:"Visita 3 · 11-12-2026",meta:"84,8 %",a:"dsgNada"}]))}
    ${dsSeccion("Pestañas y filtros")}
    ${dsgEj("Pestañas: de 2 a 4 vistas de la misma pantalla.",dsPestanas([{v:"hoy",t:"Hoy"},{v:"hall",t:"Hallazgos",n:3},{v:"hist",t:"Historial"},{v:"inf",t:"Informes"}],DSG.tab,"dsgTab","Vistas"))}
    ${dsgEj("Filtros: eligen qué filas se ven en una lista. Si no caben, se deslizan.",dsFiltros([{v:"todas",t:"Todas",n:26},{v:"rev",t:"Por revisar",n:4},{v:"apr",t:"Aprobadas",n:18},{v:"dev",t:"Devueltas",n:4}],DSG.fil,"dsgFil","Filtrar"))}
    ${dsSeccion("Estados y avisos")}
    ${dsgEj("Estados: píldora de 12 px, siempre con texto (no solo el color).",`<div class="dsg-fila">${dsEstado("Cumple","ok")}${dsEstado("Por revisar","av")}${dsEstado("No cumple","mal")}${dsEstado("Enviada","info")}${dsEstado("Borrador")}</div>`)}
    ${dsgEj("Avisos dentro de la pantalla, con ícono y texto de 15 px.",`<div class="dsg-col1">${dsAviso("Los cambios se guardan en el teléfono y se suben solos cuando hay señal.","info")}${dsAviso("Falta la firma de quien recibe.","av","Antes de cerrar")}${dsAviso("No se pudo subir la foto. Revisa la señal y vuelve a intentar.","mal")}${dsAviso("Rendición enviada a aprobación.","ok")}</div>`)}
    ${dsSeccion("Campos y fotos")}
    ${dsgEj("Campos de 48 px con letra de 17 px y el nombre arriba.",`${dsCampo("Patente",`<input value="KJTL-45" autocomplete="off">`)}${dsCampo("Responsable",sel)}${dsCampo("Kilometraje",`<input inputmode="numeric" placeholder="Ej.: 125.400">`,{error:"Falta el kilometraje."})}`)}
    ${dsgEj("Fotos: miniaturas de 72 px. En el teléfono, Cámara y Galería; en el computador, Subir foto.",`<div class="ds-foto"><span class="ds-foto-min dsg-f1"></span><span class="ds-foto-min dsg-f2"></span>${dsFotoBotones({"data-dsgfoto":"1"},true)}</div>`)}
    ${dsSeccion("Hoja y barra de arriba")}
    ${dsgEj("Hoja que sube desde abajo: radio de 20 px, título de 20 px y la acción principal abajo.",`<div class="ds-hoja dsg-hoja"><i class="ds-hoja-asa"></i><h3>Cerrar hallazgo</h3><p>Escribe qué se hizo para solucionarlo. La foto es opcional.</p>${dsCampo("Solución",`<textarea rows="2" placeholder="Ej.: Se cambió la manguera."></textarea>`)}<div class="ds-hoja-acc">${dsBtn("Cerrar hallazgo",{tipo:"pri",tam:"l",a:"dsgNada"})}${dsBtn("Cancelar",{tipo:"txt",a:"dsgNada"})}</div></div>`)}
    ${dsgEj("Barra de arriba: volver con 44 px para el dedo, título de 17 px y el estado.",`<div class="ds-barra"><button type="button" class="ds-barra-volver" data-a="dsgNada">${DS_ICO.volver}<span>Inicio</span></button><b>Rendiciones</b><span class="ds-estado ds-ok">Al día</span></div>`)}
    <p class="dsg-nota dsg-pie">Las medidas están en estilos.css (sección v274) y las piezas en modulos/diseno.js. Versión ${esc(APP_VER)}.</p>
  </main>`}
function dsClick(A,b){
  if(A==="dsg"){go("dsg");return true}
  if(A==="dsgTab"){DSG.tab=b.dataset.v;render();return true}
  if(A==="dsgFil"){DSG.fil=b.dataset.v;render();return true}
  if(A==="dsgNada")return true;
  return false}
window.MODV=window.MODV||{};window.MODV["diseno"]="277";
window.MOD_DISENO=true;

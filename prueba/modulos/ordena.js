/* Puduhue Terreno: módulo Ordeña (desde la v268). Antes era la app aparte Puduhue Lechería (repositorio puduhue/puduhue-lecheria):
   - Modo sala (ORD_SALA): el check list de ordeña que llenan los ordeñadores sin cuenta Microsoft, al abrir el QR de su sala
     (?k=clave). Usa el mismo almacenamiento del teléfono que la app Lechería (IndexedDB «lecheria» y las claves lec.* de
     localStorage), así cada teléfono conserva su sala, su identificación (lec.dev) y lo que tenga por enviar.
   - Panel (vista «ord»): lo que era el Panel de Ordeña (Hoy, Hallazgos, Historial, Informes, Salas y QR, Personas), para las personas
     de la lista de acceso del servidor de Lechería (administrador, supervisor, encargado de campo con sus salas).
   Los datos siguen en el servidor de Lechería (Cloudflare Worker «puduhue-lecheria») y en OneDrive (Apps de terreno / Check list
   ordeña): no se movió ningún registro. Las acciones empiezan con «odn» (onClickAccion las pasa a ordClick). */
const ORD_API="https://puduhue-lecheria.benjaminbarrientoscardenas.workers.dev";
const ORD_APP="https://puduhue.github.io/puduhue-terreno/";
const ORD_SECC=[
  {k:"A",t:"A. Control previo a comenzar la ordeña",items:[
    "Contar con ropa de trabajo limpia y EPP respectivo.",
    "Verificar el suministro de agua de procesos (nivel de estanques y/o funcionamiento de bombas) y bebederos.",
    "Verificar el suministro de energía en indicadores (220 V en cada fase o 380 V, según corresponda).",
    "Asegurar el correcto funcionamiento del equipo electrógeno (automático), de ser necesario.",
    "Verificar el correcto aseo del o los estanques de leche fresca, según corresponda.",
    "Poner en marcha el sistema de frío de estanques y verificar la correcta conexión de mangueras y/o válvulas.",
    "Instalar los filtros de partículas respectivos para leche fresca.",
    "Verificar válvula (abrir flujo) del pre-enfriador de placas para leche fresca.",
    "Chequear temperatura del agua caliente.",
    "Inspección visual de motores y bombas de vacío.",
    "Inspección visual de la dosificación de alimento por puesto y del sistema de alimentación en general.",
    "Verificar existencia suficiente de dipping.",
    "Verificar en el manovacuómetro el nivel de vacío.",
    "Revisar las unidades de ordeña: pezoneras y tubos cortos sin roturas.",
    "Verificar las válvulas drenadoras (4 válvulas: una foto de cada una).",
    "Generador (prueba semanal), inicio: anotar las horas del horómetro y los kWh del medidor, y tomar una foto del panel. Pasar la sala al generador; debe funcionar al menos 4 horas durante el día."]}, /* v269: A13 y A14; v272: A15; v284: A16; v287: A16 es el inicio de la prueba */
  {k:"B",t:"B. Control posterior a la ordeña",items:[
    "Verificar correcto suministro eléctrico.",
    "Verificar correcto suministro de agua en instalación y potreros (estanques y bombas funcionando).",
    "Chequear temperatura del agua caliente.",
    "Verificar existencia suficiente de químicos y detergente para equipo y estanques de leche.",
    "Verificar tendencia de frío (temperatura de la leche en estanque).",
    "Tomar la muestra de antibiótico respectiva.",
    "Dejar instalaciones ordenadas.",
    "Aseo general de sala y patio de espera.",
    "Chequear el funcionamiento del pre-enfriador de leche: verificar al tacto que el tubo de salida de la placa esté más frío que el de entrada.",
    "Generador (prueba semanal), cierre: anotar las horas del horómetro y los kWh del medidor, y tomar una foto del panel. Debe haber funcionado al menos 4 horas en el día."]} /* v269: B9; v287: B9 al tacto (sin temperaturas) y B10 */
];
const ORD_KEYS=ORD_SECC.flatMap(s=>s.items.map((_,i)=>s.k+(i+1)));
const ordSec=S=>ORD_KEYS.filter(k=>k[0]===S);
/* v269: puntos nuevos al final de cada parte (los anteriores conservan su número). Un registro de antes de ORD_NUEVOS_DESDE cuenta sobre
   los puntos de su día, salvo que ya traiga alguno de los nuevos; así no baja el cumplimiento de los días anteriores. */
const ORD_NUEVOS=["A13","A14","B9","A15","A16","B10"],ORD_NUEVOS_DESDE="2026-12-10",ORD_N269=["A13","A14","B9"];
/* v272: «Después de ordeñar» sin B1, B3 y B8 (en Casa Anita se marcaban N/A); A14 solo los lunes en el turno AM. Desde ORD_QUITADOS_DESDE;
   un registro que ya trae el punto lo conserva. */
const ORD_QUITADOS=["B1","B3","B8"],ORD_QUITADOS_DESDE="2026-12-09";
const ORD_SOLO={A14:{dias:[1],turnos:["AM"],txt:"Solo los lunes, turno AM"},A16:{dias:[5],turnos:["AM"],txt:"Solo los viernes, turno AM"},B10:{dias:[5],turnos:["PM"],txt:"Solo los viernes, turno PM"}};
/* v284: prueba semanal del generador (A16), desde ORD_DESDE: los días anteriores no la cuentan */
const ORD_DESDE={A16:"2026-12-18",B10:"2026-12-18"};
/* v285: puntos quitados desde una fecha propia (Benja, 16-12-2026: «Elimina la A4»; el generador se prueba en A16) */
const ORD_QUITADOS_K={A4:"2026-12-16"};
const ordAplica=(k,f,t)=>{const fs=String(f||"");if(ORD_DESDE[k]&&fs<ORD_DESDE[k])return false;if(ORD_QUITADOS_K[k]&&fs>=ORD_QUITADOS_K[k])return false;if(fs<ORD_QUITADOS_DESDE)return true;if(ORD_QUITADOS.includes(k))return false;
  const so=ORD_SOLO[k];return !so||(so.dias.includes(ordPF(fs).getDay())&&(!t||so.turnos.includes(t)))};
const ordSecF=(S,f,x,t)=>{const its=(x&&x.items)||{},fs=String(f||""),tt=t||(x&&x.turno),c269=fs>=ORD_NUEVOS_DESDE||ORD_N269.some(k=>its[k]);
  return ordSec(S).filter(k=>its[k]||((!ORD_NUEVOS.includes(k)||(ORD_N269.includes(k)?c269:fs>=ORD_NUEVOS_DESDE))&&ordAplica(k,fs,tt)))};
const ordNro=(k,L)=>{const i=L.indexOf(k);return i<0?+k.slice(1):i+1}; /* número correlativo del punto en su lista */
/* v272: fotos por punto. A5 dos estanques (la segunda si hay), A15 cuatro válvulas; A4 y A6 con foto opcional */
const ORD_FOTOS={A5:{n:2,min:1,et:["Estanque 1","Estanque 2 (si hay)"]},A15:{n:4,min:4,et:["Válvula 1","Válvula 2","Válvula 3","Válvula 4"]}};
const ORD_FOTO_OPC=["A4","A6"];
const ORD_FOTO_OPC_NC=["A16","B10"]; /* v286: foto opcional si es «No cumple» (Benja: «Déjala opcional con No cumple») */
/* v292: la foto es obligatoria solo con «No cumple» (Benja: «solo si no cumplen que sí sean obligatorias. Excepto la del generador»),
   también en A6 («No cumple que pida la foto»; antes, v272, siempre opcional). El generador (A16 y B10) la pide con «Cumple» y es
   opcional con «No cumple» (v286). ORD_FOTO_OPC ya no se usa. */
const ordFotosN=k=>ORD_FOTOS[k]?ORD_FOTOS[k].n:1,ordFotosMin=(k,it)=>{const e=it&&it.estado;if(ORD_FOTO_OPC_NC.includes(k))return e==="C"?1:0;return e==="NC"?(ORD_FOTOS[k]?ORD_FOTOS[k].min:1):0};
const ordFotosDe=it=>!it?[]:Array.isArray(it.fotos)&&it.fotos.some(Boolean)?it.fotos.filter(Boolean):it.foto?[it.foto]:[];
const ORD_AYUDA={A16:"Antes de encenderlo, anota las horas del horómetro y los kWh del medidor, y toma una foto del panel. Después pasa la sala al generador. En la tarde se anotan los de cierre.",
  B10:"Anota las horas del horómetro y los kWh del medidor, y toma una foto del panel; después vuelve la sala a la red. La app calcula cuánto funcionó desde la mañana: con menos de 4 horas, marca «No cumple» y cuenta por qué.",A15:"Toma una foto de cada una de las 4 válvulas drenadoras.",A5:"Una foto de cada estanque de leche fresca."}; /* v287: B9 sin temperaturas (se verifica al tacto) */
const ORD_MEDIDA="B9";
const ordNum=x=>{if(x===null||x===undefined||x==="")return null;const n=typeof x==="number"?x:parseFloat(String(x).replace(",","."));return isFinite(n)&&n>-10&&n<100?Math.round(n*10)/10:null};
const ordGrados=n=>n===null||n===undefined?"–":n.toLocaleString("es-CL",{maximumFractionDigits:1})+" °C";
const ordMedOk=m=>!!m&&ordNum(m.entrada)!==null&&ordNum(m.salida)!==null;
const ordDif=m=>ordMedOk(m)?Math.round((ordNum(m.entrada)-ordNum(m.salida))*10)/10:null;
const ordMedTxtT=m=>m?`Entrada ${ordGrados(ordNum(m.entrada))} · salida ${ordGrados(ordNum(m.salida))}${ordMedOk(m)?` · diferencia ${ordGrados(ordDif(m))}`:""}`:"";
/* v284: puntos con medida: B9 temperaturas { entrada, salida }; A16 horas del horómetro del generador { horas } */
const ORD_MED={A16:"horas",B10:"horas"}; /* v287: B9 sin temperaturas (los registros anteriores las conservan) */
const ORD_GEN_MIN=4; /* v287: horas mínimas del generador en el día (B10 menos A16) */
const ordHoras=x=>{if(x===null||x===undefined||x==="")return null;if(typeof x==="number")return isFinite(x)&&x>=0&&x<1e6?Math.round(x*10)/10:null;
  let s=String(x).replace(/\s/g,"");if(s.includes(","))s=s.replace(/\./g,"").replace(",",".");else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,"");
  if(!/^\d+(\.\d*)?$/.test(s))return null;const n=parseFloat(s);return isFinite(n)&&n<1e6?Math.round(n*10)/10:null};
const ordHorasTxt=n=>n===null||n===undefined?"–":n.toLocaleString("es-CL",{maximumFractionDigits:1})+" h";
/* v292: kWh del medidor del generador (medida.kwh; en B10, kwhIni son los de la mañana) */
const ordKwh=x=>{if(x===null||x===undefined||x==="")return null;if(typeof x==="number")return isFinite(x)&&x>=0&&x<1e8?Math.round(x*10)/10:null;
  let s=String(x).replace(/\s/g,"");if(s.includes(","))s=s.replace(/\./g,"").replace(",",".");else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,"");
  if(!/^\d+(\.\d*)?$/.test(s))return null;const n=parseFloat(s);return isFinite(n)&&n<1e8?Math.round(n*10)/10:null};
const ordKwhTxt=n=>n===null||n===undefined?"–":n.toLocaleString("es-CL",{maximumFractionDigits:1})+" kWh";
const ordKwhDia=m=>{const h=ordKwh(m&&m.kwh),i=ordKwh(m&&m.kwhIni);return h!==null&&i!==null?Math.round((h-i)*10)/10:null};
const ordEsHoras=m=>!!m&&typeof m==="object"&&"horas" in m;
const ordGenDia=m=>{const h=ordHoras(m&&m.horas),i=ordHoras(m&&m.inicio);return h!==null&&i!==null?Math.round((h-i)*10)/10:null}; /* v287: horas en el día */
const ordMedTxt=m=>!m?"":ordEsHoras(m)||"kwh" in m?`Horómetro ${ordHorasTxt(ordHoras(m.horas))}${ordKwh(m.kwh)!==null?` · medidor ${ordKwhTxt(ordKwh(m.kwh))}`:""}${ordGenDia(m)!==null?` · ${ordHorasTxt(ordGenDia(m))} en el día (desde ${ordHorasTxt(ordHoras(m.inicio))})`:""}${ordKwhDia(m)!==null?` · ${ordKwhTxt(ordKwhDia(m))} en el día`:""}`:ordMedTxtT(m);
const ordMedOkK=(k,m)=>ORD_MED[k]==="horas"?!!m&&ordHoras(m.horas)!==null&&ordKwh(m.kwh)!==null:ordMedOk(m); /* v292: horas y kWh */
const ordMedPide=(k,it)=>!!ORD_MED[k]&&(ORD_MED[k]!=="horas"||it.estado==="C"); /* las horas, obligatorias con «Cumple» */
const ordMedCorto=m=>!m?"":ordEsHoras(m)?(ordGenDia(m)!==null?ordHorasTxt(ordGenDia(m))+" en el día"+(ordKwhDia(m)!==null?" · "+ordKwhTxt(ordKwhDia(m)):""):ordHoras(m.horas)!==null?ordHorasTxt(ordHoras(m.horas))+(ordKwh(m.kwh)!==null?" · "+ordKwhTxt(ordKwh(m.kwh)):""):""):ordMedOk(m)?ordGrados(ordDif(m)):"";
const ordMedParen=m=>!ordMedCorto(m)?"":ordEsHoras(m)?` (horómetro ${ordHorasTxt(ordHoras(m.horas))}${ordKwh(m.kwh)!==null?`, medidor ${ordKwhTxt(ordKwh(m.kwh))}`:""}${ordGenDia(m)!==null?`; ${ordHorasTxt(ordGenDia(m))} en el día`:""}${ordKwhDia(m)!==null?`, ${ordKwhTxt(ordKwhDia(m))}`:""})`:` (dif. ${ordMedCorto(m)})`;
const ordMedEnvio=(k,m)=>ORD_MED[k]==="horas"?Object.assign({horas:ordHoras(m.horas)},ordHoras(m.inicio)!==null?{inicio:ordHoras(m.inicio)}:{},ordKwh(m.kwh)!==null?{kwh:ordKwh(m.kwh)}:{},ordKwh(m.kwhIni)!==null?{kwhIni:ordKwh(m.kwhIni)}:{}):{entrada:ordNum(m.entrada),salida:ordNum(m.salida)};
/* v302: tira de antibiótico (B6). El teléfono lee la foto (modulos/tiras.js); el resultado va en it.tira { kit, res, pos, posible, raz, por
   ("app" o "persona"), app (lo que leyó la app, si lo marcó una persona), antes ("pos": una foto anterior salió positiva), intentos }.
   Desde ORD_TIRA_DESDE es obligatorio: sin la foto y el resultado no se envía «Después de ordeñar» (servidor de Lechería: TIRA_DESDE). */
const ORD_TIRA="B6",ORD_TIRA_DESDE="9999-12-31"; /* sin fecha: Benja dice cuándo parte (22-12-2026); la misma en TIRA_DESDE de Lechería */
const ORD_TIRA_KIT={twin:"Twinsensor",tri:"Trisensor"},ORD_TIRA_LIN={twin:["T","B"],tri:["T","S","B"]},ORD_TIRA_NOM={T:"tetraciclinas",S:"sulfas",B:"betalactámicos"};
const ordTiraPide=(k,f,it)=>k===ORD_TIRA&&(String(f||"")>=ORD_TIRA_DESDE||!!(it&&it.tira));
const ordTiraA=L=>{const N=(L||[]).map(x=>ORD_TIRA_NOM[x]||x),u=N.pop();return N.length?N.join(", ")+(/^[iy]/i.test(u)?" e ":" y ")+u:u||""};
const ordTiraNC=t=>!!t&&(t.res==="pos"||t.antes==="pos"||t.app==="pos"); /* «No cumple»: positiva ahora, en una foto anterior o según la app */
const ordTiraCorto=t=>!t||!ORD_TIRA_KIT[t.kit]?"":t.res==="pos"?(t.posible?"Posible positiva":"Positiva"):ordTiraNC(t)?"Por revisar":"Negativa";
const ordTiraTxt=t=>!t||!ORD_TIRA_KIT[t.kit]?"":`Tira ${ORD_TIRA_KIT[t.kit]}: ${t.res==="pos"?`${t.posible?"posible positiva":"positiva"} a ${ordTiraA(t.pos)}`:"negativa"} (${t.por==="persona"?`marcada a mano; ${t.app==="pos"?"la app leyó positiva":t.app==="neg"?"la app leyó negativa":"la app no la pudo leer"}`:"leída por la app"}${t.antes==="pos"&&t.app!=="pos"?"; una foto anterior salió positiva":""})`;
const ordTiraEnvio=t=>{const o={kit:t.kit,res:t.res,pos:t.pos||[],por:t.por||"app"};for(const c of ["posible","raz","app","antes","intentos"])if(t[c]!==undefined&&t[c]!==null)o[c]=t[c];return o};
const ordTxt=k=>ORD_SECC.find(s=>s.k===k[0]).items[+k.slice(1)-1];
const ORD_PARTE={A:"Antes de ordeñar",B:"Después de ordeñar"},ORD_PC={A:"Antes",B:"Después"};
const ORD_ROL={admin:"Administrador",sup:"Supervisor",enc:"Encargado de campo"};
const ORD_EST={C:"Cumple",NC:"No cumple",NA:"N/A"};
const ORD_SEGE={C:"C",NC:"N",NA:"NA"}; /* colores de .seg (los mismos del check list de visitas) */
const ORD_SLOTS=[["AM","A"],["AM","B"],["PM","A"],["PM","B"]];
const ORD_MAX_MIN=3; /* minutos: la foto tiene que ser recién tomada */
const ordP2=n=>String(n).padStart(2,"0");
const ordYmd=d=>`${d.getFullYear()}-${ordP2(d.getMonth()+1)}-${ordP2(d.getDate())}`;
const ordPF=f=>{const [y,m,d]=String(f).split("-").map(Number);return new Date(y,m-1,d)};
const ordAdd=(f,n)=>{const d=ordPF(f);d.setDate(d.getDate()+n);return ordYmd(d)};
const ordDias=(a,b)=>Math.round((ordPF(b)-ordPF(a))/864e5);
const ordCorta=f=>f?f.slice(8,10)+"/"+f.slice(5,7):"";
const ORD_DS=["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
function ordNomDia(f){const d=ordDias(f,today());if(d===0)return"Hoy";if(d===1)return"Ayer";const s=ORD_DS[ordPF(f).getDay()];return s[0].toUpperCase()+s.slice(1)+" "+ordCorta(f)}
const ordHora=()=>{const d=new Date();return ordP2(d.getHours())+":"+ordP2(d.getMinutes())};
const ordRid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const ordLs={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
const ordPct=p=>p===null||p===undefined?"–":p+" %";
const ordFD=f=>{const s=String(f||"");return /^\d{4}-\d{2}-\d{2}/.test(s)?`${s.slice(8,10)}-${s.slice(5,7)}-${s.slice(0,4)}`:s}; /* v300: como fmtD, para los informes por correo */
const ordNomArch=t=>String(t).normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^A-Za-z0-9]+/g,"_").replace(/^_|_$/g,"");
ICO.ordena=`<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.2c3.3 4.1 6.2 7.5 6.2 10.8a6.2 6.2 0 0 1-12.4 0c0-3.3 2.9-6.7 6.2-10.8z"/><path d="M9.1 14.1l2 2 3.8-4"/></svg>`;
INI_MODC.ord=["ord","ordena"];

/* ======================= Modo sala: el check list de ordeña (sin cuenta Microsoft) ======================= */
/* Almacenamiento del teléfono: el mismo de la app Lechería (borradores, fotos y cola de envío) */
/* v301: el iPhone puede cortar la conexión con esta base cuando la app queda en segundo plano (InvalidStateError, UnknownError): antes la
   app seguía usando la conexión cortada y ningún reintento servía hasta cerrarla. Ahora se abre de nuevo y se reintenta. Si aun así no
   guarda (sin espacio, por ejemplo), lo no guardado queda en memoria (`mem`) y todo sigue funcionando mientras la app esté abierta;
   `ordIdb.err` es la causa (null si el teléfono guarda bien). Las fotos se guardan como datos (`{tipo,buf}`) y no como Blob: Safari a veces
   no acepta un Blob («Error preparing Blob/File data»); las guardadas antes como Blob se siguen leyendo. Un borrado que falla deja una marca (`x`) para no volver a leerlo. */
const ordIdb=(()=>{let dbp=null;const mem=new Map(),K=(st,k)=>st+"|"+k;
  const deFoto=async v=>v instanceof Blob&&v.arrayBuffer?{tipo:v.type,buf:await v.arrayBuffer()}:v,aFoto=v=>v&&v.buf instanceof ArrayBuffer?new Blob([v.buf],{type:v.tipo||"image/jpeg"}):v;
  const clon=v=>{try{return structuredClone(v)}catch(e){return v}};
  const abrir=()=>dbp||(dbp=new Promise((res,rej)=>{const r=indexedDB.open("lecheria",1);
    r.onupgradeneeded=()=>{const d=r.result;["drafts","fotos","outbox","kv"].forEach(n=>d.objectStoreNames.contains(n)||d.createObjectStore(n))};
    r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
  const soltar=()=>{const p=dbp;dbp=null;if(p)p.then(d=>{try{d.close()}catch(e){}},()=>{})};
  const una=async(p,st,modo,fn)=>{const d=await p;return new Promise((res,rej)=>{const t=d.transaction(st,modo),r=fn(t.objectStore(st));
    t.oncomplete=()=>res(r&&r.result);t.onerror=e=>rej((e.target&&e.target.error)||t.error);t.onabort=()=>rej(t.error||new DOMException("Se interrumpió","AbortError"))})};
  let lento=false; /* no respondió ni al reintentar: las siguientes esperan poco, hasta que vuelva a responder */
  const conLimite=p=>{let h;return Promise.race([p,new Promise((_,rej)=>{h=setTimeout(()=>rej(new DOMException("La memoria del teléfono no respondió","TimeoutError")),lento?1000:6000)})]).finally(()=>clearTimeout(h))};
  const tx=async(st,modo,fn)=>{for(let i=0;;i++){const p=abrir();try{const r=await conLimite(una(p,st,modo,fn));lento=false;return r}
    catch(e){if(dbp===p)soltar();const n=(e&&e.name)||"",tm=n==="TimeoutError";if(i>=2||/Quota/.test(n)||(tm&&(lento||i>=1))){if(tm)lento=true;throw e}await new Promise(r=>setTimeout(r,i?500:80))}}};
  const vaciar=async()=>{for(const [id,m] of [...mem]){await tx(m.st,"readwrite",s=>m.x?s.delete(m.k):s.put(m.v,m.k));if(mem.get(id)===m)mem.delete(id)}};
  const api={err:null,enMem:(st,k)=>{const m=mem.get(K(st,k));return !!m&&!m.x},
    get:async(st,k)=>{const m=mem.get(K(st,k));return aFoto(m?(m.x?undefined:clon(m.v)):await tx(st,"readonly",s=>s.get(k)))},
    put:async(st,k,v)=>{if(v instanceof Blob)v=await deFoto(v);
      try{await tx(st,"readwrite",s=>s.put(v,k));mem.delete(K(st,k))}
      catch(e){if(st==="kv")throw e;console.warn("almacenamiento de la sala",e);api.err=e||new Error("sin detalle");mem.set(K(st,k),{st,k,v:clon(v)});return}
      try{if(mem.size)await vaciar();api.err=null}catch(e){api.err=e||new Error("sin detalle")}},
    del:async(st,k)=>{try{await tx(st,"readwrite",s=>s.delete(k));mem.delete(K(st,k))}catch(e){if(st==="kv")throw e;mem.set(K(st,k),{st,k,x:1})}},
    all:async st=>{const M=[...mem.values()].filter(m=>m.st===st);let L=[];
      try{L=await tx(st,"readonly",s=>{const out=[];s.openCursor().onsuccess=e=>{const c=e.target.result;if(c){out.push({key:c.key,value:c.value});c.continue()}};return{result:out}})}catch(e){if(!M.length)throw e}
      return L.filter(x=>!mem.has(K(st,x.key))).concat(M.filter(m=>!m.x).map(m=>({key:m.k,value:clon(m.v)})))}};
  return api})();
/* v301: la causa en palabras simples (sigue a «porque»), qué hacer y el código (para la foto que mandan de terreno) */
function osCausa(e){const n=String((e&&e.name)||""),m=String((e&&e.message)||""),cod=n&&n!=="Error"?n:m.slice(0,80)||"sin detalle";
  if(/quota|space|disk/i.test(n+" "+m))return{t:"no tiene espacio libre",h:"Borra fotos o videos que no necesites.",cod};
  if(/^(InvalidState|Unknown|Abort|Timeout|TransactionInactive)Error$/.test(n))return{t:"se cortó la conexión con su memoria",h:"Después de enviar, cierra la app y ábrela de nuevo.",cod};
  if(/^(Security|NotAllowed)Error$/.test(n))return{t:"el navegador no deja guardar datos",h:"Abre la sala en una ventana normal, no privada.",cod};
  return{t:"hubo un error en la app",h:"Manda una foto de este mensaje a la administración.",cod:n&&m&&n!=="Error"?`${n}: ${m.slice(0,80)}`:cod}}
const osSinPunto=t=>String(t||"").trim().replace(/\.+$/,"");
/* v301: aviso en la pantalla mientras el teléfono no guarda lo que se responde */
function osMsgHTML(){let h=OS.msg?`<div class="info odn-err">${esc(OS.msg)}</div>`:"";
  if(ordIdb.err&&!OS.msgEnv){const c=osCausa(ordIdb.err);h+=`<div class="info odn-err"><b>Este teléfono no está guardando lo que respondes</b> porque ${esc(c.t)}. ${esc(c.h)} No cierres la app hasta enviar el control. Código: ${esc(c.cod)}.</div>`}
  return h}
/* v301: por qué un control quedó sin enviar ("" si es solo falta de señal y está guardado en el teléfono) */
function osNoEnviado(key){const e=OS.err,srv=e&&e.status?osSinPunto(e.message):"";
  if(ordIdb.enMem("outbox",key)){const c=osCausa(ordIdb.err);return `El teléfono no pudo guardar el control porque ${c.t}, y todavía no se pudo enviar: ${srv||"no hay señal"}. No cierres la app: lo vuelve a intentar sola. Código: ${c.cod}.`}
  if(srv)return `Guardado en este teléfono, pero todavía no se pudo enviar: ${srv}. La app lo vuelve a intentar sola.`;
  if(e&&typeof DOMException!=="undefined"&&e instanceof DOMException){const c=osCausa(e);return `Todavía no se pudo enviar porque ${c.t}. Cierra la app y ábrela de nuevo. Código: ${c.cod}.`}
  return ""}
let ORD_SALA=false;
const OS={clave:"",sala:null,dev:"",d:null,remoto:null,remotos:{AM:null,PM:null},saving:false,syncing:false,err:null,msg:"",msgEnv:"",nPend:0,fotos:{},cargando:false};
/* ?k= en la dirección (QR de la sala) abre el modo sala; sin la clave en la dirección, también si el teléfono ya tiene una sala y nadie
   inició sesión (por ejemplo, la app instalada en el teléfono de la sala). «Entrar con tu cuenta» lo salta solo en esa pestaña. */
function ordSalaArranque(modo){
  let k="";
  if(modo==="url"){try{k=new URLSearchParams(location.search).get("k")||""}catch(e){}if(!k)return false;
    ordLs.set("lec.k",k);try{sessionStorage.removeItem("odn-cuenta");history.replaceState(null,"",location.pathname)}catch(e){}}
  else{k=ordLs.get("lec.k")||"";if(!k)return false;try{if(sessionStorage.getItem("odn-cuenta"))return false}catch(e){}}
  ORD_SALA=true;OS.clave=k;
  try{OS.sala=JSON.parse(ordLs.get("lec.sala")||"null")}catch(e){OS.sala=null}if(OS.sala&&OS.sala.clave!==k)OS.sala=null;
  OS.dev=ordLs.get("lec.dev");if(!OS.dev){OS.dev="tel-"+ordRid();ordLs.set("lec.dev",OS.dev)}
  document.body.classList.add("ordsala");
  /* v290: la sala, siempre en modo día (no se guarda: el resto de la app sigue con el modo de la persona) */
  document.documentElement.dataset.theme="light";{const m=document.querySelector('meta[name="theme-color"]');if(m)m.content="#17375E"}
  osIniciar();return true;
}
const osUrl=(p,params)=>{const u=new URL(ORD_API+p);u.searchParams.set("k",OS.clave);Object.entries(params||{}).forEach(([k,v])=>u.searchParams.set(k,v));return u.toString()};
async function osApi(p,params,opts={}){
  if(window.__LEC_FAKE)return window.__LEC_FAKE(p,opts,Object.assign({k:OS.clave},params||{}));
  const r=await fetch(osUrl(p,params),opts);let j=null;try{j=await r.json()}catch(e){}
  if(!r.ok){const e=new Error((j&&j.mensaje)||("Error "+r.status));e.status=r.status;e.code=j&&j.error;throw e}
  return j;
}
const osSlot=(f,t)=>`${f}_${t}`;
function osVacio(fecha,turno){const q=ordLs.get("lec.quien")||"";
  return{fecha,turno,parte:null,area:"Sala de ordeña",administrador:(OS.sala&&OS.sala.administrador)||ordLs.get("lec.admin")||"",responsable:"", /* v272: el de la sala */
    partes:{A:{completadoPor:q,horaRegistro:""},B:{completadoPor:q,horaRegistro:""}},items:{},mod:{A:false,B:false},est:{A:null,B:null}}}
/* Una parte enviada solo se puede modificar desde el mismo teléfono y el mismo día (salvo que la administración la habilite) */
function osBloqueo(S){const p=OS.remoto&&OS.remoto.partes&&OS.remoto.partes[S];if(!p||p.desbloqueada)return null;
  if(!p.esTuyo)return{tipo:"otro",p};if(OS.d.fecha!==today())return{tipo:"cerrado",p};return null}
const osRO=()=>!!osBloqueo(OS.d.parte);
const osKeys=S=>OS.d&&OS.d.fecha>=today()?ordSec(S).filter(k=>OS.d.items[k]||ordAplica(k,OS.d.fecha,OS.d.turno)):ordSecF(S,OS.d&&OS.d.fecha,OS.d,OS.d&&OS.d.turno); /* v269; v272: sin los quitados y A14 solo lunes AM */
function osParteInfo(S){const d=OS.d,tot=osKeys(S).length,n=osKeys(S).filter(k=>d.items[k]&&d.items[k].estado).length;
  if(d.mod[S])return{txt:`${n}/${tot} · sin guardar`,cls:"R"};
  if(d.est[S]==="pendiente")return{txt:`${n}/${tot} · por enviar`,cls:"R"};
  if(d.est[S]==="enviado")return n===tot?{txt:"Completa",cls:"B"}:{txt:`${n}/${tot} · incompleta`,cls:"R"};
  return n?{txt:`${n}/${tot}`,cls:"R"}:{txt:"Pendiente",cls:"none"}}
const osSugerir=()=>osKeys("A").every(k=>OS.d.items[k]&&OS.d.items[k].estado)&&OS.d.est.A?"B":"A";
async function osGuardarBorrador(){if(OS.d)await ordIdb.put("drafts",osSlot(OS.d.fecha,OS.d.turno),OS.d)}
async function osParche(fecha,turno,fn){
  if(OS.d&&OS.d.fecha===fecha&&OS.d.turno===turno){fn(OS.d);await osGuardarBorrador();return true}
  const d=await ordIdb.get("drafts",osSlot(fecha,turno));if(d){fn(d);await ordIdb.put("drafts",osSlot(fecha,turno),d)}return false}
function osMezclar(r){const d=OS.d;
  for(const S of ["A","B"]){const forzar=!!osBloqueo(S);
    if(forzar){d.mod[S]=false;if(d.est[S]==="pendiente")d.est[S]="enviado"}
    else if(d.mod[S]||d.est[S]==="pendiente")continue;
    if(!ordSec(S).some(k=>r.items&&r.items[k]))continue;
    ordSec(S).forEach(k=>{const it=r.items[k];if(it)d.items[k]=Object.assign({estado:it.estado,obs:it.obs||"",foto:(Array.isArray(it.fotos)&&it.fotos[0])||it.foto||undefined},Array.isArray(it.fotos)&&it.fotos.length>1?{mas:it.fotos.slice(1).map(f=>f?{foto:f}:null)}:{},it.medida?{medida:it.medida}:{},it.tira?{tira:it.tira,at:(d.items[k]||{}).at}:{});else delete d.items[k]});
    const pm=r.partes&&r.partes[S];if(pm)d.partes[S]={completadoPor:pm.completadoPor||"",horaRegistro:pm.horaRegistro||""};
    d.est[S]="enviado"}
  if(!d.mod.A&&!d.mod.B&&r.administrador)d.administrador=r.administrador}
/* v287: prueba del generador. Horas de la mañana (A16 del control AM: el del servidor o, si no llegó, el borrador AM de este teléfono);
   se guardan en B10 como «inicio» para que el panel y los informes digan cuánto funcionó en el día. */
function osHorasIni(){const d=OS.d;if(!d||d.turno!=="PM")return null;const r=OS.remotos&&OS.remotos.AM,a=r&&r.items&&r.items.A16,l=OS.amLocal&&OS.amLocal.items&&OS.amLocal.items.A16;
  const v=a&&a.medida?ordHoras(a.medida.horas):null;return v!==null?v:(l&&l.medida?ordHoras(l.medida.horas):null)}
function osKwhIni(){const d=OS.d;if(!d||d.turno!=="PM")return null;const r=OS.remotos&&OS.remotos.AM,a=r&&r.items&&r.items.A16,l=OS.amLocal&&OS.amLocal.items&&OS.amLocal.items.A16;
  const v=a&&a.medida?ordKwh(a.medida.kwh):null;return v!==null?v:(l&&l.medida?ordKwh(l.medida.kwh):null)} /* v292 */
function osGenIni(){const it=OS.d&&OS.d.items&&OS.d.items.B10;if(!it||osRO())return;const i=osHorasIni(),kw=osKwhIni();if(i!==null)it.medida=Object.assign({},it.medida||{},{inicio:i});if(kw!==null)it.medida=Object.assign({},it.medida||{},{kwhIni:kw})}
const osKwhMal=it=>{const d=ordKwhDia(it&&it.medida);return d!==null&&d<0}; /* v292 */
function osKwhDifTxt(it){const m=it.medida||{},i=ordKwh(m.kwhIni),d=ordKwhDia(m);
  if(i===null)return `<span>kWh en el día</span><b class="falta">Sin los kWh de la mañana</b>`;
  if(ordKwh(m.kwh)===null)return `<span>kWh en el día (desde ${esc(ordKwhTxt(i))})</span><b class="falta">Anota los kWh</b>`;
  return `<span>kWh en el día</span><b class="${d<0?"ods-genmal":""}">${d<0?"Revisa los kWh":esc(ordKwhTxt(d))}</b>`}
const osGenMal=it=>{const d=ordGenDia(it&&it.medida);return d!==null&&(d<0||(it.estado==="C"&&d<ORD_GEN_MIN))};
function osGenDifTxt(it){const m=it.medida||{},i=ordHoras(m.inicio),h=ordHoras(m.horas),d=ordGenDia(m);
  if(i===null)return `<span>En el día</span><b class="falta">Sin las horas de la mañana</b>`;
  if(h===null)return `<span>En el día (desde ${esc(ordHorasTxt(i))})</span><b class="falta">Anota las horas</b>`;
  return `<span>En el día (mínimo ${ORD_GEN_MIN} h)</span><b class="${d<ORD_GEN_MIN?"ods-genmal":"ods-genok"}">${d<0?"Revisa las horas":esc(ordHorasTxt(d))}</b>`}
function osGenAviso(it){const m=it.medida||{},d=ordGenDia(m);if(d===null)return"";
  if(d<0)return `<span class="ods-req">Las horas de la tarde no pueden ser menores que las de la mañana (${esc(ordHorasTxt(ordHoras(m.inicio)))}): revísalas.</span>`;
  return it.estado==="C"&&d<ORD_GEN_MIN?`<span class="ods-req">Funcionó ${esc(ordHorasTxt(d))}, menos de ${ORD_GEN_MIN} horas: marca «No cumple» y cuenta por qué.</span>`:""}
const osLeer=(st,k)=>ordIdb.get(st,k).catch(e=>{ordIdb.err=e||new Error("sin detalle");return undefined}); /* v301 */
async function osCargar(fecha,turno,parte){
  const sl=osSlot(fecha,turno),[bor,colaA,colaB,am]=await Promise.all([osLeer("drafts",sl),osLeer("outbox",sl+"_A"),osLeer("outbox",sl+"_B"),turno==="PM"?osLeer("drafts",osSlot(fecha,"AM")):null]); /* v301: se lee todo antes de cambiar OS.d */
  OS.paso=null; /* v288: vuelve a la pantalla 1 */
  OS.d=bor||osVacio(fecha,turno);const d=OS.d;
  d.mod=d.mod||{A:false,B:false};d.est=d.est||{A:null,B:null};d.partes=d.partes||{A:{completadoPor:"",horaRegistro:""},B:{completadoPor:"",horaRegistro:""}};
  if(colaA)d.est.A="pendiente";if(colaB)d.est.B="pendiente";
  if(!String(d.administrador||"").trim()&&OS.sala&&OS.sala.administrador)d.administrador=OS.sala.administrador; /* v272 */
  OS.amLocal=am||null; /* v287: horas del generador de la mañana, si el control AM se hizo en este teléfono */
  d.parte=parte||osSugerir();OS.remotos={AM:null,PM:null};OS.remoto=null;osGenIni();render();
  if(navigator.onLine!==false){
    try{const [am,pm]=await Promise.all(["AM","PM"].map(t=>osApi("/api/registro",{fecha,turno:t,dispositivo:OS.dev})));
      if(OS.d.fecha!==fecha||OS.d.turno!==turno)return;
      OS.remotos={AM:am.registro,PM:pm.registro};OS.remoto=OS.remotos[turno];osGenIni(); /* v287 */
      if(OS.remoto){osMezclar(OS.remoto);if(!parte&&!OS.d.mod.A&&!OS.d.mod.B)OS.d.parte=osSugerir();await osGuardarBorrador()}
      render()}catch(e){}}
}
async function osIniciar(){
  render();
  window.addEventListener("online",()=>osSync());window.addEventListener("offline",()=>osPintar());
  setInterval(()=>{if(navigator.onLine!==false)osSync()},60000);
  if(navigator.onLine!==false){
    try{const j=await osApi("/api/sala");OS.sala=Object.assign({},j.sala,{clave:OS.clave});ordLs.set("lec.sala",JSON.stringify(OS.sala));OS.msg=""}
    catch(e){if(e.code==="clave"){OS.msg=e.message;OS.sala=null;ordLs.set("lec.sala","");render();return}}}
  if(!OS.sala){OS.msg=OS.msg||"Necesitas señal la primera vez para validar el QR de la sala.";render();return}
  atIniciar(); /* v302: avisos de la tira por salir y a quién llamar */
  await osCargar(today(),new Date().getHours()<12?"AM":"PM");
  osSync();
}
/* fotos. v272: varias por punto: la 1 en it.foto/it.fotoLocal (como antes) y las demás en it.mas[i-1] */
const osFotoSlot=(it,i)=>i===0?{foto:it.foto,fotoLocal:it.fotoLocal}:((it.mas||[])[i-1]||{});
const osNFotos=(it,k)=>{let n=0;for(let i=0;i<ordFotosN(k);i++){const s=osFotoSlot(it,i);if(s.foto||s.fotoLocal)n++}return n};
function osPonerFoto(it,i,campos){if(i===0){delete it.foto;delete it.fotoLocal;Object.assign(it,campos);return}
  it.mas=it.mas||[];while(it.mas.length<i)it.mas.push(null);it.mas[i-1]=Object.assign({},campos)}
function osThumbs(it,k){let h="";for(let i=0;i<ordFotosN(k);i++)h+=osThumb(osFotoSlot(it,i));return h}
function osThumb(it){
  if(it.fotoLocal)return `<img class="ods-th" alt="Foto" data-oslocal="${esc(it.fotoLocal)}"${OS.fotos[it.fotoLocal]?` src="${OS.fotos[it.fotoLocal]}"`:""}>`;
  if(it.foto)return `<img class="ods-th" alt="Foto" loading="lazy" src="${esc(window.__LEC_FOTO?window.__LEC_FOTO(it.foto):osUrl("/api/foto",{ruta:it.foto}))}">`;
  return "";
}
async function osHidratar(root){for(const img of (root||document).querySelectorAll("img[data-oslocal]")){const id=img.dataset.oslocal;
  if(!OS.fotos[id]){const b=await ordIdb.get("fotos",id).catch(()=>null);if(b)OS.fotos[id]=URL.createObjectURL(b)}if(OS.fotos[id])img.src=OS.fotos[id]}}
async function osExifFecha(file){
  try{const buf=new DataView(await file.slice(0,131072).arrayBuffer());if(buf.getUint16(0)!==0xFFD8)return null;let o=2;
    while(o+4<buf.byteLength){const m=buf.getUint16(o),len=buf.getUint16(o+2);
      if(m===0xFFE1&&buf.getUint32(o+4)===0x45786966){const t=o+10,le=buf.getUint16(t)===0x4949;const u16=x=>buf.getUint16(x,le),u32=x=>buf.getUint32(x,le);
        const str=(off,n)=>{let r="";for(let i=0;i<n-1&&off+i<buf.byteLength;i++)r+=String.fromCharCode(buf.getUint8(off+i));return r};
        let found=null,exif=null;const scan=ifd=>{const n=u16(t+ifd);for(let i=0;i<n;i++){const e=t+ifd+2+i*12;const tag=u16(e);if(tag===0x8769)exif=u32(e+8);if(tag===0x9003||(tag===0x0132&&!found))found=str(t+u32(e+8),u32(e+4))}};
        scan(u32(t+4));if(exif)scan(exif);const mm=found&&found.match(/(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
        return mm?new Date(+mm[1],mm[2]-1,+mm[3],+mm[4],+mm[5],+mm[6]):null}
      if((m&0xFF00)!==0xFF00)break;o+=2+len}}catch(e){}
  return null}
async function osFotoReciente(file){const lim=ORD_MAX_MIN*60000,now=Date.now();if(file.lastModified&&now-file.lastModified>lim)return false;
  const ex=await osExifFecha(file);if(ex&&Math.abs(now-ex.getTime())>lim+60000)return false;return true}
async function osComprimir(file,marca){const url=URL.createObjectURL(file);
  try{const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url});let max=1400,q=.74,out;
    for(let n=0;n<6;n++){const sc=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement("canvas");c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);
      const g=c.getContext("2d");g.drawImage(img,0,0,c.width,c.height);
      if(marca){const fs=Math.max(12,Math.round(c.width/42));g.fillStyle="rgba(0,0,0,.6)";g.fillRect(0,c.height-fs*1.9,c.width,fs*1.9);g.fillStyle="#fff";g.font=`600 ${fs}px system-ui, sans-serif`;g.textBaseline="middle";g.fillText(marca,fs*.6,c.height-fs*.95,c.width-fs*1.2)}
      out=await new Promise(r=>c.toBlob(r,"image/jpeg",q));if(out.size<400000)break;max=Math.round(max*.8);q=Math.max(.5,q-.06)}
    return out}finally{URL.revokeObjectURL(url)}}
/* pantalla */
function osItemHTML(k){const d=OS.d,it=d.items[k]||{},st=it.estado||"",nc=st==="NC",conFoto=st==="C"||st==="NC",tiene=osNFotos(it,k)>0;
  const cab=`<div class="nm"><span class="cod">${k[0]}${ordNro(k,osKeys(k[0]))}</span>${ORD_NUEVOS.includes(k)&&today()<"2027-01-10"&&(k!=="A15"||today()<"2027-01-11")?`<span class="ods-nuevo">Nuevo</span>`:""}${ORD_SOLO[k]?`<span class="ods-solo">${esc(ORD_SOLO[k].txt)}</span>`:""}</div><div class="txt">${esc(ordTxt(k))}</div>${ORD_AYUDA[k]?`<p class="ods-ayuda"><b>Cómo hacerlo:</b> ${esc(ORD_AYUDA[k])}</p>`:""}`;
  if(ordTiraPide(k,d.fecha,it))return atItemHTML(k,it,cab); /* v302: la tira de antibiótico tiene su propia pantalla (tiras.js) */
  if(osRO())return `<div class="it ods-it" id="ods-${k}" data-k="${k}">${cab}<div class="ods-ro"><span class="chip ${st==="C"?"B":st==="NC"?"M":"none"}">${st?ORD_EST[st]:"Sin respuesta"}</span>${it.obs?`<span class="ods-robs">${esc(it.obs)}</span>`:""}${tiene?osThumbs(it,k):""}</div>${ORD_MED[k]&&it.medida?`<p class="ods-medro">${esc(ordMedTxt(it.medida))}</p>`:""}</div>`;
  const med=ORD_MED[k]&&(st==="C"||st==="NC")?osMedHTML(k,it):"";
  return `<div class="it ods-it" id="ods-${k}" data-k="${k}">${cab}
    <div class="seg" role="group" aria-label="Resultado del ítem ${k}">${["C","NC","NA"].map(v=>`<button data-a="odnSEst" data-k="${k}" data-v="${v}" data-e="${ORD_SEGE[v]}" aria-pressed="${st===v}">${ORD_EST[v]}</button>`).join("")}</div>
    ${med}${st?`<textarea class="obs" rows="2" data-osobs="${k}" placeholder="${nc?"Describe el hallazgo (obligatorio)":"Observación (opcional)"}">${esc(it.obs||"")}</textarea>
      ${nc&&!String(it.obs||"").trim()?`<span class="ods-req" data-osreq="${k}">Falta la observación</span>`:""}
      ${conFoto?osFotosHTML(k,it):""}`:""}
  </div>`}
/* v272: una o varias fotos por punto (con su nombre: «Válvula 1»…); A4 y A6 opcional */
function osFotosHTML(k,it){const n=ordFotosN(k),min=ordFotosMin(k,it),hay=osNFotos(it,k),cfg=ORD_FOTOS[k];
  const boton=(i,s)=>`<label class="btn ods-cam"><span>${s.foto||s.fotoLocal?"Repetir foto":"Tomar foto"}</span><input type="file" accept="image/*" capture="environment" data-osfoto="${k}" data-i="${i}" hidden></label>`;
  const req=hay<min?`<span class="ods-req">${min>1?`Faltan ${min-hay} de ${min} fotos`:"Foto obligatoria"}</span>`:min===0&&!hay?`<span class="note ods-opc">Foto opcional</span>`:"";
  if(n===1)return `<div class="ods-foto">${osThumb(osFotoSlot(it,0))}${boton(0,osFotoSlot(it,0))}${req}</div>`;
  return `<div class="ods-fotos">${[...Array(n)].map((_,i)=>{const s=osFotoSlot(it,i);return `<div class="ods-fslot${s.foto||s.fotoLocal?" ok":""}"><span class="ods-fet">${esc(cfg.et[i]||"Foto "+(i+1))}</span>${osThumb(s)}${boton(i,s)}</div>`}).join("")}</div>${req}`}
/* v269: temperaturas del pre-enfriador (entrada y salida de la placa, °C) */
function osMedHTML(k,it){const m=it.medida||{};
  if(ORD_MED[k]==="horas"){const gen=k==="B10",nc=it.estado==="NC";if(gen)osGenIni(); /* v284; v287: B10 con las horas del día; v292: y los kWh */
    const inp=(f,t,u,lab)=>{const v=m[f];return `<label class="ods-medf"><span>${t}${nc?" (si se pueden leer)":""}</span><span class="ods-medi"><input type="text" inputmode="decimal" autocomplete="off" data-osmed="${f}" data-k="${k}" value="${typeof v!=="number"?"":esc(v.toLocaleString("es-CL",{maximumFractionDigits:1}))}" placeholder="0,0" aria-label="${lab}"><i>${u}</i></span></label>`};
    return `<div class="ods-med ods-medk">${inp("horas","Horas del horómetro","h","Horas del horómetro del generador")}${inp("kwh","kWh del medidor","kWh","Kilowatts hora del medidor del generador")}${gen?`<div class="ods-dif" id="odsDif-${k}">${osGenDifTxt(it)}</div><div class="ods-dif" id="odsDk-${k}">${osKwhDifTxt(it)}</div>`:""}</div>${gen?`<div id="odsGw-${k}">${osGenAviso(it)}${osKwhMal(it)?`<span class="ods-req">Los kWh de la tarde no pueden ser menores que los de la mañana: revísalos.</span>`:""}</div>`:""}`}
  const inp=(f,t)=>`<label class="ods-medf"><span>${t}</span><span class="ods-medi"><input type="text" inputmode="decimal" autocomplete="off" data-osmed="${f}" data-k="${k}" value="${m[f]===null||m[f]===undefined?"":esc(String(m[f]).replace(".",","))}" placeholder="0,0" aria-label="Temperatura de ${t.toLowerCase()} en grados"><i>°C</i></span></label>`;
  return `<div class="ods-med">${inp("entrada","Entrada")}${inp("salida","Salida")}<div class="ods-dif" id="odsDif-${k}">${osDifTxt(m)}</div></div>`}
const osDifTxt=m=>ordMedOk(m)?`<span>Diferencia</span><b>${ordGrados(ordDif(m))}</b>`:`<span>Diferencia</span><b class="falta">Anota las dos</b>`;
function osTurnoInfo(t){const d=OS.d,r=OS.remotos[t];
  if(t===d.turno){const env=["A","B"].filter(S=>d.est[S]==="enviado"||d.est[S]==="pendiente");return{n:env.length,completo:env.length===2&&["A","B"].flatMap(osKeys).every(k=>d.items[k]&&d.items[k].estado),quien:[...new Set(env.map(S=>d.partes[S]&&d.partes[S].completadoPor).filter(Boolean))]}}
  const env=r?["A","B"].filter(S=>r.partes&&r.partes[S]):[];return{n:env.length,completo:env.length===2&&["A","B"].flatMap(S=>ordSecF(S,d.fecha,r)).every(k=>r.items&&r.items[k]),quien:[...new Set(env.map(S=>r.partes[S].completadoPor).filter(Boolean))]}}
function osTurnosHTML(){return ["AM","PM"].map(t=>{const i=osTurnoInfo(t),est=i.completo?"ok":i.n?"av":"";
  return `<button class="ods-op${est?" "+est:""}" data-a="odnSTurno" data-t="${t}" aria-pressed="${t===OS.d.turno}"><b>${t==="AM"?"Mañana · AM":"Tarde · PM"}</b><small>${i.completo?"✓ Listo":i.n?`${i.n} de 2 partes`:"Pendiente"}${i.quien.length?" · "+esc(i.quien.join(", ")):""}</small></button>`}).join("")}
/* las dos partes, como pasos: 1 antes de ordeñar, 2 después */
function osPartesHTML(){const d=OS.d;return ["A","B"].map((S,ix)=>{const inf=osParteInfo(S),p=d.partes[S],bl=osBloqueo(S),env=d.est[S]==="enviado"||d.est[S]==="pendiente",ok=inf.txt==="Completa";
  return `<button class="ods-op ods-paso${ok?" ok":inf.cls==="R"?" av":""}" data-a="odnSParte" data-p="${S}" aria-pressed="${S===d.parte}"><span class="ods-n" aria-hidden="true">${ok?"✓":ix+1}</span><span class="ods-pt"><b>${ORD_PARTE[S]}</b><small>${bl?"🔒 ":""}${esc(inf.txt)}${env&&p&&p.horaRegistro&&!bl?" · "+esc(p.horaRegistro):""}</small></span></button>`}).join("")}
function osDiaTxt(f){let t="";try{t=ordPF(f).toLocaleDateString("es-CL",{weekday:"long",day:"numeric",month:"long"}).replace(",","")}catch(e){t=ordFD(f)}return t.charAt(0).toUpperCase()+t.slice(1)}
const osDiaLbl=f=>{const n=ordDias(f,today());return n===0?"Hoy":n===1?"Ayer":"Día"};
function osAvisoHTML(){const d=OS.d,S=d.parte,est=d.est[S],bl=osBloqueo(S),P=ORD_PARTE[S];
  if(bl&&bl.tipo==="otro")return `<div class="info lock">🔒 <b>Solo lectura.</b> «${P}» del turno ${d.turno} la envió <b>${esc(bl.p.completadoPor||"otra persona")}</b>${bl.p.horaRegistro?" a las "+esc(bl.p.horaRegistro):""} desde otro teléfono. Puedes ver sus respuestas; solo esa persona puede modificarlas.</div>`;
  if(bl&&bl.tipo==="cerrado")return `<div class="info lock">🔒 <b>Solo lectura.</b> Este check list es de un día anterior y ya está cerrado. Si hay que corregir algo, pídelo a la administración.</div>`;
  const t=est==="enviado"&&OS.remoto&&OS.remoto.partes&&OS.remoto.partes[S]&&OS.remoto.partes[S].desbloqueada&&!d.mod[S]?`La administración habilitó la corrección de «${P}». Puedes modificarla y guardar.`
    :est==="enviado"&&!d.mod[S]&&d.fecha===today()?`«${P}» ya fue enviada desde este teléfono. Puedes corregirla hasta el final del día; al guardar, reemplaza lo anterior.`
    :d.mod[S]&&est?`Estás modificando «${P}». Al guardar, reemplaza lo ${est==="pendiente"?"guardado":"enviado"} antes.`
    :est==="pendiente"?`«${P}» está guardada en este teléfono y se enviará cuando haya señal.`
    :est==="enviado"?`«${P}» ya fue enviada. Si cambias algo y guardas, reemplaza lo anterior.`:"";
  return t?`<div class="info">${esc(t)}</div>`:""}
function osProblemas(){const d=OS.d;return osKeys(d.parte).filter(k=>{const it=d.items[k];if(ordTiraPide(k,d.fecha,it))return !!atFalta(it); /* v302: obligatoria, también sin responder */if(!it||!it.estado||it.estado==="NA")return false;return osNFotos(it,k)<ordFotosMin(k,it)||(it.estado==="NC"&&!String(it.obs||"").trim())||(ordMedPide(k,it)&&!ordMedOkK(k,it.medida))||(k==="B10"&&(osGenMal(it)||osKwhMal(it)))})}
/* v288: paso a paso. OS.paso: null (pantalla 1: turno, parte y nombres), un número (la pregunta) o "fin" (revisar y enviar) */
const osPasoK=()=>{const K=osKeys(OS.d.parte);return typeof OS.paso==="number"&&K.length?K[Math.min(OS.paso,K.length-1)]:null};
function osFaltaTxt(k){const it=OS.d.items[k]||{};
  if(ordTiraPide(k,OS.d.fecha,it))return atFalta(it); /* v302 */
  if(!it.estado)return "Marca «Cumple», «No cumple» o «N/A».";
  if(it.estado==="NA")return "";
  if(it.estado==="NC"&&!String(it.obs||"").trim())return "Escribe qué pasó (observación).";
  const min=ordFotosMin(k,it),hay=osNFotos(it,k);if(hay<min)return min>1?`Faltan ${min-hay} de ${min} fotos.`:"Falta la foto.";
  if(ordMedPide(k,it)&&!ordMedOkK(k,it.medida))return ORD_MED[k]==="horas"&&ordHoras((it.medida||{}).horas)!==null?"Anota los kWh del medidor.":"Anota las horas del horómetro.";
  if(k==="B10"&&osKwhMal(it))return "Revisa los kWh: son menores que los de la mañana.";
  if(k==="B10"&&osGenMal(it))return ordGenDia(it.medida)<0?"Revisa las horas: son menores que las de la mañana.":`Funcionó menos de ${ORD_GEN_MIN} horas: marca «No cumple» y cuenta por qué.`;
  return ""}
function osPieHTML(){const d=OS.d,S=d.parte,n=osKeys(S).filter(k=>d.items[k]&&d.items[k].estado).length,T=osKeys(S).length,p=osProblemas();
  if(OS.paso===null||OS.paso===undefined){ /* v288: pantalla 1 */
    if(osRO())return accBar("odsPie",accRes(`🔒 Solo lectura`,`${ORD_PARTE[S]}: ${n} de ${T}`),`<button class="btn pri" data-a="odnSComenzar">Ver respuestas</button>`);
    return accBar("odsPie",accRes(ORD_PARTE[S],n?`${n} de ${T} preguntas respondidas`:`${T} preguntas`),`<button class="btn pri" data-a="odnSComenzar">${n?"Continuar":"Comenzar"}</button>`)}
  if(OS.paso==="fin"){
    if(osRO())return accBar("odsPie",accRes(`🔒 Solo lectura`,`${ORD_PARTE[S]}: ${n} de ${T}`),`<button class="btn" data-a="odnSIr" data-i="ini">Volver</button>`);
    return accBar("odsPie",accRes("Revisa y envía",p.length||n<T?`<span class="ods-req">Faltan preguntas por completar</span>`:`${n} de ${T} respondidas`),`<button class="btn" data-a="odnSAnt">Anterior</button><button class="btn pri" data-a="odnSGuardar" ${OS.saving?"disabled":""}>${OS.saving?"Enviando…":"Enviar"}</button>`)}
  {const K=osKeys(S),i=Math.min(OS.paso,K.length-1),f=osFaltaTxt(K[i]),ult=i>=K.length-1;
    return accBar("odsPie",accRes(`Pregunta ${i+1} de ${K.length}`,f?`<span class="ods-falta">${esc(f)}</span>`:"Lista"),`<button class="btn" data-a="odnSAnt">Anterior</button><button class="btn pri${f?" ods-noav":""}" data-a="odnSSig" aria-disabled="${!!f}">${ult?"Revisar":"Siguiente"}</button>`)}
  if(osRO())return accBar("odsPie",accRes(`🔒 Solo lectura`,`${ORD_PARTE[S]}: ${n} de ${T}`),"");
  const sub=p.length?`<span class="ods-req">Falta completar: ${p.map(k=>k[0]+ordNro(k,osKeys(k[0]))).join(", ")}</span>`:`${n} de ${T} ítems${d.mod[S]?" · cambios sin guardar":""}`;
  return accBar("odsPie",accRes(ORD_PARTE[S],sub),`<button class="btn pri" data-a="odnSGuardar" ${OS.saving?"disabled":""}>${OS.saving?"Guardando…":"Guardar"}</button>`)}
function osSyncTxt(){const n=OS.nPend;
  if(OS.syncing)return["chk","Enviando…"];if(navigator.onLine===false)return["no",n?`Sin señal · ${n} por enviar`:"Sin señal · se envía después"];
  if(n)return["camb",`${n} por enviar${OS.err?" · reintentando":""}`];return["ok","Todo enviado"]}
function ordSalaHTML(){
  const s=OS.sala,d=OS.d,[sc,st]=osSyncTxt();
  const cab=`<header class="ods-cab"><div class="ods-cabi"><span class="lx-logo"><img src="${esc(MARCA_HZ)}" alt="Puduhue"></span>
    <button class="lx-sig ods-sync ${sc}" data-a="odnSSync" title="Enviar ahora">${esc(st)}</button></div>
    <p class="ods-st">Check list de ordeña</p><h1 class="ods-h1">${s?`Sala ${esc(s.nombre)}`:"Sala de ordeña"}</h1></header>`;
  if(!s||!d)return cab+`<main class="wrap ods">${OS.msg?`<div class="info odn-err">${esc(OS.msg)}</div>`:`<div class="info">Cargando la sala…</div>`}${osPieCuenta()}</main>`;
  if(typeof OS.paso==="number")return cab.replace("ods-cab","ods-cab ods-cabc")+osPasoHTML(); /* v288 */
  if(OS.paso==="fin")return cab.replace("ods-cab","ods-cab ods-cabc")+osFinHTML();
  const sec=ORD_SECC.find(x=>x.k===d.parte),K=osKeys(d.parte),done=K.filter(k=>d.items[k]&&d.items[k].estado).length,ro=osRO(),P=d.partes[d.parte];
  return cab+`<main class="wrap ods">${osMsgHTML()}
    <section class="card ods-dat">
      <div class="ods-dia${d.fecha!==today()?" otro":""}"><span class="ods-lbl">${osDiaLbl(d.fecha)}</span><b>${esc(osDiaTxt(d.fecha))}</b><label class="btn ods-cambiar">Cambiar<input type="date" id="odsFecha" value="${esc(d.fecha)}" max="${today()}" aria-label="Cambiar el día"></label></div>
      ${d.fecha!==today()?`<p class="note ods-otro">Estás viendo un día anterior.</p>`:""}
      <div><span class="ods-lbl">Turno</span><div class="ods-seg" id="odsTurnos" role="group" aria-label="Turno">${osTurnosHTML()}</div></div>
      <div><span class="ods-lbl">Parte del control</span><div class="ods-seg ods-pasos" id="odsPartes" role="group" aria-label="Parte del control">${osPartesHTML()}</div></div>
      <div class="grid2"><div class="f"><label for="odsQuien">Responsable de «${ORD_PARTE[d.parte]}» (quien completa)</label><input id="odsQuien" value="${esc(P.completadoPor||"")}" placeholder="Nombre y apellido" autocomplete="name" ${ro?"disabled":""}></div>
        <div class="f"><label for="odsAdmin">Administrador del campo</label><input id="odsAdmin" value="${esc(d.administrador||"")}" placeholder="Nombre del administrador" ${ro?"disabled":""}></div></div>
      <p class="note ods-hr">Hora de llenado: <b>${P.horaRegistro&&d.est[d.parte]?esc(P.horaRegistro):"se registra sola al enviar"}</b></p>
      ${osAvisoHTML()}
    </section>
    <p class="note ods-ini">${ro?"Toca «Ver respuestas» para ver lo que se envió.":`Elige el turno y la parte, escribe los nombres y toca «${done?"Continuar":"Comenzar"}». Las preguntas aparecen de a una.`}</p>
    ${osPieCuenta()}</main>${osPieHTML()}`;
}
/* v288: una pregunta por pantalla, y al final «Revisa y envía» */
function osCabPaso(){const d=OS.d;return `<div class="ods-wzc"><button class="btn ods-wzv" data-a="odnSIr" data-i="ini">‹ Turno y parte</button><span class="ods-wzt">${esc(d.turno)} · ${esc(ORD_PARTE[d.parte])}</span></div>`}
function osPasoHTML(){const d=OS.d,K=osKeys(d.parte),i=Math.min(OS.paso,K.length-1),k=K[i];
  return `<main class="wrap ods ods-wz">${osMsgHTML()}${osCabPaso()}
    <div class="ods-wzp"><span>Pregunta ${i+1} de ${K.length}</span><div class="ods-prog" role="progressbar" aria-label="Avance del check list" aria-valuemin="0" aria-valuemax="${K.length}" aria-valuenow="${i+1}"><i style="width:${(i+1)*100/K.length}%"></i></div></div>
    <section class="sec ods-secc ods-una" aria-label="${esc(ORD_SECC.find(x=>x.k===d.parte).t)}">${osItemHTML(k)}</section></main>${osPieHTML()}`}
function osFinHTML(){const d=OS.d,K=osKeys(d.parte),ro=osRO();
  const fila=(k,i)=>{const it=d.items[k]||{},st=it.estado,f=osFaltaTxt(k),med=it.tira?`${ordTiraCorto(it.tira)} · ${ORD_TIRA_KIT[it.tira.kit]||""}${osNFotos(it,k)?" · con foto":""}`:it.medida&&ordMedCorto(it.medida);
    return `<button class="ods-rev${f?" falta":""}" data-a="odnSIr" data-i="${i}" ${ro?"disabled":""}><span class="cod">${k[0]}${ordNro(k,K)}</span><span class="t">${esc(ordTxt(k))}${st==="NC"&&it.obs?`<small>${esc(it.obs)}</small>`:""}${med?`<small>${esc(med)}</small>`:""}${f&&!ro?`<small class="ods-falta">${esc(f)}</small>`:""}</span><span class="chip ${st==="C"?"B":st==="NC"?"M":"none"}">${st?ORD_EST[st]:"Sin respuesta"}</span></button>`};
  return `<main class="wrap ods ods-wz">${osMsgHTML()}${osCabPaso()}
    <h2 class="ds-f-seccion ods-revt">${ro?"Respuestas":"Revisa y envía"}</h2>${osAvisoHTML()}
    ${ro?"":`<p class="note">Toca una pregunta para cambiarla. Al enviar, queda registrada con tu nombre (${esc(d.partes[d.parte].completadoPor||"")}).</p>`}
    <div class="ods-revl">${K.map(fila).join("")}</div>${osPieCuenta()}</main>${osPieHTML()}`}
const osPieCuenta=()=>`<p class="note ods-ver">Puduhue Terreno · versión ${APP_VER} · <button class="lnk" data-a="odnSCuenta">¿Tienes cuenta de Puduhue? Entrar</button></p>`;
function ordSalaTras(){const a=document.getElementById("app");if(a)osHidratar(a)}
/* repinta solo lo que cambia, sin perder la posición ni el foco */
function osPintar(){if(!ORD_SALA||!OS.d){if(ORD_SALA)render();return}
  const t=document.getElementById("odsTurnos"),p=document.getElementById("odsPartes"),pie=document.getElementById("odsPie"),sy=document.querySelector(".ods-sync");
  if(t)t.innerHTML=osTurnosHTML();if(p)p.innerHTML=osPartesHTML();if(pie)pie.outerHTML=osPieHTML();
  if(sy){const [sc,st]=osSyncTxt();sy.className="lx-sig ods-sync "+sc;sy.textContent=st}}
function osItem(k){const el=document.getElementById("ods-"+k);if(!el)return;el.outerHTML=osItemHTML(k);
  const K=osKeys(k[0]),done=K.filter(x=>OS.d.items[x]&&OS.d.items[x].estado).length;
  const c=document.getElementById("odsCnt"),g=document.getElementById("odsProg");if(c)c.textContent=`${done} de ${K.length}`;if(g){g.style.width=(done*100/K.length)+"%";g.parentElement.setAttribute("aria-valuenow",done)}
  osHidratar(document.getElementById("ods-"+k));osPintar()}
function osSucio(){OS.d.mod[OS.d.parte]=true;osGuardarBorrador();osPintar()}
async function osGuardar(){
  const d=OS.d;if(OS.saving||osRO())return;osGenIni();const S=d.parte,P=d.partes[S],p=osProblemas(); /* v287: osGenIni, las horas de la mañana van con B10 */
  if(p.length){toast(p.length===1&&p[0]===ORD_TIRA?`Muestra de antibiótico: ${atFalta(d.items[ORD_TIRA])}`:`Falta completar ${p.map(k=>k[0]+ordNro(k,osKeys(k[0]))).join(", ")}: las fotos, la observación si es «No cumple»${p.some(k=>ORD_MED[k]==="horas")?" y las horas y los kWh del generador":""}${p.includes("B10")&&osGenMal(d.items.B10)?`; con menos de ${ORD_GEN_MIN} horas de generador, «No cumple»`:""}.`,5000);if(OS.paso!==null&&OS.paso!==undefined){OS.paso=osKeys(S).indexOf(p[0]);render();window.scrollTo(0,0)}else{const el=document.getElementById("ods-"+p[0]);if(el)el.scrollIntoView({block:"center",behavior:"smooth"})}return}
  if(!String(P.completadoPor||"").trim()){toast("Escribe el nombre del responsable (quien completa).");const i=document.getElementById("odsQuien");if(i)i.focus();return}
  if(!String(d.administrador||"").trim()){toast("Escribe el nombre del administrador.");const i=document.getElementById("odsAdmin");if(i)i.focus();return}
  if(!osKeys(S).some(k=>d.items[k]&&d.items[k].estado)){toast("Responde al menos un ítem antes de guardar.");return}
  OS.saving=true;OS.msg=OS.msgEnv="";osPintar(); /* v301 */
  if(!P.horaRegistro||!d.est[S])P.horaRegistro=ordHora(); /* la hora de llenado se pone al guardar por primera vez y después no cambia */
  try{const items={};osKeys(S).forEach(k=>{if(d.items[k]&&d.items[k].estado)items[k]=JSON.parse(JSON.stringify(d.items[k]));if(items[k])delete items[k].at}); /* v302: `at` es solo de este teléfono */
    const job={fecha:d.fecha,turno:d.turno,parte:S,area:"Sala de ordeña",administrador:d.administrador.trim(),responsable:P.completadoPor.trim(),completadoPor:P.completadoPor.trim(),horaRegistro:P.horaRegistro,items,creado:Date.now()};
    const key=`${osSlot(d.fecha,d.turno)}_${S}`;await ordIdb.put("outbox",key,job);d.mod[S]=false;d.est[S]="pendiente";await osGuardarBorrador();OS.paso=null; /* v288 */
    ordLs.set("lec.quien",job.completadoPor);ordLs.set("lec.admin",job.administrador);
    const ok=(await osSync())||d.est[S]==="enviado",completa=osKeys(S).every(k=>d.items[k]&&d.items[k].estado); /* v301: este control, aunque otro quede pendiente */
    if(!ok){const t=osNoEnviado(key);if(t){OS.msg=OS.msgEnv=t;toast("Todavía no se pudo enviar. Mira el aviso de arriba.",4500);setTimeout(()=>window.scrollTo(0,0),60)}else toast("Guardado en este teléfono. Se enviará solo cuando vuelva la señal.",4500)}
    else if(d.est[S]!=="enviado")toast(OS.msg||"No se pudo enviar.",7000); /* v301: otra persona ya la envió o el día está cerrado */
    else if(S==="A"&&completa)toast("«Antes de ordeñar» enviada. Al terminar la ordeña, completa «Después de ordeñar».",5000);
    else if(S==="B"&&completa)toast(`«Después de ordeñar» enviada.${osKeys("A").every(k=>d.items[k]&&d.items[k].estado)?" Turno completo.":" Falta completar «Antes de ordeñar»."}`,5000);
    else toast("Avance enviado. Puedes completarlo más tarde.");
  }catch(e){console.error(e);const c=osCausa(e);OS.msg=OS.msgEnv=`No se pudo guardar porque ${c.t}. ${c.h} Código: ${c.cod}.`;toast("No se pudo guardar. Mira el aviso de arriba.",4500);setTimeout(()=>window.scrollTo(0,0),60)} /* v301: con la causa */
  finally{OS.saving=false;render()}}
async function osSync(){
  if(OS.syncing||!OS.clave){await osContar();osPintar();return false}
  OS.syncing=true;OS.err=null;osPintar();let ok=true,toca=false;
  try{const jobs=(await ordIdb.all("outbox")).sort((a,b)=>a.value.creado-b.value.creado);
    for(const {key,value:job} of jobs){
      let items={};try{ /* v301 */
      if(ordDias(job.fecha,today())>7){const e=new Error("tiene más de 7 días y el servidor ya no lo recibe.");e.code="cerrado";throw e}
      for(const [k,it] of Object.entries(job.items))for(let i=0;i<ordFotosN(k);i++){const sl=osFotoSlot(it,i);if(!sl.fotoLocal)continue; /* v272: cada foto del punto */
        const blob=await ordIdb.get("fotos",sl.fotoLocal);if(!blob){osPonerFoto(it,i,sl.foto?{foto:sl.foto}:{});continue}
        const j=await osApi("/api/foto",{fecha:job.fecha,turno:job.turno,item:k,id:sl.fotoLocal},{method:"POST",body:blob,headers:{"Content-Type":"image/jpeg"}});
        const old=sl.fotoLocal;osPonerFoto(it,i,{foto:j.ruta});await ordIdb.put("outbox",key,job);
        await osParche(job.fecha,job.turno,d=>{const di=d.items[k];if(di&&osFotoSlot(di,i).fotoLocal===old)osPonerFoto(di,i,{foto:j.ruta})});await ordIdb.del("fotos",old)}
      const fotosDe=(k,it)=>{if(ordFotosN(k)<2)return {};const L=[...Array(ordFotosN(k))].map((_,i)=>osFotoSlot(it,i).foto||null);return L.some(Boolean)?{fotos:L}:{}};
      for(const [k,it] of Object.entries(job.items))if(it.estado)items[k]=Object.assign({estado:it.estado,obs:it.obs||""},it.foto?{foto:it.foto}:{},fotosDe(k,it),ORD_MED[k]&&it.medida&&it.estado!=="NA"?{medida:ordMedEnvio(k,it.medida)}:{},k===ORD_TIRA&&it.tira?{tira:ordTiraEnvio(it.tira)}:{});
      await osApi("/api/registro",{},{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fecha:job.fecha,turno:job.turno,parte:job.parte,completadoPor:job.completadoPor,horaRegistro:job.horaRegistro,area:job.area,administrador:job.administrador,responsable:job.responsable,items,dispositivo:OS.dev})})}
      catch(e){if(e.status===400){ok=false;if(!OS.err||job.fecha===(OS.d&&OS.d.fecha))OS.err=e;continue} /* v301: rechazado por sus datos: queda en la cola y se sigue con los demás */
        if(e.code!=="bloqueado"&&e.code!=="cerrado")throw e;
        await ordIdb.del("outbox",key);await osParche(job.fecha,job.turno,d=>{d.est[job.parte]=null;d.mod[job.parte]=false});
        OS.msg=`No se pudo enviar «${ORD_PARTE[job.parte]}» del ${fmtD(job.fecha)} ${job.turno}: ${e.message}`;
        if(OS.d&&OS.d.fecha===job.fecha&&OS.d.turno===job.turno)setTimeout(()=>osCargar(job.fecha,job.turno,job.parte),50);continue}
      if(Object.values(items).some(x=>x.estado==="NC"))osAvisarNC(job); /* v272 */
      await ordIdb.del("outbox",key);if(await osParche(job.fecha,job.turno,d=>{if(d.est[job.parte]==="pendiente")d.est[job.parte]="enviado"}))toca=true}
  }catch(e){ok=false;OS.err=e;if(e.code==="clave"){OS.msg=e.message;render()}}
  finally{OS.syncing=false;await osContar();if(ok&&!OS.nPend&&OS.msgEnv){if(OS.msg===OS.msgEnv)OS.msg="";OS.msgEnv="";toca=true} /* v301 */
    if(toca&&OS.d&&!OS.saving)render();else osPintar()}
  return ok}
/* v272: pide la notificación de los «No cumple» (el servidor de Terreno revisa el registro en Lechería con la clave de la sala) */
function osAvisarNC(job){try{fetch(WORKER+"/ord/aviso",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({k:OS.clave,fecha:job.fecha,turno:job.turno,parte:job.parte})}).catch(()=>{})}catch(e){}}
async function osContar(){try{OS.nPend=(await ordIdb.all("outbox")).length}catch(e){}}
/* escritura en los campos (sin volver a dibujar la pantalla) */
document.addEventListener("input",e=>{if(!ORD_SALA||!OS.d)return;const t=e.target;
  if(t.dataset&&t.dataset.osmed){if(osRO())return;const k=t.dataset.k,it=OS.d.items[k];if(!it)return;it.medida=Object.assign({},it.medida||{},{[t.dataset.osmed]:(t.dataset.osmed==="kwh"?ordKwh:ORD_MED[k]==="horas"?ordHoras:ordNum)(t.value)}); /* v292: kWh */
    const dd=document.getElementById("odsDif-"+k);if(k==="B10"){osGenIni();if(dd)dd.innerHTML=osGenDifTxt(it);const dk=document.getElementById("odsDk-"+k);if(dk)dk.innerHTML=osKwhDifTxt(it);const gw=document.getElementById("odsGw-"+k);if(gw)gw.innerHTML=osGenAviso(it)+(osKwhMal(it)?`<span class="ods-req">Los kWh de la tarde no pueden ser menores que los de la mañana: revísalos.</span>`:"")}else if(dd)dd.innerHTML=osDifTxt(it.medida);osSucio();return} /* v269; v287: B10 */
  if(t.dataset&&t.dataset.osobs){if(osRO())return;const k=t.dataset.osobs;OS.d.items[k].obs=t.value;osSucio();const rq=document.querySelector(`[data-osreq="${k}"]`);if(rq)rq.hidden=!!t.value.trim();return}
  if(t.id==="odsQuien"&&!osRO()){OS.d.partes[OS.d.parte].completadoPor=t.value;osSucio()}
  if(t.id==="odsAdmin"&&!osRO()){OS.d.administrador=t.value;osSucio()}});
document.addEventListener("change",async e=>{if(!ORD_SALA||!OS.d)return;const t=e.target;
  if(t.id==="odsFecha"){const v=t.value;if(!v||v>today()){t.value=OS.d.fecha;return}await osGuardarBorrador();await osCargar(v,OS.d.turno);return}
  const k=t.dataset&&t.dataset.osfoto,fi=+(t.dataset&&t.dataset.i||0);if(!k||!t.files||!t.files[0]||osRO())return;const file=t.files[0];t.value="";
  const lb=t.closest("label");if(lb){const sp=lb.querySelector("span");if(sp)sp.textContent="Procesando…"}
  if(!(await osFotoReciente(file))){toast(`Usa una foto tomada en este momento (máximo ${ORD_MAX_MIN} minutos). No se aceptan fotos de la galería.`,5000);osItem(k);return}
  try{const et=ORD_FOTOS[k]?" · "+(ORD_FOTOS[k].et[fi]||"").replace(/ \(.*\)$/,""):"";
    const blob=await osComprimir(file,`${OS.sala?OS.sala.nombre:""} · ${fmtD(OS.d.fecha)} ${OS.d.turno} · ítem ${k[0]}${ordNro(k,osKeys(k[0]))}${et} · ${ordHora()}`),id=ordRid();
    await ordIdb.put("fotos",id,blob);const it=OS.d.items[k];osPonerFoto(it,fi,{fotoLocal:id});OS.d.mod[OS.d.parte]=true;await osGuardarBorrador();osItem(k)}
  catch(err){console.error(err);toast(err&&err.type==="error"?"No se pudo procesar la foto: el teléfono no pudo abrirla. Tómala de nuevo.":`No se pudo procesar la foto. Tómala de nuevo. Código: ${osCausa(err).cod}.`,5000);osItem(k)}}); /* v301: con la causa */

/* ======================= Panel de Ordeña (vista «ord», con cuenta Microsoft) ======================= */
const ORD_YO_K="pdh-ord-yo";
const ORD={yo:null,salas:null,regs:{},meses:new Set(),cargando:0,cargado:false,err:"",revisado:false,tab:"hoy",fecha:"",hEst:"abierto",hSala:"",rSala:"",rDesde:"",rHasta:"",rTurno:"",iFecha:"",iCampo:"",personas:null,fotos:{}};
async function ordApi(path,opts={}){
  if(window.__LEC_FAKE)return window.__LEC_FAKE(path,opts,{});
  const tok=await getToken();
  const r=await fetch(ORD_API+path,Object.assign({},opts,{headers:Object.assign({},opts.headers||{},{Authorization:"Bearer "+tok},opts.body?{"Content-Type":"application/json"}:{})}));
  let j=null;try{j=await r.json()}catch(e){}
  if(!r.ok){const e=new Error((j&&j.mensaje)||("Error "+r.status));e.status=r.status;e.code=j&&j.error;e.data=j;throw e}
  return j;
}
function ordCache(){try{const j=JSON.parse(ordLs.get(ORD_YO_K)||"null");return j&&ME&&j.correo===meCorreo()?j:null}catch(e){return null}}
const ordYo=()=>ORD.yo||((ordCache()||{}).yo)||null;
const ordSalas=()=>ORD.salas||((ordCache()||{}).salas)||[];
function ordVe(){return !!(CUENTA&&ME&&ordYo())}
const ordAdmin=()=>{const y=ordYo();return !!(y&&y.rol==="admin")};
function ordGuardarCache(){if(!ME)return;ordLs.set(ORD_YO_K,JSON.stringify({correo:meCorreo(),yo:ORD.yo,salas:ORD.salas,nAb:ORD.cargado?ordHallazgos().filter(h=>!h.seg).length:((ordCache()||{}).nAb||0)}))}
/* v299: copia de los controles en el teléfono (solo el texto de los últimos 45 días, sin fotos; se reemplaza en cada actualización)
   para mostrar Ordeña al instante; se actualiza por detrás al abrir la app y, dentro de Ordeña, cada 5 minutos */
const ORD_COPIA_K="panel:copia",ORD_DIAS=45,ORD_ACT_MIN=5*60e3;
async function ordCopiaLeer(){try{const c=await ordIdb.get("kv",ORD_COPIA_K);return c&&ME&&c.correo===meCorreo()&&c.regs&&typeof c.regs==="object"?c:null}catch(e){return null}}
function ordCopiaGuardar(){if(!ME)return;const d=ordAdd(today(),-ORD_DIAS),regs={};
  for(const r of Object.values(ORD.regs))if(r&&r.id&&String(r.fecha||"")>=d)regs[r.id]=r;
  try{ordIdb.put("kv",ORD_COPIA_K,{correo:meCorreo(),hora:ORD.act||Date.now(),regs}).catch(e=>console.warn("copia de Ordeña",e))}catch(e){}}
function ordCopiaBorrar(){try{ordIdb.del("kv",ORD_COPIA_K).catch(()=>{})}catch(e){}}
/* vuelve a pintar lo que muestra Ordeña: la pantalla de Ordeña, el Inicio (número y «Para hoy») o el menú del computador; no mientras se escribe */
function ordPintar(){if(!loaded)return;const a=document.activeElement;if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&view!=="ord")return;
  if(view==="ord"||view==="launch")render();else if(typeof latSync==="function")latSync()}
async function ordActualizar(){
  if(ORD._act||!CUENTA||!ME||navigator.onLine===false||!ordYo())return;ORD._act=1;ORD.intento=Date.now();ORD.cargando++;if(view==="ord")render();
  try{const hoy=today(),M=ordMeses(ordAdd(hoy,-ORD_DIAS).slice(0,7),hoy.slice(0,7)),nuevos={};
    for(let i=0;i<M.length;i+=3){const j=await ordApi("/api/admin/registros?meses="+M.slice(i,i+3).join(","));
      for(const a of j.archivos||[])for(const r of Object.values(a.registros||{})){r.seguimiento=r.seguimiento||{};r.partes=r.partes||{};r.items=r.items||{};nuevos[r.id]=r}}
    const Ms=new Set(M);for(const id of Object.keys(ORD.regs)){const r=ORD.regs[id];if(Ms.has(String((r&&r.fecha)||"").slice(0,7)))delete ORD.regs[id]} /* lo borrado en el servidor también se va */
    Object.assign(ORD.regs,nuevos);M.forEach(m=>ORD.meses.add(m));ORD.cargado=true;ORD.deCopia=false;ORD.err="";ORD.errAct="";ORD.act=Date.now();ordCopiaGuardar()}
  catch(e){const m=navigator.onLine===false?"Sin señal: Ordeña necesita conexión para traer los check list.":"No se pudieron traer los datos: "+((e&&e.message)||"error");
    if(e&&e.code==="sin_acceso"){ORD.cargado=false;ORD.regs={};ordCopiaBorrar()}if(ORD.cargado)ORD.errAct=m;else ORD.err=m}
  finally{ORD._act=0;ORD.cargando--;ordGuardarCache();ordPintar()}}
const ordCierraYo=()=>!!((ordYo()||{}).cierra); /* v299: con la lista guardada, antes de que responda el servidor */
/* al abrir la app con cuenta: ¿está en la lista de acceso de Ordeña? (una vez por sesión) */
/* v272: la notificación de un «No cumple» abre Ordeña › Hallazgos (?ord=hall) */
(()=>{try{const u=new URL(location.href),v=u.searchParams.get("ord");if(v&&!u.searchParams.get("k")){u.searchParams.delete("ord");history.replaceState(history.state,"",u.pathname+u.search+u.hash);sessionStorage.setItem("pdh-ord-abrir",v)}}catch(e){}})();
function ordAbrir(t){ORD.entro=1;const gen=t==="gen";if(gen)t="inf";ORD.tab=ORD_TABS.some(x=>x[0]===t)?t:"hoy";if(t==="hall")ORD.hEst="abierto";go("ord");if(gen)setTimeout(()=>{const e=document.getElementById("odnGen");if(e)e.scrollIntoView({block:"start"})},300)} /* v293: ?ord=gen, el informe de generadores */
function ordAbrirPendiente(){let v=null;try{v=sessionStorage.getItem("pdh-ord-abrir");if(v)sessionStorage.removeItem("pdh-ord-abrir")}catch(e){}if(v&&ordYo())ordAbrir(v)}
async function ordRevisarAcceso(){
  if(ORD.revisado||!CUENTA||!ME||navigator.onLine===false)return;ORD.revisado=true;
  try{const j=await ordApi("/api/admin/yo");ORD.yo=j.yo;ORD.salas=j.salas||[];ORD.cierran=j.cierran||[];ordGuardarCache();if(loaded&&(view==="launch"||view==="perm"))render();else if(loaded)latSync();if(loaded)ordAbrirPendiente();
    setTimeout(()=>{if(ordVe()&&!ORD.cargado)ordCargarInicio()},1500)} /* v299: Ordeña se pone al día por detrás al abrir la app */
  catch(e){if(e&&e.code==="sin_acceso"){const habia=!!ordCache();ORD.yo=null;ordLs.del(ORD_YO_K);ordCopiaBorrar();if(habia&&loaded)render()}}
}
const ordMeses=(desde,hasta)=>{const out=[];let [y,m]=desde.split("-").map(Number);const [yh,mh]=hasta.split("-").map(Number);
  while(y<yh||(y===yh&&m<=mh)){out.push(`${y}-${ordP2(m)}`);m++;if(m>12){m=1;y++}if(out.length>24)break}return out};
async function ordAsegurar(desde,hasta){
  const falta=ordMeses(desde.slice(0,7),hasta.slice(0,7)).filter(m=>!ORD.meses.has(m));if(!falta.length)return;
  ORD.cargando++;if(view==="ord")render();
  try{for(let i=0;i<falta.length;i+=3){const j=await ordApi("/api/admin/registros?meses="+falta.slice(i,i+3).join(","));
      for(const a of j.archivos||[])for(const r of Object.values(a.registros||{})){r.seguimiento=r.seguimiento||{};r.partes=r.partes||{};r.items=r.items||{};ORD.regs[r.id]=r}
      (j.meses||[]).forEach(m=>ORD.meses.add(m))}ORD.err=""}
  catch(e){ORD.err=navigator.onLine===false?"Sin señal: Ordeña necesita conexión para traer los check list.":"No se pudieron traer los datos: "+((e&&e.message)||"error")}
  finally{ORD.cargando--;ordGuardarCache();if(view==="ord")render()}
}
async function ordCargarInicio(){
  if(ORD.cargado||ORD._ini)return;ORD._ini=1;
  try{
    /* v299: primero lo guardado en el teléfono, al instante; después se actualiza */
    if(!Object.keys(ORD.regs).length){const c=await ordCopiaLeer();if(c&&!ORD.cargado&&!Object.keys(ORD.regs).length){ORD.regs=c.regs;ORD.cargado=true;ORD.deCopia=true;ORD.act=c.hora||0;ordGuardarCache();ordPintar()}}
    try{if(!ORD.yo){ORD.cargando++;try{const j=await ordApi("/api/admin/yo");ORD.yo=j.yo;ORD.salas=j.salas||[];ORD.cierran=j.cierran||[];ordGuardarCache()}finally{ORD.cargando--}}}
    catch(e){const sin=e&&e.code==="sin_acceso",m=sin?"Tu cuenta no está en la lista de acceso de Ordeña. Pídelo a un administrador.":navigator.onLine===false?"Sin señal: Ordeña necesita conexión.":"No se pudo entrar a Ordeña: "+((e&&e.message)||"error");
      if(sin){ORD.cargado=false;ORD.regs={};ordCopiaBorrar()}if(ORD.cargado)ORD.errAct=m;else ORD.err=m;ordPintar();return}
    await ordActualizar()}
  finally{ORD._ini=0}}
const ordVisibles=()=>{const y=ordYo()||{};return y.rol==="enc"?ordSalas().filter(s=>(y.salas||[]).includes(s.id)):ordSalas().filter(s=>s.activa!==false)};
const ordSalaDe=id=>ordSalas().find(s=>s.id===id);
const ordReg=(sid,f,t)=>ORD.regs[`${sid}_${f}_${t}`]||null;
function ordRango(desde,hasta,sid,turno){const out=[];
  for(let f=hasta;f>=desde;f=ordAdd(f,-1))for(const s of ordVisibles()){if(sid&&s.id!==sid)continue;for(const t of ["AM","PM"]){if(turno&&t!==turno)continue;const r=ordReg(s.id,f,t);if(r)out.push(r)}}
  return out}
function ordHallazgos(){const out=[],hoy=today();
  for(const r of ordRango(ordAdd(hoy,-45),hoy))for(const [k,it] of Object.entries(r.items))if(it.estado==="NC")out.push({r,k,it,seg:r.seguimiento[k]||null});return out}
const ordCierra=()=>!!(ORD.yo&&ORD.yo.cierra); /* v273: solo quien tiene «Cierra hallazgos» */
/* v299: «Para hoy» de quien cierra hallazgos: cuántos hay abiertos y el más antiguo */
function ordParaHoy(){if(!ordVe()||!ordCierraYo())return[];
  const H=ORD.cargado?ordHallazgos().filter(h=>!h.seg).sort((a,b)=>String(a.r.fecha).localeCompare(String(b.r.fecha))||String(a.r.turno).localeCompare(String(b.r.turno))):null,n=H?H.length:ordNAb();if(!n)return[];
  const v=H&&H[0];let pt="";if(v){try{pt=ordTxt(v.k)||""}catch(e){}if(pt.length>70)pt=pt.slice(0,69)+"…"}
  const sub=v?`El más antiguo: ${(ordSalaDe(v.r.salaId)||{}).nombre||"Sala"}, ${fmtD(v.r.fecha).slice(0,5)} ${v.r.turno||""}${pt?" · "+pt:""}`:"Toca para verlos y registrar la solución.";
  return [phItem(ICO.ordena,`${n} ${n===1?"hallazgo de ordeña por cerrar":"hallazgos de ordeña por cerrar"}`,esc(sub),`data-a="odnHallIr"`,"urg")]}
const ordCierranTxt=()=>{const L=ORD.cierran||[];return L.length?`Lo cierra ${L.length>1?L.slice(0,-1).join(", ")+" o "+L[L.length-1]:L[0]}.`:"Lo cierra quien tiene «Cierra hallazgos» en Permisos."};
function ordNAb(){return ORD.cargado?ordHallazgos().filter(h=>!h.seg).length:((ordCache()||{}).nAb||0)}
function ordSlot(r,S,fecha){return ordSlotDe(r,S,fecha,today())}
function ordSlotDe(r,S,fecha,hoy){const K=ordSecF(S,fecha,r),tot=K.length,n=r?K.filter(k=>r.items[k]).length:0,p=r&&r.partes&&r.partes[S]; /* v300: hoy como dato */
  const nc=r?K.filter(k=>r.items[k]&&r.items[k].estado==="NC").length:0,det=p?[p.horaRegistro,p.completadoPor].filter(Boolean).join(" · "):"";
  if(n===tot)return{cls:"ok",txt:"Completo",det,nc};if(n>0)return{cls:"warn",txt:`Incompleto ${n}/${tot}`,det,nc};
  if(fecha<hoy)return{cls:"bad",txt:"No se hizo",det:"Nadie lo envió",nc:0};return{cls:"na",txt:"Pendiente",det:"Aún no se envía",nc:0}}
function ordCumpl(items){const v=Object.values(items);const c=v.filter(i=>i.estado==="C").length,nc=v.filter(i=>i.estado==="NC").length;return c+nc?Math.round(c*100/(c+nc)):null}
/* cumplimiento del día de una sala: de los ítems que corresponden (desde la v269, 23 por turno), cuántos quedaron bien (Cumple o N/A); un control no hecho cuenta
   como no cumplido. Hoy solo cuentan los controles ya enviados. */
function ordDiaSala(sid,f){const hoy=f===today();let bien=0,esp=0,nc=0,hechos=0,partes=0;
  for(const t of ["AM","PM"]){const r=ordReg(sid,f,t);for(const S of ["A","B"]){const env=!!(r&&r.partes&&r.partes[S]);if(hoy&&!env)continue;partes++;if(env)hechos++;
    for(const k of ordSecF(S,f,r,t)){esp++;const it=r&&r.items&&r.items[k];if(it&&it.estado!=="NC")bien++;if(it&&it.estado==="NC")nc++}}}
  return esp?{pct:Math.round(bien*100/esp),nc,hechos,partes,hoy}:{pct:null,nc:0,hechos:0,partes:0,hoy}}
const ordColor=p=>p===null?"na":p>=95?"c4":p>=85?"c3":p>=70?"c2":"c1";
/* fotos del panel: se piden al servidor con la sesión */
async function ordFotoUrl(ruta){if(!ruta)return"";if(window.__LEC_FOTO)return window.__LEC_FOTO(ruta);if(ORD.fotos[ruta])return ORD.fotos[ruta];
  const r=await fetch(ORD_API+"/api/admin/foto?ruta="+encodeURIComponent(ruta),{headers:{Authorization:"Bearer "+(await getToken())}});if(!r.ok)throw new Error("foto");
  return(ORD.fotos[ruta]=URL.createObjectURL(await r.blob()))}
const ordImg=(ruta,cls,cap)=>ruta?`<img class="${cls||"odn-th"}" alt="Foto" data-a="odnZoom" data-cap="${esc(cap||"Foto")}" data-ordfoto="${esc(ruta)}"${ORD.fotos[ruta]?` src="${ORD.fotos[ruta]}"`:window.__LEC_FOTO?` src="${window.__LEC_FOTO(ruta)}"`:""}>`:"";
async function ordHidratar(root){const im=[...(root||document).querySelectorAll("img[data-ordfoto]:not([src])")];let i=0;
  const w=async()=>{while(i<im.length){const x=im[i++];try{x.src=await ordFotoUrl(x.dataset.ordfoto)}catch(e){}}};await Promise.all([w(),w(),w(),w()])}
function ordTras(){const a=document.getElementById("app");if(a)ordHidratar(a);
  const mw=document.querySelector(".odn-mw");if(mw&&mw.scrollWidth>mw.clientWidth)mw.scrollLeft=mw.scrollWidth} /* v271 */
/* hoja propia (detalle, QR, foto) */
function ordHoja(tit,html,cls){document.querySelectorAll(".odnm").forEach(x=>x.remove());
  const m=document.createElement("div");m.className="modal odnm";
  m.innerHTML=`<div class="sheet odns${cls?" "+cls:""}" role="dialog" aria-modal="true" aria-label="${esc(tit)}"><div class="odns-cab"><h3>${esc(tit)}</h3><button class="btn" data-m="cerrar">Cerrar</button></div><div class="odns-b">${html}</div></div>`;
  document.body.appendChild(m);document.body.style.overflow="hidden";
  const cerrar=()=>{m.remove();if(!document.querySelector(".modal"))document.body.style.overflow=""};
  m.addEventListener("click",e=>{if(e.target===m||(e.target.closest&&e.target.closest('[data-m="cerrar"]')))cerrar()});
  ordHidratar(m);return m}
const ordCerrarHoja=()=>{document.querySelectorAll(".odnm").forEach(x=>x.remove());if(!document.querySelector(".modal"))document.body.style.overflow=""};
/* formulario dentro de ask(): junta lo escrito mientras la hoja está abierta */
async function ordPedir(tit,msg,ok,html,ini,danger){const V=Object.assign({},ini||{});
  const h=e=>{const t=e.target;if(!t||!t.id||!t.id.startsWith("odnf"))return;V[t.id]=t.value;
    if(t.type==="checkbox")V.salas=[...document.querySelectorAll(".modal [name=odnfsala]:checked")].map(x=>x.value)};
  document.addEventListener("input",h,true);document.addEventListener("change",h,true);
  try{const r=await ask(tit,msg,ok,danger,html);return r?V:null}finally{document.removeEventListener("input",h,true);document.removeEventListener("change",h,true)}}

/* ---------- pantalla ---------- */
const ORD_TABS=[["hoy","Hoy"],["hall","Hallazgos"],["hist","Historial"],["inf","Informes"],["salas","Salas y QR",1]]; /* v270: «Personas» pasó a Administración › Permisos */
function renderORD(){
  if(!ORD.cargado&&!ORD._ini&&!ORD.cargando&&!ORD.err)setTimeout(ordCargarInicio,0);
  else if(ORD.cargado&&!ORD._act&&!ORD._ini&&navigator.onLine!==false&&Date.now()-Math.max(ORD.act||0,ORD.intento||0)>ORD_ACT_MIN)setTimeout(ordActualizar,0); /* v299 */
  const y=ordYo(),adm=ordAdmin();if(!ORD_TABS.some(t=>t[0]===ORD.tab&&(!t[2]||adm)))ORD.tab="hoy";
  const nAb=ORD.cargado?ordHallazgos().filter(h=>!h.seg).length:0;
  const tabs=ORD_TABS.filter(t=>!t[2]||adm).map(([k,t])=>`<button class="fb" data-a="odnTab" data-t="${k}" aria-pressed="${ORD.tab===k}">${t}${k==="hall"&&nAb?` (${nAb})`:""}</button>`).join(""); /* v271: como las de Rendiciones */
  let body="";
  if(!ORD.cargado)body=ORD.err?`<div class="info odn-err">${esc(ORD.err)}</div><div class="btns"><button class="btn" data-a="odnRecargar">Reintentar</button></div>`:`<div class="info">Trayendo los check list de ordeña…</div>`;
  else body=(ORD.err?`<div class="info odn-err">${esc(ORD.err)}</div>`:"")+ordCopiaAvisoHTML()+({hoy:ordHoyHTML,hall:ordHallHTML,hist:ordHistHTML,inf:ordInfHTML,salas:ordSalasHTML}[ORD.tab])();
  setTimeout(ordTras,0);
  return `<div class="top"><div class="in"><div class="bar"><button class="back" data-a="launch">Inicio</button><div class="ttl">Ordeña</div>${estadoChip()}</div></div></div>
  <main class="wrap odn"><h1>Ordeña</h1><p class="sub odn-quien">${esc(y?ORD_ROL[y.rol]+(y.rol==="enc"?" · "+ordVisibles().map(s=>s.nombre).join(", "):""):"")}${ORD.cargando?" · actualizando…":""}</p>
    <nav class="filt odn-tabs" aria-label="Secciones de Ordeña">${tabs}</nav><div class="odn-cuerpo">${body}</div></main>`; /* v271: la barra sola arriba (como los demás módulos); título y pestañas en el contenido */
}
/* v299: mientras se ve lo guardado en el teléfono, de cuándo es; si no se pudo actualizar, por qué */
function ordCopiaAvisoHTML(){if(!ORD.deCopia&&!ORD.errAct)return "";
  const d=ORD.act?new Date(ORD.act):null,cu=d?`${fmtD(`${d.getFullYear()}-${ordP2(d.getMonth()+1)}-${ordP2(d.getDate())}`).slice(0,5)} a las ${ordP2(d.getHours())}:${ordP2(d.getMinutes())}`:"";
  return `<div class="info odn-copia">${ORD.deCopia?`Lo guardado en este teléfono${cu?`, del ${esc(cu)}`:""}. `:""}${ORD.cargando?"Actualizando…":ORD.errAct?esc(ORD.errAct):""}</div>`}
/* Hoy */
function ordHoyHTML(){
  const f=ORD.fecha||today(),vs=ordVisibles();let ok=0,sinProb=0,ncDia=0;const tot=vs.length*4;
  const cards=vs.map(s=>{const R={AM:ordReg(s.id,f,"AM"),PM:ordReg(s.id,f,"PM")};let prob=false;const items={};
    const sl=ORD_SLOTS.map(([t,S])=>{const i=ordSlot(R[t],S,f);if(i.cls==="ok")ok++;if(i.cls==="warn"||i.cls==="bad")prob=true;ncDia+=i.nc;
      if(R[t])ordSec(S).forEach(k=>{if(R[t].items[k])items[t+k]=R[t].items[k]});
      return `<button class="odn-slot ${i.cls}" data-a="odnVer" data-s="${esc(s.id)}" data-f="${f}" data-t="${t}" data-p="${S}" ${i.cls==="na"||i.cls==="bad"?"disabled":""}><span class="t">${t} · ${ORD_PC[S]}</span><b>${esc(i.txt)}</b><span class="d">${esc(i.det)}</span>${i.nc?`<em class="odn-shz">${i.nc} hallazgo${i.nc>1?"s":""}</em>`:""}</button>`}).join("");
    if(!prob)sinProb++;
    return `<section class="odn-sala"><div class="odn-sh"><h3>${esc(s.nombre)}</h3><span>Cumplimiento <b>${ordPct(ordCumpl(items))}</b></span></div><div class="odn-slots">${sl}</div><div class="odn-sinf"><button class="btn" data-a="odnInfDia" data-s="${esc(s.id)}" data-f="${f}">Informe del día (PDF)</button></div></section>`}).join(""); /* v287: informe del día de la sala */
  const nAb=ordHallazgos().filter(h=>!h.seg).length;
  const tile=(et,val,sub,cls,a)=>`<div class="jr-k${cls?" "+cls:""}"${a?` role="button" tabindex="0" data-a="${a}"`:""}><span class="jr-ke">${et}</span><b class="jr-kv">${val}</b><span class="jr-ks">${sub}</span></div>`;
  return `<div class="odn-dia"><button class="btn odn-flecha" data-a="odnDia" data-d="-1" aria-label="Día anterior">‹</button>
      <label class="odn-fecha"><b>${esc(ordNomDia(f))}</b><input type="date" id="odnFecha" value="${f}" max="${today()}"></label>
      <button class="btn odn-flecha" data-a="odnDia" data-d="1" aria-label="Día siguiente" ${f>=today()?"disabled":""}>›</button></div>
    <div class="jr-kpi">${tile("Controles completos",`${ok} <small>de ${tot}</small>`,"antes y después, AM y PM")}${tile("Salas sin problemas",`${sinProb} <small>de ${vs.length}</small>`,"sin controles incompletos ni faltantes")}
      ${tile("Hallazgos del día",String(ncDia),"ítems «No cumple» en esta fecha",ncDia?"urg":"")}${tile("Hallazgos abiertos",String(nAb),"toca para verlos ›",nAb?"warn":"","odnIrHall")}</div>
    <div class="odn-salas">${cards||`<div class="info">No tienes salas asignadas.</div>`}</div>`}
/* detalle de un check list */
const ORD_EST_TXT={C:"Cumple",NC:"No cumple",NA:"N/A"};
function ordCambios(r,S){
  const prev=(r.historial||[]).filter(h=>h.parte===S).sort((a,b)=>String(a.guardadoEn).localeCompare(String(b.guardadoEn)));if(!prev.length)return"";
  const vers=[...prev,{guardadoEn:r.partes[S].actualizadoEn,completadoPor:r.partes[S].completadoPor,items:Object.fromEntries(Object.entries(r.items).filter(([k])=>k[0]===S))}];
  const hora=iso=>{if(!iso)return"";const d=new Date(iso);return `${ordP2(d.getDate())}/${ordP2(d.getMonth()+1)} ${ordP2(d.getHours())}:${ordP2(d.getMinutes())}`};
  const filas=[];for(let i=1;i<vers.length;i++){const a=vers[i-1],b=vers[i],L=[];
    const LS=ordSecF(S,r.fecha,r);for(const k of ordSec(S)){const x=a.items[k],y=b.items[k];
      if((x&&x.estado||"")!==(y&&y.estado||""))L.push(`<li><b>${ordNro(k,LS)}.</b> ${x?ORD_EST_TXT[x.estado]:"sin respuesta"} → <b>${y?ORD_EST_TXT[y.estado]:"sin respuesta"}</b></li>`);
      else if((x&&x.obs||"")!==(y&&y.obs||""))L.push(`<li><b>${ordNro(k,LS)}.</b> cambió la observación: «${esc(x&&x.obs||"")}» → «${esc(y&&y.obs||"")}»</li>`);
      else if((x&&x.foto||"")!==(y&&y.foto||""))L.push(`<li><b>${ordNro(k,LS)}.</b> se cambió la foto</li>`)}
    if(a.completadoPor!==b.completadoPor)L.push(`<li>Responsable: ${esc(a.completadoPor)} → <b>${esc(b.completadoPor)}</b></li>`);
    filas.push(`<div class="odn-cambio"><span class="note">${hora(b.guardadoEn)} · ${esc(b.completadoPor||"")}</span><ul>${L.join("")||"<li>Se guardó de nuevo sin cambios en las respuestas.</li>"}</ul></div>`)}
  return `<details class="odn-cambios"><summary>Editado ${prev.length} ${prev.length===1?"vez":"veces"} · ver cambios</summary><p class="note">Primera versión: ${hora(prev[0].guardadoEn)} · ${esc(prev[0].completadoPor||"")}</p>${filas.join("")}</details>`}
function ordCorreccionHTML(r,S){const d=r.desbloqueo&&r.desbloqueo[S],act=d&&Date.parse(d.hasta)>Date.now();
  if(act)return `<div class="info">🔓 Corrección habilitada por ${esc(d.por)} hasta el ${fmtD(d.hasta.slice(0,10))} a las ${new Date(d.hasta).toLocaleTimeString("es-CL",{hour:"2-digit",minute:"2-digit"})}. Motivo: ${esc(d.motivo)}</div>`;
  return ordAdmin()?`<button class="btn odn-btnc" data-a="odnDesb" data-id="${esc(r.id)}" data-p="${S}">🔓 Habilitar corrección</button>`:""}
function ordVerDetalle(r,foco){
  const orden=foco==="B"?["B","A"]:["A","B"];
  const secs=orden.map(S=>{const s=ORD_SECC.find(x=>x.k===S),p=r.partes[S],inf=ordSlot(r,S,r.fecha);
    const LS=ordSecF(S,r.fecha,r),filas=LS.map(k=>{const t=ordTxt(k),it=r.items[k];const ic=it?{C:"✓",NC:"✕",NA:"N/A"}[it.estado]:"–";
      return `<div class="odn-di"><span class="odn-ic ${it?it.estado:"X"}">${ic}</span><div class="tx">${ordNro(k,LS)}. ${esc(t)}${it&&it.medida?`<div class="odn-med">${esc(ordMedTxt(it.medida))}</div>`:""}${it&&it.tira?`<div class="odn-med">${esc(ordTiraTxt(it.tira))}</div>`:""}${it&&it.obs?`<div class="obs">${esc(it.obs)}</div>`:""}${!it?`<div class="note">Sin respuesta</div>`:""}</div>${ordFotosDe(it).length>1?`<span class="odn-ths">${ordFotosDe(it).map((f,i)=>ordImg(f,"odn-th",`${t} · ${(ORD_FOTOS[k]&&ORD_FOTOS[k].et[i])||"Foto "+(i+1)}`)).join("")}</span>`:ordImg(it&&it.foto,"odn-th",k+" · "+t)}</div>`}).join(""); /* v272: varias fotos */
    return `<section class="odn-ds"><h4><span>${ORD_PARTE[S]}</span><span class="odn-chip ${inf.cls}">${esc(inf.txt)}</span></h4>
      <p class="note">${p?`Responsable: <b>${esc(p.completadoPor)}</b> · Hora: <b>${esc(p.horaRegistro)}</b>`:"Esta parte no se envió."}</p>
      ${p?`<div class="odn-dacc">${ordCambios(r,S)}${ordCorreccionHTML(r,S)}</div>${filas}`:""}</section>`}).join("");
  ordHoja(`Sala ${r.sala} · ${fmtD(r.fecha)} · ${r.turno}`,`<div class="odn-kv"><div><span>Administrador</span><b>${esc(r.administrador||"–")}</b></div><div><span>Cumplimiento</span><b>${ordPct(ordCumpl(r.items))}</b></div><div><span>Área</span><b>Sala de ordeña</b></div></div>${secs}
    <p class="note">✓ Cumple · ✕ No cumple · N/A no aplica. Toca una foto para verla grande.</p>`,"odns-ancha")}
function ordZoom(src,cap){if(!src)return;ordHoja(cap||"Foto",`<div class="odn-zoom"><img src="${esc(src)}" alt=""></div>`,"odns-ancha")}
/* Hallazgos */
function ordHallHTML(){
  const sid=ORD.hSala,hoy=today();let L=ordHallazgos().filter(h=>!sid||h.r.salaId===sid);
  if(ORD.hEst==="abierto")L=L.filter(h=>!h.seg).sort((a,b)=>a.r.fecha.localeCompare(b.r.fecha));
  else if(ORD.hEst==="cerrado")L=L.filter(h=>h.seg).sort((a,b)=>String(b.seg.en).localeCompare(String(a.seg.en)));
  else L.sort((a,b)=>b.r.fecha.localeCompare(a.r.fecha));
  ORD._hall=L;
  const fb=(v,t)=>`<button data-a="odnHEst" data-v="${v}" aria-pressed="${ORD.hEst===v}">${t}</button>`;
  return `<div class="odn-filt"><div class="smord" role="group" aria-label="Estado">${fb("abierto","Abiertos")}${fb("cerrado","Cerrados")}${fb("todos","Todos")}</div>
    <div class="f odn-fsel"><label for="odnHSala">Sala</label><select id="odnHSala"><option value="">Todas</option>${ordVisibles().map(s=>`<option value="${esc(s.id)}" ${sid===s.id?"selected":""}>${esc(s.nombre)}</option>`).join("")}</select></div></div>
    <p class="note">Hallazgos de los últimos 45 días.</p>
    <div class="odn-halls">${L.length?L.map((h,i)=>{const d=ordDias(h.r.fecha,hoy),p=h.r.partes[h.k[0]];
      const chip=h.seg?`<span class="odn-chip ok">Cerrado</span>`:`<span class="odn-chip ${d>3?"bad":"warn"}">${d===0?"Abierto desde hoy":`Abierto hace ${d} día${d>1?"s":""}`}</span>`;
      return `<article class="odn-hall">${ordImg(h.it.foto,"odn-hth",h.k+" · "+ordTxt(h.k))}<div class="b">${chip}<b class="w">${esc(ordTxt(h.k))}</b>
        <span class="m">Sala <b>${esc(h.r.sala)}</b> · ${fmtD(h.r.fecha)} ${h.r.turno} · ${ORD_PARTE[h.k[0]]} · informó ${esc(p&&p.completadoPor||"–")}</span>
        <blockquote>${esc(h.it.obs||"Sin observación")}</blockquote>${h.it.medida?`<span class="m">${esc(ordMedTxt(h.it.medida))}</span>`:""}${h.it.tira?`<span class="m">${esc(ordTiraTxt(h.it.tira))}</span>`:""}
        ${h.seg?`<div class="odn-sol"><div class="odn-solt"><b>Solución:</b> ${esc(h.seg.nota)}<br><span class="note">Cerrado el <span class="odn-nw">${fmtD(h.seg.en)}</span> por ${esc(h.seg.por)}</span></div>${h.seg.foto?ordImg(h.seg.foto,"odn-th odn-solth","Solución · "+ordTxt(h.k)):""}</div>`
          :`${ordCierra()?"":`<p class="note odn-quiencierra">${esc(ordCierranTxt())}</p>`}<div class="btns">${ordCierra()?`<button class="btn pri" data-a="odnCerrarH" data-i="${i}">Registrar solución y cerrar</button>`:""}<button class="btn" data-a="odnVerH" data-i="${i}">Ver check list</button></div>`}</div></article>`}).join("")
      :`<div class="info">${ORD.hEst==="abierto"?"No hay hallazgos abiertos.":"No hay hallazgos para mostrar."}</div>`}</div>`}
/* v273: cerrar un hallazgo (solo quien tiene «Cierra hallazgos»), con foto de la solución opcional */
const ORD_ICO_CAM=`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>`;
const ORD_ICO_GAL=`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-5 4 4 3-3 4 4"/></svg>`;
function ordSolFotoHTML(){const c=ORD._cie||{};
  const bot=ESCRITORIO()?`<label class="addf">${ORD_ICO_GAL}Subir foto<input class="vh" type="file" accept="image/*" data-odnsol="1"></label>`
    :`<label class="addf">${ORD_ICO_CAM}Cámara<input class="vh" type="file" accept="image/*" capture="environment" data-odnsol="1"></label><label class="addf">${ORD_ICO_GAL}Galería<input class="vh" type="file" accept="image/*" data-odnsol="1"></label>`;
  return c.url?`<span class="thw odn-solp"><img class="odn-solimg" src="${c.url}" alt="Foto de la solución"><button class="thx" data-a="odnSolQuitar" aria-label="Quitar foto">✕</button></span>`:`<div class="odn-solbtn">${bot}</div>`}
async function ordCerrarH(h){if(!ordCierra()){toast(ordCierranTxt(),5000);return}
  ORD._cie={h,blob:null,url:""};
  ordHoja("Cerrar hallazgo",`<p class="note">${esc(ordTxt(h.k))} · Sala ${esc(h.r.sala)} · ${fmtD(h.r.fecha)} ${h.r.turno}. Hallazgo: «${esc(h.it.obs||"")}»</p>
    <div class="f"><label for="odnfNota">¿Qué se hizo para solucionarlo?</label><textarea id="odnfNota" rows="3" placeholder="Ej.: Se cambió la manguera y se probó el sistema de frío."></textarea></div>
    <div class="f"><label>Foto de la solución (opcional)</label><div id="odnSolFoto">${ordSolFotoHTML()}</div></div>
    <div class="btns"><button class="btn pri" data-a="odnCerrarOk">Cerrar hallazgo</button></div>`)}
function ordSolPintar(){const el=document.getElementById("odnSolFoto");if(el)el.innerHTML=ordSolFotoHTML()}
async function ordCerrarOk(b){const c=ORD._cie;if(!c||!c.h||ORD._cerrando)return;const h=c.h,ta=document.getElementById("odnfNota"),nota=String(ta&&ta.value||"").trim();
  if(nota.length<3){toast("Escribe qué se hizo para solucionarlo.");if(ta)ta.focus();return}
  ORD._cerrando=1;if(b){b.disabled=true;b.textContent="Guardando…"}
  try{let foto="";
    if(c.blob){const id=ordRid(),q=new URLSearchParams({salaId:h.r.salaId,fecha:h.r.fecha,turno:h.r.turno,item:h.k,id});
      const j=window.__LEC_FAKE?await window.__LEC_FAKE("/api/admin/foto?"+q,{method:"POST",body:c.blob},{}):await (async()=>{const r=await fetch(ORD_API+"/api/admin/foto?"+q,{method:"POST",body:c.blob,headers:{Authorization:"Bearer "+await getToken(),"Content-Type":"image/jpeg"}});let x=null;try{x=await r.json()}catch(e){}if(!r.ok)throw new Error((x&&x.mensaje)||"No se pudo subir la foto.");return x})();
      foto=j.ruta}
    const j=await ordApi("/api/admin/hallazgo",{method:"POST",body:JSON.stringify(Object.assign({salaId:h.r.salaId,fecha:h.r.fecha,turno:h.r.turno,item:h.k,nota},foto?{foto}:{}))});
    h.r.seguimiento[h.k]=j.seguimiento;if(foto&&c.url)ORD.fotos[foto]=c.url;ORD._cie=null;ordGuardarCache();ordCopiaGuardar();ordCerrarHoja();toast("Hallazgo cerrado.");render()}
  catch(e){toast("No se pudo cerrar: "+((e&&e.message)||"error"),5000);if(b){b.disabled=false;b.textContent="Cerrar hallazgo"}}
  finally{ORD._cerrando=0}}
document.addEventListener("change",async e=>{const t=e.target;if(!t||!t.dataset||!t.dataset.odnsol||!t.files||!t.files[0]||!ORD._cie)return;const f=t.files[0];t.value="";
  try{const r=await compress(f,1400,0.74);if(ORD._cie.url)URL.revokeObjectURL(ORD._cie.url);ORD._cie.blob=r.blob;ORD._cie.url=URL.createObjectURL(r.blob);ordSolPintar()}
  catch(err){toast(typeof msgImg==="function"?msgImg(err,f):"No se pudo leer la foto.",6000)}});
/* Historial */
function ordHistHTML(){
  const hoy=today();if(!ORD.rHasta)ORD.rHasta=hoy;if(!ORD.rDesde)ORD.rDesde=ordAdd(hoy,-6);if(ORD.rDesde>ORD.rHasta)ORD.rDesde=ORD.rHasta;
  let desde=ORD.rDesde,hasta=ORD.rHasta,nota="";if(ordDias(desde,hasta)>30){desde=ordAdd(hasta,-30);nota="Se muestran los últimos 31 días del rango."}
  const dias=[];for(let f=desde;f<=hasta;f=ordAdd(f,1))dias.push(f);
  const vs=ordVisibles().filter(s=>!ORD.rSala||s.id===ORD.rSala);
  const filas=vs.map(s=>{const ps=[];const cel=dias.map(f=>{const d=ordDiaSala(s.id,f);if(d.pct!==null&&!d.hoy)ps.push(d.pct);
      const sin=d.pct!==null&&!d.hoy&&!d.hechos; /* v271: ningún control enviado: «–» (cuenta como 0 %) */
      const tit=d.pct===null?`${s.nombre} · ${fmtD(f)}: sin controles enviados`:sin?`${s.nombre} · ${fmtD(f)}: no se envió ningún control (cuenta como 0 %)`:`${s.nombre} · ${fmtD(f)}: ${d.pct} % · ${d.hechos} de ${d.partes} controles${d.nc?` · ${d.nc} hallazgo(s)`:""}`;
      return `<td><button class="odn-mp ${ordColor(d.pct)}${sin?" sin":""}${d.hoy?" hoy":""}" data-a="odnDiaSala" data-s="${esc(s.id)}" data-f="${f}" title="${esc(tit)}" aria-label="${esc(tit)}">${d.pct===null?"·":sin?"–":d.pct}${d.nc?`<i>${d.nc}</i>`:""}</button></td>`}).join("");
    const prom=ps.length?Math.round(ps.reduce((a,b)=>a+b,0)/ps.length):null;
    return `<tr><th>${esc(s.nombre)}</th>${cel}<td class="odn-prom">${ordPct(prom)}</td></tr>`}).join("");
  const L=ordRango(ORD.rDesde,ORD.rHasta,ORD.rSala,ORD.rTurno);ORD._hist=L;
  const all={};L.forEach(r=>Object.entries(r.items).forEach(([k,v])=>{all[r.id+k]=v}));
  return `<div class="odn-hf"><div class="f"><label for="odnRSala">Sala</label><select id="odnRSala"><option value="">Todas</option>${ordVisibles().map(s=>`<option value="${esc(s.id)}" ${ORD.rSala===s.id?"selected":""}>${esc(s.nombre)}</option>`).join("")}</select></div>
      <div class="f"><label for="odnRDesde">Desde</label><input type="date" id="odnRDesde" value="${ORD.rDesde}" max="${hoy}"></div>
      <div class="f"><label for="odnRHasta">Hasta</label><input type="date" id="odnRHasta" value="${ORD.rHasta}" max="${hoy}"></div>
      <div class="f"><label for="odnRTurno">Turno</label><select id="odnRTurno"><option value="">AM y PM</option><option ${ORD.rTurno==="AM"?"selected":""}>AM</option><option ${ORD.rTurno==="PM"?"selected":""}>PM</option></select></div></div>
    <section class="card odn-mapa"><h3>Cumplimiento por sala y día</h3><p class="note">Cada cuadro es el % de ítems que quedaron bien en los 4 controles del día (un control que no se envió cuenta como no cumplido). El número rojo son los hallazgos. Toca un cuadro para ver el detalle.${nota?" "+nota:""}</p>
      <div class="odn-mw"><table class="odn-mt"><thead><tr><th>Sala</th>${dias.map(f=>`<th class="${f===hoy?"hoy":""}">${ORD_DS[ordPF(f).getDay()].slice(0,2)}<br>${ordCorta(f)}</th>`).join("")}<th>Prom.</th></tr></thead><tbody>${filas}</tbody></table></div>
      <p class="odn-ley"><span><span class="odn-mp c4"></span>95–100 %</span><span><span class="odn-mp c3"></span>85–94 %</span><span><span class="odn-mp c2"></span>70–84 %</span><span><span class="odn-mp c1"></span>menos de 70 %</span><span><span class="odn-mp c1 sin">–</span>no se envió (0 %)</span><span><span class="odn-mp na hoy"></span>hoy</span></p></section>
    <div class="odn-hcab"><p><b>${L.length}</b> check list${L.length!==1?"s":""} · cumplimiento promedio <b>${ordPct(ordCumpl(all))}</b></p><button class="btn" data-a="odnXlsHist" ${L.length?"":"disabled"}>Excel</button></div>
    ${L.length?`<div class="list odn-hl">${L.map((r,i)=>{const a=ordSlot(r,"A",r.fecha),b=ordSlot(r,"B",r.fecha),nc=Object.values(r.items).filter(x=>x.estado==="NC").length;
      const q=[...new Set([r.partes.A&&r.partes.A.completadoPor,r.partes.B&&r.partes.B.completadoPor].filter(Boolean))].join(" / ");
      const cab=i===0||L[i-1].fecha!==r.fecha?`<div class="odn-hd">${esc(ordNomDia(r.fecha))}</div>`:""; /* v271: agrupado por día */
      return `${cab}<button class="odn-hr" data-a="odnVerHist" data-i="${i}"><span class="w"><span><b>${esc(r.sala)}</b> · ${r.turno}</span><small>${esc(q||"–")}</small></span><span class="p">${nc?`<span class="odn-chip bad">${nc} hallazgo${nc>1?"s":""}</span>`:ordPct(ordCumpl(r.items))}</span><span class="c"><span class="odn-chip ${a.cls}">Antes</span><span class="odn-chip ${b.cls}">Después</span></span></button>`}).join("")}</div>`
      :`<div class="empty">No hay check list con estos filtros.</div>`}`}
function ordVerDia(sid,f){const s=ordSalaDe(sid),d=ordDiaSala(sid,f);
  const fila=t=>{const r=ordReg(sid,f,t);return `<div class="odn-dt"><div><b>Turno ${t}</b><div class="odn-chs">${["A","B"].map(S=>{const i=ordSlot(r,S,f);return `<span class="odn-chip ${i.cls}">${ORD_PC[S]}: ${esc(i.txt)}</span>`}).join("")}</div></div>${r?`<button class="btn" data-a="odnVerReg" data-id="${esc(r.id)}">Ver check list</button>`:""}</div>`};
  ordHoja(`Sala ${s?s.nombre:""} · ${ordNomDia(f)}`,`<div class="odn-kv"><div><span>Cumplimiento del día</span><b>${ordPct(d.pct)}</b></div><div><span>Controles enviados</span><b>${d.hechos} de ${d.hoy?d.partes+" (hasta ahora)":4}</b></div><div><span>Hallazgos</span><b>${d.nc}</b></div></div>${fila("AM")}${fila("PM")}<div class="odn-sinf"><button class="btn pri" data-a="odnInfDia" data-s="${esc(sid)}" data-f="${f}">Informe del día (PDF)</button></div>`)} /* v287: informe del día */
/* Informes */
function ordInfSalas(){const id=ORD.iCampo;return id?ordVisibles().filter(s=>s.id===id):ordVisibles()}
function ordDatosDia(f){return ordDatosDiaDe(ordInfSalas(),ORD.regs,f,today())}
function ordDatosDiaDe(salas,regs,f,hoy){return salas.map(s=>{const R={AM:regs[`${s.id}_${f}_AM`]||null,PM:regs[`${s.id}_${f}_PM`]||null};const sl=ORD_SLOTS.map(([t,S])=>ordSlotDe(R[t],S,f,hoy));const items={},hall=[]; /* v300: salas y controles por id como datos */
  ["AM","PM"].forEach(t=>R[t]&&Object.entries(R[t].items).forEach(([k,v])=>{items[t+k]=v;if(v.estado==="NC")hall.push({r:R[t],k,it:v})}));return{s,regs:R,slots:sl,pct:ordCumpl(items),hall}})}
const ordSym=c=>c==="ok"?"✓":c==="warn"?"◐":c==="bad"?"✕":"…";
function ordInfHTML(){
  if(!ORD.iFecha)ORD.iFecha=today();const f=ORD.iFecha,D=ordDatosDia(f),uno=ORD.iCampo?ordSalaDe(ORD.iCampo):null,vs=ordVisibles(),y=ordYo()||{};
  const hall=D.flatMap(x=>x.hall),ok=D.reduce((a,x)=>a+x.slots.filter(s=>s.cls==="ok").length,0);
  const res=it=>it?`<span class="odn-chip ${{C:"ok",NC:"bad",NA:"na"}[it.estado]}">${{C:"✓",NC:"✕",NA:"N/A"}[it.estado]}</span>${ordMedCorto(it.medida)?`<small class="odn-tmed">${esc(ordMedCorto(it.medida))}</small>`:""}${ordTiraCorto(it.tira)?`<small class="odn-tmed">${esc(ordTiraCorto(it.tira))}</small>`:""}`:`<span class="note">–</span>`;
  const RR=D[0]?{items:Object.assign({},(D[0].regs.AM||{}).items,(D[0].regs.PM||{}).items)}:null;
  const det=uno&&D[0]?`<h3 class="odn-ih">Detalle del check list</h3>${ORD_SECC.map(g=>`<div class="odn-tw"><table class="odn-t odn-tdet"><thead><tr><th>N°</th><th class="l">${esc(g.t)}</th><th>AM</th><th>PM</th></tr></thead><tbody>${ordSecF(g.k,f,RR).map((k,i)=>`<tr><td>${i+1}</td><td class="l">${esc(ordTxt(k))}</td><td>${res(D[0].regs.AM&&D[0].regs.AM.items[k])}</td><td>${res(D[0].regs.PM&&D[0].regs.PM.items[k])}</td></tr>`).join("")}</tbody></table></div>`).join("")}${ordSecF("B",f,RR).includes(ORD_MEDIDA)?`<p class="note">En el punto ${+ORD_MEDIDA.slice(1)} de «${ORD_PARTE.B}», el número bajo el resultado es la diferencia de temperatura en el pre-enfriador.</p>`:""}`:"";
  return `<div class="odn-hf odn-if"><div class="f"><label for="odnIFecha">Fecha</label><input type="date" id="odnIFecha" value="${f}" max="${today()}"></div>
      <div class="f"><label for="odnICampo">Sala</label><select id="odnICampo">${vs.length>1?`<option value="">${y.rol==="enc"?"Mis salas":"Todas"}</option>`:""}${vs.map(s=>`<option value="${esc(s.id)}" ${ORD.iCampo===s.id?"selected":""}>${esc(s.nombre)}</option>`).join("")}</select></div>
      <div class="btns odn-ib"><button class="btn pri" data-a="odnPdf">Informe PDF</button><button class="btn" data-a="odnXlsDia">Excel</button></div></div>
    <section class="card odn-inf"><h2>Informe diario · ${uno?esc(uno.nombre):"Consolidado"} · <span class="odn-nw">${fmtD(f)}</span></h2><p class="note">${ok} de ${D.length*4} controles completos · ${hall.length} hallazgo${hall.length!==1?"s":""} en el día</p>
      <div class="odn-tw"><table class="odn-t"><thead><tr><th class="l">Sala</th><th>AM antes</th><th>AM después</th><th>PM antes</th><th>PM después</th><th>Cumpl.</th></tr></thead><tbody>${D.map(x=>`<tr><td class="l"><b>${esc(x.s.nombre)}</b></td>${x.slots.map(s=>`<td><span class="odn-chip ${s.cls}" title="${esc(s.txt)}">${ordSym(s.cls)}</span></td>`).join("")}<td><b>${ordPct(x.pct)}</b></td></tr>`).join("")}</tbody></table></div>
      ${det}<h3 class="odn-ih">Hallazgos del día</h3>${hall.length?hall.map(h=>`<article class="odn-hall">${ordImg(h.it.foto,"odn-hth",ordTxt(h.k))}<div class="b"><b class="w">${esc(ordTxt(h.k))}</b><span class="m">Sala ${esc(h.r.sala)} · ${h.r.turno} · ${ORD_PARTE[h.k[0]]}</span><blockquote>${esc(h.it.obs||"")}</blockquote></div></article>`).join(""):`<p class="note">Sin hallazgos en esta fecha.</p>`}</section>${ordGenHTML()}`}

/* ---------- v293: informe de generadores (prueba semanal de los viernes: A16 inicio en la mañana, B10 cierre en la tarde) ---------- */
const ordUltViernes=f=>{const d=ordPF(f);d.setDate(d.getDate()-((d.getDay()+2)%7));return d.getFullYear()+"-"+ordP2(d.getMonth()+1)+"-"+ordP2(d.getDate())};
function ordGenRango(){if(!ORD.gHasta)ORD.gHasta=ordUltViernes(today());if(!ORD.gDesde)ORD.gDesde=ORD.gHasta;const a=ORD.gDesde,b=ORD.gHasta;return a<=b?[a,b]:[b,a]}
function ordGenViernes(desde,hasta){const L=[];const d=ordPF(desde),h=ordPF(hasta);d.setDate(d.getDate()+((5-d.getDay()+7)%7));
  for(;d<=h;d.setDate(d.getDate()+7)){const f=d.getFullYear()+"-"+ordP2(d.getMonth()+1)+"-"+ordP2(d.getDate());if(ordAplica("A16",f,"AM"))L.push(f)}return L}
const ORD_GEN_RES={C:["Cumple","C"],NC:["No cumple","N"],na:["N/A","NA"],sc:["Sin cierre","P"],no:["Sin control","NA"]};
function ordGenFila(s,f){return ordGenFilaDe(ORD.regs,s,f)}
function ordGenFilaDe(regs,s,f){const a=regs[`${s.id}_${f}_AM`]||null,b=regs[`${s.id}_${f}_PM`]||null,i=a&&a.items.A16,c=b&&b.items.B10,mi=(i&&i.medida)||{},mc=(c&&c.medida)||{}; /* v300 */
  const hIni=ordHoras(mi.horas)!==null?ordHoras(mi.horas):ordHoras(mc.inicio),kIni=ordKwh(mi.kwh)!==null?ordKwh(mi.kwh):ordKwh(mc.kwhIni),hFin=ordHoras(mc.horas),kFin=ordKwh(mc.kwh);
  const hDia=hIni!==null&&hFin!==null?Math.round((hFin-hIni)*10)/10:null,kDia=kIni!==null&&kFin!==null?Math.round((kFin-kIni)*10)/10:null;
  const res=c?{C:"C",NC:"NC",NA:"na"}[c.estado]||"no":i?(i.estado==="NC"?"NC":i.estado==="NA"?"na":"sc"):"no"; /* sin B10: «No cumple» si en la mañana no partió; si no, «Sin cierre» */
  const quien=(r,S)=>{const p=r&&r.partes&&r.partes[S];return p?`${p.completadoPor||"-"}${p.horaRegistro?" ("+p.horaRegistro+")":""}`:""};
  return{s,f,i,c,hIni,hFin,hDia,kIni,kFin,kDia,res,obs:[i&&i.obs?"Inicio: "+i.obs:"",c&&c.obs?"Cierre: "+c.obs:""].filter(Boolean).join(" · "),qi:quien(a,"A"),qc:quien(b,"B")}}
function ordGenDatos(){const [desde,hasta]=ordGenRango();return ordGenDatosDe(ORD.gSala?ordVisibles().filter(s=>s.id===ORD.gSala):ordVisibles(),ORD.regs,desde,hasta)}
function ordGenDatosDe(S,regs,desde,hasta){const V=ordGenViernes(desde,hasta); /* v300: salas y controles por id como datos */
  const F=[];V.forEach(f=>S.forEach(s=>F.push(ordGenFilaDe(regs,s,f))));
  const n=k=>F.filter(x=>x.res===k).length,hs=F.map(x=>x.hDia).filter(x=>x!==null&&x>=0),ks=F.map(x=>x.kDia).filter(x=>x!==null&&x>=0),sum=a=>Math.round(a.reduce((x,y)=>x+y,0)*10)/10;
  return{desde,hasta,V,S,F,cumple:n("C"),noCumple:n("NC"),incompl:n("sc")+n("no"),hTot:sum(hs),hProm:hs.length?Math.round(sum(hs)/hs.length*10)/10:null,kTot:sum(ks),kProm:ks.length?Math.round(sum(ks)/ks.length*10)/10:null}}
const ordGenRangoTxt=G=>G.V.length===1?`Viernes ${ordFD(G.V[0])}`:`${ordFD(G.desde)} al ${ordFD(G.hasta)} · ${G.V.length} viernes`;
function ordGenHTML(){const [desde,hasta]=ordGenRango(),vs=ordVisibles(),y=ordYo()||{},G=ordGenDatos();
  const fila=x=>{const [t,k]=ORD_GEN_RES[x.res];return `<tr><td class="l"><b>${esc(x.s.nombre)}</b>${G.V.length>1?`<small class="note"> · ${esc(fmtD(x.f).slice(0,5))}</small>`:""}</td><td>${esc(x.hDia===null?"–":ordHorasTxt(x.hDia))}</td><td>${esc(x.kDia===null?"–":ordKwhTxt(x.kDia))}</td><td><span class="odn-chip ${{C:"ok",N:"bad",P:"warn",NA:"na"}[k]}">${esc(t)}</span></td></tr>`};
  return `<section class="card odn-inf odn-gen" id="odnGen"><h2>Informe de generadores</h2><p class="note">La prueba semanal de los viernes: horas y kWh de la mañana y de la tarde, si funcionó al menos ${ORD_GEN_MIN} horas, observaciones y fotos del panel.</p>
    <div class="odn-hf odn-if"><div class="f"><label for="odnGDesde">Desde</label><input type="date" id="odnGDesde" value="${desde}" max="${today()}"></div><div class="f"><label for="odnGHasta">Hasta</label><input type="date" id="odnGHasta" value="${hasta}" max="${today()}"></div>
      <div class="f"><label for="odnGSala">Sala</label><select id="odnGSala">${vs.length>1?`<option value="">${y.rol==="enc"?"Mis salas":"Todas"}</option>`:""}${vs.map(s=>`<option value="${esc(s.id)}" ${ORD.gSala===s.id?"selected":""}>${esc(s.nombre)}</option>`).join("")}</select></div>
      <div class="btns odn-ib"><button class="btn pri" data-a="odnGenPdf">Informe PDF</button><button class="btn" data-a="odnGenXls">Excel</button></div></div>
    ${G.V.length?`<p class="note">${esc(ordGenRangoTxt(G))} · ${G.cumple} ${G.cumple===1?"cumplió":"cumplieron"}, ${G.noCumple} no, ${G.incompl} sin control completo</p><div class="odn-tw"><table class="odn-t"><thead><tr><th class="l">Sala</th><th>Horas del día</th><th>kWh del día</th><th>Resultado</th></tr></thead><tbody>${G.F.map(fila).join("")}</tbody></table></div>`
      :`<p class="note">No hay viernes con prueba del generador en esas fechas (desde el ${fmtD(ORD_DESDE.A16)}).</p>`}${ordGenAvisoHTML()}</section>`}
/* v299: la notificación de los viernes a las 20:00 (servidor v243.12): a quién le llega, el último envío y una prueba (administrador) */
function ordGenAvisoHTML(){if(!(typeof esAdmin==="function"&&esAdmin()))return "";if(!ORD.avisos){ordAvisosCargar();return ""}
  const g=ORD.gen;if(!g)return "";const L=(g.correos||[]).map(c=>esc(ordNomCorreo(c))+((s=>s?` <small>(${esc(s)})</small>`:"")(ordEqCorto(c,g.equipos)))).join(", "),u=g.ultimo,n=u?+u.enviadas||0:0;
  return `<div class="info odn-gena"><b>Notificación de los viernes a las 20:00</b><span>${L?`Le llega a: ${L}.`:"Todavía no le llega a nadie."}${u?` Último envío: viernes ${esc(fmtD(u.fecha).slice(0,5))}, ${n?`llegó a ${n===1?"1 equipo":n+" equipos"}`:"no llegó a ningún equipo"}.`:""}</span>
    <button class="btn" data-a="odnGenPrueba" ${ORD._genp?"disabled":""}>${ORD._genp?"Enviando…":"Enviarme una prueba"}</button></div>`}
const ordPieApp=()=>{const yo=(ORD.yo&&ORD.yo.nombre)||(typeof ME!=="undefined"&&ME&&ME.nombre)||"";return `Generado en Puduhue Terreno${yo?" por "+yo:""} · ${fmtD(today())} ${ordHora()}`};
const ordFotoApp=async r=>ordImgJpeg(await ordFotoUrl(r));
async function ordGenPdf(){const G=ordGenDatos();if(!G.V.length){toast("No hay viernes con prueba del generador en esas fechas.");return}
  const uno=ORD.gSala?ordSalaDe(ORD.gSala):null,d=await ordGenPdfDoc(window.jspdf.jsPDF,G,{uno,logo:MARCA,foto:ordFotoApp,pie:ordPieApp()});
  await compartirBlob(d.output("blob"),`Informe_generadores_${uno?ordNomArch(uno.nombre):"Todas"}_${G.V.length===1?G.V[0]:G.desde+"_"+G.hasta}.pdf`,"Informe PDF listo.")}
/* v300: dibuja el informe de generadores; lo usa también el correo (informes/ordena-pdf.mjs). op: { uno (sala o null), logo, foto (ruta → imagen JPEG), pie } */
async function ordGenPdfDoc(jsPDF,G,op){op=op||{};const uno=op.uno||null,d=new jsPDF({unit:"mm",format:"a4"}),L=15,W=180;let y=10;
  const nueva=()=>{d.addPage();y=15},chk=h=>{if(y+h>282)nueva()};
  const AZ=[44,76,164],COL={C:[30,110,50],P:[150,110,20],N:[170,40,40],NA:[110,110,110]},FILL={C:[226,240,224],P:[244,236,206],N:[246,222,222],NA:[236,238,240]};
  const titulo=t=>{chk(14);d.setFont("helvetica","bold");d.setFontSize(12);d.setTextColor(...AZ);d.text(t,L,y);d.setTextColor(0);y+=6.5};
  const chip=(t,k,x,w,yy)=>{d.setFillColor(...(FILL[k]||[245,245,245]));d.roundedRect(x+1,yy-3.6,w-2,5,1.2,1.2,"F");d.setFont("helvetica","bold");d.setFontSize(7.6);d.setTextColor(...(COL[k]||[130,130,130]));d.text(t,x+w/2,yy,{align:"center"});d.setTextColor(0);d.setFont("helvetica","normal")};
  const H=n=>n===null?"–":ordHorasTxt(n),K=n=>n===null?"–":ordKwhTxt(n);
  /* encabezado */
  try{if(op.logo)d.addImage(op.logo,op.logoTipo||"PNG",L,y,22.5,20.3)}catch(e){}
  d.setFont("helvetica","bold");d.setFontSize(15);d.setTextColor(...AZ);d.text("Informe de generadores",L+28,y+9);
  d.setFont("helvetica","normal");d.setFontSize(10);d.setTextColor(90);d.text(`${uno?"Sala "+uno.nombre:"Todas las salas"} · ${ordGenRangoTxt(G)}`,L+28,y+15);d.setTextColor(0);y+=27;
  d.setFontSize(8.8);d.setTextColor(70);d.text(d.splitTextToSize(`Prueba semanal: los viernes se anotan las horas del horómetro y los kWh del medidor antes de ordeñar en la mañana (inicio) y después de ordeñar en la tarde (cierre). Debe funcionar al menos ${ORD_GEN_MIN} horas en el día.`,W),L,y);d.setTextColor(0);y+=11;
  /* recuadro */
  chk(30);d.setFillColor(242,245,248);d.roundedRect(L,y-2,W,25,2,2,"F");
  d.setFontSize(8.5);d.setTextColor(90);d.text(`Pruebas que cumplieron (${ORD_GEN_MIN} h o más)`,L+4,y+3);d.setFont("helvetica","bold");d.setFontSize(22);d.setTextColor(...AZ);d.text(`${G.cumple} de ${G.F.length}`,L+4,y+13);d.setFont("helvetica","normal");
  [["No cumplieron",String(G.noCumple),G.noCumple?COL.N:[90,90,90]],["Sin control completo",String(G.incompl),G.incompl?COL.P:[90,90,90]],["Horas en total",H(G.hTot),AZ],["kWh en total",K(G.kTot),AZ]].forEach(([t,n,c],i)=>{const x=L+62+i*29.5;
    d.setFillColor(255);d.roundedRect(x,y,28,19,1.5,1.5,"F");d.setFont("helvetica","bold");d.setFontSize(n.length>8?9.5:12.5);d.setTextColor(...c);d.text(n,x+14,y+9,{align:"center"});d.setFont("helvetica","normal");d.setFontSize(6.8);d.setTextColor(70);d.text(d.splitTextToSize(t,26),x+14,y+14,{align:"center"})});
  d.setTextColor(0);y+=27;
  if(G.hProm!==null||G.kProm!==null){d.setFontSize(8.8);d.setTextColor(70);d.text(`Promedio por prueba: ${H(G.hProm)} y ${K(G.kProm)}.`,L,y);d.setTextColor(0);y+=7}
  /* por viernes */
  const cols=[{t:"Sala",w:30},{t:"Horómetro inicio",w:22,c:1},{t:"Horómetro cierre",w:22,c:1},{t:"Horas del día",w:20,c:1},{t:"kWh inicio",w:22,c:1},{t:"kWh cierre",w:22,c:1},{t:"kWh del día",w:20,c:1},{t:"Resultado",w:22,c:1}];
  const thead=()=>{chk(10);d.setFillColor(228,234,248);d.rect(L,y-4.5,W,8.5,"F");d.setFont("helvetica","bold");d.setFontSize(7.4);let x=L;cols.forEach(c=>{const t=d.splitTextToSize(c.t,c.w-2);if(c.c)d.text(t,x+c.w/2,y-1,{align:"center"});else d.text(t,x+1.5,y-1);x+=c.w});d.setFont("helvetica","normal");y+=6};
  for(const f of G.V){const FF=G.F.filter(x=>x.f===f);
    chk(30);d.setFont("helvetica","bold");d.setFontSize(10);d.setFillColor(242,245,248);d.rect(L,y,W,6.5,"F");d.text(osDiaTxt(f)+" de "+f.slice(0,4),L+2,y+4.6);y+=11;thead();
    FF.forEach(x=>{const [rt,rk]=ORD_GEN_RES[x.res],ex=[x.qi?"Inicio: "+x.qi:"",x.qc?"Cierre: "+x.qc:""].filter(Boolean).join(" · ")+(x.obs?" · "+x.obs:"");
      d.setFontSize(7.4);const el=ex?d.splitTextToSize(ex,W-4):[];const h=6.2+el.length*3.1;if(y+h>282){nueva();thead()}
      let xx=L;d.setFont("helvetica","bold");d.setFontSize(8.4);d.text(d.splitTextToSize(x.s.nombre,cols[0].w-2)[0],xx+1.5,y+1);xx+=cols[0].w;d.setFont("helvetica","normal");
      [H(x.hIni),H(x.hFin),H(x.hDia),K(x.kIni),K(x.kFin),K(x.kDia)].forEach((v,i)=>{const c=cols[i+1];if(i===2||i===5)d.setFont("helvetica","bold");d.setTextColor(v==="–"?150:(i===2&&x.hDia!==null&&x.hDia<ORD_GEN_MIN)?170:0,v==="–"?150:(i===2&&x.hDia!==null&&x.hDia<ORD_GEN_MIN)?40:0,v==="–"?150:(i===2&&x.hDia!==null&&x.hDia<ORD_GEN_MIN)?40:0);d.text(v,xx+c.w/2,y+1,{align:"center"});d.setTextColor(0);d.setFont("helvetica","normal");xx+=c.w});
      chip(rt,rk,xx,cols[7].w,y+1);
      if(el.length){d.setFont("helvetica","italic");d.setFontSize(7.4);d.setTextColor(100);d.text(el,L+1.5,y+5,{lineHeightFactor:1.2});d.setTextColor(0);d.setFont("helvetica","normal")}
      d.setDrawColor(225);d.line(L,y+h-2.4,L+W,y+h-2.4);d.setDrawColor(0);y+=h});
    y+=5}
  /* por sala (con más de un viernes) */
  if(G.V.length>1){titulo("Por sala");const cS=[44,30,26,26,27,27],head=["Sala","Viernes con control","Cumplió","No cumplió","Horas (promedio)","kWh (promedio)"];
    const fl=(cells,b,fill)=>{chk(7);let x=L;if(fill){d.setFillColor(...fill);d.rect(L,y-4.2,W,6.5,"F")}d.setFontSize(8.3);cells.forEach((c,i)=>{d.setFont("helvetica",b||i===0?"bold":"normal");d.text(String(c),i===0?x+1.5:x+cS[i]/2,y,i===0?{}:{align:"center"});x+=cS[i]});d.setDrawColor(225);d.line(L,y+2.3,L+W,y+2.3);d.setDrawColor(0);y+=6.5};
    fl(head,true,[228,234,248]);
    G.S.forEach(s=>{const X=G.F.filter(x=>x.s.id===s.id),hs=X.map(x=>x.hDia).filter(v=>v!==null&&v>=0),ks=X.map(x=>x.kDia).filter(v=>v!==null&&v>=0),pr=a=>a.length?Math.round(a.reduce((p,q)=>p+q,0)/a.length*10)/10:null;
      fl([s.nombre,X.filter(x=>x.res!=="no").length+" de "+X.length,X.filter(x=>x.res==="C").length,X.filter(x=>x.res==="NC").length,H(pr(hs)),K(pr(ks))],false,null)});
    y+=5}
  /* fotos del panel */
  const FT=G.F.filter(x=>(x.i&&x.i.foto)||(x.c&&x.c.foto));
  if(FT.length){titulo("Fotos del panel");const cw=88,ph=33;let col=0;
    for(const x of FT){if(col===0)chk(ph+12);const x0=L+col*(cw+4);
      d.setFont("helvetica","bold");d.setFontSize(8.4);d.text(`${x.s.nombre} · ${ordFD(x.f).slice(0,5)}`,x0,y);d.setFont("helvetica","normal");d.setFontSize(7.2);d.setTextColor(100);d.text("Inicio (mañana)",x0,y+ph+5);d.text("Cierre (tarde)",x0+44,y+ph+5);d.setTextColor(0);
      for(const [it,dx] of [[x.i,0],[x.c,44]]){d.setFillColor(240,242,245);d.rect(x0+dx,y+1.5,42,ph,"F");try{if(it&&it.foto&&op.foto)d.addImage(await op.foto(it.foto),"JPEG",x0+dx,y+1.5,42,ph)}catch(e){}}
      col++;if(col===2){col=0;y+=ph+10}}
    if(col)y+=ph+10}
  /* pie */
  const n=d.getNumberOfPages();
  for(let i=1;i<=n;i++){d.setPage(i);d.setFont("helvetica","normal");d.setFontSize(7.5);d.setTextColor(110);d.text(`Página ${i} de ${n}`,195,289,{align:"right"});if(op.pie)d.text(op.pie,L,289);d.setTextColor(0)}
  return d}
async function ordGenXls(){const G=ordGenDatos();if(!G.V.length){toast("No hay viernes con prueba del generador en esas fechas.");return}
  const uno=ORD.gSala?ordSalaDe(ORD.gSala):null,wb=XLSX.utils.book_new(),n=v=>v===null?"":v;
  const aoa=[["Fecha","Sala","Horómetro inicio (h)","Horómetro cierre (h)","Horas del día","kWh inicio","kWh cierre","kWh del día","Resultado","Control de la mañana","Control de la tarde","Observaciones"]].concat(
    G.F.map(x=>[fmtD(x.f),x.s.nombre,n(x.hIni),n(x.hFin),n(x.hDia),n(x.kIni),n(x.kFin),n(x.kDia),ORD_GEN_RES[x.res][0],x.qi,x.qc,x.obs]));
  const ws=XLSX.utils.aoa_to_sheet(aoa);ws["!cols"]=[11,16,12,12,10,11,11,10,12,22,22,50].map(w=>({wch:w}));XLSX.utils.book_append_sheet(wb,ws,"Generadores");
  await compartirBlob(new Blob([XLSX.write(wb,{type:"array",bookType:"xlsx"})],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),`Generadores_${uno?ordNomArch(uno.nombre):"Todas"}_${G.V.length===1?G.V[0]:G.desde+"_"+G.hasta}.xlsx`,"Excel listo.")}
/* PDF sin plugins: tablas dibujadas con jsPDF */
function ordPdfTabla(doc,y,anchos,head,filas,colorDe){const x0=14,lh=4,pd=1.6;
  const fila=(cel,cab,i)=>{doc.setFont("helvetica",cab?"bold":"normal");doc.setFontSize(cab?8.5:8.5);
    const L=cel.map((c,j)=>doc.splitTextToSize(String(c==null?"":c),anchos[j]-2*pd)),h=Math.max(...L.map(l=>l.length))*lh+2*pd;
    if(y+h>284){doc.addPage();y=16;if(!cab)fila(head,true)}
    let x=x0;if(cab){doc.setFillColor(23,55,94);doc.rect(x0,y,anchos.reduce((a,b)=>a+b,0),h,"F")}else if(i%2){doc.setFillColor(244,246,249);doc.rect(x0,y,anchos.reduce((a,b)=>a+b,0),h,"F")}
    L.forEach((l,j)=>{const c=cab?[255,255,255]:(colorDe&&colorDe(j,cel[j]))||[30,30,30];doc.setTextColor(c[0],c[1],c[2]);doc.text(l,x+pd,y+pd+3);x+=anchos[j]});
    doc.setTextColor(0,0,0);y+=h};
  fila(head,true);filas.forEach((f,i)=>fila(f,false,i));return y+4}
async function ordImgJpeg(src){const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src});
  const c=document.createElement("canvas"),sc=Math.min(1,480/Math.max(img.width,img.height));c.width=img.width*sc;c.height=img.height*sc;c.getContext("2d").drawImage(img,0,0,c.width,c.height);return c.toDataURL("image/jpeg",.75)}
/* v289: el informe PDF con el formato del Check list de cumplimiento (clPdf en checklist.js) */
async function ordPdf(){
  const f=ORD.iFecha||today(),Dd=ordDatosDia(f),uno=ORD.iCampo?ordSalaDe(ORD.iCampo):null;
  const d=await ordPdfDoc(window.jspdf.jsPDF,f,Dd,{uno,logo:MARCA,foto:ordFotoApp,pie:ordPieApp()});
  await compartirBlob(d.output("blob"),`Informe_Ordena_${uno?ordNomArch(uno.nombre):"Consolidado"}_${f}.pdf`,"Informe PDF listo.")}
/* v300: dibuja el informe diario (una sala o todas); lo usa también el correo (informes/ordena-pdf.mjs). op: { uno, logo, foto, pie } */
async function ordPdfDoc(jsPDF,f,Dd,op){op=op||{};const uno=op.uno||null,d=new jsPDF({unit:"mm",format:"a4"}),L=15,W=180;let y=10;
  const nueva=()=>{d.addPage();y=15},chk=h=>{if(y+h>282)nueva()};
  const AZ=[44,76,164],COL={C:[30,110,50],P:[150,110,20],N:[170,40,40],NA:[110,110,110]},FILL={C:[226,240,224],P:[244,236,206],N:[246,222,222],NA:[236,238,240]};
  const titulo=t=>{chk(14);d.setFont("helvetica","bold");d.setFontSize(12);d.setTextColor(...AZ);d.text(t,L,y);d.setTextColor(0);y+=6.5};
  const chip=(t,k,x,w,yy)=>{d.setFillColor(...(FILL[k]||[245,245,245]));d.roundedRect(x+1,yy-3.6,w-2,5,1.2,1.2,"F");d.setFont("helvetica","bold");d.setFontSize(7.8);d.setTextColor(...(COL[k]||[130,130,130]));d.text(t,x+w/2,yy,{align:"center"});d.setTextColor(0);d.setFont("helvetica","normal")};
  const est=c=>c==="ok"?["Completo","C"]:c==="warn"?["Incompleto","P"]:c==="bad"?["No se hizo","N"]:["Pendiente","NA"];
  const res=it=>!it?["–",""]:it.estado==="C"?["Cumple","C"]:it.estado==="NC"?["No cumple","N"]:["N/A","NA"];
  /* encabezado */
  try{if(op.logo)d.addImage(op.logo,op.logoTipo||"PNG",L,y,22.5,20.3)}catch(e){}
  d.setFont("helvetica","bold");d.setFontSize(15);d.setTextColor(...AZ);d.text("Check list de ordeña · Informe diario",L+28,y+9);
  d.setFont("helvetica","normal");d.setFontSize(10);d.setTextColor(90);d.text(`${uno?"Sala "+uno.nombre:"Consolidado de las salas"} · ${osDiaTxt(f)} de ${f.slice(0,4)}`,L+28,y+15);d.setTextColor(0);y+=27;
  d.setFontSize(9.5);
  if(uno&&Dd[0]){const R=Dd[0].regs,adm=(R.AM&&R.AM.administrador)||(R.PM&&R.PM.administrador)||uno.administrador||"-";
    d.text(`Administrador del campo: ${adm}`,L,y);y+=5;
    const quien=(t,S)=>{const p=R[t]&&R[t].partes&&R[t].partes[S];return p?`${p.completadoPor||"-"}${p.horaRegistro?" ("+p.horaRegistro+")":""}`:"no se hizo"};
    d.setFontSize(8.8);d.setTextColor(70);
    d.text(`AM antes: ${quien("AM","A")} · AM después: ${quien("AM","B")}`,L,y);y+=4.5;d.text(`PM antes: ${quien("PM","A")} · PM después: ${quien("PM","B")}`,L,y);y+=7;d.setTextColor(0)}
  else{d.text(`${Dd.length} ${Dd.length===1?"sala":"salas"}`,L,y);y+=7}
  /* recuadro de cumplimiento */
  const hall=Dd.flatMap(x=>x.hall),okN=Dd.reduce((a,x)=>a+x.slots.filter(s=>s.cls==="ok").length,0),its={};Dd.forEach(x=>["AM","PM"].forEach(t=>x.regs[t]&&Object.entries(x.regs[t].items).forEach(([k,v])=>{its[x.s.id+t+k]=v})));
  const pct=ordCumpl(its),abiertos=hall.filter(h=>!(h.r.seguimiento&&h.r.seguimiento[h.k])).length;
  chk(30);d.setFillColor(242,245,248);d.roundedRect(L,y-2,W,25,2,2,"F");
  d.setFontSize(8.5);d.setTextColor(90);d.text("Cumplimiento del día",L+4,y+3);d.setFont("helvetica","bold");d.setFontSize(22);d.setTextColor(...AZ);d.text(ordPct(pct),L+4,y+13);d.setFont("helvetica","normal");
  [["Controles completos",`${okN} de ${Dd.length*4}`,[44,76,164]],["Hallazgos",String(hall.length),hall.length?COL.N:[90,90,90]],["Abiertos",String(abiertos),abiertos?COL.P:[90,90,90]]].forEach(([t,n,c],i)=>{const x=L+62+i*39;
    d.setFillColor(255);d.roundedRect(x,y,37,19,1.5,1.5,"F");d.setFont("helvetica","bold");d.setFontSize(15);d.setTextColor(...c);d.text(n,x+18.5,y+9,{align:"center"});d.setFont("helvetica","normal");d.setFontSize(7.5);d.setTextColor(70);d.text(t,x+18.5,y+15,{align:"center"})});
  d.setTextColor(0);y+=30;
  /* 1. resumen */
  titulo("Resumen");const cR=[44,27,27,27,27,28];
  const fila=(cells,bold,fill)=>{chk(7);let x=L;if(fill){d.setFillColor(...fill);d.rect(L,y-4.2,W,6.5,"F")}d.setFontSize(8.5);d.setFont("helvetica",bold?"bold":"normal");
    cells.forEach((c,i)=>{if(c&&typeof c==="object")chip(c[0],c[1],x,cR[i],y);else{d.setFont("helvetica",bold||i===0?"bold":"normal");d.text(String(c),i===0?x+1.5:x+cR[i]/2,y,i===0?{}:{align:"center"})}x+=cR[i]});
    d.setDrawColor(225);d.line(L,y+2.3,L+W,y+2.3);d.setDrawColor(0);y+=6.5};
  fila(["Sala","AM antes","AM después","PM antes","PM después","Cumplimiento"],true,[228,234,248]);
  Dd.forEach(x=>fila([x.s.nombre,...x.slots.map(s=>est(s.cls)),ordPct(x.pct)],false,null));
  y+=5;
  /* 2. check list completo (una sala) */
  if(uno&&Dd[0]){const R=Dd[0].regs,RR={items:Object.assign({},(R.AM||{}).items,(R.PM||{}).items)};
    const LS=ORD_SECC.map(g=>({g,K:ordSecF(g.k,f,RR)})),nP=LS.reduce((a,x)=>a+x.K.length,0);
    titulo(`Check list (${nP} puntos)`);
    const cols=[{t:"N°",w:11},{t:"Punto revisado",w:113},{t:"AM",w:28,c:1},{t:"PM",w:28,c:1}];
    const thead=()=>{chk(8);d.setFillColor(228,234,248);d.rect(L,y-4.5,W,6.5,"F");d.setFont("helvetica","bold");d.setFontSize(8.5);let x=L;cols.forEach(c=>{if(c.c)d.text(c.t,x+c.w/2,y,{align:"center"});else d.text(c.t,x+1.5,y);x+=c.w});d.setFont("helvetica","normal");y+=4};
    for(const {g,K} of LS){if(!K.length)continue;
      chk(28);d.setFont("helvetica","bold");d.setFontSize(10);d.setFillColor(242,245,248); /* la franja no queda sola al pie */d.rect(L,y,W,6.5,"F");d.text(ORD_PARTE[g.k]+" · "+g.t.replace(/^[AB]\.\s*/,""),L+2,y+4.6);y+=10.5;thead();
      K.forEach((k,i)=>{const a=R.AM&&R.AM.items[k],b=R.PM&&R.PM.items[k];
        d.setFontSize(8.3);const tl=d.splitTextToSize(ordTxt(k),cols[1].w-3);
        const extra=[];[["AM",a],["PM",b]].forEach(([t,it])=>{if(!it)return;const m=ordMedCorto(it.medida)?ordMedTxt(it.medida):"";if(it.obs)extra.push(`${t}: ${it.obs}`);if(m)extra.push(`${t}: ${m}`);if(ordTiraTxt(it.tira))extra.push(`${t}: ${ordTiraTxt(it.tira)}`)}); /* v302: tira */
        const ol=extra.length?d.splitTextToSize(extra.join(" · "),cols[1].w-3):[];
        const h=Math.max(6,tl.length*3.6+ol.length*3.3+2.4);if(y+h>282){nueva();thead()}
        d.setDrawColor(225);d.line(L,y+h,L+W,y+h);d.setDrawColor(0);
        let x=L;d.setFont("helvetica","normal");d.setFontSize(8);d.setTextColor(31,78,121);d.text(k[0]+(i+1),x+1.5,y+3.8);d.setTextColor(0);x+=cols[0].w;
        d.setFontSize(8.3);d.text(tl,x+1.5,y+3.8,{lineHeightFactor:1.25});
        if(ol.length){d.setFont("helvetica","italic");d.setFontSize(7.6);d.setTextColor(100);d.text(ol,x+1.5,y+3.8+tl.length*3.6,{lineHeightFactor:1.2});d.setTextColor(0);d.setFont("helvetica","normal")}
        x+=cols[1].w;[a,b].forEach(it=>{const [t,c]=res(it);if(c)chip(t,c,x,cols[2].w,y+3.8);else{d.setTextColor(150);d.text("–",x+cols[2].w/2,y+3.8,{align:"center"});d.setTextColor(0)}x+=cols[2].w});
        y+=h+1.2});
      y+=4}}
  /* 3. hallazgos */
  titulo(`Hallazgos del día (${hall.length})`);d.setFontSize(9.5);
  if(!hall.length){d.setTextColor(90);d.text("Sin hallazgos en esta fecha.",L,y);d.setTextColor(0);y+=6}
  for(const h of hall){chk(36);const seg=h.r.seguimiento&&h.r.seguimiento[h.k];
    d.setDrawColor(225);d.roundedRect(L,y-1,W,33,1.5,1.5,"S");d.setDrawColor(0);
    try{if(h.it.foto&&op.foto)d.addImage(await op.foto(h.it.foto),"JPEG",L+2,y+1,38,28.5)}catch(e){}
    const x=L+44,w=W-46-30;d.setFont("helvetica","bold");d.setFontSize(9);const tl=d.splitTextToSize(ordTxt(h.k),w);d.text(tl.slice(0,3),x,y+4);
    d.setFont("helvetica","normal");d.setFontSize(8.3);d.setTextColor(90);d.text(`Sala ${h.r.sala} · ${h.r.turno} · ${ORD_PARTE[h.k[0]]} · ${(h.r.partes[h.k[0]]||{}).completadoPor||""}`,x,y+4+Math.min(3,tl.length)*3.8+1);
    d.setTextColor(...COL.N);d.text(d.splitTextToSize(h.it.obs||"",w).slice(0,3),x,y+4+Math.min(3,tl.length)*3.8+5.5);d.setTextColor(0);
    chip(seg?"Cerrado":"Abierto",seg?"C":"N",L+W-30,29,y+4.5);
    if(seg&&seg.nota){d.setFont("helvetica","italic");d.setFontSize(7.5);d.setTextColor(90);d.text(d.splitTextToSize("Solución: "+seg.nota,28),L+W-29,y+10);d.setTextColor(0);d.setFont("helvetica","normal")}
    y+=36}
  /* pie */
  const n=d.getNumberOfPages();
  for(let i=1;i<=n;i++){d.setPage(i);d.setFont("helvetica","normal");d.setFontSize(7.5);d.setTextColor(110);d.text(`Página ${i} de ${n}`,195,289,{align:"right"});if(op.pie)d.text(op.pie,L,289);d.setTextColor(0)}
  return d}
async function ordXlsx(nombre,regs,conso){
  const wb=XLSX.utils.book_new(),add=(aoa,n,w)=>{const ws=XLSX.utils.aoa_to_sheet(aoa);ws["!cols"]=w.map(x=>({wch:x}));XLSX.utils.book_append_sheet(wb,ws,n)};
  if(conso)add([["Sala","AM antes","AM después","PM antes","PM después","% Cumplimiento"],...conso.map(x=>[x.s.nombre,...x.slots.map(s=>s.txt),x.pct===null?"":x.pct/100])],conso.length===1?"Campo":"Consolidado",[16,16,16,16,16,14]);
  const res=[["Fecha","Turno","Sala","Parte","Responsable","Hora","Administrador","Respondidos","Cumple","No cumple","N/A"]],det=[["Fecha","Turno","Sala","Parte","N°","Ítem","Resultado","Observación","Responsable","Medición"]],hal=[["Fecha","Turno","Sala","Parte","Ítem","Observación","Estado","Solución","Cerrado por","Fecha cierre"]];
  for(const r of regs)for(const S of ["A","B"]){const p=r.partes[S];if(!p)continue;const KS=ordSecF(S,r.fecha,r),it=KS.map(k=>r.items[k]).filter(Boolean);
    res.push([fmtD(r.fecha),r.turno,r.sala,ORD_PARTE[S],p.completadoPor,p.horaRegistro,r.administrador,it.length,it.filter(x=>x.estado==="C").length,it.filter(x=>x.estado==="NC").length,it.filter(x=>x.estado==="NA").length]);
    KS.forEach(k=>{const x=r.items[k];det.push([fmtD(r.fecha),r.turno,r.sala,ORD_PARTE[S],ordNro(k,KS),ordTxt(k),x?ORD_EST[x.estado]:"Sin respuesta",x&&x.obs||"",p.completadoPor,x&&x.tira?ordTiraTxt(x.tira):x&&x.medida?ordMedTxt(x.medida):""]);
      if(x&&x.estado==="NC"){const sg=r.seguimiento[k];hal.push([fmtD(r.fecha),r.turno,r.sala,ORD_PARTE[S],ordTxt(k),x.obs,sg?"Cerrado":"Abierto",sg&&sg.nota||"",sg&&sg.por||"",sg?fmtD(sg.en):""])}})}
  add(res,"Resumen",[11,6,14,18,20,7,24,11,8,10,6]);add(det,"Detalle",[11,6,14,18,4,70,13,40,20,44]);add(hal,"Hallazgos",[11,6,14,18,60,40,9,40,20,12]);
  await compartirBlob(new Blob([XLSX.write(wb,{type:"array",bookType:"xlsx"})],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),nombre,"Excel listo.")}
/* Salas y QR */
let ORD_QRP=null;
function ordQrLib(){return ORD_QRP||(ORD_QRP=new Promise((res,rej)=>{if(window.qrcode)return res();const s=document.createElement("script");s.src="lib/qrcode-generator-1.4.4/qrcode.js";s.onload=()=>res();s.onerror=()=>{ORD_QRP=null;rej(new Error("qr"))};document.head.appendChild(s)}))}
async function ordQrSvg(t){await ordQrLib();const q=qrcode(0,"M");q.addData(t);q.make();return q.createSvgTag({cellSize:8,margin:2,scalable:true})}
const ordQrUrl=s=>ORD_APP+"?k="+encodeURIComponent(s.clave);
function ordSalasHTML(){const act=ordSalas().filter(s=>s.activa!==false);
  return `<div class="info odn-aperm">Quién ve Ordeña, y qué salas, se define en ${esAdmin()?`<button class="lnk" data-a="admPerm">Administración › Permisos</button>`:"Administración › Permisos"}.</div><p class="note">${act.length} salas activas. Cada QR abre el check list de su sala en Puduhue Terreno, sin cuenta. Para reemplazar un QR perdido, ábrelo con «Ver QR».</p>
    <div class="btns"><button class="btn" data-a="odnQrTodos">PDF con todos los QR</button></div>
    <div class="list odn-sl">${act.map(s=>`<div class="odn-sr"><span class="w"><b>${esc(s.nombre)}</b><small>${s.desde?"QR vigente desde el "+fmtD(s.desde):"QR vigente"}</small><small class="odn-sadm">Administrador: ${s.administrador?`<b>${esc(s.administrador)}</b>`:"el del último check list"}</small></span><span class="odn-srb"><button class="btn" data-a="odnSAdm" data-s="${esc(s.id)}">Administrador</button><button class="btn" data-a="odnQr" data-s="${esc(s.id)}">Ver QR</button></span></div>`).join("")}</div>
    ${ordAvisosLineaHTML()}
    ${atPanelHTML()}
    <section class="card odn-add"><div class="f"><label for="odnSNombre">Agregar sala de ordeña</label><input id="odnSNombre" placeholder="Nombre de la sala" maxlength="40"></div><button class="btn pri" data-a="odnSalaAdd">Agregar</button></section>`}
/* v272: administrador del campo de la sala (sale solo en el check list del teléfono) */
function ordSalaAdmHoja(s){if(!s)return;const m=ordHoja(`Administrador · Sala ${s.nombre}`,`<div class="f"><label for="odnSAdmN">Administrador del campo</label><input id="odnSAdmN" maxlength="80" value="${esc(s.administrador||"")}" placeholder="Nombre y apellido"></div>
    <p class="note">Sale solo en el check list de la sala; quien lo llena lo puede cambiar. Si lo dejas vacío, sale el del último check list.</p><div class="btns"><button class="btn pri" data-a="odnSAdmG" data-s="${esc(s.id)}">Guardar</button></div>`);
  setTimeout(()=>{const i=m.querySelector("#odnSAdmN");if(i)i.focus()},80)}
async function ordSalaAdmGuardar(id){const i=document.getElementById("odnSAdmN"),v=String(i&&i.value||"").trim();
  try{ORD.salas=(await ordApi("/api/admin/salas",{method:"POST",body:JSON.stringify({accion:"administrador",salaId:id,administrador:v})})).salas;ordGuardarCache();ordCerrarHoja();toast(v?"Administrador guardado.":"Sin administrador fijo: saldrá el del último check list.");render()}
  catch(e){toast("No se pudo guardar: "+((e&&e.message)||"error"),5000)}}
/* v272: a quiénes se avisa cada «No cumple» (lista del servidor de Terreno; la cambia el administrador en Permisos) */
async function ordAvisosCargar(){if(ORD.avisos||ORD._avc||!(typeof esAdmin==="function"&&esAdmin())||navigator.onLine===false)return;ORD._avc=1;
  try{const r=await srvFetch("/ord/avisos");const j=await r.json();if(r.ok){ORD.avisos=j.correos||[];ORD.avEq=j.equipos||null;ORD.avLog=j.ultimos||null;ORD.gen=j.gen||null;ORD.tira=j.tira||null}else ORD.avisosErr=j.error||"No se pudo traer la lista de avisos."} /* v299: equipos, últimos avisos e informe de generadores (servidor v243.12) */
  catch(e){ORD.avisosErr="No se pudo traer la lista de avisos."}finally{ORD._avc=0;if(view==="perm"||view==="ord")render();const h=document.querySelector(".permsheet [data-c]");if(h&&view==="perm")permHoja(h.dataset.c)}}
async function ordAvisosGuardar(correo,si){ /* v281: la lista se guarda entera: se vuelve a leer justo antes */
  ORD._avg=1;
  try{const r0=await srvFetch("/ord/avisos");const j0=await r0.json();if(!r0.ok)throw j0;ORD.avisos=j0.correos||[]}
  catch(e){ORD._avg=0;toast("No se pudo leer la lista de avisos, así que no se guardó el cambio: "+((e&&(e.error||e.message))||"error"),5000);return}
  const L=new Set(ORD.avisos||[]);if(si)L.add(correo);else L.delete(correo);ORD._avg=1;
  try{const r=await srvFetch("/ord/avisos",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({correos:[...L]})});const j=await r.json();if(!r.ok)throw j;ORD.avisos=j.correos||[];if(j.equipos)ORD.avEq=j.equipos;toast(si?"Recibirá una notificación por cada «No cumple».":"Ya no recibirá los avisos de «No cumple».")}
  catch(e){toast("No se pudo guardar: "+((e&&e.error)||"error"),5000)}finally{ORD._avg=0;const h=document.querySelector(".permsheet [data-c]");if(h)permHoja(h.dataset.c);else render()}}
function ordAvisosLineaHTML(){if(!(typeof esAdmin==="function"&&esAdmin()))return "";if(!ORD.avisos){ordAvisosCargar();return ""}
  const eq=c=>{const s=ordEqCorto(c,ORD.avEq);return s?` <small>(${esc(s)})</small>`:""},u=(ORD.avLog||[])[0];
  return `<div class="info odn-avl">Avisos de «No cumple»: ${ORD.avisos.length?`<b>${ORD.avisos.map(c=>esc(ordNomCorreo(c))+eq(c)).join(", ")}</b>`:"nadie todavía"}. Se elige en <button class="lnk" data-a="admPerm">Administración › Permisos</button> (Ordeña). Necesita la app con las notificaciones activadas.${u?` ${esc(ordUltAvisoTxt(u))}`:""}</div>`}
/* v299: nombre de un correo (lista de acceso de Ordeña o colaboradores) y si tiene las notificaciones activas */
function ordNomCorreo(c){const p=(ORD.personas||[]).find(x=>x.correo===c);if(p&&p.nombre)return p.nombre;
  try{const k=(typeof colabs==="function"?colabs():[]).find(x=>x&&String(x.correo||"").toLowerCase().split(/[,;\s]+/).includes(c));if(k&&k.nombre)return k.nombre}catch(e){}return String(c||"").split("@")[0]}
function ordEqCorto(c,E){if(!E||!(c in E))return "";const n=+E[c]||0;return n?`notificaciones activas en ${n===1?"1 equipo":n+" equipos"}`:"sin notificaciones activas"}
function ordEqLargo(c,E){if(!E||!(c in E))return "";const n=+E[c]||0;
  return n?`Tiene las notificaciones activas en ${n===1?"1 equipo":n+" equipos"}.`:"No tiene las notificaciones activas: no le llega ningún aviso. Tiene que activarlas en su teléfono, en Cuenta › Notificaciones."}
function ordHoraCorta(iso){const d=new Date(iso);if(isNaN(d))return "";return `${ordP2(d.getDate())}-${ordP2(d.getMonth()+1)} a las ${ordP2(d.getHours())}:${ordP2(d.getMinutes())}`}
function ordUltAvisoTxt(u){const n=+u.enviadas||0;
  return `Último aviso: ${ordHoraCorta(u.hora)}, ${u.sala||"sala"} ${u.turno||""}; ${n?`llegó a ${n===1?"1 equipo":n+" equipos"}`:u.para?"no llegó: nadie de la lista tenía las notificaciones activas":"no había nadie en la lista"}.`}
async function ordVerQR(s){if(!s)return;const m=ordHoja(`QR · Sala ${s.nombre}`,`<div class="odn-qr"><div class="odn-qri" id="odnQrImg"><span class="note">Generando…</span></div><b>Sala ${esc(s.nombre)}</b><span class="note">${s.desde?"Vigente desde el "+fmtD(s.desde)+". ":""}Al escanearlo se abre el check list de esta sala.</span><div class="btns"><button class="btn pri" data-a="odnQrImp" data-s="${esc(s.id)}">PDF para imprimir</button></div>
    ${ordAdmin()?`<div class="odn-qrrep"><span class="note">¿Se perdió el QR o lo tiene alguien que no debería? Al reemplazarlo, el anterior deja de funcionar.</span><button class="btn odn-dang" data-a="odnQrRep" data-s="${esc(s.id)}">Reemplazar QR</button></div>`:""}</div>`);
  try{m.querySelector("#odnQrImg").innerHTML=await ordQrSvg(ordQrUrl(s))}catch(e){m.querySelector("#odnQrImg").innerHTML=`<p class="note">No se pudo generar el QR.</p>`}}
/* v270: los QR en PDF (una hoja por sala), igual en cualquier teléfono o computador; antes se imprimía la página (en el iPhone, la app
   instalada en la pantalla de inicio no imprime, y en el computador salía con fondo gris y el QR chico) */
async function ordQrPdf(L){if(!L.length)return;
  try{await ordQrLib()}catch(e){toast("No se pudo preparar el QR. Revisa la conexión e intenta de nuevo.");return}
  const doc=new window.jspdf.jsPDF({unit:"mm",format:"a4"});
  L.forEach((s,i)=>{if(i)doc.addPage();
    try{if(typeof LOGO!=="undefined"){const ip=doc.getImageProperties(LOGO),lh=15,lw=lh*ip.width/ip.height;doc.addImage(LOGO,"JPEG",105-lw/2,16,lw,lh,"logo")}}catch(e){}
    doc.setTextColor(23,55,94);doc.setFont("helvetica","bold");doc.setFontSize(17);doc.text("Check list de ordeña",105,44,{align:"center"});
    let fs=34;doc.setFontSize(fs);const nom="Sala "+s.nombre;while(doc.getTextWidth(nom)>176&&fs>20){fs-=2;doc.setFontSize(fs)}
    doc.setTextColor(17,17,17);doc.text(nom,105,60,{align:"center"});
    const q=qrcode(0,"M");q.addData(ordQrUrl(s));q.make();const n=q.getModuleCount(),tam=130,mm=tam/(n+8),x0=105-tam/2,y0=70;
    doc.setDrawColor(200,205,212);doc.setLineWidth(.4);doc.roundedRect(x0-3,y0-3,tam+6,tam+6,4,4,"S");doc.setFillColor(0,0,0);
    for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))doc.rect(x0+(c+4)*mm,y0+(r+4)*mm,mm+.03,mm+.03,"F");
    doc.setFont("helvetica","bold");doc.setFontSize(16);doc.setTextColor(17,17,17);doc.text("Escanea este código con la cámara del teléfono",105,y0+tam+16,{align:"center"});
    doc.setFont("helvetica","normal");doc.setFontSize(12.5);doc.setTextColor(60,66,74);
    doc.text("Completa el check list en cada turno: AM y PM, antes y después de ordeñar.",105,y0+tam+25,{align:"center"});
    doc.text("No necesitas cuenta de Puduhue.",105,y0+tam+32,{align:"center"});
    doc.setFontSize(9);doc.setTextColor(120,126,134);
    doc.text(`Puduhue Terreno · QR vigente desde el ${fmtD(s.desde||today())}. Si se pierde o se daña, pide uno nuevo a la administración.`,105,284,{align:"center"})});
  await compartirBlob(doc.output("blob"),L.length===1?`QR_Ordena_${ordNomArch(L[0].nombre)}.pdf`:"QR_Ordena_todas_las_salas.pdf",L.length===1?"PDF del QR listo para imprimir.":`PDF con los ${L.length} QR listo para imprimir.`)}
async function ordQrReemplazar(s){if(!s)return;
  if(!(await ask(`¿Reemplazar el QR de la sala ${s.nombre}?`,"El QR actual deja de funcionar de inmediato. Los teléfonos que lo usaban tendrán que escanear el nuevo. Después imprime el nuevo y retira el anterior de la sala.","Sí, reemplazar",true)))return;
  try{ORD.salas=(await ordApi("/api/admin/salas",{method:"POST",body:JSON.stringify({accion:"reemplazar",salaId:s.id})})).salas;ordGuardarCache();toast("QR reemplazado. Imprime el nuevo.");render();ordVerQR(ordSalaDe(s.id))}
  catch(e){toast("No se pudo reemplazar: "+((e&&e.message)||"error"),5000)}}
async function ordSalaAgregar(){const i=document.getElementById("odnSNombre"),n=String(i&&i.value||"").trim();if(!n){toast("Escribe el nombre de la sala.");if(i)i.focus();return}
  try{ORD.salas=(await ordApi("/api/admin/salas",{method:"POST",body:JSON.stringify({accion:"agregar",nombre:n})})).salas;ordGuardarCache();toast(`Sala ${n} agregada.`);render();ordVerQR(ordSalas().find(s=>s.nombre===n)||ordSalas()[ordSalas().length-1])}
  catch(e){toast((e&&e.message)||"No se pudo agregar.",5000)}}
/* v270: quién ve Ordeña se define en Administración › Permisos (la misma lista del servidor de Lechería, /api/admin/personas) */
const ORD_ROL_C={admin:"Admin.",sup:"Superv.",enc:"Encarg."};
function ordPersCargar(){if(ORD.personas||ORD._pc||!ordAdmin()||navigator.onLine===false)return;ORD._pc=1;ORD.persErr="";
  ordApi("/api/admin/personas").then(j=>{ORD.personas=j.personas||[]}).catch(e=>{ORD.persErr=(e&&e.message)||"No se pudo traer la lista de Ordeña."})
    .finally(()=>{ORD._pc=0;if(view==="perm"){render();const h=document.querySelector(".permsheet [data-c]");if(h)permHoja(h.dataset.c)}})}
const ordCorreosDe=c=>{try{const col=colabs().find(x=>correosDe(x).includes(c));if(col)return correosDe(col)}catch(e){}return [c]};
function ordPersDe(c){const cs=ordCorreosDe(permNorm(c));return (ORD.personas||[]).find(p=>cs.includes(permNorm(p.correo)))||null}
/* celda de la tabla de Permisos */
function ordPermCelda(c){if(!ordAdmin())return "";
  if(!ORD.personas)return `<span class="permc pnone" role="cell" aria-label="Ordeña: cargando">…</span>`;
  const p=ordPersDe(c),r=p&&p.rol;if(!r)return `<span class="permc pnone" role="cell" aria-label="Ordeña: no la ve">–</span>`;
  return `<span class="permc ${r==="enc"?"pver":"pagregar"}" role="cell" aria-label="Ordeña: ${esc(ORD_ROL[r].toLowerCase())}${r==="enc"?`, ${(p.salas||[]).length} ${(p.salas||[]).length===1?"sala":"salas"}`:""}"><span class="pcl">${esc(ORD_ROL[r])}</span><span class="pcc" aria-hidden="true">${esc(ORD_ROL_C[r])}</span></span>`}
/* bloque «Ordeña» en la hoja de la persona */
function ordPermHojaHTML(c){if(!ordAdmin())return "";
  if(!ORD.personas){ordPersCargar();return `<div class="f permmod permord"><label>Ordeña</label><p class="note">${ORD.persErr?esc(ORD.persErr):"Trayendo la lista de Ordeña…"}</p></div>`}
  const p=ordPersDe(c),r=p?p.rol:"no",cs=ordCorreosDe(permNorm(c)),okC=cs.some(x=>/@puduhue\.cl$/i.test(x)),yo=cs.includes(meCorreo())&&r==="admin";
  if(!okC)return `<div class="f permmod permord"><label>Ordeña</label><p class="note">Para ver Ordeña necesita un correo @puduhue.cl.</p></div>`;
  const op=[["no","No ve","NA"],["enc","Encargado de campo","P"],["sup","Supervisor","C"],["admin","Administrador","C"]]; /* «No ve» en gris: es lo de casi todos */
  const desc={no:"No le aparece Ordeña.",enc:"Ve solo las salas que marques.",sup:"Ve todas las salas.",admin:"Todo, además las salas y sus QR."}[r];
  const salas=r==="enc"?`<div class="odn-chk permsalas" role="group" aria-label="Salas que ve">${ordSalas().filter(s=>s.activa!==false).map(s=>`<label><input type="checkbox" data-a="permOrdSala" data-c="${esc(c)}" data-s="${esc(s.id)}" ${(p.salas||[]).includes(s.id)?"checked":""} ${ORD._guardando?"disabled":""}> ${esc(s.nombre)}</label>`).join("")}</div>${(p.salas||[]).length?"":`<p class="note permord-falta">Marca al menos una sala: sin salas no ve ningún check list.</p>`}`:"";
  return `<div class="f permmod permord"><label>Ordeña</label><div class="seg permord2" role="group" aria-label="Ordeña">${op.map(([k,t,e])=>`<button data-a="permOrd" data-c="${esc(c)}" data-v="${k}" data-e="${e}" aria-pressed="${r===k}" ${(yo&&k!=="admin")||ORD._guardando?"disabled":""}>${t}</button>`).join("")}</div>
    <p class="note">${desc}${yo?" No puedes quitarte a ti mismo el nivel de administrador.":""}${r!=="no"&&!yo?" Le aparece la próxima vez que abra la app.":""}</p>${salas}${r!=="no"?`<label class="permaviso"><input type="checkbox" data-a="permOrdCierra" data-c="${esc(c)}" ${p.cierra?"checked":""} ${ORD._guardando?"disabled":""}> Cierra hallazgos: registra la solución, con foto</label>`+ordAvisoCasillaHTML(p.correo):""}</div>`}
/* v272: «Recibe los avisos de No cumple» (solo el administrador de la app; se guarda en el servidor de Terreno) */
function ordAvisoCasillaHTML(correo){if(!(typeof esAdmin==="function"&&esAdmin()))return "";if(!ORD.avisos){ordAvisosCargar();return ORD.avisosErr?`<p class="note">${esc(ORD.avisosErr)}</p>`:""}
  const st=ORD.avisos.includes(correo)?ordEqLargo(correo,ORD.avEq):""; /* v299 */
  return `<label class="permaviso"><input type="checkbox" data-a="permOrdAviso" data-c="${esc(correo)}" ${ORD.avisos.includes(correo)?"checked":""} ${ORD._avg?"disabled":""}> Recibe una notificación por cada «No cumple» (sala, turno, quién y por qué)</label>${st?`<p class="note odn-eq${/^No /.test(st)?" odn-eq-no":""}">${esc(st)}</p>`:""}`}
async function ordPermGuardar(c,rol,salas,cierra){
  /* v281: la lista se guarda entera: se vuelve a leer justo antes, para no borrar lo que otro equipo cambió; si no se puede, no se
     guarda. «Guardando» desde que empieza a leer. */
  ORD._guardando=1;
  try{const j=await ordApi("/api/admin/personas");if(j&&Array.isArray(j.personas))ORD.personas=j.personas;else throw{message:"respuesta sin lista"}}
  catch(e){ORD._guardando=0;toast("No se pudo leer la lista de Ordeña, así que no se guardó el cambio: "+((e&&e.message)||"error"),5000);return}
  const L=(ORD.personas||[]).slice(),p=ordPersDe(c),i=p?L.indexOf(p):-1,cs=ordCorreosDe(permNorm(c));
  const correo=(p&&p.correo)||cs.find(x=>/@puduhue\.cl$/i.test(x));if(!correo){ORD._guardando=0;toast("Para ver Ordeña necesita un correo @puduhue.cl.");return}
  const per=permPersonas().find(x=>x.c===c),nombre=(p&&p.nombre)||(per&&per.n!==per.c&&per.n)||correo;
  if(rol==="no"){if(i<0){ORD._guardando=0;return}L.splice(i,1)}
  else{const ci=cierra===undefined?!!(p&&p.cierra):!!cierra; /* v273: «Cierra hallazgos» se conserva al cambiar el nivel */
    const np=Object.assign({nombre,correo,rol},rol==="enc"?{salas:salas||[]}:{},ci?{cierra:true}:{});if(i>=0)L[i]=np;else L.push(np)}
  ORD._guardando=1;const h=document.querySelector(".permsheet [data-c]");if(h)permHoja(c);
  try{ORD.personas=(await ordApi("/api/admin/personas",{method:"PUT",body:JSON.stringify({personas:L})})).personas;
    toast(rol==="no"?`${nombre} ya no ve Ordeña.`:i<0?`${nombre} ve Ordeña desde la próxima vez que abra la app.`:"Ordeña: cambio guardado.")}
  catch(e){toast("No se pudo guardar en Ordeña: "+((e&&e.message)||"error"),5000)}
  finally{ORD._guardando=0;if(view==="perm")render();if(document.querySelector(".permsheet"))permHoja(c)}}
/* ficha de «Datos de una persona» */
function ordFichaFilas(correos){try{if(!ORD.personas)return [];const p=(correos||[]).map(ordPersDe).find(Boolean);
  return [["Ordeña",p?ORD_ROL[p.rol]+(p.rol==="enc"?` (salas: ${(p.salas||[]).map(id=>(ordSalaDe(id)||{}).nombre||id).join(", ")||"ninguna"})`:""):"No ve"]]}catch(e){return []}}
async function ordDesbloquear(r,S){
  const V=await ordPedir("Habilitar corrección",`La parte «${ORD_PARTE[S]}» de la sala ${r.sala} (${fmtD(r.fecha)} ${r.turno}) queda abierta 24 horas para corregirla desde cualquier teléfono con el QR de la sala. La versión actual se guarda en el historial.`,"Habilitar",
    `<div class="f"><label for="odnfMot">Motivo de la corrección</label><textarea id="odnfMot" rows="2" data-obl="3" data-oblmsg="Escribe el motivo de la corrección." placeholder="Ej.: El ordeñador marcó por error «No cumple» en el ítem 3."></textarea></div>`);
  if(!V)return;const motivo=String(V.odnfMot||"").trim();if(!motivo)return;
  try{const j=await ordApi("/api/admin/desbloquear",{method:"POST",body:JSON.stringify({salaId:r.salaId,fecha:r.fecha,turno:r.turno,parte:S,motivo})});r.desbloqueo=r.desbloqueo||{};r.desbloqueo[S]=j.desbloqueo;toast("Corrección habilitada por 24 horas.");ordVerDetalle(r,S)}
  catch(e){toast((e&&e.message)||"No se pudo habilitar.",5000)}}
/* filtros (fechas y listas) */
document.addEventListener("change",e=>{if(view!=="ord"||ORD_SALA)return;const t=e.target,v=t.value;
  if(t.id==="odnFecha"){if(!v||v>today())return;ORD.fecha=v;ordAsegurar(v,v);render()}
  else if(t.id==="odnHSala"){ORD.hSala=v;render()}
  else if(t.id==="odnRSala"){ORD.rSala=v;render()}
  else if(t.id==="odnRDesde"||t.id==="odnRHasta"){if(!v)return;if(t.id==="odnRDesde")ORD.rDesde=v;else ORD.rHasta=v;ordAsegurar(ORD.rDesde<ORD.rHasta?ORD.rDesde:ORD.rHasta,ORD.rHasta);render()}
  else if(t.id==="odnRTurno"){ORD.rTurno=v;render()}
  else if(t.id==="odnIFecha"){if(!v)return;ORD.iFecha=v;ordAsegurar(v,v);render()}
  else if(t.id==="odnICampo"){ORD.iCampo=v;render()}
  else if(t.id==="odnGDesde"||t.id==="odnGHasta"){if(!v)return;if(t.id==="odnGDesde")ORD.gDesde=v;else ORD.gHasta=v;ordAsegurar(ORD.gDesde<ORD.gHasta?ORD.gDesde:ORD.gHasta,ORD.gHasta>ORD.gDesde?ORD.gHasta:ORD.gDesde);render()} /* v293 */
  else if(t.id==="odnGSala"){ORD.gSala=v;render()}});
/* acciones (onClickAccion pasa aquí «ord» y todo lo que empieza con «odn») */
async function ordClick(A,b){const d=b.dataset||{};
  if(A==="odnGenPrueba"){if(ORD._genp)return true;ORD._genp=1;render(); /* v299 */
    try{const r=await srvFetch("/ord/generadores",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});const j=await r.json();if(!r.ok)throw j;
      toast(j.enviadas?`Enviada a tus equipos: «${j.titulo}. ${j.texto}»`:"No te llegó: no tienes las notificaciones activas. Actívalas en Cuenta › Notificaciones.",7000)}
    catch(e){toast("No se pudo enviar la prueba: "+((e&&(e.error||e.message))||"error"),5000)}finally{ORD._genp=0;render()}return true}
  if(A==="odnGenPdf"||A==="odnGenXls"){try{await ordAsegurar(...ordGenRango());await (A==="odnGenPdf"?ordGenPdf():ordGenXls())}catch(e){console.error(e);toast(A==="odnGenPdf"?"No se pudo armar el PDF.":"No se pudo armar el Excel.")}return true} /* v293 */
  if(A==="ord"||A==="odnIr"){if(!ORD.entro){ORD.entro=1;if(ordCierraYo()&&ordNAb()>0){ORD.tab="hall";ORD.hEst="abierto";ORD.hSala=""}}go("ord");return true} /* v299: quien cierra hallazgos entra a los abiertos */
  if(A==="odnHallIr"){ORD.hSala="";ordAbrir("hall");return true} /* v299: desde «Para hoy» */
  if(/^odnT(Foto|Mano|ManoOk|Kit|Lin|Prueba|Aviso)$/.test(A)&&await atClick(A,b))return true; /* v302: tira de antibiótico */
  /* modo sala */
  if(A==="odnSEst"){if(!OS.d||osRO())return true;const k=d.k,it=OS.d.items[k]=OS.d.items[k]||{};it.estado=it.estado===d.v?undefined:d.v;
    if(!it.estado&&!it.obs&&!osNFotos(it,k))delete OS.d.items[k];osSucio();osItem(k);return true}
  if(A==="odnSTurno"){if(!OS.d||d.t===OS.d.turno)return true;await osGuardarBorrador();await osCargar(OS.d.fecha,d.t);return true}
  if(A==="odnSParte"){if(!OS.d||d.p===OS.d.parte)return true;OS.d.parte=d.p;await osGuardarBorrador();render();const p=document.getElementById("odsPartes");if(p)p.scrollIntoView({block:"start"});return true}
  if(A==="odnSGuardar"){await osGuardar();return true}
  /* v288: paso a paso */
  if(A==="odnSComenzar"){if(!OS.d)return true;if(osRO()){OS.paso="fin";render();window.scrollTo(0,0);return true}
    const P=OS.d.partes[OS.d.parte];
    if(!String(P.completadoPor||"").trim()){toast("Escribe tu nombre para comenzar.");const i=document.getElementById("odsQuien");if(i)i.focus();return true}
    if(!String(OS.d.administrador||"").trim()){toast("Escribe el nombre del administrador del campo.");const i=document.getElementById("odsAdmin");if(i)i.focus();return true}
    const K=osKeys(OS.d.parte),j=K.findIndex(k=>osFaltaTxt(k));OS.paso=j<0?"fin":j;render();window.scrollTo(0,0);return true}
  if(A==="odnSSig"){if(!OS.d||typeof OS.paso!=="number")return true;const K=osKeys(OS.d.parte),f=osFaltaTxt(osPasoK());
    if(f){toast(f);return true}
    OS.paso=OS.paso+1>=K.length?"fin":OS.paso+1;render();window.scrollTo(0,0);return true}
  if(A==="odnSAnt"){if(!OS.d)return true;const K=osKeys(OS.d.parte);OS.paso=OS.paso==="fin"?K.length-1:OS.paso>0?OS.paso-1:null;render();window.scrollTo(0,0);return true}
  if(A==="odnSIr"){if(!OS.d)return true;OS.paso=d.i==="fin"?"fin":d.i==="ini"?null:Math.max(0,+d.i||0);render();window.scrollTo(0,0);return true}
  if(A==="odnSSync"){osSync();return true}
  if(A==="odnSCuenta"){try{sessionStorage.setItem("odn-cuenta","1")}catch(e){}location.reload();return true}
  /* panel */
  if(A==="odnTab"){ORD.tab=d.t;window.scrollTo(0,0);render();return true}
  if(A==="odnRecargar"){ORD.err="";ORD.cargado=false;ORD.meses.clear();ORD.regs={};ordCargarInicio();render();return true}
  if(A==="odnDia"){const f=ordAdd(ORD.fecha||today(),+d.d);if(f>today())return true;ORD.fecha=f;ordAsegurar(f,f);render();return true}
  if(A==="odnIrHall"){ORD.tab="hall";ORD.hEst="abierto";render();return true}
  if(A==="odnVer"){const r=ordReg(d.s,d.f,d.t);if(r)ordVerDetalle(r,d.p);return true}
  if(A==="odnVerReg"){const r=ORD.regs[d.id];if(r)ordVerDetalle(r);return true}
  if(A==="odnVerH"){const h=(ORD._hall||[])[+d.i];if(h)ordVerDetalle(h.r,h.k[0]);return true}
  if(A==="odnVerHist"){const r=(ORD._hist||[])[+d.i];if(r)ordVerDetalle(r);return true}
  if(A==="odnDiaSala"){ordVerDia(d.s,d.f);return true}
  if(A==="odnHEst"){ORD.hEst=d.v;render();return true}
  if(A==="odnCerrarOk"){await ordCerrarOk(b);return true}
  if(A==="odnSolQuitar"){if(ORD._cie){if(ORD._cie.url)URL.revokeObjectURL(ORD._cie.url);ORD._cie.blob=null;ORD._cie.url=""}ordSolPintar();return true}
  if(A==="odnCerrarH"){const h=(ORD._hall||[])[+d.i];if(h)await ordCerrarH(h);return true}
  if(A==="odnDesb"){const r=ORD.regs[d.id];if(r){ordCerrarHoja();await ordDesbloquear(r,d.p)}return true}
  if(A==="odnZoom"){ordZoom(b.src,d.cap);return true}
  if(A==="odnInfDia"){ORD.iFecha=d.f;ORD.iCampo=d.s;try{await ordPdf()}catch(e){console.error(e);toast("No se pudo armar el PDF.")}return true} /* v287: informe del día de una sala (Hoy y la hoja del día) */
  if(A==="odnPdf"){try{await ordPdf()}catch(e){console.error(e);toast("No se pudo armar el PDF.")}return true}
  if(A==="odnXlsDia"){const f=ORD.iFecha||today(),uno=ORD.iCampo?ordSalaDe(ORD.iCampo):null;
    await ordXlsx(`Informe_Ordena_${uno?ordNomArch(uno.nombre):"Consolidado"}_${f}.xlsx`,["AM","PM"].flatMap(t=>ordInfSalas().map(s=>ordReg(s.id,f,t)).filter(Boolean)),ordDatosDia(f));return true}
  if(A==="odnXlsHist"){await ordXlsx(`Checklist_Ordena_${ORD.rDesde}_a_${ORD.rHasta}.xlsx`,ordRango(ORD.rDesde,ORD.rHasta,ORD.rSala,ORD.rTurno));return true}
  if(A==="odnQr"){ordVerQR(ordSalaDe(d.s));return true}
  if(A==="odnQrImp"){await ordQrPdf([ordSalaDe(d.s)].filter(Boolean));return true}
  if(A==="odnQrTodos"){await ordQrPdf(ordSalas().filter(s=>s.activa!==false));return true}
  if(A==="odnSAdm"){ordSalaAdmHoja(ordSalaDe(d.s));return true}
  if(A==="odnSAdmG"){await ordSalaAdmGuardar(d.s);return true}
  if(A==="odnQrRep"){await ordQrReemplazar(ordSalaDe(d.s));return true}
  if(A==="odnSalaAdd"){await ordSalaAgregar();return true}
  return false}
window.MODV=window.MODV||{};window.MODV["ordena"]="302";
window.MOD_ORDENA=true;

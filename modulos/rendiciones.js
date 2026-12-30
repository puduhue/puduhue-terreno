/* Puduhue Terreno: módulo Rendiciones (desde la v102 vive en este archivo, aparte de index.html).
   Se carga como script normal después del código general de index.html y antes del arranque (init()), así que
   comparte las mismas variables y funciones globales. El service worker lo guarda junto con index.html.
   Incluye: fondo por rendir (v94/v95), botón «Rendir» y tarjeta del documento (v96), lectura de boletas (v98) y el
   MÓDULO: Rendiciones completo (maestros, roles, avisos por correo v78, agenda v84, motor contable, pantallas,
   acciones, PDF y OneDrive). Ver el mapa en CLAUDE.md. */
/* ---------- v94: saldo del fondo por rendir (cuenta 110106) ----------
   - De Finnegans (Libro Mayor de la 110106 por organización) sale lo recibido y lo ya contabilizado; la app le resta lo
     enviado que todavía no se contabiliza. Así cada persona ve cuánto le queda por rendir.
   - «Mis rendiciones»: tarjeta «Tu fondo por rendir» con el saldo, lo que está en revisión, lo más antiguo sin rendir
     (lo rendido descuenta primero lo más antiguo que se entregó) y los movimientos.
   - Contabilidad: pantalla «Fondos por rendir» con todas las personas (orden por saldo, antigüedad o nombre), saldos
     antiguos marcados y aviso de lo que en Finnegans está sin persona (registrado a mano, por reclasificar).
   - Cada persona ve su tarjeta solo cuando Contabilidad lo activa (MAE.fondo.mostrar), después de reclasificar la 110106. */
const FD_K="actas-fondo",FD_TRAMITE=["enviada","revcont","aprobada"],FD_DIAS_A=30,FD_DIAS_R=60;
let FD={p:null,t:null,cargando:0,err:null,errT:null,intento:0},fdOrd="saldo",fdQ="",fdAlDia=false;
const fdConf=()=>(MAE&&MAE.fondo)||{};
const fdVisible=()=>!!fdConf().mostrar;
const FD_MES=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"],FD_MESL=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const fdF=(f,largo)=>{const s=String(f||"").slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return"";const [y,m,d]=s.split("-");return `${+d}${largo?" de ":" "}${(largo?FD_MESL:FD_MES)[+m-1]}${y!==today().slice(0,4)?(largo?" de ":" ")+y:""}`};
/* v187: día y mes, sin año, para la columna angosta de «Movimientos» (el año va en el título del mes); fdAnoOtro da el año solo si no es el actual */
const fdDM=f=>{const s=String(f||"").slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return"";const [,m,d]=s.split("-");return `${+d} ${FD_MES[+m-1]}`};
const fdAnoOtro=f=>{const y=String(f||"").slice(0,4);return /^\d{4}$/.test(y)&&y!==today().slice(0,4)?y:""};
const fdHora=h=>{if(!h)return"";const d=new Date(h);if(isNaN(d))return"";const f=new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10),hh=d.toLocaleTimeString("es-CL",{hour:"2-digit",minute:"2-digit",hour12:false});
  return (f===today()?"hoy":f===sumarDias(today(),-1)?"ayer":fdF(f))+" "+hh};
function fdCacheMio(){try{const x=JSON.parse(localStorage.getItem(FD_K)||"null");return x&&x.correo===meCorreo()?x:null}catch(e){return null}}
/* fuente de datos: el servidor de Puduhue consulta el Libro Mayor de la 110106 en Finnegans (solo lo de quien pide; todo, para Contabilidad) */
let FD_ESPERA=90000; /* v204: tiempo máximo de espera de la consulta (el servidor corta antes, a los 60 s por reporte) */
async function fdFuente(todos,forzar){if(todos)await fdPadron(false);return await workerFetch("/fondo"+(todos?"?todos=1"+(forzar?"&forzar=1":""):""),FD_ESPERA)} /* v171: forzar = sin la copia de 5 minutos del servidor (solo Contabilidad) */
/* lista de colaboradores para el servidor (correo → RUT → organización en Finnegans): así cada persona recibe solo lo suyo.
   La publica Contabilidad (o el administrador) al abrir «Fondos por rendir» o al activar el saldo para todos. */
let FD_PADRON_OK=0;
function fdPadronDatos(){return{mostrar:fdVisible(), /* v186: el servidor avisa los pagos solo si el saldo se muestra a cada persona */
  personas:colabs().filter(c=>c.rut&&c.activo!==false).map(c=>{const o=orgPorRut(c.rut);return{rut:c.rut,nombre:c.nombre,correos:correosDe(c),org:o?{codigo:o[0],nombre:o[1]}:null}}),contab:contabCorreos()}}
async function fdPadron(forzar){
  if(!esContab()||(!forzar&&Date.now()-FD_PADRON_OK<30*60e3))return;
  try{await rdMaePull()}catch(e){} /* v281: la última lista de colaboradores */
  const d=fdPadronDatos();if(d.personas.length<3)return;
  try{const r=await srvFetch("/fondo/padron",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(d)}); /* v141 (M-26) */if(r.ok)FD_PADRON_OK=Date.now();else console.warn("padrón",r.status)}
  catch(e){console.warn("padrón",e)}
}
/* clave de cada ficha: el RUT, o la organización cuando en Finnegans no es una persona de la lista */
const fdKey=p=>normRut(p&&p.rut)||("o:"+normTxt(p&&(p.org||p.nombre)||""));
async function fdTraer(todos,silencioso,forzar){
  if(FD.cargando)return;
  if(navigator.onLine===false){if(!silencioso)toast("Se necesita señal para consultar Finnegans.");return}
  FD.cargando=todos?2:1;if(todos)FD.errT=null;else FD.err=null;if(!silencioso)render();
  try{const j=await fdFuente(todos,forzar);
    const x={hora:j.hora||new Date().toISOString(),desde:j.desde||"",personas:Array.isArray(j.personas)?j.personas:[],sinPersona:num(j.sinPersona)||0,aviso:j.aviso||"",correo:meCorreo(),cuentas:Array.isArray(j.cuentas)?j.cuentas:[],sinPersonaPor:j.sinPersonaPor&&typeof j.sinPersonaPor==="object"?j.sinPersonaPor:null}; /* v171: también cuentas y sinPersonaPor */
    if(todos)FD.t=x;else{FD.p=x;try{localStorage.setItem(FD_K,JSON.stringify(x))}catch(e){}}}
  catch(e){const m=(e&&e.error)||"No se pudo consultar Finnegans.";if(todos)FD.errT=m;else FD.err=m}
  FD.cargando=0;render();
}
/* se trae sola al abrir «Mis rendiciones» (una vez por sesión, o si el dato tiene más de 15 minutos) */
function fdAuto(){
  if(!FD.p){const c=fdCacheMio();if(c)FD.p=c}
  const viejo=!FD.p||!Array.isArray(FD.p.cuentas)||Date.now()-new Date(FD.p.hora).getTime()>15*60e3; /* v171: la copia de antes de la v170 (sin cuentas) se vuelve a consultar */
  if(viejo&&!FD.cargando&&!FD.intento&&DB&&navigator.onLine!==false){FD.intento=1;setTimeout(()=>fdTraer(false,true),0)}
}
/* v133 (B-09): una rendición aprobada que ya se exportó a Excel, o cuyo asiento ya aparece en Finnegans (misma descripción),
   ya está en el saldo de Finnegans: no se descuenta otra vez como «en revisión» */
const fdYaEnFinnegans=(r,movs)=>{if(!r||r.estado!=="aprobada")return false;if(r.exportada)return true;
  const ds=normTxt((r.asiento&&r.asiento.desc)||rdDescAsiento(r));return !!ds&&(movs||[]).some(x=>num(x.m)<0&&normTxt(x.d)===ds)};
const fdRendDe=rut=>{const n=normRut(rut);return n?rendVals().filter(r=>!r.anulada&&normRut(r.persona&&r.persona.rut)===n):[]};
/* v187: reembolsos. Un pago (movimiento positivo de tipo «entrega») es un reembolso cuando, en su cuenta, la persona tenía saldo a
   favor y el pago no lo supera: no le entrega fondos, le paga lo que rindió. Se mira cuenta por cuenta, en orden de fecha (en una
   misma fecha, primero lo que descuenta, como en fdPago). Devuelve el conjunto de esos movimientos. */
function fdReemb(movs){
  const out=new Set(),run={};
  (movs||[]).filter(x=>x&&x.f).slice().sort((a,b)=>String(a.f).localeCompare(String(b.f))||(num(a.m)<0?0:1)-(num(b.m)<0?0:1)).forEach(x=>{
    const c=x.c||"",m=num(x.m)||0,antes=run[c]||0;run[c]=antes+m;
    if(m>0&&x.t==="entrega"&&!fdEsAsFondo(x)&&antes<-0.5&&m<=-antes+0.5)out.add(x)}); /* v296 */
  return out;
}
const fdTipoMov=(x,re)=>fdEsAsFondo(x)?"Fondo contabilizado":re?"Pago de reembolso": /* v188: es la orden de pago registrada en Finnegans, no la transferencia */(FD_TIPO[x.t]||FD_TIPO.otro);
/* v296: el asiento de un fondo pedido en la app (debe 110106, «FONDO POR RENDIR», asiento genérico): mientras el fondo no se paga no es
   plata entregada (no cuenta en la tarjeta), y nunca es el pago de un reembolso */
const fdN=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z0-9]/g,"");
const fdEsAsFondo=x=>!!x&&num(x.m)>0&&/^FONDOPORRENDIR/.test(fdN((x.x&&x.x.ds)||x.d||""))&&!/PAGO/.test(fdN([(x.x&&x.x.td)||"",(x.x&&x.x.doc)||"",x.ref||""].join(" ")));
function fdFondoPend(rut,movs){const P=(typeof sfTodos==="function"?sfTodos():[]).filter(f=>sfPorPagar(f)&&normRut(f.persona&&f.persona.rut)===normRut(rut)).map(sfMonto),out=new Set();
  for(const x of movs||[]){if(!P.length)break;if(!fdEsAsFondo(x))continue;const i=P.findIndex(m=>Math.abs(m-num(x.m))<1);if(i>=0){P.splice(i,1);out.add(x)}}return out}
function fdCalc(p){
  const m0=(p.movs||[]).filter(x=>x&&x.f),fp=fdFondoPend(p.rut,m0),movs=m0.filter(x=>!fp.has(x)).slice().sort((a,b)=>String(a.f).localeCompare(String(b.f))); /* v296 */
  const saldo=Math.round(movs.reduce((s,x)=>s+(num(x.m)||0),0));
  const R=fdRendDe(p.rut),tram=R.filter(r=>FD_TRAMITE.includes(r.estado)&&!fdYaEnFinnegans(r,movs)),borr=R.filter(r=>(r.estado==="borrador"||r.estado==="observada")&&docsDe(r).length);
  const enTram=tram.reduce((s,r)=>s+totalRend(r),0),enBorr=borr.reduce((s,r)=>s+totalRend(r),0),porRendir=saldo-enTram;
  /* antigüedad: lo rendido o devuelto descuenta primero lo más antiguo que se entregó */
  const cola=[];const usar=q=>{while(q>0.5&&cola.length){const c=cola[0],u=Math.min(q,c.r);c.r-=u;q-=u;if(c.r<=0.5)cola.shift()}};
  movs.forEach(x=>{const m=num(x.m)||0;if(m>0)cola.push({f:String(x.f).slice(0,10),r:m});else usar(-m)});usar(enTram);
  const viejo=porRendir>0.5&&cola.length?cola[0].f:"";
  const reemb=fdReemb(movs); /* v187 */
  const ent=movs.filter(x=>num(x.m)>0&&x.t!=="inicial"&&!reemb.has(x)).pop()||null; /* v187: un reembolso no es un fondo entregado */
  const ultRend=[...movs.filter(x=>x.t==="rendicion").map(x=>String(x.f).slice(0,10)),...R.filter(r=>r.enviada&&r.estado!=="borrador").map(r=>String(r.enviada).slice(0,10))].sort().pop()||"";
  /* días sin rendir: desde la última rendición (enviada en la app o contabilizada); si nunca rindió, desde que recibió el fondo.
     Con fondo fijo la plata siempre está afuera: lo que importa es cuánto lleva sin rendir. */
  const base=porRendir>0.5?(ultRend||viejo):"";
  const dias=base?Math.max(0,Math.round((new Date(today()+"T12:00:00Z")-new Date(base+"T12:00:00Z"))/864e5)):0;
  return{saldo,enTram,enBorr,porRendir,viejo,dias,ent,ultRend,tram,borr,movs,reemb,rut:p.rut}; /* v185: rut, para buscar sus rendiciones sin pago */
}
const fdNivel=c=>c.porRendir<=0.5?"":c.dias>=FD_DIAS_R?"rr":c.dias>=FD_DIAS_A?"aa":"";
const FD_TIPO={entrega:"Fondo entregado",rendicion:"Rendición contabilizada",devolucion:"Devolución",inicial:"Saldo inicial",ajuste:"Ajuste contable",otro:"Movimiento"};
/* ---------- v185: pago del reembolso ----------
   Modelo con reembolso: al contabilizar la rendición, el asiento descuenta del fondo; si la persona rindió más de lo que tenía, el
   saldo queda a su favor hasta que Contabilidad hace la orden de pago. Finnegans no dice qué pago es de qué rendición: se calcula
   con los movimientos de la persona (los pagos cubren primero lo más antiguo).
   - fdDeuda(k): del saldo a favor, cuánto está por pagar (ya contabilizado) y cuánto está todavía en revisión en la app.
   - fdPago(r): pago de una rendición contabilizada: {e:"pend",falta,total} · {e:"ok",f,ref,total} · {e:"fondo"} (se descontó del
     fondo, no hay reembolso) · null (sin datos de Finnegans, o el asiento todavía no aparece).
   Lo ve quien rinde (con «Mostrar a cada persona su saldo» activado) y Contabilidad. */
const fdP=v=>{v=num(v)||0;return v<-0.5?"−"+fmtP(-v):fmtP(v)}; /* montos del fondo: el signo va antes del peso («−$17.100», no «$-17.100») */
const fdDeuda=k=>{const favor=Math.max(0,-k.porRendir),pagar=Math.min(favor,Math.max(0,-k.saldo));return{favor,pagar,rev:Math.max(0,favor-pagar)}};
const fdFavorCorto=k=>{const d=fdDeuda(k);return d.pagar>0.5&&d.rev<=0.5?"por pagar":"a favor"};
const fdFavorTu=k=>{const d=fdDeuda(k);return d.pagar>0.5&&d.rev<=0.5?"te deben":"a tu favor"}; /* Inicio: corto, para que no se corte */
/* v283: la línea que explica el saldo a favor, bajo el número de la tarjeta (antes, «a tu favor: …» en letra chica) */
function fdFavorTxt(k){const d=fdDeuda(k),tu=k.tram&&k.tram.length>1?"tus rendiciones":"tu rendición";
  if(d.pagar>0.5&&d.rev<=0.5)return"Lo que rendiste ya está contabilizado. Falta el pago del reembolso.";
  if(d.pagar<=0.5)return `Gastaste más de lo que te entregaron. Se te paga cuando Contabilidad contabilice ${tu}.`;
  return `Falta el pago de ${fmtP(d.pagar)}, que ya está contabilizado. Los otros ${fmtP(d.rev)} se pagan cuando Contabilidad contabilice ${tu}.`}
function fdPersonaDe(rut){const n=normRut(rut);if(!n)return null;
  const de=D=>D&&Array.isArray(D.personas)?D.personas.find(x=>normRut(x.rut)===n)||null:null;
  const mio=colabsDeCuenta().some(c=>normRut(c.rut)===n);
  return (mio&&fdVisible()&&de(FD.p))||(esContab()&&de(FD.t))||null}
function fdPago(r){
  if(!r||r.anulada||r.estado!=="contabilizada")return null;
  const p=fdPersonaDe(r.persona&&r.persona.rut);if(!p)return null;
  const nt=s=>normTxt(s||"").replace(/\s+/g,""),as=nt(r.contab&&r.contab.asiento),ds=nt((r.asiento&&r.asiento.desc)||rdDescAsiento(r));
  const es=x=>num(x.m)<0&&((!!as&&nt(x.ref||(x.x&&x.x.doc))===as)||(!!ds&&nt((x.x&&x.x.ds)||x.d)===ds));
  const fp=fdFondoPend(p.rut,p.movs),todos=(p.movs||[]).filter(x=>x&&x.f&&!fp.has(x)),mios=todos.filter(es); /* v296 */if(!mios.length)return null;
  /* solo la cuenta del asiento: quien tiene además un fondo fijo no lo usa para pagar sus rendiciones */
  const cta=mios[0].c||"",movs=todos.filter(x=>(x.c||"")===cta).sort((a,b)=>String(a.f).localeCompare(String(b.f))||(num(a.m)<0?0:1)-(num(b.m)<0?0:1)); /* v186: en una misma fecha, primero lo que descuenta */
  let run=0,deuda=0,nec=0,ult=-1;
  movs.forEach((x,i)=>{const antes=Math.max(0,-run);run+=num(x.m)||0;if(es(x)){nec+=Math.max(0,Math.max(0,-run)-antes);deuda=Math.max(0,-run);ult=i}});
  if(ult<0)return null;
  if(nec<=0.5)return{e:"fondo"};
  let rem=deuda,pago=null;
  for(let j=ult+1;j<movs.length&&rem>0.5;j++){const m=num(movs[j].m)||0;if(m>0){rem-=m;if(rem<=0.5)pago=movs[j]}}
  const falta=Math.min(nec,Math.max(0,rem));
  if(falta>0.5)return{e:"pend",falta:Math.round(falta),total:Math.round(nec)};
  return{e:"ok",f:pago?String(pago.f).slice(0,10):"",ref:pago?String(pago.ref||(pago.x&&pago.x.doc)||""):"",total:Math.round(nec)};
}
/* Contabilidad: los fondos de todos se consultan una vez por sesión, para saber qué rendiciones siguen sin pago */
function fdAutoT(){if(esContab()&&!FD.t&&!FD.cargando&&!FD.errT&&!FD.intentoT&&DB&&navigator.onLine!==false){FD.intentoT=1;setTimeout(()=>fdTraer(true,true),0)}}
function fdPagoHTML(r){
  if(!r||r.estado!=="contabilizada")return"";
  const mio=esPropia(r);if(mio&&fdVisible())fdAuto();else fdAutoT();
  const g=fdPago(r);if(!g)return"";
  if(g.e==="pend"&&sfEspera(r))return `<p class="rdpago fondo"><i aria-hidden="true"></i><span>Se cubre con el fondo «${esc(sfMotivo(sfDe(r)))}», que todavía no se contabiliza: no hay reembolso que pagar.</span></p>`; /* v294 */
  if(g.e==="pend")return `<p class="rdpago pend"><i aria-hidden="true"></i><span><b>Falta el pago del reembolso: ${fmtP(g.falta)}</b>${g.falta<g.total-0.5?`<small>Ya se registró el pago de ${fmtP(g.total-g.falta)} de ${fmtP(g.total)}.</small>`:""}<small>${mio?"Contabilidad todavía no hace la orden de pago.":"En Finnegans todavía no hay una orden de pago que la cubra."}</small></span></p>`;
  if(g.e==="ok")return `<p class="rdpago ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4L18 8"/></svg><span><b>Pago registrado${g.f?` el ${esc(fdF(g.f,1))}`:""}</b><small>${esc([g.ref,fmtP(g.total)].filter(Boolean).join(" · "))}</small><small>La transferencia puede tardar unos días.</small></span></p>`; /* v188: la app ve la orden de pago en Finnegans, no el banco */
  return `<p class="rdpago fondo"><i aria-hidden="true"></i><span>${mio?"Se descontó de tu fondo por rendir: no hay reembolso que pagar.":"Se descontó del fondo por rendir de la persona: no hay reembolso que pagar."}</span></p>`;
}
/* ---- «Mis rendiciones»: tarjeta del fondo ---- */
function fdTarjeta(){
  if(!fdVisible()||!ME)return"";
  const cs=colabsDeCuenta().filter(c=>c.rut);if(!cs.length)return"";
  fdAuto();
  const D=FD.p;
  if(!D)return `<section class="fdc" aria-label="Fondo por rendir"><div class="fdh"><b>${cs.length>1?"Fondos por rendir":"Tu fondo por rendir"}</b></div>
    <p class="fdn">${FD.cargando?`<span class="esqc" role="status" aria-label="Consultando Finnegans"><span class="esq esq-big" style="width:55%"></span><span class="esq" style="width:78%"></span></span>`:FD.err?`${esc(FD.err)} <button class="lnk" data-a="fdActMio">Reintentar</button>`:navigator.onLine===false?"Sin señal: el saldo aparece al volver la conexión.":`<button class="lnk" data-a="fdActMio">Consultar el saldo</button>`}</p></section>`;
  const pie=`<span class="fdhr">${FD.cargando===1?`Actualizando<span class="dots"></span>`:`Finnegans ${esc(fdHora(D.hora))}`}</span>`;
  const per=c=>D.personas.find(x=>normRut(x.rut)===normRut(c.rut))||null;
  if(!cs.some(per))return `<section class="fdc" aria-label="Fondo por rendir"><div class="fdh"><b>${cs.length>1?"Fondos por rendir":"Tu fondo por rendir"}</b></div><p class="fdn">${esc(D.aviso||"Todavía no hay datos de tu fondo en Finnegans.")} Si crees que es un error, avísale a Contabilidad.</p></section>`;
  if(cs.length>1)return `<section class="fdc" aria-label="Fondos por rendir"><div class="fdh"><b>Fondos por rendir</b></div>
    <div class="fdvar">${cs.map(c=>{const k=fdCalc(per(c)||{rut:c.rut,nombre:c.nombre,movs:[]}),n=fdNivel(k);return `<button class="fdvr" data-a="fdMov" data-k="${esc(normRut(c.rut))}"><span>${esc(c.nombre)}${k.dias>=FD_DIAS_A&&k.porRendir>0?`<small class="${esc(n)}">${k.dias} días sin rendir</small>`:""}</span><b class="${k.porRendir<-0.5?"fav":""}">${k.porRendir<-0.5?(fdFavorCorto(k)==="por pagar"?"Por pagar ":"A favor ")+fmtP(-k.porRendir):fmtP(Math.max(0,k.porRendir))}</b>${ICO.arrow}</button>`}).join("")}</div><div class="fdpie">${pie}</div></section>`;
  return ""; /* v303: una sola persona, en rdFondoHTML */
}
/* ---- Movimientos de una persona (hoja) ---- */
function fdMov(key,deTodos){
  const D=(deTodos&&FD.t)||FD.p||FD.t;if(!D){toast("Todavía no hay datos de Finnegans.");return}
  let p=D.personas.find(x=>fdKey(x)===key)||null;
  if(!p&&deTodos){const L=fdLista(),x=L&&L.find(y=>fdKey(y.p)===key);p=x?x.p:null}
  if(!p){toast("No hay movimientos de esa persona.");return}
  const c=colabPorRut(p.rut),k=fdCalc(p),nom=(c&&c.nombre)||p.nombre||p.rut;
  document.querySelectorAll(".fdsheet").forEach(x=>x.remove());
  let run=0;const conSaldo=k.movs.map((x,i)=>{run+=num(x.m)||0;return Object.assign({},x,{run,i,re:k.reemb.has(x)})}).reverse(); /* v187: re = reembolso */ /* v169: i = posición, para abrir el detalle */
  const ctas=fdCtas(k),pc=fdPorCta(k.movs),dos=ctas.length>1; /* v170: con dos cuentas, cada fila dice la suya */
  const porMes={};conSaldo.forEach(x=>{const m=String(x.f).slice(0,7);(porMes[m]=porMes[m]||[]).push(x)});
  const fila=x=>{const m=num(x.m)||0;return `<button type="button" class="fdmv fdmvb${x.enGrupo?" fdmvh":""}" data-i="${x.i}" aria-expanded="false" aria-label="${esc(fdTipoMov(x,x.re))} del ${esc(fdF(x.f,1))}, ${m>0?"más":"menos"} ${esc(fmtP(Math.abs(m)))}: ver detalle"><span class="fdmf">${fdDM(x.f)}${dos&&x.c?`<small class="fdmc" title="${esc(fdCtaN(x.c))}">${esc(x.c)}</small>`:""}</span><span class="fdmt"><b>${esc(fdTipoMov(x,x.re))}</b>${x.ref||x.d?`<small>${esc([x.ref,x.d].filter(Boolean).join(" · "))}</small>`:""}</span><span class="fdmm ${m>0?"pos":"neg"}">${m>0?"+":"−"}${fmtP(Math.abs(m))}${x.enGrupo?"":`<small>saldo ${fdP(x.run)}</small>`}</span>${FD_CHEV}</button>`};
  /* v237: las líneas seguidas del mismo asiento (documento, fecha, cuenta y tipo) van en una sola fila con el total; el saldo, después del asiento */
  const grupos=L=>{const G=[];L.forEach(x=>{const g=G[G.length-1],y=g&&g[0],ref=String(x.ref||"").trim();
      if(y&&ref&&String(y.ref||"").trim()===ref&&y.f===x.f&&(y.c||"")===(x.c||"")&&fdTipoMov(y,y.re)===fdTipoMov(x,x.re))g.push(x);else G.push([x])});return G};
  const filaG=g=>{if(g.length<2)return fila(g[0]);g.forEach(x=>{x.enGrupo=true});const y=g[0],t=g.reduce((s,x)=>s+(num(x.m)||0),0);
    return `<button type="button" class="fdmv fdmvb fdmvg" aria-expanded="false" aria-label="${esc(fdTipoMov(y,y.re))} ${esc(y.ref)} del ${esc(fdF(y.f,1))}, ${g.length} líneas, ${t>0?"más":"menos"} ${esc(fmtP(Math.abs(t)))}: ver las líneas"><span class="fdmf">${fdDM(y.f)}${dos&&y.c?`<small class="fdmc" title="${esc(fdCtaN(y.c))}">${esc(y.c)}</small>`:""}</span><span class="fdmt"><b>${esc(fdTipoMov(y,y.re))}</b><small>${esc([y.ref,y.d].filter(Boolean).join(" · "))}</small><small class="fdgn">${g.length} líneas</small></span><span class="fdmm ${t>0?"pos":"neg"}">${t>0?"+":"−"}${fmtP(Math.abs(t))}<small>saldo ${fdP(y.run)}</small></span>${FD_CHEV}</button><div class="fdgl" hidden>${g.map(fila).join("")}</div>`};
  const tram=k.tram.map(r=>`<button class="fdmv fdtr" data-a="fdIrRend" data-id="${esc(r.id)}"><span class="fdmf">${fdDM(r.enviada)}${fdAnoOtro(r.enviada)?`<small class="fdmc">${fdAnoOtro(r.enviada)}</small>`:""}</span><span class="fdmt"><b>${esc(rdTitulo(r))}</b><small>${esc(rdEstadoFrase(r).t)}</small></span><span class="fdmm neg">−${fmtP(totalRend(r))}<small>en revisión</small></span></button>`).join("");
  const m=document.createElement("div");m.className="modal fdsheet";
  m.innerHTML=`<div class="sheet fdhoja" role="dialog" aria-modal="true" aria-label="Movimientos del fondo de ${esc(nom)}">
    <div class="fdsh"><div><h3>${esc(nom)}</h3><p>${esc(fdSubt(k))}</p></div><button class="fdx" data-a="fdCerrar" aria-label="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="smres fdsum"><div class="${k.porRendir<-0.5?"fav":fdNivel(k)}"><b>${fmtP(Math.abs(k.porRendir))}</b><span>${k.porRendir<-0.5?fdFavorCorto(k):"por rendir"}</span></div><div><b>${fdP(k.saldo)}</b><span>saldo en Contabilidad</span></div><div><b>${fmtP(k.enTram)}</b><span>en revisión</span></div></div>
    ${dos?`<div class="fdctas">${ctas.map(c=>`<div><span>${esc(fdCtaN(c))} · ${esc(c)}</span><b>${fdP(pc[c]||0)}</b></div>`).join("")}</div>`:""}
    <div class="fdxls"><button type="button" class="btn" data-a="fdXls" data-k="${esc(key)}" data-t="${deTodos?1:""}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>Descargar Excel</button></div>
    ${tram?`<h4>Enviado, todavía no en Finnegans</h4><div class="fdmvs">${tram}</div>`:""}
    <h4>Movimientos en Finnegans</h4>
    ${conSaldo.length?Object.keys(porMes).map(mm=>`<div class="fdmes">${esc(periodoTxt(mm))}</div><div class="fdmvs">${grupos(porMes[mm]).map(filaG).join("")}</div>`).join(""):`<p class="fdn">Sin movimientos ${D.desde?`desde el ${fdF(D.desde,1)}`:"en el período"}.</p>`}
    <p class="note">${D.desde?`Desde el ${fdF(D.desde,1)}. `:""}Datos de Finnegans de ${esc(fdHora(D.hora))} <button type="button" class="lnk" data-a="${deTodos?"fdActualizar":"fdActMio"}">Actualizar</button>. Si algo no calza, avísale a Contabilidad.</p></div>`;
  document.body.appendChild(m);
  m.addEventListener("click",e=>{if(e.target===m){m.remove();return}
    const gr=e.target.closest&&e.target.closest(".fdmvg");if(gr){const l=gr.nextElementSibling,ab=gr.getAttribute("aria-expanded")!=="true";if(l){l.hidden=!ab;gr.setAttribute("aria-expanded",ab?"true":"false")}return} /* v237 */
    const v=e.target.closest&&e.target.closest(".fdmvb");if(v){fdMvAbrir(v,conSaldo,p);return} /* v169 */
    const t=e.target.closest&&e.target.closest("[data-a]");if(t&&t.dataset.a!=="fdXls")setTimeout(()=>m.remove(),0)}); /* v170: el Excel no cierra la hoja */
}
/* ---- v169: detalle de un movimiento de Finnegans (se abre debajo de la fila; se cierra al volver a tocarla) ---- */
const FD_CHEV=`<svg class="fdchev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>`;
const FD_QUE={rendicion:"Gastos rendidos y contabilizados",devolucion:"Dinero devuelto",inicial:"Saldo con que empieza el período",ajuste:"Corrección o reverso contable"};
function fdMvAbrir(b,lista,p){
  const sig=b.nextElementSibling;
  if(sig&&sig.classList.contains("fdmvd")){sig.remove();b.setAttribute("aria-expanded","false");return}
  const x=lista.find(y=>String(y.i)===b.dataset.i);if(!x)return;
  const d=document.createElement("div");d.className="fdmvd";d.id="fdmvd"+x.i;d.innerHTML=fdMvDet(x,lista,p);
  b.after(d);b.setAttribute("aria-expanded","true");b.setAttribute("aria-controls",d.id);
  try{if(d.getBoundingClientRect().bottom>innerHeight-8)d.scrollIntoView({block:"nearest",behavior:"smooth"})}catch(e){}
}
function fdMvDet(x,lista,p){
  const m=num(x.m)||0,X=x.x||{},nt=s=>normTxt(s||""),ref=x.ref||X.doc||"",desc=X.ds||x.d||"";
  const fila=(k,v)=>v?`<div><dt>${k}</dt><dd>${v}</dd></div>`:"";
  const ef=x.t==="inicial"?"":m>0?"suma a lo que hay por rendir":"descuenta de lo que hay por rendir";
  const que=x.re?"Reembolso: orden de pago de Contabilidad por lo que la rendición dejó a favor de la persona. No es un fondo por rendir." /* v187, v188 */
    :FD_QUE[x.t]?FD_QUE[x.t]+(ef?": "+ef:"")+".":ef.charAt(0).toUpperCase()+ef.slice(1)+".";
  const td=X.td&&!nt(ref).includes(nt(X.td))?X.td:"",co=X.co&&!nt(ref).includes(nt(X.co))?X.co:"";
  /* el mismo documento con varias líneas (por ejemplo, una orden de pago que paga varias cosas) */
  const mismos=ref?lista.filter(y=>(y.ref||(y.x&&y.x.doc)||"")===ref):[],tot=mismos.reduce((s,y)=>s+(num(y.m)||0),0);
  /* rendición de la app que calza con el asiento (misma descripción) */
  const r=m<0&&desc?fdRendDe(p.rut).find(r=>nt((r.asiento&&r.asiento.desc)||rdDescAsiento(r))===nt(desc)):null;
  return `<dl>
    ${fila("Fecha",esc(fdF(x.f,1)))}
    ${fila("Qué es",esc(que))}
    ${fila("Cuenta",x.c?esc(x.c+" "+fdCtaN(x.c)):"")}
    ${fila("Monto",`<b class="${m>0?"pos":"neg"}">${m>0?"+":"−"}${esc(fmtP(Math.abs(m)))}</b>`)}
    ${x.enGrupo?"":fila("Saldo después",esc(fdP(x.run)))}
    ${fila("Documento",esc(ref))}
    ${fila("Tipo de documento",esc(td))}
    ${fila("Comprobante",esc(co))}
    ${fila("Descripción",esc(desc))}
    ${fila("Detalle",esc(X.dt||""))}
    ${mismos.length>1?fila("Mismo documento",`${mismos.length} movimientos, ${tot<0?"−":"+"}${esc(fmtP(Math.abs(tot)))} en total`):""}
  </dl>${r?`<button type="button" class="btn fdmvir" data-a="fdIrRend" data-id="${esc(r.id)}">Ver la rendición · ${esc(rdTitulo(r))}</button>`:""}`;
}
/* ---- v170: Excel del fondo por rendir con el detalle de cada movimiento, por rango de fechas (una persona desde «Movimientos»;
   todas desde «Fondos por rendir»). El saldo de cada fila es el real a esa fecha (se acumula desde el inicio de los datos). ---- */
/* cuentas de fondos que lee el servidor (desde la v170): 110106 fondo por rendir y 110105 fondo fijo; cada movimiento trae c = cuenta */
const FD_CTA={"110106":"Fondo por rendir","110105":"Fondo fijo"};
const fdCtaN=c=>FD_CTA[c]||("Cuenta "+c);
const fdCtas=k=>[...new Set(((k&&k.movs)||[]).map(m=>m.c).filter(Boolean))].sort().reverse();
const fdPorCta=movs=>{const o={};(movs||[]).forEach(m=>{if(m.c)o[m.c]=(o[m.c]||0)+(num(m.m)||0)});return o};
function fdSubt(k){const c=fdCtas(k);if(!c.length)return "Fondo por rendir · cuenta 110106";
  return c.map((x,i)=>i?fdCtaN(x).toLowerCase():fdCtaN(x)).join(" y ")+` · cuenta${c.length>1?"s":""} ${c.join(" y ")}`}
/* v172: título de la tarjeta según las cuentas de la persona (Inicio y «Mis rendiciones») */
const fdCtasSaldo=k=>{const pc=fdPorCta(k&&k.movs);return fdCtas(k).filter(c=>Math.abs(pc[c]||0)>0.5)}; /* v185: cuentas con saldo */
const fdTituloFondo=k=>(c=>c.length>1?"Tus fondos":(c[0]||fdCtas(k)[0])==="110105"?"Tu fondo fijo":"Tu fondo por rendir")(fdCtasSaldo(k));
const FD_XLS_MIME="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const fdFechaX=f=>{const s=String(f||"").slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return "";const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
/* formato de números y fechas, ancho de columnas, filtro y fila de títulos fija */
function fdHojaX(rows,anchos,fmt,nDatos){
  const ws=XLSX.utils.aoa_to_sheet(rows,{dateNF:"dd-mm-yyyy"});const n=nDatos==null?rows.length:nDatos;
  ws["!cols"]=anchos.map(w=>({wch:w}));
  if(n>1){ws["!autofilter"]={ref:XLSX.utils.encode_range({s:{r:0,c:0},e:{r:n-1,c:rows[0].length-1}})};ws["!freeze"]={xSplit:0,ySplit:1}}
  for(let r=1;r<rows.length;r++)Object.keys(fmt).forEach(c=>{const x=ws[XLSX.utils.encode_cell({r,c:+c})];if(x&&x.t==="n")x.z=fmt[c]});
  return ws;
}
/* L: lista de {p,nom}; D: datos de Finnegans (desde, hora, sinPersona); d y h: rango AAAA-MM-DD (incluidos) */
function fdXlsxLibro(L,D,d,h){
  d=d||"0000-00-00";h=h||"9999-99-99";
  const $n="#,##0",$f="dd-mm-yyyy",nt=s=>normTxt(s||""),en=f=>f>=d&&f<=h;
  const wb=XLSX.utils.book_new();
  const CT=["110106","110105"].concat([...new Set(L.flatMap(x=>((x.p&&x.p.movs)||[]).map(m=>m.c)).filter(c=>c&&!FD_CTA[c]))]);
  const res=[["Persona","RUT","Saldo al inicio","Entregado en el período","Rendido o devuelto en el período","Saldo al final","Saldo en Contabilidad hoy",...CT.map(c=>`${fdCtaN(c)} ${c} hoy`),"En revisión en la app","Por rendir hoy","A favor hoy","Días sin rendir","Última rendición","Último fondo","Fecha último fondo","Movimientos en el período"]];
  const mov=[["Persona","RUT","Fecha","Cuenta","Movimiento","Documento","Tipo de documento","Comprobante","Descripción","Detalle","Entregado (+)","Rendido o devuelto (−)","Saldo de la cuenta","Saldo total","Rendición en la app"]];
  const rev=[["Persona","RUT","Rendición","Estado","Enviada","Monto"]];
  L.slice().sort((a,b)=>cmpEs(a.nom,b.nom)).forEach(x=>{
    const p=x.p,k=fdCalc(p),rut=p.rut||"",R=fdRendDe(p.rut),pc=fdPorCta(k.movs),rc={};let run=0,ini=0,ent=0,ren=0,fin=0,n=0;
    k.movs.forEach(m=>{const v=num(m.m)||0,f=String(m.f).slice(0,10),X=m.x||{},desc=X.ds||m.d||"",c=m.c||"";
      if(f<d)ini+=v;run+=v;rc[c]=(rc[c]||0)+v;if(f<=h)fin=run;if(!en(f))return;n++;if(v>0)ent+=v;else ren-=v;
      const r=v<0&&desc?R.find(r=>nt((r.asiento&&r.asiento.desc)||rdDescAsiento(r))===nt(desc)):null;
      mov.push([x.nom,rut,fdFechaX(f),c?`${c} ${fdCtaN(c)}`:"",fdTipoMov(m,k.reemb.has(m)),m.ref||X.doc||"",X.td||"",X.co||"",desc,X.dt||"",v>0?v:"",v<0?-v:"",Math.round(rc[c]),Math.round(run),r?rdTitulo(r):""])});
    res.push([x.nom,rut,Math.round(ini),Math.round(ent),Math.round(ren),Math.round(fin),k.saldo,...CT.map(c=>Math.round(pc[c]||0)),k.enTram,Math.max(0,k.porRendir),k.porRendir<-0.5?-k.porRendir:0,k.porRendir>0.5&&(k.ultRend||k.viejo)?k.dias:"",fdFechaX(k.ultRend),k.ent?num(k.ent.m):"",k.ent?fdFechaX(k.ent.f):"",n]);
    k.tram.forEach(r=>rev.push([x.nom,rut,rdTitulo(r),rdEstadoFrase(r).t,fdFechaX(r.enviada),totalRend(r)]));
  });
  const nRes=res.length;
  if(D&&Math.abs(num(D.sinPersona)||0)>0.5){const sp=D.sinPersonaPor||{};res.push(["Sin persona en Finnegans (hoy)","","","","","",num(D.sinPersona),...CT.map(c=>sp[c]==null?"":Math.round(num(sp[c])||0))])}
  res.push([]);res.push([`Movimientos del ${fmtD(d)} al ${fmtD(h)}. «Saldo al inicio» y «Saldo al final» son los de cada persona en esas fechas, sumando sus cuentas de fondos (${CT.map(c=>c+" "+fdCtaN(c).toLowerCase()).join(" y ")}); las columnas «hoy» son el saldo actual.`]);
  res.push([`Datos de Finnegans de ${fdHora(D&&D.hora)}${D&&D.desde?`; Finnegans se lee desde el ${fmtD(String(D.desde).slice(0,10))}`:""}.`]);
  /* columnas del resumen: 2-6 saldos, 7.. una por cuenta, después en revisión, por rendir, a favor, días, última rendición (fecha), último fondo, su fecha y n° */
  const nc=CT.length,fr={};[2,3,4,5,6,7+nc,8+nc,9+nc,12+nc].forEach(i=>fr[i]=$n);CT.forEach((c,i)=>fr[7+i]=$n);fr[11+nc]=$f;fr[13+nc]=$f;
  XLSX.utils.book_append_sheet(wb,fdHojaX(res,[30,13,13,14,16,13,14,...CT.map(()=>16),13,13,12,10,14,13,14,12],fr,nRes),"Resumen");
  XLSX.utils.book_append_sheet(wb,fdHojaX(mov,[26,13,11,22,22,18,18,13,46,30,13,13,13,13,24],{2:$f,10:$n,11:$n,12:$n,13:$n}),"Movimientos");
  XLSX.utils.book_append_sheet(wb,fdHojaX(rev,[26,13,22,30,11,13],{4:$f,5:$n}),"En revisión");
  return XLSX.write(wb,{bookType:"xlsx",type:"array"});
}
async function fdXls(key,deTodos){
  if(typeof XLSX==="undefined"){toast("No se pudo preparar el Excel. Vuelve a abrir la app.");return}
  let L,D,base;
  if(key==="*"){if(!esContab())return;D=FD.t;L=D&&fdLista();if(!L||!L.length){toast("Todavía no hay datos de Finnegans.");return}base="Fondos_por_rendir"}
  else{D=(deTodos&&FD.t)||FD.p||FD.t;let p=D&&D.personas.find(x=>fdKey(x)===key)||null;
    if(!p&&deTodos){const LL=fdLista(),x=LL&&LL.find(y=>fdKey(y.p)===key);p=x?x.p:null}
    if(!p){toast("No hay movimientos de esa persona.");return}
    const c=colabPorRut(p.rut),n=(c&&c.nombre)||p.nombre||p.rut||"Persona";L=[{p,nom:n}];base=`Fondo_por_rendir_${limpiaNombre(n).replace(/\s+/g,"_")}`}
  /* rango de fechas: por defecto, todo lo que hay (desde el inicio de los datos de Finnegans hasta hoy) */
  const fs=L.flatMap(x=>((x.p&&x.p.movs)||[]).map(m=>String(m.f||"").slice(0,10))).filter(f=>/^\d{4}-\d{2}-\d{2}$/.test(f)).sort();
  const hoy=today(),d0=/^\d{4}-\d{2}-\d{2}/.test(String(D&&D.desde||""))?String(D.desde).slice(0,10):(fs[0]||hoy);
  const pr=askVal("Excel del fondo por rendir",`Movimientos de los fondos (110106 fondo por rendir y 110105 fondo fijo)${L.length>1?` de ${L.length} personas`:""} con todo su detalle. Elige las fechas:`,"Armar Excel",
    `<div class="btns" style="gap:10px"><div class="f" style="flex:1"><label for="fxDesde">Desde</label><input id="fxDesde" type="date" data-v="desde" value="${d0}" min="${d0}" max="${hoy}"></div><div class="f" style="flex:1"><label for="fxHasta">Hasta</label><input id="fxHasta" type="date" data-v="hasta" value="${hoy}" min="${d0}" max="${hoy}"></div></div>
    <div class="fxrap" role="group" aria-label="Fechas rápidas">${[["Este mes",hoy.slice(0,8)+"01"],["Este año",hoy.slice(0,5)+"01-01"],["Todo",d0]].map(([t,v])=>`<button type="button" class="fxr" data-fx="${v<d0?d0:v}" aria-pressed="${t==="Todo"}">${t}</button>`).join("")}</div>
    <p class="note">Por defecto, todo lo que hay en Finnegans (desde el ${fmtD(d0)}). El saldo de cada fila es el real a esa fecha.</p>`);
  /* fechas rápidas: escuchador de esta hoja (askVal solo atiende data-m) */
  const hj=[...document.querySelectorAll(".modal")].pop();
  if(hj)hj.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest(".fxr[data-fx]");if(!b)return;
    hj.querySelector("#fxDesde").value=b.dataset.fx;hj.querySelector("#fxHasta").value=hoy;hj.querySelectorAll(".fxr").forEach(x=>x.setAttribute("aria-pressed",String(x===b)))});
  const o=await pr;if(!o)return;
  let d=/^\d{4}-\d{2}-\d{2}$/.test(o.desde||"")?o.desde:d0,h=/^\d{4}-\d{2}-\d{2}$/.test(o.hasta||"")?o.hasta:hoy;if(d>h)[d,h]=[h,d];
  let buf;try{buf=fdXlsxLibro(L,D,d,h)}catch(e){console.warn(e);toast("No se pudo armar el Excel.");return}
  const n=fs.filter(f=>f>=d&&f<=h).length,todo=d===d0&&h===hoy;
  await compartirBlob(new Blob([buf],{type:FD_XLS_MIME}),`${base}_${todo?hoy:d+"_a_"+h}.xlsx`,`Excel listo: ${n} ${n===1?"movimiento":"movimientos"}${L.length>1?` de ${L.length} personas`:""}, del ${fmtD(d)} al ${fmtD(h)}.`,esContab()?["Informes"]:null);
}
/* ---- v173: tarjeta del fondo en el Inicio con lo que le sirve a la persona: el saldo de cada fondo (si tiene los dos) y su próximo
   paso (rendición devuelta, sin enviar o en revisión; si no, cuándo rindió por última vez). Pedido de Benja: «lo que se necesita que
   se muestre es información valiosa para el usuario». Cada próximo paso abre la rendición; sin rendición, «Mis rendiciones». ---- */
const FD_SIG_ICO=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>`;
const fdMin=t=>{t=String(t||"");return t.charAt(0).toLowerCase()+t.slice(1)};
function fdSiguiente(k){
  const b=(cls,txt,id)=>`<button type="button" class="ifdx ${cls}" ${id?`data-a="fdIrRend" data-id="${esc(id)}"`:`data-a="rdTabIr" data-t="mias"`}><i aria-hidden="true"></i><span>${txt}</span>${FD_SIG_ICO}</button>`;
  const porPer=(a,b2)=>String(b2.periodo||"").localeCompare(String(a.periodo||""));
  const dev=k.borr.filter(r=>r.estado==="observada").sort(porPer)[0];
  if(dev)return b("rr",`Tu rendición de ${esc(fdMin(rdTitulo(dev)))} fue devuelta: corrígela y reenvíala.`,dev.id);
  const bo=k.borr.filter(r=>r.estado==="borrador").sort(porPer)[0];
  if(bo)return b("aa",`Tienes <b>${fmtP(totalRend(bo))}</b> sin enviar en ${esc(fdMin(rdTitulo(bo)))}. Envíala a aprobación.`,bo.id);
  const tr=k.tram.slice().sort((a,b2)=>String(b2.enviada||"").localeCompare(String(a.enviada||"")))[0];
  if(tr)return b("act",`${esc(rdTitulo(tr))}: ${esc(fdMin(rdEstadoFrase(tr).t))}`,tr.id);
  /* v185: rendición contabilizada con el reembolso sin pagar (la más reciente) */
  const sp=fdRendDe(k.rut).filter(r=>r.estado==="contabilizada").map(r=>({r,g:fdPago(r)})).filter(x=>x.g&&x.g.e==="pend").sort((a,b2)=>porPer(a.r,b2.r))[0];
  if(sp)return b("act",`Falta el pago de tu rendición de ${esc(fdMin(rdTitulo(sp.r)))}: <b>${fmtP(sp.g.falta)}</b>.`,sp.r.id);
  if(fdDeuda(k).pagar>0.5)return b("act","Falta el pago del reembolso: Contabilidad todavía no hace la orden de pago.");
  /* v186: reembolso pagado en los últimos 7 días (para quien no tiene las notificaciones activadas) */
  const pg=fdRendDe(k.rut).filter(r=>r.estado==="contabilizada").map(r=>({r,g:fdPago(r)})).filter(x=>x.g&&x.g.e==="ok"&&x.g.f&&x.g.f>=sumarDias(today(),-7)&&x.g.f<=today()).sort((a,b2)=>String(b2.g.f).localeCompare(String(a.g.f)))[0];
  if(pg)return b("ok",`Contabilidad registró el pago de tu rendición de ${esc(fdMin(rdTitulo(pg.r)))}: <b>${fmtP(pg.g.total)}</b> (${esc(fdF(pg.g.f))}).`,pg.r.id); /* v188 */
  if(k.porRendir<=0.5)return"";
  const n=fdNivel(k);
  if(k.ultRend)return b(n,`Tu última rendición fue el ${fdF(k.ultRend,1)} (${haceDias(k.ultRend)}).${n?" Rinde lo que tengas pendiente.":""}`);
  if(k.viejo)return b(n,`Recibiste el fondo el ${fdF(k.viejo,1)} y todavía no hay rendiciones.`);
  return"";
}
function fdCuentasIni(k){
  const c=fdCtasSaldo(k);if(c.length<2)return"";const pc=fdPorCta(k.movs); /* v185: sin las cuentas en cero */
  return `<div class="ifdcu">${c.map(x=>`<span>${esc(fdCtaN(x))}<b>${fdP(pc[x]||0)}</b></span>`).join("")}</div>`;
}
/* ---- Contabilidad: todas las personas ---- */
function fdLista(){
  const D=FD.t;if(!D)return null;
  const porRut={};D.personas.forEach(p=>{porRut[fdKey(p)]=p});
  /* también quienes tienen rendiciones en revisión aunque no tengan movimientos en Finnegans */
  colabs().filter(c=>c.rut&&c.activo!==false).forEach(c=>{const n=normRut(c.rut);if(!porRut[n]&&fdRendDe(c.rut).some(r=>FD_TRAMITE.includes(r.estado)))porRut[n]={rut:c.rut,nombre:c.nombre,movs:[]}});
  return Object.values(porRut).map(p=>{const c=colabPorRut(p.rut);return Object.assign({p,nom:(c&&c.nombre)||p.nombre||p.rut||"Sin nombre"},fdCalc(p))});
}
function renderFDL(){
  const head=band("Fondos por rendir","fdVolver","Rendiciones");
  if(!esContab())return head+`<main class="wrap"><h1>Fondos por rendir</h1><div class="empty">Solo Contabilidad ve esta pantalla.</div></main>`;
  const fdAuto1=!FD.t&&!FD.cargando&&!FD.errT&&DB&&navigator.onLine!==false; /* v204: la consulta automática ya muestra el esqueleto (antes «Consultar Finnegans» hasta el próximo dibujo) */
  if(fdAuto1)setTimeout(()=>fdTraer(true,true),0);
  const L=fdLista(),D=FD.t;
  const cfg=`<div class="fdcfg"><span><b>Mostrar a cada persona su saldo</b><small>Aparece en «Mis rendiciones». Actívalo cuando en Finnegans la 110106 y la 110105 tengan a la persona en todas sus líneas.</small></span><button class="fdsw" role="switch" aria-checked="${fdVisible()}" data-a="fdMostrar" aria-label="Mostrar a cada persona su saldo"><i></i></button></div>
    ${fdConf().por?`<p class="note">${fdVisible()?"Activado":"Desactivado"} por ${esc(quien(fdConf().por))} el ${fmtD(String(fdConf().hora||""))}.</p>`:""}`;
  if(!L)return head+`<main class="wrap"><h1>Fondos por rendir</h1><p class="lead">Saldo de las cuentas 110106 (fondo por rendir) y 110105 (fondo fijo) por persona.</p>
    <div class="empty">${FD.cargando||fdAuto1?`<span class="esqc" role="status" aria-label="Consultando Finnegans">${'<span class="esqf"><span class="esqx"><span class="esq" style="width:70%"></span><span class="esq" style="width:45%"></span></span></span>'.repeat(3)}</span><p class="fdesp">Consultando Finnegans…</p>`:FD.errT?`${esc(FD.errT)}<div class="btns" style="justify-content:center"><button class="btn" data-a="fdActualizar">Reintentar</button></div>`:navigator.onLine===false?"Se necesita señal para consultar Finnegans.":`<button class="btn" data-a="fdActualizar">Consultar Finnegans</button>`}</div>${cfg}</main>`;
  const con=L.filter(x=>x.porRendir>0.5),alDia=L.filter(x=>Math.abs(x.porRendir)<=0.5),favor=L.filter(x=>x.porRendir<-0.5);
  const tot=con.reduce((s,x)=>s+x.porRendir,0),nA=con.filter(x=>x.dias>=FD_DIAS_A).length,tram=L.reduce((s,x)=>s+x.enTram,0);
  const ord={saldo:(a,b)=>b.porRendir-a.porRendir,dias:(a,b)=>b.dias-a.dias||b.porRendir-a.porRendir,nom:(a,b)=>cmpEs(a.nom,b.nom)}[fdOrd]||((a,b)=>b.porRendir-a.porRendir);
  const ini=t=>String(t||"").split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase();
  const fila=x=>{const n=fdNivel(x),q=hzNorm(x.nom+" "+(x.p.rut||""));
    return `<button class="smrow fdrow" data-a="fdMovT" data-k="${esc(fdKey(x.p))}" data-q="${esc(q)}"${hzCoincide(fdQ,q)?"":" hidden"}><span class="fdav ${n}" aria-hidden="true">${esc(ini(x.nom))}</span>
      <span class="smt"><b>${esc(x.nom)}</b><span class="sms">${x.ent?`Último fondo ${fmtP(num(x.ent.m))} el ${fdF(x.ent.f)}`:"Sin fondos en el período"}${x.ultRend&&!n?` · rindió ${haceDias(x.ultRend)}`:!x.ultRend&&x.porRendir>0.5?" · sin rendiciones":""}${fdCtas(x).includes("110105")?" · fondo fijo":""}</span>
      ${n||x.enTram>0.5?`<span class="smch">${n?`<span class="smc ${n}">${x.dias} días sin rendir</span>`:""}${x.enTram>0.5?`<span class="smc cur">En revisión ${fmtP(x.enTram)}</span>`:""}</span>`:""}</span>
      <span class="fdrm${x.porRendir<-0.5?" fav":""}"><b>${fmtP(x.porRendir<-0.5&&fdDeuda(x).pagar>0.5?fdDeuda(x).pagar:Math.abs(x.porRendir))}</b><small>${x.porRendir<-0.5?(fdDeuda(x).pagar>0.5?"por pagar":"a favor"):x.porRendir>0.5?"por rendir":"al día"}</small></span></button>`};
  /* v185: el saldo a favor se separa en lo que ya está contabilizado y falta pagar, y lo que todavía está en revisión */
  const pagar=favor.filter(x=>fdDeuda(x).pagar>0.5),favRev=favor.filter(x=>fdDeuda(x).pagar<=0.5),totPagar=pagar.reduce((s,x)=>s+fdDeuda(x).pagar,0);
  const sp=Math.abs(D.sinPersona)>0.5;
  return head+`<main class="wrap"><h1>Fondos por rendir</h1>
    <p class="lead">Saldo por persona de las cuentas 110106 y 110105: Finnegans menos lo enviado sin contabilizar.</p>
    ${sp?`<details class="info fdwarn"><summary><b>${fmtP(Math.abs(D.sinPersona))} en Finnegans sin persona${D.sinPersonaPor&&Object.keys(D.sinPersonaPor).length>1?` (${Object.keys(D.sinPersonaPor).sort().reverse().map(c=>`${c}: ${fmtP(D.sinPersonaPor[c])}`).join(", ")})`:""}.</b> La suma de abajo no cuadra con la cuenta.</summary><p>Son movimientos de las cuentas de fondos que no tienen persona ni en la línea ni en el documento (por ejemplo, el saldo inicial o el asiento de apertura del año). Mientras no se asignen a cada persona, la suma de los saldos de abajo no cuadra con la cuenta.</p></details>`:""}
    <div class="smres fdres"><div><b>${fmtP(tot)}</b><span>por rendir</span></div><div><b>${con.length}</b><span>${con.length===1?"persona":"personas"} con saldo</span></div><div class="${nA?"rr":""}"><b>${nA}</b><span>sin rendir hace ${FD_DIAS_A}+ días</span></div></div>
    ${tram>0.5?`<p class="note" style="margin-top:6px">Ya descontado: ${fmtP(tram)} enviado y en revisión en la app.</p>`:""}
    <div class="smol">Ordenar por</div><div class="smord" role="group" aria-label="Ordenar">${[["saldo","Saldo"],["dias","Antigüedad"],["nom","Nombre"]].map(o=>`<button data-a="fdOrd" data-o="${o[0]}" aria-pressed="${fdOrd===o[0]}">${o[1]}</button>`).join("")}</div>
    ${L.length>8?`<div class="hzbus" style="margin-top:10px"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="fdbus" type="search" value="${esc(fdQ)}" placeholder="Buscar persona o RUT" aria-label="Buscar persona" autocomplete="off" enterkeyhint="search"></div>`:""}
    <div class="list fdlist" style="margin-top:10px">${con.sort(ord).map(fila).join("")||`<div class="empty">Nadie tiene fondos por rendir.</div>`}</div>
    ${pagar.length?`<div class="smsep fdsepp">Reembolsos por pagar <b>${pagar.length}</b><span>${fmtP(totPagar)}</span></div><p class="note fdnotap">Rendiciones ya contabilizadas que dejaron a la persona con saldo a favor: falta la orden de pago.</p><div class="list fdlist">${pagar.sort((a,b)=>fdDeuda(b).pagar-fdDeuda(a).pagar).map(fila).join("")}</div>`:""}
    ${favRev.length?`<div class="smsep">A favor, todavía en revisión <b>${favRev.length}</b></div><div class="list fdlist">${favRev.sort((a,b)=>a.porRendir-b.porRendir).map(fila).join("")}</div>`:""}
    ${alDia.length?`<button class="fdmas" data-a="fdAlDia" aria-expanded="${esc(fdAlDia)}">${fdAlDia?"Ocultar":"Ver"} ${alDia.length===1?"la persona al día":`las ${alDia.length} personas al día`}</button>${fdAlDia?`<div class="list fdlist">${alDia.sort((a,b)=>cmpEs(a.nom,b.nom)).map(fila).join("")}</div>`:""}`:""}
    <div class="btns" style="margin-top:16px"><button class="btn" data-a="fdActualizar" ${FD.cargando?"disabled":""}>${FD.cargando===2?"Consultando Finnegans…":"Actualizar desde Finnegans"}</button><button class="btn fdxt" data-a="fdXls" data-k="*"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>Excel de todos</button></div>
    <p class="note">Datos de Finnegans de ${esc(fdHora(D.hora))}${D.desde?`, movimientos desde el ${fdF(D.desde,1)}`:""}. Con saldo y más de ${FD_DIAS_A} días sin rendir en ámbar, más de ${FD_DIAS_R} en rojo, contando desde la última rendición (enviada en la app o contabilizada).</p>
    ${cfg}</main>`;
}
function fdBuscar(q){fdQ=q;document.querySelectorAll(".fdrow[data-q]").forEach(r=>{r.hidden=!hzCoincide(q,r.dataset.q)})}
async function fdClick(A,b){
  if(A==="fdl"){go("fdl");window.scrollTo(0,0);return true}
  if(A==="fdVolver"){rdTab="cont";go("rd");return true}
  if(A==="fdMov"){fdMov(b.dataset.k,false);return true}
  if(A==="fdMovT"){fdMov(b.dataset.k,true);return true}
  if(A==="fdCerrar")return true;
  if(A==="fdIrRend"){const r=REND[b.dataset.id];if(r){rdv=r;rdd=null;go("rdv");window.scrollTo(0,0)}return true}
  if(A==="fdOrd"){fdOrd=b.dataset.o||"saldo";render();return true}
  if(A==="fdAlDia"){fdAlDia=!fdAlDia;render();return true}
  if(A==="fdXls"){await fdXls(b.dataset.k,b.dataset.t==="1");return true} /* v170 */
  if(A==="fdActualizar"){await fdTraer(true,false,true);return true} /* v171: directo de Finnegans */
  if(A==="fdActMio"){FD.intento=1;await fdTraer(false);return true}
  if(A==="fdMostrar"){if(!esContab())return true;const on=!fdVisible();
    if(on&&FD.t&&Math.abs(FD.t.sinPersona)>0.5&&!await ask("¿Mostrar los saldos?",`Finnegans todavía tiene ${fmtP(Math.abs(FD.t.sinPersona))} de las cuentas de fondos sin persona (saldo inicial o apertura), así que algunos saldos pueden no estar completos.`,"Mostrar igual"))return true;
    try{if(on)await fdPadron(true);await rdMaeGuardar(n=>{n.fondo={mostrar:on,por:yo(),hora:new Date().toISOString()}});toast(on?"Cada persona ya ve su saldo en «Mis rendiciones».":"El saldo ya no se muestra a las personas.")}
    catch(e){toast("No se pudo guardar: "+errMsg(e))}render();return true}
  return false;
}

/* ---- «Para hoy»: fondo por rendir con 30 días o más sin rendir ---- */
/* v144: tarjeta del fondo por rendir en el Inicio (solo con una persona en la cuenta y datos de Finnegans; los mismos que «Para hoy»).
   Botones que ya existían: «Ver mis rendiciones» (rdTabIr) y «Movimientos» (fdMov). */
function rdInicioFondo(){
  if(!fdVisible()||!ME)return"";const cs=colabsDeCuenta().filter(c=>c.rut);if(cs.length!==1)return"";
  fdAuto();const D=FD.p;if(!D)return FD.cargando?`<section class="ifd esqc" role="status" aria-label="Consultando Finnegans"><span class="esq" style="width:38%"></span><span class="esq esq-big"></span><span class="esq" style="width:66%"></span></section>`:"";/* v150: esqueleto mientras consulta */
  const p=D.personas.find(x=>normRut(x.rut)===normRut(cs[0].rut));if(!p)return"";
  const k=fdCalc(p),n=fdNivel(k),tot=Math.max(0,k.saldo),pc=x=>tot>0.5?Math.max(0,Math.min(100,Math.round(x/tot*100))):0;
  const monto=k.porRendir>0.5?`<b class="ifdm">${fmtP(k.porRendir)}</b><span class="ifds">por rendir</span>`
    :k.porRendir<-0.5?`<b class="ifdm">${fmtP(-k.porRendir)}</b><span class="ifds">${fdFavorTu(k)}</span>`
    :`<b class="ifdm ok">Estás al día</b><span class="ifds">no tienes fondos por rendir</span>`;
  const st=[k.enTram>0.5?`<span><i class="t"></i>En revisión<b>${fmtP(k.enTram)}</b></span>`:"",k.enBorr>0.5?`<span><i class="b"></i>Sin enviar<b>${fmtP(k.enBorr)}</b></span>`:""].filter(Boolean);
  const tit=fdTituloFondo(k); /* v172 */
  /* v175: al día y sin nada en trámite ni próximo paso → una sola línea */
  if(Math.abs(k.porRendir)<=0.5&&!st.length&&!fdSiguiente(k))return `<button type="button" class="ifd ifd-ok" data-a="rdTabIr" data-t="mias" aria-label="${tit}: al día"><b>${tit}</b><span class="ifdokt"><i aria-hidden="true"></i>Al día</span><span class="ifdokf" aria-hidden="true">›</span></button>`;
  return `<section class="ifd" aria-label="${tit}"><div class="ifdh"><b>${tit}</b>${k.porRendir>0.5&&n?`<span class="ifdc ${esc(n)}">${k.dias} días sin rendir</span>`:""}</div>
    <div>${monto}</div>
    ${fdCuentasIni(k)}
    ${st.length&&tot>0.5?`<div class="ifdb" aria-hidden="true">${k.enTram>0.5?`<i class="t" style="width:${pc(k.enTram)}%"></i>`:""}${k.enBorr>0.5?`<i class="b" style="width:${pc(k.enBorr)}%"></i>`:""}</div><div class="ifdst">${st.join("")}</div>`
      :k.ent?`<p class="ifdn">Último fondo: <b>${fmtP(num(k.ent.m))}</b> el ${fdF(k.ent.f)}</p>`:""}
    ${fdSiguiente(k)}
    <div class="ifdbt"><button class="btn pri" data-a="rdTabIr" data-t="mias">Ver mis rendiciones</button><button class="btn" data-a="fdMov" data-k="${esc(normRut(cs[0].rut))}">Movimientos</button></div></section>`;
}
function fdParaHoy(){
  if(!fdVisible()||!ME)return[];const cs=colabsDeCuenta().filter(c=>c.rut);if(!cs.length)return[];
  fdAuto();const D=FD.p;if(!D)return[];
  const out=[];cs.forEach(c=>{const p=D.personas.find(x=>normRut(x.rut)===normRut(c.rut));if(!p)return;const k=fdCalc(p);
    if(!(k.porRendir>0.5&&k.dias>=FD_DIAS_A))return;
    const quien=cs.length>1?`${esc(c.nombre)} lleva`:"Llevas";
    out.push(phItem(ICO.receipt,`${quien} ${k.dias} días sin rendir`,`${fmtP(k.porRendir)} por rendir · ${k.ultRend?`última rendición el ${fdF(k.ultRend,1)}`:`fondo recibido el ${fdF(k.viejo,1)}`}`,`data-a="rdTabIr" data-t="mias"`,k.dias>=FD_DIAS_R?"urg":"av"))});
  return out;
}

/* ---- 1) botón flotante «Rendir» ---- */
let FAB_AB=false;
function disFabVer(){return false} /* v168: «Rendir» está en ＋ de la barra de abajo (antes: Inicio y «Mis rendiciones») */
function disFab(){
  let f=document.getElementById("fab");const ver=disFabVer();
  document.body.classList.toggle("confab",ver);
  if(!ver){if(f)f.remove();FAB_AB=false;return}
  const html=ESCRITORIO()
    ?`<label class="fabb" title="Sube la foto o el PDF de una factura o boleta">${ICO_SUBIR}<span class="fabt">Rendir</span><input class="vh" type="file" accept="image/*,application/pdf,.pdf" multiple data-fabrd="1" aria-label="Rendir: subir facturas o boletas"></label>`
    :`<div class="fabm" id="fabm"${FAB_AB?"":" hidden"}>${lecFabAyudaHTML()}<label class="fabo">${ICO_CAM}<span>Cámara</span><input class="vh" type="file" accept="image/*" capture="environment" data-fabrd="1"></label>${lecEscanerBotonHTML()}<label class="fabo">${ICO_GAL}<span>Galería o PDF</span><input class="vh" type="file" accept="image/*,application/pdf,.pdf" multiple data-fabrd="1"></label></div><button type="button" class="fabb" data-a="fabRd" aria-expanded="${esc(FAB_AB)}" aria-controls="fabm" aria-label="Rendir una factura o boleta">${ICO_CAM}<span class="fabt">Rendir</span></button>`;
  if(!f){f=document.createElement("div");f.id="fab";f.className="fab";document.body.appendChild(f)}
  if(f._h!==html){f.innerHTML=html;f._h=html}
  f.classList.toggle("ab",FAB_AB);
}
function disFabAbrir(v){FAB_AB=v;disFab();if(v){const o=document.querySelector("#fabm .fabo");if(o)setTimeout(()=>{try{o.focus()}catch(e){}},30)}}
async function disRendirArchivos(files,op){
  const ok=files.filter(f=>esImagen(f)||esPdf(f));
  if(!ok.length){toast("Elige fotos o PDF de facturas y boletas.");return}
  if(ok.length<files.length)toast("Se omiten los archivos que no son fotos ni PDF.");
  const p=periodoActual(),cs=colabsDeCuenta();let c=null;
  if(cs.length>1){const o=await askVal("¿Quién rinde?","Esta cuenta la usan varias personas. El documento va a la rendición del mes de quien elijas.","Seguir",`<div class="f"><label for="rdQuien">Persona</label><select id="rdQuien" data-v="rut">${cs.map(x=>`<option value="${esc(x.rut)}">${esc(x.nombre)}</option>`).join("")}</select></div>`);if(!o)return;c=colabPorRut(o.rut)||cs[0]}
  else if(cs.length===1)c=cs[0];
  await flush();
  let r=rdAbiertaDe(p,c);
  if(!r){const n=rdSiguienteN(p,c);r=nuevaRend(p,c);if(n>1)r.n=n;await saveRend(r);if(n>1)toast(`Rendición N°${n} de ${periodoTxt(p).toLowerCase()} creada.`)}
  if(!r.docs)r.docs={};
  rdTab="mias";rdv=r;rdd=null;RD_COLA=null;DIS_EDK=null;
  const ks=[];for(let i=0;i<ok.length;i++){const k=await rdAgregarDoc(r,ok[i],{...(op||{}),i:i+1,de:ok.length});if(k)ks.push(k)}
  if(!ks.length){go("rdv");return}
  if(ks.length>1)RD_COLA={rid:r.id,keys:ks};
  rdd=r.docs[ks[0]];go("rdd");
}

/* ---- 1) documento: tarjeta para confirmar en vez del formulario ---- */
let DIS_EDK=null;
/* v191: la app está leyendo la foto y todavía no hay datos que revisar (con el código del SII ya leído y solo centro o tipo de
   gasto por elegir, la tarjeta se muestra igual: no cuenta) */
const rdLeyendo=(d,P)=>(d.lectura||{}).estado==="leyendo"&&!(d.timbre&&lecSoloElegir(P));
function disModoConf(r,d,editP,P){
  if(!editP||!d||DIS_EDK===d.k)return null;const le=d.lectura||{};
  if(le.estado==="leyendo"&&!(d.timbre&&lecSoloElegir(P)))return"leyendo";
  if(d.foto)return"ok"; /* v179 (quien rinde): la tarjeta siempre; lo que falta se completa desde ella */
  return null;
}
/* v179 (quien rinde): datos del documento en una línea (para el visor de la foto) */
const rdDatosLinea=d=>[num(d.total)?fmtDoc(d):"",d.fecha?fmtD(d.fecha):"",`${TIPO_DOC[d.tipo]||"Documento"}${d.folio?` N° ${d.folio}`:""}`,d.rut?`RUT ${d.rut}`:""].filter(Boolean).join(" · ");
/* pone un dato igual que el formulario (rdInput): montos como número, marca de corregido a mano y registro del cambio de Contabilidad */
function rdPoner(d,f,v){const antes=d[f];let nv;
  if(["total","neto","iva"].includes(f)){const s=String(v==null?"":v).replace(/[^\d]/g,"");nv=s?+s:0}else nv=String(v==null?"":v).trim();
  const vac=x=>x==null||x===""||x===0;
  if(String(antes==null?"":antes)===String(nv)||(vac(antes)&&vac(nv)))return false;
  d[f]=nv;if(f==="glosa")delete d.glosaTimbre;
  if(puedeContab(rdv)){d.orig=d.orig||{};if(!(f in d.orig))d.orig[f]=antes==null?"":antes}
  if(f==="tipo"&&d.tipo==="peaje"&&!d.gasto&&catalogo().some(c=>c.id===GASTO_PEAJE))d.gasto=GASTO_PEAJE;
  if(f==="tipo"&&esNC(d)&&rdv)ncAuto(rdv,d); /* v230 */
  d.revisadoManual=true;return true}
/* v183: cada dato con problema se marca en su fila y se resume arriba del documento */
const RDC_DATO={rdFotoBox:["foto","Foto"],rdTd:["tipo","Tipo de documento"],rdEm:["emisor","Emisor"],rdRut:["rut","RUT del emisor"],rdFol:["folio","N° de boleta o factura"],rdFe:["fecha","Fecha"],rdTot:["total","Total"],rdNe:["neto","Neto e IVA"],rdCe:["centro","Centro de costo"],rdGa:["gasto","Tipo de gasto"],rdGl:["glosa","Detalle"],rdNc:["ref","Rebaja a"]};
const RDC_DE_CAMPO=Object.fromEntries(Object.entries(RDC_DATO).map(([id,v])=>[v[0],id]));
const RDC_HOJA={rdTd:"cTd",rdEm:"cEm",rdRut:"cRut",rdFol:"cFol",rdFe:"cFe",rdTot:"cTot",rdNe:"cNe"};
const OBS_EJ={foto:"Ej.: la foto está cortada",total:"Ej.: el total de la boleta es otro",fecha:"Ej.: la fecha de la boleta es otra",centro:"Ej.: fue para otro predio",gasto:"Ej.: es mantención, no combustible",glosa:"Ej.: indica para qué se usó"};
let RD_ELIGE=null; /* documento en que quien revisa está eligiendo el dato a corregir */
/* cómo se lee cada dato en la ficha */
function rdcTexto(r,d,id,edita){const cat=gastoDe(d),ce=centroDoc(r,d);
  return({rdFotoBox:()=>edita?"Ver o cambiar":"Ver la foto",rdTd:()=>TIPO_DOC[d.tipo]||"",rdEm:()=>d.emisor||"",rdRut:()=>d.rut||"",rdFol:()=>d.folio||"",rdFe:()=>d.fecha?fmtD(d.fecha):"",rdTot:()=>num(d.total)?fmtP(num(d.total)):"",rdNe:()=>num(d.neto)||num(d.iva)?`${fmtP(num(d.neto))} · IVA ${fmtP(num(d.iva))}`:"",rdCe:()=>ce?centroNombre(ce):"",rdGa:()=>cat?cat.n:"",rdGl:()=>d.glosa||""}[id]||(()=>""))()}
const rdcValor=(r,d,f)=>String(f==="centro"?centroDoc(r,d)||"":f==="gasto"?(gastoDe(d)||{}).id||"":d[f]==null?"":d[f]);
/* ¿quien rinde ya cambió el dato que pidió corregir quien revisó? */
const rdcCorregido=(r,d)=>d.estadoRev==="obs"&&!!d.obsCampo&&d.obsValor!=null&&rdcValor(r,d,d.obsCampo)!==String(d.obsValor);
function rdcItems(r,d,P,o){o=o||{};const L=[];
  if(!o.sinFalta)P.b.filter(m=>!(o.sinDup&&esDupTodo(m))).forEach(m=>{const c=campoDeMsg(m); /* v309: en la ficha, el duplicado va en su línea (dupBandaHTML) */L.push({c:RDC_DATO[c]?c:"",m,t:"falta"})});
  if(o.cont)(imputar(r,d).al||[]).filter(a=>a.n==="b"&&!P.b.includes(a.m)).forEach(a=>{const c=/tipo de gasto/i.test(a.m)?"rdGa":campoDeMsg(a.m);L.push({c:RDC_DATO[c]?c:"",m:a.m,t:"cont"})});
  P.a.filter(m=>esNoBolMsg(m)||esNumMsg(m)||esMonMsg(m)||esTotManMsg(m)).forEach(m=>L.push({c:esNoBolMsg(m)?"rdTd":esNumMsg(m)?"rdFol":"rdTot",m,t:"aviso"})); /* v202; v203: dólares */
  if(d.estadoRev==="obs"&&!o.sinPedido)L.push({c:RDC_DE_CAMPO[d.obsCampo]||"",m:d.obsRev||"Revisa este documento. Mira el comentario de la rendición.",t:"pedido",ok:rdcCorregido(r,d)});
  return L}
function rdcResumenHTML(L,edita,quienRinde){if(!L.length)return"";const n=L.filter(x=>!x.ok).length,nA=L.filter(x=>!x.ok&&x.t==="aviso").length,nC=n-nA; /* v203 */
  const tit=nC?`Hay que corregir ${nC===1?"1 dato":nC+" datos"}${nA?` y ${nA===1?"1 aviso":nA+" avisos"}`:""}`:nA?`${nA===1?"1 aviso":nA+" avisos"}${quienRinde?" · se puede enviar":" para revisar"}`:"Corregiste lo pedido";
  const sub=n?(edita?"Toca cada uno para ir al dato.":""):(quienRinde?"Cuando termines con los demás documentos, toca «Reenviar» en la rendición.":"");
  return `<section class="rdcorr${nC?"":nA?" aviso":" listo"}" aria-label="Datos por corregir"><p class="rdcorr-t">${n?ICO_ALERTA:RDFIC_OK}<b>${tit}</b></p>${sub?`<p class="rdcorr-s">${sub}</p>`:""}<ul>${L.map(x=>{
    const et=x.c?RDC_DATO[x.c][1]:"Otro",q=x.t==="pedido"?`<span class="rdcorr-q">${x.ok?"Corregido":"Lo pidió quien revisó"}</span>`:x.t==="cont"?`<span class="rdcorr-q">Regla contable</span>`:x.t==="aviso"?`<span class="rdcorr-q">Aviso</span>`:""; /* v203: el título ya dice que se puede enviar */
    const cu=`<span class="rdcorr-et">${esc(et)}${q}</span><span class="rdcorr-m">${x.t==="pedido"?`«${esc(x.m)}»`:esc(x.m)}</span>`;
    return `<li>${x.c?`<button type="button" class="rdcorr-i${x.ok?" ok":""}" data-a="rdIrDato" data-c="${esc(x.c)}">${cu}${ICO_CHEV}</button>`:`<div class="rdcorr-i fija">${cu}</div>`}</li>`}).join("")}</ul></section>`}
/* marca de una fila: la primera cosa pendiente de ese dato (o «Corregido») */
function rdcMarca(L,id){const x=L.find(y=>y.c===id&&!y.ok)||L.find(y=>y.c===id);if(!x)return null;
  const solo=x.t==="falta"&&/^Falta el (centro de costo|tipo de gasto)\.$/.test(x.m); /* la fila ya dice «Falta» */
  return{cls:x.ok?" bien":" mal",msg:solo?"":`<span class="rdok-msg">${x.ok?RDFIC_OK:ICO_ALERTA}<span>${x.ok?"Corregido":x.t==="pedido"?"Pedido: "+esc(x.m):esc(x.m)}</span></span>`}}
/* filas del encabezado y de la foto: aparecen solo cuando ese dato tiene un problema */
function rdcFilasCab(r,d,L,edita){
  return ["rdFotoBox","rdTd","rdEm","rdRut","rdFol","rdFe","rdTot","rdNe"].map(id=>{const mk=rdcMarca(L,id);if(!mk)return"";const v=rdcTexto(r,d,id,edita),cu=`<span class="rdok-et">${RDC_DATO[id][1]}</span><span class="rdok-v${v?"":" vacio"}">${esc(v||"Sin dato")}</span>`;
    const at=id==="rdFotoBox"?(edita?`data-a="disEditar" data-c="rdFotoBox"`:`data-a="rdIrCampo" data-c="rdFotoBox"`):`data-a="rdCorregir" data-c="${RDC_HOJA[id]}"`;
    return edita||id==="rdFotoBox"?`<button type="button" class="rdok-r${mk.cls}" data-dato="${id}" ${at}>${cu}${ICO_CHEV}${mk.msg}</button>`:`<div class="rdok-r fija${mk.cls}" data-dato="${id}">${cu}${mk.msg}</div>`}).join("")}
function disConfHTML(r,d,P,modo){
  if(esKm(d))return kmFichaHTML(r,d,P,true,true); /* v245 */
  if(modo==="leyendo")return `<section class="rdok leyendo" aria-busy="true" aria-label="Leyendo el documento"><div class="rdok-sk" aria-hidden="true"><i></i><i></i><i class="g"></i></div><p class="rdok-lee"><span class="spin" aria-hidden="true"></span>Leyendo el documento…</p><button type="button" class="lnk" data-a="disEditar">Escribir los datos a mano</button></section>`;
  const le=d.lectura||{},cat=gastoDe(d),centro=centroDoc(r,d),sugC=d.centroSug&&centro,sugG=(d.gastoIA||d.gastoHist)&&cat,tot=num(d.total);
  const meta=[TIPO_DOC[d.tipo]||"Sin tipo",d.fecha?fdF(d.fecha,true)||fmtD(d.fecha):"sin fecha",d.folio?`N° ${d.folio}`:""].filter(Boolean).map(esc).join(" · ");
  const L=rdcItems(r,d,P);
  const fila=(attrs,et,val,vacio,extra,id)=>{const mk=id&&rdcMarca(L,id);return `<button type="button" class="rdok-r${mk?mk.cls:""}" ${id?`data-dato="${id}" `:""}${attrs}><span class="rdok-et">${et}</span><span class="rdok-v${vacio?" vacio":""}">${val}${extra||""}</span>${ICO_CHEV}${mk?mk.msg:""}</button>`};
  /* v135: dudas solo si la confianza es baja, o hay problemas y la confianza no es alta; el detalle va en «Ver detalle» */
  const dudas=le.estado==="ok"&&(le.confianza!=null&&le.confianza<0.6||(le.problemas&&le.problemas.length&&!(le.confianza>=0.8)));
  return `<section class="rdok" aria-label="Datos del documento">
    <button type="button" class="rdok-cab" data-a="rdCorregir" aria-label="Corregir los datos del documento"><span class="rdok-lap" aria-hidden="true">Corregir</span><span class="rdok-em">${esc(d.emisor||"Sin emisor")}</span>
    <span class="rdok-meta">${meta}${d.rut?` <span class="rdok-rut">· RUT ${esc(d.rut)}</span>`:""}</span>
    <span class="rdok-tot${tot?"":" falta"}${esNC(d)?" nc":""}">${tot?fmtDoc(d):"Falta el total"}</span>
    ${d.tipo==="factura"&&(num(d.neto)||num(d.iva))?`<span class="rdok-iva">Neto ${fmtP(num(d.neto))} · IVA ${fmtP(num(d.iva))}</span>`:""}${(m=>m?`<span class="rdok-iva">Incluye propina de ${esc((m.match(/[$][0-9.]+/)||[""])[0])} (no es parte de la boleta o factura)</span>`:"")(P.a.find(m=>/propina/.test(m)))}
    </button><div class="rdok-l">
      ${rdcFilasCab(r,d,L,true)}
      ${esNC(d)?(y=>fila(`data-a="rdNcRef"`,"Rebaja a",y?esc(ncRefTxt(y)):"Elegir la boleta o factura",!y,!y?` <i class="xp nueva">Falta</i>`:"","rdNc"))(ncRef(r,d)):""}${esNC(d)?"":fila(`data-a="rdPick" data-f="centro"`,"Centro de costo",centro?esc(centroNombre(centro)):"Elegir",!centro,!centro?` <i class="xp nueva">Falta</i>`:sugC?` <i class="xp sug">Sugerido</i>`:"","rdCe")}
      ${esNC(d)?"":fila(`data-a="rdPick" data-f="gasto"`,"Tipo de gasto",cat?esc(cat.n):"Elegir",!cat,!cat?` <i class="xp nueva">Falta</i>`:sugG?` <i class="xp sug">Sugerido</i>`:"","rdGa")}
      ${fila(`data-a="rdDetalle"`,"Detalle",d.glosa?esc(d.glosa):colSobre(r,d)?"Explica por qué se pasa del tope":"Agregar qué se compró",!d.glosa,d.glosaTimbre&&d.glosa?` <i class="xp sug">Sugerido</i>`:"","rdGl")}
      ${colPideP(d)?fila(`data-a="rdPers"`,"Personas",colPersL(d).length?esc(colPersTxt(d)):"Indicar quiénes comieron",!colPersL(d).length,!colPersL(d).length?` <i class="xp nueva">Falta</i>`:"","rdPers"):""}
    </div>${le.estado==="pendiente"?`<p class="rdok-av">${ICO_ALERTA}<span>Sin señal: la app leerá el documento cuando vuelva la conexión. Si quieres, escribe los datos con «Corregir datos».</span></p>`:le.estado==="error"?`<p class="rdok-av">${ICO_ALERTA}<span>La lectura automática no funcionó. Escribe los datos con «Corregir datos».</span></p>`:""}
    ${lecTarjetaHTML(d,P)}
    ${dudas?`<div class="rdok-av">${ICO_ALERTA}<span>La lectura tiene dudas: compara con la foto.${le.problemas&&le.problemas.length?`<details class="rdok-det"><summary>Ver detalle</summary>${esc(le.problemas.join("; "))}</details>`:""}</span></div>`:le.estado==="ok"&&!d.revisadoManual?`<p class="rdok-ia">Leída automáticamente. Compara con la foto.</p>`:""}
    ${(PA=>PA.length?`<p class="rdok-av">${ICO_ALERTA}<span>Por revisar: ${esc(PA.slice(0,2).join(" "))}${PA.length>2?` Y ${PA.length-2} más.`:""} Puedes enviar igual. <button type="button" class="lnk" data-a="rdCorregir">Completar</button></span></p>`:"")(P.a.filter(m=>!/propina/.test(m)&&!esColMsg(m)))}${(m=>m?`<p class="rdok-av">${ICO_ALERTA}<span>${esc(m)} <button type="button" class="lnk" data-a="rdTopeDia" data-f="${esc(d.fecha)}">Ver detalle</button></span></p>`:"")(P.a.find(esColMsg))}
    <button type="button" class="btn rdok-ed" data-a="rdCorregir">Corregir datos</button><p class="rdok-mas"><button type="button" class="lnk rdok-todo" data-a="disEditar">Ver todos los campos</button><span aria-hidden="true"> · </span><button type="button" class="lnk rdok-foto" data-a="disEditar" data-c="rdFotoBox">Cambiar la foto</button></p>
  </section>`;
}
/* v179 (quien revisa): quien revisa (jefatura o Contabilidad) y quien solo mira ven la ficha del documento, no el formulario */
const rdRevisa=r=>!!r&&!editaPersona(r)&&(puedeJefatura(r)||puedeContab(r));
const RDFIC_OK=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
function disFichaHTML(r,d,P,edita){
  if(esKm(d)&&!(rdRevisa(r)&&RD_ELIGE===d.k))return kmFichaHTML(r,d,P,edita,false); /* v245 */
  const cat=gastoDe(d),centro=centroDoc(r,d),tot=num(d.total),rev=rdRevisa(r);
  const meta=[TIPO_DOC[d.tipo]||"Sin tipo",d.fecha?fmtD(d.fecha):"sin fecha",d.folio?`N° ${d.folio}`:"sin número"].map(esc).join(" · ");
  const L=rdcItems(r,d,P,{cont:esContab()&&rev});
  const fila=(attrs,et,val,vacio,id)=>{const mk=id&&rdcMarca(L,id),c=mk?mk.cls:"",m=mk?mk.msg:"",dd=id?` data-dato="${id}"`:"";return edita?`<button type="button" class="rdok-r${c}"${dd} ${attrs}><span class="rdok-et">${et}</span><span class="rdok-v${vacio?" vacio":""}">${val}</span>${ICO_CHEV}${m}</button>`
    :`<div class="rdok-r fija${c}"${dd}><span class="rdok-et">${et}</span><span class="rdok-v${vacio?" vacio":""}">${val}</span>${m}</div>`};
  const av=P.a.filter(m=>!/propina/.test(m)); /* lo que impide aprobar va en el resumen y en su fila */
  const est=!rev?"":d.estadoRev==="ok"?`<p class="rdfic-e ok">${RDFIC_OK}Revisado</p>`
    :d.estadoRev==="obs"?`<div class="rdfic-e obs"><span>${ICO_ALERTA}<span><b>Por corregir${RDC_DE_CAMPO[d.obsCampo]?` (${RDC_DATO[RDC_DE_CAMPO[d.obsCampo]][1]})`:""}</b>${d.obsRev?`: ${esc(d.obsRev)}`:""}</span></span><button type="button" class="lnk" data-a="rdRevQuitar">Quitar</button></div>`:"";
  /* Contabilidad corrige con las mismas hojas cortas de quien rinde (el encabezado se toca) */
  const cab=`<span class="rdok-em">${esc(d.emisor||"Sin emisor")}</span><span class="rdok-meta">${meta}</span><span class="rdok-meta">${d.rut?`RUT ${esc(d.rut)}`:"Sin RUT del emisor"}</span><span class="rdok-tot${esNC(d)?" nc":""}">${tot?fmtDoc(d):"Sin total"}</span>${d.tipo==="factura"&&(num(d.neto)||num(d.iva))?`<span class="rdok-iva">Neto ${fmtP(num(d.neto))} · IVA ${fmtP(num(d.iva))}</span>`:""}${(m=>m?`<span class="rdok-iva">Incluye propina de ${esc((m.match(/[$][0-9.]+/)||[""])[0])} (no es parte de la boleta o factura)</span>`:"")(P.a.find(m=>/propina/.test(m)))}`;
  if(rev&&RD_ELIGE===d.k){ /* quien revisa tocó «Pedir corrección»: cada dato con su valor, para tocar el que está mal */
    const fe=(v,et,val)=>`<button type="button" class="rdok-r${d.estadoRev==="obs"&&(d.obsCampo||"")===v?" eleg":""}" data-a="rdElDato" data-v="${v}"><span class="rdok-et">${et}</span><span class="rdok-v${val?"":" vacio"}">${esc(val||"Sin dato")}</span>${ICO_CHEV}</button>`;
    const ids=["rdFotoBox","rdTd","rdEm","rdRut","rdFol","rdFe","rdTot"].concat(d.tipo==="factura"||num(d.neto)||num(d.iva)?["rdNe"]:[],["rdCe","rdGa","rdGl"]);
    return `<section class="rdok rdfic elige" aria-label="Elegir el dato que hay que corregir"><div class="rdel-cab"><b>Toca el dato que hay que corregir</b><span>Después escribes qué debe cambiar la persona.</span></div>
      <div class="rdok-l">${ids.map(id=>fe(RDC_DATO[id][0],RDC_DATO[id][1],id==="rdFotoBox"?"Imagen del documento":rdcTexto(r,d,id,false))).join("")}${fe("","Otro motivo","Algo general")}</div></section>`}
  return `<section class="rdok rdfic" aria-label="Datos del documento">${est}
    ${edita?`<button type="button" class="rdok-cab" data-a="rdCorregir" aria-label="Corregir los datos del documento"><span class="rdok-lap" aria-hidden="true">Corregir</span>${cab}</button>`:`<div class="rdok-cab fija">${cab}</div>`}
    <div class="rdok-l">
      ${rdcFilasCab(r,d,L,edita)}
      ${esNC(d)?(y=>fila(`data-a="rdNcRef"`,"Rebaja a",y?esc(ncRefTxt(y)):"Sin documento",!y,"rdNc"))(ncRef(r,d)):""}
      ${fila(`data-a="rdPick" data-f="centro"`,"Centro de costo",centro?esc(centroNombre(centro)):"Sin centro",!centro,"rdCe").replace(esNC(d)?/^<button/:/^$/,esNC(d)?'<button disabled':"")}
      ${esNC(d)?"":fila(`data-a="rdPick" data-f="gasto"`,"Tipo de gasto",cat?esc(cat.n):"Sin tipo de gasto",!cat,"rdGa")}
      ${fila(`data-a="rdDetalle"`,"Detalle",d.glosa?esc(d.glosa):"Sin detalle",!d.glosa,"rdGl")}
      ${colPideP(d)?fila(`data-a="rdPers"`,"Personas",colPersL(d).length?esc(colPersTxt(d)):"Sin indicar",!colPersL(d).length,"rdPers"):""}
      ${d.bu?`<div class="rdok-r fija"><span class="rdok-et">Bien de uso</span><span class="rdok-v">${esc((maeTiene("bienes")&&MAE.bienes[d.bu])||d.bu)}</span></div>`:""}${d.dist?`<div class="rdok-r fija"><span class="rdok-et">Reparto</span><span class="rdok-v">Según la tabla de ${esc(d.dist)}</span></div>`:""}
    </div>
    ${av.length?`<p class="rdok-av">${ICO_ALERTA}<span>${esc(av.slice(0,3).join(" "))}${av.length>3?` Y ${av.length-3} más.`:""}</span></p>`:""}
    ${edita?`<button type="button" class="btn rdok-ed" data-a="rdCorregir">Corregir datos</button><p class="rdok-mas"><button type="button" class="lnk rdok-todo" data-a="disEditar">Ver todos los campos</button></p>`:""}
  </section>`;
}
function disTipoHTML(d,dis){
  const ok=TIPOS_RENDIR.includes(d.tipo);
  return `<div class="f"><label id="rdTdL">Tipo de documento</label><div class="seg segtd" id="rdTd" role="radiogroup" aria-labelledby="rdTdL">${TIPOS_RENDIR.map(k=>`<button type="button" role="radio" data-a="disTipo" data-v="${esc(k)}" aria-checked="${d.tipo===k}" aria-pressed="${d.tipo===k}" ${dis}>${k==="boleta_honorarios"?"Honorarios":k==="peaje"?"Peaje":k==="nota_credito"?"Nota de crédito":esc(TIPO_DOC[k])}</button>`).join("")}</div>${ok?"":`<span class="hint" style="color:var(--m-ink)">${lecTipoAviso(d)}</span>`}</div>`;
}

/* ---- 4) rendiciones: ícono del estado a la izquierda y monto a la derecha ---- */
const RDC_ICO={
  borrador:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>`,
  enviada:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></svg>`,
  observada:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l9 16H3z"/><path d="M12 10v4"/><path d="M12 17.2v.3"/></svg>`,
  aprobada:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  contabilizada:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12.5l4.5 4.5 9.5-9.5"/><path d="M12 16.5l.5.5 9.5-9.5"/></svg>`};
function disRdIco(r){const e=r.estado||"borrador",c=e==="aprobada"||e==="contabilizada"?"ok":e==="observada"?"obs":e==="borrador"?"bor":"rev";
  return `<span class="rdc-i ${c}" aria-hidden="true">${RDC_ICO[e]||(c==="rev"?RDC_ICO.enviada:RDC_ICO.borrador)}</span>`}

/* ---------- v98: lectura de boletas y facturas más exacta ----------
   1) Timbre electrónico del SII: el código ancho (PDF417) del pie de las boletas y facturas electrónicas trae el RUT del
      emisor, el tipo de documento, el N°, la fecha y el total exactos. La app lo busca en cada foto o PDF (en el teléfono,
      sin señal) y, si lo encuentra, esos datos quedan tal cual; la IA lee de la foto lo demás (comercio, neto, IVA, detalle,
      tipo de gasto) y además el total impreso, para controlar que el código sea de esa boleta. También se puede escanear
      el código en vivo con la cámara («Escanear código del SII» en el botón «Rendir»). Si después alguien cambia el total,
      el RUT, el N° o la fecha, o si el total impreso no es el del timbre, la app avisa.
   2) La lectura con IA usa un modelo más nuevo y, si queda algo raro, el servidor la revisa con un modelo más capaz (ver
      servidor/boleta.js). Las fotos se guardan con más detalle (2.560 px, lo que el modelo nuevo alcanza a ver).
   3) Antes de guardar una foto sin timbre, la app avisa si se ve muy borrosa u oscura y ofrece tomar otra.
   4) Si un comercio (RUT) ya se rindió antes, se sugiere el mismo tipo de gasto («Lo usaste antes con este comercio»).
   5) Se guarda lo que leyó la app (lectura original) para medir qué datos corrige la gente: Administración › Lectura de
      boletas muestra el porcentaje de corrección por dato, cuántas boletas tenían timbre y cuántas se revisaron. */
const TIMBRE_LIB="lib/zxing-wasm-3.1.4/";
const TD_TIPO98={33:"factura",34:"factura",46:"factura",39:"boleta",41:"boleta",48:"boleta",61:"nota_credito"}; /* v230: 61 nota de crédito */
const TD_NOMBRE98={33:"Factura electrónica",34:"Factura exenta electrónica",39:"Boleta electrónica",41:"Boleta exenta electrónica",46:"Factura de compra electrónica",48:"Comprobante de pago electrónico",52:"Guía de despacho electrónica",56:"Nota de débito electrónica",61:"Nota de crédito electrónica",110:"Factura de exportación electrónica",111:"Nota de débito de exportación",112:"Nota de crédito de exportación"};
const ICO_TIMBRE=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7V5h3M17 5h3v2M20 17v2h-3M7 19H4v-2"/><path d="M7 9v6M9.5 9v6M12 9v6M14 9v6M17 9v6"/></svg>`;
let ZX=null,ZX_CARGANDO=null,ZX_PRECARGA=false;
/* el lector se descarga la primera vez que se usa y queda guardado en el equipo (como el lector de PDF) */
function zxCargar(){
  if(ZX)return Promise.resolve(ZX);if(ZX_CARGANDO)return ZX_CARGANDO;
  ZX_CARGANDO=new Promise((res,rej)=>{
    const listo=()=>{try{const base=new URL(TIMBRE_LIB,location.href).href;
      window.ZXingWASM.prepareZXingModule({overrides:{locateFile:(p,pre)=>p.endsWith(".wasm")?(window.__ZX_WASM||base+p):pre+p}});ZX=window.ZXingWASM;res(ZX)}catch(e){rej(e)}};
    if(window.ZXingWASM){listo();return}
    const s=document.createElement("script");s.src=TIMBRE_LIB+"reader.js";s.onload=listo;s.onerror=()=>rej(new Error("No se pudo cargar el lector del timbre."));document.head.appendChild(s);
    setTimeout(()=>rej(new Error("El lector del timbre tardó demasiado.")),15000);
  }).catch(e=>{ZX_CARGANDO=null;throw e});
  return ZX_CARGANDO;
}
/* con señal, se deja descargado para poder leer timbres después sin señal */
function zxPrecargar(){
  if(ZX_PRECARGA||ZX||navigator.onLine===false||!loaded||!CUENTA)return;ZX_PRECARGA=true;
  setTimeout(()=>{try{fetch(TIMBRE_LIB+"reader.js").catch(()=>{});fetch(TIMBRE_LIB+"zxing_reader.wasm").catch(()=>{})}catch(e){}},4000);
}
/* texto del timbre → datos (solo si tiene forma válida) */
function timbreParse(x){
  let s="";try{s=x.bytes&&x.bytes.length?new TextDecoder("windows-1252").decode(x.bytes):""}catch(e){}
  if(!/<DD>/.test(s))s=x.text||"";if(!/<DD>/.test(s))return null;
  const dd=(s.match(/<DD>([\s\S]*?)<\/DD>/)||[])[1]||s,pre=dd.split("<CAF")[0];
  const g=k=>{const m=pre.match(new RegExp("<"+k+">([^<]*)</"+k+">"));return m?m[1].trim():""};
  const t={re:g("RE"),td:+g("TD")||0,f:g("F").replace(/\D/g,""),fe:g("FE"),rr:g("RR"),rsr:g("RSR"),mnt:Math.round(+g("MNT")||0),it1:g("IT1"),rs:((dd.match(/<RS>([^<]*)<\/RS>/)||[])[1]||"").trim()};
  if(!t.re||!rutValido(t.re)||!t.f||!/^\d{4}-\d{2}-\d{2}$/.test(t.fe)||!t.td)return null;
  return t;
}
/* busca el timbre en una foto, un PDF convertido a imagen o un cuadro de la cámara; prueba algunos ángulos por si la boleta quedó chueca */
/* v114: suelta la imagen decodificada y el canvas (con varias fotos seguidas, el teléfono se quedaba sin memoria) */
function liberarImg(bm,fuente,c){try{if(bm&&bm!==fuente&&bm.close)bm.close()}catch(e){}if(c){c.width=c.height=0}}
async function timbreLeer(fuente){
  let bm=null,c=null;
  try{
    const Z=await Promise.race([zxCargar(),new Promise((_,rej)=>setTimeout(()=>rej(new Error("tiempo")),6000))]);
    bm=fuente instanceof HTMLCanvasElement?fuente:await createImageBitmap(fuente);
    const W0=bm.width,H0=bm.height,k=Math.min(1,2200/Math.max(W0,H0)),W=Math.round(W0*k),H=Math.round(H0*k);
    c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d",{willReadFrequently:true});const t0=Date.now();
    for(const a of [0,1.5,-1.5,3,-3,4.5,-4.5,6,-6]){
      if(Date.now()-t0>3500)break;
      g.setTransform(1,0,0,1,0,0);g.fillStyle="#fff";g.fillRect(0,0,W,H);g.translate(W/2,H/2);g.rotate(a*Math.PI/180);g.drawImage(bm,-W/2,-H/2,W,H);
      const rs=await Z.readBarcodes(g.getImageData(0,0,W,H),{formats:["PDF417"],tryHarder:true,tryRotate:a===0,maxNumberOfSymbols:2});
      for(const x of rs){if(!x.isValid)continue;const t=timbreParse(x);if(t)return t}
    }
    return null;
  }catch(e){console.warn("timbre",e&&e.message||e);return null}
  finally{liberarImg(bm,fuente,c)}
}
const fmtRut98=r=>{const c=String(r||"").replace(/[^0-9kK]/g,"").toUpperCase();if(c.length<2)return r||"";const n=c.slice(0,-1).replace(/\B(?=(\d{3})+(?!\d))/g,".");return n+"-"+c.slice(-1)};
/* los datos del timbre pasan al documento; el nombre del comercio y la glosa los pone la IA.
   El timbre trae además el primer producto (IT1): si la foto no muestra el detalle, queda como detalle sugerido. */
function lecTextoIt1(x){const t=String(x||"").replace(/\s+/g," ").trim().slice(0,120);return /[a-zñáéíóú]/.test(t)?t:t.charAt(0)+t.slice(1).toLowerCase()}
function timbreAplicar(d,t){
  d.timbre={re:t.re,td:t.td,f:String(t.f),fe:t.fe,rr:t.rr||"",rsr:t.rsr||"",mnt:t.mnt||0,it1:(t.it1||"").slice(0,60),rs:(t.rs||"").slice(0,100),leido:t.leido||new Date().toISOString()};
  d.rut=fmtRut98(t.re);d.folio=String(t.f);d.fecha=t.fe;if(t.mnt>0)d.total=t.mnt;d.tipo=TD_TIPO98[t.td]||"otro";
  if(!d.emisor&&t.rs)d.emisor=t.rs.slice(0,80);
  if(!String(d.glosa||"").trim()&&t.it1){d.glosa=lecTextoIt1(t.it1);d.glosaTimbre=true}
  if(TD_TIPO98[t.td]==="factura"&&t.rr){d.rutReceptor=fmtRut98(t.rr);if(t.rsr)d.receptor=t.rsr.slice(0,80)}
}
/* si después se cambió algo que trae el timbre, se avisa (puede ser un error al escribir o un documento alterado) */
function timbreDiferencias(d){
  const t=d&&d.timbre;if(!t)return[];const m=[];
  if(t.mnt>0&&num(d.total)!==t.mnt)m.push(`El total no coincide con el timbre del SII (${fmtP(t.mnt)}).`);
  if(normRut(d.rut)!==normRut(t.re))m.push(`El RUT no coincide con el timbre del SII (${fmtRut98(t.re)}).`);
  if(String(d.folio||"").replace(/\D/g,"")!==String(t.f))m.push(`El N° no coincide con el timbre del SII (${t.f}).`);
  if(String(d.fecha||"")!==t.fe)m.push(`La fecha no coincide con el timbre del SII (${fmtD(t.fe)}).`);
  if(d.lectura&&d.lectura.totalImpreso)m.push(`La foto muestra un total de ${fmtP(d.lectura.totalImpreso)}, distinto del timbre (${fmtP(t.mnt)}): revisa que el código sea de esta boleta.`);
  return m;
}
function lecTipoAviso(d){
  if(d.timbre&&TD_TIPO98[d.timbre.td]==="nota_credito"&&!esNC(d))return "El timbre del SII dice «Nota de crédito electrónica»: elige «Nota de crédito» e indica qué boleta o factura rebaja."; /* v230 */
  if(d.timbre&&!TD_TIPO98[d.timbre.td])return `El timbre del SII dice «${esc(TD_NOMBRE98[d.timbre.td]||"otro documento")}», que no sirve para rendir.`;
  if(d.tipo==="vale"||d.tipo==="otro")return `«${esc(TIPO_DOC[d.tipo])}»: no es boleta ni factura. Si tienes la boleta, cambia la foto; si es un peaje, elige «Peaje».`; /* v202; v203: corto */
  return `La lectura dice «${esc(TIPO_DOC[d.tipo]||"sin tipo")}», que no sirve para rendir: elige uno${d.tipo==="vale"||d.tipo==="otro"?" (si es el ticket de un peaje, «Peaje»)":""} o elimina el documento.`;
}
/* factura sin neto ni IVA (p. ej. si se escaneó solo el código: el timbre trae el total, no el desglose). La exenta no lleva IVA. */
const lecFacturaSinNeto=d=>d.tipo==="factura"&&!(d.timbre&&+d.timbre.td===34)&&!(num(d.neto)>0)&&!(num(d.iva)>0);
/* con timbre, la tarjeta se muestra aunque falte elegir el centro o el tipo de gasto (son filas de la misma tarjeta) */
const lecSoloElegir=P=>P.b.every(m=>/^rd(Ce|Ga)$/.test(campoDeMsg(m)||""));
/* línea de la tarjeta para confirmar: de dónde salen los datos y qué falta */
/* v133 (B-11): cambiar la foto de un documento escaneado, con Cámara y Galería (en el computador, «Subir foto») */
const rdRefotoHTML=t=>`${t}: `+(ESCRITORIO()?`<label class="lnk">Subir foto<input class="vh" type="file" accept="image/*" data-rdrefoto="1"></label>`
  :`<label class="lnk">Cámara<input class="vh" type="file" accept="image/*" capture="environment" data-rdrefoto="1"></label> · <label class="lnk">Galería<input class="vh" type="file" accept="image/*" data-rdrefoto="1"></label>`);
function lecTarjetaHTML(d,P){
  const le=d.lectura||{};let h="";
  const PB=P?P.b.filter(m=>/^rd(Ce|Ga)$/.test(campoDeMsg(m)||"")):[];
  /* v203: «Para enviar falta elegir…» ya lo dice el resumen de arriba de la foto */
  if(PB.length&&false)h+=`<p class="rdok-av">${ICO_ALERTA}<span>Para enviar falta elegir ${PB.map(m=>campoDeMsg(m)==="rdCe"?"el centro de costo":"el tipo de gasto").filter((x,i,a)=>a.indexOf(x)===i).join(" y ")}.</span></p>`;
  if(d.timbre){const df=timbreDiferencias(d);
    h+=df.length?`<p class="rdok-av">${ICO_ALERTA}<span>${esc(df.join(" "))}</span></p>`:`<p class="rdok-tim">${ICO_OK96}<span>RUT, N°, fecha y total del timbre del SII</span></p>`}
  if(le.estado==="leyendo")h+=`<p class="rdok-ia"><span class="spin" aria-hidden="true"></span><span>Completando el comercio y el detalle…</span></p>`;
  if(d.deEscaneo){
    if(lecFacturaSinNeto(d))h+=`<p class="rdok-av rdok-fac">${ICO_ALERTA}<span>Es una factura: saca también la foto completa para leer el neto y el IVA. ${rdRefotoHTML("Foto completa")}</span></p>`;
    else h+=`<p class="rdok-ia">La foto es la del escaneo. ${rdRefotoHTML("Cambiarla por una foto de la boleta completa")}</p>`}
  return h;
}

/* ---- foto borrosa u oscura: se avisa antes de guardarla (solo si no tiene timbre legible) ---- */
async function fotoCalidad(file){
  try{
    let bm;try{bm=await createImageBitmap(file,{resizeWidth:720,resizeQuality:"medium"})}catch(e){bm=await createImageBitmap(file)}
    const W=720,H=Math.max(1,Math.round(bm.height*W/bm.width));
    const c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d",{willReadFrequently:true});g.drawImage(bm,0,0,W,H);liberarImg(bm,null,null);
    const px=g.getImageData(0,0,W,H).data,L=new Float32Array(W*H);let sum=0;
    for(let i=0,j=0;i<px.length;i+=4,j++){const y=.299*px[i]+.587*px[i+1]+.114*px[i+2];L[j]=y;sum+=y}
    const media=sum/(W*H),B=24,vs=[];
    for(let by=1;by+B<H-1;by+=B)for(let bx=1;bx+B<W-1;bx+=B){let s=0,s2=0,n=0;for(let y=by;y<by+B;y++)for(let x=bx;x<bx+B;x++){const k=y*W+x,l=4*L[k]-L[k-1]-L[k+1]-L[k-W]-L[k+W];s+=l;s2+=l*l;n++}vs.push(s2/n-(s/n)*(s/n))}
    /* nitidez de las zonas más nítidas (la boleta puede ocupar poco de la foto): promedio de los mejores bloques */
    vs.sort((a,b)=>b-a);const top=vs.slice(0,Math.max(3,Math.round(vs.length*.005)));const nit=top.length?top.reduce((x,y)=>x+y,0)/top.length:9999;
    const oscura=media<35,borrosa=nit<400;return{media:Math.round(media),nitidez:Math.round(nit),oscura,borrosa,mala:oscura||borrosa};
  }catch(e){return{}}
}
/* «Tomar otra» abre la cámara directo (es un botón de archivo); devuelve "usar", "descartar" o la foto nueva */
function fotoPregunta(q){
  return new Promise(res=>{
    const que=q.borrosa&&q.oscura?"borrosa y oscura":q.borrosa?"borrosa":"oscura";
    const m=document.createElement("div");m.className="modal";
    m.innerHTML=`<div class="sheet cfoto" role="alertdialog" aria-modal="true" aria-label="La foto se ve ${que}"><h3>La foto se ve ${que}</h3><p>Así puede que no se lean bien los datos. ${q.oscura?"Busca más luz o usa el flash.":"Mantén el teléfono quieto y enfoca tocando la boleta en la pantalla."}</p>
      <div class="btns cfbtns"><label class="btn pri">${ESCRITORIO()?ICO_GAL:ICO_CAM}<span>${ESCRITORIO()?"Elegir otra":"Tomar otra"}</span><input class="vh" type="file" accept="image/*"${ESCRITORIO()?"":' capture="environment"'} data-retoma="1"></label><button class="btn" data-m="usar">Usar esta foto</button><button class="btn" data-m="no">Cancelar</button></div></div>`;
    document.body.appendChild(m);
    let hecho=false;const fin=v=>{if(hecho)return;hecho=true;m.remove();res(v)};
    m.addEventListener("change",e=>{e.stopPropagation();const f=e.target.files&&e.target.files[0];if(f)fin(f)});
    m.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-m]");if(e.target===m||(t&&t.dataset.m==="no"))fin("descartar");else if(t&&t.dataset.m==="usar")fin("usar")});
  });
}

/* ---- tipo de gasto según lo que ya se usó con el mismo comercio ---- */
function gastoHistorial(rut,excluirK){
  const n=normRut(rut);if(!n)return null;const cnt={};
  rendVals().forEach(r=>{if(!r||r.anulada)return;Object.values(r.docs||{}).forEach(x=>{
    if(!x||x.k===excluirK||!x.gasto||normRut(x.rut)!==n)return;
    const confirmado=(!x.gastoIA&&!x.gastoHist)||["revcont","aprobada","contabilizada"].includes(r.estado);
    if(confirmado)cnt[x.gasto]=(cnt[x.gasto]||0)+1})});
  const L=Object.entries(cnt).filter(([g])=>gastoDe({gasto:g})).sort((a,b)=>b[1]-a[1]);return L.length?L[0][0]:null;
}

/* ---- lectura original, para medir ---- */
/* v239: total que leyó la IA de la foto (antes de la v239, el que quedó al leer) */
const dTotIA=d=>{const le=d&&d.lectura;if(!le||le.estado!=="ok")return 0;const t=Math.round(num(le.totalIA!=null?le.totalIA:(le.leido&&le.leido.total)));return t>0?t:0};
const esTotManMsg=m=>/^Total cambiado a mano/.test(String(m||""));
function lecturaGuardar(d){
  if(!d.lectura)return;
  d.lectura.leido={tipo:d.tipo||"",emisor:d.emisor||"",rut:d.rut||"",folio:String(d.folio||""),fecha:d.fecha||"",total:num(d.total),neto:num(d.neto),iva:num(d.iva),gasto:d.gasto||"",glosa:d.glosa||""};
  d.lectura.timbre=!!d.timbre;
}
const LEC_CAMPOS=[["total","Total"],["fecha","Fecha"],["rut","RUT"],["folio","N° de documento"],["tipo","Tipo de documento"],["emisor","Comercio"],["gasto","Tipo de gasto"]];
function lecDistinto(k,a,b){
  if(k==="rut")return normRut(a)!==normRut(b);
  if(k==="total")return num(a)!==num(b);
  if(k==="emisor")return normTxt(String(a||"")).replace(/\W/g,"")!==normTxt(String(b||"")).replace(/\W/g,"");
  if(k==="folio")return String(a||"").replace(/\D/g,"")!==String(b||"").replace(/\D/g,"");
  return String(a||"")!==String(b||"");
}
function lecMedir(){
  const R={n:0,tim:0,rev:0,c:{}};LEC_CAMPOS.forEach(([k])=>R.c[k]=0);
  rendVals().forEach(r=>{if(!r||r.anulada||r.estado==="borrador")return;Object.values(r.docs||{}).forEach(d=>{
    const l=d&&d.lectura&&d.lectura.leido;if(!l)return;R.n++;if(d.lectura.timbre)R.tim++;if(d.lectura.revision)R.rev++;
    LEC_CAMPOS.forEach(([k])=>{if(lecDistinto(k,l[k],d[k]))R.c[k]++})})});
  return R;
}
function lecAdminHTML(lect){
  const R=lecMedir(),s=ADM.salud||{},pc=n=>R.n?Math.round(n*100/R.n)+" %":"–";
  const modelos=s.modeloLectura?`<p>Lee con <b>${esc(s.modeloLectura)}</b>${s.modeloRevision&&s.modeloRevision!=="no"?` y revisa las dudosas con <b>${esc(s.modeloRevision)}</b>`:""}.</p>`:"";
  const tabla=R.n?`<table class="lectab"><thead><tr><th>Dato</th><th>Corregido</th></tr></thead><tbody>${LEC_CAMPOS.map(([k,t])=>`<tr><td>${t}</td><td>${pc(R.c[k])}</td></tr>`).join("")}</tbody></table>
    <p class="note">De ${R.n} ${R.n===1?"documento enviado":"documentos enviados"} desde la v98: ${pc(R.tim)} con timbre del SII y ${pc(R.rev)} revisados por el segundo modelo.</p>`
    :`<p class="note">Todavía no hay documentos para medir: se cuentan los que se leen desde la v98 y ya se enviaron.</p>`;
  return `<div class="admit"><b>Lectura de boletas</b>${modelos}<p>Qué tanto corrige la gente lo que leyó la app, por dato.</p>${tabla}<p class="note">Lecturas automáticas este mes desde este teléfono: ${lect}.</p></div>`;
}

/* ---- escanear el timbre en vivo con la cámara ---- */
let ESC=null;
const lecPuedeEscanear=()=>!ESCRITORIO()&&!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia);
function lecFabAyudaHTML(){return lecPuedeEscanear()?`<p class="fabh">¿Tiene el código ancho del SII al pie? Boletas: basta con escanear el código. Facturas: mejor la foto completa, que también lee el código.</p>`:""}
function lecEscanerBotonHTML(){return lecPuedeEscanear()?`<button type="button" class="fabo" data-a="lecEscanear">${ICO_TIMBRE}<span>Escanear código del SII</span></button>`:""}
async function escanearTimbre(){
  if(!lecPuedeEscanear()){toast("Este equipo no permite escanear con la cámara. Saca una foto de la boleta.");return}
  if(typeof disFabAbrir==="function")disFabAbrir(false);
  if(ESC)ESC.cerrar();
  const m=document.createElement("div");m.className="modal escan";
  m.innerHTML=`<div class="esc" role="dialog" aria-modal="true" aria-label="Escanear el código del SII"><video class="esc-v" playsinline muted autoplay></video><div class="esc-marco" aria-hidden="true"><i></i></div>
    <div class="esc-pie"><p class="esc-t" aria-live="polite">Apunta al código ancho del pie de la boleta</p><p class="esc-s">Se lee solo. Que quepa completo dentro del recuadro, con buena luz.</p>
    <div class="esc-btns"><label class="btn esc-foto" hidden>${ICO_CAM}<span>Sacar foto</span><input class="vh" type="file" accept="image/*" capture="environment" data-fabrd="1"></label><button class="btn" data-m="no">Cancelar</button></div></div></div>`;
  document.body.appendChild(m);
  const v=m.querySelector("video"),txt=m.querySelector(".esc-t"),sub=m.querySelector(".esc-s"),btnFoto=m.querySelector(".esc-foto");
  let vivo=true,stream=null;
  const cerrar=()=>{vivo=false;try{if(stream)stream.getTracks().forEach(t=>t.stop())}catch(e){}m.remove();if(ESC&&ESC.m===m)ESC=null};
  ESC={m,cerrar};
  m.addEventListener("click",e=>{if(e.target.closest&&e.target.closest('[data-m="no"]'))cerrar()});
  btnFoto.querySelector("input").addEventListener("change",()=>setTimeout(cerrar,0));
  const sinCamara=(t,s)=>{txt.textContent=t;sub.textContent=s;btnFoto.hidden=false};
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1080}},audio:false})}
  catch(e){sinCamara("No se pudo abrir la cámara","Revisa el permiso de cámara de la app, o saca una foto de la boleta.");return}
  if(!vivo){stream.getTracks().forEach(t=>t.stop());return}
  v.srcObject=stream;try{await v.play()}catch(e){}
  let Z;try{Z=await zxCargar()}catch(e){sinCamara("El lector no está disponible","Se descarga la primera vez que hay señal. Mientras tanto, saca una foto de la boleta.");return}
  const c=document.createElement("canvas"),g=c.getContext("2d",{willReadFrequently:true}),t0=Date.now();let i=0,ayuda=false;
  while(vivo){
    if(v.readyState>=2&&v.videoWidth){
      const W=v.videoWidth,H=v.videoHeight,a=[0,2,-2][i++%3];if(c.width!==W||c.height!==H){c.width=W;c.height=H}
      g.setTransform(1,0,0,1,0,0);if(a){g.fillStyle="#fff";g.fillRect(0,0,W,H);g.translate(W/2,H/2);g.rotate(a*Math.PI/180);g.drawImage(v,-W/2,-H/2,W,H)}else g.drawImage(v,0,0,W,H);
      try{
        const rs=await Z.readBarcodes(g.getImageData(0,0,W,H),{formats:["PDF417"],tryHarder:true,maxNumberOfSymbols:1});
        const x=rs.find(y=>y.isValid),t=x&&timbreParse(x);
        if(t&&vivo){
          g.setTransform(1,0,0,1,0,0);g.drawImage(v,0,0,W,H);
          const blob=await new Promise(r=>c.toBlob(r,"image/jpeg",0.88));
          try{if(navigator.vibrate)navigator.vibrate(30)}catch(e){}
          m.classList.add("leido");txt.textContent="Código leído";await new Promise(r=>setTimeout(r,250));cerrar();
          if(blob)await disRendirArchivos([new File([blob],"timbre.jpg",{type:"image/jpeg"})],{timbre:t,escaneo:true});
          return;
        }
      }catch(e){console.warn("escaneo",e)}
      if(!ayuda&&Date.now()-t0>12000){ayuda=true;txt.textContent="¿No lo lee?";sub.textContent="Acércate un poco, evita reflejos o mejora la luz. También puedes sacar una foto de la boleta.";btnFoto.hidden=false}
    }
    await new Promise(r=>setTimeout(r,100));
  }
}

async function lecClick(A,b){
  if(A==="lecEscanear"){escanearTimbre();return true}
  return false;
}

/* ============================================================
   MÓDULO: Rendiciones (boletas y facturas de gastos de las personas)
   Una rendición por persona y mes. Flujo (v62): la persona envía → aprueba su jefatura → revisa Contabilidad → se contabiliza en FinnegansGO.
   La persona elige tipo de gasto y centro de costo; el motor contable traduce eso a cuenta, producto, partida, bien de uso y tercero,
   y arma el Excel de importación de asiento genérico de FinnegansGO (hoja IMPORTADOR, 28 columnas).
   ============================================================ */
const RD={root:"01RAJ2KQBLDIZGFMASZVCIDO2PGKXQW5VY",maeDir:"_maestros",maeFile:"maestros.json"};
const CAPAC_RUT="76459811-3";
/* v138 (B-15): Contabilidad mientras no se cargue la hoja Aprobadores: la lista que da el servidor (CORREOS_CONTAB) */
const contabDef=()=>rolesSrv().lista||[];
const UMBRAL_AF=500000; /* desde este monto se pregunta si es activo fijo */
const CTA_BLOQ={"410514":"está bloqueada","420501":"ya no se usa (va a 410517)","410101":"es Certificaciones (mano de obra es 410501)"};
const CTA_SIN_PROD=["110106","110105","110203","110111","210202"];
const CTA_CON_TER=["210201","210203","110106","110105","110203","110204"];
/* Centros de costo (reglas contables, sección 4). Coipomo siempre va a LCO-Reposición. El tercer dato sirve para filtrar bienes de uso. */
const CENTROS_DEF=[["9-0-8-90","Indirectos Administración",""],["9-0-2-90","Indirectos Leche",""],["LBV-0002","Bellavista","BELLAVISTA"],["CADENASSO-0002","Cadenasso Lechería","CADENASSO"],["CADENASSO-Reposición","Cadenasso Crianza / Reposición","CADENASSO"],["CIRUELILLO-0002","Ciruelillo","CIRUELILLO"],["LCO-Reposición","Coipomo (Reposición)","COIPOMO"],["LMT-0002","Mi Tierra","MI TIERRA"],["LRD-0002","Radales","RADALES"],["LSM-0002","San Miguel","SAN MIGUEL"],["LSM-Reposición","San Miguel Reposición","SAN MIGUEL"],["ROTATI-0002","Tronador (Rotativa)","TRONADOR|ROTATIVA"],["TRADICIONAL-0002","Tradicional","TRADICIONAL"],["CASA ANITA-0002","Casa Anita","CASA ANITA"],["3-1-3-01","San Francisco","SAN FRANCISCO"],["3-2-3-01","Paillaco","PAILLACO"],["1-1-3-01","Quichitue","QUICHITUE"]];
const CENTRO_ADM="9-0-8-90";
const PREDIO_CENTRO={"Bellavista":"LBV-0002","Cadenasso":"CADENASSO-0002","Casa Anita":"CASA ANITA-0002","Ciruelillo":"CIRUELILLO-0002","Coipomó":"LCO-Reposición","Mi Tierra":"LMT-0002","Radales":"LRD-0002","San Francisco":"3-1-3-01","San Miguel":"LSM-0002","Tradicional":"TRADICIONAL-0002","Tronador":"ROTATI-0002","Administración central":"9-0-8-90"};
const PARTIDAS_DEF={GGP000:"Gastos generales de producción",GGE000:"Gastos generales (Administración)",SIS000:"Sistemas",CCL000:"Combustibles y lubricantes",CRM000:"Reparación y mantención",MOB000:"Mano de obra",CEL000:"Energía eléctrica",SEG000:"Seguros",GBR000:"Bienes raíces",IMP000:"Impuestos",HAD000:"Honorarios de administración",REB000:"Rebaño",ACO000:"Alimentos comprados",LEC000:"Lechería",AVH000:"Arriendo de vehículos"};
/* Catálogo de tipos de gasto: lo que elige la persona. Cada tipo trae la imputación para centro productivo (41) y para Administración (42).
   cp/ca cuenta · pp/pa producto · parp/para partida · bu pide bien de uso · dist se puede repartir con la tabla de distribuciones
   c solo Contabilidad · fija la cuenta no depende del documento · ter "si" exige tercero, "no" lo deja vacío */
const TG=(id,n,cp,ca,pp,pa,parp,para,o)=>Object.assign({id,n,cp,ca,pp,pa:pa||pp,parp,para:para||parp},o||{});
const CATALOGO_DEF=[
 TG("peajes","Peajes / barcaza","410513","420408","SER026","","GGP000","GGE000",{g:"Viajes y traslados",ph:"Motivo del viaje"}),
 TG("colacion","Colación / almuerzo en terreno","410513","420408","SER026","","GGP000","GGE000",{g:"Viajes y traslados",ph:"Motivo y N° de personas"}),
 TG("estacionamiento","Estacionamiento","410513","420408","SER026","","GGP000","GGE000",{g:"Viajes y traslados",ph:"Motivo"}),
 TG("kilometraje","Kilometraje en vehículo propio","410513","420408","SER026","","GGP000","GGE000",{g:"Viajes y traslados",ph:"Origen, destino y km"}),
 TG("pasajes","Pasajes","410513","420408","SER026","","GGP000","GGE000",{g:"Viajes y traslados",ph:"Pasajero y destino"}),
 TG("alojamiento","Alojamiento","410513","420408","SER026","","GGP000","GGE000",{g:"Viajes y traslados",ph:"Motivo del viaje"}),
 TG("combustible","Combustible (bencina, petróleo, AdBlue)","410504","420408","COM008","","CCL000","CCL000",{g:"Vehículos y máquinas",ph:"Vehículo o máquina"}),
 TG("mant_tractor","Mantención tractor","410606","","SMA020","","CRM000","",{g:"Mantención",bu:1,ph:"Qué se reparó o compró"}),
 TG("mant_moto","Mantención moto","410605","","IMG003","","CRM000","",{g:"Mantención",bu:1,ph:"Qué se reparó o compró"}),
 TG("mant_vehiculo","Mantención camioneta / vehículo","410607","","SMA010","","CRM000","",{g:"Mantención",bu:1,ph:"Vehículo o patente"}),
 TG("mant_maquina","Mantención otras máquinas","410609","","IMG003","","CRM000","",{g:"Mantención",bu:1,ph:"Máquina y qué se hizo"}),
 TG("mant_infra","Mantención infraestructura (casas, salas, portones)","410603","","SMA053","","CRM000","",{g:"Mantención",bu:1,ph:"Casa o instalación"}),
 TG("mant_agua","Mantención redes de agua","410604","","SMA053","","CRM000","",{g:"Mantención",bu:1,ph:"Instalación"}),
 TG("ferreteria","Ferretería / mantención general","410608","","IMG003","","CRM000","",{g:"Mantención",bu:1,ph:"Para qué se usó"}),
 TG("sala","Insumos sala de ordeña","410200","","IMG004","","LEC000","",{g:"Operación",ph:"Qué se compró"}),
 TG("gas_op","Gas operativo (sala, ternerera)","410504","","SER038","","CCL000","",{g:"Operación",ph:"Instalación"}),
 TG("gas_casa","Gas casa huésped / trabajadores","410502","420102","SER038","","MOB000","MOB000",{g:"Personal",ph:"Casa"}),
 TG("celebracion","Celebración / beneficio al personal","410502","420102","GGE003","","MOB000","MOB000",{g:"Personal",ph:"Motivo"}),
 TG("ropa","Ropa de trabajo, EPP, botas, aseo del personal","410502","420102","GGE003","","MOB000","MOB000",{g:"Personal",ph:"Trabajador"}),
 TG("capacitacion","Capacitación / curso / examen","410502","420102","RRH001","","MOB000","MOB000",{g:"Personal",ph:"Participante y curso"}),
 /* G101 y G102 están inactivos en Finnegans: mientras se activan, Contabilidad indicó usar GGE002 (14-10-2026) */
 TG("cafeteria","Insumos de cafetería","410513","420408","GGE002","","GGP000","GGE000",{g:"Oficina"}),
 TG("papeleria","Papelería","410513","420406","GGE002","","GGP000","GGE000",{g:"Oficina"}),
 TG("oficina","Artículos de oficina / equipamiento menor","410513","420406","GGE002","","GGP000","GGE000",{g:"Oficina",ph:"Qué y para dónde"}),
 TG("comunicaciones","Internet, TV, telefonía, Starlink","410512","420401","SER036","SER008","GGP000","GGE000",{g:"Servicios",dist:1,ph:"Dispositivo o lugar"}),
 TG("electricidad","Energía eléctrica","410503","420403","SER011","","CEL000","CEL000",{g:"Servicios",ph:"N° de cliente o lugar"}),
 TG("software","Software y suscripciones (Claude, ChatGPT…)","410512","420402","GGE001","","SIS000","SIS000",{g:"Servicios",dist:1,ph:"Herramienta"}),
 TG("canva","Canva","410512","420401","GGE001","","GGE000","GGE000",{g:"Servicios"}),
 TG("notaria","Notaría / legal","410513","420308","GGE005","","GGE000","GGE000",{g:"Trámites",ph:"Trámite"}),
 TG("tramites","Trámites, TGR, permisos de circulación, multas","","420406","GGE001","","GGE000","GGE000",{g:"Trámites",ph:"Trámite"}),
 TG("estudios","Estudios del personal de Administración","","420406","GGE001","","GGE000","GGE000",{g:"Trámites",ph:"Institución y cuota"}),
 TG("otro","Otro (lo clasifica Contabilidad)","","","","","","",{g:"Otro",otro:1,ph:"Describe qué se compró y para qué"}),
 TG("seguros","Seguros","410608","420601","SEG002","","SEG000","SEG000",{g:"Solo Contabilidad",c:1}),
 TG("contribuciones","Contribuciones","420602","420602","IMP001","","GBR000","GBR000",{g:"Solo Contabilidad",c:1}),
 TG("arriendo_veh","Arriendo de vehículo","410517","410517","ARR004","","AVH000","AVH000",{g:"Solo Contabilidad",c:1}),
 TG("arriendo_casa","Arriendo casa Administración","","420405","ARR003","","GBR000","GBR000",{g:"Solo Contabilidad",c:1}),
 TG("otros_adm","Otros gastos de Administración / diferencias menores","","420610","GGE001","","GGE000","GGE000",{g:"Solo Contabilidad",c:1}),
 TG("finiquito","Finiquito","210202","210202","","","MOB000","MOB000",{g:"Solo Contabilidad",c:1,fija:1,ter:"no"}),
 TG("anticipo_sueldo","Anticipo de sueldo","110203","110203","","","MOB000","MOB000",{g:"Solo Contabilidad",c:1,fija:1,ter:"si"}),
 TG("anticipo_prov","Anticipo a proveedor","110204","110204","","","GGP000","GGE000",{g:"Solo Contabilidad",c:1,fija:1,ter:"si"}),
 TG("fondo_otro","Fondo entregado a otro colaborador","110106","110106","","","GGP000","GGE000",{g:"Solo Contabilidad",c:1,fija:1,ter:"si"})
];
/* tipos de gasto de las versiones anteriores a la v62 */
const GASTO_ANT={"Combustible":"combustible","Peajes y estacionamiento":"peajes","Alimentación":"colacion","Alojamiento":"alojamiento","Repuestos y mantención":"mant_maquina","Insumos veterinarios":"otro","Insumos agrícolas":"otro","Ferretería y materiales":"ferreteria","Oficina":"oficina","Otros":"otro"};
const TIPO_DOC={boleta:"Boleta",factura:"Factura",boleta_honorarios:"Boleta de honorarios",peaje:"Comprobante de peaje",nota_credito:"Nota de crédito",vale:"Ticket / vale / comprobante",otro:"Otro",km:"Kilometraje"};
/* v79: para rendir solo sirven facturas y boletas; «vale» y «otro» quedan solo para mostrar documentos antiguos */
const TIPOS_RENDIR=["boleta","factura","boleta_honorarios","peaje","nota_credito"]; /* v230: nota de crédito */
/* v110: el comprobante de peaje solo vale con el tipo de gasto «Peajes / barcaza» */
const GASTO_PEAJE="peajes";
const esGastoPeaje=d=>{const c=gastoDe(d);return !!c&&c.id===GASTO_PEAJE};
const pareceePeaje=t=>/peaje|autopista|autov[ií]a|concesionari|barcaza|transbordador|ruta\s*(5|68|78)|tag\b|p[oó]rtico/i.test(String(t||""));
const DOCABR={nota_credito:["NC","NC"],boleta:["BOLETA","BOLETAS"],factura:["FACT","FACTS"],boleta_honorarios:["BH","BH"],vale:["TICKET","TICKETS"],otro:["DOCUMENTO","DOCUMENTOS"],km:["KM","KM"]};
const RD_ESTADO={borrador:"Borrador",enviada:"En revisión de jefatura",revcont:"En revisión contable",aprobada:"Aprobada, por contabilizar",contabilizada:"Contabilizada",observada:"Con observaciones"};
let REND={},rdv=null,rdd=null,rdTab="mias",MAE=null,MAE_ETAG="";
/* v291: la solicitud de un fondo por rendir es un registro más de Rendiciones (tipo:"fondo"); rendVals() son las rendiciones sin ellas */
const sfEs=r=>!!r&&r.tipo==="fondo";
const rendVals=()=>Object.values(REND).filter(r=>r&&!sfEs(r));
const periodoActual=()=>today().slice(0,7);
/* v116: el nombre de cada mes se arma una vez */
const PERIODO_TXT=new Map();
const periodoTxt=p=>{if(PERIODO_TXT.has(p))return PERIODO_TXT.get(p);const t=periodoTxt0(p);PERIODO_TXT.set(p,t);return t};
const periodoTxt0=p=>{try{const [y,m]=p.split("-");return new Date(+y,+m-1,1).toLocaleDateString("es-CL",{month:"long",year:"numeric"}).replace(/^./,c=>c.toUpperCase())}catch(e){return p}};
/* dígito verificador que corresponde a los números del RUT (módulo 11) */
function rutDV(r){const c=String(r||"").replace(/[^0-9kK]/g,"").toUpperCase();if(c.length<2)return"";const num=c.slice(0,-1);let s=0,m=2;for(let i=num.length-1;i>=0;i--){s+=+num[i]*m;m=m===7?2:m+1}const r11=11-(s%11);return r11===11?"0":r11===10?"K":String(r11)}
const rutConDV=r=>{const c=String(r||"").replace(/[^0-9kK]/g,"").toUpperCase();return c.length<2?r:rutLimpio(c.slice(0,-1)+rutDV(c))};
function rutValido(r){const c=String(r||"").replace(/[^0-9kK]/g,"").toUpperCase();if(c.length<8)return false;const num=c.slice(0,-1),dv=c.slice(-1);let s=0,m=2;for(let i=num.length-1;i>=0;i--){s+=+num[i]*m;m=m===7?2:m+1}const r11=11-(s%11),dc=r11===11?"0":r11===10?"K":String(r11);return dc===dv}
const rutLimpio=r=>{const c=String(r||"").replace(/[^0-9kK]/g,"").toUpperCase();if(c.length<2)return c;const num=c.slice(0,-1),dv=c.slice(-1);return num.replace(/\B(?=(\d{3})+(?!\d))/g,".")+"-"+dv};
const normRut=r=>String(r||"").toUpperCase().replace(/[^0-9K]/g,"").replace(/^0+/,"");
/* texto para Finnegans: mayúsculas, sin tildes ni ñ */
const normTxt=t=>String(t||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toUpperCase().replace(/[^A-Z0-9 \-\/.,()&+:]/g," ").replace(/\s+/g," ").trim();

/* ---------- Maestros contables (Rendiciones/_maestros/maestros.json) ---------- */
const maeTiene=k=>!!(MAE&&MAE.archivos&&MAE.archivos[k]&&MAE[k]);
const catalogo=()=>(MAE&&Array.isArray(MAE.tipos)&&MAE.tipos.length?MAE.tipos:CATALOGO_DEF);
function gastoDe(d){if(!d||!d.gasto)return null;const C=catalogo();return C.find(t=>t.id===d.gasto)||C.find(t=>t.id===GASTO_ANT[d.gasto])||C.find(t=>t.n===d.gasto)||null}
function centrosSel(){const L=CENTROS_DEF.map(c=>({c:c[0],n:c[1]}));if(maeTiene("centros"))Object.entries(MAE.centros).forEach(([c,x])=>{if(c!=="LCO-0002"&&!L.some(y=>y.c===c))L.push({c,n:(x&&x.n)||c})});return L}
function centroNombre(c){const d=CENTROS_DEF.find(x=>x[0]===c);return d?d[1]:(maeTiene("centros")&&MAE.centros[c]?MAE.centros[c].n:(c||""))}
const centroExiste=c=>!!(CENTROS_DEF.some(x=>x[0]===c)||(maeTiene("centros")&&MAE.centros[c]));
const ctaNombre=c=>(maeTiene("cuentas")&&MAE.cuentas[c])||"";
const prodNombre=p=>(maeTiene("productos")&&MAE.productos[p])||"";
const partNombre=p=>PARTIDAS_DEF[p]||(maeTiene("partidas")&&MAE.partidas[p])||"";
const buNombre=b=>b==="OTROS"?"Otros (sin bien específico)":((maeTiene("bienes")&&MAE.bienes[b])||"");
/* Si un RUT tiene dos fichas en Finnegans (con y sin guion, con cero inicial o con espacios), se usa la de formato más limpio; las dos existen en Finnegans */
const puntajeCod=c=>(c===c.trim()?8:0)+(/-/.test(c)?4:0)+(/^\s*0/.test(c)?0:2)+(/\./.test(c)?0:1);
function orgsAgregar(map,codigo,nombre){const c=String(codigo==null?"":codigo);const n=normRut(c);if(!n||!/\d{6,}/.test(n))return;const prev=map[n];if(!prev||puntajeCod(c)>puntajeCod(prev[0]))map[n]=[c,String(nombre||"").trim()]}
/* RUT en formato Finnegans estándar (sin puntos, con guion) para mostrar lo que falta crear */
const rutFin=r=>{const c=String(r||"").replace(/[^0-9kK]/g,"").toUpperCase().replace(/^0+/,"");return c.length<2?c:c.slice(0,-1)+"-"+c.slice(-1)};
/* busca en Finnegans una organización por el nombre del emisor (para sugerir el RUT correcto) */
const normNom=t=>normTxt(t).replace(/[.,]/g," ").replace(/\b(S A|SA|SPA|LTDA|LIMITADA|EIRL|Y CIA|CIA)\b/g," ").replace(/\s+/g," ").trim();
function orgPorNombre(nombre){if(!maeTiene("orgs"))return null;const q=normNom(nombre);if(q.length<5)return null;
  const L=Object.values(MAE.orgs).map(o=>[o,normNom(o[1])]).filter(x=>x[1].length>=5);
  const r=L.find(x=>x[1]===q)||L.find(x=>x[1].startsWith(q+" ")||q.startsWith(x[1]+" "))||(q.length>=8?L.find(x=>x[1].includes(q)):null);return r?r[0]:null}
function orgPorRut(r){const n=normRut(r);if(!n||!maeTiene("orgs"))return null;return MAE.orgs[n]||null}
const distServicios=()=>Object.keys((MAE&&MAE.dist)||{});
const distTabla=s=>(MAE&&MAE.dist&&MAE.dist[s])||null;
const colabs=()=>(MAE&&Array.isArray(MAE.colab)?MAE.colab:[]);
const aprobadores=()=>(MAE&&Array.isArray(MAE.aprob)?MAE.aprob:[]);
/* v116: la lista de correos de cada colaborador se arma una vez (se usaba en cada tarjeta) */
const CORREOS_DE=new Map();
const correosDe=c=>{const s=String((c&&c.correo)||"");let L=CORREOS_DE.get(s);if(!L){L=Object.freeze(s.toLowerCase().split(/[\s,;]+/).filter(x=>/@/.test(x)));CORREOS_DE.set(s,L)}return L};
const meCorreo=()=>String((ME&&ME.correo)||"").toLowerCase();
const colabsDeCuenta=()=>{const m=meCorreo();return m?colabs().filter(c=>c.activo!==false&&correosDe(c).includes(m)):[]};
const colabPorRut=rut=>{const n=normRut(rut);return n?colabs().find(c=>normRut(c.rut)===n)||null:null};
/* v73: rendiciones creadas antes de cargar la lista de colaboradores quedaron sin RUT; se reconoce a la persona por su correo
   (solo si ese correo es de un único colaborador: las cuentas compartidas de predio siguen eligiendo quién rinde) */
const colabPorCorreo=co=>{co=String(co||"").toLowerCase();if(!/@/.test(co))return null;const L=colabs().filter(c=>c.activo!==false&&correosDe(c).includes(co));return L.length===1?L[0]:null};
const colabDe=r=>!(r&&r.persona)?null:r.persona.rut?colabPorRut(r.persona.rut):colabPorCorreo(r.persona.correo);
/* v74: las rendiciones enviadas sin jefatura quedaban directo en revisión contable.
   v199 (Benja: «Todos deberían tener jefatura»): ya no. Esperan en «Sin jefatura asignada» hasta que la lista de colaboradores les
   da una jefatura; entonces pasan a esa jefatura, con su aviso. Lo hace el teléfono de Contabilidad al sincronizar o al guardar la
   lista (el nombre de la función se mantiene: la llama index.html). Si la lista dice «Sin jefatura» (elegida a propósito), pasa a
   revisión contable, como antes. */
const SIN_JEF="Sin jefatura",sinJefDecidida=c=>!!(c&&normTxt(c.jefe)===normTxt(SIN_JEF));
function rdSinJefaturaADirecto(){if(!ME||!esContab())return;
  rendVals().forEach(r=>{if(!r||r.anulada||r.estado!=="enviada"||!sinJefatura(r)||r.aprobJef)return;
    const c=colabDe(r);if(sinJefDecidida(c)){r.estado="revcont";rdHist(r,"pasa directo a Contabilidad (sin jefatura)");r.actualizado=new Date().toISOString();saveRend(r);return}
    const j=c?jefaturaDe(c):null;if(!j||!j.correo||correosDe(c).includes(String(j.correo).toLowerCase()))return;
    r.jefatura=j;rdHist(r,"jefatura asignada",j.nombre||j.correo);r.actualizado=new Date().toISOString();saveRend(r);
    rdAvisar(r,"enviada","",{asignada:true}).catch(e=>console.warn("correo",e))})}
/* deja guardado el RUT en las rendiciones que no lo tienen (lo hace Contabilidad o la misma persona al abrir la app) */
function rdCompletarRut(){if(!colabs().length||!ME)return;
  rendVals().forEach(r=>{if(!r||r.anulada||!r.persona||r.persona.rut)return;if(!(esContab()||esMiaR(r)))return;
    const c=colabPorCorreo(r.persona.correo);if(!c||!c.rut)return;r.persona=Object.assign({},r.persona,{rut:c.rut});rdHist(r,"persona",`RUT ${c.rut} tomado de la lista de colaboradores`);r.actualizado=new Date().toISOString();saveRend(r)})}
function contabCorreos(){const l=aprobadores().filter(a=>a.rol==="cont").map(a=>a.correo).filter(Boolean);return l.length?l:contabDef()}
function contabNombres(){const l=aprobadores().filter(a=>a.rol==="cont").map(a=>a.nombre).filter(Boolean);return l.length?l.join(" o "):"Contabilidad"}
const esContab=()=>!!(ME&&(contabCorreos().includes(meCorreo())||esAdmin()));
/* Jefatura que aprueba: la columna puede traer un nombre (se busca su correo en Aprobadores o en Colaboradores) o directamente un correo */
function jefaturaDe(c){
  if(!c||!c.jefe||sinJefDecidida(c))return null;const j=String(c.jefe).trim(); /* v199: «Sin jefatura» elegida */
  if(/@/.test(j)){const co=j.toLowerCase();const a=aprobadores().find(x=>x.correo===co)||colabs().find(x=>correosDe(x).includes(co));return{nombre:a?a.nombre:co,correo:co}}
  const n=normTxt(j);const a=aprobadores().find(x=>normTxt(x.nombre)===n&&x.correo);if(a)return{nombre:a.nombre,correo:a.correo};
  const c2=colabs().find(x=>normTxt(x.nombre)===n&&correosDe(x).length);if(c2)return{nombre:c2.nombre,correo:correosDe(c2)[0]};
  return{nombre:j,correo:""};
}
async function rdMaeLocal(){try{if(IDB.db){const d=await IDB.get("remote","rend/maestros");if(d&&d.hora){MAE=d;MAE_ETAG=d.etag||""}}}catch(e){}}
async function rdMaePull(){
  if(!DB||navigator.onLine===false)return false;
  {const j=await odPedir("/od/maestros/leer",{etag:MAE?MAE_ETAG:""}); /* v196; v222: siempre por el servidor */
    if(j.vacio||j.igual)return false;const d=j.datos;d.etag=j.eTag;MAE=d;MAE_ETAG=j.eTag;try{if(IDB.db)await IDB.put("remote","rend/maestros",d)}catch(e){}return true}
}

/* ---------- Personas, roles y estados ---------- */
/* propia: la rendición es de quien está usando la app (por su cuenta o por su RUT en la lista de colaboradores) */
function esPropia(r){if(!ME||!r||!r.persona)return false;if(r.persona.id===ME.id)return true;if(r.persona.rut&&colabsDeCuenta().some(c=>normRut(c.rut)===normRut(r.persona.rut)))return true;return !r.persona.rut&&String(r.persona.correo||"").toLowerCase()===meCorreo()}
const esMiaR=r=>!!(ME&&r&&(esPropia(r)||(r.cuenta&&r.cuenta===meCorreo())));
const soyJefeDe=r=>!!(ME&&r&&r.jefatura&&r.jefatura.correo&&r.jefatura.correo===meCorreo());
const sinJefatura=r=>!(r&&r.jefatura&&r.jefatura.correo);
const puedeJefatura=r=>!!(r&&r.estado==="enviada"&&!esPropia(r)&&soyJefeDe(r)); /* v199: la que no tiene jefatura espera a que se le asigne (antes la aprobaba Contabilidad) */
/* v133 (M-15): quien la aprobó como jefatura no la aprueba también en Contabilidad */
const aprobeJef=r=>!!(ME&&r&&r.aprobJef&&r.aprobJef.por&&r.aprobJef.por.id===ME.id);
const correoAprobJef=r=>r&&r.aprobJef&&r.jefatura&&r.jefatura.correo?String(r.jefatura.correo).toLowerCase():"";
/* v211: con «Contabilidad revisa sus propias rendiciones» (MAE.autoCont.on, mientras falta alguien en Contabilidad) */
const rdAutoCont=()=>!!(MAE&&MAE.autoCont&&MAE.autoCont.on);
const contPropiaOk=r=>!esPropia(r)||rdAutoCont();
const puedeContab=r=>!!(r&&r.estado==="revcont"&&esContab()&&contPropiaOk(r)&&!aprobeJef(r));
const puedeContabilizar=r=>!!(r&&r.estado==="aprobada"&&esContab());
const editaPersona=r=>!!(r&&esMiaR(r)&&(r.estado==="borrador"||r.estado==="observada"));
const rdRO=r=>!(editaPersona(r)||puedeContab(r));
const rdParaMi=()=>rendVals().filter(r=>!r.anulada&&(puedeJefatura(r)||puedeContab(r)));
const misRend=()=>rendVals().filter(r=>!r.anulada&&esMiaR(r)).sort((a,b)=>String(b.periodo).localeCompare(String(a.periodo))||String(a.persona&&a.persona.nombre).localeCompare(String(b.persona&&b.persona.nombre)));
/* v76: varias rendiciones por persona en el mismo mes. Mientras una está en borrador (u observada) se sigue agregando a esa;
   cuando ya se envió, se puede empezar otra (N°2, N°3…) */
const rdEditable=r=>r&&(r.estado==="borrador"||r.estado==="observada");
/* v135: para el botón de volver (no cabe «Octubre de 2026»): el mes, con el año si no es el actual */
const rdTituloCorto=r=>{const [y,m]=String(r.periodo||"").split("-");const mes=FD_MESL[(+m||1)-1]||"";const t=mes.charAt(0).toUpperCase()+mes.slice(1)+(y&&y!==today().slice(0,4)?" "+y:"");return t+((r.n||1)>1?` · N°${r.n}`:"")};
const rdTitulo=r=>periodoTxt(r.periodo)+((r.n||1)>1?` · N°${r.n}`:"");
const rdMismaPersona=(r,c)=>c?normRut(r.persona&&r.persona.rut)===normRut(c.rut):!(r.persona&&r.persona.rut);
const rdAbiertaDe=(p,c)=>misRend().find(r=>r.periodo===p&&rdMismaPersona(r,c)&&rdEditable(r))||null;
const rdSiguienteN=(p,c)=>1+Math.max(0,...rendVals().filter(r=>!r.anulada&&r.periodo===p&&(c?normRut(r.persona&&r.persona.rut)===normRut(c.rut):(r.persona&&ME&&r.persona.id===ME.id))).map(r=>r.n||1));
function nuevaRend(p,c){const per=c?{id:"rut:"+normRut(c.rut),nombre:c.nombre,correo:meCorreo(),rut:c.rut}:{id:ME.id,nombre:ME.nombre,correo:ME.correo,rut:""};
  return{id:uid(),_col:"rendiciones",persona:per,cuenta:meCorreo(),periodo:p,estado:"borrador",docs:{},hist:[],creadoPor:yo(),creado:new Date().toISOString(),actualizado:new Date().toISOString()}}
/* v111: rendiciones propias en borrador, sin documentos y nunca enviadas (sin historial): se borran al volver a la lista.
   Antes «Nueva rendición» las guardaba vacías y no se pueden eliminar a mano. */
const rdVacia=r=>!!r&&!r.anulada&&r.estado==="borrador"&&!Object.keys(r.docs||{}).length&&!(r.hist||[]).length&&esMiaR(r);
async function rdPurgarVacias(){
  for(const r of rendVals()){if(!rdVacia(r)||(rdv&&rdv.id===r.id))continue;
    clearTimeout(LT[r.id]);delete LT[r.id];delete REND[r.id];delete LOCAL[r.id];try{await localDel(r.id)}catch(e){}
    try{if(REMOTE.rendiciones&&REMOTE.rendiciones[r.id]){delete REMOTE.rendiciones[r.id];delete ETAGS[rkey("rendiciones",r.id)];if(IDB.db)IDB.del("remote",rkey("rendiciones",r.id)).catch(()=>{})}}catch(e){}
    if(DB)colaBorrar("rendiciones/"+r.id,r)}
  if(DB&&DELQ.size)schedSync(500);status()}
/* v119: quien rinde elimina su rendición en borrador o devuelta; Contabilidad anula la que no esté contabilizada.
   El registro no se borra: queda anulada (motivo y quién) y fuera de las listas, del fondo por rendir y del Excel. */
const rdPuedeEliminar=r=>!!r&&!r.anulada&&editaPersona(r);
const rdPuedeAnular=r=>!!r&&!r.anulada&&esContab()&&r.estado!=="contabilizada"&&!editaPersona(r);
/* v136 (M-19): la anulada o eliminada muestra quién, cuándo y por qué; Contabilidad la puede restaurar */
function rdAnuladaHTML(r){const x=r.anulada;return `<div class="info netbox"><b>${x.eliminada?"Eliminada por quien rinde":"Anulada"}</b> por ${esc(quien(x.por))} el ${esc(fmtD(x.fecha))}${x.motivo?`: ${esc(x.motivo)}`:""}.</div>${esContab()?`<div class="btns"><button class="btn" data-a="rdRestaurar">Restaurar rendición</button></div>`:""}`}
function rdElimHTML(r){if(r&&r.anulada)return rdAnuladaHTML(r);return rdPuedeEliminar(r)?`<div class="btns"><button class="btn danger" data-a="rdEliminar">Eliminar rendición</button></div>`
  :rdPuedeAnular(r)?`<div class="btns"><button class="btn danger" data-a="rdAnular">Anular rendición</button></div>`:""}
/* v133 (M-14): huella de los documentos y sus montos, para saber si cambiaron desde que Contabilidad la devolvió */
const rdHuella=r=>docsDe(r).map(d=>d.k+":"+Math.round(num(d.total)||0)).sort().join("|");
function rdCambioDesdeDev(r){
  if(r.huellaDev!=null)return rdHuella(r)!==r.huellaDev;
  const f=(r.hist||[]).filter(h=>h.a==="devuelta"&&h.fecha).map(h=>h.fecha).sort().pop();  /* devuelta antes de la v133 */
  return !!f&&docsDe(r).some(d=>String(d.creado||"")>f);
}
const rdNumAs=a=>{const s=String(a||"").trim();return /^\d/.test(s)?"N° "+s:s}; /* v163: «AG - 3900» (FinnegansGO) o «N° 123» (escrito a mano) */
const rdHist=(r,a,nota)=>{(r.hist=r.hist||[]).push({a,por:yo(),fecha:new Date().toISOString(),nota:nota||""})};
/* ---------- Avisos por correo (v78) ----------
   Salen desde la cuenta Microsoft de quien hace la acción (permiso delegado Mail.Send).
   Si no hay señal quedan en cola; si falta el permiso, se ofrece abrir el correo con el mensaje listo. */
const CORREO_K="actas-correos-pend",ABRIR_K="actas-abrir-rd";
const appURL=()=>location.origin+location.pathname.replace(/index\.html$/,"");
const linkRend=r=>appURL()+"?rd="+encodeURIComponent(r.id);
const primerNombre=s=>String(s||"").trim().split(/\s+/)[0]||"";
function correosPersona(r){const s=new Set();[r.cuenta,r.persona&&r.persona.correo].concat(correosDe(colabDe(r))).forEach(x=>{x=String(x||"").toLowerCase().trim();if(/@/.test(x))s.add(x)});return [...s]}
function nombreDeCorreo(c){const a=aprobadores().find(x=>x.correo===c&&x.nombre);if(a)return a.nombre;const k=colabs().find(x=>correosDe(x).includes(c));return k?k.nombre:c}
function listaNombres(L){const n=[...new Set(L)];return n.length<2?(n[0]||""):n.slice(0,-1).join(", ")+" y "+n[n.length-1]}
/* a quién le toca saber: enviada → jefatura (o Contabilidad si no tiene: v74 la manda directo a revisión contable); aprobada por jefatura o reenviada a Contabilidad → Contabilidad; devuelta o aprobada → la persona */
function rdDestinos(r,ev){
  let L=[];
  if(ev==="enviada")L=r.estado==="revcont"||!(r.jefatura&&r.jefatura.correo)?contabCorreos():[r.jefatura.correo];
  else if(ev==="aprobJef"||ev==="reenvCont"){const aj=correoAprobJef(r);L=contabCorreos().filter(x=>String(x||"").toLowerCase()!==aj)} /* v133 (M-15) */
  else if(ev==="devuelta"||ev==="aprobada"||ev==="pagado")L=correosPersona(r); /* v291: pagado, de un fondo */
  const me=meCorreo();return [...new Set(L.map(x=>String(x||"").toLowerCase().trim()))].filter(x=>/@/.test(x)&&x!==me);
}
function rdCorreo(r,ev,op){
  if(sfEs(r))return sfCorreo(r,ev); /* v291 */
  op=op||{};const para=rdDestinos(r,ev);if(!para.length)return null;
  const per=rdTitulo(r),perm=periodoTxt(r.periodo).toLowerCase()+((r.n||1)>1?` (N°${r.n})`:""),nom=(r.persona&&r.persona.nombre)||"",D=docsDe(r),tot=fmtP(totalRend(r)),act=(ME&&(ME.nombre||ME.correo))||"";
  const aPersona=ev==="devuelta"||ev==="aprobada";
  const aCont=ev==="enviada"&&(r.estado==="revcont"||!(r.jefatura&&r.jefatura.correo));
  const nombres=aPersona?nom:ev==="enviada"&&!aCont?(r.jefatura.nombre||nombreDeCorreo(para[0])):listaNombres(para.map(nombreDeCorreo));
  const saludo=aPersona?primerNombre(nom):para.length===1?primerNombre(nombres):"";
  let asunto="",intro="",accion="",detalle=[],queAccion="";
  if(ev==="enviada"&&aCont&&r.estado==="enviada"){asunto=`Rendición sin jefatura asignada: ${nom} · ${per} · ${tot}`; /* v199 */
    intro=`${nom} ${op.corregida?"corrigió y volvió a enviar":"envió"} su rendición de ${perm}, pero no tiene jefatura en la lista de colaboradores. Asígnala en Rendiciones › Contabilidad › Maestros contables › Colaboradores y aprobadores: la rendición pasa sola a esa jefatura.`;accion="Ver la rendición";queAccion="La rendición quedó enviada"}
  else if(ev==="enviada"&&aCont){asunto=`${op.corregida?"Rendición corregida para revisión contable":"Rendición para revisión contable"}: ${nom} · ${per} · ${tot}`;
    intro=op.corregida?`${nom} corrigió y volvió a enviar su rendición de ${perm} a revisión contable.`:`${nom} envió su rendición de ${perm} directo a revisión contable (no tiene jefatura asignada).`;accion="Revisar la imputación";queAccion="La rendición quedó enviada"}
  else if(ev==="enviada"){asunto=`${op.corregida?"Rendición corregida por aprobar":"Rendición por aprobar"}: ${nom} · ${per} · ${tot}`;
    const tu=para.length>1?"para aprobación":"para tu aprobación";intro=op.asignada?`Contabilidad asignó la jefatura de ${nom} en la lista de colaboradores: su rendición de ${perm} queda ${tu}.`:op.corregida?`${nom} corrigió y volvió a enviar su rendición de ${perm} ${tu}.`:`${nom} envió su rendición de ${perm} ${tu}.`;accion="Revisar y aprobar";queAccion="La rendición quedó enviada"}
  else if(ev==="aprobJef"){asunto=`Rendición para revisión contable: ${nom} · ${per} · ${tot}`;intro=`${act} aprobó la rendición de ${nom} de ${perm}. Ahora queda en revisión contable.`;accion="Revisar la imputación";queAccion="La rendición quedó aprobada"}
  else if(ev==="reenvCont"){asunto=`Rendición corregida para revisión contable: ${nom} · ${per} · ${tot}`;intro=`${nom} corrigió su rendición de ${perm} y la volvió a enviar a revisión contable.`;accion="Revisar la imputación";queAccion="La rendición quedó reenviada"}
  else if(ev==="devuelta"){asunto=`Tu rendición de ${perm} fue devuelta con observaciones`;intro=`${act} devolvió tu rendición de ${perm}. Revisa las observaciones, corrige y vuelve a enviarla.`;accion="Ver las observaciones";queAccion="La rendición quedó devuelta";
    if(r.comentario)detalle.push(["Comentario",r.comentario]);
    D.filter(d=>d.estadoRev==="obs").forEach(d=>detalle.push([`${d.emisor||TIPO_DOC[d.tipo]||"Documento"}${d.fecha?" · "+fmtD(d.fecha):""}${num(d.total)?" · "+fmtP(num(d.total)):""}`,(d.obsRev||"Revisar este documento.")+(RDC_DE_CAMPO[d.obsCampo]?` (dato: ${RDC_DATO[RDC_DE_CAMPO[d.obsCampo]][1]})`:"")]))}
  else if(ev==="aprobada"){asunto=`Tu rendición de ${perm} fue aprobada`;intro=`${act} aprobó la revisión contable de tu rendición de ${perm}. Ya no tienes que hacer nada más.`;accion="Ver la rendición";queAccion="La imputación quedó aprobada"}
  else return null;
  /* v83: la notificación lleva un título corto y una línea */
  const pTit=ev==="enviada"?(aCont?(op.corregida?"Rendición corregida para revisión contable":"Rendición para revisión contable"):(op.corregida?"Rendición corregida por aprobar":"Rendición por aprobar")):ev==="aprobJef"?"Rendición para revisión contable":ev==="reenvCont"?"Rendición corregida para revisión contable":ev==="devuelta"?"Tu rendición fue devuelta":"Tu rendición fue aprobada";
  const pTxt=ev==="devuelta"?`${act} devolvió tu rendición de ${perm} con observaciones. Corrígela y vuelve a enviarla.`:ev==="aprobada"?`${act} aprobó tu rendición de ${perm}. No tienes que hacer nada más.`:`${nom} · ${per} · ${tot}`;
  const link=linkRend(r);
  const fila=(k,v)=>`<tr><td style="padding:6px 12px 6px 0;color:#5B6F84;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;color:#17324D;font-weight:600">${esc(v)}</td></tr>`;
  const resumen=[["Persona",nom],["Período",per],["Documentos",String(D.length)],["Total",tot]];
  const html=`<div style="font-family:Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.5;color:#17324D;max-width:560px">
<p style="margin:0 0 12px">${saludo?`Hola ${esc(saludo)}:`:"Hola:"}</p>
<p style="margin:0 0 16px">${esc(intro)}</p>
<table style="border-collapse:collapse;margin:0 0 16px">${resumen.map(x=>fila(x[0],x[1])).join("")}</table>
${detalle.length?`<div style="margin:0 0 16px;padding:12px 14px;background:#FBF3E4;border-left:4px solid #B7791F;border-radius:6px"><p style="margin:0 0 6px;font-weight:700">Observaciones</p>${detalle.map(x=>`<p style="margin:0 0 6px"><b>${esc(x[0])}:</b> ${esc(x[1])}</p>`).join("")}</div>`:""}
<p style="margin:0 0 20px"><a href="${esc(link)}" style="display:inline-block;background:#1F4E79;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700">${esc(accion)}</a></p>
<p style="margin:0;color:#5B6F84;font-size:13px">Aviso de la app Puduhue Terreno. Si respondes este correo, le llega a ${esc(act)}.</p></div>`;
  const texto=[saludo?`Hola ${saludo}:`:"Hola:","",intro,"",...resumen.map(x=>`${x[0]}: ${x[1]}`),...(detalle.length?["","Observaciones:",...detalle.map(x=>`- ${x[0]}: ${x[1]}`)]:[]),"",`${accion}: ${link}`].join("\n");
  return{id:uid(),cuenta:meCorreo(),ev,rid:r.id,para,nombres,asunto,html,texto,queAccion,push:{titulo:pTit,texto:pTxt},creado:new Date().toISOString()};
}
async function tokenCorreo(){
  if(!MSAL||!CUENTA)throw{code:"auth"};
  try{return (await MSAL.acquireTokenSilent({scopes:["Mail.Send"],account:CUENTA})).accessToken}
  catch(e){const c=String((e&&(e.errorCode||e.message))||"");throw{code:/network|no_network|failed to fetch/i.test(c)?"network":"permiso",detail:c}}
}
async function enviarCorreo(m){
  if(navigator.onLine===false)throw{code:"network"};
  const tk=await tokenCorreo();let res;
  try{res=await fetch(M365.graph+"/me/sendMail",{method:"POST",headers:{Authorization:"Bearer "+tk,"Content-Type":"application/json"},body:JSON.stringify({message:{subject:m.asunto,body:{contentType:"HTML",content:m.html},toRecipients:m.para.map(a=>({emailAddress:{address:a}}))},saveToSentItems:true})})}catch(e){throw{code:"network"}}
  if(res.status===202||res.ok)return true;
  let d="";try{d=(await res.json()).error.code||""}catch(e){}
  throw{code:res.status===401||res.status===403?"permiso":"graph",status:res.status,detail:d};
}
const mailtoDe=m=>`mailto:${m.para.join(",")}?subject=${encodeURIComponent(m.asunto)}&body=${encodeURIComponent(m.texto)}`;
function correosPend(){try{const L=JSON.parse(localStorage.getItem(CORREO_K)||"[]");return Array.isArray(L)?L:[]}catch(e){return[]}}
function guardarCorreosPend(L){try{L.length?localStorage.setItem(CORREO_K,JSON.stringify(L)):localStorage.removeItem(CORREO_K)}catch(e){}}
/* aviso de una acción: msg es el mensaje de la acción, al que se le suma a quién se avisó */
/* v133 (M-04): el aviso sale solo cuando el cambio ya está en OneDrive y la versión de OneDrive sigue en ese estado.
   true: se puede enviar · null: todavía no se sube · false: otro teléfono la cambió (no se envía) */
function rdAvisoVigente(m){
  if(!m||!m.rid||!m.est||!DB)return true;   /* avisos de antes de la v133 */
  if(LOCAL[m.rid]||LT[m.rid])return null;
  const r=(REMOTE.rendiciones||{})[m.rid];if(!r)return REND[m.rid]?null:false;
  return !r.anulada&&r.estado===m.est&&(!m.hf||(r.hist||[]).some(h=>h.fecha===m.hf));
}
async function rdEsperarSubida(id,ms){
  if(!DB)return true;const t0=Date.now();schedSync(50);
  while(Date.now()-t0<ms){if(navigator.onLine===false)return false;if(!LOCAL[id]&&!LT[id]&&REMOTE.rendiciones&&REMOTE.rendiciones[id])return true;await new Promise(res=>setTimeout(res,300))}
  return false;
}
const correoPendCambiar=(id,f)=>guardarCorreosPend(correosPend().map(x=>x.id===id?f(x):x).filter(Boolean));
async function rdAvisar(r,ev,msg,op){
  setTimeout(()=>rdAgendaPublicar(true).catch(()=>{}),1500); /* v84: el servidor queda al día para los recordatorios */
  let m=null;try{m=rdCorreo(r,ev,op)}catch(e){console.warn("correo",e)}
  if(!m){if(msg)disAviso(ev,msg);return}
  if(msg)disAviso(ev,msg);
  /* v133 (M-04): queda en la cola (por si la app se cierra) y sale después de subir el cambio */
  m.est=r.estado;m.hf=((r.hist||[]).slice(-1)[0]||{}).fecha||"";m.esperando=Date.now();guardarCorreosPend(correosPend().concat([m]));
  if(!(await rdEsperarSubida(r.id,20000))){correoPendCambiar(m.id,x=>Object.assign(x,{esperando:0}));toast(`${msg?msg+" ":""}El aviso a ${m.nombres} sale cuando la rendición quede guardada en OneDrive${navigator.onLine===false?" (al volver la señal)":""}.`);return}
  const v=rdAvisoVigente(m);
  if(v===false){correoPendCambiar(m.id,()=>null);toast(`No se envió el aviso a ${m.nombres}: la rendición se cambió en otro teléfono.`);return}
  if(!correosPend().some(x=>x.id===m.id))return; /* ya lo envió la cola */
  correoPendCambiar(m.id,()=>null);
  const pp=pushAviso(m); /* v83: la notificación sale en paralelo al correo */
  try{await enviarCorreo(m);const pr=await Promise.race([pp,new Promise(res=>setTimeout(()=>res(null),4000))]);toast(`${msg?msg+" ":""}Se avisó por correo${pr&&pr.enviadas?" y con una notificación":""} a ${m.nombres}.`)}
  catch(e){
    const temporal=e&&e.code==="graph"&&(e.status===429||e.status>=500); /* v133 (B-08): error temporal de Microsoft: se reintenta */
    if(e&&e.code==="network"||temporal){const pr=await pp;delete m.esperando;if(pr&&pr.enviadas)m.pushHecho=true;if(temporal)m.intentos=1;guardarCorreosPend(correosPend().concat([m]));toast(`${msg?msg+" ":""}El aviso por correo a ${m.nombres} sale ${temporal?"en un rato (Microsoft no respondió)":"cuando vuelva la señal"}.`);return}
    console.warn("correo",e);{const t=$(".toast");if(t)t.remove()}
    if(await ask("No se pudo avisar por correo",`${m.queAccion}, pero la app no pudo mandar el aviso a ${m.nombres}${e&&e.code==="permiso"?" (falta autorizar el permiso de correo en Microsoft)":""}. ¿Abrimos tu correo con el mensaje listo para que lo envíes tú?`,"Abrir mi correo",false,"","Ahora no"))location.href=mailtoDe(m);
  }
}
let ENVIANDO_CORREOS=false;
async function enviarCorreosPend(){
  if(ENVIANDO_CORREOS||navigator.onLine===false||!CUENTA)return;
  const L=correosPend();if(!L.length)return;ENVIANDO_CORREOS=true;const listos=new Set(),notif=new Set(),reint=new Set();
  try{for(const m of L){
      if(m.cuenta!==meCorreo())continue;  /* v132 (M-23): quedó de otra cuenta: no se manda a su nombre; espera a que vuelva a entrar */
      if(m.esperando&&Date.now()-m.esperando<60000)continue; /* v133: lo está enviando la acción que lo creó */
      /* v133 (M-04): solo cuando el cambio ya está en OneDrive y sigue en ese estado */
      const v=rdAvisoVigente(m);if(v===null)continue;
      if(v===false){listos.add(m.id);toast(`No se envió el aviso a ${m.nombres}: la rendición se cambió en otro teléfono.`);continue}
      if(!m.pushHecho&&await pushAviso(m))notif.add(m.id);
      try{await enviarCorreo(m);listos.add(m.id);toast(`Se avisó por correo a ${m.nombres}.`)}
      catch(e){if(e&&e.code==="network")break;
        /* v133 (B-08): error temporal de Microsoft (429 o 5xx): queda en la cola y se reintenta, hasta 5 veces */
        if(e&&e.code==="graph"&&(e.status===429||e.status>=500)&&(m.intentos||0)<4){reint.add(m.id);console.warn("correo pendiente, se reintenta",e);break}
        listos.add(m.id);console.warn("correo pendiente",e);toast(`No se pudo mandar el aviso por correo a ${m.nombres}.`)}}}
  finally{guardarCorreosPend(correosPend().filter(x=>!listos.has(x.id)).map(x=>Object.assign(x,notif.has(x.id)?{pushHecho:true}:{},reint.has(x.id)?{intentos:(x.intentos||0)+1}:{})));ENVIANDO_CORREOS=false}
}
/* ---------- v84: agenda de pendientes para los recordatorios automáticos ----------
   Cada vez que la app sincroniza (o alguien hace una acción en una rendición), le deja al servidor un resumen de lo
   pendiente: qué rendiciones esperan aprobación y desde cuándo, y cuáles siguen sin enviar. El servidor revisa ese
   resumen los días hábiles a las 9:00 y manda los recordatorios. */
const AGENDA_K="actas-agenda-h",ABRIR_TAB_K="actas-abrir-rdtab";
const ENTRA_ESTADO={enviada:["enviada"],revcont:["aprobada por jefatura","reenviada a Contabilidad","enviada directo a Contabilidad (sin jefatura)","pasa directo a Contabilidad (sin jefatura)","vuelve a revisión contable"],observada:["devuelta"]};
function rdDesde(r){
  const L=ENTRA_ESTADO[r.estado]||[];const h=(r.hist||[]).filter(x=>L.includes(x.a)&&x.fecha).map(x=>x.fecha).sort();
  if(h.length)return h[h.length-1];
  if(r.estado==="revcont"&&r.aprobJef&&r.aprobJef.fecha)return r.aprobJef.fecha+"T12:00:00Z";
  if(r.enviada)return r.enviada+"T12:00:00Z";
  return r.actualizado||"";
}
function rdAgenda(){
  const aprobar=[],enviar=[];
  rendVals().forEach(r=>{
    if(!r||r.anulada)return;const per=r.persona||{},propios=correosPersona(r);
    if(r.estado==="enviada"||r.estado==="revcont"){
      const cont=r.estado==="revcont"||sinJefatura(r);
      const aj=r.estado==="revcont"?correoAprobJef(r):"";
      const para=(cont?contabCorreos():[r.jefatura.correo]).map(x=>String(x||"").toLowerCase()).filter(x=>/@/.test(x)&&(!propios.includes(x)||(cont&&rdAutoCont()))&&x!==aj); /* nadie aprueba lo propio ni los dos pasos (v133); v211: salvo con autoCont */
      if(para.length)aprobar.push({para,rid:r.id,rol:cont?"cont":"jef",persona:per.nombre||"",periodo:r.periodo,total:fmtP(totalRend(r)),desde:rdDesde(r)});
    }else if(rdEditable(r)){
      const n=docsDe(r).length;if(!n&&r.estado!=="observada")return;
      enviar.push({para:propios,rid:r.id,estado:r.estado,persona:per.nombre||"",periodo:r.periodo,docs:n,total:fmtP(totalRend(r)),desde:r.estado==="observada"?rdDesde(r):""});
    }
  });
  /* v296: los fondos por aprobar o por contabilizar también tienen recordatorio (el servidor v243.11 los nombra «Fondo…») */
  try{sfTodos().forEach(f=>{if(f.estado!=="enviada"&&f.estado!=="revcont")return;const cont=f.estado==="revcont"||!(f.jefatura&&f.jefatura.correo),propios=correosPersona(f),aj=f.estado==="revcont"?correoAprobJef(f):"";
    const para=(cont?contabCorreos():[f.jefatura.correo]).map(x=>String(x||"").toLowerCase()).filter(x=>/@/.test(x)&&(!propios.includes(x)||(cont&&rdAutoCont()))&&x!==aj);
    if(para.length)aprobar.push({para,rid:f.id,rol:cont?"cont":"jef",persona:(f.persona&&f.persona.nombre)||"",periodo:f.periodo,total:fmtP(sfMonto(f)),desde:(f.estado==="revcont"&&f.aprobJef&&f.aprobJef.fecha)||f.enviada||"",fondo:true})})}catch(e){console.warn("agenda de fondos",e)}
  return{aprobar,enviar};
}
const hashTxt=s=>{let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return String(h>>>0)};
let AGENDA_ENVIANDO=false;
async function rdAgendaPublicar(forzar){
  if(AGENDA_ENVIANDO||!CUENTA||!loaded||navigator.onLine===false||!PWA)return false;
  if(!esContab())return false; /* v134 (M-20): el servidor la acepta solo de Contabilidad y el administrador */
  /* solo con datos recién sincronizados, para no pisar la agenda con una copia vieja */
  if(!forzar&&(!SYNC_INFO.ultima||Date.now()-Date.parse(SYNC_INFO.ultima)>15*60e3))return false;
  if(SIN_ACCESO.rendiciones)return false; /* v281: si la sincronización no pudo leer Rendiciones, la copia puede ser vieja */
  const ag=rdAgenda(),h=hashTxt(JSON.stringify(ag));let prev=null;try{prev=JSON.parse(localStorage.getItem(AGENDA_K)||"null")}catch(e){}
  if(!forzar&&prev&&prev.h===h&&Date.now()-prev.t<6*3600e3)return false;
  AGENDA_ENVIANDO=true;
  try{await pushFetch("agenda",ag);try{localStorage.setItem(AGENDA_K,JSON.stringify({h,t:Date.now()}))}catch(e){}return true}
  catch(e){console.warn("agenda",e);return false}
  finally{AGENDA_ENVIANDO=false}
}
/* administrador: ver y probar los recordatorios */
async function rdRecVer(){
  if(navigator.onLine===false){toast("Sin señal: inténtalo con conexión.");return}
  toast("Consultando…");await rdAgendaPublicar(true);
  let j;try{j=await pushFetch("recordatorios")}catch(e){toast(e&&e.status===403?"Solo el administrador de la app puede ver los recordatorios.":"No se pudo consultar el servidor.");return}
  {const t=$(".toast");if(t)t.remove()}
  const u=j.estado&&j.estado.ultimo,P=j.proximos||{},N=P.notificaciones||[];
  const ult=u?(u.nota?`${fmtD(u.fecha)}: ${u.nota}`:`${fmtD(u.fecha)}: ${u.notificaciones} ${u.notificaciones===1?"recordatorio":"recordatorios"}, ${u.enviadas} ${u.enviadas===1?"entregado":"entregados"} en teléfonos${u.sinEquipos?` (${u.sinEquipos} sin notificaciones activas)`:""}`):"todavía no hay envíos";
  const m=document.createElement("div");m.className="modal";
  m.innerHTML=`<div class="sheet" role="dialog" aria-modal="true" aria-label="Recordatorios"><h3>Recordatorios del ${esc(fmtD(P.fecha||""))} a las 9:00</h3>
    <p class="note" style="margin-top:0">Último envío: ${esc(ult)}.</p>
    ${N.length?`<div class="list">${N.map(n=>`<div class="info" style="margin:0 0 8px"><b>${esc(n.titulo)}</b><br>${esc(n.texto)}<br><span class="hint">Para: ${esc(nombreDeCorreo(n.para))}</span></div>`).join("")}</div>`:`<div class="empty">Con lo pendiente hoy, ese día no sale ningún recordatorio.</div>`}
    <p class="note">Solo les llegan a quienes tienen las notificaciones activas. Los correos de aviso de cada paso siguen igual.</p>
    <div class="btns"><button class="btn pri" data-m="close" style="flex:1">Cerrar</button></div></div>`;
  document.body.appendChild(m);m.addEventListener("click",e=>{if(e.target===m||(e.target.dataset&&e.target.dataset.m==="close"))m.remove()});
}
async function rdRecProbar(){
  if(navigator.onLine===false){toast("Sin señal: inténtalo con conexión.");return}
  if(PUSH_ST!=="activo"){toast("Primero activa las notificaciones en "+eqTxt()+".");return}
  await rdAgendaPublicar(true);
  try{const j=await pushFetch("recordatorios",{});toast(j.notificaciones?`Te enviamos ${j.enviadas} de prueba (de ${j.notificaciones} que saldrían el ${fmtD(j.fecha)}).`:`El ${fmtD(j.fecha)} no sale ningún recordatorio con lo pendiente hoy.`)}
  catch(e){toast(e&&e.status===403?"Solo el administrador de la app puede probar los recordatorios.":"No se pudo consultar el servidor.")}
}
/* Link de los correos: ?rd=<id> abre esa rendición. Se guarda antes de iniciar sesión para que no se pierda en el camino. */
(()=>{try{const u=new URL(location.href);const id=u.searchParams.get("rd"),tab=u.searchParams.get("rdtab");if(id){sessionStorage.setItem(ABRIR_K,id);u.searchParams.delete("rd")}if(tab){sessionStorage.setItem(ABRIR_TAB_K,tab);u.searchParams.delete("rdtab")}if(id||tab)history.replaceState(history.state,"",u.pathname+u.search+u.hash)}catch(e){}})();
let ABRIR_AVISO=false;
function abrirEnlace(final){
  let tab=null;try{tab=sessionStorage.getItem(ABRIR_TAB_K)}catch(e){}
  if(tab&&loaded&&CUENTA){try{sessionStorage.removeItem(ABRIR_TAB_K)}catch(e){}rdTab=["jef","cont","mias"].includes(tab)?tab:"mias";rdv=null;rdd=null;go("rd");return}
  let id=null;try{id=sessionStorage.getItem(ABRIR_K)}catch(e){}
  if(!id||!loaded)return;
  if(!CUENTA){if(!ABRIR_AVISO){ABRIR_AVISO=true;setTimeout(()=>toast("Inicia sesión para abrir la rendición del correo."),700)}return}
  const r=REND[id];
  if(r&&!r.anulada){try{sessionStorage.removeItem(ABRIR_K)}catch(e){}rdv=r;if(!rdv.docs)rdv.docs={};rdd=null;go("rdv");return}
  if(final||(r&&r.anulada)){try{sessionStorage.removeItem(ABRIR_K)}catch(e){}toast(r?"Esa rendición fue anulada.":"No se encontró la rendición del correo; puede que la hayan eliminado.")}
}
function saveRend(r,deb){
  r._col="rendiciones";REND[r.id]=r;LOCAL[r.id]=r;status();clearTimeout(LT[r.id]);
  const run=()=>{delete LT[r.id];return localPut(r).then(ok=>{if(!ok&&STORE_OK!==false)toast("No queda espacio en el teléfono para guardar.");schedSync(1000);status()})};
  if(deb){LT[r.id]=setTimeout(run,250);return Promise.resolve()}
  return run();
}
function rdTouch(){if(!rdv)return;rdv.actualizado=new Date().toISOString();if(ME)rdv.modificadoPor=yo();saveRend(rdv,true);if(editaPersona(rdv))rdDupSrvLuego(rdv)} /* v232 */
const docsDe=r=>Object.values(r.docs||{}).sort((a,b)=>String(a.fecha||"9")<String(b.fecha||"9")?-1:String(a.fecha||"9")>String(b.fecha||"9")?1:String(a.creado).localeCompare(String(b.creado)));
/* ---------- v225: tope de colación por persona al día ---------- */
const COL_TOPE_DEF=13000,COL_DESDE_DEF="2026-11-01";
const colTope=()=>{const m=Math.round(num(MAE&&MAE.topeCol&&MAE.topeCol.monto));return m>0?m:COL_TOPE_DEF};
const colDesde=()=>String((MAE&&MAE.topeCol&&MAE.topeCol.desde)||COL_DESDE_DEF);
const esColacion=d=>{const c=gastoDe(d);return !!c&&c.id==="colacion"};
const colRige=d=>!esNC(d)&&esColacion(d)&&/^\d{4}-\d{2}-\d{2}$/.test(String(d.fecha||""))&&d.fecha>=colDesde()&&num(d.total)>0;
const colPers=r=>normRut((r.persona&&r.persona.rut)||"")||String((r.persona&&r.persona.correo)||r.cuenta||"").toLowerCase();
let COLC=null;const colCache=()=>{if(!COLC){COLC=new Map();Promise.resolve().then(()=>{COLC=null})}return COLC};
/* todas las colaciones de la persona en esa fecha, de la rendición más antigua a la más nueva; el exceso sale de las últimas */
function colDia(r,f){
  const p=colPers(r),ck=p+"|"+f+"|"+r.id+"|"+colTope()+"|"+colDesde(),C=colCache();if(C.has(ck))return C.get(ck);
  if(!C.idx){C.idx=new Map();rendVals().forEach(x=>{if(!x||x.anulada)return;const k=colPers(x);if(!k)return;if(!C.idx.has(k))C.idx.set(k,[]);C.idx.get(k).push(x)})}
  const RS=(C.idx.get(p)||[]).filter(x=>x.id!==r.id).concat([r])
    .sort((a,b)=>String(a.enviada||a.creado||"9").localeCompare(String(b.enviada||b.creado||"9"))||(a===r?1:b===r?-1:0));
  const L=[];RS.forEach(x=>docsDe(x).forEach(d=>{if(colRige(d)&&d.fecha===f)L.push({r:x,d})}));
  const G=colGente(L),np=Math.max(1,G.length),suma=L.reduce((s,x)=>s+Math.round(num(x.d.total)),0),tope=colTope()*np,exc=Math.max(0,suma-tope); /* v238: tope × personas; v298: las personas distintas del día (antes, las de la boleta con más personas) */
  const por=new Map();let rest=exc;for(let i=L.length-1;i>=0&&rest>0;i--){const q=Math.min(Math.round(num(L[i].d.total)),rest);por.set(L[i].d,q);rest-=q}
  const o={f,L,suma,tope,exc,por,np,G};C.set(ck,o);return o}
/* v298: personas distintas de las colaciones de un día. Una boleta sin personas es de quien rinde; la misma persona en dos boletas
   cuenta una vez (por RUT o, si no tiene, por nombre). Quien rinde va primero. */
function colGente(L){const M=new Map(),porNom=new Map();
  L.forEach(y=>{const R=(y.r&&y.r.persona)||{},rr=normRut(R.rut||""),rn=normTxt(R.nombre||""),P=colPersL(y.d);
    if(rn)porNom.set(rn,"yo");
    (P.length?P:[{nombre:R.nombre||"Quien rinde",yo:true}]).forEach(p=>{const pr=normRut(p.rut||""),pn=normTxt(p.nombre||"");
      const k=p.yo||(pr&&rr&&pr===rr)?"yo":pr&&M.has("r:"+pr)?"r:"+pr:porNom.get(pn)||(pr?"r:"+pr:"n:"+pn);
      if(pn&&!porNom.has(pn))porNom.set(pn,k);
      if(!M.has(k))M.set(k,{nombre:k==="yo"?(R.nombre||p.nombre||"Quien rinde"):p.nombre,yo:k==="yo",ext:!!p.ext&&k!=="yo"})})});
  return [...M.values()].sort((a,b)=>(b.yo?1:0)-(a.yo?1:0))}
const colSobre=(r,d)=>colRige(d)&&colDia(r,d.fecha).exc>0; /* el documento es de un día que pasa el tope */
const COL_PH="Por qué se pasa del tope (ej.: almuerzo con proveedor de semillas)";
const colPh=(r,d,ph)=>colSobre(r,d)?COL_PH:ph;
const esColMsg=m=>/^Colación sobre el tope/.test(String(m||""));
function colDiasDe(r){
  const fs=[...new Set(docsDe(r).filter(colRige).map(d=>d.fecha))].sort();
  return fs.map(f=>colDia(r,f)).filter(x=>x.exc>0&&x.L.some(y=>y.r===r))}
function colMsg(r,d){const x=colDia(r,d.fecha);
  return `Colación sobre el tope: el ${fmtD(d.fecha)} suma ${fmtP(x.suma)} y el tope es ${fmtP(x.tope)} al día${x.np>1?` (${x.np} personas)`:""} (${fmtP(x.exc)} más). Quien aprueba revisa el detalle y puede pedir que se corrija.`}
function colBoxHTML(r,puede){const X=colDiasDe(r);if(!X.length)return "";
  const filas=X.map(x=>{
    const docs=x.L.map(y=>{const g=String(y.d.glosa||"").trim(),otra=y.r!==r;
      return `<li><span class="coltl"><b>${esc(y.d.emisor||"Sin emisor")}</b>${g?` · «${esc(g)}»`:` · <i>sin detalle</i>`}${otra?`<small>Rendición de ${esc(periodoTxt(y.r.periodo).toLowerCase())}${(y.r.n||1)>1?` (N° ${y.r.n})`:""} · ${esc((RD_ESTADO[y.r.estado]||y.r.estado||"").toLowerCase())}</small>`:""}</span><span class="coltm">${fmtP(num(y.d.total))}</span></li>`}).join("");
    return `<div class="coltd colabre" role="button" tabindex="0" data-a="rdTopeDia" data-f="${esc(x.f)}" aria-label="Ver el detalle de la colación del ${esc(fmtD(x.f))}"><div class="coltt"><b>${esc(fmtD(x.f))}</b><span>${fmtP(x.suma)} · ${fmtP(x.exc)} sobre el tope</span></div><p class="coltq">${x.np===1?"1 persona":x.np+" personas"} · tope del día ${fmtP(x.tope)}</p><ul class="coltlst">${docs}</ul><span class="coltv">Ver detalle${DS_ICO.chev}</span></div>`}).join(""); /* v298 */
  const pie=puede?`Si alguna no corresponde, ábrela y usa «Pedir corrección»; después devuelve la rendición.`
    :editaPersona(r)?`En cada colación de ese día, explica en «Detalle» por qué se pasa del tope (sin eso no se puede enviar). Quien aprueba lo revisa y puede pedir que lo corrijas.`
    :`Quien aprueba revisa el detalle y puede pedir que se corrija.`;
  return `<div class="coltope" id="colTope"><div class="coltc"><b>Colación sobre el tope</b><span>Tope: ${fmtP(colTope())} al día por persona</span></div>${filas}<p class="colte">${pie}</p></div>`}
function colFormHTML(r,d){const x=colRige(d)?colDia(r,d.fecha):null;
  return `${colPersFilaHTML(r,d)}<p class="hint colhint">Tope de colación: ${fmtP(colTope())} al día por persona${x&&x.np>1?` (${fmtP(x.tope)} ese día: ${x.np} personas)`:""}.${x?` El ${esc(fmtD(d.fecha))} suma ${fmtP(x.suma)}${x.exc?`: <b>${fmtP(x.exc)} sobre el tope</b>. Explica en «Detalle» por qué (por ejemplo, con quién fue).`:"."}${x.exc||x.L.length>1?` <button type="button" class="lnk" data-a="rdTopeDia" data-f="${esc(d.fecha)}">Ver detalle del día</button>`:""}`:""}</p>`}
function colTopeCfgHTML(){const x=(MAE&&MAE.topeCol)||{},puede=esAdmin()||esContab();
  return `<div class="fdcfg rdauto"><span><b>Tope de colación: ${fmtP(colTope())} al día por persona</b><small>Se suman las colaciones de cada persona por la fecha de la boleta, de todas sus rendiciones; el tope del día es el tope por persona por las personas distintas de esas colaciones. Si un día pasa el tope, quien rinde explica por qué en «Detalle» y quien aprueba lo revisa; si no corresponde, pide corregirlo. La app no descuenta nada sola. Rige para boletas desde el ${esc(fmtD(colDesde()))}.${x.hora?` Cambiado el ${esc(fmtD(String(x.hora)))}${x.por?" ("+esc(quien(x.por))+")":""}.`:""}</small></span>${puede?`<button class="btn" data-a="rdColTopeCfg">Cambiar</button>`:""}</div>`}
/* v298: detalle de las colaciones de un día (desde el recuadro «Colación sobre el tope», el aviso del documento o la nota del tope):
   suma y tope, personas y cada documento con la rendición en que está; cada uno se abre */
function colHoja(r,f){if(!r||!/^\d{4}-\d{2}-\d{2}$/.test(String(f||""))||document.querySelector(".colhm"))return;
  const x=colDia(r,f),hora=y=>/^\d{1,2}:\d{2}/.test(String(y.d.horaDoc||""))?String(y.d.horaDoc).slice(0,5):"";
  const L=x.L.slice().sort((a,b)=>(hora(a)||"99").localeCompare(hora(b)||"99")||String(a.d.creado||"").localeCompare(String(b.d.creado||"")));
  const nR=new Set(L.map(y=>y.r)).size,quien=(r.persona&&r.persona.nombre)||"";
  const rendTxt=y=>y.r===r?"Esta rendición":`Rendición de ${periodoTxt(y.r.periodo).toLowerCase()}${(y.r.n||1)>1?` (N° ${y.r.n})`:""} · ${(RD_ESTADO[y.r.estado]||y.r.estado||"").toLowerCase()}`;
  const fila=y=>{const d=y.d,P=colPersL(d),g=String(d.glosa||"").trim(),q=x.por.get(d)||0;
    const l1=[hora(y),`${TIPO_DOC[d.tipo]||"Documento"}${d.folio?" N° "+d.folio:""}`].filter(Boolean).join(" · ");
    return `<button type="button" class="ds-fila colhf" data-m="abrir" data-id="${esc(y.r.id)}" data-k="${esc(d.k)}"><span class="ds-fila-t"><b>${esc(d.emisor||"Sin emisor")}</b><span>${esc(l1)}</span>
      <span>${P.length?esc(P.map(p=>p.nombre).join(", ")):`${esc(quien||"Quien rinde")} (sin personas indicadas)`}</span><span>${g?`«${esc(g)}»`:"Sin detalle"}</span>
      <span class="colhe">${dsEstado(rendTxt(y),y.r===r?"":"info")}${q?dsEstado(`${fmtP(q)} sobre el tope`,"av"):""}</span></span><span class="ds-fila-m">${fmtP(num(d.total))}</span>${DS_ICO.chev}</button>`};
  const m=document.createElement("div");m.className="modal colhm";
  m.innerHTML=`<div class="sheet colhs" role="dialog" aria-modal="true" aria-label="Colación del ${esc(fmtD(f))}"><div class="jrs-cab"><div><h3>Colación del ${esc(fmtD(f))}</h3><p>${esc(quien)}${quien?" · ":""}${L.length===1?"1 documento":L.length+" documentos"}${nR>1?` en ${nR} rendiciones`:""}</p></div><button type="button" class="btn" data-m="cerrar">Cerrar</button></div>
    ${dsCifras([{v:fmtP(x.suma),t:"Suma del día"},{v:fmtP(x.tope),t:"Tope del día",s:`${x.np} × ${fmtP(colTope())}`}],{cls:"colhc"})}
    ${x.exc?dsAviso(`El día pasa el tope por ${fmtP(x.exc)}. El exceso se marca en las últimas colaciones rendidas.`,"av"):dsAviso("El día no pasa el tope.","ok")}
    ${dsSeccion(`Personas (${x.np})`)}<p class="colhp">${x.G.map(p=>`${esc(p.nombre)}${p.yo?" <small>quien rinde</small>":p.ext?" <small>de afuera</small>":""}`).join(", ")}</p>
    ${dsSeccion("Documentos")}<div class="ds-lista">${L.map(fila).join("")}</div>
    <p class="ds-f-nota colhn">Tope: ${fmtP(colTope())} al día por persona. Se suman las colaciones con esa fecha de todas las rendiciones de quien rinde, y cada persona cuenta una vez en el día, aunque esté en más de una boleta.</p></div>`;
  document.body.appendChild(m);document.body.style.overflow="hidden";const cerrar=()=>{m.remove();document.body.style.overflow=""};
  m.addEventListener("click",e=>{e.stopPropagation();const a=e.target.closest("[data-m]"),v=a&&a.dataset.m;if(!v){if(e.target===m)cerrar();return}
    if(v==="cerrar")cerrar();
    else if(v==="abrir"){cerrar();rdClick("rdAbrirDoc",{dataset:{id:a.dataset.id,k:a.dataset.k}})}});
  m.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();cerrar()}});
  const b=m.querySelector('[data-m="cerrar"]');if(b)b.focus()}
/* ---------- v230: notas de crédito: rebajan una boleta o factura de la misma rendición ---------- */
/* ---------- v238: personas de cada colación (obligatorio) ---------- */
const colPersL=d=>Array.isArray(d&&d.pers)?d.pers.filter(p=>p&&String(p.nombre||"").trim()):[];
const colN=d=>Math.max(1,colPersL(d).length);
const colPersTxt=d=>{const P=colPersL(d);return P.length?`${P.length===1?"1 persona":P.length+" personas"}: ${P.map(p=>p.nombre).join(", ")}`:""};
const colPideP=d=>!!d&&!esNC(d)&&esColacion(d);
function colPersFilaHTML(r,d){if(!colPideP(d))return"";const P=colPersL(d),ed=editaPersona(r);
  return `<div class="f colpf" id="rdPers"><label>Personas en la colación${P.length?` (${P.length})`:""}</label>${ed?`<button type="button" class="pkbtn" data-a="rdPers">`:`<div class="pkbtn ro">`}${P.length?`<span>${esc(P.map(p=>p.nombre).join(", "))}</span>`:`<span class="ph">Indicar quiénes comieron…</span>`}${ed?`</button>`:`</div>`}${P.length?"":`<span class="hint">Obligatorio: la cantidad de personas y el nombre de cada una.</span>`}</div>`}
/* hoja para elegir las personas: quien rinde, colaboradores de la lista o alguien de afuera */
function colPersHoja(r,d){if(!r||!d||!editaPersona(r)||document.querySelector(".colpmodal"))return;
  const yo0={nombre:(r.persona&&r.persona.nombre)||"Quien rinde",rut:(r.persona&&r.persona.rut)||"",yo:true};
  let P=colPersL(d).map(p=>Object.assign({},p));
  const m=document.createElement("div");m.className="modal colpmodal";
  const pinta=()=>{const usados=new Set(P.map(p=>normTxt(p.nombre)));
    m.innerHTML=`<div class="sheet colpsh" role="dialog" aria-modal="true" aria-label="Personas en la colación"><h3>Personas en la colación</h3>
      <p>Quiénes comieron con esta boleta. El tope del día se multiplica por las personas que comieron ese día (cada una cuenta una vez).</p>
      ${P.length?`<ul class="colpl">${P.map((p,i)=>`<li><span><b>${esc(p.nombre)}</b>${p.yo?"<small>quien rinde</small>":p.ext?"<small>de afuera</small>":""}</span><button type="button" class="btn" data-m="quitar" data-i="${i}" aria-label="Quitar a ${esc(p.nombre)}">Quitar</button></li>`).join("")}</ul>`:`<p class="hint">Todavía no hay nadie.</p>`}
      ${P.some(p=>p.yo)?"":`<button type="button" class="btn" data-m="yo">Agregar ${esc(yo0.nombre)} (quien rinde)</button>`}
      <div class="f colpadd"><label for="colpN">Agregar persona</label><input id="colpN" list="colpL" maxlength="60" placeholder="Nombre o colaborador" autocomplete="off">
        <datalist id="colpL">${colabs().filter(c=>c&&c.nombre&&c.activo!==false&&!usados.has(normTxt(c.nombre))).map(c=>`<option value="${esc(c.nombre)}"></option>`).join("")}</datalist>
        <button type="button" class="btn" data-m="add">Agregar</button></div>
      <div class="btns"><button class="btn" data-m="no">Cancelar</button><button class="btn pri" data-m="ok" style="flex:1" ${P.length?"":"disabled"}>Guardar${P.length?` (${P.length})`:""}</button></div></div>`};
  const add=()=>{const i=m.querySelector("#colpN"),v=String(i&&i.value||"").replace(/\s+/g," ").trim().slice(0,60);if(!v)return;
    if(P.some(p=>normTxt(p.nombre)===normTxt(v))){toast("Esa persona ya está.");return}
    const c=colabs().find(x=>x&&x.nombre&&normTxt(x.nombre)===normTxt(v));
    if(!P.length&&!(c&&r.persona&&normRut(c.rut||"")===normRut(r.persona.rut||"")))P.push(yo0); /* quien rinde va primero */
    P.push(c?{nombre:c.nombre,rut:c.rut||""}:{nombre:v,ext:true});pinta();const n=m.querySelector("#colpN");if(n)n.focus()};
  pinta();document.body.appendChild(m);document.body.style.overflow="hidden";const cerrar=()=>{m.remove();document.body.style.overflow=""};
  if(!P.length){P.push(yo0);pinta()} /* quien rinde ya incluida; puede quitarse si no comió */
  m.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target&&e.target.id==="colpN"){e.preventDefault();add()}});
  m.addEventListener("click",async e=>{e.stopPropagation();const a=e.target.closest("[data-m]"),v=a&&a.dataset.m;if(!v){if(e.target===m)cerrar();return}
    if(v==="quitar"){P.splice(+a.dataset.i,1);pinta()}else if(v==="yo"){P.unshift(yo0);pinta()}else if(v==="add")add();
    else if(v==="no")cerrar();
    else if(v==="ok"&&P.length){cerrar();if(r.docs[d.k]!==d)return;d.pers=P.map(p=>{const o={nombre:p.nombre};if(p.rut)o.rut=p.rut;if(p.yo)o.yo=true;if(p.ext)o.ext=true;return o});rdTouch();render()}})}
/* ---------- v238: fin ---------- */
const esNC=d=>!!d&&d.tipo==="nota_credito";
const valDoc=d=>esNC(d)?-(num(d.total)||0):(num(d.total)||0);
const fmtDoc=d=>(esNC(d)&&num(d.total)?"-":"")+fmtP(num(d.total));
const ncRef=(r,d)=>esNC(d)&&d.ref&&r&&r.docs?r.docs[d.ref]||null:null;
const ncPuedeRef=y=>!!y&&(y.tipo==="factura"||y.tipo==="boleta");
const ncMismoRut=(d,y)=>!!(d.rut&&y.rut&&rutValido(d.rut)&&rutValido(y.rut)&&normRut(d.rut)===normRut(y.rut));
function ncCandidatos(r,d){return docsDe(r).filter(y=>y!==d&&ncPuedeRef(y)).sort((a,b)=>(ncMismoRut(d,a)?0:1)-(ncMismoRut(d,b)?0:1))}
const ncRebaja=(r,y)=>docsDe(r).filter(x=>esNC(x)&&x.ref===y.k).reduce((s,x)=>s+(num(x.total)||0),0);
const ncRefTxt=y=>y?[`${TIPO_DOC[y.tipo]||"Documento"}${y.folio?" N° "+y.folio:""}`,y.emisor||"",fmtP(num(y.total))].filter(Boolean).join(" · "):"";
/* el centro y el tipo de gasto son los del documento que rebaja (el centro se toma siempre de él; el tipo de gasto se copia) */
function ncCopiar(r,d,y){if(!y)return;d.gasto=y.gasto||"";if(!d.gasto)delete d.gasto;["dist","bu","gastoIA","gastoHist","centro","predio","centroSug"].forEach(f=>delete d[f])}
function ncAuto(r,d){if(!r||!esNC(d)||(d.ref&&r.docs&&r.docs[d.ref]))return;const L=ncCandidatos(r,d).filter(y=>ncMismoRut(d,y));if(L.length===1){d.ref=L[0].k;ncCopiar(r,d,L[0])}}
function ncPoner(r,d,y){if(!y||!r||!d)return;const antes=d.ref||"";d.ref=y.k;ncCopiar(r,d,y);
  if(puedeContab(r)&&antes!==y.k){d.orig=d.orig||{};if(!("ref" in d.orig))d.orig.ref=antes}d.revisadoManual=true;rdTouch();render()}
function ncElegir(){if(!rdv||!rdd||!esNC(rdd)||rdRO(rdv))return;const r=rdv,d=rdd,L=ncCandidatos(r,d);
  const m=document.createElement("div");m.className="modal";
  m.innerHTML=`<div class="sheet pksheet ncsheet" role="dialog" aria-modal="true" aria-label="Documento que rebaja"><h3>¿Qué boleta o factura rebaja?</h3>
    <p class="ncs-p">La nota de crédito descuenta su total de ese documento. Tiene que estar en esta misma rendición.</p><div class="pklist">${L.length?L.map(y=>`<button class="pkit${d.ref===y.k?" on":""}" data-k="${esc(y.k)}"><span class="pkt">${esc(y.emisor||"Sin emisor")}${d.ref===y.k?" ✓":""}</span><span class="pks">${esc([`${TIPO_DOC[y.tipo]||""}${y.folio?" N° "+y.folio:""}`,y.fecha?fmtD(y.fecha):"",fmtP(num(y.total)),ncMismoRut(d,y)?"mismo RUT":""].filter(Boolean).join(" · "))}</span></button>`).join("")
      :`<div class="empty">No hay boletas ni facturas en esta rendición. Agrega primero el documento que corrige la nota de crédito.</div>`}</div>
    <div class="btns"><button class="btn" data-m="no">Cancelar</button></div></div>`;
  document.body.appendChild(m);document.body.style.overflow="hidden";const cerrar=()=>{m.remove();document.body.style.overflow=""};
  m.addEventListener("click",e=>{e.stopPropagation();const b=e.target.closest(".pkit");if(b){cerrar();ncPoner(r,d,r.docs[b.dataset.k]);return}
    if((e.target.dataset&&e.target.dataset.m==="no")||e.target===m)cerrar()})}
/* ---------- v232: duplicados con las rendiciones de todas las personas (los compara el servidor) ---------- */
const DUPSRV={};let DUPSRV_T=null;
const dupHuella=r=>docsDe(r).map(d=>[d.k,d.tipo||"",d.rut||"",d.folio||"",d.fecha||"",Math.round(num(d.total)||0)].join("|")).join(";");
const dupCuando=x=>/^\d{4}-\d{2}-\d{2}$/.test(String(x.cuando||""))?fmtD(x.cuando):"";
const dupQuien=x=>`${x.mia?"ya está en tu rendición":`ya lo rindió ${x.persona||"otra persona"}${dupCuando(x)?" el "+dupCuando(x):""} en su rendición`} de ${periodoTxt(x.periodo).toLowerCase()} (${(RD_ESTADO[x.estado]||x.estado||"").toLowerCase()})`;
async function rdDupSrvRevisar(r,forzar){
  if(!r||!r.id||navigator.onLine===false||typeof odPedir!=="function")return;const h=dupHuella(r),ya=DUPSRV[r.id];
  if(!forzar&&ya&&ya.h===h&&Date.now()-ya.t<300000)return;
  const docs=docsDe(r).filter(d=>num(d.total)>0&&!esKm(d)).map(d=>({k:d.k,tipo:d.tipo||"",rut:d.rut||"",folio:String(d.folio||""),fecha:d.fecha||"",total:Math.round(num(d.total)),creado:d.creado||""}));
  if(!docs.length){DUPSRV[r.id]={h,t:Date.now(),res:{}};return}
  let j=null;try{j=await Promise.race([odPedir("/od/rend/dups",{rid:r.id,docs}),new Promise((_,no)=>setTimeout(()=>no({code:"tiempo"}),8000))])}catch(e){return} /* sin señal o sin servidor: no bloquea */
  const res=(j&&j.dups)||{},antes=(ya&&ya.res)||{};DUPSRV[r.id]={h,t:Date.now(),res};
  const nuevos=Object.keys(res).filter(k=>r.docs&&r.docs[k]&&!(dupResp(r.docs[k])&&!res[k].seguro)&&(res[k].seguro?!(antes[k]&&antes[k].seguro):!antes[k])).sort((a,b)=>(res[b].seguro?1:0)-(res[a].seguro?1:0));
  if(nuevos.length&&editaPersona(r)&&rdv&&rdv.id===r.id&&/^rd[vd]$/.test(view)){setTimeout(()=>dupAvisar(r,nuevos[0]),50)} /* v233: ventana; v309: la hoja única */
  else if(nuevos.length&&editaPersona(r))toast(nuevos.length===1?`${(r.docs[nuevos[0]].emisor||"Documento")}: ${dupQuienC(res[nuevos[0]])}.`:`${nuevos.length} documentos ya están ${nuevos.some(k=>res[k].estado==="borrador")?"en otras rendiciones":"rendidos"}.`,6000); /* v233: corto */
  if(rdv&&rdv.id===r.id&&/^rd[vd]$/.test(view)&&JSON.stringify(res)!==JSON.stringify(antes))render();
  dupIARevisar(r)} /* v235 */
function rdDupSrvLuego(r){clearTimeout(DUPSRV_T);DUPSRV_T=setTimeout(()=>rdDupSrvRevisar(r),1500)}
/* ---------- v233: duplicados agrupados y en rojo ---------- */
const DUP_ACT=new Set(["borrador","observada"]); /* mientras quien rinde puede editar, el posible duplicado bloquea hasta que responda */
const dupSrvDe=(r,d)=>DUPSRV[r.id]&&DUPSRV[r.id].res&&DUPSRV[r.id].res[d.k]||null;
const dupDM=x=>/^\d{4}-\d{2}-\d{2}$/.test(String(x&&x.cuando||""))?x.cuando.slice(8,10)+"-"+x.cuando.slice(5,7):""; /* día y mes: textos cortos */
/* v313: el otro está en una rendición sin enviar: no dice que «ya lo rindió» (en Contabilidad no se ve y confundía) */
const dupSinEnv=n=>`${n||"otra persona"} lo tiene en una rendición sin enviar`,dupUnoSin=n=>`${n||"otra persona"} tiene uno igual en una rendición sin enviar`,dupBor=r=>(r.estado||"borrador")==="borrador";
const dupQuienC=x=>x.mia?"ya está en otra rendición tuya":x.estado==="borrador"?dupSinEnv(x.persona):`ya lo rindió ${x.persona||"otra persona"}${dupDM(x)?" el "+dupDM(x):""}`;
/* mismo comercio, mismo día y mismo monto dentro de la misma rendición (uno sin N°).
   v234: con otra hora impresa no es repetido; sin fecha (foto que no se leyó) basta el mismo monto; se marca el que tiene menos
   datos (sin fecha o sin N°) y, si tienen los mismos, el más nuevo */
const dupHora=x=>{const m=/^(\d{1,2}):(\d{2})/.exec(String(x&&x.horaDoc||""));return m?(+m[1])*60+(+m[2]):null};
const dupNota=x=>(x.fecha?2:0)+(folioNorm(x.folio)?1:0);
function dupIntPar(d,y){if(!y||y===d||esKm(d)||esKm(y)||esNC(y)!==esNC(d)||Math.round(num(y.total))!==Math.round(num(d.total)))return false;
  if(folioNorm(d.folio)&&folioNorm(y.folio))return false; /* los dos con N°: si es el mismo, lo dice «Documento duplicado» */
  const hd=dupHora(d),hy=dupHora(y);if(hd!=null&&hy!=null&&hd!==hy)return false; /* v234: otra hora, otra pasada */
  const ra=rdDupRut(d),rb=rdDupRut(y);
  if(d.fecha&&y.fecha){if(d.fecha!==y.fecha)return false;const ea=normTxt(d.emisor||"");return ra?rb===ra:!!ea&&normTxt(y.emisor||"")===ea}
  return !(ra&&rb&&ra!==rb)} /* v234: uno sin fecha */
function dupIntDe(r,d){if(!d||!(num(d.total)>0))return null;const nd=dupNota(d);
  return docsDe(r).find(y=>dupIntPar(d,y)&&(nd<dupNota(y)||(nd===dupNota(y)&&docAntes(y,d))))||null}
const dupNombre=x=>{const e=String(x||"").trim(),c=e.replace(/\(.*?\)/g," ").replace(/(^|\s)(Sociedad|Soc\.?|Concesionaria|Limitada|Ltda\.?|SpA|S\.A\.?|E\.I\.R\.L\.?)(?=\s|,|$)/gi," ").replace(/\s+/g," ").replace(/^[\s,.-]+|[\s,-]+$/g,"").trim()||e;return c.length>24?c.slice(0,23).trim()+"…":c}; /* v234: sin «Sociedad Concesionaria», «S.A.»… */
const dupRef=y=>{const e=String(y.emisor||"").trim();return `${e?dupNombre(e):"otro documento"}${y.fecha?" del "+y.fecha.slice(8,10)+"-"+y.fecha.slice(5,7):""}${folioNorm(y.folio)?", N° …"+String(y.folio).replace(/\s/g,"").slice(-4):", sin N°"}`};
/* v234: el otro documento del par, para comparar las fotos (misma rendición o, en la v189, otra que esté en el teléfono) */
function dupOtroDoc(r,d){if(!r||!d)return null;
  if(d.rut&&d.folio){const fd=folioNorm(d.folio),y=docsDe(r).find(y=>y!==d&&y.rut&&y.folio&&normRut(y.rut)===normRut(d.rut)&&folioNorm(y.folio)===fd);if(y)return y}
  const x=rdDupDe(r,d);if(x&&x.y)return x.y;return dupIntDe(r,d)}
const dupCorto=m=>{let q=/^Documento duplicado: ya lo rindió (.+?)(?: el (\d\d-\d\d))?\./.exec(m);if(q)return `Lo rindió ${q[1]}${q[2]?" · "+q[2]:""}`;
  q=/^Documento duplicado: (.+?) lo tiene en una rendición sin enviar/.exec(m);if(q)return `Lo tiene ${q[1]}, sin enviar`;q=/^Posible duplicado: (.+?) tiene uno igual en una rendición sin enviar/.exec(m);if(q)return `¿El mismo que tiene ${q[1]}?`; /* v313 */
  q=/^Posible duplicado: (.+?) rindió uno igual(?: el (\d\d-\d\d))?/.exec(m);if(q)return `¿El mismo que rindió ${q[1]}${q[2]?" el "+q[2]:""}?`;
  q=/^Posible repetido con (.+?)\.(?: ¿Es| Dijo)/.exec(m);if(q)return `¿Igual a ${q[1]}?`; /* v234 */
  q=/^Documento duplicado: misma boleta que (.+?)\.$/.exec(m);if(q)return `Misma boleta que ${q[1]}`; /* v235 */
  q=/^Documento duplicado: esta boleta o factura \(mismo RUT y número\) ya está en la rendición de (.+?) de (\S+ de \d{4})/.exec(m);if(q)return `Lo rindió ${q[1]} · ${q[2]}`; /* v274: también el de la revisión en el teléfono */
  if(/^Documento duplicado: esta boleta o factura \(mismo RUT y número\) ya está en tu rendición/.test(m))return "Ya está en otra rendición tuya";if(/^Documento duplicado: .*dos veces en esta misma rendición/.test(m))return "Está dos veces en esta rendición";
  if(/^Posible repetido|^Posible duplicado: en esta rendición/.test(m))return "Está dos veces en esta rendición";if(/^Posible duplicado: hay uno igual en otra rendición tuya/.test(m))return "¿Igual a uno de otra rendición tuya?";if(/otra rendición tuya/.test(m))return "Ya está en otra rendición tuya";return msgCorto(m)};
/* v310: aunque quien rinde haya dicho que es otra, sigue arriba para quien revisa (jefatura y Contabilidad) hasta que lo confirme */
const dupVeDijo=r=>!!r&&!r.anulada&&(r.estado==="enviada"||r.estado==="revcont")&&!esMiaR(r)&&(rdRevisa(r)||esContab());
const dupDijo=d=>dupResp(d)&&!(d.noDup2&&d.noDup2.rev),dupDijoTxt=(r,d)=>`${primerNombre((r.persona||{}).nombre)||"Quien rinde"} dijo que es otr${dupG(d)==="o"?"o":"a compra"}`;
function dupBoxHTML(r){const edit=editaPersona(r),S=[],P=[],J=[],ve=dupVeDijo(r);
  docsDe(r).forEach(d=>{const pb=problemasDoc2(r,d),M=pb.b.concat(pb.a),seg=M.find(m=>/^Documento duplicado/.test(m));
    if(seg&&!(d.noDup2&&d.noDup2.rev)){S.push({d,m:seg});return}const p=M.find(m=>/^Posible (duplicado|repetido)/.test(m));if(p&&!dupResp(d))P.push({d,m:p});else if(p&&ve&&dupDijo(d))J.push({d,m:p,dijo:true})});
  const solo=!S.length&&!P.length;P.push(...J);if(!S.length&&!P.length)return"";
  const li=x=>{const o=dupInfo(r,x.d);return `<li><button type="button" class="dupf" data-a="${o?"rdDupComp":"rdDoc"}" data-k="${esc(x.d.k)}"><span><b>${esc(dupNombre(x.d.emisor)||"Documento")} · ${fmtDoc(x.d)}</b><small>${x.dijo?esc(dupDijoTxt(r,x.d)):o?dupNw(dupLinea(o,x.d)):esc(dupCorto(x.m))}</small></span><em>${o?"Comparar":"Ver"}</em></button></li>`};
  const n=S.length,q=P.length,rep=S.some(x=>/ lo tiene en una rendición sin enviar/.test(x.m)); /* v313 */
  return `<section class="dupbox${solo?" dijo":""}" role="alert" aria-label="Documentos duplicados">
    ${n?`<h3>${ICO_ALERTA}<span>${n} ${n===1?"documento":"documentos"} ${rep?"repetido":"ya rendido"}${n===1?"":"s"}</span></h3><p>${edit?(n===1?"Elimínalo para poder enviar.":"Elimínalos para poder enviar."):"Quien rinde debe eliminar"+(n===1?"lo.":"los.")}</p><ul>${S.map(li).join("")}</ul>`:""}
    ${q?`<h3>${ICO_ALERTA}<span>${q===1?"1 posible duplicado":q+" posibles duplicados"}</span></h3><ul>${P.map(li).join("")}</ul>`:""}
  </section>`}
/* ---------- v309: un solo aviso, con la comparación adentro ---------- */
const DUP_SUS={factura:"Esta factura ya está rendida",boleta:"Esta boleta ya está rendida",boleta_honorarios:"Esta boleta ya está rendida",peaje:"Este peaje ya está rendido"};
const dupYa=(d,o)=>{const t=DUP_SUS[d.tipo]||"Este documento ya está rendido";return o&&o.bor?t.replace(/rendid[oa]$/,"en otra rendición"):t},dupPreg=d=>d.tipo==="peaje"?"¿Es el mismo peaje?":"¿Es la misma compra?",dupG=d=>d.tipo==="peaje"?"o":"a"; /* «compra»: una foto puede ser la boleta y la otra el comprobante de la tarjeta */
const dupNw=t=>esc(t).replace(/\d\d-\d\d/g,"<span class=\"dupnw\">$&</span>"); /* la fecha no se corta en dos líneas */
const esDupTodo=m=>/^(Documento duplicado|Posible duplicado|Posible repetido)/.test(m);
/* el documento de la otra persona, que entrega el servidor (v243.15). Queda solo en la memoria: no se guarda en el teléfono */
const DUPDOC={};const dupDocK=(r,d,s)=>`${r.id}|${d.k}|${s.rid}|${s.k}`;
const dupPideDoc=r=>editaPersona(r)||puedeJefatura(r); /* v311: también la jefatura, mientras espera su aprobación (servidor v243.16) */
async function dupTraer(r,d,s,sigue){const c=dupDocK(r,d,s);if(DUPDOC[c]&&DUPDOC[c].doc)return DUPDOC[c].doc;const esp=ms=>new Promise(x=>setTimeout(x,ms));
  if(navigator.onLine===false||typeof odPedir!=="function"||!dupPideDoc(r))return null;
  for(let i=0;i<8&&sigue();i++){let j=null;try{j=await odPedir("/od/rend/dupver",{rid:r.id,k:d.k})}catch(e){if(!(e&&(e.code==="network"||e.status===409)))return null}
    if(j&&j.doc){if(j.rid2!==s.rid||j.k2!==s.k)return null;const y=Object.assign({},j.doc,{k:s.k,foto:j.foto?"d:"+c:""});DUPDOC[c]={doc:y};
      if(j.foto&&!FOTO[y.foto])(async()=>{try{const q=await srvFetch("/od/rend/dupver",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({rid:r.id,k:d.k,foto:true})});if(!q.ok)throw{code:"not_found"};const b=await q.blob();if(!/^image\//.test(b.type)||!b.size)throw{code:"not_found"};FOTO[y.foto]=URL.createObjectURL(b)}catch(e){LOST[y.foto]=true}refrescarRef(y.foto)})();
      return y}
    await esp(2500)} /* la rendición todavía va en camino al servidor */
  return null}
const dupResp=d=>!!(d.noDup2||d.noDup); /* ya contestó: vale para el aviso del teléfono y el del servidor */
/* con cuál choca: la misma rendición, otra que esté en el teléfono o lo que dice el servidor */
function dupInfo(r,d){if(!r||!d||!(num(d.total)>0))return null;const s=dupSrvDe(r,d);let otra=null,y=null,seg=false;
  if(d.rut&&d.folio){const fd=folioNorm(d.folio),ig=y=>y!==d&&esNC(y)===esNC(d)&&y.rut&&y.folio&&normRut(y.rut)===normRut(d.rut)&&folioNorm(y.folio)===fd&&(num(y.total)===num(d.total)||String(y.fecha||"")===String(d.fecha||""))&&docAntes(y,d);
    for(const x of [r,...rendVals().filter(x=>x&&x.id!==r.id&&!x.anulada)]){y=Object.values(x.docs||{}).find(ig);if(y){otra=x;seg=true;break}}}
  if(!y){const x=rdDupDe(r,d);if(x){otra=x.otra;y=x.y}}
  if(!y){y=dupIntDe(r,d);if(y)otra=r}
  if(s&&(!y||(s.seguro&&!seg))){otra=REND[s.rid]||null;y=otra&&otra.docs&&otra.docs[s.k]||(DUPDOC[dupDocK(r,d,s)]||{}).doc||null;seg=!!s.seguro}
  else if(!y)return null;
  const misma=otra===r,mia=!misma&&(s&&!otra?!!s.mia:otra?(rid=>rid(otra)?rid(otra)===rid(r):!!otra.cuenta&&otra.cuenta===r.cuenta)(x=>normRut((x.persona||{}).rut||"")):false);
  const nom=otra?(otra.persona&&otra.persona.nombre)||quien(otra.creadoPor):s&&s.persona,cu=otra?String(kpiEnvio1(otra)||y&&y.creado||"").slice(0,10):s&&s.cuando||"";
  const ia=y&&misma?dupIADe(r,d,{rid:r.id,k:y.k}):s?dupIADe(r,d,s):null;
  return{r,s,bor:!misma&&!mia&&(otra?dupBor(otra):!!s&&s.estado==="borrador"),seg:seg||!!(ia&&ia.mismo===true),dura:seg,y,otra,misma,mia,quien:nom||"otra persona",dm:dupDM({cuando:cu}),mes:periodoTxt(otra?otra.periodo:s&&s.periodo||"").toLowerCase().replace(/ de \d{4}$/,""),ia}}
const dupLinea=(o,d,tit)=>{const g=dupG(d),dl=esMiaR(o.r)?"tu":"su",ya=tit?"":"Ya ",el=t=>tit?t[0].toUpperCase()+t.slice(1):t;
  if(o.misma)return `${o.seg?"Está dos veces":`Hay otr${g} igual`} en esta rendición`;
  if(o.mia)return o.seg?`${ya}${el("está")} en ${dl} rendición de ${o.mes}`:`Hay un${g==="a"?"a":"o"} igual en ${dl} rendición de ${o.mes}`;
  if(o.bor){const q=o.quien[0].toUpperCase()+o.quien.slice(1);return o.seg?`${q} ${g==="a"?"la":"lo"} tiene en una rendición sin enviar`:`${q} tiene un${g==="a"?"a":"o"} igual en una rendición sin enviar`} /* v313 */
  return o.seg?`${ya}${el(g==="a"?"la":"lo")} rindió ${o.quien}${o.dm?" el "+o.dm:""}`:`${o.quien} rindió un${g==="a"?"a":"o"} igual${o.dm?" el "+o.dm:""}`};
/* las filas de la comparación: valor de cada una y si son iguales */
function dupFilas(d,y){const F=[["N°",d.folio||"",y.folio||"",(a,b)=>folioNorm(a)===folioNorm(b)],["Fecha",d.fecha?fmtD(d.fecha):"",y.fecha?fmtD(y.fecha):""],["Hora",d.horaDoc||"",y.horaDoc||""],["Total",fmtDoc(d),fmtDoc(y)]];
  return F.filter(f=>f[1]||f[2]).map(([t,a,b,ig])=>{const e=!a||!b?"":(ig?ig(a,b):a===b)?"ig":"di";
    return `<div class="dupv-r${e==="di"?" di":""}"><span>${esc(a||"—")}</span><b>${t}${e?`<i aria-label="${e==="ig"?"igual":"distinto"}">${e==="ig"?"=":"≠"}</i>`:""}</b><span>${esc(b||"—")}</span></div>`}).join("")}
const DUP_LUPA=`<svg class="dupv-l" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5M11 8.5v5M8.5 11h5"/></svg>`;
function dupVer(r,k,o0){const d=r&&(o0&&o0.d||r.docs&&r.docs[k]),o=o0||(d&&dupInfo(r,d));if(!o||document.querySelector(".dupmodal"))return;
  let y=o.y;const ed=!o.solo&&editaPersona(r),qu=!o.solo&&!ed&&esContab()&&!r.anulada&&r.estado!=="contabilizada",rv=!o.solo&&!ed&&dupRevPuede(r),g=dupG(d),la=g==="a"?"La":"El";
  const pn=n=>primerNombre(n||"")||"la otra persona",mio=o.t1||(o.misma?(g==="a"?"Esta":"Este"):ed?`${la} tuy${g}`:`${la} de `+pn((r.persona||{}).nombre)),suya=o.t2||(o.misma||o.mia?`${la} otr${g}`:`${la} de `+pn(o.quien));
  const tit=o.tit||(o.seg?dupYa(d,o):dupPreg(d)),sub=o.sub||dupLinea(o,d,true)+".";
  const foto=(x,t,m)=>{const src=x&&x.foto?fotoSrc(x.foto):"";return `<figure><button type="button" class="th${src?"":" miss"}" data-m="modo" data-v="${m}"${x&&x.foto&&!src?` data-thref="${esc(x.foto)}"`:""} aria-label="Agrandar la foto: ${esc(t)}">${src?`<img src="${esc(src)}" alt="">`:x&&x.foto?"Cargando…":"Sin foto"}</button>${DUP_LUPA}<figcaption>${esc(t)}</figcaption></figure>`};
  const B=[];if(ed){B.push(`<button class="btn dupdel" data-m="del">${o.seg?"Eliminar":"Sí, eliminar"} ${la.toLowerCase()} ${o.misma?"repetid"+g:g==="a"?"mía":"mío"}</button>`);B.push(o.seg?`<button class="btn" data-m="num">${o.dura?"El N° está mal":"Corregir los datos"}</button>`:`<button class="btn" data-m="otro">No, es otr${g}</button>`)}
  else{if(qu&&r.docs[d.k]===d)B.push(`<button class="btn dupdel" data-m="quitar">${o.seg?"Quitarl":"Sí, quitarl"}${g}</button>`);if(rv&&!(d.noDup2&&d.noDup2.rev)&&!o.dura)B.push(`<button class="btn" data-m="otro">No, es otr${g}</button>`);if(!B.length)B.push(`<button class="btn" data-m="close">Cerrar</button>`)}
  const m=document.createElement("div");m.className="modal dupmodal";const falta=!y&&!!o.s&&!o.solo&&dupPideDoc(r);if(falta)y={k:"",foto:"d:"+dupDocK(r,d,o.s),fecha:d.fecha,total:d.total,tipo:d.tipo,_carga:true};
  m.innerHTML=`<div class="sheet dupv" role="alertdialog" aria-modal="true" aria-label="${esc(tit)}"><div class="dupv-cab"><div><h3>${esc(tit)}</h3><p>${dupNw(sub)}</p></div><button type="button" class="dupv-x" data-m="close" aria-label="Cerrar">${VIS_X}</button></div>
    <div class="dupv-p">${dsPestanas([{v:"dos",t:"Las dos"},{v:"a",t:mio},{v:"b",t:suya}],"dos","","Fotos").replace(/role="tab"/g,'role="tab" data-m="modo"')}</div>
    <div class="dupv-f"><div class="dupv-dos">${foto(d,mio,"a")}${y?foto(y,suya,"b"):""}</div><div class="dupv-una" hidden></div></div>
    <div class="dupv-t" aria-live="polite">${y?(y._carga?[["N°",d.folio||"—"],["Fecha",d.fecha?fmtD(d.fecha):"—"],["Hora",d.horaDoc||"—"],["Total",fmtDoc(d)]].map(f=>`<div class="dupv-r"><span>${esc(f[1])}</span><b>${f[0]}</b><span>…</span></div>`).join(""):dupFilas(d,y)):""}</div>
    ${o.ia&&!o.dura?`<p class="dupv-ia">Revisión automática de las fotos: ${o.ia.mismo?"es el mismo comprobante":"son comprobantes distintos"}.</p>`:""}
    <div class="btns">${B.join("")}</div></div>`;
  document.body.appendChild(m);document.body.style.overflow="hidden";const cerrar=()=>{document.removeEventListener("keydown",tec);m.remove();document.body.style.overflow=""};
  const dos=m.querySelector(".dupv-dos"),una=m.querySelector(".dupv-una");let modo="dos";
  const poner=v=>{const x=v==="a"?d:y;if(v!=="dos"&&!(x&&x.foto&&fotoSrc(x.foto))){if(x&&x.foto&&!LOST[x.foto])toast("La foto todavía se está cargando.");return}modo=v;m.querySelector(".dupv").dataset.modo=v;m.querySelectorAll('.ds-pestanas [role="tab"]').forEach(t=>t.setAttribute("aria-selected",String(t.dataset.v===v)));
    dos.hidden=v!=="dos";una.hidden=v==="dos";if(v==="dos")return;let c=una.querySelector(`[data-v="${v}"]`);[...una.children].forEach(e=>e.hidden=true);
    if(!c){c=document.createElement("div");c.dataset.v=v;c.className="dupv-g";c.innerHTML=`<img src="${esc(fotoSrc(x.foto))}" alt="${esc(v==="a"?mio:suya)}">`;una.appendChild(c);try{hacerZoom(c.querySelector("img"))}catch(e){}}c.hidden=false}; /* cada foto conserva su zoom al alternar */
  /* sin la otra foto (sin señal o el servidor no la entrega): solo la propia, en grande */
  const sola=()=>{y=null;m.querySelector(".dupv-p").hidden=true;m.querySelector(".dupv-t").hidden=true;const f=dos.querySelectorAll("figure")[1];if(f)f.remove();dos.classList.add("sola");if(d.foto&&fotoSrc(d.foto)){poner("a");m.querySelector(".dupv").classList.add("una")}};
  if(!y)sola();else if(falta)dupTraer(r,d,o.s,()=>document.body.contains(m)).then(z=>{if(!document.body.contains(m))return;if(!z){sola();return}y=z;m.querySelector(".dupv-t").innerHTML=dupFilas(d,z);if(!z.foto||LOST[z.foto]){const t=dos.querySelectorAll(".th")[1];if(t&&!t.querySelector("img")){t.removeAttribute("data-thref");t.textContent="Sin foto"}}});
  const tec=e=>{if(!document.body.contains(m))return document.removeEventListener("keydown",tec);if(y&&!y._carga&&/^Arrow(Left|Right)$/.test(e.key)){e.preventDefault();const V=["dos","a","b"];poner(V[(V.indexOf(modo)+(e.key==="ArrowRight"?1:2))%3])}};document.addEventListener("keydown",tec);
  m.addEventListener("click",async e=>{e.stopPropagation();const a=e.target.closest("[data-m]"),v=a&&a.dataset.m;if(v==="modo"){poner(a.dataset.v);return}if(!v&&e.target!==m)return;cerrar();if(!v||v==="close")return;
    const R=rdv&&rdv.id===r.id?rdv:null,D=R&&R.docs&&R.docs[d.k];if(!D)return; /* si se sincronizó con la hoja abierta, la rendición es otro objeto */
    if(v==="del")await rdClick("rdDelDoc",{dataset:{k:D.k}});else if(v==="otro")dupOtro(R,D);else if(v==="quitar")await dupQuitar(R,D.k,o.misma&&y?y.k:"");else if(v==="num"){rdd=D;go("rdd");setTimeout(()=>rdClick("rdIrDato",{dataset:{c:"rdFol"}}),60)}})}
/* se muestra solo una vez por documento; si después resulta seguro, una vez más */
function dupAvisar(r,k){const d=r&&r.docs&&r.docs[k];if(!d||dupResp(d)||!editaPersona(r)||!rdv||rdv.id!==r.id||!/^rd[vd]$/.test(view)||document.querySelector(".modal"))return false;
  if(!problemasDoc2(r,d).b.concat(problemasDoc2(r,d).a).some(esDupTodo))return false; /* las fotos ya dijeron que son distintos */
  const o=dupInfo(r,d);if(!o||(d.dupPreg&&!(o.seg&&d.dupPreg!=="seg")))return false;d.dupPreg=o.seg?"seg":true;saveRend(r,true);dupVer(r,k);return true}
/* en la ficha: una línea que abre la comparación */
function dupBandaHTML(r,d){const pb=problemasDoc2(r,d),M=pb.b.concat(pb.a).some(esDupTodo);if(!M)return"";const o=dupInfo(r,d);if(!o)return"";
  const dijo=dupResp(d)&&!o.seg;if(dijo&&(editaPersona(r)||d.noDup2&&d.noDup2.rev))return""; /* quien revisa puede comparar aunque la persona haya dicho que es otra */
  return `<button type="button" class="dupbanda${dijo?" dijo":""}" data-a="rdDupComp" data-k="${esc(d.k)}">${ICO_ALERTA}<span><b>${dijo?esc(dupDijoTxt(r,d)):o.seg?dupYa(d,o):dupPreg(d)}</b><small>${dupNw(dupLinea(o,d,true))}</small></span><em>Comparar</em></button>`}
/* ---------- v235: la inteligencia artificial mira las dos fotos del posible duplicado ---------- */
const DUPIA={},DUPIA_T={};try{Object.assign(DUPIA,JSON.parse(localStorage.getItem("rd-dupia")||"{}"))}catch(e){}
const dupIAClave=(r,d,o)=>`${r.id}|${d.k}|${o.rid}|${o.k}`;
function dupIADe(r,d,o){const c=o&&o.rid&&o.k?DUPIA[dupIAClave(r,d,o)]:null;return c&&(c.mismo===true||c.mismo===false)?c:null}
function dupParIA(r,d){const y=dupIntDe(r,d);if(y)return{rid:r.id,k:y.k};const s=dupSrvDe(r,d);if(s&&!s.seguro&&s.rid&&s.k)return{rid:s.rid,k:s.k};return null}
let DUPIA_EN=false;
async function dupIARevisar(r){if(DUPIA_EN||!r||r.anulada||navigator.onLine===false||typeof odPedir!=="function")return;DUPIA_EN=true;let cambio=false;
  try{for(const d of docsDe(r)){if(d.noDup2||!/^a:/.test(String(d.foto||"")))continue;const o=dupParIA(r,d);if(!o)continue;const c=dupIAClave(r,d,o);
      if(DUPIA[c]||Date.now()-(DUPIA_T[c]||0)<120000)continue;DUPIA_T[c]=Date.now();
      let j=null;try{j=await Promise.race([odPedir("/od/rend/comparar",{rid:r.id,k:d.k,rid2:o.rid,k2:o.k}),new Promise((_,no)=>setTimeout(()=>no({code:"tiempo"}),45000))])}catch(e){continue}
      if(j&&j.final){DUPIA[c]={mismo:j.mismo===true?true:j.mismo===false?false:null,razon:String(j.razon||"").slice(0,120)};cambio=true}}
  }finally{DUPIA_EN=false}
  if(cambio){try{localStorage.setItem("rd-dupia",JSON.stringify(Object.fromEntries(Object.entries(DUPIA).slice(-400))))}catch(e){}
    if(rdv&&rdv.id===r.id&&/^rd[vd]$/.test(view))render()}}
const dupIATxt=c=>c?`<p class="dupia">Revisión automática de las fotos: <b>${c.mismo?"es el mismo comprobante":"son comprobantes distintos"}</b>${c.razon?` (${esc(c.razon)})`:""}.</p>`:"";
/* ---------- v236: volver a leer las fotos que fallaron ---------- */
const rdRevLee=r=>!!r&&!r.anulada&&r.estado!=="contabilizada"&&r.estado!=="aprobada"&&(puedeContab(r)||esContab());
const docsLecFallo=r=>docsDe(r).filter(d=>/^a:/.test(String(d.foto||""))&&d.lectura&&d.lectura.estado==="error"&&!LEYENDO[d.k]);
function releerBoxHTML(r){if(!(editaPersona(r)||rdRevLee(r))||navigator.onLine===false)return"";const n=docsLecFallo(r).length;if(!n)return"";
  return `<div class="info relbox"><span>${n===1?"1 foto no se pudo leer.":`${n} fotos no se pudieron leer.`}</span><button class="btn" data-a="rdReleerTodo">Volver a leer</button></div>`}
/* ---------- v235: documentos quitados por repetidos ---------- */
const quitadosDe=r=>Array.isArray(r&&r.quitados)?r.quitados.filter(q=>q&&q.doc):[];
function dupColHTML(x,t,bt){const src=x&&x.foto?fotoSrc(x.foto):"";return `<div class="dupc"><small>${esc(t)}</small>
    <button type="button" class="th${src?"":" miss"}" data-m="ver" data-ref="${esc(x.foto||"")}"${!src&&x.foto?` data-thref="${esc(x.foto)}"`:""} aria-label="Ver la foto en grande">${src?`<img src="${esc(src)}" alt="">`:x.foto?"Cargando…":"Sin foto"}</button>
    <b>${esc(x.emisor||"Sin comercio")}</b><span>${x.fecha?fmtD(x.fecha):"Sin fecha"}${x.horaDoc?" · "+esc(x.horaDoc):""}</span><span>${fmtDoc(x)} · ${x.folio?"N° "+esc(x.folio):"sin N°"}</span>${bt||""}</div>`}
function quitBoxHTML(r){const Q=quitadosDe(r);if(!Q.length)return"";const tot=Q.reduce((s,q)=>s+num(q.doc.total),0);
  return `<section class="quitbox" aria-label="Documentos quitados por repetidos"><h3>${Q.length===1?"Se quitó 1 documento repetido":`Se quitaron ${Q.length} documentos repetidos`}</h3>
    <p>Estaban dos veces (${fmtP(tot)}). La otra copia sigue en la rendición.</p>
    <ul>${Q.map((q,i)=>`<li><div class="dupi"><b>${esc(q.doc.emisor||"Documento")}</b><span>${q.doc.fecha?fmtD(q.doc.fecha):"Sin fecha"} · ${fmtDoc(q.doc)}</span></div><div class="dupb"><button class="btn" data-a="rdQuitComp" data-i="${i}">Comparar</button></div></li>`).join("")}</ul></section>`}
function quitComp(r,i){const q=quitadosDe(r)[i];if(!q)return;const y=q.igualA&&r.docs&&r.docs[q.igualA]||null,t=new Date(q.fecha||""),dm=isNaN(t)?"":` el ${String(t.getDate()).padStart(2,"0")}-${String(t.getMonth()+1).padStart(2,"0")}`;
  dupVer(r,"",{solo:true,d:q.doc,y,tit:"Documento quitado",sub:`Estaba dos veces: se quitó una copia${dm}.`,t1:"La quitada",t2:"La que sigue"})} /* v309 */
/* Contabilidad o el administrador quitan una copia repetida: queda en r.quitados y el servidor le avisa a quien rinde */
async function dupQuitar(r,k,otro){const d=r&&r.docs&&r.docs[k];if(!d||!esContab())return;
  const si=await ask("¿Quitar este documento?",`Se quita porque está dos veces. ${(r.persona&&primerNombre(r.persona.nombre))||"Quien rinde"} recibe un aviso con las dos fotos.`,"Quitar",true);if(!si||r.docs[k]!==d)return;
  (r.quitados=r.quitados||[]).push({k,fecha:new Date().toISOString(),por:yo(),motivo:"repetido",igualA:otro&&r.docs[otro]?otro:"",doc:JSON.parse(JSON.stringify(d))});
  delete r.docs[k];if(rdd===d)rdd=null;rdHist(r,"documento repetido quitado",`${d.emisor||"Documento"}${d.fecha?" del "+fmtD(d.fecha):""} por ${fmtP(num(d.total))}`);
  r.actualizado=new Date().toISOString();await saveRend(r,true);if(view==="rdd")go("rdv");else render();toast("Documento quitado. Se le avisa a quien rinde.")}
const dupRevPuede=r=>rdRevisa(r)&&!r.anulada&&r.estado!=="contabilizada"; /* v249: quien revisa también decide */
function dupOtro(r,d){if(!r||!d)return;const ed=editaPersona(r);if(!ed&&!dupRevPuede(r))return;if(ed)d.noDup=true;d.noDup2=Object.assign({fecha:new Date().toISOString(),por:yo()},ed?{}:{rev:true});if(!ed)rdHist(r,"revisado: no es duplicado",`${d.emisor||"Documento"}${d.fecha?" del "+fmtD(d.fecha):""} por ${fmtP(num(d.total))}`);rdv=r;rdTouch();render();toast(ed?"Anotado: es otro gasto.":"Anotado: no es duplicado.")}
const totalRend=r=>docsDe(r).reduce((s,d)=>s+valDoc(d),0); /* v230: la nota de crédito resta */
const centroDoc=(r,d)=>{const y=ncRef(r,d);return y&&!esNC(y)?centroDoc(r,y):d.centro||PREDIO_CENTRO[d.predio]||""}; /* v230: la nota de crédito, el del documento que rebaja */
/* v133 (M-17): N° de boleta o factura sin ceros a la izquierda ni otros signos; orden de llegada de dos documentos */
const folioNorm=f=>{const s=String(f||"").trim(),n=s.replace(/\D/g,"").replace(/^0+/,"");return n||s.toUpperCase()};
/* v189: posibles duplicados. Antes (v133) solo boletas sin RUT con el mismo total y fecha, y quien rinde lo veía como «dato
   en blanco». Ahora: mismo total y misma fecha, o mismo total y mismo N° (4 o más dígitos), cualquiera sea el tipo; no con RUT
   válidos distintos ni en peajes (se repiten). Mismo RUT y N° sigue siendo «Documento duplicado» (bloquea). */
const rdDupRut=x=>x.rut&&rutValido(x.rut)?normRut(x.rut):"";
function rdDupPar(d,y){
  if(!y||y===d)return false;const t=Math.round(num(d.total));if(!(t>0)||Math.round(num(y.total))!==t)return false;
  if(d.tipo==="peaje"||y.tipo==="peaje"||esKm(d)||esKm(y))return false; /* v245: el kilometraje no es duplicado */
  if(esNC(d)!==esNC(y))return false; /* v230: la nota de crédito y lo que rebaja no son duplicados */
  const ra=rdDupRut(d),rb=rdDupRut(y);if(ra&&rb&&ra!==rb)return false;
  const fo=f=>{const s=folioNorm(f);return /^\d{4,}$/.test(s)?s:""},fa=fo(d.folio),fb=fo(y.folio);
  if(ra&&ra===rb&&d.folio&&y.folio&&folioNorm(d.folio)===folioNorm(y.folio))return false; /* ese caso bloquea (v133) */
  {const ha=dupHora(d),hb=dupHora(y);if(ha!=null&&hb!=null&&ha!==hb)return false; /* v309: otra hora impresa, otra compra */
    if(folioNorm(d.folio)&&folioNorm(y.folio)&&folioNorm(d.folio)!==folioNorm(y.folio)&&!(ha!=null&&ha===hb))return false} /* v309: otro N°, otra compra */
  return (!!d.fecha&&d.fecha===y.fecha)||(!!fa&&fa===fb)}
function rdDupDe(r,d){
  const par=y=>rdDupPar(d,y)&&docAntes(y,d);
  let y=Object.values(r.docs||{}).find(par);if(y)return{otra:r,y};
  for(const x of rendVals()){if(!x||x.id===r.id||x.anulada)continue;y=Object.values(x.docs||{}).find(par);if(y)return{otra:x,y}}
  return null}
const rdDupDonde=(r,x)=>x.otra===r?"en esta rendición":`en ${esMiaR(x.otra)?"tu rendición":"la rendición de "+((x.otra.persona&&x.otra.persona.nombre)||"otra persona")} de ${periodoTxt(x.otra.periodo).toLowerCase()}`;
/* v274: en otra rendición, quién la rindió y cuándo (primer envío o, sin enviar, cuándo se agregó el documento), como el aviso del servidor */
const rdDupQuien=x=>{if(esMiaR(x.otra))return "hay uno igual en otra rendición tuya";if(dupBor(x.otra))return dupUnoSin((x.otra.persona&&x.otra.persona.nombre)||quien(x.otra.creadoPor));const cu=String(kpiEnvio1(x.otra)||x.y.creado||"").slice(0,10);
  return `${(x.otra.persona&&x.otra.persona.nombre)||quien(x.otra.creadoPor)||"otra persona"} rindió uno igual${/^\d{4}-\d{2}-\d{2}$/.test(cu)?" el "+cu.slice(8,10)+"-"+cu.slice(5,7):""}`};
const rdDupTxt=(r,d,x)=>`Posible duplicado: ${x.otra===r?"en esta rendición hay otro igual":rdDupQuien(x)} (mismo total y ${d.fecha&&d.fecha===x.y.fecha?"fecha":"número"}).${d.noDup?" Quien rinde indicó que es otro gasto.":""}`; /* v309: corto */
const esDupMsg=m=>/^Posible duplicado:/.test(m);
/* v202 (Benja: «que deje enviarlo igualmente… si no, igual estamos siendo demasiado restrictivos»): «Ticket / vale» y «Otro» no
   bloquean; avisan y Contabilidad decide. «Revisa el N°»: mismo RUT y N° con otro total y otra fecha (la lectura pudo tomar otro
   número, como la dirección del local). */
/* v207: a quien revisa (jefatura, Contabilidad) le hablan como revisor; a quien rinde, como siempre */
const rdOtroMira=r=>!!(r&&ME&&!esMiaR(r));
const noBolMsg=(d,r)=>rdOtroMira(r)?(d.tipo==="otro"?"No es boleta ni factura chilena. Contabilidad decide si lo acepta.":"No es boleta ni factura: es el comprobante de la tarjeta. Contabilidad decide si lo acepta.")
  :d.tipo==="otro"?"No es boleta ni factura chilena. Puedes enviarlo, pero Contabilidad puede rechazarlo."
  :"No es boleta ni factura: parece el comprobante de la tarjeta. Lo correcto es la boleta (suele venir arriba en el mismo papel). Puedes enviarlo, pero Contabilidad puede rechazarlo.";
/* v203: documento en otra moneda: el servidor manda cambio {moneda, monto, valor, fecha} y el total ya en pesos */
function rdAplicarCambio(d,x){const c=x&&x.cambio;if(!c||!c.moneda||!(+c.monto>0)){if(x&&(!x.moneda||String(x.moneda).toUpperCase()==="CLP")){delete d.moneda;delete d.montoMoneda;delete d.tc;delete d.tcFecha}return}
  d.moneda=c.moneda;d.montoMoneda=+c.monto;if(+c.valor>0){d.tc=+c.valor;d.tcFecha=c.fecha||"";d.total=Math.round(d.montoMoneda*d.tc)}else{delete d.tc;delete d.tcFecha}d.neto=0;d.iva=0}
const fmtMon=(m,v)=>`${m==="USD"?"US$":m==="EUR"?"€":m+" "}${Number(v).toLocaleString("es-CL",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
const monMsg=(d,r)=>{const o=rdOtroMira(r);return d.tc?`En ${d.moneda==="EUR"?"euros":"dólares"}: ${fmtMon(d.moneda,d.montoMoneda)} × ${fmtMon("$",d.tc).replace("$ ","$")} (${d.moneda==="EUR"?"euro":"dólar observado"} del ${fmtD(d.tcFecha)}) = ${fmtP(Math.round(d.montoMoneda*d.tc))}.${o?"":" Si el banco te cobró otro monto en pesos, corrige el total."}`
  :`En ${d.moneda==="EUR"?"euros":"dólares"}: ${fmtMon(d.moneda,d.montoMoneda)}. ${o?"Falta el total en pesos que cobró el banco.":"Escribe el total en pesos que te cobró el banco."}`};
const esMonMsg=m=>/^En (dólares|euros):/.test(m);
/* v203: texto corto de un problema, para la lista (el detalle queda en la ficha) */
function msgCorto(m){m=String(m||"");{const q=/^Documento duplicado: ya lo rindió (.+?)(?: el \d\d-\d\d)?\./.exec(m);if(q)return "Ya lo rindió "+q[1];const q1=/^Documento duplicado: esta boleta o factura \(mismo RUT y número\) ya está en la rendición de (.+?) de \S+ de \d{4}/.exec(m);if(q1)return "Ya lo rindió "+q1[1]; /* v274 */const q3=/^Documento duplicado: (.+?) lo tiene en una rendición sin enviar/.exec(m);if(q3)return "Lo tiene "+q3[1]; /* v313 */const q2=/^Posible duplicado: (.+?) (?:rindió|tiene) uno igual/.exec(m);if(q2)return "¿El mismo que "+q2[1]+"?";if(/^Posible repetido/.test(m))return "¿Repetido aquí?";if(/^Documento duplicado: ya está en otra rendición tuya/.test(m))return "Ya está en otra rendición tuya"} /* v233: corto */
  const T=[[/^Falta el tipo de gasto/,"Falta el tipo de gasto"],[/^Falta el centro de costo/,"Falta el centro de costo"],[/^Falta la foto/,"Falta la foto"],[/^Falta el total/,"Falta el total"],
    [/^Falta el RUT/,"Falta el RUT del emisor"],[/^Revisa el N°/,"N° repetido con otra boleta"],[/^Total cambiado a mano/,"Total cambiado a mano"],[/^No es boleta ni factura/,"No es boleta ni factura"],[/^Documento duplicado/,"Documento repetido"],
    [/^Posible duplicado/,"Posible duplicado"],[/^En (dólares|euros):.*= \$[\d.]+\.$/,"En dólares, pasado a pesos"],[/^En (dólares|euros)/,"En dólares: revisa el total en pesos"],[/^La fecha es futura/,"Fecha futura"],[/^Revisa la fecha/,"¿Día y mes al revés?"],[/^Tipo de documento no válido/,"Tipo de documento no válido"],[/^El RUT .* no calza|^El RUT .* incompleto/,"RUT con error"]];
  const x=T.find(([r])=>r.test(m));if(x)return x[1];const s=m.split(/(?<=\.)\s/)[0].replace(/\.$/,"");return s.length>60?s.slice(0,57)+"…":s}
const esNoBolMsg=m=>/^No es boleta ni factura/.test(m),esNumMsg=m=>/^Revisa el N°/.test(m);
const docAntes=(x,y)=>{const a=String(x.creado||""),b=String(y.creado||"");return a<b||(a===b&&String(x.k||"")<String(y.k||""))};
/* v262: fechas. fISO completa con ceros (2026-12-2 → 2026-12-02); fInvertida dice si el día y el mes pudieron leerse al revés
   (la fecha tiene más de 60 días al subir el documento y, dada vuelta, queda dentro de esos 60 días); fechaRevesDoc la aplica a un documento */
const fISO=s=>{const m=String(s||"").trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);if(!m||+m[2]<1||+m[2]>12||+m[3]<1||+m[3]>31)return "";return `${m[1]}-${m[2].padStart(2,"0")}-${m[3].padStart(2,"0")}`};
const fDias=(a,b)=>Math.round((new Date(b+"T12:00:00Z")-new Date(a+"T12:00:00Z"))/864e5);
function fInvertida(f,hoy,futura){const m=String(f||"").match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m||+m[3]>12||m[3]===m[2])return "";
  const sw=fISO(`${m[1]}-${m[3]}-${m[2]}`);if(!sw||sw>hoy||new Date(sw+"T12:00:00Z").getUTCDate()!==+m[2])return "";
  return futura?(f>hoy?sw:""):(fDias(f,hoy)>60&&fDias(sw,hoy)<=60?sw:"")}
const fechaRevesDoc=(d,futura)=>d.fecha&&!d.fechaMano&&!(d.timbre&&d.timbre.fe)&&!esKm(d)?fInvertida(d.fecha,futura?today():(String(d.creado||"").slice(0,10)||today()),futura):"";
const fechaRevesTxt=f=>{const [,m,d]=f.split("-");return `¿Es el ${+d} de ${FD_MESL[+m-1]}? Puede que el día y el mes se hayan leído al revés.`};
/* Problemas de un documento: b impide enviar · a advertencia (se envía igual y quien revisa la ve) */
function problemasDoc2(r,d){
  const b=[],a=[];
  if(!d.foto)b.push(esKm(d)?"Falta la imagen del recorrido: márcalo de nuevo.":"Falta la foto del documento.");
  if(esKm(d)){const k=d.km||{},c=gastoDe(d);if(!k.o||!k.d||!(num(k.km)>0))b.push("Falta el recorrido: marca el origen y el destino en el mapa.");if(c&&c.id!==KM_GASTO)b.push("El kilometraje se rinde con el tipo de gasto «Kilometraje en vehículo propio».")} /* v245 */
  if(!(num(d.total)>0))b.push("Falta el total.");
  if(esNC(d)){const y=ncRef(r,d); /* v230 */
    if(!y)b.push("Indica qué boleta o factura rebaja esta nota de crédito (tiene que estar en esta rendición).");
    else if(!ncPuedeRef(y))b.push("Una nota de crédito solo puede rebajar una boleta o una factura.");
    else{const reb=ncRebaja(r,y);if(reb>num(y.total))b.push(`Las notas de crédito (${fmtP(reb)}) suman más que el documento que rebajan (${fmtP(num(y.total))}).`);
      if(d.rut&&y.rut&&rutValido(d.rut)&&rutValido(y.rut)&&!ncMismoRut(d,y))a.push("El RUT de la nota de crédito no es el mismo del documento que rebaja.")}}
  /* v133 (M-16): con timbre de nota de crédito, guía o nota de débito no sirve aunque se cambie el tipo a mano */
  if(d.timbre&&d.timbre.td&&!TD_TIPO98[d.timbre.td]&&r.estado!=="aprobada"&&r.estado!=="contabilizada")b.push(`El timbre del SII dice «${TD_NOMBRE98[d.timbre.td]||"otro documento"}», que no sirve para rendir aunque se cambie el tipo. Elimina el documento o cambia la foto.`);
  else if((d.tipo==="vale"||d.tipo==="otro")&&r.estado!=="aprobada"&&r.estado!=="contabilizada")a.push(noBolMsg(d,r)); /* v202: se envía igual; Contabilidad decide */
  else if(!TIPOS_RENDIR.includes(d.tipo)&&!esKm(d)&&r.estado!=="aprobada"&&r.estado!=="contabilizada")b.push(`Tipo de documento no válido: «${TIPO_DOC[d.tipo]||"sin tipo"}» no sirve para rendir; solo facturas, boletas y comprobantes de peaje. Cambia el tipo o elimina el documento.`);
  if(d.timbre&&TD_TIPO98[d.timbre.td]==="nota_credito"&&!esNC(d)&&r.estado!=="aprobada"&&r.estado!=="contabilizada")b.push("El timbre del SII dice «Nota de crédito»: cambia el tipo de documento a «Nota de crédito» e indica qué boleta o factura rebaja."); /* v230 */
  if(d.tipo==="peaje"&&gastoDe(d)&&!esGastoPeaje(d))b.push("Un comprobante de peaje solo se rinde con el tipo de gasto «Peajes / barcaza». Cambia el tipo de gasto o el tipo de documento.");
  /* en facturas y boletas de honorarios el RUT viene impreso y Finnegans lo exige; en boletas es opcional */
  const rutObl=d.tipo==="factura"||d.tipo==="boleta_honorarios";
  if(d.rut&&!rutValido(d.rut)){const c=String(d.rut).replace(/[^0-9kK]/g,"");
    const msg=c.length<8?`El RUT ${d.rut} está incompleto.`:`El RUT ${d.rut} no calza: con esos números el dígito verificador sería -${rutDV(d.rut)}. Revisa la foto; la lectura pudo confundir un número.`;
    if(rutObl)b.push(msg);else a.push(msg+" Mientras no se corrija, no se usa (en boletas el RUT es opcional).")}
  if(rutObl&&!String(d.rut||"").trim())b.push(`Falta el RUT del emisor: en ${d.tipo==="factura"?"facturas":"boletas de honorarios"} es obligatorio (viene impreso en el documento).`);
  if(d.fecha&&d.fecha>today()){const sw=fechaRevesDoc(d,true);b.push("La fecha es futura."+(sw?" "+fechaRevesTxt(sw):""))}
  else if(r.estado!=="aprobada"&&r.estado!=="contabilizada"){const sw=fechaRevesDoc(d);if(sw)a.push("Revisa la fecha: "+fechaRevesTxt(sw).replace("¿Es","¿es"))} /* v262 */
  if(!esNC(d)){if(!centroDoc(r,d))b.push("Falta el centro de costo.");
  if(!gastoDe(d))b.push("Falta el tipo de gasto.")} /* v230: la nota de crédito usa los del documento que rebaja */
  /* v133 (M-17): el N° se compara sin ceros a la izquierda; solo la copia más nueva queda bloqueada (la original sigue su curso) */
  if(d.rut&&d.folio){const fd=folioNorm(d.folio),mismoN=y=>y!==d&&esNC(y)===esNC(d)&&y.rut&&y.folio&&normRut(y.rut)===normRut(d.rut)&&folioNorm(y.folio)===fd,
    igual=y=>mismoN(y)&&(num(y.total)===num(d.total)||String(y.fecha||"")===String(d.fecha||""))&&docAntes(y,d); /* v202: con otro total y otra fecha no es copia */const otra=rendVals().find(x=>x.id!==r.id&&!x.anulada&&Object.values(x.docs||{}).some(igual));
    if(otra){const quien_=otra.persona&&otra.persona.nombre||quien(otra.creadoPor)||"otra persona",mia=esMiaR(otra);
      const cu=dupDM({cuando:String(kpiEnvio1(otra)||"").slice(0,10)});b.push(`Documento duplicado: ${mia?"ya está en otra rendición tuya, la de "+periodoTxt(otra.periodo).toLowerCase():dupBor(otra)?dupSinEnv(quien_):`ya lo rindió ${quien_}${cu?" el "+cu:""}`}. Elimínalo para enviar (mismo RUT y número).`)}
    else if(Object.values(r.docs||{}).some(igual))b.push("Documento duplicado: está dos veces en esta misma rendición. Elimina una (mismo RUT y número).");
    else if(rendVals().some(x=>!x.anulada&&Object.values(x.docs||{}).some(y=>mismoN(y)&&num(y.total)!==num(d.total)&&String(y.fecha||"")!==String(d.fecha||""))))a.push(`Revisa el N° ${d.folio}: otra boleta de ${d.emisor||"este comercio"} tiene el mismo N° con otro total. Puede que se haya leído otro número del papel.`)}
  /* v189: posible duplicado (mismo total y fecha, o mismo total y N°, en cualquier tipo); aviso en el más nuevo */
  {const x=rdDupDe(r,d);if(x)a.push(rdDupTxt(r,d,x))}
  {const s=DUPSRV[r.id]&&DUPSRV[r.id].res&&DUPSRV[r.id].res[d.k];if(s&&!b.some(m=>/^Documento duplicado/.test(m))&&!a.some(m=>/^Posible duplicado/.test(m))){ /* v232: lo dice el servidor */
    if(s.seguro&&r.estado!=="aprobada"&&r.estado!=="contabilizada")b.push(`Documento duplicado: ${dupQuienC(s)}. Elimínalo para enviar.`); /* v233: corto */
    else if(!s.seguro&&(dupIADe(r,d,s)||{}).mismo===true){if(r.estado!=="aprobada"&&r.estado!=="contabilizada")b.push(`Documento duplicado: ${dupQuienC(s)}. Elimínalo para enviar.`)} /* v235: las fotos son el mismo */
    else if(!s.seguro&&(dupIADe(r,d,s)||{}).mismo!==false){const m=`Posible duplicado: ${s.mia?"hay uno igual en otra rendición tuya":s.estado==="borrador"?dupUnoSin(s.persona):`${s.persona||"otra persona"} rindió uno igual${dupDM(s)?" el "+dupDM(s):""}`}. ¿Es el mismo?`; /* v233: rojo hasta que responda */
      if(DUP_ACT.has(r.estado||"borrador")&&!dupResp(d))b.push(m);else a.push(dupResp(d)?m.replace(" ¿Es el mismo?"," Dijo que es otro gasto."):m)}}}
  {const y=!b.some(m=>/^Documento duplicado|^Posible duplicado/.test(m))&&!a.some(m=>/^Posible duplicado/.test(m))&&dupIntDe(r,d); /* lo que ya avisa la v189 (no peajes) sigue con su pregunta */const ia=y&&dupIADe(r,d,{rid:r.id,k:y.k}); /* v235 */
    if(ia&&ia.mismo===true){const m=`Documento duplicado: misma boleta que ${dupRef(y)}.`;if(r.estado!=="aprobada"&&r.estado!=="contabilizada")b.push(m);else a.push(m)}
    else if(y&&!(ia&&ia.mismo===false)){const m=`Posible repetido con ${dupRef(y)}. ¿Es el mismo?`; /* v233; v234: con cuál */
    if(DUP_ACT.has(r.estado||"borrador")&&!dupResp(d))b.push(m);else a.push(dupResp(d)?m.replace(" ¿Es el mismo?"," Dijo que es otro gasto."):m)}}
  /* v133 (M-16): la lectura con IA dice que la foto no se lee o no es una boleta o factura */
  if(d.lectura&&d.lectura.estado==="ok"&&d.lectura.legible===false)a.push("La lectura automática dice que la foto no se lee bien o no parece una boleta o factura: revisa que sea la foto correcta.");
  if(d.lectura&&d.lectura.estado==="pendiente")a.push("La foto todavía no se ha leído (se lee al tener señal).");
  if(d.lectura&&d.lectura.estado==="error")a.push("La lectura automática falló; los datos quedan como los escribas.");
  if(d.moneda&&+d.montoMoneda>0)a.push(monMsg(d,r)); /* v203 */
  if(!d.emisor&&!esKm(d))a.push("Sin nombre del emisor.");
  if(d.tipo!=="vale"&&d.tipo!=="otro"&&d.tipo!=="peaje"&&!esKm(d)){if(!d.rut&&!rutObl)a.push("Sin RUT del emisor.");if(!d.folio)a.push("Sin número de boleta o factura.")}
  if(!d.fecha){if(DUP_ACT.has(r.estado||"borrador")&&!(d.lectura&&/^(leyendo|pendiente)$/.test(d.lectura.estado)))b.push("Falta la fecha del documento.");else a.push("Sin fecha.")}else{ /* v235: obligatoria para enviar */const per=r.periodo;const f=String(d.fecha).slice(0,7);const [y,m]=per.split("-").map(Number);const ant=new Date(y,m-2,1);const antP=`${ant.getFullYear()}-${String(ant.getMonth()+1).padStart(2,"0")}`;if(f!==per&&f!==antP)a.push(`La fecha ${fmtD(d.fecha)} no corresponde al período (${periodoTxt(per)} o el mes anterior).`)}
  /* v135: propina incluida en el total (con timbre del SII el total es el del documento, sin propina) */
  const prop=num(d.propina)>0&&!(d.timbre&&d.timbre.mnt>0&&num(d.total)===d.timbre.mnt)?Math.round(num(d.propina)):0;
  if(prop)a.push(`El total incluye una propina de ${fmtP(prop)}, que no forma parte del documento tributario.`);
  if(num(d.neto)>0&&num(d.iva)>0&&Math.abs(num(d.neto)+num(d.iva)-(num(d.total)-prop))>2)a.push("Neto más IVA no cuadra con el total.");
  timbreDiferencias(d).forEach(x=>a.push(x));
  {const t0=dTotIA(d),t=Math.round(num(d.total));if(t0&&t>0&&t!==t0&&!d.timbre&&!esNC(d)&&!(d.moneda&&+d.montoMoneda>0)&&!(d.estadoRev==="obs"&&d.obsCampo==="total"))a.push(`Total cambiado a mano: la foto dice ${fmtP(t0)} y se rindió ${fmtP(t)}.`)} /* v239 */
  if(lecFacturaSinNeto(d)&&!(d.lectura&&/^(leyendo|pendiente)$/.test(d.lectura.estado)))a.push("Falta el neto y el IVA de la factura.");
  if(!String(d.glosa||"").trim()&&!esNC(d))a.push("Sin detalle del gasto.");
  if(colPideP(d)&&!colPersL(d).length){const m="Faltan las personas de la colación (cantidad y nombres).";if(DUP_ACT.has(r.estado||"borrador"))b.push(m);else a.push(m)} /* v238 */
  if(colRige(d)&&colDia(r,d.fecha).exc){if(!String(d.glosa||"").trim()&&r.estado!=="aprobada"&&r.estado!=="contabilizada"){b.push("Esta colación es de un día que pasa el tope: en «Detalle» explica por qué (por ejemplo, con quién fue).");const i=a.indexOf("Sin detalle del gasto.");if(i>=0)a.splice(i,1)}a.push(colMsg(r,d))} /* v225 */
  if(d.lectura&&d.lectura.estado==="ok"&&d.lectura.confianza!=null&&d.lectura.confianza<0.6&&!d.revisadoManual)a.push("Lectura automática con baja confianza: conviene revisar los datos.");
  if(d.noDup2&&d.noDup2.rev){const sg=(DUPSRV[r.id]&&DUPSRV[r.id].res&&DUPSRV[r.id].res[d.k]||{}).seguro,dup=m=>/^(Documento duplicado|Posible duplicado|Posible repetido)/.test(m)&&!/mismo RUT/.test(m)&&!(sg&&/^Documento duplicado/.test(m)),n=(d.noDup2.por&&d.noDup2.por.nombre)||"quien revisa"; /* v249 */
    if(b.some(dup)||a.some(dup)){for(let i=b.length-1;i>=0;i--)if(dup(b[i]))b.splice(i,1);for(let i=a.length-1;i>=0;i--)if(dup(a[i]))a.splice(i,1);a.push(`Revisado por ${n}: no es duplicado.`)}}
  return{b,a};
}
const docCompleto=(r,d)=>problemasDoc2(r,d).b.length===0;
const docAdvertencias=(r,d)=>problemasDoc2(r,d).a;

/* ---------- Motor contable (reglas de CAPAC SpA para FinnegansGO) ---------- */
/* Imputación de un documento: cuenta, producto, partida, centro, bien de uso y tercero, con sus alertas.
   n: "b" bloquea la aprobación contable · "r" revisar */
function imputar(r,d,sinAj){
  const al=[],A=(n,m,x)=>al.push(Object.assign({n,m},x||{}));
  const cat=gastoDe(d),centro=centroDoc(r,d),adm=centro===CENTRO_ADM,aj=sinAj?{}:(d.aj||{});
  let cuenta="",prod="",part="",ter="",bu="",dist=null,terPend="";
  if(!cat)A("b","Falta el tipo de gasto.");else if(cat.otro)A("b","Tipo de gasto «Otro»: Contabilidad debe clasificarlo.");
  if(cat&&!cat.otro){
    prod=adm?(cat.pa||cat.pp||""):(cat.pp||"");part=adm?(cat.para||cat.parp||""):(cat.parp||"");
    if(cat.fija)cuenta=cat.cp||cat.ca||"";
    else if(d.tipo==="factura")cuenta="210201";
    else if(d.tipo==="boleta_honorarios")cuenta="210203";
    else if(adm){cuenta=cat.ca||"";if(!cuenta&&!aj.cuenta)A("b",`«${cat.n}» no tiene cuenta de Administración: cambia el centro de costo o el tipo de gasto.`)}
    else cuenta=cat.cp||cat.ca||"";
  }
  if(aj.cuenta)cuenta=String(aj.cuenta).trim();if(aj.producto)prod=String(aj.producto).trim().toUpperCase();if(aj.partida)part=String(aj.partida).trim().toUpperCase();
  if(CTA_SIN_PROD.includes(cuenta))prod="";
  /* tercero: el código exacto del maestro de organizaciones */
  const sinTer=(cat&&cat.ter==="no")||cuenta==="210202";
  if(aj.tercero){const o=orgPorRut(aj.tercero);ter=o?o[0]:String(aj.tercero).trim();
    if(!o&&maeTiene("orgs")){ter="";if(CTA_CON_TER.includes(cuenta)){terPend=rutFin(aj.tercero);A("p",`Por crear en Finnegans: tercero RUT ${terPend} de la cuenta ${cuenta}.`,{rut:terPend,nombre:"Tercero de la cuenta "+cuenta,tipo:"persona o proveedor"})}else A("r",`El tercero ${aj.tercero} no está en Finnegans; la línea va sin tercero.`)}}
  else if(!sinTer&&d.rut&&rutValido(d.rut)){const o=orgPorRut(d.rut);if(o)ter=o[0]}
  if(sinTer)ter="";
  if(CTA_CON_TER.includes(cuenta)&&!ter&&!terPend){
    if((cuenta==="210201"||cuenta==="210203")&&d.rut&&rutValido(d.rut)&&maeTiene("orgs")){terPend=rutFin(d.rut);A("p",`Proveedor por crear en Finnegans: ${d.emisor||"(sin nombre)"}, RUT ${terPend}.`,{rut:terPend,nombre:d.emisor||"(sin nombre)",tipo:cuenta==="210201"?"proveedor":"prestador de honorarios"})}
    else if(cuenta==="210201"||cuenta==="210203"){} /* sin RUT: ya lo marca la revisión del documento */
    else A("b",`La cuenta ${cuenta} necesita el RUT del tercero (escríbelo en el ajuste contable).`);
  }
  if(/^4106/.test(cuenta))bu=d.bu||"OTROS";
  if(cat&&cat.dist&&d.dist){dist=distTabla(d.dist);if(!dist||!dist.length){A("b",`No está la tabla de distribución «${d.dist}» en los maestros.`);dist=null}}
  /* alertas de criterio */
  const tot=Math.round(num(d.total));
  if(tot>=UMBRAL_AF)A("r",`Monto alto (${fmtP(tot)}): evaluar si es activo fijo en vez de gasto.`);
  if(d.tipo==="factura"&&d.rutReceptor&&normRut(d.rutReceptor)!==normRut(CAPAC_RUT))A("r",`Factura emitida a ${d.receptor||d.rutReceptor}, no a CAPAC: no va a Proveedores; evaluar gasto directo o cuenta por cobrar a la relacionada.`);
  const em=normTxt(d.emisor);
  if(/SAESA/.test(em)&&d.rut&&normRut(d.rut)!==normRut("76073162-5"))A("r","SAESA tiene RUT 76073162-5: revisar el RUT del documento.");
  if(/OSORNO/.test(em)&&/(LUZ|ELECTRICA)/.test(em)&&d.rut&&normRut(d.rut)!==normRut("96531500-4"))A("r","Luz Osorno tiene RUT 96531500-4: revisar el RUT del documento.");
  if(/TRONADOR|PUDUHUE/.test(normTxt(d.receptor)))A("r","Documento a nombre de una empresa relacionada: evaluar cuenta por cobrar.");
  return{cat,centro,adm,cuenta,prod,part,ter,terPend,bu,dist,al};
}
/* reparte un monto según dispositivos; la diferencia de redondeo va a la línea con más dispositivos (como en las importaciones de Contabilidad) */
function repartir(total,rows){const T=rows.reduce((s,x)=>s+(+x.disp||0),0)||1;const ms=rows.map(x=>Math.round(total*(+x.disp||0)/T));const dif=total-ms.reduce((s,m)=>s+m,0);
  if(dif&&ms.length){let k=0;rows.forEach((x,i)=>{if((+x.disp||0)>(+rows[k].disp||0))k=i});ms[k]+=dif}return ms}
const corta=(t,n)=>t.length>n?t.slice(0,n).trim():t;
function glosaUna(d,cat){const obj=normTxt(d.glosa)||normTxt(cat?cat.n:"GASTO");const ab=(DOCABR[d.tipo]||DOCABR.otro)[0];const fol=normTxt(d.folio);return corta([corta(obj,70),ab+(fol?" "+fol:""),normTxt(d.emisor)].filter(Boolean).join(" - "),150)}
function glosaVarias(ds,cat){
  const objs=[...new Set(ds.map(d=>normTxt(d.glosa)).filter(Boolean))];
  let obj=!objs.length?normTxt(cat?cat.n:"GASTOS"):objs.length<=2?objs.join(" Y "):normTxt(cat?cat.n:objs[0]);if(obj.length>70)obj=corta(normTxt(cat?cat.n:obj),70);
  const tipos=[...new Set(ds.map(d=>d.tipo||"otro"))],pl=tipos.length===1?(DOCABR[tipos[0]]||DOCABR.otro)[1]:"DOCUMENTOS";
  const fols=ds.map(d=>normTxt(d.folio));const docs=ds.length<=4&&fols.every(Boolean)?`${pl} ${fols.length===2?fols.join(" Y "):fols.join("/")}`:`${ds.length} ${pl}`;
  const ems=[...new Set(ds.map(d=>normTxt(d.emisor)).filter(Boolean))];
  return corta([obj,docs,ems.length===1?ems[0]:""].filter(Boolean).join(" - "),150)}
function validarLinea(l){
  const o=[],A=(n,m)=>o.push({n,m});
  if(!l.cuenta)A("b","Hay una línea sin cuenta.");
  else{if(CTA_BLOQ[l.cuenta])A("b",`La cuenta ${l.cuenta} ${CTA_BLOQ[l.cuenta]}.`);if(maeTiene("cuentas")&&!MAE.cuentas[l.cuenta])A("b",`La cuenta ${l.cuenta} no está en el plan de cuentas.`)}
  if(!CTA_SIN_PROD.includes(l.cuenta)){if(!l.prod)A("b",`Falta el producto en la línea de la cuenta ${l.cuenta}.`);else if(maeTiene("productos")&&!MAE.productos[l.prod])A("b",`El producto ${l.prod} no está activo en el maestro de productos.`)}
  if(!l.part)A("b",`Falta la partida financiera en la línea de la cuenta ${l.cuenta}.`);else if(maeTiene("partidas")&&!MAE.partidas[l.part])A("b",`La partida ${l.part} no está en el maestro de dimensiones.`);
  if(!l.centro)A("b","Hay una línea sin centro de costo.");else if(!centroExiste(l.centro))A("b",`El centro de costo ${l.centro} no existe.`);
  if(/^4106/.test(l.cuenta)&&!l.bu)A("b",`La cuenta ${l.cuenta} necesita bien de uso.`);
  if(l.bu&&maeTiene("bienes")&&!MAE.bienes[l.bu])A("b",`El bien de uso ${l.bu} no está activo en el maestro.`);
  if(l.bu&&l.cuenta==="210201")A("b","Una factura (210201) no lleva bien de uso.");
  if(CTA_CON_TER.includes(l.cuenta)&&!l.ter&&!l.terPend)A("b",`La cuenta ${l.cuenta} necesita tercero (RUT).`);
  if(/^42/.test(l.cuenta)&&l.centro&&l.centro!==CENTRO_ADM)A("r",`Cuenta ${l.cuenta} (Administración) en el centro productivo ${l.centro}.`);
  if(/^41/.test(l.cuenta)&&l.centro===CENTRO_ADM)A("r",`Cuenta ${l.cuenta} (producción) en el centro de Administración.`);
  return o;
}
/* Asiento completo de una rendición: gastos al DEBE (boletas consolidadas, facturas una por una, gastos compartidos distribuidos)
   y al HABER el fondo por rendir de la persona, una línea por cada combinación de centro + partida */
function rdDescAsiento(r){const per=String(r.periodo||"").split("-");return `RENDICION ${per[1]||""}-${per[0]||""} ${normTxt(r.persona&&r.persona.nombre)}${(r.n||1)>1?" N"+r.n:""}`.trim()}
function rdAsiento(r){
  const D=docsDe(r),al=[],deb=[],grupos={},nc=[];const add=(n,m,k)=>al.push({n,m,k:k||""});
  const c=colabDe(r),per=String(r.periodo||"").split("-");
  const desc=rdDescAsiento(r);
  D.forEach(d=>{
    if(esNC(d)){const P=problemasDoc2(r,d);P.b.forEach(m=>add("b",m,d.k)); /* v230: va al haber con la imputación del documento que rebaja */
      const y=ncRef(r,d),tot=Math.round(num(d.total));if(!y||!ncPuedeRef(y)||!(tot>0))return;const im=imputar(r,y);if(im.cuenta)nc.push({d,y,im,tot});return}
    {const P=problemasDoc2(r,d);P.b.forEach(m=>add("b",m,d.k));P.a.filter(esDupMsg).forEach(m=>add("r",m,d.k))} /* v189: posibles duplicados en «Por revisar» */
    const im=imputar(r,d);im.al.forEach(a=>al.push(Object.assign({},a,{k:d.k})));
    const tot=Math.round(num(d.total));if(!im.cuenta||!(tot>0))return;
    const fac=im.cuenta==="210201"||im.cuenta==="210203";
    let key;
    if(im.dist)key=fac?"F|"+d.k:["D",d.dist,im.ter,d.bu||""].join("|");
    else key=(fac||(im.cat&&im.cat.fija))?"S|"+d.k:["C",im.cuenta,im.prod,im.centro,im.part,im.ter,im.bu].join("|");
    let g=grupos[key];if(!g){g=grupos[key]={im,docs:[],tot:0,dist:!!im.dist,fac};deb.push(g)}g.docs.push(d);g.tot+=tot});
  const L=[];
  deb.forEach(g=>{const im=g.im,ks=g.docs.map(d=>d.k);
    if(!g.dist){L.push({lado:"D",cuenta:im.cuenta,prod:im.prod,part:im.part,centro:im.centro,ter:im.ter,terPend:im.terPend||"",bu:im.bu,monto:g.tot,glosa:g.docs.length===1?glosaUna(g.docs[0],im.cat):glosaVarias(g.docs,im.cat),docs:ks});return}
    const d0=g.docs[0],rows=im.dist,ms=repartir(g.tot,rows),n=g.docs.length,serv=normTxt(d0.dist);
    const tipos=[...new Set(g.docs.map(d=>d.tipo||"otro"))],pl=tipos.length===1?(DOCABR[tipos[0]]||DOCABR.otro)[1]:"DOCUMENTOS";
    const base=g.fac?`${serv} - ${(DOCABR[d0.tipo]||DOCABR.otro)[0]}${d0.folio?" "+normTxt(d0.folio):""}`:n>1?`${serv} (${n} ${pl})`:serv;
    rows.forEach((x,i)=>{if(!ms[i])return;const cta=g.fac?im.cuenta:(x.cuenta||im.cuenta);
      L.push({lado:"D",cuenta:cta,prod:CTA_SIN_PROD.includes(cta)?"":(x.prod||im.prod),part:x.part||im.part,centro:x.centro,ter:im.ter,terPend:im.terPend||"",bu:/^4106/.test(cta)?(d0.bu||"OTROS"):"",monto:ms[i],glosa:`${base} - DISTRIBUCION DISPOSITIVOS - ${normTxt(x.centro)}`,docs:ks})})});
  const NCL=[]; /* v230: notas de crédito al haber */
  nc.forEach(({d,y,im,tot})=>{const glo=corta(["NOTA DE CREDITO"+(d.folio?" "+normTxt(d.folio):""),normTxt(d.emisor||y.emisor),"REBAJA "+(DOCABR[y.tipo]||DOCABR.otro)[0]+(y.folio?" "+normTxt(y.folio):"")].filter(Boolean).join(" - "),150);
    if(!im.dist){NCL.push({lado:"H",nc:true,cuenta:im.cuenta,prod:im.prod,part:im.part,centro:im.centro,ter:im.ter,terPend:im.terPend||"",bu:im.bu,monto:tot,glosa:glo,docs:[d.k]});return}
    const fac=im.cuenta==="210201"||im.cuenta==="210203",rows=im.dist,ms=repartir(tot,rows);
    rows.forEach((x,i)=>{if(!ms[i])return;const cta=fac?im.cuenta:(x.cuenta||im.cuenta);
      NCL.push({lado:"H",nc:true,cuenta:cta,prod:CTA_SIN_PROD.includes(cta)?"":(x.prod||im.prod),part:x.part||im.part,centro:x.centro,ter:im.ter,terPend:im.terPend||"",bu:/^4106/.test(cta)?(y.bu||"OTROS"):"",monto:ms[i],glosa:glo,docs:[d.k]})})});
  const ctaF=sfIdDe(r)?SF_CTA_D:(String(r.ctaFondo||(c&&c.cuenta)||"110106").trim()||"110106"); /* v296 (A): la rendición de un fondo pedido en la app va contra la 110106, donde quedó el fondo */
  const rutCol=String((r.persona&&r.persona.rut)||(c&&c.rut)||"").trim();const org=orgPorRut(rutCol);let terCol=org?org[0]:rutCol,terColPend="";
  if(!rutCol)add("b","Falta el RUT de la persona que rinde (elígela en «Persona que rinde»).");
  else if(maeTiene("orgs")&&!org){terColPend=rutFin(rutCol);terCol="";al.push({n:"p",m:`Persona por crear en Finnegans: ${r.persona&&r.persona.nombre||"quien rinde"}, RUT ${terColPend}.`,k:"",rut:terColPend,nombre:r.persona&&r.persona.nombre||"",tipo:"persona que rinde"})}
  const H=[],hk={};
  L.forEach(l=>{const k=l.centro+"|"+l.part;let h=hk[k];if(!h){h=hk[k]={lado:"H",cuenta:ctaF,prod:"",part:l.part,centro:l.centro,ter:terCol,terPend:terColPend,bu:"",monto:0,glosa:desc,docs:[]};H.push(h)}h.monto+=l.monto});
  NCL.forEach(l=>{const h=hk[l.centro+"|"+l.part];if(h)h.monto-=l.monto;else add("b","La nota de crédito no calza con el centro de costo y la partida del documento que rebaja.",l.docs[0])}); /* v230 */
  if(H.some(h=>h.monto<0))add("b","Las notas de crédito rebajan más de lo que suman los documentos de ese centro de costo.");
  for(let i=H.length-1;i>=0;i--)if(!H[i].monto)H.splice(i,1);
  const lineas=L.concat(NCL,H);
  lineas.forEach(l=>validarLinea(l).forEach(m=>add(m.n,m.m,"")));
  let f=String(r.fechaAsiento||r.enviada||"");const fd=D.map(d=>d.fecha).filter(Boolean).sort();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(f))f=fd[fd.length-1]||today();
  const debe=L.reduce((s,l)=>s+l.monto,0),fondo=H.reduce((s,l)=>s+l.monto,0),haber=fondo+NCL.reduce((s,l)=>s+l.monto,0);
  if(debe!==haber)add("b",`El asiento no cuadra: debe ${fmtP(debe)}, haber ${fmtP(haber)}.`);
  if(!al.some(a=>a.n==="b")&&fondo!==totalRend(r))add("b",`El asiento (${fmtP(fondo)}) no coincide con el total de los documentos (${fmtP(totalRend(r))}).`); /* v230: sin notas de crédito, fondo = debe */
  const vistos=new Set(),A2=al.filter(a=>{const k=a.n+a.m+a.k;if(vistos.has(k))return false;vistos.add(k);return true}).sort((a,b)=>({b:0,p:1}[a.n]??2)-({b:0,p:1}[b.n]??2));
  return{lineas,debe,haber,fecha:f.slice(8,10)+"-"+f.slice(5,7)+"-"+f.slice(0,4),fechaISO:f,desc,al:A2,bloq:A2.filter(a=>a.n==="b").length,pend:A2.filter(a=>a.n==="p").length};
}
/* v133 (M-18): asiento para el Excel: el que aprobó Contabilidad (r.asiento). Del calculado hoy solo se toma el tercero que
   faltaba al aprobar (persona o proveedor creado después en Finnegans). «distinto»: hoy saldría otro asiento. */
function rdAsientoExcel(r){
  const A=rdAsiento(r),G=r.asiento;
  if(!G||!Array.isArray(G.lineas)||!G.lineas.length||!["aprobada","contabilizada"].includes(r.estado))return{A,distinto:false,aprobado:false};
  const clave=l=>[l.lado,l.cuenta,l.prod||"",l.part||"",l.centro||"",l.bu||"",Math.round(num(l.monto))].join("|");
  const lin=G.lineas.map(l=>{const x=Object.assign({},l);if(!x.ter){const m=A.lineas.find(y=>y.ter&&clave(y)===clave(l));if(m)x.ter=m.ter}return x});
  const firma=L=>L.map(l=>clave(l)+"|"+(l.ter||"")).sort().join("\n");
  const debe=lin.filter(l=>l.lado==="D").reduce((s,l)=>s+num(l.monto),0),haber=lin.filter(l=>l.lado==="H").reduce((s,l)=>s+num(l.monto),0);
  return{A:Object.assign({},A,{lineas:lin,fecha:G.fecha||A.fecha,desc:G.desc||A.desc,debe,haber}),distinto:firma(lin)!==firma(A.lineas),aprobado:true};
}
/* Excel de importación de asiento genérico (FinnegansGO): una hoja IMPORTADOR, todos los valores como texto y las celdas vacías sin valor */
const IMP_COLS=["EMPRESA","DOCUMENTO","NUMERO","FECHA","DESCRIPCION","CUENTA","CODIGOMONEDAITEM","DEBE","HABER","TERCERO","PRODUCTO","DIMENSION","DIMENSIONVALOR","DESCRIPCIONITEM","FECHAVENCIMIENTO","OPERACIONBANCARIA","CHEQUERA","NUMERO_CHEQUE","BANCOCHEQUE","CUITLIBRADOR","FECHACHEQUE","FECHAVENCIMIENTOCHEQUE","DIMENSION2","DIMENSIONVALOR2","DIMENSION3","DIMENSIONVALOR3","CODIGOMONEDA","COTIZACION"];
function rdImportXlsx(RS){
  const rows=[IMP_COLS.slice()];
  RS.forEach((r,i)=>{const A=rdAsientoExcel(r).A;A.lineas.forEach(l=>{const w=new Array(28).fill(null);
    w[0]="2";w[1]="AG";w[2]=String(i+1);w[3]=A.fecha;w[4]=A.desc;w[5]=String(l.cuenta);w[6]="PES";
    if(l.lado==="D")w[7]=String(l.monto);else w[8]=String(l.monto);
    if(l.ter)w[9]=String(l.ter);if(l.prod)w[10]=String(l.prod);w[11]="DIMCTC";w[12]=String(l.centro);w[13]=l.glosa;
    if(l.cuenta==="110111")w[15]="TRANSREALIZADAS";
    w[22]="DIMPARFIN";w[23]=String(l.part);if(l.bu){w[24]="DIMBU";w[25]=String(l.bu)}w[26]="PES";w[27]="1";rows.push(w)})});
  const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=IMP_COLS.map((h,i)=>({wch:i===13||i===4?44:Math.max(8,h.length+2)}));
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"IMPORTADOR");return XLSX.write(wb,{bookType:"xlsx",type:"array"});
}
const MESES3=["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
const mesArch=p=>{const [y,m]=String(p||"").split("-");return (MESES3[(+m||1)-1]||"")+(y||"")};
const nomArch=t=>normTxt(t).split(" ").filter(Boolean).map(w=>w.charAt(0)+w.slice(1).toLowerCase()).join("");
/* Antes del Excel: si alguna rendición espera proveedores por crear, se revisa Finnegans; las que siguen esperando quedan fuera */
/* v133 (A-07): antes del Excel se traen los últimos cambios de OneDrive (otra persona pudo exportarlas o cambiarlas) */
async function rdTraerUltimo(){
  if(!DB)return true;if(navigator.onLine===false)return false;
  try{let esp=0;while(pulling&&esp<480){await new Promise(r=>setTimeout(r,250));esp++}if(pulling)return false;
    const antes=SYNC_INFO.ultima;await pull(false);return !(SYNC_INFO.error||!SYNC_INFO.ultima||SYNC_INFO.ultima===antes)}
  catch(e){return false}
}
/* v163: contabilizar en FinnegansGO por la API (servidor: POST /finnegans/asiento, ver servidor/contabilizar.js). Se envía el
   asiento aprobado (el mismo del Excel). El servidor no lo carga dos veces: busca antes la IdentificacionExterna «RD-<id>». */
let RD_FINN=false;
const rdIdExt=r=>"RD-"+String(r&&r.id||"").replace(/[^A-Za-z0-9]/g,"");
async function rdFinnEnviar(){
  if(!rdv||!puedeContabilizar(rdv)||RD_FINN)return;
  if(navigator.onLine===false){toast("Necesita señal para enviar a FinnegansGO.");return}
  const id=rdv.id;
  toast("Revisando los últimos cambios en OneDrive…");
  const alDia=await rdTraerUltimo();{const t=$(".toast");if(t)t.remove()}
  let r=REND[id]||rdv;if(rdv&&rdv.id===id)rdv=r;
  if(r.anulada||!puedeContabilizar(r)){toast(r.estado==="contabilizada"?"Otra persona ya la contabilizó.":"La rendición cambió: ya no está por contabilizar.",5000);render();return}
  if(rdAsiento(r).pend)await rdOrgsFinnegans(true);
  const As=rdAsiento(r);
  if(As.bloq){toast("El asiento tiene cosas por corregir.");return}
  if(As.pend){const falt=[...new Set(As.al.filter(a=>a.n==="p").map(a=>`${a.nombre} (RUT ${a.rut})`))].join(", ");
    await ask("Falta crear en Finnegans",`Esta rendición espera que se cree en Finnegans: ${falt}. Cuando exista, vuelve a intentarlo.`,"Entendido");return}
  const AX=rdAsientoExcel(r),A=AX.A,nl=A.lineas.length;
  if(rdIdExt(r).length<9){toast("La rendición no tiene un identificador válido: usa el Excel.");return}
  if(r.exportada&&!(await ask("¿Ya la cargaron con el Excel?",`Esta rendición se exportó a Excel el ${fmtD(r.exportada.fecha)}. Si ya se cargó en FinnegansGO con ese Excel, no la envíes: quedaría dos veces. En ese caso usa «Marcar contabilizada a mano», en «⋯».`,"Enviar igual",true,"","Cancelar")))return;
  if(AX.distinto&&!(await ask("El asiento cambió desde que se aprobó","Con los maestros de hoy saldría distinto. Se envía el asiento que aprobó Contabilidad. Si corresponde el nuevo, cancela y usa «Volver a revisión contable», en «⋯».","Enviar el aprobado",false,"","Cancelar")))return;
  if(!(await ask("¿Contabilizar en FinnegansGO?",`Se envía el asiento «${A.desc}» del ${A.fecha}: ${nl} ${nl===1?"línea":"líneas"} y ${fmtP(A.debe)} al debe y al haber. Queda contabilizada con el número que dé FinnegansGO, con el resumen y ${(n=>n===1?"el documento":`los ${n} documentos`)(rdAdjLista(r).length-1)} adjuntos.${alDia?"":" No se pudieron traer los últimos cambios de OneDrive; si otra persona ya la envió, FinnegansGO no la carga dos veces."}`,"Contabilizar")))return;
  RD_FINN=true;render();
  let j=null,err=null;
  try{const resp=await srvFetch("/finnegans/asiento",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idExt:rdIdExt(r),asiento:{fecha:A.fecha,desc:A.desc,lineas:A.lineas.map(l=>({lado:l.lado,cuenta:String(l.cuenta||""),prod:l.prod||"",part:l.part||"",centro:l.centro||"",ter:l.ter||"",bu:l.bu||"",monto:Math.round(num(l.monto)),glosa:l.glosa||""}))}})});
    try{j=await resp.json()}catch(e){j={error:`El servidor respondió algo inesperado (estado ${resp.status}).`}}
    if(!resp.ok||!j||!j.ok)err=j||{}}
  catch(e){err={error:"No se pudo conectar con el servidor de Puduhue. Revisa la señal."}}
  RD_FINN=false;
  if(err){render();await ask("FinnegansGO no la cargó",`${err.error||"Error inesperado."}${err.detalle?` Motivo: ${err.detalle}`:""} La rendición sigue por contabilizar.`,"Entendido");return}
  r=REND[id]||r;
  r.estado="contabilizada";r.contab={asiento:String(j.numero||"").trim(),fecha:today(),por:yo(),finnegans:{idExt:j.idExt||rdIdExt(r),interno:j.interno==null?null:j.interno,ya:!!j.ya}};
  rdHist(r,"contabilizada",`${j.ya?"ya estaba en FinnegansGO":"enviada a FinnegansGO"}${j.numero?": "+j.numero:""}`);
  r.actualizado=new Date().toISOString();await saveRend(r);if(rdv&&rdv.id===id)rdv=r;render();
  rdArchivos(r); /* v281: el PDF en OneDrive se rehace con el N° de asiento (antes quedaba el de la aprobación) */
  await rdFinnAdjuntar(r,true); /* v182: el Resumen PDF y cada documento, adjuntos al asiento */
}
/* v182: adjuntar en FinnegansGO el Resumen PDF y cada documento (el PDF original si lo tiene; si no, la foto), por el servidor
   (POST /finnegans/adjunto, API uploadFileCustom). r.contab.adj guarda lo ya adjuntado ({clave: fecha}) para no repetirlo; si
   algo falla, la rendición contabilizada muestra «Adjuntar N archivos» (v314). */
const rdAdjIdExt=r=>(r&&r.contab&&r.contab.finnegans&&r.contab.finnegans.idExt)||"";
function rdAdjLista(r){
  const L=[{k:"resumen",nombre:"Resumen PDF",t:"Resumen de la rendición"}],usados={};
  docsDe(r).forEach(d=>{if(!d.pdf&&!d.foto)return;let b=rdPdfNombre(r,d).replace(/\.pdf$/,"")||"documento";
    usados[b]=(usados[b]||0)+1;if(usados[b]>1)b+="_"+usados[b];
    L.push({k:d.k,d,nombre:b+(d.pdf?".pdf":".jpg"),t:[`${TIPO_DOC[d.tipo]||"Documento"}${d.folio?` N° ${d.folio}`:""}`,d.emisor||"",num(d.total)?fmtP(num(d.total)):""].filter(Boolean).join(" · ")})});
  return L}
const rdAdjFaltan=r=>{const a=(r&&r.contab&&r.contab.adj)||{};return rdAdjLista(r).filter(x=>!a[x.k])};
const rdPuedeAdjuntar=r=>!!(r&&r.estado==="contabilizada"&&!r.anulada&&esContab()&&rdAdjIdExt(r));
async function rdAdjDatos(r,x){
  if(x.k==="resumen"){const o=await rdPdf(r,"blob");return o&&o.blob?{nombre:o.nombre,b64:String(await blobToDataURL(o.blob)).split(",")[1]||""}:null}
  if(x.d.pdf){const b=await rdPdfBlob(x.d);return b?{nombre:x.nombre,b64:String(await blobToDataURL(b)).split(",")[1]||""}:null}
  await esperarFoto(x.d.foto,20000);const u=await fotoDataURL(x.d.foto);return u?{nombre:x.nombre,b64:String(u).split(",")[1]||""}:null}
async function rdFinnAdjuntar(r,recien){
  const id=r.id,falt=rdAdjFaltan(r),mal=[];let ok=0;
  const as=r.contab&&r.contab.asiento?` ${r.contab.asiento}`:"";
  if(!falt.length){if(recien)exito("Rendición contabilizada",`Asiento${as} en FinnegansGO.`);render();return}
  RD_FINN="adj";render();
  for(let i=0;i<falt.length;i++){const x=falt[i];toast(`Adjuntando en FinnegansGO: ${i+1} de ${falt.length}…`,120000);let e="";
    try{const dat=await rdAdjDatos(REND[id]||r,x);
      if(!dat||!dat.b64)e="no se encontró el archivo en este equipo ni en OneDrive";
      else{const resp=await srvFetch("/finnegans/adjunto",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idExt:rdAdjIdExt(r),nombre:dat.nombre,descripcion:x.t,base64:dat.b64})});
        let j=null;try{j=await resp.json()}catch(er){}
        if(!resp.ok||!j||!j.ok)e=(j&&j.error?j.error+(j.detalle?" "+j.detalle:""):`estado ${resp.status}`)}}
    catch(er){e="no se pudo conectar con el servidor de Puduhue"}
    if(e)mal.push({x,e});else{const q=REND[id]||r;q.contab=Object.assign({},q.contab,{adj:Object.assign({},q.contab&&q.contab.adj,{[x.k]:new Date().toISOString()})});ok++}}
  RD_FINN=false;r=REND[id]||r;
  if(ok){rdHist(r,"adjuntos",`${ok} ${ok===1?"archivo adjuntado":"archivos adjuntados"} en FinnegansGO`);r.actualizado=new Date().toISOString();await saveRend(r)}
  if(rdv&&rdv.id===id)rdv=r;{const t=$(".toast");if(t)t.remove()}render();
  const nA=n=>`${n} ${n===1?"archivo adjunto":"archivos adjuntos"}`;
  if(!mal.length){exito(recien?"Rendición contabilizada":"Documentos adjuntados",recien?`Asiento${as} en FinnegansGO, con ${nA(ok)}.`:`${nA(ok)} en el asiento${as}.`);return}
  await ask(recien?"Contabilizada, pero faltan adjuntos":"Faltan adjuntos",`${recien?`La rendición quedó contabilizada (asiento${as}). `:""}${ok?`Se adjuntaron ${ok}. `:""}No se ${mal.length===1?"pudo adjuntar 1 archivo":`pudieron adjuntar ${mal.length} archivos`}: ${mal.slice(0,3).map(m=>`«${m.x.nombre}» (${m.e})`).join("; ")}${mal.length>3?"…":""}. Vuelve a intentarlo con «Adjuntar», abajo en la rendición.`,"Entendido");
}
async function rdExportarListas(RS,marcar,todas){
  toast("Revisando los últimos cambios en OneDrive…");
  if(!(await rdTraerUltimo())&&!(await ask("No se pudo revisar OneDrive","No se pudieron traer los últimos cambios: puede que otra persona de Contabilidad ya haya exportado alguna de estas rendiciones. ¿Descargar el Excel igual?","Descargar igual",false,"","Cancelar")))return;
  {const t=$(".toast");if(t)t.remove()}
  const ids=RS.map(r=>r.id);RS=ids.map(id=>REND[id]).filter(r=>r&&!r.anulada&&(todas?r.estado==="aprobada"&&!r.exportada:true));
  if(todas&&RS.length<ids.length)toast(`${ids.length-RS.length} ${ids.length-RS.length===1?"ya no está lista (otra persona la exportó o la cambió)":"ya no están listas (otra persona las exportó o las cambió)"}.`);
  if(!RS.length){render();return}
  if(RS.some(r=>rdAsiento(r).pend)&&navigator.onLine!==false)await rdOrgsFinnegans(true);
  const esperan=RS.filter(r=>rdAsiento(r).pend),listas=RS.filter(r=>!rdAsiento(r).pend&&!rdAsiento(r).bloq);
  if(esperan.length){const falt=[...new Set(esperan.flatMap(r=>rdAsiento(r).al.filter(a=>a.n==="p").map(a=>`${a.nombre} (RUT ${a.rut})`)))].join(", ");
    if(!listas.length){await ask("Falta crear en Finnegans",`${esperan.length===1?"Esta rendición espera":"Estas rendiciones esperan"} que se cree en Finnegans: ${falt}. Cuando exista, vuelve a descargar el Excel.`,"Entendido");return}
    if(!(await ask("Algunas rendiciones esperan",`${esperan.length} ${esperan.length===1?"rendición queda":"rendiciones quedan"} fuera porque falta crear en Finnegans: ${falt}. ¿Descargar el Excel con las otras ${listas.length}?`,"Descargar")))return}
  /* v133 (M-18): sale el asiento aprobado; si hoy saldría distinto, se avisa */
  const dist=listas.filter(r=>rdAsientoExcel(r).distinto);
  if(dist.length&&!(await ask("El asiento cambió desde que se aprobó",`${dist.length===1?"La rendición de "+(dist[0].persona&&dist[0].persona.nombre||"")+" saldría":"Las rendiciones de "+listaNombres(dist.map(r=>r.persona&&r.persona.nombre||""))+" saldrían"} distinto con los maestros de hoy. El Excel lleva el asiento que aprobó Contabilidad. Si corresponde el nuevo, cancela, abre la rendición y usa «Volver a revisión contable», en «⋯».`,"Descargar con el aprobado",false,"","Cancelar")))return;
  await rdExportar(listas,marcar);
}
async function rdExportar(RS,marcar){
  if(!window.XLSX){toast("No se pudo cargar el generador de Excel.");return}
  if(!RS.length){toast("No hay rendiciones listas para exportar.");return}
  await flush();const buf=rdImportXlsx(RS);
  const per=[...new Set(RS.map(r=>r.periodo))];
  const name=RS.length===1?`Importar_Rendicion_${nomArch(RS[0].persona&&RS[0].persona.nombre)}_${mesArch(RS[0].periodo)}${(RS[0].n||1)>1?"_"+RS[0].n:""}.xlsx`:`Importar_Rendiciones_${per.length===1?mesArch(per[0]):"varios_meses"}_${today()}.xlsx`;
  const blob=new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  /* v133 (A-07): se marca «exportada» solo cuando el Excel se descarga, se comparte o se abre */
  const alTomar=marcar?async()=>{const hoy=today();for(const [i,r0] of RS.entries()){const r=REND[r0.id]||r0;if(r.estado!=="aprobada"||r.anulada)continue;r.exportada={archivo:name,fecha:hoy,por:yo(),numero:i+1};rdHist(r,"exportada",name);r.actualizado=new Date().toISOString();await saveRend(r)}
    if(DB&&navigator.onLine!==false)rdSubir(["Importaciones FinnegansGO"],name,blob,blob.type).catch(e=>console.warn("importación",e));render()}:null;
  await compartirBlob(blob,name,RS.length===1?"Excel para FinnegansGO listo.":`Excel para FinnegansGO listo: ${RS.length} asientos (NUMERO 1 a ${RS.length}).`,["Importaciones FinnegansGO"],{alTomar});
  render();
}

/* ---------- Lectura con IA (vía servidor) ---------- */
let LEYENDO={};const LEYENDO_ALGUNO=()=>Object.keys(LEYENDO).length>0;
/* v114: las lecturas van de a una: con varias fotos juntas, subirlas todas a la vez llenaba la memoria del teléfono */
let LEER_COLA=Promise.resolve();
async function leerDoc(r,d){
  if(!d.foto||esKm(d)||LEYENDO[d.k])return;if(navigator.onLine===false){d.lectura={estado:"pendiente"};return}
  LEYENDO[d.k]=true;d.lectura={estado:"leyendo"};rdRefreshDoc(d.k);
  const turno=LEER_COLA;let listo;LEER_COLA=new Promise(o=>listo=o);
  try{await turno;
    if(!FOTO[d.foto]&&/^a:/.test(String(d.foto||"")))await esperarFoto(d.foto,20000); /* v236: si no está en el teléfono, se baja */
    let dataURL=FOTO[d.foto];
    if(!dataURL||!dataURL.startsWith("data:")){let blob=null;if(IDB.db){const rec=await IDB.get("fotos",d.foto).catch(()=>null)||await IDB.get("cache",d.foto).catch(()=>null);blob=await recBlob(rec)}
      if(!blob&&dataURL){const rr=await fetch(dataURL);blob=await rr.blob()}
      if(!blob)throw{error:"No se encontró la foto en el teléfono."};dataURL=await blobToDataURL(blob)}
    await getToken(); /* sesión al día antes de leer (v141: el token del servidor lo pone srvFetch) */
    const tipos=catalogo().filter(t=>!t.c&&!t.otro&&t.activo!==false).map(t=>({id:t.id,n:t.n}));
    /* v133 (B-12): una lectura que tarda más de 90 s se corta y queda como falla */
    const ac=window.AbortController?new AbortController():null,tope=setTimeout(()=>{try{ac&&ac.abort()}catch(e){}},90000);let res,j;
    try{res=await srvFetch("/boleta",{method:"POST",signal:ac?ac.signal:undefined,headers:{"Content-Type":"application/json"},body:JSON.stringify({imagen:dataURL,mime:"image/jpeg",tipos,timbre:d.timbre||undefined,escaneo:d.deEscaneo||undefined})});
      j=await res.json().catch(e=>{if(e&&e.name==="AbortError")throw e;return{error:"Respuesta no válida del servidor."}})}
    catch(e){if(e&&e.name==="AbortError")throw{error:"La lectura tardó demasiado. Los datos quedan como los escribas."};throw e}
    finally{clearTimeout(tope)}
    if(!res.ok)throw j;
    const x=j.datos||{};
    d.lectura={estado:"ok",totalIA:Math.round(num(x.total))||0,confianza:+x.confianza||0,problemas:Array.isArray(x.problemas)?x.problemas:[],legible:x.legible!==false,hora:j.hora,modelo:j.modelo};if(j.revision)d.lectura.revision={modelo:j.revision.modelo,motivos:(j.revision.motivos||[]).slice(0,6),error:j.revision.error||undefined};
    if(!d.revisadoManual){if(x.tipo&&TIPO_DOC[x.tipo])d.tipo=x.tipo;if(x.emisor)d.emisor=String(x.emisor).slice(0,80);if(x.rut_emisor)d.rut=rutLimpio(x.rut_emisor);if(x.folio)d.folio=String(x.folio).trim();if(fISO(x.fecha))d.fecha=fISO(x.fecha);if(num(x.total)>0)d.total=Math.round(num(x.total));if(num(x.neto)>0)d.neto=Math.round(num(x.neto));if(num(x.iva)>0)d.iva=Math.round(num(x.iva));if(x.glosa&&(!d.glosa||d.glosaTimbre)){d.glosa=String(x.glosa).slice(0,120);delete d.glosaTimbre}}
    if(d.revisadoManual){if(!d.emisor&&x.emisor)d.emisor=String(x.emisor).slice(0,80);if(!d.rut&&x.rut_emisor)d.rut=rutLimpio(x.rut_emisor);if(!d.folio&&x.folio)d.folio=String(x.folio).trim();if(!d.fecha&&fISO(x.fecha))d.fecha=fISO(x.fecha)} /* v235: al releer, solo lo que falta */
    if(x.rut_receptor)d.rutReceptor=rutLimpio(x.rut_receptor);if(x.receptor)d.receptor=String(x.receptor).slice(0,80);
    if(num(x.propina)>0)d.propina=Math.round(num(x.propina));else delete d.propina; /* v135: propina aparte (el total la incluye) */
    {const h=/^(\d{1,2}):(\d{2})/.exec(String(x.hora||""));if(h&&+h[1]<24&&+h[2]<60)d.horaDoc=h[1].padStart(2,"0")+":"+h[2];else delete d.horaDoc} /* v234: la hora impresa distingue dos pasadas del mismo peaje */
    if(!d.revisadoManual)rdAplicarCambio(d,x); /* v203: dólares o euros */
    if(d.timbre){const ti=num(x.total_impreso);if(ti>0&&Math.abs(ti-num(d.timbre.mnt))>1)d.lectura.totalImpreso=ti}
    if(d.timbre&&!d.revisadoManual)timbreAplicar(d,d.timbre);
    if(d.rut&&!d.gasto){const gh=gastoHistorial(d.rut,d.k);if(gh){d.gasto=gh;d.gastoHist=true}}
    if(x.tipo_gasto&&!d.gasto&&tipos.some(t=>t.id===x.tipo_gasto)){d.gasto=x.tipo_gasto;d.gastoIA=true}
    if(!d.revisadoManual&&(d.tipo==="vale"||d.tipo==="otro")&&(esGastoPeaje(d)||pareceePeaje([d.emisor,x.glosa].join(" ")))){d.tipo="peaje";if(!d.gasto&&catalogo().some(t=>t.id===GASTO_PEAJE)){d.gasto=GASTO_PEAJE;d.gastoIA=true}}
    lecturaGuardar(d);delete d.lecIntentos;
    try{const k="rd-lecturas-"+periodoActual();localStorage.setItem(k,String((+localStorage.getItem(k)||0)+1))}catch(e){}
  }catch(e){d.lectura={estado:"error",msg:(e&&e.error)||"No se pudo leer el documento.",det:String((e&&(e.detalle||e.message||e.code||e.status))||"").slice(0,160),hora:new Date().toISOString()};d.lecIntentos=(d.lecIntentos||0)+1; /* v236: detalle */console.warn("lectura",e)} /* v235: intentos */
  finally{listo();delete LEYENDO[d.k];r.actualizado=new Date().toISOString();await saveRend(r);if(editaPersona(r))rdDupSrvLuego(r); /* v232: al terminar de leer la foto */if((view==="rdd"&&rdd&&rdd.k===d.k)||(view==="rdv"&&rdv&&rdv.id===r.id&&!LEYENDO_ALGUNO()))render();else rdRefreshDoc(d.k)}
  /* v189: si se parece a otro documento, preguntar una vez (solo quien rinde, mientras la puede editar) */
  if(!d.dupPreg&&!d.noDup&&r.docs&&r.docs[d.k]===d&&editaPersona(r))dupAvisar(r,d.k) /* v309 */
}
/* v202 (Benja: «hace tú eso de que tienen que volver a leer»): los documentos de quien rinde con «Revisa el N°» o un duplicado,
   en rendiciones en borrador o devueltas, se vuelven a leer una vez con las reglas nuevas del servidor (reglas ≥ 202) y se
   corrige solo el N° (lo demás queda como está). */
let RELEYENDO_N=false;
async function rdReleerNumeros(){if(RELEYENDO_N||navigator.onLine===false||typeof srvFetch!=="function")return;RELEYENDO_N=true;
  try{const C=[]; /* primero la lista completa: al corregir uno, los otros del grupo dejan de verse repetidos */
    for(const r of rendVals()){if(r.anulada||!esMiaR(r)||!(r.estado==="borrador"||r.estado==="observada"))continue;
      for(const d of Object.values(r.docs||{})){if(!d.foto||d.relec202||LEYENDO[d.k]||QF[d.foto]||!(d.lectura&&d.lectura.estado==="ok"))continue;
        const P=problemasDoc2(r,d);if(P.a.some(esNumMsg)||P.b.some(m=>/^Documento duplicado/.test(m)))C.push([r,d,"n"]);
        else if(!d.moneda&&!d.relec203&&/USD|US\$|dólar/i.test(((d.lectura||{}).problemas||[]).join(" ")))C.push([r,d,"m"])}}
    for(const [r,d,q] of C){if(navigator.onLine===false)break;if(r.docs&&r.docs[d.k]===d&&!(q==="n"?d.relec202:d.relec203))await rdReleerNumero(r,d,q)}}
  finally{RELEYENDO_N=false}}
async function rdReleerNumero(r,d,q){
  LEYENDO[d.k]=true;const turno=LEER_COLA;let listo;LEER_COLA=new Promise(o=>listo=o);
  try{await turno;let dataURL=FOTO[d.foto];
    if(!dataURL||!dataURL.startsWith("data:")){let blob=null;if(IDB.db){const rec=await IDB.get("fotos",d.foto).catch(()=>null)||await IDB.get("cache",d.foto).catch(()=>null);blob=await recBlob(rec)}
      if(!blob&&dataURL){const rr=await fetch(dataURL);blob=await rr.blob()}if(!blob)return;dataURL=await blobToDataURL(blob)}
    await getToken();const res=await srvFetch("/boleta",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({imagen:dataURL,mime:"image/jpeg",tipos:[],timbre:d.timbre||undefined})});
    const j=await res.json().catch(()=>({}));if(!res.ok||!(+j.reglas>=(q==="m"?203:202)))return; /* servidor anterior: se intenta otro día */
    if(q==="m"){d.relec203=new Date().toISOString();const t0=d.total;rdAplicarCambio(d,j.datos||{});if(d.moneda)rdHist(r,"monto en pesos al volver a leer",`${d.emisor||"documento"}: ${fmtP(num(t0))} → ${fmtP(num(d.total))} (${fmtMon(d.moneda,d.montoMoneda)})`);r.actualizado=new Date().toISOString();await saveRend(r);return} /* v203 */
    d.relec202=new Date().toISOString();const f=String((j.datos||{}).folio||"").trim();
    if(f&&folioNorm(f)!==folioNorm(d.folio)){d.folioAntes=d.folio;d.folio=f;rdHist(r,"N° corregido al volver a leer",`${d.emisor||"documento"}: ${d.folioAntes} → ${f}`)}
    r.actualizado=new Date().toISOString();await saveRend(r)}
  catch(e){console.warn("volver a leer el N°",e)}
  finally{listo();delete LEYENDO[d.k];if(view==="rdv"&&rdv===r||view==="rdd"&&rdd===d)render()}}
async function leerPendientes(){
  /* v133 (B-12): una lectura que quedó en «Leyendo…» porque la app se cerró a mitad vuelve a «pendiente» y se lee de nuevo */
  for(const r of rendVals()){if(r.anulada||!esMiaR(r))continue;for(const d of Object.values(r.docs||{}))if(d.lectura&&d.lectura.estado==="leyendo"&&!LEYENDO[d.k])d.lectura={estado:"pendiente"}}
  if(navigator.onLine===false)return;for(const r of rendVals()){if(r.anulada||!esMiaR(r))continue;for(const d of Object.values(r.docs||{})){if(d.foto&&d.lectura&&(d.lectura.estado==="pendiente")&&!QF[d.foto]&&!LEYENDO[d.k])await leerDoc(r,d)}}
  for(const r of rendVals()){if(r.anulada||!esMiaR(r)||!editaPersona(r))continue; /* v235: la foto que no se pudo leer se vuelve a leer (hasta 3 veces) */
    for(const d of Object.values(r.docs||{}))if(/^a:/.test(String(d.foto||""))&&d.lectura&&d.lectura.estado==="error"&&(d.lecIntentos||1)<3&&!RELEIDO.has(d.k)&&!LEYENDO[d.k]&&navigator.onLine!==false){RELEIDO.add(d.k);await leerDoc(r,d)}}
  await rdReleerNumeros()} /* v202 */
const RELEIDO=new Set();

/* ---------- Pantallas ---------- */
/* ---------- v92: seguimiento por pasos y revisión de documentos uno por uno ----------
   - Cada rendición muestra sus pasos (Envío → Jefatura → Contabilidad → Finnegans) como una línea con círculos:
     verde lo hecho, azul dónde está ahora (con «desde hace N días»), rojo dónde la devolvieron y gris lo que falta.
     En la lista, cada rendición trae la misma línea en chico.
   - Al subir varios documentos juntos se abren uno por uno («Nuevo 1 de 3», con flechas y «Siguiente») para revisar
     lo que leyó la app. En cualquier documento hay flechas para pasar al anterior o al siguiente («2 de 7»). */
let RD_COLA=null;
function rdJefNombre(r){const c=colabDe(r),jefE=r.jefatura||(c?jefaturaDe(c):null);
  return r.aprobJef?quien(r.aprobJef.por):(r.jefatura&&r.jefatura.correo?r.jefatura.nombre:(jefE&&jefE.correo?jefE.nombre:""))}
const rdDesde2=r=>r.estado==="aprobada"&&r.aprobCont&&r.aprobCont.fecha?r.aprobCont.fecha:rdDesde(r);
function rdDesdeTxt(r){const h=haceDias(rdDesde2(r));return h==="hoy"?"desde hoy":h==="ayer"?"desde ayer":h?`desde ${h}`:""}
function rdDiasEspera(r){const f=rdDesde2(r);if(!f)return 0;return Math.max(0,Math.round((new Date(today()+"T12:00:00Z")-new Date(String(f).slice(0,10)+"T12:00:00Z"))/864e5))}
function rdPasos(r){
  const e=r.estado||"borrador",idx={borrador:0,observada:0,enviada:1,revcont:2,aprobada:3,contabilizada:4}[e]||0;
  /* ya pasó por jefatura sin registro de aprobación (envío directo a Contabilidad): no aplica, salvo que tenga jefatura asignada */
  const jn=idx>=2&&!r.aprobJef?(r.jefatura&&r.jefatura.correo?r.jefatura.nombre:""):rdJefNombre(r),sinJ=!r.aprobJef&&!jn;
  const S=[{t:"Envío",st:"pend",s:""},{t:"Jefatura",st:"pend",s:""},{t:"Contabilidad",st:"pend",s:""},{t:"Finnegans",st:"pend",s:""}];
  if(e==="borrador"){S[0].st="act";S[0].s="por enviar"}
  else if(e==="observada"){S[0].st="act";S[0].s="reenviar"}
  else{S[0].st="ok";S[0].s=r.enviada?fmtD(r.enviada):""}
  if(sinJ&&idx<1&&!colabs().length){S[1].s="por confirmar"} /* v193: todavía no se pudo leer la lista de colaboradores */
  else if(sinJ&&e==="enviada"){S[1].st="act";S[1].s="por asignar"} /* v199 */
  else if(sinJ){S[1].st="na";S[1].s="no aplica"}
  else if(r.aprobJef){S[1].st="ok";S[1].s=fmtD(String(r.aprobJef.fecha).slice(0,10))}
  else if(idx>=2){S[1].st="ok"}
  else{S[1].s=jn;if(e==="enviada")S[1].st="act"}
  if(r.aprobCont){S[2].st="ok";S[2].s=fmtD(String(r.aprobCont.fecha).slice(0,10))}
  else if(idx>=3)S[2].st="ok";
  else if(e==="revcont")S[2].st="act";
  if(e==="contabilizada"){S[3].st="ok";S[3].s=r.contab&&r.contab.asiento?rdNumAs(r.contab.asiento):fmtD(r.contab&&r.contab.fecha)}
  else if(e==="aprobada"){S[3].st="act";S[3].s=r.exportada?"Excel listo":"por registrar"}
  if(e==="observada"){const i=(r.devueltaEn==="revcont"||sinJ)?2:1;S[i].st="dev";S[i].s="devolvió"}
  return S;
}
function rdEstadoFrase(r){
  const e=r.estado||"borrador",n=docsDe(r).length,dt=rdDesdeTxt(r),tarde=rdDiasEspera(r)>=3;
  if(e==="borrador")return{t:n?`Sin enviar · ${n} ${n===1?"documento":"documentos"}. Cuando estén completos, envíala a aprobación.`:"Sin enviar. Agrega las facturas y boletas del mes."};
  if(e==="observada"){const h=(r.hist||[]).filter(x=>x.a==="devuelta").pop();
    return{t:`Devuelta${h?` por ${quien(h.por)} el ${fmtD(isoLocal(h.fecha))}`:""}: corrige lo pedido y reenvíala.`,k:"dev"}}
  if(e==="enviada"){const jn=rdJefNombre(r);return{t:jn?`Esperando la aprobación de ${jn} ${dt}.`:`Falta asignar ${esPropia(r)?"tu":"la"} jefatura en la lista de colaboradores ${dt}. La asigna Contabilidad.`,k:tarde?"tarde":"act"}}
  if(e==="revcont")return{t:`En revisión contable (${contabNombres()}) ${dt}.`,k:tarde?"tarde":"act"};
  if(e==="aprobada")return{t:`Aprobada. Falta registrarla en FinnegansGO ${dt}.`,k:"act"};
  if(e==="contabilizada")return{t:`Contabilizada${r.contab&&r.contab.fecha?` el ${fmtD(r.contab.fecha)}`:""}${r.contab&&r.contab.asiento?` · asiento ${rdNumAs(r.contab.asiento)}`:""}.`,k:"ok"};
  return{t:RD_ESTADO[e]||e};
}
const RD_ICO={ok:`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4L18 8"/></svg>`,dev:`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7v6"/><path d="M12 17h.01"/></svg>`,na:`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12h10"/></svg>`};
function rdPasosHTML(r,corto){ /* v314: corto, sin la frase (la lee quien tiene que actuar) */
  const S=rdPasos(r),f=rdEstadoFrase(r),txt={ok:"listo",act:"en curso",dev:"devuelta",na:"no aplica",pend:"pendiente"};
  return `<div class="rdst" role="group" aria-label="Seguimiento de la rendición">
    <ol class="rdsteps">${S.map((s,i)=>`<li class="p-${s.st}${i<S.length-1&&s.st!=="pend"&&S[i+1].st!=="pend"?" p-sig":""}" aria-label="${s.t}: ${txt[s.st]}${s.s?`, ${esc(s.s)}`:""}"><span class="rdsc">${RD_ICO[s.st]||(s.st==="act"?"<i></i>":"")}</span><b>${s.t}</b><small>${esc(s.s||"")}</small></li>`).join("")}</ol>
    ${corto?"":`<p class="rdsf ${f.k||""}">${esc(f.t)}</p>`}${fdPagoHTML(r)}</div>`;
}
const rdMiniHTML=r=>`<span class="rdmini" aria-hidden="true">${rdPasos(r).map(s=>`<i class="p-${s.st}"></i>`).join("")}</span>`;
/* documentos: navegación entre ellos */
function rdNavLista(r,d){
  const enCola=RD_COLA&&RD_COLA.rid===r.id&&RD_COLA.keys.includes(d.k)&&RD_COLA.keys.every(k=>r.docs[k]);
  const keys=enCola?RD_COLA.keys:docsDe(r).map(x=>x.k);const i=keys.indexOf(d.k);
  return{keys,i,cola:enCola,ant:i>0?keys[i-1]:null,sig:i>=0&&i<keys.length-1?keys[i+1]:null};
}
function rdNavHTML(r,d){const N=rdNavLista(r,d);if(N.keys.length<2||N.i<0)return"";
  return `<div class="rdnav"><button class="rdna" data-a="rdIrDoc" data-k="${N.ant?esc(N.ant):""}" ${N.ant?"":"disabled"} aria-label="Documento anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
    <span class="rdnt"><b>${N.cola?"Nuevo":"Documento"} ${N.i+1} de ${N.keys.length}</b>${N.cola?`<small>Revisa lo que leyó la app y corrige si hace falta</small>`:""}</span>
    <button class="rdna" data-a="rdIrDoc" data-k="${N.sig?esc(N.sig):""}" ${N.sig?"":"disabled"} aria-label="Documento siguiente"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>`;
}
/* v314: lo que falta en la rendición, para quien la mira. Quien rinde: por corregir. Quien revisa: por corregir (Contabilidad) y por revisar */
let RD_PEND=null; /* {rid, g:"c" por corregir | "r" por revisar, v:[los que se dejaron pasar]}: se activa al abrir un documento pendiente (rdPieDoc) y termina al volver a la rendición (renderRDV) */
function rdPorHacer(r){const D=docsDe(r);
  if(rdRevisa(r)){const A=puedeContab(r)&&D.length?rdAsientoExcel(r).A:null,B=new Set((A?A.al:[]).filter(a=>a.n==="b"&&a.k&&!/^(Documento duplicado|Posible (duplicado|repetido))/.test(a.m)).map(a=>a.k));
    const mal=D.filter(d=>d.estadoRev!=="obs"&&B.has(d.k)).map(d=>d.k);return{mal,rev:D.filter(d=>!d.estadoRev&&!mal.includes(d.k)).map(d=>d.k)}}
  if(editaPersona(r))return{mal:D.filter(d=>{const x=rmPend(r,d);return x&&x.k!=="lee"}).map(d=>d.k),rev:[]};
  return{mal:[],rev:[]}}
function rdSigHacer(r,d){const H=rdPorHacer(r),K=docsDe(r).map(x=>x.k),i=K.indexOf(d.k);
  if((!RD_PEND||RD_PEND.rid!==r.id)&&(H.mal.includes(d.k)||H.rev.includes(d.k)))RD_PEND={rid:r.id,g:H.mal.includes(d.k)?"c":"r",v:[]};
  const P=RD_PEND&&RD_PEND.rid===r.id?RD_PEND:null,L=K.slice(i+1).concat(K.slice(0,i)),m=L.filter(k=>H.mal.includes(k)&&!(P&&P.v.includes(k))),q=L.filter(k=>H.rev.includes(k));
  const nm=H.mal.length,nr=H.rev.length,cu=(n,t)=>`${n===1?"Queda 1":`Quedan ${n}`} por ${t}`; /* cuentan también el que está abierto */
  return{on:!!P,sig:(P&&P.g==="c"?m.concat(q):q.concat(m))[0]||null,mal:H.mal,t:!P?"":P.g==="r"&&nr?cu(nr,"revisar"):nm?cu(nm,"corregir"):nr?cu(nr,"revisar"):P.g==="c"?"Nada más por corregir":""}}
const rdPasa=d=>{if(RD_PEND&&d&&!RD_PEND.v.includes(d.k))RD_PEND.v.push(d.k)};
async function rdIrDoc(k){if(!rdv||!k||!rdv.docs[k])return;await flush();RD_ELIGE=null;rdd=rdv.docs[k];go("rdd");window.scrollTo(0,0)}
function rdPieDoc(r,d){const N=rdNavLista(r,d),S=N.cola?null:rdSigHacer(r,d);if(S&&S.on)N.sig=S.sig; /* v314 */const tot=num(d.total)?fmtDoc(d):"Sin total";
  const Pd=editaPersona(r)?problemasDoc2(r,d):null,ley=!!Pd&&DIS_EDK!==d.k&&rdLeyendo(d,Pd); /* v191: mientras lee, no se cuentan */
  const nf=Pd&&!ley?Pd.b.length:0; /* v179 (quien rinde): cuántos datos faltan para enviar */
  const res=accRes(S&&S.on&&S.t?S.t:N.keys.length>1&&N.i>=0?`${N.cola?"Nuevo":"Documento"} ${N.i+1} de ${N.keys.length}`:"Documento",ley?"Leyendo el documento…":nf?`<em>${nf===1?"Falta 1 dato":`Faltan ${nf} datos`} para enviar</em>`:`${esc(d.emisor||"Sin emisor")} · ${tot}`);
  if(rdRevisa(r)&&RD_ELIGE===d.k)return accBar("rddbar",accRes("Pedir corrección","Toca el dato que hay que corregir"),`<button class="btn" data-a="rdElCancelar">Cancelar</button>`);
  if(rdRevisa(r))return accBar("rddbar",res,`<button class="btn" data-a="rdRevObs">Pedir corrección</button>`+(d.estadoRev==="ok"?(N.sig?`<button class="btn pri" data-a="rdIrDoc" data-k="${esc(N.sig)}">Siguiente</button>`:`<button class="btn pri" data-a="rdVolver">Listo</button>`):`<button class="btn pri" data-a="rdRevOk">Está bien</button>`));
  return accBar("rddbar",res,N.sig?`<button class="btn pri" data-a="rdIrDoc" data-k="${esc(N.sig)}">Siguiente</button>`:`<button class="btn pri" data-a="rdVolver">Listo</button>`)}
/* tras subir varios juntos: abrir el primero en modo revisión */
function rdTrasSubir(r,keys){keys=keys.filter(Boolean);if(keys.length<2||!rdv||rdv.id!==r.id||view!=="rdv")return;
  RD_COLA={rid:r.id,keys};rdd=r.docs[keys[0]];if(rdd)go("rdd");window.scrollTo(0,0)}
function rdEstadoChip(r){const e=r.estado||"borrador";
  if(e==="enviada"&&puedeJefatura(r))return `<span class="xp camb">Espera tu aprobación</span>`; /* v207 */
  const g=e==="contabilizada"?fdPago(r):null; /* v185: contabilizada con el reembolso sin pagar, o ya pagado */
  if(g&&g.e==="pend")return `<span class="xp camb">Falta el pago</span>`;
  if(g&&g.e==="ok")return `<span class="xp ok">Pago registrado</span>`; /* v188 */
  const cls=e==="aprobada"||e==="contabilizada"?"ok":e==="enviada"||e==="revcont"?"camb":e==="observada"?"nueva":"";return `<span class="xp ${cls}" ${cls?"":'style="background:var(--soft);color:var(--muted)"'}>${RD_ESTADO[e]||e}</span>`}
/* v178: fila de una rendición anulada o eliminada (lista «Anuladas y eliminadas» de Contabilidad): dice qué pasó, cuándo y quién,
   en vez del estado que tenía («Borrador») */
const RDC_ANU=`<span class="rdc-i anu" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6.5 7l1 12.5h9l1-12.5"/><path d="M10 11v5.5M14 11v5.5"/></svg></span>`;
const rdAnuPor=r=>{const x=r.anulada,q=x&&x.por?quien(x.por):"";return q&&normTxt(q)!==normTxt((r.persona&&r.persona.nombre)||"")?` · por ${esc(q)}`:""};
/* v199: pestaña Contabilidad: qué falta en cada rendición y resumen con filtros (pedido de Benja, 18-11-2026) */
let rdContF="";
/* qué falta: t = texto, w = cuánto lleva (en rojo desde 3 días esperando), k = de quién es el paso (esp: de otra persona; acc: de
   Contabilidad; dev: devuelta a quien rinde) */
function rdFalta(r){const e=r.estado,sj=sinJefatura(r),hE=haceDias(r.enviada),env=hE?`enviada ${hE}`:"",dt=rdDesdeTxt(r),tarde=rdDiasEspera(r)>=3;
  if(e==="enviada"&&!sj){const jn=(r.jefatura&&r.jefatura.nombre)||rdJefNombre(r);return{t:`Falta la aprobación de ${jn||"la jefatura"}`,w:env,k:"esp",tarde}}
  if(e==="enviada")return{t:"Falta asignar jefatura",w:env,k:"fal",tarde}; /* v199: retenida hasta que la lista le da una jefatura */
  if(e==="observada")return{t:"Devuelta para corregir",w:haceDias(rdDesde(r)),k:"dev",tarde};
  if(e==="revcont")return{t:"Falta revisión contable",w:dt,k:"acc",tarde};
  if(e==="aprobada")return{t:"Por contabilizar",w:dt,k:"acc",tarde};
  return null}
const rdFaltaHTML=f=>`<span class="rdcf k-${f.k}"><i aria-hidden="true"></i><span class="rdct"><b>${esc(f.t)}</b>${f.w?`<small class="rdcw${f.tarde?" tarde":""}">${esc(f.w.charAt(0).toUpperCase()+f.w.slice(1))}</small>`:""}</span></span>`;
function rdCard(r,ctx){const D=docsDe(r),n=D.length,inc=D.filter(d=>!docCompleto(r,d)).length;const nom=ctx||!esPropia(r)||colabsDeCuenta().length>1;
  let extra=ctx==="cont"&&D.some(d=>d.moneda&&+d.montoMoneda>0)?" · en dólares":""; /* v203 */if(ctx==="cont"&&(r.estado==="revcont"||r.estado==="aprobada")){const A=rdAsiento(r);extra=A.bloq?` · <span style="color:var(--m-ink)">${A.bloq} por corregir</span>`:A.pend?` · ${A.pend} por crear en Finnegans`:A.al.length?` · ${A.al.length} por revisar`:" · asiento cuadrado";extra=(ctx==="cont"&&D.some(d=>d.moneda&&+d.montoMoneda>0)?" · en dólares":"")+extra}
  const X=r.anulada,F=ctx==="cont"&&!X?rdFalta(r):null,pn=r.persona&&r.persona.nombre||"",pp=ctx==="cont"&&pn; /* v199: en Contabilidad, la persona primero */
  return `<button class="bod rdc${X?" anu":""}${F?" rdcc":""}" data-a="rdAbrir" data-id="${esc(r.id)}">${X?RDC_ANU:disRdIco(r)}<span class="rdc-x"><span class="bodn">${pp?esc(pn):`${esc(rdTitulo(r))}${nom?` · ${esc(pn)}`:""}`}</span><span class="bodm">${pp?`${esc(rdTitulo(r))} · `:""}${n} ${n===1?"documento":"documentos"}${X?rdAnuPor(r):`${inc&&(r.estado==="borrador"||r.estado==="observada")?` · ${inc} por completar`:""}${extra}${r.exportada&&r.estado==="aprobada"?" · exportada":""}`}</span><span class="bodc rdc-e">${X?`<span class="xp rdanux">${X.eliminada?"Eliminada":"Anulada"} el ${esc(fmtD(X.fecha))}</span>`:F?rdFaltaHTML(F):rdMiniHTML(r)+rdEstadoChip(r)}${(x=>x.includes("xp ok")?"":x)(chipSync(r))}</span></span><b class="rdc-v">${fmtP(totalRend(r))}</b>${ICO.arrow}</button>`}
/* v209: Contabilidad: contabilizadas sin pago registrado (fdPago «pend»: en Finnegans no hay una orden de pago que cubra el
   asiento) y las que no tienen dato en Finnegans; Excel para las nóminas */
const rdDiasDesde=f=>{f=String(f||"").slice(0,10);return /^\d{4}-\d\d-\d\d$/.test(f)?Math.max(0,Math.round((new Date(today()+"T12:00:00Z")-new Date(f+"T12:00:00Z"))/864e5)):null};
function rdSinPago(todas){const L=[],sd=[],C=todas.filter(r=>r.estado==="contabilizada"&&!r.anulada);
  C.forEach(r=>{if(sfEspera(r))return; /* v294: se cubre con su fondo, que todavía no se contabiliza */const g=fdPago(r);if(g&&g.e==="pend")L.push({r,g,d:rdDiasDesde(r.contab&&r.contab.fecha)});else if(!g&&FD.t)sd.push(r)});
  const ord=(a,b)=>((b.d||0)-(a.d||0))||cmpEs(a.r.persona&&a.r.persona.nombre||"",b.r.persona&&b.r.persona.nombre||"");
  L.sort(ord);sd.sort((a,b)=>String(a.contab&&a.contab.fecha||"").localeCompare(String(b.contab&&b.contab.fecha||"")));
  const listo=!!FD.t||!C.length; /* sin contabilizadas no hay nada que revisar */
  return{L,sd,total:L.reduce((t,x)=>t+(x.g.falta||0),0),listo,err:listo||FD.cargando?null:FD.errT||(navigator.onLine===false?"Sin señal: no se pueden revisar los pagos en Finnegans.":null)}}
function rdPagosXlsxBuild(SP){
  const wb=XLSX.utils.book_new(),H=["Fecha de contabilización","RUT","Nombre","N° de asiento","Monto por pagar","Período","Total de la rendición","Días sin pago"];
  const fila=(r,falta,d)=>[r.contab&&r.contab.fecha?fmtD(String(r.contab.fecha).slice(0,10)):"",r.persona&&r.persona.rut?rutFmt(r.persona.rut):"",r.persona&&r.persona.nombre||"",r.contab&&r.contab.asiento||"",falta,periodoTxt(r.periodo),totalRend(r),d==null?"":d];
  const hoja=(rows,nombre)=>{const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=[14,14,30,14,15,18,17,12].map(w=>({wch:w}));
    for(let i=1;i<rows.length;i++)[4,6].forEach(c=>{const x=ws[XLSX.utils.encode_cell({r:i,c})];if(x&&typeof x.v==="number")x.z="#,##0"});XLSX.utils.book_append_sheet(wb,ws,nombre)};
  const r1=[H].concat(SP.L.map(x=>fila(x.r,x.g.falta,x.d)));if(SP.L.length)r1.push(["Total","","","",SP.total,"",SP.L.reduce((t,x)=>t+totalRend(x.r),0),""]);hoja(r1,"Sin pago registrado");
  hoja([H].concat(SP.sd.map(r=>fila(r,"",rdDiasDesde(r.contab&&r.contab.fecha)))),"Sin dato en Finnegans");
  const n=XLSX.utils.aoa_to_sheet([["Consulta a Finnegans",FD.t&&FD.t.hora?fmtFecha(FD.t.hora):""],["Emitido",fmtD(today())],
    ["Sin pago registrado","Rendición contabilizada cuyo asiento no está cubierto por una orden de pago a la persona en Finnegans (la app ve la orden de pago, no la transferencia del banco). Si hubo un pago parcial, «Monto por pagar» es lo que falta."],
    ["Sin dato en Finnegans","No se encontró el asiento en los movimientos de la persona (por ejemplo, contabilizada sin número de asiento): revisar a mano."],
    ["No entran","Las rendiciones que se descontaron del fondo por rendir (no necesitan pago) y las que ya tienen el pago registrado."]]);
  n["!cols"]=[{wch:24},{wch:100}];XLSX.utils.book_append_sheet(wb,n,"Notas");
  return XLSX.write(wb,{bookType:"xlsx",type:"array"})}
async function rdPagosXlsx(){if(!esContab())return;const SP=rdSinPago(rendVals().filter(r=>!r.anulada));if(!SP.listo){toast("Todavía se están revisando los pagos en Finnegans.");return}
  await compartirBlob(new Blob([rdPagosXlsxBuild(SP)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),`Rendiciones_sin_pago_${fmtD(today())}.xlsx`,"Excel de pagos pendientes listo.")}
function renderRD(){
  const head=band("Rendiciones");
  const todas=rendVals().filter(r=>!r.anulada);
  const equipo=todas.filter(r=>soyJefeDe(r)),pj=equipo.filter(r=>puedeJefatura(r)),sfJ=sfPorAprobar(); /* v291 */
  const verJef=equipo.length>0||sfTodos().some(f=>soyJefeDe(f)),verCont=esContab();
  if(rdTab==="jef"&&!verJef)rdTab="mias";if(rdTab==="cont"&&!verCont)rdTab="mias";
  const nCont=verCont?todas.filter(r=>puedeContab(r)||(r.estado==="enviada"&&sinJefatura(r)&&!esPropia(r))).length+sfTodos().filter(sfPuedePagar).length:0;
  const tabs=verJef||verCont?`<div class="filt" style="margin-top:14px"><button class="fb" data-a="rdTab" data-t="mias" aria-pressed="${rdTab==="mias"}">Mis rendiciones</button>${verJef?`<button class="fb" data-a="rdTab" data-t="jef" aria-pressed="${rdTab==="jef"}">Por aprobar${pj.length+sfJ.length?` (${pj.length+sfJ.length})`:""}</button>`:""}${verCont?`<button class="fb" data-a="rdTab" data-t="cont" aria-pressed="${rdTab==="cont"}">Contabilidad${nCont?` (${nCont})`:""}</button>`:""}</div>`:"";
  const porEnvio=(a,b)=>String(a.enviada||"").localeCompare(String(b.enviada||""));
  let body="";
  if(rdTab==="jef"){
    const otras=equipo.filter(r=>!pj.includes(r)).sort((a,b)=>String(b.periodo).localeCompare(String(a.periodo))).slice(0,30);
    body=`${sfJ.length?`<h2>Fondos por aprobar<span class="cnt">${sfJ.length}</span></h2><div class="list">${sfJ.map(f=>sfCard(f,"jef")).join("")}</div>`:""}<h2>Esperando tu aprobación<span class="cnt">${pj.length}</span></h2><div class="list">${pj.sort(porEnvio).map(r=>rdCard(r,"jef")).join("")||`<div class="empty">No hay rendiciones esperando tu aprobación.</div>`}</div>${otras.length?`<h2>Tu equipo</h2><div class="list">${otras.map(r=>rdCard(r,"jef")).join("")}</div>`:""}<p class="note">Revisa que cada gasto corresponda al trabajo. Después de tu aprobación, Contabilidad revisa la imputación contable.</p>`;
  }else if(rdTab==="cont"){
    body=rdContHTML(todas); /* v306 */
  }else{
    body=rdMiasHTML(); /* v303 */
  }
  return head+`<main class="wrap"><div class="pendslot">${slotHTML()}</div><h1>Rendiciones</h1>${tabs}${pushInvitaHTML()}${body}</main>`;
}
/* v303: «Mis rendiciones». Benja (23-12-2026): «creo que es mucho, ¿o no? El botón para empezar a rendir queda muy abajo […] y las de
   noviembre se empiezan a acumular». Orden: qué hacer (botones), el fondo en una tarjeta baja, el mes en curso, lo de meses
   anteriores que no ha terminado y, al final, la puerta a «Anteriores» (lo terminado, por mes). */
let RD_ANTV="rdant",RD_ANT=""; /* id de lo que se abrió desde «Anteriores»: al volver, se vuelve ahí */
const RD_ICO_HIST=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4.5V9h4.5"/><path d="M12 8v4.3l3 1.8"/></svg>`;
const RD_ICO_MAS=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;
/* terminada: contabilizada y sin un reembolso por pagar */
const rdFaltaPago=r=>{const g=r.estado==="contabilizada"?fdPago(r):null;return !!g&&g.e==="pend"&&!sfEspera(r)}; /* la que cubre un fondo no espera un pago */
const rdTerminada=r=>r.estado==="contabilizada"&&!rdFaltaPago(r);
/* qué se rindió: el primer comercio y cuántos más */
const rdEmi=t=>{t=String(t||"").replace(/\s+/g," ").trim();if(t.length>5&&t===t.toUpperCase())t=t.toLowerCase().replace(/(^|[\s(\/.-])([a-záéíóúñü])/g,(m,a,b)=>a+b.toUpperCase()).replace(/ (De|Del|La|Las|Los|Y|E) (?=\S)/g,m=>m.toLowerCase());
  return t.replace(/[\s,]+(s\.?\s?a\.?|spa|s\.p\.a\.?|ltda\.?|limitada|e\.?i\.?r\.?l\.?)$/i,"")}; /* sin mayúsculas sostenidas ni «S.A.», «SpA» o «Ltda.» al final */
function rdQue(r){const L=[...new Set(docsDe(r).slice().sort((a,b)=>String(a.creado||"").localeCompare(String(b.creado||""))).map(d=>rdEmi(d.emisor)).filter(Boolean))];
  if(L.length)return L[0]+(L.length>1?` y ${L.length-1} más`:"");
  const n=docsDe(r).length;return n?(n===1?"1 documento":`${n} documentos`):"Sin documentos"}
/* estado en pocas palabras: rojo solo si hay que corregir algo */
function rdEstMio(r){const e=r.estado||"borrador",g=e==="contabilizada"?fdPago(r):null;
  if(e==="borrador")return["Sin enviar","av"];if(e==="observada")return["Devuelta para corregir","mal"];
  if(e==="enviada")return[sinJefatura(r)?"En Contabilidad":"En tu jefatura","info"];if(e==="revcont")return["En revisión contable","info"];if(e==="aprobada")return["Por contabilizar","info"];
  if(rdFaltaPago(r))return["Falta el pago","av"];if(g&&g.e==="ok")return["Pago registrado","ok"];return["Contabilizada","ok"]}
/* lo que falta por subir se sigue viendo en la fila */
const rfSubir=r=>(x=>x.includes("xp ok")?"":" · "+x.replace(/<[^>]+>/g,""))(chipSync(r));
const rfFila=(ico,cls,id,t,s,est,v)=>`<button type="button" class="rf" data-a="rdAbrir" data-id="${esc(id)}"><span class="rf-i ${cls}" aria-hidden="true">${ico}</span><span class="rf-x"><span class="rf-l"><b class="rf-t">${esc(t)}</b><b class="rf-v">${v}</b></span><span class="rf-l"><span class="rf-s">${esc(s)}</span>${dsEstado(est[0],est[1])}</span></span>${ICO.arrow}</button>`;
function rdFila(r,o={}){const D1=docsDe(r),n=D1.length,varias=colabsDeCuenta().length>1&&r.persona?` · ${r.persona.nombre}`:"",inc=rdEditable(r)?docsDe(r).filter(d=>!docCompleto(r,d)).length:0,
    ico=(disRdIco(r).match(/<svg[\s\S]*<\/svg>/)||[""])[0],cls=(disRdIco(r).match(/rdc-i (\w+)/)||["",""])[1];
  const nro=o.mes?rdTituloCorto(r):o.nros||(r.n||1)>1?`N°${r.n||1}`:"";
  return rfFila(ico,cls,r.id,rdQue(r),[nro,n===1&&D1[0].fecha?fdF(D1[0].fecha):`${n} ${n===1?"documento":"documentos"}`].filter(Boolean).join(" · ")+(inc?` · ${inc} por completar`:"")+rfSubir(r)+varias,rdEstMio(r),fmtP(totalRend(r)))}
function sfFila(f){const ab=sfPorRendir(f);return rfFila(SF_ICO,sfRechazado(f)?"bor":sfPagado(f)?"ok":"rev",f.id,sfMotivo(f),`Pedido el ${fmtD(sfFecha(f))}${rfSubir(f)}`,[sfMioTxt(f),ab?"av":sfEstTipo(f)==="av"?"info":sfEstTipo(f)],fmtP(ab?Math.max(0,sfQueda(f)):sfMonto(f)))} /* v304: «Falta rendir» en ámbar: es lo que queda por hacer */
/* la tarjeta del fondo: cuánto queda y por qué, en tres líneas; se toca para ver los movimientos. Debajo, los fondos abiertos */
function rdFondoHTML(){
  const M=typeof sfTodos==="function"?sfTodos().filter(esMiaR).sort((a,b)=>String(b.creado||"").localeCompare(String(a.creado||""))):[],ab=M.filter(f=>!sfCerrado(f)),filas=ab.map(sfFila).join("");
  const suelta=()=>filas?`<h2>Fondos pedidos</h2><div class="rflista">${filas}</div>`:"";
  const cs=colabsDeCuenta().filter(c=>c.rut);
  if(!fdVisible()||!ME||!cs.length)return suelta();
  fdAuto();const D=FD.p,per=c=>D&&D.personas.find(x=>normRut(x.rut)===normRut(c.rut))||null;
  if(!D||cs.length>1||!cs.some(per))return fdTarjeta()+suelta(); /* cargando, sin datos o varias personas: como antes */
  const c=cs.find(per),k=fdCalc(per(c)),n=fdNivel(k),una=!(k.porRendir>0.5||k.porRendir<-0.5);
  const T=k.porRendir>0.5?["Te queda por rendir",fmtP(k.porRendir),k.enTram>0.5?`De ${fmtP(Math.max(0,k.saldo))} sin rendir, ${fmtP(k.enTram)} ya están en revisión.`:""]
    :k.porRendir<-0.5?[fdFavorTu(k)==="te deben"?"Te deben":"A tu favor",fmtP(-k.porRendir),fdFavorTxt(k)]:["Estás al día","",k.enTram>0.5&&k.saldo>0.5?`Los ${fmtP(k.saldo)} que tenías sin rendir ya están en revisión.`:"No tienes fondos por rendir."];
  const al=n&&k.porRendir>0.5?`${k.dias} días sin rendir`:"",bo=k.enBorr>0.5&&k.porRendir>0.5?`En tu rendición sin enviar hay ${fmtP(k.enBorr)}.`:"";
  return `<section class="rflista rffon" aria-label="${esc(fdTituloFondo(k))}"><button type="button" class="rffon-h${k.porRendir<-0.5?" fav":""}" data-a="fdMov" data-k="${esc(normRut(c.rut))}"><span class="rf-x"><span class="rf-l"><span class="rffon-t${una?" una":""}">${T[0]}</span><span class="rffon-m">Movimientos${ICO.arrow}</span></span>${T[1]?`<b class="rffon-n">${T[1]}</b>`:""}${al?`<span class="rffon-a ${n}">${al}</span>`:""}${T[2]||bo?`<span class="rf-s">${[T[2],bo].filter(Boolean).join(" ")}</span>`:""}</span></button>${filas}</section>`}
/* v305: de la más reciente a la más antigua (por cuándo se empezó; si es igual, por N°); antes, lo devuelto para corregir y lo que está sin enviar */
const rdNuevas=(a,b)=>String(b.creado||"").localeCompare(String(a.creado||""))||(b.n||1)-(a.n||1);
const rdTurno=r=>r.estado==="observada"?0:r.estado==="borrador"?1:2;
const rdOrden=(a,b)=>rdTurno(a)-rdTurno(b)||String(b.periodo).localeCompare(String(a.periodo))||rdNuevas(a,b);
function rdMiasHTML(){
  const p=periodoActual(),cs=colabsDeCuenta(),M=misRend(),act=M.filter(r=>r.periodo===p).sort(rdOrden),ant=M.filter(r=>r.periodo!==p),viv=ant.filter(r=>!rdTerminada(r)).sort(rdOrden),ter=ant.filter(rdTerminada);
  const falta=cs.length>1?cs.some(c=>!act.some(r=>normRut(r.persona&&r.persona.rut)===normRut(c.rut)&&rdEditable(r))):!act.some(rdEditable);
  const bor=falta?null:act.find(rdEditable),pide=typeof sfQuienes==="function"&&sfQuienes().length>0,cer=typeof sfTodos==="function"?sfTodos().filter(f=>esMiaR(f)&&sfCerrado(f)):[];
  const bot=`<div class="rfbt${pide?"":" una"}">${bor?`<button type="button" class="ds-btn ds-pri ds-l" data-a="rdAbrir" data-id="${esc(bor.id)}"><span>${bor.estado==="observada"?"Corregir la rendición":"Seguir la rendición"}</span></button>`:`<button type="button" class="ds-btn ds-pri ds-l" data-a="rdNueva" data-p="${esc(p)}">${RD_ICO_MAS}<span>Nueva rendición</span></button>`}${pide?dsBtn("Pedir fondo",{a:"rdSfPedir",tam:"l"}):""}</div>`;
  const nota=cs.length>1&&falta?"Esta cuenta la usan varias personas: la app te preguntará quién rinde.":!act.length?"Una foto de cada boleta o factura; la app lee los datos.":"";
  const nT=[ter.length?`${ter.length} ${ter.length===1?"rendición":"rendiciones"}`:"",cer.length?`${cer.length} ${cer.length===1?"fondo cerrado":"fondos cerrados"}`:""].filter(Boolean).join(" y ");
  return `${bot}${nota?`<p class="note rfnota">${nota}</p>`:""}${rdRecordatoriosHTML()}${rdPlazoTipHTML()}${rdFondoHTML()}
    ${act.length?`<h2>${esc(periodoTxt(p))}</h2><div class="rflista">${act.map(r=>rdFila(r,{nros:act.length>1})).join("")}</div>`:""}
    ${viv.length?`<h2>De meses anteriores, sin terminar</h2><div class="rflista">${viv.map(r=>rdFila(r,{mes:1})).join("")}</div>`:""}
    ${nT?`<div class="rflista rfant"><button type="button" class="rf" data-a="rdAnt"><span class="rf-i" aria-hidden="true">${RD_ICO_HIST}</span><span class="rf-x"><b class="rf-t">Anteriores</b><span class="rf-s">${nT}</span></span>${ICO.arrow}</button></div>`:""}
    ${colabs().length&&!cs.length?`<p class="note">Tu cuenta no está en la lista de colaboradores de Contabilidad. Puedes rendir igual: Contabilidad asignará tu RUT y revisará la rendición.</p>`:""}
    ${disTip("rdlee","Las boletas se leen solas cuando hay señal. Sin señal puedes fotografiarlas igual: se leen después.")}`}
/* «Anteriores»: rendiciones terminadas de otros meses, por mes (el último abierto), y los fondos cerrados */
function renderRDAnt(){
  const p=periodoActual(),ter=misRend().filter(r=>r.periodo!==p&&rdTerminada(r)),cer=typeof sfTodos==="function"?sfTodos().filter(f=>esMiaR(f)&&sfCerrado(f)).sort((a,b)=>String(sfFecha(b)).localeCompare(String(sfFecha(a)))):[];
  const G={};ter.forEach(r=>{(G[r.periodo]=G[r.periodo]||[]).push(r)});const K=Object.keys(G).sort().reverse();
  const mes=(t,n,v,filas,ab)=>`<details class="rfmes"${ab?" open":""}><summary><b>${esc(t)}</b><span>${n} · ${v}</span></summary><div class="rflista">${filas}</div></details>`;
  return band("Anteriores","rd","Rendiciones")+`<main class="wrap"><div class="pendslot">${slotHTML()}</div><h1>Anteriores</h1><p class="lead">Rendiciones terminadas de otros meses y fondos cerrados.</p>
    ${K.map((k,i)=>{const L=G[k].sort(rdNuevas);return mes(periodoTxt(k),L.length,fmtP(L.reduce((s,r)=>s+totalRend(r),0)),L.map(r=>rdFila(r,{nros:L.length>1})).join(""),i===0)}).join("")}
    ${cer.length?mes("Fondos cerrados",cer.length,fmtP(cer.reduce((s,f)=>s+sfMonto(f),0)),cer.map(sfFila).join(""),!K.length):""}
    ${K.length||cer.length?"":`<div class="empty">Todavía no hay rendiciones terminadas de otros meses.</div>`}</main>`}
/* v227: plazo para enviar la rendición del mes a aprobación (noviembre 2026: el 25; desde diciembre 2026: el 20; antes, fin de mes) */
const RD_PLAZO_DEF=20,RD_PLAZO_ESP={"2026-11":25},RD_PLAZO_DESDE="2026-11";
const rdPlazoDia=p=>{const [y,m]=String(p).split("-").map(Number);return p<RD_PLAZO_DESDE?new Date(y,m,0).getDate():(RD_PLAZO_ESP[p]||RD_PLAZO_DEF)};
const rdPlazoFecha=p=>{const [y,m]=String(p).split("-").map(Number);return new Date(y,m-1,rdPlazoDia(p)).toLocaleDateString("es-CL",{weekday:"long",day:"numeric",month:"long"}).replace(",","")};
function rdPlazoTipHTML(){const p=periodoActual();if(p<RD_PLAZO_DESDE)return"";
  const f=rdPlazoFecha(p);
  return RD_PLAZO_ESP[p]?disTip("rdplazo-"+p,`<b>Plazo para enviar tu rendición a aprobación:</b> este mes, hasta el ${esc(f)}. Desde diciembre, hasta el día ${RD_PLAZO_DEF} de cada mes.`)
    :disTip("rdplazo-"+RD_PLAZO_DEF,`<b>Plazo para enviar tu rendición a aprobación:</b> hasta el día ${RD_PLAZO_DEF} de cada mes. Este mes, hasta el ${esc(f)}.`)}
/* v77: recordatorio de cierre de mes — rendiciones con boletas sin enviar (v227: hasta el plazo del mes) */
function rdRecordatorios(){
  if(!ME)return[];const p=periodoActual(),[y,m]=p.split("-").map(Number),hoy=new Date(),ult=rdPlazoDia(p),quedan=ult-hoy.getDate(),mes=periodoTxt(p).toLowerCase(),fp=rdPlazoFecha(p); /* v227: hasta el plazo */
  const out=[];misRend().filter(r=>rdEditable(r)&&docsDe(r).length).forEach(r=>{const n=docsDe(r).length,tot=fmtP(totalRend(r)),nom=colabsDeCuenta().length>1&&r.persona?` de ${r.persona.nombre}`:"";
    const nd=`${n} ${n===1?"documento":"documentos"}`; /* v144: t y s, texto corto para «Por resolver» y «Para hoy» */
    if(r.periodo<p)out.push({n:"b",id:r.id,t:`${rdTitulo(r)}${nom} · sin enviar`,s:`${nd} · ${tot}`,m:`La rendición de ${rdTitulo(r).toLowerCase()}${nom} sigue sin enviar (${n} ${n===1?"documento":"documentos"}, ${tot}). Envíala para que Contabilidad pueda cerrar ese mes.`});
    else if(r.periodo===p&&quedan<0)out.push({n:"b",id:r.id,t:`Venció el plazo de ${mes}`,s:`Era el ${ult}. Envía tu rendición${nom}: ${nd} · ${tot}`,m:`Venció el plazo para enviar la rendición de ${mes}${nom} (era el ${ult}). Envíala cuanto antes (${nd}, ${tot}).`});
    else if(r.periodo===p&&quedan<=4)out.push({n:"r",id:r.id,t:quedan===0?`Hoy vence el plazo de ${mes}`:`Quedan ${quedan} ${quedan===1?"día":"días"} para enviar ${mes}`,s:`Plazo: ${fp}. Envía tu rendición${nom}: ${nd} · ${tot}`,m:quedan===0?`Hoy vence el plazo para enviar la rendición de ${mes}${nom} (${nd}, ${tot}).`:`Quedan ${quedan} ${quedan===1?"día":"días"} para enviar la rendición de ${mes}${nom} (plazo: ${fp}; ${nd}, ${tot}).`})});
  return out;
}
/* v144: bloque «Por resolver» con filas cortas (antes, un párrafo subrayado por recordatorio); cada fila abre la rendición, como antes */
const rdRecordatoriosHTML=()=>{const L=rdRecordatorios();if(!L.length)return"";
  return `<section class="rdpr" aria-label="Por resolver"><h2 class="rdprh">Por resolver</h2><div class="rdprl">${L.map(x=>`<button class="rdpri ${x.n==="b"?"b":"r"}" data-a="rdAbrir" data-id="${esc(x.id)}"><span class="rdpro" aria-hidden="true">${ICO.receipt}</span><span class="rdprx"><b>${esc(x.t||x.m)}</b>${x.t&&x.s?`<small>${esc(x.s)}</small>`:""}</span>${ICO.arrow}</button>`).join("")}</div></section>`};
/* v77: revisión de datos — lo que conviene corregir en la lista de colaboradores, el catálogo y las rendiciones en curso antes de que llegue a Contabilidad */
function rdRevisionDatos(){
  const out=[],A=(g,n,m,id)=>out.push({g,n,m,id});
  /* rendiciones en curso */
  rendVals().filter(r=>r&&!r.anulada&&r.estado!=="contabilizada").forEach(r=>{const nom=(r.persona&&r.persona.nombre)||"Sin nombre",tit=`${nom} · ${rdTitulo(r)}`;
    if(!(r.persona&&r.persona.rut)&&!colabDe(r))A("Rendiciones en curso","b",`${tit}: sin RUT de quien rinde. Elige la persona en la rendición (Persona que rinde).`,r.id);
    if(r.estado==="enviada"&&!(r.jefatura&&r.jefatura.correo))A("Rendiciones en curso","r",`${tit}: enviada sin jefatura; espera hasta que se le asigne una en la lista.`,r.id)});
  /* colaboradores */
  const C=colabs().filter(c=>c.activo!==false);const porCorreo={};
  C.forEach(c=>{const nom=c.nombre||"(sin nombre)";
    if(!c.rut||!rutValido(c.rut))A("Lista de colaboradores","b",`${nom}: ${c.rut?"RUT "+c.rut+" no es válido":"falta el RUT"}.`);
    const cos=correosDe(c);if(!cos.length)A("Lista de colaboradores","b",`${nom}: sin correo Microsoft; no puede entrar a la app con su cuenta.`);cos.forEach(co=>(porCorreo[co]=porCorreo[co]||[]).push(nom));
    if(!c.jefe)A("Lista de colaboradores","r",`${nom}: sin jefatura asignada; sus rendiciones esperan hasta que se le asigne una (o «Sin jefatura» si aprueba solo Contabilidad).`);
    else if(!sinJefDecidida(c)){const j=jefaturaDe(c);if(!j||!j.correo)A("Lista de colaboradores","b",`${nom}: la jefatura «${c.jefe}» no tiene correo en Aprobadores ni en Colaboradores.`)}
    if(c.centro&&!centroExiste(c.centro))A("Lista de colaboradores","b",`${nom}: el centro por defecto ${c.centro} no existe.`);
    if(c.cuenta&&maeTiene("cuentas")&&!MAE.cuentas[c.cuenta])A("Lista de colaboradores","b",`${nom}: la cuenta del fondo ${c.cuenta} no está en el plan de cuentas.`)});
  Object.entries(porCorreo).filter(([,L])=>L.length>1).forEach(([co,L])=>A("Lista de colaboradores","i",`${co} lo usan ${L.length} personas (${L.join(", ")}): la app pregunta quién rinde.`));
  /* catálogo de tipos de gasto contra los maestros */
  catalogo().filter(t=>t.activo!==false&&!t.otro).forEach(t=>{const chk=(tipo,cod,lbl)=>{if(!cod)return;const ok=tipo==="cuentas"?(!maeTiene("cuentas")||MAE.cuentas[cod]):tipo==="productos"?(!maeTiene("productos")||MAE.productos[cod]):(PARTIDAS_DEF[cod]||!maeTiene("partidas")||MAE.partidas[cod]);if(!ok)A("Catálogo de tipos de gasto","b",`«${t.n}»: ${lbl} ${cod} no está en el maestro.`)};
    chk("cuentas",t.cp,"cuenta de producción");if(t.ca!==t.cp)chk("cuentas",t.ca,"cuenta de Administración");chk("productos",t.pp,"producto de producción");if(t.pa!==t.pp)chk("productos",t.pa,"producto de Administración");chk("partidas",t.parp,"partida de producción");if(t.para!==t.parp)chk("partidas",t.para,"partida de Administración")});
  return out;
}
function rdRevisionHTML(L){
  const grupos=[...new Set(L.map(x=>x.g))];
  return `<div class="rvd">
    ${L.length?grupos.map(g=>`<h3>${esc(g)}</h3><ul>${L.filter(x=>x.g===g).sort((a,b)=>({b:0,r:1,i:2}[a.n])-({b:0,r:1,i:2}[b.n])).map(x=>`<li class="rv-${x.n}">${x.id?`<button class="lnk" data-a="rdAbrir" data-id="${esc(x.id)}">${esc(x.m)}</button>`:esc(x.m)}</li>`).join("")}</ul>`).join(""):`<p class="note">Todo en orden: la lista de colaboradores, el catálogo y las rendiciones en curso no tienen problemas.</p>`}
    <p class="note">La lista de colaboradores se corrige en <button class="lnk" data-a="rdCol">Colaboradores y aprobadores</button>. El catálogo de tipos de gasto se corrige en el Excel y se vuelve a cargar en <b>Maestros contables</b>.</p></div>`;
}
function rdDocCard(r,d){
  const P=problemasDoc2(r,d),probs=P.b;const le=d.lectura||{};const cat=gastoDe(d),centro=centroDoc(r,d);
  const src=d.foto?fotoSrc(d.foto):"";const editable=r.estado==="borrador"||r.estado==="observada";
  /* v96: como mucho dos etiquetas por documento, la más importante primero */
  const ch=[];
  if(le.estado==="leyendo")ch.push(`<span class="xp" style="background:var(--soft);color:var(--muted)">Leyendo…</span>`);else if(le.estado==="pendiente")ch.push(`<span class="xp camb">Pendiente de lectura</span>`);else if(le.estado==="error")ch.push(`<span class="xp nueva">Lectura falló</span>`);
  const L=editable?rdcItems(r,d,P,{sinFalta:rdLeyendo(d,P)}):[],pend=L.filter(x=>!x.ok); /* v191: mientras lee, sin lo que falta */
  if(L.length){/* v183: el dato y el motivo van en su línea */}
  else if(d.estadoRev==="obs")ch.push(`<span class="xp nueva">Por corregir</span>`);else if(d.estadoRev==="ok")ch.push(`<span class="xp ok">Revisada</span>`);
  {const nD=P.a.filter(esDupMsg).length,nB=P.a.filter(m=>!esDupMsg(m)&&!esNoBolMsg(m)&&!esNumMsg(m)&&!esMonMsg(m)&&!esColMsg(m)).length; /* v189; v202: sin «No es boleta» ni «Revisa el N°», que salen en su línea */
    if(nD&&editable&&!d.noDup)ch.push(`<span class="xp nueva">Posible duplicado</span>`);
    if(nB&&editable)ch.push(`<span class="xp camb">${nB} ${nB===1?"dato en blanco":"datos en blanco"}</span>`)}
  if(colSobre(r,d))ch.unshift(`<span class="xp camb">Sobre el tope</span>`); /* v225 */
  if(d.aj&&Object.keys(d.aj).length)ch.push(`<span class="xp camb">Ajuste contable</span>`);
  {const gs=d.gastoIA||d.gastoHist;if(editable&&(d.centroSug||gs))ch.push(`<span class="xp sug">${d.centroSug&&gs?"Centro y tipo sugeridos":gs?"Tipo sugerido":"Centro sugerido"}</span>`)}
  if(!ch.length&&editable&&!L.length)ch.push(`<span class="xp ok">Completa</span>`);
  const pdfCh=d.pdf||d.pdfPags?`<span class="xp" style="background:var(--soft);color:var(--muted)">PDF</span>`:"";
  const soloAv=pend.length&&pend.every(x=>x.t==="aviso"); /* v202 */
  const lin=pend.length?`<span class="rdcl${soloAv?" aviso":""}">${ICO_ALERTA}<span>${esc(pend[0].t==="pedido"?"Pedido: "+pend[0].m:msgCorto(pend[0].m))}${pend.length>1?` <span class="rdcl-mas">· y ${pend.length-1} más</span>`:""}</span></span>`:L.length?`<span class="rdcl bien">${RDFIC_OK}<span>Corregido</span></span>`:"";
  return `<div class="rdd${soloAv?" aviso":pend.length?" mal":L.length?" bien":""}" role="button" tabindex="0" data-a="rdDoc" data-k="${esc(d.k)}">
    <span class="rdth"><span class="th${src?"":" miss"}"${!src&&d.foto?` data-thref="${esc(d.foto)}"`:""}>${src?`<img src="${esc(src)}" alt="">`:d.foto?(navigator.onLine===false?"Sin señal":"Cargando…"):"Sin foto"}</span></span>
    <span class="rdx"><span class="rdt">${esc(d.emisor||"Documento sin emisor")}</span><span class="rdm">${d.fecha?fmtD(d.fecha):"Sin fecha"}${d.folio?` · N° ${esc(d.folio)}`:""}${d.tipo?` · ${esc(TIPO_DOC[d.tipo]||d.tipo)}`:""}</span><span class="rdm">${(esNC(d)?["Rebaja "+(ncRefTxt(ncRef(r,d))||"(falta el documento)")]:[centro?centroNombre(centro):"",cat?cat.n:""]).filter(Boolean).map(esc).join(" · ")||"Sin centro ni tipo de gasto"}${d.dist?` · reparto ${esc(d.dist)}`:""}</span>${lin}<span class="bodc">${pdfCh}${ch.slice(0,2).join("")}</span></span>
    <span class="rdv${esNC(d)?" nc":""}"><b>${num(d.total)?fmtDoc(d):"—"}</b></span></div>`;
}
function rdAlertasHTML(al,r){
  if(!al.length)return `<div class="info" style="border-left:5px solid var(--b-ink)">Sin alertas: el asiento cumple las reglas contables${MAE?" y los códigos existen en los maestros":""}.</div>`;
  const li=a=>`<li>${a.k&&r.docs&&r.docs[a.k]?`<button class="lnk" data-a="rdDoc" data-k="${esc(a.k)}">${esc(r.docs[a.k].emisor||"Documento")}${num(r.docs[a.k].total)?" "+fmtP(num(r.docs[a.k].total)):""}</button>: `:""}${esc(a.m)}</li>`;
  const b=al.filter(a=>a.n==="b"),p=al.filter(a=>a.n==="p"),v=al.filter(a=>a.n!=="b"&&a.n!=="p");
  return (b.length?`<div class="info netbox"><b>Por corregir antes de aprobar (${b.length})</b><ul>${b.map(li).join("")}</ul></div>`:"")+(p.length?`<div class="info" style="border-left:5px solid var(--act)"><b>Por crear en Finnegans (${p.length})</b> · no impide aprobar; se podrá contabilizar cuando exista en Finnegans<ul>${p.map(li).join("")}</ul></div>`:"")+(v.length?`<div class="info" style="border-left:5px solid var(--r-ink)"><b>Por revisar (${v.length})</b><ul>${v.map(li).join("")}</ul></div>`:"");
}
/* v75: buscador por nombre para cuenta, producto, partida, tercero y centro: Contabilidad elige por nombre y la app guarda el código */
const AJ_TIT={cuenta:"Cuenta contable",producto:"Producto",partida:"Partida financiera",tercero:"Tercero (proveedor o persona)",centro:"Centro de costo"};
const nomAj=(f,v)=>!v?"":f==="cuenta"?ctaNombre(v):f==="producto"?prodNombre(String(v).toUpperCase()):f==="partida"?partNombre(String(v).toUpperCase()):f==="tercero"?((orgPorRut(v)||[])[1]||""):f==="centro"?centroNombre(v):"";
function opcionesAj(f){
  let L=[];
  if(f==="cuenta")L=Object.entries((MAE&&MAE.cuentas)||{}).map(([c,n])=>({v:c,t:n||c,s:c,g:/^1/.test(c)?"Activo":/^2/.test(c)?"Pasivo":/^41/.test(c)?"Gastos de producción":/^42/.test(c)?"Gastos de administración":"Otras cuentas"}));
  else if(f==="producto")L=Object.entries((MAE&&MAE.productos)||{}).map(([c,n])=>({v:c,t:n||c,s:c,g:"Productos"}));
  else if(f==="partida")L=Object.entries(Object.assign({},(MAE&&MAE.partidas)||{},PARTIDAS_DEF)).map(([c,n])=>({v:c,t:n||c,s:c,g:"Partidas financieras"}));
  else if(f==="tercero")L=Object.values((MAE&&MAE.orgs)||{}).map(([c,n])=>({v:c,t:n||c,s:"RUT "+c,g:"Organizaciones"}));
  else if(f==="centro")L=[...new Set(CENTROS_DEF.map(x=>x[0]).concat(maeTiene("centros")?Object.keys(MAE.centros):[]))].map(c=>({v:c,t:centroNombre(c),s:c,g:c===CENTRO_ADM?"Administración":"Campos"}));
  L.forEach(o=>o.q=normTxt(o.t+" "+o.v+" "+(f==="tercero"?String(o.v).replace(/[^0-9kK]/g,""):"")));
  return L.sort((a,b)=>String(a.t).localeCompare(String(b.t),"es"));
}
/* o: {actual, base (lo que corresponde según el tipo de gasto; "" si no aplica), onPick(v) — v "" vuelve a lo del tipo de gasto} */
function pickAj(f,o){
  const ops=opcionesAj(f),grande=ops.length>150,tit=AJ_TIT[f]||f,act=String(o.actual||"");
  const m=document.createElement("div");m.className="modal";
  m.innerHTML=`<div class="sheet pksheet" role="dialog" aria-modal="true" aria-label="${esc(tit)}"><h3>${esc(tit)}</h3><input class="pksearch" type="search" placeholder="Buscar por nombre o código" autocomplete="off" aria-label="Buscar"><div class="pklist"></div><div class="btns"><button class="btn" data-m="no">Cerrar</button></div></div>`;
  document.body.appendChild(m);document.body.style.overflow="hidden";
  const lista=m.querySelector(".pklist"),inp=m.querySelector(".pksearch");
  const item=(v,t,sub,on)=>`<button class="pkit${on?" on":""}" data-v="${esc(v)}"><span class="pkt">${esc(t)}${on?" ✓":""}</span><span class="pks">${esc(sub)}</span></button>`;
  const fijos=()=>{let h="";
    if(act)h+=`<div class="pkg">Actual</div>`+item(act,nomAj(f,act)||act,(f==="tercero"?"RUT ":"")+act+(nomAj(f,act)?"":" · no está en el maestro"),true);
    if(o.base!==undefined&&o.base!==null)h+=`<div class="pkg">Según el tipo de gasto</div>`+item("",o.base?(nomAj(f,o.base)||o.base):"Sin "+tit.toLowerCase(),o.base?`${o.base} · quita el ajuste`:"quita el ajuste",false);
    return h};
  const pintar=()=>{const q=normTxt(inp.value);let h="";
    if(!q){h=fijos();if(!ops.length)h+=`<div class="empty">No está cargado el maestro de ${esc(tit.toLowerCase())}. Escribe el código en la búsqueda para usarlo igual.</div>`;
      else if(grande)h+=`<div class="empty">Escribe parte del nombre o del código para buscar entre ${ops.length.toLocaleString("es-CL")} opciones.</div>`;
      else [...new Set(ops.map(x=>x.g))].forEach(g=>{h+=`<div class="pkg">${esc(g)}</div>`+ops.filter(x=>x.g===g).map(x=>item(x.v,x.t,x.s,x.v===act)).join("")})}
    else{const ws=q.split(" ").filter(Boolean),R=ops.filter(x=>ws.every(w=>x.q.includes(w)));
      h=R.slice(0,80).map(x=>item(x.v,x.t,x.s,x.v===act)).join("");if(R.length>80)h+=`<div class="empty">${R.length-80} más: escribe algo más específico.</div>`;
      const raw=inp.value.trim();if(raw&&!ops.some(x=>normTxt(x.v)===normTxt(raw))&&/^[A-Za-z0-9.\-]+$/.test(raw)&&/\d/.test(raw))h+=`<div class="pkg">Código escrito</div>`+item(f==="producto"||f==="partida"?raw.toUpperCase():raw,`Usar «${raw}» tal cual`,"no está en el maestro",false);
      if(!h)h=`<div class="empty">Sin resultados. Prueba con otra palabra.</div>`}
    lista.innerHTML=h};
  pintar();inp.addEventListener("input",pintar);
  const cerrar=()=>{m.remove();if(!document.querySelector(".modal"))document.body.style.overflow=""};
  m.addEventListener("click",e=>{e.stopPropagation();const b=e.target.closest(".pkit");if(b){cerrar();o.onPick(b.dataset.v);return}if((e.target.dataset&&e.target.dataset.m==="no")||e.target===m)cerrar()});
  if(!matchMedia("(pointer:coarse)").matches)setTimeout(()=>inp.focus(),30);
}
const ajBtn=(f,v,attrs,ph)=>`<button type="button" class="pkbtn" ${attrs}>${v?`<span>${esc(nomAj(f,v)||(f==="tercero"?"No está en Finnegans":"No está en el maestro"))}</span><small>${esc(f==="tercero"?"RUT "+v:v)}</small>`:`<span class="ph">${esc(ph||"Elegir…")}</span>`}</button>`;
/* v74: Contabilidad corrige una línea del asiento; el cambio se guarda como ajuste contable de cada documento de la línea */
function rdAjLinea(r,l){
  const H=l.lado==="H",docs=(l.docs||[]).map(k=>r.docs[k]).filter(Boolean),base=docs.length?imputar(r,docs[0],true):{};
  const campos=H?[["cuenta",l.cuenta]]:[["cuenta",l.cuenta],["producto",l.prod],["partida",l.part],["tercero",l.ter||l.terPend],["centro",l.centro]];
  const sel={};campos.forEach(([f,v])=>sel[f]=String(v||""));
  const baseDe={cuenta:H?"":base.cuenta,producto:base.prod,partida:base.part,tercero:base.ter};
  const m=document.createElement("div");m.className="modal";
  m.innerHTML=`<div class="sheet" role="dialog" aria-modal="true" aria-label="Cambiar línea del asiento"><h3>${H?"Cuenta del fondo":"Cambiar línea del asiento"}</h3>
    <p>${H?"Cuenta contra la que se rinde (haber). Por defecto, la de la lista de colaboradores: Fondos por rendir; o fondo fijo.":`Se aplica a ${docs.length} ${docs.length===1?"documento":"documentos"} de esta línea (${esc(fmtP(l.monto))}). Busca por nombre; la app guarda el código.`}</p>
    ${campos.map(([f])=>`<div class="f"><label>${esc(AJ_TIT[f])}</label><span data-ajw="${esc(f)}">${ajBtn(f,sel[f],`data-ajf="${f}"`)}</span></div>`).join("")}
    <div class="btns"><button class="btn" data-m="no">Cancelar</button><button class="btn pri" data-m="ok" style="flex:1">Guardar cambio</button></div></div>`;
  document.body.appendChild(m);document.body.style.overflow="hidden";const close=()=>{m.remove();if(!document.querySelector(".modal"))document.body.style.overflow=""};
  m.addEventListener("click",e=>{const pb=e.target.closest("[data-ajf]");
    if(pb){const f=pb.dataset.ajf;pickAj(f,{actual:sel[f],base:f==="centro"?undefined:H?(r.ctaFondo?((colabDe(r)||{}).cuenta||"110106"):undefined):baseDe[f],onPick:v=>{sel[f]=v===""?(H?((colabDe(r)||{}).cuenta||"110106"):String(baseDe[f]||"")):v;const w=m.querySelector(`[data-ajw="${f}"]`);if(w)w.innerHTML=ajBtn(f,sel[f],`data-ajf="${f}"`)}});return}
    const a=e.target.dataset&&e.target.dataset.m;if(e.target===m||a==="no"){close();return}if(a!=="ok")return;
    const cambios=[];
    if(H){const c=sel.cuenta,def=(colabDe(r)||{}).cuenta||"110106";if(c!==l.cuenta){if(c===def)delete r.ctaFondo;else r.ctaFondo=c;cambios.push(`cuenta del fondo ${l.cuenta} → ${c}`)}}
    else{const act={cuenta:l.cuenta,producto:l.prod,partida:l.part,tercero:l.ter||l.terPend},ce=sel.centro;
      docs.forEach(d=>{const b0=imputar(r,d,true),bk={cuenta:"cuenta",producto:"prod",partida:"part",tercero:"ter"};const aj=Object.assign({},d.aj||{});
        Object.keys(act).forEach(k=>{const v=sel[k];if(v===String(act[k]||""))return;if(!v||v===String(b0[bk[k]]||""))delete aj[k];else aj[k]=v});
        d.aj=aj;if(!Object.keys(d.aj).length)delete d.aj;
        if(ce&&ce!==l.centro&&centroDoc(r,d)!==ce){const o=d.orig=d.orig||{};if(!("centro" in o))o.centro=centroDoc(r,d)||"";d.centro=ce}});
      Object.keys(act).forEach(k=>{if(sel[k]!==String(act[k]||""))cambios.push(`${k} ${act[k]||"vacío"}${nomAj(k,act[k])?" ("+nomAj(k,act[k])+")":""} → ${sel[k]||"según el tipo de gasto"}${nomAj(k,sel[k])?" ("+nomAj(k,sel[k])+")":""}`)});
      if(ce&&ce!==l.centro)cambios.push(`centro ${centroNombre(l.centro)} → ${centroNombre(ce)}`)}
    close();if(!cambios.length){toast("Sin cambios.");return}
    rdHist(r,"ajuste contable",cambios.join("; "));r.actualizado=new Date().toISOString();saveRend(r);const keep=window.scrollY;render();window.scrollTo(0,keep);toast("Línea actualizada.")});
}
function rdTablaAsiento(lineas,edit){const bu=lineas.some(l=>l.bu);
  return `<div class="asw"><table class="asi"><thead><tr><th>Cuenta</th><th>Centro</th><th>Partida</th><th>Producto</th>${bu?"<th>Bien de uso</th>":""}<th>Glosa</th><th class="n">Debe</th><th class="n">Haber</th></tr></thead><tbody>${lineas.map((l,i)=>`<tr class="${l.lado==="H"?"h":""}"><td>${esc(l.cuenta)}<br><span>${esc(ctaNombre(l.cuenta))}</span>${edit&&!l.nc?`<br><button class="lnk" data-a="rdAjLin" data-i="${esc(i)}" style="margin-top:4px">✎ Cambiar</button>`:""}</td><td>${esc(centroNombre(l.centro))}<br><span>${esc(l.centro)}</span></td><td>${esc(l.part)}<br><span>${esc(partNombre(l.part))}</span></td><td>${l.prod?`${esc(l.prod)}<br><span>${esc(prodNombre(l.prod))}</span>`:""}</td>${bu?`<td>${l.bu?`${esc(l.bu)}<br><span>${esc(buNombre(l.bu))}</span>`:""}</td>`:""}<td>${esc(l.glosa)}${l.ter?`<br><span>Tercero ${esc(l.ter)}</span>`:l.terPend?`<br><span>Tercero ${esc(l.terPend)} (por crear en Finnegans)</span>`:""}</td><td class="n">${l.lado==="D"?fmtN(l.monto,0):""}</td><td class="n">${l.lado==="H"?fmtN(l.monto,0):""}</td></tr>`).join("")}</tbody></table></div>
  <div class="asc">${lineas.map((l,i)=>{const H=l.lado==="H",fila=(t,a,b)=>a?`<div><dt>${t}</dt><dd>${esc(a)}${b?`<small>${esc(b)}</small>`:""}</dd></div>`:"";
    return `<div class="ascl${H?" h":""}"><div class="asct"><span class="ascc"><b>${esc(ctaNombre(l.cuenta)||l.cuenta)}</b><small>${esc(l.cuenta)}</small></span><span class="ascm"><small>${H?"Haber":"Debe"}</small><b>${fmtP(l.monto)}</b></span></div>
    <dl>${fila("Centro",centroNombre(l.centro),l.centro)}${fila("Partida",partNombre(l.part)||l.part,l.part)}${l.prod?fila("Producto",prodNombre(l.prod)||l.prod,l.prod):""}${l.bu?fila("Bien de uso",buNombre(l.bu)||l.bu,l.bu):""}${l.ter?fila("Tercero",(orgPorRut(l.ter)||[])[1]||l.ter,"RUT "+l.ter):l.terPend?fila("Tercero","Por crear en Finnegans","RUT "+l.terPend):""}</dl>
    ${l.glosa?`<p class="ascg">${esc(l.glosa)}</p>`:""}${edit&&!l.nc?`<button class="btn" data-a="rdAjLin" data-i="${esc(i)}" style="width:100%;margin-top:8px">✎ Cambiar esta línea</button>`:""}</div>`}).join("")}</div>`}
/* ---------- v314: la rendición como la ve quien rinde ----------
   Benja (29-12-2026): se veían demasiadas cosas. Queda lo que hay que hacer: lo que falta corregir, los documentos en filas cortas,
   los botones para agregar y Enviar. El Excel, el PDF y eliminar están en «⋯» (rmMenu). Quien revisa: rvVerHTML. */
const rmEs=r=>!!r&&esMiaR(r)&&!puedeJefatura(r)&&!puedeContab(r)&&!puedeContabilizar(r)&&(editaPersona(r)||!esContab())&&!r.anulada;
const RM_IC={cam:`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>`,
  gal:`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-5 4 4 3-3 4 4"/></svg>`,
  pdf:`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/></svg>`};
/* lo pendiente de un documento, en pocas palabras. null si no hay nada que hacer */
function rmPend(r,d){const P=problemasDoc2(r,d),le=(d.lectura||{}).estado;
  if(rdLeyendo(d,P)){const q=rdcItems(r,d,P,{sinFalta:true}).find(x=>!x.ok&&x.t==="pedido");return q?{t:q.m,k:"mal"}:{t:"Leyendo la foto…",k:"lee"}} /* mientras lee, solo lo que pidió quien revisó */
  const dup=P.b.concat(P.a).find(m=>/^(Documento duplicado|Posible (duplicado|repetido))/.test(m)),seg=dup&&/^Documento duplicado/.test(dup);
  if(dup&&!(dupResp(d)&&!seg)){const o=dupInfo(r,d);return{t:o?dupLinea(o,d):dupCorto(dup),k:seg?"mal":"av",dup:!!o,b:o?"Comparar":""}}
  const L=rdcItems(r,d,P,{}).filter(x=>!x.ok),f=L.filter(x=>x.t!=="aviso");
  if(f.length)return{t:(f[0].t==="pedido"?f[0].m:msgCorto(f[0].m))+(f.length>1?` y ${f.length-1} más`:""),k:"mal"};
  if(L.length)return{t:msgCorto(L[0].m),k:"av",sigue:true};
  return le==="pendiente"?{t:"Se leerá al tener señal",k:"lee"}:null}
function rmFila(r,d,x){const src=d.foto?fotoSrc(d.foto):"",cat=gastoDe(d),centro=centroDoc(r,d),mal=x&&x.k!=="lee",
    corr=!mal&&d.estadoRev==="obs"&&r.estado==="observada";
  const s=mal?x.t:x?x.t:corr?"Corregido":[d.fecha?String(fmtD(d.fecha)).slice(0,5):"",esNC(d)?"Rebaja "+(ncRefTxt(ncRef(r,d))||"(falta el documento)"):cat?cat.n.replace(/ \(.*\)$/,""):"",centro?centroNombre(centro):""].filter(Boolean).join(" · ");
  return `<button type="button" class="rf rm" data-a="${x&&x.dup?"rdDupComp":"rdDoc"}" data-k="${esc(d.k)}"><span class="rm-f th${src?"":" miss"}"${!src&&d.foto?` data-thref="${esc(d.foto)}"`:""} aria-hidden="true">${src?`<img src="${esc(src)}" alt="">`:""}</span><span class="rf-x"><span class="rf-l"><b class="rf-t">${esc(dupNombre(rdEmi(d.emisor))||"Documento sin emisor")}</b><b class="rf-v">${num(d.total)?fmtDoc(d):"—"}</b></span><span class="rm-s${mal?" "+x.k:corr?" bien":""}">${esc(s)}</span></span>${x&&x.b?`<em class="rm-b">${x.b}</em>`:ICO.arrow}</button>`}
/* el fondo, en una línea; si falta elegirlo o cambió, la tarjeta de siempre */
function rmFondo(r){const f=typeof sfDe==="function"?sfDe(r):null;if(!f)return sfRendHTML(r);
  const q=sfMonto(f)-sfRendido(f)-(r.estado==="borrador"?totalRend(r):0),ed=editaPersona(r)||puedeContab(r),le=esMiaR(r)?"te":"le";
  const tx=`<span class="ds-fila-t"><b>Fondo: ${esc(sfMotivo(f))}</b><span>${q<-0.5?`${esMiaR(r)?"Gastaste":"Gastó"} ${fmtP(-q)} más; se ${le} reembolsa`:`Con esta rendición ${le} quedan ${fmtP(q)}`}${sfPagado(f)?"":" · el fondo todavía no está pagado"}</span></span>`;
  return `<div class="ds-lista rm-fon">${ed?`<button type="button" class="ds-fila" data-a="rdSfElegir" aria-label="Cambiar el fondo: ${esc(sfMotivo(f))}">${tx}<em class="rm-b">Cambiar</em></button>`:`<div class="ds-fila">${tx}</div>`}</div>`}
/* colación sobre el tope: una línea por día; el detalle se abre al tocarla */
const rmCol=r=>colDiasDe(r).map(x=>`<button type="button" class="rm-col" data-a="rdTopeDia" data-f="${esc(x.f)}"><span>Colación del ${esc(String(fmtD(x.f)).slice(0,5))}: ${fmtP(x.exc)} sobre el tope</span><em>Ver</em></button>`).join("");
function rmSub(r){const e=r.estado||"borrador",jn=rdJefNombre(r);
  if(e==="borrador")return `Sin enviar${jn?` · la aprueba ${jn}`:""}`;
  if(e==="observada"){const h=(r.hist||[]).filter(x=>x.a==="devuelta").pop(),q=h?quien(h.por):"";return `Devuelta${q?` por ${q}`:""}${h?` el ${String(fmtD(isoLocal(h.fecha))).slice(0,5)}`:""}. Corrige lo pedido y reenvíala.`}
  const n=docsDe(r).length;return `${fmtP(totalRend(r))} · ${n} ${n===1?"documento":"documentos"}`} /* ya enviada: quién la tiene lo dicen los pasos */
function rmVerHTML(r){
  const D=docsDe(r),edit=editaPersona(r),X=new Map(D.map(d=>[d.k,edit?rmPend(r,d):null])),mal=D.filter(d=>{const x=X.get(d.k);return x&&x.k!=="lee"}),bien=D.filter(d=>!mal.includes(d)),
    traba=D.filter(d=>!docCompleto(r,d)),lee=D.some(d=>(X.get(d.k)||{}).k==="lee"&&(d.lectura||{}).estado==="leyendo"),dev=r.estado==="observada",pdf=ESCRITORIO();
  const lab=(cls,ico,t,at)=>`<label class="ds-btn ${cls} ds-l">${ico}<span>${t}</span><input class="vh" type="file" ${at} data-rdfoto="1"></label>`;
  const agr=!edit?"":`<p class="rm-lab" id="rmAg">Agregar boleta o factura${pdf?": elige las fotos o los PDF, o arrástralos a esta página":""}</p><div class="rm-ag${pdf?" una":""}" role="group" aria-labelledby="rmAg">${pdf?lab("ds-pri",RM_IC.gal,"Agregar documentos",`accept="image/*,application/pdf,.pdf" multiple`)
    :lab("ds-pri",RM_IC.cam,"Cámara",`accept="image/*" capture="environment"`)+lab("ds-sec",RM_IC.gal,"Galería",`accept="image/*" multiple`)+lab("ds-sec",RM_IC.pdf,"PDF",`accept="application/pdf,.pdf" multiple`)}</div>`;
  const lista=L=>`<div class="rflista">${L.map(d=>rmFila(r,d,X.get(d.k))).join("")}</div>`,sec=(t,n)=>`<h2 class="rm-h">${t}<span class="cnt">${n}</span></h2>`;
  const nT=traba.length,res=accRes(fmtP(totalRend(r)),`${D.length} ${D.length===1?"documento":"documentos"}`);
  const barra=edit&&D.length?accBar("rdbar",res,nT?`<button class="btn pri" data-a="rdDoc" data-k="${esc(traba[0].k)}">${lee&&traba.every(d=>(X.get(d.k)||{}).k==="lee")?"Leyendo…":`Corregir ${nT===1?"1 documento":nT+" documentos"}`}</button>`:`<button class="btn pri" data-a="rdEnviar">${dev?"Reenviar":"Enviar a aprobación"}</button>`):"";
  return `<div class="top"><div class="in"><div class="bar" style="padding-bottom:10px"><button class="back" data-a="rd">Rendiciones</button><div class="ttl">${esc(rdTitulo(r))}</div>${estadoChip()}</div></div></div>
  <main class="wrap rmv"><div class="pendslot">${slotHTML()}</div>
    <div class="rm-tit"><div><h1>${esc(rdTitulo(r))}</h1><p class="rm-sub${dev?" mal":""}">${esc(rmSub(r))}</p></div><button type="button" class="rm-mas" data-a="rdRmMenu" aria-label="Más opciones de la rendición">${MN_DOTS}</button></div>
    ${r.comentario?`<div class="ds-aviso ds-av rm-com">${DS_ICO.av||DS_ICO.info}<div><b>${r.devueltaEn==="revcont"?"Contabilidad":"Tu jefatura"} dice</b><span>${esc(r.comentario)}</span></div></div>`:""}
    ${!edit?rdPasosHTML(r):""}
    ${rmFondo(r)}
    ${agr}${edit?kmBotonHTML(r):""}
    ${!D.length?`<div class="rm-vac">${RM_IC.pdf}<b>Todavía no hay documentos</b><p>Toma la foto de una boleta o factura. La app lee los datos por ti.</p></div>`:""}
    ${releerBoxHTML(r)}${rmCol(r)}
    ${mal.length?sec("Por corregir",mal.length)+lista(mal):""}
    ${bien.length?sec(edit&&mal.length?"Otros documentos":"Documentos",bien.length)+lista(bien):""}
    ${quitBoxHTML(r)}
  </main>${barra}`}
/* «⋯»: lo que se usa poco */
function rmMenu(r){const n=docsDe(r).length,ops=[];
  if(n&&(r.estado!=="borrador"||esContab()))ops.push(["rdPdf","Resumen PDF"]);if(n)ops.push(["rdXlsx","Excel de documentos"]);
  const ct=puedeContabilizar(r);if(ct||(esContab()&&r.estado==="contabilizada"&&!rmEs(r)))ops.push(["rdImpUna","Excel para FinnegansGO"]);
  if(ct)ops.push(["rdContabilizar","Marcar contabilizada a mano"],["rdReabrir","Volver a revisión contable"]);if(kmContabPuede(r))ops.push(["rdKmManual","Agregar kilometraje a mano"]);
  if(rdPuedeEliminar(r))ops.push(["rdEliminar","Eliminar rendición",1]);else if(rdPuedeAnular(r))ops.push(["rdAnular","Anular rendición",1]);
  const m=document.createElement("div");m.className="modal";
  m.innerHTML=`<div class="sheet vmsheet" role="dialog" aria-modal="true" aria-label="Opciones de la rendición"><h3>${esc(rmEs(r)?rdTitulo(r):rcNom(r)+" · "+rdTitulo(r))}</h3><div class="vmops">${ops.map(o=>`<button class="btn${o[2]?" danger":""}" data-x="${o[0]}">${o[1]}</button>`).join("")}<button class="btn cancel" data-x="no">Cancelar</button></div></div>`;
  document.body.appendChild(m);
  m.addEventListener("click",e=>{e.stopPropagation();const t=e.target.closest&&e.target.closest("[data-x]");if(e.target===m||(t&&t.dataset.x==="no")){m.remove();return}
    if(!t)return;m.remove();Promise.resolve(rdClick(t.dataset.x,{dataset:{id:r.id}})).catch(err=>{console.error(err);toast("Error: "+((err&&err.message)||err))})});
  const f=m.querySelector("[data-x]");if(f)f.focus()}
/* ---------- v314: la rendición como la ve quien revisa (jefatura y Contabilidad) ----------
   Arriba, quién rinde y los pasos. Contabilidad tiene dos pestañas (rdRvAsi): «Documentos» (por corregir, por revisar y revisados) y «Asiento
   contable». La jefatura ve solo los documentos. Abajo, el total y lo que toca hacer. Lo que se usa poco está en «⋯». Las anuladas siguen con la pantalla de siempre. */
const rvEs=r=>!!r&&!r.anulada&&!editaPersona(r)&&!rmEs(r);
let RV_ASI="",RV_REV="";
/* el asiento: cada línea se abre y muestra los documentos que la suman (rdRvLin); «Cambiar» queda adentro. En el teléfono, una fila corta por
   línea; en el computador sigue la tabla, con «Ver los N documentos» bajo la glosa. Un asiento ya aprobado se guarda sin sus documentos: se buscan en
   la línea igual del asiento calculado hoy. */
let RV_LIN="";
function rvDocs(r,L){let H=null;return L.map(l=>{let k=l.docs;if(!k&&l.lado==="D"){H=H||rdAsiento(r).lineas;const x=H.find(y=>["lado","cuenta","centro","part","prod","ter","monto"].every(c=>String(y[c]||"")===String(l[c]||"")));k=x&&x.docs}return(k||[]).map(q=>r.docs[q]).filter(Boolean)})}
const rvNDoc=D=>D.length===1?rdEmi(D[0].emisor)||"1 documento":D.length+" documentos";
function rvDet(r,l,i,D,ed){const t=D.reduce((n,d)=>n+Math.round(num(d.total)||0),0);
  return `<div class="rv-det"><div class="rflista">${D.map(d=>rmFila(r,d)).join("")}</div>${t!==l.monto?`<p class="note">Esta línea es una parte de ${D.length===1?"este documento, que se reparte":"estos documentos, que se reparten"} entre varios centros.</p>`:""}${ed&&!l.nc?`<button type="button" class="ds-btn ds-sec ds-m" data-a="rdAjLin" data-i="${i}">Cambiar la cuenta de ${D.length===1?"este documento":`estos ${D.length} documentos`}</button>`:""}</div>`}
function rvLineas(r,L,ed){const DD=rvDocs(r,L);
  const f=(l,i)=>{const D=DD[i],n=D.length,ab=n&&RV_LIN===r.id+"|"+i,t=n||(ed&&!l.nc)?"button":"div";
    return `<${t} class="rf rv-l"${t==="button"?` type="button" data-a="${n?"rdRvLin":"rdAjLin"}" data-i="${i}"${n?` aria-expanded="${!!ab}"`:""}`:""}><span class="rf-x"><span class="rf-l"><b class="rf-t">${esc(ctaNombre(l.cuenta)||l.cuenta)}</b><b class="rf-v">${fmtP(l.monto)}</b></span><span class="rm-s">${esc([l.cuenta,centroNombre(l.centro)||l.centro||"sin centro",partNombre(l.part)||l.part,l.prod?prodNombre(l.prod)||l.prod:""].filter(Boolean).join(" · "))}</span>${n?`<span class="rv-n">${esc(rvNDoc(D))}</span>`:""}</span>${t==="button"?ICO.arrow:""}</${t}>${ab?rvDet(r,l,i,D,ed):""}`};
  const g=(t,H)=>{const X=L.map((l,i)=>[l,i]).filter(x=>(x[0].lado==="H")===H);return X.length?`<p class="rm-lab">${t}</p><div class="rflista">${X.map(x=>f(...x)).join("")}</div>`:""};
  return `<div class="asc rv-asc">${g("Debe",false)}${g("Haber",true)}</div>`}
function rvTabla(r,L,ed){const DD=rvDocs(r,L),P=rdTablaAsiento(L,ed).replace(/<div class="asc">[\s\S]*$/,"").split("</tr>"),nc=(P[0].match(/<th/g)||[]).length-1; /* menos el <thead> */
  L.forEach((l,i)=>{const D=DD[i];if(!D.length)return;const ab=RV_LIN===r.id+"|"+i;
    const c=P[i+1].split("</td>"),g=c.length-4; /* la glosa va antes de Debe y Haber */
    c[g]+=`<br><button type="button" class="lnk rv-nb" data-a="rdRvLin" data-i="${i}" aria-expanded="${ab}">${ab?"Ocultar documentos":D.length===1?"Ver el documento":`Ver los ${D.length} documentos`}</button>`;
    P[i+1]=c.join("</td>")+(ab?`</tr><tr class="rv-dl"><td colspan="${nc}">${rvDet(r,l,i,D,false)}</td>`:"")});
  return P.join("</tr>")+rvLineas(r,L,ed)}
function rvVerHTML(r){
  const D=docsDe(r),jef=puedeJefatura(r),con=puedeContab(r),ctz=puedeContabilizar(r),rev=rdRevisa(r),fin=r.estado==="contabilizada",cont=esContab();
  const verAsi=cont&&r.estado!=="borrador"&&contPropiaOk(r)||con||ctz,AX=verAsi&&D.length?rdAsientoExcel(r):null,A=AX?AX.A:null;
  const al=A?A.al:[],bl=al.filter(a=>a.n==="b"),blD=con?bl.filter(a=>a.k&&r.docs[a.k]):[],nP=al.filter(a=>a.n==="p").length,nV=al.filter(a=>a.n!=="b"&&a.n!=="p").length;
  const esDup=m=>/^(Documento duplicado|Posible (duplicado|repetido))/.test(m);
  const mot=d=>{if(d.estadoRev==="obs"&&rev)return{t:`Pediste corregir: ${d.obsRev||"revisa el documento"}`,k:"mal"};const L=blD.filter(a=>a.k===d.k&&!esDup(a.m));return L.length?{t:msgCorto(L[0].m)+(L.length>1?` y ${L.length-1} más`:""),k:"mal"}:null};
  const X=new Map(D.map(d=>[d.k,mot(d)])),mal=D.filter(d=>X.get(d.k)),resto=D.filter(d=>!X.get(d.k)),porRev=rev?resto.filter(d=>!d.estadoRev):[],listos=resto.filter(d=>!porRev.includes(d)),nObs=D.filter(d=>d.estadoRev==="obs").length;
  const lista=L=>`<div class="rflista">${L.map(d=>rmFila(r,d,X.get(d.k))).join("")}</div>`,sec=(t,n,x)=>`<h2 class="rm-h">${t}<span class="cnt">${n}</span>${x||""}</h2>`;
  const res=accRes(fmtP(totalRend(r)),`${D.length} ${D.length===1?"documento":"documentos"}`),nC=new Set(blD.map(a=>a.k)).size,b=(cls,a,t,x)=>`<button class="btn${cls}" data-a="${a}" ${x||""}>${t}</button>`;
  const nAdj=rdPuedeAdjuntar(r)?rdAdjFaltan(r).length:0;
  const barra=nObs&&rev?accBar("rdbar",res,b(" pri","rdDevolver",`Devolver (${nObs})`))
    :jef?accBar("rdbar",res,b("","rdDevolver","Devolver")+b(" pri","rdAprobarJef","Aprobar"))
    :con?accBar("rdbar",res,b("","rdDevolver","Devolver")+(nC?b(" pri","rdDoc",`Corregir ${nC===1?"1 documento":nC+" documentos"}`,`data-k="${esc(blD[0].k)}"`):bl.length?b(" pri","rdRvAsi","Ver qué falta",`data-v="1"`):b(" pri","rdAprobarCont","Aprobar")))
    :ctz?accBar("rdbar",res,b(" pri","rdFinnEnviar",RD_FINN?"Enviando…":"Contabilizar",RD_FINN?"disabled":""))
    :nAdj?accBar("rdbar",res,b(" pri","rdFinnAdj",RD_FINN==="adj"?"Adjuntando…":`Adjuntar ${nAdj} ${nAdj===1?"archivo":"archivos"}`,RD_FINN?"disabled":"")):rcSigBar(r)||""; /* si algo no se pudo adjuntar, primero eso */
  const nota=cont&&r.estado==="enviada"&&sinJefatura(r)&&!esPropia(r)?`<div class="info netbox"><b>Falta asignar la jefatura.</b> Asígnala en <button class="lnk" data-a="rdCol">Colaboradores y aprobadores</button> y la rendición le llega sola. Si no tiene jefatura (por ejemplo, gerencia), elige «Sin jefatura»: pasa a revisión contable.</div>`
    :jef&&sinJefatura(r)?`<p class="note">No tiene jefatura asignada: apruebas este paso como Contabilidad.</p>`
    :cont&&r.estado==="revcont"&&aprobeJef(r)&&!esPropia(r)?`<p class="note">La aprobaste como jefatura: la revisión contable la hace otra persona de Contabilidad.</p>`
    :con&&esPropia(r)?`<p class="note">Es tu propia rendición: la aprobación queda anotada como propia.</p>`:"";
  const abre=!!A&&RV_ASI===r.id,lin=A?A.lineas.length:0,cuadra=A&&A.debe===A.haber;
  const est=!A||con&&A.bloq?"":`<p class="rv-est${cuadra?"":" mal"}">${cuadra?`Cuadra: ${fmtP(A.debe)} · ${lin} líneas · fecha ${esc(String(A.fecha).slice(0,5))}${fin&&rdPuedeAdjuntar(r)&&!nAdj?" · resumen y documentos adjuntos en FinnegansGO":""}`:`No cuadra: debe ${fmtP(A.debe)}, haber ${fmtP(A.haber)}`}</p>`; /* con algo por corregir, lo dice el recuadro de abajo */
  const tabs=A?dsPestanas([{v:"doc",t:"Documentos",n:D.length},{v:"asi",t:"Asiento contable"}],abre?"asi":"doc","rdRvAsi","Partes de la rendición"):"";
  const asi=!abre?"":`${est}
    ${con?`<div class="skf dupla rv-dat"><div class="f"><label for="rdFA">Fecha del asiento</label><input id="rdFA" type="date" data-rdr="fechaAsiento" value="${esc(A.fechaISO)}"></div><div class="f"><label for="rdPer">Persona que rinde</label><select id="rdPer" data-rdr="persona"><option value="">${esc(r.persona&&r.persona.nombre||"Elegir…")}${r.persona&&r.persona.rut?"":" (sin RUT)"}</option>${colabs().slice().sort((a,b)=>cmpEs(a.nombre,b.nombre)).map(x=>`<option value="${esc(x.rut)}" ${r.persona&&normRut(r.persona.rut)===normRut(x.rut)?"selected":""}>${esc(x.nombre)} · ${esc(x.rut)}</option>`).join("")}</select></div></div>`:""}
    ${AX&&AX.distinto?`<div class="info netbox">Es el asiento que aprobó Contabilidad y es el que va al Excel. Con los maestros de hoy saldría distinto; si corresponde el nuevo, usa «Volver a revisión contable» en «⋯» y apruébala de nuevo.</div>`:""}
    ${al.length?rdAlertasHTML(al,r):""}${rvTabla(r,A.lineas,con)}`;
  const crear=nP&&(con||ctz)?`<button type="button" class="rm-col rv-fin" data-a="rdOrgsFinn" ${ORGS_TRAYENDO?"disabled":""}><span>${nP===1?"1 proveedor":nP+" proveedores"} por crear en Finnegans</span><em>${ORGS_TRAYENDO?"Buscando…":"Buscar"}</em></button>`:"";
  const pliega=(mal.length||porRev.length)&&listos.length>3&&RV_REV!==r.id;
  return `<div class="top"><div class="in"><div class="bar" style="padding-bottom:10px"><button class="back" data-a="rd">Rendiciones</button><div class="ttl">${esc(rcNom(r))}</div>${estadoChip()}</div></div></div>
  <main class="wrap rmv rvv${abre?" rv-as":""}"><div class="pendslot">${slotHTML()}</div>
    <div class="rm-tit"><div><h1>${esc(rcNom(r))}</h1><p class="rm-sub">${esc(rdTitulo(r))}${barra?"":` · ${fmtP(totalRend(r))}`}</p></div><button type="button" class="rm-mas" data-a="rdRmMenu" aria-label="Más opciones de la rendición">${MN_DOTS}</button></div>
    ${rdPasosHTML(r,rev||ctz||fin)}
    ${r.comentario?`<div class="ds-aviso ds-av rm-com">${DS_ICO.av||DS_ICO.info}<div><b>${r.devueltaEn==="revcont"?"Contabilidad":"La jefatura"} dijo</b><span>${esc(r.comentario)}</span></div></div>`:""}
    ${nota}${rmFondo(r)}${dupBoxHTML(r)}${rmCol(r)}${releerBoxHTML(r)}${crear}${tabs}
    ${abre?asi:`${mal.length?sec("Por corregir",mal.length)+lista(mal):""}
      ${porRev.length?sec("Por revisar",porRev.length,porRev.length>1?`<button type="button" class="rv-uno" data-a="rdRevIni">Revisar uno a uno</button>`:"")+lista(porRev):""}
      ${listos.length?(pliega?`<div class="ds-lista rv-asi"><button type="button" class="ds-fila" data-a="rdRvRev"><span class="ds-fila-t"><b>Revisados</b><span>${listos.length} documentos · ${fmtP(listos.reduce((t,d)=>t+(num(d.total)||0)*(esNC(d)?-1:1),0))}</span></span><em class="rm-b">Ver</em></button></div>`:(tabs&&!mal.length&&!porRev.length?"":sec(rev&&(mal.length||porRev.length)?"Revisados":"Documentos",listos.length))+lista(listos)):""}`}
    ${quitBoxHTML(r)}
  </main>${barra}`}
function renderRDV(){
  if(sfEs(rdv))return sfVerHTML(rdv); /* v291: una solicitud de fondo */
  if(rdv&&(!DUPSRV[rdv.id]||DUPSRV[rdv.id].h!==dupHuella(rdv)))rdDupSrvLuego(rdv); /* v232 */
  RD_PEND=null; /* v314 */
  const r=rdv,D=docsDe(r),edit=editaPersona(r),jef=puedeJefatura(r),con=puedeContab(r),ctz=puedeContabilizar(r);
  if(rmEs(r))return rmVerHTML(r);if(rvEs(r))return rvVerHTML(r); /* v314: pantallas más cortas para quien rinde y para quien revisa */
  const inc=D.filter(d=>!docCompleto(r,d)).length,obs=D.filter(d=>d.estadoRev==="obs").length,adv=D.reduce((n,d)=>n+docAdvertencias(r,d).filter(m=>!esColMsg(m)).length,0);
  const c=colabDe(r),jefE=r.jefatura||(c?jefaturaDe(c):null);
  const verAsi=esContab()&&r.estado!=="borrador"&&contPropiaOk(r)||con||ctz;const AX=verAsi&&D.length?rdAsientoExcel(r):null,A=AX?AX.A:null; /* v133 (M-18) */
  let acciones="";
  if(edit)acciones=`<div class="btns">${ESCRITORIO()?`<label class="btn pri" style="flex:1;text-align:center"><span class="icw" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-5 4 4 3-3 4 4"/></svg></span> Agregar documentos<input class="vh" type="file" accept="image/*,application/pdf,.pdf" multiple data-rdfoto="1"></label>`:`<label class="btn pri rdcam" style="text-align:center"><span class="icw" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></span> Agregar documento<input class="vh" type="file" accept="image/*" capture="environment" data-rdfoto="1"></label><label class="btn" style="text-align:center"><span class="icw" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-5 4 4 3-3 4 4"/></svg></span> Galería<input class="vh" type="file" accept="image/*" multiple data-rdfoto="1"></label><label class="btn" style="text-align:center"><span class="icw" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M9.5 13h5M9.5 16.5h5"/></svg></span> PDF<input class="vh" type="file" accept="application/pdf,.pdf" multiple data-rdfoto="1"></label>`}</div>${kmBotonHTML(r)}
      ${disTip("rdsolo",`Solo sirven <b>facturas y boletas</b>, en foto o en PDF.${ESCRITORIO()?" También puedes arrastrar las fotos o los PDF a esta página.":""}`,"rdsolo")}
      ${D.length?`${inc?`<p class="note"><b>${inc} ${inc===1?"documento por completar":"documentos por completar"}</b> · <button class="lnk" data-a="rdDoc" data-k="${esc(D.find(d=>!docCompleto(r,d)).k)}">Ir ${inc===1?"al documento":"al primero"}</button></p>`:adv?`<p class="note">${adv} ${adv===1?"dato queda en blanco":"datos quedan en blanco"}; se puede enviar igual y quien revisa los completa.</p>`:""}`:""}`;
  else if(esContab()&&r.estado==="enviada"&&sinJefatura(r)&&!esPropia(r))acciones=`<div class="info netbox"><b>Falta asignar la jefatura.</b> Quien rinde no tiene jefatura en la lista de colaboradores. Asígnala en <button class="lnk" data-a="rdCol">Colaboradores y aprobadores</button> y la rendición pasa sola a esa jefatura, con su aviso. Si no tiene jefatura (por ejemplo, gerencia), elige «Sin jefatura»: pasa a revisión contable.</div>`; /* v199 */
  else if(jef)acciones=`<p class="note">${sinJefatura(r)?"Quien rinde no tiene jefatura asignada: apruebas este paso como Contabilidad. ":""}Revisa cada documento: «Está bien» o «Pedir corrección».</p>`;
  else if(esContab()&&r.estado==="revcont"&&aprobeJef(r)&&!esPropia(r))acciones=`<p class="note">La aprobaste como jefatura: la revisión contable la hace otra persona de Contabilidad.</p>`;
  else if(con)acciones=`${esPropia(r)?`<p class="note">Es tu propia rendición: la revisas tú porque está activa «Contabilidad revisa sus propias rendiciones». La aprobación queda anotada como propia.</p>`:""}${A&&A.bloq?`<p class="note">Corrige lo que está en «Por corregir» (toca el documento) para poder aprobar.</p>`:""}`;
  else if(ctz)acciones=`<div class="btns"><button class="btn pri" data-a="rdFinnEnviar" style="flex:1" ${RD_FINN?"disabled":""}>${RD_FINN?"Enviando a FinnegansGO…":"Contabilizar en FinnegansGO"}</button></div><div class="btns"><button class="btn" data-a="rdImpUna">Excel para FinnegansGO</button><button class="btn" data-a="rdContabilizar" style="flex:1">Marcar contabilizada</button></div><div class="btns"><button class="btn" data-a="rdReabrir">Volver a revisión contable</button></div><p class="note">«Contabilizar en FinnegansGO» envía el asiento directo, le adjunta el resumen y cada documento, y la deja contabilizada con el número de asiento. El Excel y «Marcar contabilizada» son para cargarla a mano.</p>`; /* v163 */
  else if(esContab()&&r.estado==="contabilizada")acciones=`${(n=>rdPuedeAdjuntar(r)?n?`<div class="btns"><button class="btn pri" data-a="rdFinnAdj" style="flex:1" ${RD_FINN?"disabled":""}>${RD_FINN==="adj"?"Adjuntando en FinnegansGO…":`Adjuntar documentos en FinnegansGO (${n})`}</button></div><p class="note">Sube al asiento el resumen y cada documento que todavía no está adjunto.</p>`:`<p class="note">El resumen y ${(m=>m===1?"el documento":`los ${m} documentos`)(rdAdjLista(r).length-1)} están adjuntos al asiento en FinnegansGO.</p>`:"")(rdPuedeAdjuntar(r)?rdAdjFaltan(r).length:0)}<div class="btns"><button class="btn" data-a="rdImpUna">Excel para FinnegansGO</button></div>`; /* v182 */
  acciones+=kmContabBotonHTML(r); /* v252: Contabilidad agrega a mano el viaje no registrado */
  const resR=accRes(fmtP(totalRend(r)),`${D.length} ${D.length===1?"documento":"documentos"}${inc&&edit?` · <em>faltan datos en ${inc}</em>`:(jef||con)?`${(n=>n?` · ${n} ${n===1?"revisado":"revisados"}`:"")(D.filter(d=>d.estadoRev==="ok").length)}${obs?` · ${obs} por corregir`:""}`:""}`);
  const barra=edit&&D.length?accBar("rdbar",resR,`<button class="btn" data-a="rdGuardarBorr"><span class="rd-lg">${r.estado==="observada"?"Guardar y salir":"Guardar borrador"}</span><span class="rd-ct">Guardar</span></button><button class="btn pri" data-a="rdEnviar" ${inc?"disabled":""}><span class="rd-lg">${r.estado==="observada"?"Reenviar":"Enviar a aprobación"}</span><span class="rd-ct">${r.estado==="observada"?"Reenviar":"Enviar"}</span></button>`)
    :jef?accBar("rdbar",resR,`<button class="btn" data-a="rdDevolver">Devolver${obs?` (${obs})`:""}</button><button class="btn pri" data-a="rdAprobarJef">Aprobar</button>`)
    :con?accBar("rdbar",resR,`<button class="btn" data-a="rdDevolver">Devolver${obs?` (${obs})`:""}</button><button class="btn pri" data-a="rdAprobarCont" ${A&&A.bloq?"disabled":""}>Aprobar imputación</button>`):rcSigBar(r); /* v306 */
  const perSel=con?`<select id="rdPer" data-rdr="persona"><option value="">${esc(r.persona&&r.persona.nombre||"Elegir…")}${r.persona&&r.persona.rut?"":" (sin RUT)"}</option>${colabs().slice().sort((a,b)=>cmpEs(a.nombre,b.nombre)).map(x=>`<option value="${esc(x.rut)}" ${r.persona&&normRut(r.persona.rut)===normRut(x.rut)?"selected":""}>${esc(x.nombre)} · ${esc(x.rut)}</option>`).join("")}</select>`:"";
  const asi=A?`<h2>Asiento contable</h2>
    <div class="lx-sync sks ${A.bloq?"no":"ok"}"><div class="lx-syncl"><span class="lx-synct">${A.debe===A.haber?`DEBE = HABER = ${fmtP(A.debe)}${A.bloq?"":" ✓"}`:`Descuadre: debe ${fmtP(A.debe)} · haber ${fmtP(A.haber)}`}</span><span class="lx-syncs">Fecha ${esc(A.fecha)} · ${esc(A.desc)}</span></div></div>
    ${con?`<div class="skf dupla"><div class="f"><label for="rdFA">Fecha del asiento</label><input id="rdFA" type="date" data-rdr="fechaAsiento" value="${esc(A.fechaISO)}"></div><div class="f"><label for="rdPer">Persona que rinde</label>${perSel}</div></div>`:""}
    ${AX&&AX.distinto?`<div class="info netbox">Es el asiento que aprobó Contabilidad y es el que va al Excel. Con los maestros de hoy saldría distinto; si corresponde el nuevo, usa «Volver a revisión contable» y apruébala de nuevo.</div>`:""}
    ${rdAlertasHTML(A.al,r)}${(con||ctz)&&alertaOrgs(A.al)?`<div class="btns"><button class="btn" data-a="rdOrgsFinn" ${ORGS_TRAYENDO?"disabled":""}>${ORGS_TRAYENDO?"Consultando Finnegans…":"Buscar proveedores nuevos en Finnegans"}</button></div>`:""}${rdTablaAsiento(A.lineas,con)}${con?`<p class="note">Si una línea quedó mal imputada, toca <b>✎ Cambiar</b>: el cambio se aplica a todos los documentos de esa línea y queda registrado en el historial.</p>`:""}`:"";
  return `<div class="top"><div class="in"><div class="bar" style="padding-bottom:10px"><button class="back" data-a="rd">Rendiciones</button><div class="ttl">${esc(rdTitulo(r))}</div>${estadoChip()}</div></div></div>
  <main class="wrap"><div class="pendslot">${slotHTML()}</div>
    <h1>${esc(rdTitulo(r))}</h1>
    <div class="lx-sync sks ${r.estado==="aprobada"||r.estado==="contabilizada"?"ok":r.estado==="observada"?"no":r.estado==="borrador"?"":"camb"}"><div class="lx-syncl"><span class="lx-synct">${r.estado==="enviada"&&puedeJefatura(r)?"Espera tu aprobación":RD_ESTADO[r.estado]||r.estado} · ${fmtP(totalRend(r))}</span><span class="lx-syncs">${esc(r.persona?r.persona.nombre:"")}${r.persona&&r.persona.rut?` · ${esc(r.persona.rut)}`:""} · ${D.length} ${D.length===1?"documento":"documentos"}</span></div></div>
    ${sfRendHTML(r)}
    ${rdPasosHTML(r)}
    ${r.comentario?`<div class="info netbox"><b>Comentario de ${r.devueltaEn==="revcont"?"Contabilidad":"revisión"}:</b> ${esc(r.comentario)}</div>`:""}
    ${acciones}
    ${rdRevisa(r)&&D.length?(n=>`<div class="start rdrevini" style="grid-template-columns:1fr"><button class="big dev acc" data-a="rdRevIni"><strong>${n===D.length?"Ver los documentos":n?"Seguir revisando":D.length===1?"Revisar el documento":`Revisar los ${D.length} documentos`}</strong><span>${n?`${n} de ${D.length} revisados`:"Foto y datos de cada uno, uno tras otro"}</span></button></div>`)(D.filter(d=>d.estadoRev).length):""}
    ${colBoxHTML(r,jef||con)}
    ${releerBoxHTML(r)}${quitBoxHTML(r)}${dupBoxHTML(r)}
    <h2>Documentos<span class="cnt">${D.length}</span></h2>
    <div class="list">${D.map(d=>rdDocCard(r,d)).join("")||`<div class="empty">Todavía no hay documentos. Toca <b>Agregar documento</b> y saca la foto de la factura o boleta.</div>`}</div>
    ${asi}
    <div class="btns">${r.estado!=="borrador"||esContab()?`<button class="btn" data-a="rdPdf" data-id="${esc(r.id)}" ${D.length?"":"disabled"}>Resumen PDF</button>`:""}<button class="btn" data-a="rdXlsx" data-id="${esc(r.id)}" ${D.length?"":"disabled"}>Excel de documentos</button></div>
    ${rdElimHTML(r)}
    <p class="note">En OneDrive: <b>Rendiciones / ${esc(r.periodo)} / ${esc(r.persona?r.persona.nombre:"")}</b> con las fotos y el resumen.</p>
  </main>${barra}`;
}
function bienesOpts(centro,sel){
  const kw=(CENTROS_DEF.find(x=>x[0]===centro)||[])[2]||"";const re=kw?new RegExp(kw):null;
  const L=maeTiene("bienes")?Object.entries(MAE.bienes).filter(([c])=>c!=="OTROS").sort((a,b)=>cmpEs(a[1],b[1])):[];
  const del=re?L.filter(([c,n])=>re.test(normTxt(n))):[],resto=L.filter(x=>!del.includes(x));
  const o=([c,n])=>`<option value="${esc(c)}" ${c===sel?"selected":""}>${esc(n)} (${esc(c)})</option>`;
  const extra=sel&&sel!=="OTROS"&&!L.some(([c])=>c===sel)?`<option value="${esc(sel)}" selected>${esc(sel)}</option>`:"";
  return `<option value="OTROS" ${!sel||sel==="OTROS"?"selected":""}>OTROS (sin bien específico)</option>${extra}${del.length?`<optgroup label="${esc(centroNombre(centro))}">${del.map(o).join("")}</optgroup>`:""}${resto.length?`<optgroup label="${del.length?"Otros predios":"Bienes de uso"}">${resto.map(o).join("")}</optgroup>`:""}`;
}
function renderRDD(){
  const r=rdv,d=rdd,editP=editaPersona(r),editC=puedeContab(r),ro=!(editP||editC),jef=puedeJefatura(r),P=problemasDoc2(r,d),probs=P.b,le=d.lectura||{};
  const cat=gastoDe(d),centro=centroDoc(r,d),im=imputar(r,d),base=imputar(r,d,true);
  const dis=ro?"disabled":"";
  const conf=disModoConf(r,d,editP,P);
  const fic=!editP&&DIS_EDK!==d.k; /* v179 (quien revisa): ficha en vez del formulario */
  const sugC=editP&&d.centroSug&&centro,sugG=editP&&(d.gastoIA||d.gastoHist)&&cat;
  const pideBU=(cat&&cat.bu)||/^4106/.test(im.cuenta),servs=distServicios(),pideDist=cat&&cat.dist&&(servs.length||d.dist);
  const verC=esContab()&&(r.estado==="revcont"||r.estado==="aprobada"||r.estado==="contabilizada"||(r.estado==="enviada"&&sinJefatura(r)))&&contPropiaOk(r);
  let contHTML="";
  if(verC){const A=rdAsiento(r);const mias=A.lineas.filter(l=>(l.lado==="D"||l.nc)&&l.docs.includes(d.k));const al=A.al.filter(a=>a.k===d.k);const aj=d.aj||{};
    const nm=(v,f)=>v?`<span class="hint">${esc(f(v)||"no está en el maestro")}</span>`:"";
    const una=editC&&!esNC(d)&&mias.length===1&&!d.dist,im1=una?mias[0]:null; /* v314 */
    const fi=(f,t,v,n)=>`<button type="button" class="rdok-r" data-a="rdPickAj" data-f="${f}"><span class="rdok-et">${t}</span><span class="rdok-v${v?"":" vacio"}">${v?`${esc(n||v)}<small class="rv-cod">${esc(v)}${aj[f]?" · cambiado":""}</small>`:"Sin dato"}</span>${ICO_CHEV}</button>`;
    contHTML=una?`<h2>Imputación contable</h2><section class="rdok rdfic rv-imp" aria-label="Imputación contable"><div class="rdok-l">${fi("cuenta","Cuenta",im1.cuenta,ctaNombre(im1.cuenta))}${fi("partida","Partida",im1.part,partNombre(im1.part))}${fi("producto","Producto",im1.prod,prodNombre(im1.prod))}${im1.ter||im1.terPend||aj.tercero||al.some(a=>/tercero|proveedor/i.test(a.m))?fi("tercero","Tercero",im1.ter||im1.terPend||aj.tercero,im1.ter?(orgPorRut(im1.ter)||[])[1]:"Por crear en Finnegans"):""}</div></section>${im1.docs.length>1?`<p class="note">Va en la misma línea que otros documentos del mismo tipo, centro y partida.</p>`:""}${al.length?rdAlertasHTML(al,{docs:{}}):""}${alertaOrgs(al)?`<div class="btns"><button class="btn" data-a="rdOrgsFinn" ${ORGS_TRAYENDO?"disabled":""}>${ORGS_TRAYENDO?"Consultando Finnegans…":"Buscar proveedores nuevos en Finnegans"}</button></div>`:""}${d.orig&&Object.keys(d.orig).length?`<p class="note">Cambiado por Contabilidad: ${Object.entries(d.orig).map(([k,v])=>`${esc(k)} (antes: ${esc(String(v||"vacío"))})`).join(" · ")}</p>`:""}`
      :`<h2>Imputación contable</h2>${mias.length?rdTablaAsiento(mias):`<div class="empty">Este documento todavía no genera línea en el asiento.</div>`}${mias.some(l=>l.docs.length>1)?`<p class="note">Este documento va consolidado con otros del mismo tipo, centro y partida.</p>`:""}${al.length?rdAlertasHTML(al,{docs:{}}):""}${editC&&alertaOrgs(al)?`<div class="btns"><button class="btn" data-a="rdOrgsFinn" ${ORGS_TRAYENDO?"disabled":""}>${ORGS_TRAYENDO?"Consultando Finnegans…":"Buscar proveedores nuevos en Finnegans"}</button></div>`:""}
      ${editC&&!esNC(d)?`<h2>Ajuste contable</h2><p class="note">Si no eliges nada, se usa lo que indica el tipo de gasto (${esc([base.cuenta,base.prod,base.part].filter(Boolean).join(" · ")||"sin imputación")}). Busca por nombre: lo que elijas reemplaza la imputación de este documento y la app guarda el código.</p>
      <div class="skf dupla">${[["cuenta",base.cuenta],["producto",base.prod],["partida",base.part],["tercero",base.ter]].map(([f,b])=>`<div class="f"><label>${esc(AJ_TIT[f])}</label>${ajBtn(f,aj[f]||"",`data-a="rdPickAj" data-f="${esc(f)}"`,b?`Según el tipo de gasto: ${nomAj(f,b)||b}`:"Según el tipo de gasto")}</div>`).join("")}</div>`:""}
      ${d.orig&&Object.keys(d.orig).length?`<p class="note">Cambiado por Contabilidad: ${Object.entries(d.orig).map(([k,v])=>`${esc(k)} (antes: ${esc(String(v||"vacío"))})`).join(" · ")}</p>`:""}`}
  return `<div class="top rddtop"><div class="in"><div class="bar" style="padding-bottom:10px"><button class="back" data-a="rdVolver">${esc(rdTituloCorto(r))}</button><div class="ttl">Documento</div>${estadoChip()}</div></div></div>
  <main class="wrap rddw${conf||fic?" conf":""}${fic?" fic":""}">
    ${rdNavHTML(r,d)}
    ${dupBandaHTML(r,d)}
    ${(()=>{const rev=rdRevisa(r);if(!editP&&!rev)return"";return rdcResumenHTML(rdcItems(r,d,P,{sinDup:true,cont:rev&&verC,sinPedido:rev,sinFalta:!(conf||fic)||conf==="leyendo"}),editP||editC,editP)})()}
    <div class="rdfoto" id="rdFotoBox">${d.foto?(fotoSrc(d.foto)?`<img src="${esc(fotoSrc(d.foto))}" alt="Documento" data-a="foto" data-ref="${esc(d.foto)}" data-k="${esc(d.k)}">`:`<div class="empty" data-rdfoto="${esc(d.foto)}" data-k="${esc(d.k)}">La foto se está cargando…</div>`) /* v258: se cambia por la foto al llegar */:`<div class="empty">Sin foto</div>`}
      ${rdPdfInfo(d)}${editP&&!esKm(d)?`<div class="btns" style="margin-top:8px">${ESCRITORIO()?`<label class="btn"><span class="icw" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-5 4 4 3-3 4 4"/></svg></span> ${d.foto?"Cambiar documento":"Subir documento"}<input class="vh" type="file" accept="image/*,application/pdf,.pdf" data-rdrefoto="1"></label>`:`<label class="btn"><span class="icw" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></span> ${d.foto?"Tomar otra foto":"Tomar foto"}<input class="vh" type="file" accept="image/*" capture="environment" data-rdrefoto="1"></label><label class="btn"><span class="icw" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-5 4 4 3-3 4 4"/></svg></span> Galería<input class="vh" type="file" accept="image/*" data-rdrefoto="1"></label><label class="btn"><span class="icw" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M9.5 13h5M9.5 16.5h5"/></svg></span> PDF<input class="vh" type="file" accept="application/pdf,.pdf" data-rdrefoto="1"></label>`}${d.foto&&navigator.onLine!==false?`<button class="btn" data-a="rdReleer" ${le.estado==="leyendo"?"disabled":""}>${le.estado==="leyendo"?"Leyendo…":"Volver a leer"}</button>`:""}</div>`:""}${!editP&&rdRevLee(r)&&d.foto&&navigator.onLine!==false?`<div class="btns" style="margin-top:8px"><button class="btn" data-a="rdReleer" ${le.estado==="leyendo"?"disabled":""}>${le.estado==="leyendo"?"Leyendo…":"Volver a leer"}</button></div>`:""}</div>
    ${conf?disConfHTML(r,d,P,conf):fic?disFichaHTML(r,d,P,editC):""}<div class="rdform"${conf||fic?" hidden":""}>
    ${le.estado==="leyendo"?`<div class="info">Leyendo el documento…</div>`:le.estado==="pendiente"?`<div class="info netbox">Sin señal: el documento se leerá automáticamente cuando vuelva la conexión. Mientras tanto puedes escribir los datos a mano.</div>`:le.estado==="error"?`<div class="info netbox"><b>La lectura automática no funcionó.</b> ${esc(le.msg||"")} Completa los datos a mano.</div>`:le.estado==="ok"&&editP?`<div class="info" style="border-left:5px solid ${le.confianza>=0.6?"var(--b-ink)":"var(--r-ink)"}"><b>Leída automáticamente</b>${le.confianza!=null?` · confianza ${Math.round(le.confianza*100)}%`:""}. ${le.problemas&&le.problemas.length?`La IA advierte: ${esc(le.problemas.join("; "))}. `:""}Revisa que los datos coincidan con el documento.</div>`:""}
    ${probs.length&&!ro&&!(editP&&(conf||fic)&&conf!=="leyendo"&&rdcItems(r,d,P).length)?`<div class="info netbox"><b>Para enviar falta:</b> <span class="hint">(toca cada aviso para ir al dato)</span><ul>${probs.map(liCampo).join("")}</ul></div>`:""}
    ${(PA=>PA.length&&!ro?`<div class="info" style="border-left:5px solid var(--r-ink)"><b>Para revisar</b> (no impide enviar):<ul>${PA.map(liCampo).join("")}</ul></div>`:"")(P.a.filter(m=>!esNoBolMsg(m)&&!esNumMsg(m)&&!esMonMsg(m)&&!esDupMsg(m)))}${P.a.length&&!ro?"":!probs.length&&editP?`<div class="info" style="border-left:5px solid var(--b-ink)">Documento completo.${(d.centroSug||d.gastoIA)?" El centro de costo y el tipo de gasto marcados como «Sugerido» los propuso la app: revisa que correspondan.":""}</div>`:""}
    <div class="enc">
      ${disTipoHTML(d,dis)}
      <div class="f"><label for="rdEm">Emisor (comercio o proveedor)</label><input id="rdEm" data-rdf="emisor" value="${esc(d.emisor||"")}" ${dis}></div>
      <div class="f"><label for="rdRut">RUT del emisor${(d.tipo==="factura"||d.tipo==="boleta_honorarios")?" *":""}</label><input id="rdRut" data-rdf="rut" value="${esc(d.rut||"")}" autocapitalize="characters" autocomplete="off" placeholder="76.123.456-7" ${dis}>${(()=>{if(!d.rut&&!d.emisor)return"";const o=d.rut&&rutValido(d.rut)?orgPorRut(d.rut):null,inv=d.rut&&!rutValido(d.rut)&&String(d.rut).replace(/[^0-9kK]/g,"").length>=8,porNom=!o?orgPorNombre(d.emisor):null;let h="";
        if(o&&esContab())h+=`<span class="hint">${esc(o[1])}</span>`;
        if(inv)h+=`<span class="hint" style="color:var(--m-ink)">El dígito verificador no calza: con esos números sería -${esc(rutDV(d.rut))}.</span>`;
        if(porNom&&normRut(porNom[0])!==normRut(d.rut))h+=`<span class="hint">En Finnegans, «${esc(porNom[1])}» tiene RUT ${esc(rutLimpio(porNom[0]))}.</span>`;
        if(!dis&&(inv||(porNom&&normRut(porNom[0])!==normRut(d.rut)))){h+=`<span class="btns" style="margin-top:4px">${porNom&&normRut(porNom[0])!==normRut(d.rut)?`<button type="button" class="btn" data-a="rdUsarRut" data-v="${esc(rutLimpio(porNom[0]))}">Usar el RUT de Finnegans</button>`:""}${inv&&!(porNom&&normRut(porNom[0])===normRut(rutConDV(d.rut)))?`<button type="button" class="btn" data-a="rdUsarRut" data-v="${esc(rutConDV(d.rut))}">Usar ${esc(rutConDV(d.rut))}</button>`:""}</span>`}
        else if(!o&&d.rut&&rutValido(d.rut)&&esContab()&&maeTiene("orgs"))h+=`<span class="hint">No está en organizaciones de Finnegans.</span>`;
        return h})()}</div>
      <div class="f"><label for="rdFol">N° de boleta / factura</label><input id="rdFol" data-rdf="folio" value="${esc(d.folio||"")}" inputmode="numeric" ${dis}></div>
      <div class="f"><label for="rdFe">Fecha</label><input id="rdFe" type="date" data-rdf="fecha" value="${esc(d.fecha||"")}" ${dis}></div>
      <div class="f"><label for="rdTot">Total ($)</label><input id="rdTot" data-rdf="total" inputmode="numeric" value="${d.total?esc(fmtN(num(d.total),0)):""}" ${dis}></div>
      ${esNC(d)?(y=>`<div class="f"><label>Rebaja a</label><button type="button" class="pkbtn" id="rdNc" data-a="rdNcRef" ${dis}>${y?`<span>${esc(y.emisor||"Sin emisor")}</span><small>${esc(ncRefTxt(y))}</small>`:`<span class="ph">Elegir la boleta o factura…</span>`}</button><span class="hint">La nota de crédito resta su total de ese documento. El centro de costo y el tipo de gasto son los de ese documento.</span></div>`)(ncRef(rdv,d)):""}
      ${d.tipo==="factura"||num(d.neto)||num(d.iva)?`<div class="f"><label for="rdNe">Neto ($)</label><input id="rdNe" data-rdf="neto" inputmode="numeric" value="${d.neto?esc(fmtN(num(d.neto),0)):""}" ${dis}></div>
      <div class="f"><label for="rdIva">IVA ($)</label><input id="rdIva" data-rdf="iva" inputmode="numeric" value="${d.iva?esc(fmtN(num(d.iva),0)):""}" ${dis}></div>`:""}
      <div class="f"><label>Centro de costo${sugC?` <span class="xp sug">Sugerido</span>`:""}</label><button type="button" class="pkbtn" id="rdCe" data-a="rdPick" data-f="centro" ${dis}>${centro?`<span>${esc(centroNombre(centro))}</span><small>${esc(centro)}</small>`:`<span class="ph">Elegir centro de costo…</span>`}</button>${sugC?`<span class="hint">Es tu centro habitual. Cámbialo si este gasto es de otro predio.</span>`:""}</div>
      <div class="f"><label>Tipo de gasto${sugG?` <span class="xp sug">Sugerido</span>`:""}</label><button type="button" class="pkbtn" id="rdGa" data-a="rdPick" data-f="gasto" ${dis}>${cat?`<span>${esc(cat.n)}</span><small>${esc(cat.g||"")}</small>`:`<span class="ph">Elegir tipo de gasto…</span>`}</button>${sugG?`<span class="hint">${d.gastoHist?"Es el que se usó antes con este comercio. Cámbialo si esta vez es otro gasto.":"Lo sugirió la IA según lo que dice el documento. Revisa que corresponda."}</span>`:""}</div>
      ${pideBU?`<div class="f"><label for="rdBu">Bien de uso (máquina o instalación)</label><select id="rdBu" data-rdf="bu" ${dis}>${bienesOpts(centro,d.bu||"")}</select></div>`:""}
      ${pideDist?`<div class="f"><label for="rdDi">Gasto compartido entre predios</label><select id="rdDi" data-rdf="dist" ${dis}><option value="">No: va al centro elegido</option>${servs.concat(d.dist&&!servs.includes(d.dist)?[d.dist]:[]).map(s=>`<option value="${esc(s)}" ${d.dist===s?"selected":""}>Repartir según la tabla de ${esc(s)}</option>`).join("")}</select></div>`:""}
      <div class="f"><label for="rdGl">Detalle del gasto${editP&&d.glosaTimbre&&d.glosa?` <span class="xp sug">Sugerido</span>`:""}</label><input id="rdGl" data-rdf="glosa" value="${esc(d.glosa||"")}" placeholder="${esc(colPh(r,d,(cat&&cat.ph)||"Qué se compró y para qué"))}" maxlength="120" ${dis}></div>
      ${esColacion(d)?colFormHTML(r,d):""}
    </div></div>
    ${(jef||editC)&&fic?"":(jef||editC)?`<h2>Revisión</h2><div class="seg" style="grid-template-columns:1fr 1fr"><button data-a="rdRev" data-v="ok" aria-pressed="${d.estadoRev==="ok"}">Revisado</button><button data-a="rdRev" data-v="obs" aria-pressed="${d.estadoRev==="obs"}">Pedir corrección</button></div>${d.estadoRev==="obs"?`<input class="obs" data-rdf="obsRev" value="${esc(d.obsRev||"")}" placeholder="Qué debe corregir la persona">`:""}`:""}
    ${contHTML}
    ${editP?`<div class="btns" style="margin-top:14px"><button class="btn" data-a="rdDelDoc" data-k="${esc(d.k)}" style="border-color:var(--m-ink);color:var(--m-ink)">Eliminar este documento</button></div>`:""}
  </main>${rdPieDoc(r,d)}`;
}
/* ---------- Selector con buscador para centro de costo y tipo de gasto ---------- */
/* palabras con que la gente busca cada tipo de gasto */
const KW_GASTO={peajes:"peaje autopista tag barcaza transbordador ruta",colacion:"almuerzo comida restaurante cena desayuno once",estacionamiento:"estacionamiento parking",kilometraje:"km kilometros auto propio",pasajes:"pasaje bus avion vuelo micro",alojamiento:"hotel hostal cabana hospedaje",
  combustible:"bencina petroleo diesel adblue blue max gasolina copec shell",mant_tractor:"tractor repuesto taller filtro",mant_moto:"moto",mant_vehiculo:"camioneta auto vehiculo neumatico taller mecanico revision tecnica",mant_maquina:"maquina carro mixer desenvolvedor coloso repuesto",
  mant_infra:"casa sala porton puerta techo pintura cerrajeria llave vidrio",mant_agua:"agua caneria estanque bomba manguera riego",ferreteria:"ferreteria herramienta tornillo clavo cable",sala:"sala ordena aserrin gomas pezoneras",gas_op:"gas ternerera sala",gas_casa:"gas balon casa",
  celebracion:"celebracion cumpleanos fiestas patrias convivencia regalo flores",ropa:"ropa botas epp guantes uniforme aseo",capacitacion:"curso capacitacion examen certificacion",cafeteria:"cafe te azucar galletas vasos",papeleria:"papel resma carpeta tinta archivador",oficina:"oficina enchufe linterna pilas alargador",
  comunicaciones:"internet tv telefono celular starlink entel movistar",electricidad:"luz electricidad saesa",software:"software licencia suscripcion chatgpt claude microsoft",canva:"canva diseno",notaria:"notaria notario legal",tramites:"tgr permiso circulacion multa tramite",estudios:"estudio universidad cuota"};
function opcionesPick(f){
  if(f==="centro")return centrosSel().map(x=>{const d=CENTROS_DEF.find(y=>y[0]===x.c);return{v:x.c,t:x.n,s:x.c,g:x.c===CENTRO_ADM?"Administración":"Campos",q:normTxt([x.n,x.c,d?d[2].replace(/\|/g," "):""].join(" "))}});
  const cat=gastoDe(rdd);
  return catalogo().filter(t=>t.activo!==false&&(!t.c||esContab()||(cat&&cat.id===t.id))).map(t=>({v:t.id,t:t.n,s:t.g||"",g:t.g||"Otros",q:normTxt([t.n,t.g,t.kw||KW_GASTO[t.id]||""].join(" "))}));
}
/* sugeridos: el centro habitual de la persona, lo que propuso la IA y lo que más ha usado antes */
function sugeridosPick(f){
  const r=rdv,d=rdd,out=[];const add=(v,why)=>{if(v&&!out.some(x=>x.v===v))out.push({v,why})};
  if(f==="centro"){const c=colabDe(r);if(c&&c.centro)add(c.centro,"Tu centro habitual")}
  else if(d.gasto&&d.gastoIA)add(d.gasto,"Sugerido por la IA según el documento");
  const misma=x=>x.persona&&r.persona&&(x.persona.id===r.persona.id||(!!x.persona.rut&&normRut(x.persona.rut)===normRut(r.persona.rut)));
  const cnt={};rendVals().filter(x=>!x.anulada&&misma(x)).forEach(x=>Object.values(x.docs||{}).forEach(y=>{if(y===d)return;const v=f==="centro"?centroDoc(x,y):(gastoDe(y)||{}).id;if(v)cnt[v]=(cnt[v]||0)+1}));
  Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,4).forEach(([v,n])=>add(v,`Usado antes (${n} ${n===1?"vez":"veces"})`));
  return out;
}
/* v203: palabras que no cuentan al buscar y sugerencia de la app para el tipo de gasto */
const PK_STOP=new Set(["de","del","la","las","el","los","para","por","con","en","un","una","unos","unas","y","a","al","que","se","mi","mis","su","sus","lo","le"]);
let IA_PK=null;const PK_IA_MIN=8; /* letras mínimas para pedir sugerencias */
/* v204: herramientas de Contabilidad (cuadrícula con ícono; antes una fila que se desplazaba hacia el lado) */
const RDCT_SVG=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const RDCT_XLS=RDCT_SVG('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M4 15h16M10 4v16"/>');
const RDCT=[["rdMae",RDCT_SVG('<path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z"/><path d="M5 16.5a3 3 0 0 1 3-3h11"/><path d="M9 8h6"/>'),"Maestros contables"],
  ["fdl",RDCT_SVG('<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18"/><path d="M16 14.5h2"/><path d="M6 6l9-3 1.5 3"/>'),"Fondos por rendir"],
  ["rdXlsxMes",RDCT_XLS,"Excel del mes"],["rdXlsxRango",RDCT_XLS,"Excel de rendiciones"]];
/* v306: Contabilidad. Tres pasos arriba (Por revisar, Por contabilizar, Por pagar) y abajo solo la lista del paso elegido, juntada por
   persona; lo que espera a otros y las herramientas, después; lo ya contabilizado, por mes, en su propia pantalla (rdhis). */
const RC_AB=new Set(); /* lo que está desplegado: se conserva al actualizar la pantalla */
const rcIni=n=>{const p=String(n||"").trim().split(/\s+/).filter(Boolean);return((p[0]||"?")[0]+(p[1]?p[1][0]:"")).toUpperCase()};
const rcNom=r=>String(r.persona&&r.persona.nombre||"").replace(/\s+/g," ").trim()||"Sin nombre";
const rcKey=r=>normRut(r.persona&&r.persona.rut)||rcNom(r).toLowerCase();
const rcAv=n=>`<span class="rf-i rcav" aria-hidden="true">${esc(rcIni(n))}</span>`;
const rcEspera=(h,tarde)=>h?` · <span class="${tarde?"rctar":""}">${esc(h)}</span>`:"";
/* qué le falta a una rendición: rojo lo que hay que corregir, ámbar lo que se puede seguir, verde la que está lista */
function rcEst(r){
  if(r.estado==="enviada"&&sinJefatura(r))return["Sin jefatura","mal"];
  if(r.estado!=="revcont"&&r.estado!=="aprobada")return null;
  const A=rdAsiento(r);
  return A.bloq?[`${new Set(A.al.filter(a=>a.n==="b"&&a.k).map(a=>a.k)).size||A.bloq} por corregir`,"mal"]:A.pend?[`${A.pend} por crear`,"av"]:r.estado==="aprobada"&&r.exportada?["Exportada","info"]:A.al.length?[`${A.al.length} por revisar`,"av"]:["Lista","ok"]}
const rcChev=ab=>`<span class="rcch${ab?" ab":""}" aria-hidden="true">${ICO.arrow}</span>`;
function rcFila(r,o={}){const n=docsDe(r).length,e=o.est!==undefined?o.est:rcEst(r),nro=o.corta?"":(r.n||1)>1||o.dentro?`N°${r.n||1}`:"",dias=o.dias||haceDias(rdDesde2(r)),tarde=rdDiasEspera(r)>=3,
    mes=r.periodo===periodoActual()?"":rdTituloCorto(Object.assign({},r,{n:1})); /* el mes, solo si no es el actual */
  const t=o.dentro?rdQue(r):rcNom(r),D=docsDe(r),s=[o.pre||"",o.corta||o.dentro&&o.mismoMes?"":mes,nro,o.corta?"":o.dentro&&n===1&&D[0].fecha?fdF(D[0].fecha):n===1?"1 doc.":`${n} docs`].filter(Boolean).join(" · ")+(D.some(d=>d.moneda&&+d.montoMoneda>0)?" · US$":"");
  return `<button type="button" class="rf${o.dentro?" rcin":""}" data-a="rdAbrir" data-id="${esc(r.id)}">${o.dentro?"":rcAv(rcNom(r))}<span class="rf-x"><span class="rf-l"><b class="rf-t">${esc(t)}</b><b class="rf-v">${o.v||fmtP(totalRend(r))}</b></span><span class="rf-l"><span class="rf-s">${esc(s)}${o.sinEspera?"":rcEspera(dias,tarde)}${esc(rfSubir(r))}</span>${e&&(e[1]!=="ok"||o.est!==undefined)?dsEstado(e[0],e[1]):""}</span></span>${ICO.arrow}</button>`}
/* las de una misma persona, juntas: 18 boletas sueltas de una persona son una fila */
function rcGrupos(L,pre,o={}){const G=new Map();L.forEach(r=>{const k=rcKey(r);if(!G.has(k))G.set(k,[]);G.get(k).push(r)});
  return [...G].map(([k,R])=>{if(R.length<3)return R.map(r=>rcFila(r,o)).join("");
    const id=pre+k,ab=RC_AB.has(id),E=R.map(rcEst),m=E.filter(e=>e&&e[1]==="mal").length,a=E.filter(e=>e&&e[1]==="av").length,est=m?[`${m} por corregir`,"mal"]:a?[`${a} con avisos`,"av"]:null; /* v314: sin etiqueta, se pueden aprobar */
    const viejo=R.reduce((x,r)=>rdDiasEspera(r)>rdDiasEspera(x)?r:x,R[0]),mm=new Set(R.map(r=>r.periodo)).size===1;
    return `<button type="button" class="rf" data-a="rdRcAb" data-k="${esc(id)}" aria-expanded="${ab}">${rcAv(rcNom(R[0]))}<span class="rf-x"><span class="rf-l"><b class="rf-t">${esc(rcNom(R[0]))}</b><b class="rf-v">${fmtP(R.reduce((s,r)=>s+totalRend(r),0))}</b></span><span class="rf-l"><span class="rf-s">${R.length} rendiciones${mm&&R[0].periodo!==periodoActual()?` · ${esc(rdTituloCorto(Object.assign({},R[0],{n:1})))}`:""}${rcEspera(haceDias(rdDesde2(viejo)),rdDiasEspera(viejo)>=3)}</span>${est?dsEstado(est[0],est[1]):""}</span></span>${rcChev(ab)}</button>${ab?`<div class="rcsub">${R.map(r=>rcFila(r,Object.assign({},o,{dentro:1,mismoMes:mm}))).join("")}</div>`:""}`}).join("")}
const rcFondo=(f,s,v,est,tarde)=>`<button type="button" class="rf" data-a="rdAbrir" data-id="${esc(f.id)}"><span class="rf-i rev" aria-hidden="true">${SF_ICO}</span><span class="rf-x"><span class="rf-l"><b class="rf-t">${esc((f.persona&&f.persona.nombre)||"")}</b><b class="rf-v">${v}</b></span><span class="rf-l"><span class="rf-s">Fondo · ${esc(sfMotivo(f))}${s?` · ${esc(s)}`:""}</span>${est?dsEstado(est[0],est[1]):""}</span></span>${ICO.arrow}</button>`;
/* una fila que se despliega (avisos de arriba, «Esperan a otros» y «Revisión de datos») */
const rcDesp=(k,cls,ico,t,s,est,cont)=>{const ab=RC_AB.has(k);return `<button type="button" class="rf" data-a="rdRcAb" data-k="${k}" aria-expanded="${ab}"><span class="rf-i ${cls}" aria-hidden="true">${ico}</span><span class="rf-x"><b class="rf-t">${esc(t)}</b>${s?`<span class="rf-s">${esc(s)}</span>`:""}</span>${est?dsEstado(est[0],est[1]):""}${rcChev(ab)}</button>${ab?`<div class="rcsub">${cont()}</div>`:""}`};
const rcTool=(a,ico,t,s,x="",est)=>`<button type="button" class="rf" data-a="${a}"${x}><span class="rf-i" aria-hidden="true">${ico}</span><span class="rf-x"><b class="rf-t">${esc(t)}</b>${s?`<span class="rf-s">${esc(s)}</span>`:""}</span>${est?dsEstado(est[0],est[1]):""}${ICO.arrow}</button>`;
/* v307: una fila que informa y no se abre */
const rcNada=(ico,t,s)=>`<div class="rf rcnada"><span class="rf-i" aria-hidden="true">${ico}</span><span class="rf-x"><b class="rf-t">${esc(t)}</b><span class="rf-s">${esc(s)}</span></span></div>`;
const RC_AVI=RDCT_SVG('<path d="M12 4l9 15.5H3z"/><path d="M12 10v4.5"/><path d="M12 17.2v.1"/>'),RC_REL=RDCT_SVG('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),RC_VUE=RDCT_SVG('<path d="M9 7L4.5 11.5 9 16"/><path d="M5 11.5h9a5 5 0 0 1 0 10h-2"/>'),RC_DAT=RDCT_SVG('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/><path d="M8.3 11.2l1.9 1.9 3.4-3.7"/>');
/* lo que hay en cada paso, en el orden en que llegó (lo que más espera, primero) */
function rcDatos(todas){const llego=(a,b)=>String(rdDesde2(a)||"").localeCompare(String(rdDesde2(b)||""))||cmpEs(rcNom(a),rcNom(b))||(a.n||1)-(b.n||1),de=e=>todas.filter(r=>r.estado===e).sort(llego),env=de("enviada"),F=sfTodos();
  const rv=de("revcont"),otra=r=>!puedeContab(r);
  return{rev:rv.filter(r=>!otra(r)),revO:rv.filter(otra),sinJ:env.filter(sinJefatura),enJ:env.filter(r=>!sinJefatura(r)),apr:de("aprobada"),obs:de("observada").filter(r=>r.enviada),
    fJ:F.filter(f=>f.estado==="enviada"),fC:F.filter(sfPuedeContab),fP:F.filter(sfPorPagar),fS:F.filter(f=>sfPagado(f)&&!sfCerrado(f)),SP:rdSinPago(todas)}}
/* rev es lo que puede revisar quien mira; revO, lo suyo o lo que aprobó como jefatura: lo revisa otra persona de Contabilidad */
const rcNRev=D=>D.rev.length+D.sinJ.length,rcNApr=D=>D.apr.length+D.fC.length;
function rdContHTML(todas){
  rdOrgsAuto();if(todas.some(r=>r.estado==="contabilizada"))fdAutoT();
  const D=rcDatos(todas),SP=D.SP,nR=rcNRev(D),nA=rcNApr(D),nP=SP.L.length+D.fP.length;if(D.fP.length)setTimeout(()=>sfPagosAuto(),0);
  const F=["rev","apr","pago"].includes(rdContF)?rdContF:nR?"rev":nA?"apr":nP?"pago":"rev";
  const paso=(k,n,t)=>`<button type="button" class="rcp${n===0?" cero":""}" data-a="rdRcPaso" data-f="${k}" aria-pressed="${F===k}"><b>${n==null?"…":n}</b><span>${t}</span></button>`;
  const per=L=>new Set(L.map(rcKey)).size,suma=L=>L.reduce((s,r)=>s+totalRend(r),0),lista=h=>h?`<div class="rflista">${h}</div>`:"";
  /* lo que falta crear en Finnegans, de las que están en curso */
  const PCm={};[...D.enJ,...D.sinJ,...D.rev,...D.revO,...D.apr].forEach(r=>rdAsiento(r).al.filter(a=>a.n==="p").forEach(a=>{const k=normRut(a.rut),x=PCm[k]=PCm[k]||{rut:a.rut,nombre:a.nombre,tipo:a.tipo,quien:new Set()};x.quien.add(rcNom(r))}));
  const PC=Object.values(PCm).sort((a,b)=>cmpEs(a.nombre,b.nombre));
  const avisos=`${!MAE?`<div class="info netbox"><b>Faltan los maestros contables.</b> Cárgalos en «Maestros contables» para validar cuentas, productos y proveedores, y para que cada persona tenga su jefatura.</div>`:""}${F!=="pago"&&(PC.length||(D.sinJ.length&&F==="rev"))?`<div class="rflista rcavi">${D.sinJ.length&&F==="rev"?rcDesp("avi-j","obs",RC_AVI,`${D.sinJ.length} sin jefatura asignada`,"Esperan hasta que se les asigne una",null,()=>`<p class="note">Quien rinde no tiene jefatura en la lista de colaboradores. Asígnala en <button class="lnk" data-a="rdCol">Colaboradores y aprobadores</button>: la rendición pasa sola a esa jefatura, con su aviso. Si no tiene jefatura (por ejemplo, gerencia), elige «Sin jefatura».</p>`):""}${PC.length?rcDesp("avi-c","obs",RC_AVI,`${PC.length} por crear en Finnegans`,"Su asiento espera hasta crearlos",null,()=>`<ul class="rcul">${PC.map(x=>`<li><b>${esc(x.nombre)}</b><span>RUT ${esc(x.rut)} · ${esc(x.tipo)} · rendición de ${esc([...x.quien].filter(Boolean).join(", "))}</span></li>`).join("")}</ul><div class="btns"><button class="btn" data-a="rdOrgsFinn" ${ORGS_TRAYENDO?"disabled":""}>${ORGS_TRAYENDO?"Consultando Finnegans…":"Ya los creé: revisar en Finnegans"}</button></div>`):""}</div>`:""}`;
  let cuerpo="";
  if(F==="rev"){const L=[...D.sinJ,...D.rev],v=L[0]?L.reduce((x,r)=>rdDiasEspera(r)>rdDiasEspera(x)?r:x,L[0]):null;
    cuerpo=`${L.length?`<p class="rclead"><b>${fmtP(suma(L))}</b> de ${per(L)} ${per(L)===1?"persona":"personas"}${v&&rdDiasEspera(v)?` · desde ${esc(haceDias(rdDesde2(v)))}`:""}</p>`:""}${avisos}${lista(rcGrupos(L,"rev-"))||`<div class="empty">Nada por revisar. Aquí llegan las rendiciones que aprueba cada jefatura.</div>`}`}
  else if(F==="apr"){const listas=D.apr.filter(r=>!r.exportada&&!rdAsiento(r).bloq),esperan=listas.filter(r=>rdAsiento(r).pend),nExp=D.apr.filter(r=>r.exportada).length;
    cuerpo=`${D.apr.length||D.fC.length?`<p class="rclead"><b>${fmtP(suma(D.apr)+D.fC.reduce((s,f)=>s+sfMonto(f),0))}</b> · ábrelas para contabilizarlas en FinnegansGO, o descarga el Excel</p>`:""}${avisos}
    ${D.apr.length?`<div class="btns"><button class="btn pri" data-a="rdImpTodas" ${listas.length?"":"disabled"} style="flex:1">Excel para FinnegansGO (${listas.length} ${listas.length===1?"asiento":"asientos"})</button></div>${nExp||esperan.length?`<p class="note">${[nExp?`${nExp} ya ${nExp===1?"exportada, no entra":"exportadas, no entran"} (para descargar una de nuevo, ábrela)`:"",esperan.length?`${esperan.length} ${esperan.length===1?"espera":"esperan"} un proveedor: se revisa en Finnegans al descargar`:""].filter(Boolean).join(" · ")}.</p>`:""}`:""}
    ${lista(D.fC.map(f=>rcFondo(f,"",fmtP(sfMonto(f)),["Elegir partida","av"])).join("")+rcGrupos(D.apr,"apr-"))||`<div class="empty">Nada por contabilizar. Aquí quedan las que apruebas y todavía no tienen asiento.</div>`}${nExp?`<div class="btns"><button class="btn" data-a="rdContabTodas">Marcar las exportadas como contabilizadas</button></div>`:""}`}
  else cuerpo=`${!SP.listo?`<div class="empty">${SP.err?`${esc(SP.err)} <button class="lnk" data-a="rdPagosReint">Reintentar</button>`:"Revisando pagos en Finnegans…"}</div>`:`${nP?`<p class="rclead"><b>${fmtP(SP.total+D.fP.reduce((s,f)=>s+sfMonto(f),0))}</b> ya contabilizados, sin orden de pago en Finnegans</p>`:""}
    ${SP.L.length||SP.sd.length?`<div class="btns"><button class="btn pri" data-a="rdPagosXlsx" style="flex:1">Excel de pagos pendientes</button></div>`:""}`}${D.fP.length?`<p class="note">Los fondos se pagan en la nómina: la app ve la orden de pago en Finnegans y los marca pagados sola.</p>`:""}
    ${lista(D.fP.map(f=>rcFondo(f,"",fmtP(sfMonto(f)))).join("")+(SP.listo?SP.L.map(x=>rcFila(x.r,{est:null,corta:1,v:fmtP(x.g.falta||0),dias:haceDias(x.r.contab&&x.r.contab.fecha),pre:x.r.contab&&x.r.contab.asiento||""})).join(""):""))||(SP.listo?`<div class="empty">Todo tiene su pago registrado.</div>`:"")}
    ${SP.listo&&SP.sd.length?lista(rcDesp("sd","",RC_DAT,`${SP.sd.length} sin dato en Finnegans`,"No se encontró su asiento: revísalas a mano",null,()=>SP.sd.map(r=>rcFila(r,{dentro:0,est:null,sinEspera:1})).join(""))):""}`;
  /* esperan a otros */
  const nE=D.enJ.length+D.fJ.length,otros=lista(`${nE?rcDesp("o-jef","rev",RC_REL,"En jefatura",`${nE} por ${fmtP(suma(D.enJ)+D.fJ.reduce((s,f)=>s+sfMonto(f),0))}`,null,()=>D.fJ.map(f=>rcFondo(f,`espera a ${(f.jefatura&&f.jefatura.nombre)||"la jefatura"}`,fmtP(sfMonto(f)))).join("")+D.enJ.map(r=>rcFila(r,{est:null,pre:`Espera a ${(r.jefatura&&r.jefatura.nombre)||rdJefNombre(r)||"la jefatura"}`,dias:haceDias(r.enviada)})).join("")+`<p class="note">Si la jefatura no responde a un fondo, ábrelo y recházalo con el motivo.</p>`):rcNada(RC_REL,"En jefatura","Ninguna por ahora")}${D.revO.length?rcDesp("o-rev","rev",RC_DAT,"Las revisa otra persona",`${D.revO.length} por ${fmtP(suma(D.revO))} · ${D.revO.every(esPropia)?"son tuyas":"tuyas o aprobadas por ti"}`,null,()=>D.revO.map(r=>rcFila(r)).join("")):""}${D.obs.length?rcDesp("o-dev","bor",RC_VUE,D.obs.length===1?"Devuelta para corregir":"Devueltas para corregir",`${D.obs.length} por ${fmtP(suma(D.obs))}`,null,()=>D.obs.map(r=>rcFila(r,{est:null})).join("")):""}${D.fS.length?rcDesp("o-fon","",SF_ICO,"Fondos pagados, por rendir",`${D.fS.length} con ${fmtP(D.fS.reduce((s,f)=>s+Math.max(0,sfQueda(f)),0))} sin rendir`,null,()=>D.fS.map(f=>rcFondo(f,`de ${fmtP(sfMonto(f))}`,fmtP(Math.max(0,sfQueda(f))))).join("")):""}`);
  const RV=rdRevisionDatos(),nb=RV.filter(x=>x.n==="b").length,ico=a=>(RDCT.find(x=>x[0]===a)||[])[1]||"";
  const tools=lista(rcTool("rdHis",RD_ICO_HIST,"Contabilizadas","Por mes, con su asiento y su pago")+rcTool("fdl",ico("fdl"),"Fondos por rendir","Saldo de cada persona en Finnegans")+rcTool("rdXlsxMes",ico("rdXlsxMes"),"Excel del mes",periodoTxt(periodoActual()),` data-p="${periodoActual()}"`)+rcTool("rdXlsxRango",ico("rdXlsxRango"),"Excel de rendiciones","Entre las fechas que elijas")+rcTool("rdMae",ico("rdMae"),"Maestros contables","Cuentas, proveedores y colaboradores")+rcDesp("rvd","",RC_DAT,"Revisión de datos",nb?"Listas y catálogo":RV.length?`Sin errores · ${RV.length} ${RV.length===1?"aviso":"avisos"}`:"Sin problemas",nb?[`${nb} por corregir`,"mal"]:null,()=>rdRevisionHTML(RV)));
  return `<div class="rcg"><div class="rcq"><div class="rcps" role="group" aria-label="Por hacer en Contabilidad">${paso("rev",nR,"Por revisar")}${paso("apr",nA,"Por contabilizar")}${paso("pago",SP.listo?nP:null,"Por pagar")}</div>${cuerpo}</div>
    <div class="rcl">${otros?`<h2>Esperan a otros</h2>${otros}`:""}<h2>Consultas y Excel</h2>${tools}</div></div>`}
/* contabilizadas, por el mes en que se contabilizaron, y las anuladas */
function renderRDHis(){const C=rendVals().filter(r=>r.estado==="contabilizada"&&!r.anulada),G={},f=r=>String(r.contab&&r.contab.fecha||"").slice(0,10);
  C.forEach(r=>{const k=f(r).slice(0,7)||"sin";(G[k]=G[k]||[]).push(r)});
  const K=Object.keys(G).sort().reverse(),A=rendVals().filter(r=>r&&r.anulada&&docsDe(r).length).sort((a,b)=>String(b.anulada.fecha||"").localeCompare(String(a.anulada.fecha||"")));
  const est=r=>{const g=fdPago(r);return rdFaltaPago(r)?["Falta el pago","av"]:g&&g.e==="ok"?["Pago registrado","ok"]:g&&g.e?["Del fondo","info"]:null};
  const fila=r=>rcFila(r,{est:est(r),corta:1,pre:r.contab&&r.contab.asiento||"Sin N° de asiento",dias:f(r)?fdF(f(r)):""}).replace("rctar","");
  const mes=(k,t,L,v,filas)=>{const id="his-"+k,ab=RC_AB.has(id);return `<div class="rcmes"><button type="button" class="rcmesb" data-a="rdRcAb" data-k="${id}" aria-expanded="${ab}"><b>${esc(t)}</b><span>${L.length} · ${v}</span>${rcChev(ab)}</button>${ab?`<div class="rflista">${filas()}</div>`:""}</div>`};
  if(!RC_AB.has("his")){RC_AB.add("his");if(K[0])RC_AB.add("his-"+K[0])}
  return band("Contabilizadas","fdVolver","Rendiciones")+`<main class="wrap"><div class="pendslot">${slotHTML()}</div><h1>Contabilizadas</h1><p class="lead">Por el mes en que se contabilizaron.</p>
    ${K.map(k=>{const L=G[k].sort((a,b)=>f(b).localeCompare(f(a))||cmpEs(rcNom(a),rcNom(b)));return mes(k,k==="sin"?"Sin fecha":periodoTxt(k),L,fmtP(L.reduce((s,r)=>s+totalRend(r),0)),()=>L.map(fila).join(""))}).join("")||`<div class="empty">Todavía no hay rendiciones contabilizadas.</div>`}
    ${A.length?mes("anu","Anuladas y eliminadas",A,"ábrelas para ver el motivo o restaurarlas",()=>A.slice(0,60).map(r=>rcFila(r,{est:[r.anulada.eliminada?"Eliminada":"Anulada",""],dias:fmtD(r.anulada.fecha)}).replace("rctar","")).join("")):""}</main>`}
/* después de contabilizar una, la siguiente sin volver a la lista: primero las que faltan contabilizar y después las que faltan revisar;
   en cada paso, primero las de la misma persona. Solo si se abrió desde Contabilidad y se contabilizó ahora (RC_COLA) */
let RC_COLA="";
const rcSig=r=>{const D=rcDatos(rendVals().filter(x=>!x.anulada)),k=rcKey(r),apr=D.apr.filter(x=>x.id!==r.id),L=apr.length?apr:D.rev;return{n:L.length,paso:apr.length?"por contabilizar":"por revisar",r:L.find(x=>rcKey(x)===k)||L[0]||null}};
function rcSigBar(r){if(!RC_COLA||RC_COLA!==r.id||r.estado!=="contabilizada"||!esContab())return"";const S=rcSig(r);if(!S.r)return"";
  return accBar("rdbar",accRes(`${S.n===1?"Queda 1":`Quedan ${S.n}`} ${S.paso}`,`Sigue ${esc(rcNom(S.r))}${(S.r.n||1)>1?` · N°${S.r.n}`:""}`),`<button class="btn pri" data-a="rdAbrir" data-id="${esc(S.r.id)}">Siguiente</button>`)}
function rdPick(f){IA_PK=null;
  const ops=opcionesPick(f),sug=sugeridosPick(f).filter(x=>ops.some(o=>o.v===x.v)),actual=f==="centro"?centroDoc(rdv,rdd):(gastoDe(rdd)||{}).id,tit=f==="centro"?"Centro de costo":"Tipo de gasto";
  const m=document.createElement("div");m.className="modal";
  m.innerHTML=`<div class="sheet pksheet" role="dialog" aria-modal="true" aria-label="${esc(tit)}"><h3>${tit}</h3><input class="pksearch" type="search" placeholder="${f==="centro"?"Buscar predio o código":"¿Qué compraste? Ej.: herramientas para la sala de ordeña"}" autocomplete="off" aria-label="${f==="centro"?"Buscar":"Qué compraste"}"><div class="pklist"></div><div class="btns"><button class="btn" data-m="no">Cerrar</button></div></div>`;
  document.body.appendChild(m);document.body.style.overflow="hidden";
  const lista=m.querySelector(".pklist"),inp=m.querySelector(".pksearch");
  const item=(o,why)=>`<button class="pkit${o.v===actual?" on":""}" data-v="${esc(o.v)}"><span class="pkt">${esc(o.t)}${o.v===actual?" ✓":""}</span><span class="pks">${esc(why||o.s)}</span></button>`;
  const pintar=()=>{const q=normTxt(inp.value);let h="";
    if(!q){if(sug.length)h+=`<div class="pkg">Sugeridos</div>`+sug.map(x=>item(ops.find(o=>o.v===x.v),x.why)).join("");
      [...new Set(ops.map(o=>o.g))].forEach(g=>{h+=`<div class="pkg">${esc(g)}</div>`+ops.filter(o=>o.g===g).map(o=>item(o)).join("")})}
    else{const ws=q.split(" ").filter(w=>w&&!PK_STOP.has(w.toLowerCase())); /* normTxt deja todo en mayúsculas */ /* v203: cuenta las palabras que calzan (o su raíz), no exige todas */
      const raiz=w=>w.length>4?w.replace(/(es|s)$/i,""):w; /* herramientas → herramienta */
      const sc=o=>ws.reduce((n,w)=>n+(o.q.includes(w)||o.q.includes(raiz(w))?2:w.length>=5&&o.q.includes(w.slice(0,Math.max(4,w.length-3)))?1:0),0);
      const L0=ops.map(o=>[o,sc(o)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]),top=L0.length?L0[0][1]:0;
      const L=L0.filter(x=>x[1]>=Math.max(1,top/2)).slice(0,6); /* solo los más parecidos */
      const ia=f!=="gasto"?"":IA_PK&&IA_PK.texto===inp.value.trim()?(IA_PK.cargando?`<div class="pkia"><span class="spin" aria-hidden="true"></span> Buscando sugerencias…</div>`:IA_PK.error?`<div class="pkia">${esc(IA_PK.error)}</div>`
          :IA_PK.opciones.length?(()=>{const its=IA_PK.opciones.map(x=>{const o=ops.find(y=>y.v===x.tipo);return o?item(o,x.razon).replace('class="pkit','data-ia="1" class="pkit'):""}).filter(Boolean);
            const cen=IA_PK.centro?`<p class="pkiac">Centro de costo: <b>${esc(centroNombre(IA_PK.centro))}</b> (se pone al elegir)</p>`:"";
            return IA_PK.segura?`<div class="pkg">Lo más probable</div>${its[0].replace('class="pkit','class="pkit pktop')}${cen}${its.length>1?`<div class="pkg">Otras opciones</div>${its.slice(1).join("")}`:""}`:`<div class="pkg">Sugerencias de la app</div>${its.join("")}${cen}`})()
          :`<div class="pkia">La app no encontró un tipo de gasto claro. Elige de la lista.</div>`)
        :q.length>=PK_IA_MIN&&navigator.onLine===false?`<div class="pkia">Sin señal: elige de la lista.</div>`:"";
      h=ia+(L.length?(ia?`<div class="pkg">Parecidos</div>`:"")+L.map(([o])=>item(o)).join(""):`<div class="empty">Sin resultados. Prueba con otra palabra${f==="gasto"?" o elige «Otro»":""}.</div>`)}
    lista.innerHTML=h};
  pintar();inp.addEventListener("input",pintar);
  const cerrar=()=>{m.remove();document.body.style.overflow=""};
  /* v203: al dejar de escribir un segundo, con señal, la app sugiere sola (sin botón) */
  let tIA=null;const pedirIA=async()=>{const texto=inp.value.trim();if(f!=="gasto"||texto.length<PK_IA_MIN||navigator.onLine===false||!document.body.contains(m)||(IA_PK&&IA_PK.texto===texto))return;
      IA_PK={texto,cargando:true};pintar();
      try{const r=await srvFetch("/gasto",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({texto,tipos:ops.map(o=>({id:o.v,n:o.t,g:o.g})),centros:centrosSel().map(x=>({c:x.c,n:x.n}))})});
        const j=await r.json().catch(()=>({}));if(IA_PK.texto!==texto)return;IA_PK=r.ok?{texto,opciones:Array.isArray(j.opciones)?j.opciones:[],segura:j.segura===true,centro:j.centro||""}:{texto,error:j.error||"No se pudo sugerir. Elige de la lista."}}
      catch(x){IA_PK={texto,error:"No se pudo sugerir (¿sin señal?). Elige de la lista."}}
      if(document.body.contains(m))pintar()};
  if(f==="gasto")inp.addEventListener("input",()=>{clearTimeout(tIA);tIA=setTimeout(pedirIA,1000)});
  m.addEventListener("click",async e=>{e.stopPropagation();
    const b=e.target.closest(".pkit");if(b){const ia=b.dataset.ia&&IA_PK,txt=inp.value.trim();cerrar();
      if(f==="gasto"&&txt&&rdd&&!String(rdd.glosa||"").trim())rdd.glosa=txt.slice(0,120); /* v203: lo escrito queda como detalle */
      if(ia&&IA_PK.centro&&rdd&&!rdRO(rdv)&&centroDoc(rdv,rdd)!==IA_PK.centro){rdd.centro=IA_PK.centro;delete rdd.predio;delete rdd.centroSug}
      IA_PK=null;rdSetCampo(f,b.dataset.v);return}
    if((e.target.dataset&&e.target.dataset.m==="no")||e.target===m){IA_PK=null;clearTimeout(tIA);cerrar()}});
  if(!matchMedia("(pointer:coarse)").matches)setTimeout(()=>inp.focus(),30);
}
function rdSetCampo(f,v){
  if(!rdv||!rdd||rdRO(rdv))return;const contab=puedeContab(rdv);const antes=f==="centro"?centroDoc(rdv,rdd):rdd[f];
  rdd[f]=v;if(f==="centro"){delete rdd.predio;delete rdd.centroSug}
  if(f==="gasto"){delete rdd.gastoIA;delete rdd.gastoHist;const c=gastoDe(rdd);if(!c||!c.dist)delete rdd.dist;if((rdd.tipo==="vale"||rdd.tipo==="otro")&&esGastoPeaje(rdd))rdd.tipo="peaje"}
  if(contab&&String(antes||"")!==String(v||"")){rdd.orig=rdd.orig||{};if(!(f in rdd.orig))rdd.orig[f]=antes||""}
  rdd.revisadoManual=true;rdTouch();render();
}
/* cada aviso del documento lleva al campo que hay que completar */
function campoDeMsg(m){const t=String(m).toLowerCase();
  if(/tipo de documento/.test(t))return"rdTd";
  if(/duplicado/.test(t))return"rdFol";if(/\brut\b/.test(t))return"rdRut";if(/nota de crédito|notas de crédito/.test(t))return"rdNc"; /* v230 */
  if(/foto|lectura|leído|leer/.test(t))return"rdFotoBox";if(/neto/.test(t))return"rdNe";if(/total/.test(t))return"rdTot";if(/fecha/.test(t))return"rdFe";if(/centro de costo/.test(t))return"rdCe";if(/tipo de gasto/.test(t))return"rdGa";
  if(/duplicado|número de boleta/.test(t))return"rdFol";if(/emisor/.test(t))return"rdEm";if(/detalle/.test(t))return"rdGl";return""}
const liCampo=p=>{const c=campoDeMsg(p);return `<li>${c?`<span role="button" tabindex="0" class="lnkcampo" data-a="rdIrCampo" data-c="${esc(c)}">${esc(p)}</span>`:esc(p)}</li>`};
function rdIrCampo(c){const el=document.getElementById(c);if(!el)return;el.scrollIntoView({behavior:"smooth",block:"center"});
  const caja=el.closest(".f")||el;caja.classList.remove("flash");void caja.offsetWidth;caja.classList.add("flash");setTimeout(()=>caja.classList.remove("flash"),1800);
  setTimeout(()=>{if(el.disabled)return;if(el.dataset&&el.dataset.a==="rdPick")rdPick(el.dataset.f);else if(/INPUT|SELECT|TEXTAREA/.test(el.tagName))el.focus({preventScroll:true})},450)}
function rdRefreshDoc(k){if(view!=="rdv"||!rdv)return;const d=rdv.docs[k];const el=document.querySelector(`.rdd[data-k="${CSS.escape(k)}"]`);if(el&&d)el.outerHTML=rdDocCard(rdv,d)}

/* ---------- Maestros contables: pantalla, lectura de los Excel y plantillas ---------- */
const MAE_TIPOS=[["colab","Colaboradores y aprobadores","Colaboradores_y_Aprobaciones.xlsx: hojas Colaboradores, Aprobadores y Distribuciones."],["cuentas","Plan de cuentas","Manual_de_Cuenta.xlsx"],["productos","Productos","Productos.xlsx (exportado de Finnegans)"],["centros","Centros de costo","Importacion_de_BSCentroCosto.xlsx"],["bienes","Bienes de uso","Importacion_de_BSBienDeUso.xlsx"],["orgs","Organizaciones (proveedores y personas)","Se traen directo de Finnegans con el botón de arriba (o desde Importacion_de_BSOrganizacion.xlsx)."],["partidas","Partidas financieras","Dimensiones.xlsx"],["tipos","Catálogo de tipos de gasto (opcional)","Catalogo_Tipos_de_Gasto.xlsx; si no se carga, se usa el catálogo de la app."]];
function rdMaeRevision(){
  const o=[];if(!MAE)return o;
  catalogo().filter(t=>t.activo!==false).forEach(t=>{[t.cp,t.ca].filter(Boolean).forEach(c=>{if(maeTiene("cuentas")&&!MAE.cuentas[c])o.push(`Tipo «${t.n}»: la cuenta ${c} no está en el plan de cuentas.`)});[t.pp,t.pa].filter(Boolean).forEach(p=>{if(maeTiene("productos")&&!MAE.productos[p])o.push(`Tipo «${t.n}»: el producto ${p} no está activo en Productos.`)});[t.parp,t.para].filter(Boolean).forEach(p=>{if(maeTiene("partidas")&&!MAE.partidas[p])o.push(`Tipo «${t.n}»: la partida ${p} no está en Dimensiones.`)})});
  colabs().forEach(c=>{if(!c.rut)o.push(`${c.nombre}: falta el RUT.`);else if(maeTiene("orgs")&&!orgPorRut(c.rut))o.push(`${c.nombre}: su RUT ${c.rut} no está en organizaciones de Finnegans.`);
    if(!correosDe(c).length)o.push(`${c.nombre}: sin correo para entrar a la app.`);const j=jefaturaDe(c);if(!j)o.push(`${c.nombre}: sin jefatura que aprueba (lo aprueba Contabilidad).`);else if(!j.correo)o.push(`${c.nombre}: la jefatura «${j.nombre}» no tiene correo (agrégala en la hoja Aprobadores).`);
    if(c.centro&&!centroExiste(c.centro))o.push(`${c.nombre}: el centro ${c.centro} no existe.`)});
  if(maeTiene("centros"))CENTROS_DEF.forEach(([c,n])=>{if(!MAE.centros[c])o.push(`El centro ${c} (${n}) no viene en el maestro de centros exportado de Finnegans.`)});
  Object.entries(MAE.dist||{}).forEach(([s,rows])=>rows.forEach(x=>{if(!centroExiste(x.centro))o.push(`Distribución ${s}: el centro ${x.centro} no existe.`)}));
  return [...new Set(o)];
}
function renderRDM(){
  const ar=(MAE&&MAE.archivos)||{},rev=rdMaeRevision();
  return `<div class="top"><div class="in"><div class="bar" style="padding-bottom:10px"><button class="back" data-a="rd">Rendiciones</button><div class="ttl">Maestros</div>${estadoChip()}</div></div></div>
  <main class="wrap"><div class="pendslot">${slotHTML()}</div><h1>Maestros contables</h1>
    <p class="note" style="margin-top:4px">Con estos archivos la app valida cuentas, centros y proveedores. Están en OneDrive: <b>Rendiciones / _maestros</b>.</p>
    ${esContab()?`<div class="btns"><button class="btn" data-a="rdOrgsFinn" ${ORGS_TRAYENDO?"disabled":""} style="flex:1">${ORGS_TRAYENDO?"Consultando Finnegans…":"Traer organizaciones desde Finnegans"}</button></div><p class="note">Proveedores y personas vienen de Finnegans y se actualizan solos cada 12 horas.</p>`:""}
    ${esContab()?`<div class="btns"><label class="btn pri" style="flex:1;text-align:center">Cargar archivos Excel<input class="vh" type="file" multiple accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-rdmae="1"></label></div><p class="note">Puedes elegir varios a la vez. Cada archivo reemplaza solo su propio maestro.</p>`:""}
    ${MAE_TIPOS.map(([k,t,h])=>{const a=ar[k];return `<div class="rdmf${a?" ok":""}"><b>${esc(t)}</b><span>${a?`${fmtN(a.filas,0)} registros · ${esc(a.nombre)} · ${fmtD(String(a.hora||""))}${a.por?` · ${esc(a.por)}`:""}`:k==="tipos"?"Se usa el catálogo de la app ("+CATALOGO_DEF.length+" tipos)":"No cargado"}</span><span class="hint">${esc(h)}</span></div>`}).join("")}
    ${esContab()?`<div class="btns"><button class="btn pri" data-a="rdCol" style="flex:1">Colaboradores y aprobadores: ver y editar</button></div><p class="note">Agrega personas, cambia su jefatura o centro y desactiva a quien ya no rinde. Se guarda también en el Excel.</p>`:""}
    <div class="btns"><button class="btn" data-a="rdMaeColab">Descargar colaboradores y aprobadores</button><button class="btn" data-a="rdMaeCat">Descargar catálogo de tipos de gasto</button></div>
    <h2>Revisión de los maestros<span class="cnt">${rev.length}</span></h2>
    ${MAE?rev.length?`<div class="info" style="border-left:5px solid var(--r-ink)"><ul>${rev.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>`:`<div class="info" style="border-left:5px solid var(--b-ink)">Todo cuadra: los códigos del catálogo existen y cada persona tiene RUT, correo y jefatura.</div>`:`<div class="empty">Todavía no se han cargado maestros.</div>`}
  </main>`;
}
const hojaFilas=ws=>XLSX.utils.sheet_to_json(ws,{header:1,raw:false,defval:""}).map(r=>r.map(x=>String(x==null?"":x).trim()));
function colIdx(h,...names){const H=h.map(x=>normTxt(x));for(const n of names){const i=H.indexOf(normTxt(n));if(i>=0)return i}for(const n of names){const i=H.findIndex(x=>x.startsWith(normTxt(n)));if(i>=0)return i}return -1}
const siNo=v=>/^(SI|S|1|X|TRUE|VERDADERO)$/.test(normTxt(v));
/* Reconoce cada Excel por sus columnas y devuelve los maestros que trae */
function rdMaeParse(wb,nombre){
  const out={};
  for(const sn of wb.SheetNames){
    const F=hojaFilas(wb.Sheets[sn]);if(!F.length)continue;const h=F[0],R=F.slice(1).filter(r=>r.some(Boolean));const H=h.map(normTxt),tiene=n=>H.includes(normTxt(n)),S=normTxt(sn);
    const g=(r,i)=>i>=0?String(r[i]||"").trim():"";
    if(tiene("CODIGO CUENTA")){const ic=colIdx(h,"Codigo cuenta"),in_=colIdx(h,"Cuenta");out.cuentas={};R.forEach(r=>{const c=g(r,ic).replace(/\.0+$/,"");if(c)out.cuentas[c]=g(r,in_)});continue}
    if(tiene("CUENTAIDCOMPRA_CODIGO")){const ic=colIdx(h,"Codigo"),in_=colIdx(h,"Nombre"),ia=colIdx(h,"Activo");out.productos={};R.forEach(r=>{const c=g(r,ic);if(c&&g(r,ia)!=="0")out.productos[c]=g(r,in_)});continue}
    if(tiene("CENTROCOSTOID")){const ic=colIdx(h,"Codigo"),in_=colIdx(h,"Nombre"),ia=colIdx(h,"Activo");out.centros={};R.forEach(r=>{const c=g(r,ic);if(c&&g(r,ia)!=="0")out.centros[c]={n:g(r,in_)}});continue}
    if(tiene("NROSERIE")||(tiene("MARCA")&&tiene("MODELO"))){const ic=colIdx(h,"Codigo"),in_=colIdx(h,"Nombre"),ia=colIdx(h,"Activo");out.bienes={};R.forEach(r=>{const c=g(r,ic);if(c&&g(r,ia)!=="0")out.bienes[c]=g(r,in_)});continue}
    if(tiene("RAZONSOCIAL")&&(tiene("CUIT")||tiene("ESPROVEEDOR"))){const ic=colIdx(h,"Codigo"),in_=colIdx(h,"Nombre"),ia=colIdx(h,"Activo");out.orgs=out.orgs||{};R.forEach(r=>{const c=String(r[ic]==null?"":r[ic]);if(c.trim()&&g(r,ia)!=="0")orgsAgregar(out.orgs,c,g(r,in_))});continue}
    if(S==="COLABORADORES"||(tiene("RUT")&&tiene("NOMBRE")&&H.some(x=>x.startsWith("JEFATURA")))){
      const iR=colIdx(h,"RUT"),iN=colIdx(h,"Nombre"),iC=colIdx(h,"Centro por defecto (codigo)","Centro (codigo)","Centro"),iF=colIdx(h,"Tipo de fondo"),iCu=colIdx(h,"Cuenta fondo"),iJ=colIdx(h,"Jefatura que aprueba","Jefatura"),iM=colIdx(h,"Correo Microsoft","Correo"),iO=colIdx(h,"Observaciones"),iTk=colIdx(h,"Tarifa km"),iA=colIdx(h,"Activo"),iPf=colIdx(h,"Pide fondos");
      out.colab=R.filter(r=>g(r,iN)).map(r=>{const rut=g(r,iR);return{rut:rutValido(rut)?rut.replace(/\./g,"").toUpperCase():"",nombre:g(r,iN),centro:g(r,iC),fondo:g(r,iF),cuenta:g(r,iCu).replace(/\.0+$/,"")||"110106",jefe:g(r,iJ),correo:correosDe({correo:g(r,iM)}).join(", "),obs:g(r,iO),tarifaKm:iTk<0?0:(+g(r,iTk).replace(/[^\d]/g,"")||0),activo:iA<0||g(r,iA)===""||siNo(g(r,iA)),...(iPf>=0&&siNo(g(r,iPf))?{pideFondo:true}:{})}});continue}
    if(S==="APROBADORES"||(tiene("NOMBRE")&&tiene("CORREO")&&tiene("ROL"))){const iN=colIdx(h,"Nombre"),iM=colIdx(h,"Correo"),iRo=colIdx(h,"Rol");out.aprob=R.filter(r=>g(r,iN)).map(r=>({nombre:g(r,iN),correo:(correosDe({correo:g(r,iM)})[0]||""),rol:/CONTAB/.test(normTxt(g(r,iRo)))?"cont":"jef"}));continue}
    if(S==="DISTRIBUCIONES"||(tiene("SERVICIO")&&tiene("DISPOSITIVOS"))){const iS=colIdx(h,"Servicio"),iC=colIdx(h,"Centro (codigo)","Centro"),iD=colIdx(h,"Dispositivos"),iCu=colIdx(h,"Cuenta"),iP=colIdx(h,"Producto"),iPa=colIdx(h,"Partida");out.dist={};
      R.forEach(r=>{const s=g(r,iS),c=g(r,iC);if(!s||!c||normTxt(c)==="TOTAL")return;(out.dist[s]=out.dist[s]||[]).push({centro:c,disp:num(g(r,iD)),cuenta:g(r,iCu).replace(/\.0+$/,""),prod:g(r,iP).toUpperCase(),part:g(r,iPa).toUpperCase()})});continue}
    if(tiene("ID")&&tiene("TIPO DE GASTO")){const ix=n=>colIdx(h,n);const I={id:ix("ID"),n:ix("Tipo de gasto"),g:ix("Grupo"),cp:ix("Cuenta produccion"),ca:ix("Cuenta Administracion"),pp:ix("Producto produccion"),pa:ix("Producto Administracion"),parp:ix("Partida produccion"),para:ix("Partida Administracion"),bu:ix("Pide bien de uso"),dist:ix("Se puede distribuir"),c:ix("Solo Contabilidad"),fija:ix("Cuenta fija"),ter:ix("Tercero"),ph:ix("Texto de ayuda"),act:ix("Activo")};
      out.tipos=R.filter(r=>g(r,I.id)&&g(r,I.n)).map(r=>{const t={id:g(r,I.id),n:g(r,I.n),g:g(r,I.g)||"Otros",cp:g(r,I.cp).replace(/\.0+$/,""),ca:g(r,I.ca).replace(/\.0+$/,""),pp:g(r,I.pp).toUpperCase(),pa:g(r,I.pa).toUpperCase()||g(r,I.pp).toUpperCase(),parp:g(r,I.parp).toUpperCase(),para:g(r,I.para).toUpperCase()||g(r,I.parp).toUpperCase(),ph:g(r,I.ph)};
        if(siNo(g(r,I.bu)))t.bu=1;if(siNo(g(r,I.dist)))t.dist=1;if(siNo(g(r,I.c)))t.c=1;if(siNo(g(r,I.fija)))t.fija=1;const te=normTxt(g(r,I.ter));if(/OBLIG/.test(te))t.ter="si";else if(/VACIO/.test(te))t.ter="no";if(t.id==="otro")t.otro=1;if(I.act>=0&&g(r,I.act)!==""&&!siNo(g(r,I.act)))t.activo=false;return t});continue}
    if(H.length<=5&&tiene("CODIGO")&&tiene("NOMBRE")&&(/DIMENS/.test(normTxt(nombre))||R.filter(r=>/^[A-Z]{3}\d{3}$/.test(g(r,colIdx(h,"Codigo")))).length>R.length/2)){const ic=colIdx(h,"Codigo"),in_=colIdx(h,"Nombre"),ia=colIdx(h,"Activo");out.partidas={};R.forEach(r=>{const c=g(r,ic);if(c&&g(r,ia)!=="0")out.partidas[c]=g(r,in_)});continue}
  }
  return Object.keys(out).length?out:null;
}
async function rdMaeCargar(files){
  if(!esContab()){toast("Solo Contabilidad puede cargar los maestros.");return}
  if(!window.XLSX){toast("No se pudo cargar el lector de Excel.");return}
  if(!DB||navigator.onLine===false){toast("Se necesita señal para guardar los maestros en OneDrive.");return}
  toast("Leyendo los archivos…");
  const nuevo={archivos:{}}; /* v281: solo lo que traen los archivos; se guarda sobre la última versión en OneDrive (rdMaeGuardar) */
  const hora=new Date().toISOString(),ok=[],mal=[],sub=[];let orgs=null,orgsN=[];
  for(const f of files){
    let res=null;try{res=rdMaeParse(XLSX.read(await f.arrayBuffer(),{type:"array"}),f.name)}catch(e){console.warn(e)}
    if(!res){mal.push(f.name);continue}sub.push(f);
    Object.entries(res).forEach(([k,v])=>{
      if(k==="orgs"){orgs=orgs||{};Object.values(v).forEach(([c,nm])=>orgsAgregar(orgs,c,nm));orgsN.push(f.name);return}
      const filas=k==="dist"?Object.values(v).reduce((s,x)=>s+x.length,0):Array.isArray(v)?v.length:Object.keys(v).length;
      nuevo[k]=v;nuevo.archivos[k]={nombre:f.name,filas,hora,por:ME&&ME.nombre};ok.push(k)});
  }
  if(orgs){nuevo.orgs=orgs;nuevo.archivos.orgs={nombre:orgsN.join(" + "),filas:Object.keys(orgs).length,hora,por:ME&&ME.nombre};ok.push("orgs")}
  if(!sub.length){toast(mal.length?`No se reconoció el formato de: ${mal.join(", ")}.`:"No se eligió ningún archivo.");return}
  try{
    for(const f of sub){try{await rdSubir([RD.maeDir],f.name,f,f.type||"application/octet-stream")}catch(e){console.warn("maestro",f.name,e)}}
    await rdMaeGuardar(n=>{Object.keys(nuevo).forEach(k=>{if(k==="archivos")Object.assign(n.archivos,nuevo.archivos);else n[k]=nuevo[k]})}); /* v281 */
    const nombres=Object.fromEntries(MAE_TIPOS.map(x=>[x[0],x[1]]));nombres.aprob="Aprobadores";nombres.dist="Distribuciones";
    toast(`Maestros actualizados: ${[...new Set(ok)].map(k=>nombres[k]||k).join(", ")}.${mal.length?` No se reconoció: ${mal.join(", ")}.`:""}`);
  }catch(e){toast("No se pudieron guardar los maestros: "+errMsg(e))}
  render();
}
/* Guarda maestros.json partiendo de la última versión en OneDrive */
async function rdMaeGuardar(fn){
  try{await rdMaePull()}catch(e){}
  const nuevo=JSON.parse(JSON.stringify(MAE||{}));delete nuevo.etag;nuevo.archivos=nuevo.archivos||{};fn(nuevo);nuevo.hora=new Date().toISOString();nuevo.por=yo();
  const it=await rdMaeEscribir(nuevo);
  nuevo.etag=it.eTag;MAE=nuevo;MAE_ETAG=it.eTag;try{if(IDB.db)await IDB.put("remote","rend/maestros",nuevo)}catch(e){}
  return nuevo;
}
/* Organizaciones (proveedores y personas) directo desde Finnegans, a través del servidor de Puduhue */
let ORGS_TRAYENDO=false,ORGS_AUTO=false;
async function rdOrgsFinnegans(silencioso){
  if(ORGS_TRAYENDO)return false;
  if(!esContab()){if(!silencioso)toast("Solo Contabilidad puede actualizar los maestros.");return false}
  if(!DB||navigator.onLine===false){if(!silencioso)toast("Se necesita señal para consultar Finnegans.");return false}
  ORGS_TRAYENDO=true;if(!silencioso){toast("Consultando las organizaciones en Finnegans…");render()}
  try{
    const j=await workerFetch("/maestro?entidad=organizacion");const L=Array.isArray(j.datos)?j.datos:[];
    if(L.length<100)throw{error:`Finnegans respondió con muy pocas organizaciones (${L.length}); no se reemplazó la lista.`};
    const orgs={};L.forEach(o=>{if(o&&o.activo!==false)orgsAgregar(orgs,o.codigo,o.nombre)});
    const antes=maeTiene("orgs")?MAE.orgs:{},nuevas=Object.keys(orgs).filter(k=>!antes[k]);
    await rdMaeGuardar(n=>{n.orgs=orgs;n.archivos.orgs={nombre:"Finnegans (en línea)",filas:Object.keys(orgs).length,hora:new Date().toISOString(),por:ME&&ME.nombre}});
    if(!silencioso||nuevas.length)toast(`Organizaciones al día desde Finnegans: ${fmtN(Object.keys(orgs).length,0)}${nuevas.length?` (${nuevas.length} ${nuevas.length===1?"nueva":"nuevas"})`:""}.`);
    return true;
  }catch(e){if(!silencioso)toast((e&&e.error)||"No se pudo consultar Finnegans.");else console.warn("organizaciones",e);return false}
  finally{ORGS_TRAYENDO=false;if(/^rd/.test(view))render()}
}
/* Para Contabilidad: si la lista de organizaciones tiene más de 12 horas, se actualiza sola al abrir Rendiciones */
function rdOrgsAuto(){if(ORGS_AUTO||!esContab()||!DB||navigator.onLine===false)return;ORGS_AUTO=true;const a=MAE&&MAE.archivos&&MAE.archivos.orgs;if(a&&Date.now()-new Date(a.hora)<12*3600000)return;setTimeout(()=>rdOrgsFinnegans(true),1500)}
const alertaOrgs=al=>al.some(a=>a.n==="p");
function rdMaeColabXlsx(){
  const wb=XLSX.utils.book_new();
  const c=[["RUT","Nombre","Centro por defecto (código)","Centro por defecto (nombre)","Tipo de fondo","Cuenta fondo","Jefatura que aprueba","Correo Microsoft","Observaciones","Activo","Tarifa km ($ por km)","Pide fondos"]].concat(colabs().map(x=>[x.rut,x.nombre,x.centro,centroNombre(x.centro),x.fondo||"Fondo por rendir",x.cuenta||"110106",x.jefe||"",x.correo||"",x.obs||"",x.activo===false?"No":"Sí",x.tarifaKm||"",x.pideFondo?"Sí":""]));
  const w1=XLSX.utils.aoa_to_sheet(c);w1["!cols"]=[13,24,20,24,16,12,22,30,40,8,14,12].map(w=>({wch:w}));XLSX.utils.book_append_sheet(wb,w1,"Colaboradores");
  const ap=aprobadores().length?aprobadores():contabDef().map(m=>({nombre:m,correo:m,rol:"cont"}));
  const w2=XLSX.utils.aoa_to_sheet([["Nombre","Correo","Rol"]].concat(ap.map(a=>[a.nombre,a.correo,a.rol==="cont"?"Revisión contable":"Jefatura"])));w2["!cols"]=[{wch:28},{wch:30},{wch:20}];XLSX.utils.book_append_sheet(wb,w2,"Aprobadores");
  const d=[["Servicio","Centro (código)","Centro (nombre)","Dispositivos","Cuenta","Producto","Partida"]];Object.entries((MAE&&MAE.dist)||{}).forEach(([s,rows])=>rows.forEach(x=>d.push([s,x.centro,centroNombre(x.centro),x.disp,x.cuenta,x.prod,x.part])));
  const w3=XLSX.utils.aoa_to_sheet(d);w3["!cols"]=[12,20,24,12,10,10,10].map(w=>({wch:w}));XLSX.utils.book_append_sheet(wb,w3,"Distribuciones");
  return XLSX.write(wb,{bookType:"xlsx",type:"array"});
}
function rdMaeCatXlsx(){
  const sn=v=>v?"Sí":"No";
  const rows=[["ID","Tipo de gasto","Grupo","Cuenta producción","Cuenta Administración","Producto producción","Producto Administración","Partida producción","Partida Administración","Pide bien de uso","Se puede distribuir","Solo Contabilidad","Cuenta fija","Tercero","Texto de ayuda","Activo"]].concat(catalogo().map(t=>[t.id,t.n,t.g||"",t.cp||"",t.ca||"",t.pp||"",t.pa&&t.pa!==t.pp?t.pa:"",t.parp||"",t.para&&t.para!==t.parp?t.para:"",sn(t.bu),sn(t.dist),sn(t.c),sn(t.fija),t.ter==="si"?"Obligatorio":t.ter==="no"?"Vacío":"Según documento",t.ph||"",t.activo===false?"No":"Sí"]));
  const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=[14,40,18,12,12,12,12,12,12,10,10,10,10,16,30,8].map(w=>({wch:w}));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Tipos de gasto");return XLSX.write(wb,{bookType:"xlsx",type:"array"});
}

/* ---------- Acciones ---------- */
/* ---------- v117: editar colaboradores y aprobadores en la app (pedido por Benja el 19-10-2026) ----------
   - Contabilidad y administración (esContab) editan, agregan, desactivan; los demás no ven esta pantalla.
   - Se guarda en maestros.json (lo que usa la app) y, celda por celda, en el Excel de _maestros (hojas Colaboradores y
     Aprobadores) con la API de Excel de Microsoft 365: no se tocan las demás hojas, columnas ni colores. Si el Excel no se
     puede actualizar (sin señal, abierto con bloqueo), queda pendiente y se reintenta al volver a la pantalla.
   - Cada cambio queda en el historial (MAE.colabHist): quién, cuándo y qué cambió. */
const RDCOL_HOJA={colab:"Colaboradores",aprob:"Aprobadores"},RDCOL_PEND="rd-col-excel-pend";
let rdColQ="",RDCOL_EXCEL="";
const rdColJefes=()=>aprobadores().filter(a=>a.rol==="jef"&&a.nombre).map(a=>a.nombre);
function rdColCentros(){const m=new Map(CENTROS_DEF.map(x=>[x[0],x[1]]));if(maeTiene("centros"))Object.entries(MAE.centros).forEach(([k,v])=>{if(!m.has(k))m.set(k,(v&&v.n)||k)});return [...m.entries()].sort((a,b)=>cmpEs(a[1],b[1]))}
function rdColFaltan(c){const o=[];if(!c.rut||!rutValido(c.rut))o.push("RUT");if(!correosDe(c).length)o.push("correo");if(!c.centro)o.push("centro");else if(!centroExiste(c.centro))o.push("el centro no existe");
  if(!c.jefe)o.push("jefatura");else if(!sinJefDecidida(c)){const j=jefaturaDe(c);if(!j||!j.correo)o.push("la jefatura no tiene correo")}return o}
/* quienes rinden con su cuenta y no están en la lista (por ejemplo, una persona nueva): se pueden agregar con un toque */
/* v128: el nombre es el de quien tiene la cuenta. Si Contabilidad asignó la rendición a alguien de la lista («Persona que rinde»),
   r.persona trae el nombre de esa persona con el correo de la cuenta que la creó: se usa creadoPor (si creó con ese correo) */
function rdColFuera(){const m={};rendVals().forEach(r=>{if(!r||r.anulada||!r.persona)return;const co=String(r.persona.correo||"").toLowerCase();
  if(!/@/.test(co)||colabs().some(c=>correosDe(c).includes(co)))return;
  const cre=String(r.cuenta||"").toLowerCase()===co&&r.creadoPor&&r.creadoPor.nombre,asig=r.persona.rut&&colabPorRut(r.persona.rut),nom=cre||(!asig&&r.persona.nombre)||"";
  const x=m[co]=m[co]||{correo:co,nombre:"",cre:false,n:0};x.n++;if(nom&&(!x.nombre||(cre&&!x.cre))){x.nombre=nom;x.cre=!!cre}});
  return Object.values(m).map(x=>({correo:x.correo,nombre:x.nombre||x.correo,n:x.n})).sort((a,b)=>cmpEs(a.nombre,b.nombre))}
const rdColPend=()=>{try{return JSON.parse(localStorage.getItem(RDCOL_PEND)||"[]")}catch(e){return[]}};
const rdColPendSet=L=>{try{L.length?localStorage.setItem(RDCOL_PEND,JSON.stringify(L.slice(-50))):localStorage.removeItem(RDCOL_PEND)}catch(e){}};
function rdColListaHTML(){
  const q=normTxt(rdColQ),C=colabs().filter(c=>!q||normTxt([c.nombre,c.rut,c.correo,c.jefe,c.centro,centroNombre(c.centro)].join(" ")).includes(q)).slice().sort((a,b)=>(a.activo===false)-(b.activo===false)||cmpEs(a.nombre,b.nombre));
  const fila=c=>{const f=c.activo===false?[]:rdColFaltan(c);return `<button class="rdcc${c.activo===false?" inact":""}" data-a="rdColEd" data-k="${esc(normRut(c.rut)||"n:"+c.nombre)}">
    <span class="rdcc-t"><b>${esc(c.nombre||"Sin nombre")}</b><span class="tag ${c.activo===false?"none":f.length?"borrador":"cerrada"}">${c.activo===false?"Inactivo":f.length?"Incompleto":"Completo"}</span></span>
    <span class="rdcc-l">${esc([c.rut?rutLimpio(c.rut):"",correosDe(c).join(", ")].filter(Boolean).join(" · ")||"Sin RUT ni correo")}</span>${c.pideFondo?`<span class="rdcc-l">Puede pedir fondos en la app</span>`:""}
    <span class="rdcc-l">${esc(sinJefDecidida(c)?"Sin jefatura: aprueba Contabilidad":c.jefe?"Aprueba "+c.jefe:"Sin jefatura asignada")} · ${esc(c.centro?centroNombre(c.centro):"Sin centro")}</span>${f.length?`<span class="rdcc-f">Falta: ${esc(f.join(", "))}</span>`:""}</button>`};
  return C.map(fila).join("")||`<div class="empty">${q?"Nadie coincide con la búsqueda.":"La lista está vacía."}</div>`}
function renderRDCol(){
  if(!esContab())return band("Colaboradores","rdMae","Maestros")+`<main class="wrap"><p class="note">Solo Contabilidad y administración editan la lista.</p></main>`;
  const F=rdColFuera(),A=aprobadores(),H=((MAE&&MAE.colabHist)||[]).slice(-8).reverse(),pend=rdColPend().length,inc=colabs().filter(c=>c.activo!==false&&rdColFaltan(c).length).length;
  return band("Colaboradores","rdMae","Maestros")+`<main class="wrap"><div class="pendslot">${slotHTML()}</div>
    <h1>Colaboradores y aprobadores</h1>
    <p class="lead">Quién rinde y quién le aprueba. Los cambios se guardan también en el Excel de <b>_maestros</b>.</p>
    ${pend||RDCOL_EXCEL?`<div class="info netbox"><b>El Excel no está al día.</b> ${esc(RDCOL_EXCEL||`Hay ${pend} ${pend===1?"cambio":"cambios"} por pasar al Excel.`)} La app ya usa los cambios. <button class="lnk" data-a="rdColReint">Reintentar</button></div>`:""}
    ${F.length?`<h2>Rinden y no están en la lista<span class="cnt">${F.length}</span></h2><p class="note" style="margin-top:0">Sin estar en la lista, sus rendiciones salen sin RUT y esperan en Contabilidad hasta que se agreguen con su jefatura.</p><div class="list">${F.map(x=>`<div class="rdcc"><span class="rdcc-t"><b>${esc(x.nombre)}</b><span class="tag borrador">Fuera de la lista</span></span><span class="rdcc-l">${esc(x.correo)} · ${x.n} ${x.n===1?"rendición":"rendiciones"}</span><button class="btn pri" data-a="rdColNuevo" data-n="${esc(x.nombre)}" data-c="${esc(x.correo)}" style="margin-top:8px">Agregar a la lista</button></div>`).join("")}</div>`:""}
    <h2>Colaboradores<span class="cnt">${colabs().length}</span></h2>
    ${inc?`<p class="note" style="margin-top:0">${inc} ${inc===1?"persona tiene":"personas tienen"} datos por completar.</p>`:""}
    <div class="btns"><button class="btn pri" data-a="rdColNuevo">+ Agregar colaborador</button></div>
    <input class="search" id="rdColQ" type="search" placeholder="Buscar nombre, RUT, correo, jefatura o centro" value="${esc(rdColQ)}" style="margin-top:14px">
    <div class="list" id="rdcoll">${rdColListaHTML()}</div>
    <h2>Aprobadores<span class="cnt">${A.length}</span></h2>
    <div class="list">${A.map(a=>`<button class="rdcc" data-a="rdAprEd" data-c="${esc(a.correo||"")}" data-n="${esc(a.nombre)}"><span class="rdcc-t"><b>${esc(a.nombre)}</b><span class="tag ${a.rol==="cont"?"cerrada":"borrador"}">${a.rol==="cont"?"Contabilidad":"Jefatura"}</span></span><span class="rdcc-l">${esc(a.correo||"Sin correo")}</span><span class="rdcc-l">${a.rol==="jef"?(n=>`${n} ${n===1?"persona":"personas"} a cargo`)(colabs().filter(c=>c.activo!==false&&normTxt(c.jefe)===normTxt(a.nombre)).length):"Revisión contable"}</span></button>`).join("")}</div>
    <div class="btns"><button class="btn" data-a="rdAprNuevo">+ Agregar aprobador</button></div>
    ${rdAutoContHTML()}
    ${colTopeCfgHTML()}
    ${H.length?`<h2>Últimos cambios</h2><ul class="rdcolh">${H.map(h=>`<li><b>${esc(h.quien)}</b>: ${esc(h.que)}<span>${esc(fmtD(String(h.f||"")))} · ${esc(h.por||"")}</span></li>`).join("")}</ul>`:""}
    <p class="note">Versión ${APP_VER}</p>
  </main>`}
/* v211: interruptor «Contabilidad revisa sus propias rendiciones» (solo lo cambia el administrador) */
function rdAutoContHTML(){const on=rdAutoCont(),x=(MAE&&MAE.autoCont)||{},adm=esAdmin();
  return `<div class="fdcfg rdauto"><span><b>Contabilidad revisa sus propias rendiciones</b><small>Para cuando falta alguien en Contabilidad. Quien es de Contabilidad revisa, aprueba y contabiliza también su propia rendición, y queda anotado. La jefatura no cambia. ${on?`Activo desde el ${esc(fmtD(String(x.hora||"")))}${x.por?" ("+esc(quien(x.por))+")":""}: apágalo cuando vuelva.`:"Apagado: cada rendición la revisa otra persona."}${adm?"":" Lo cambia la administración."}</small></span><button class="fdsw" role="switch" aria-checked="${on}" data-a="rdAutoCont" aria-label="Contabilidad revisa sus propias rendiciones" ${adm?"":"disabled"}><i></i></button></div>`}
function rdColPintar(){const L=$("#rdcoll");if(L)L.innerHTML=rdColListaHTML()}
const rdColBuscar=k=>colabs().find(c=>(normRut(c.rut)||"n:"+c.nombre)===k)||null;
/* formulario: se repite con los datos escritos si algo no está bien */
async function rdColForm(c,nuevo){
  let v={nombre:c.nombre||"",rut:c.rut?rutLimpio(c.rut):"",correo:c.correo||"",centro:c.centro||"",jefe:c.jefe||"",fondo:c.fondo||"Fondo por rendir",cuenta:c.cuenta||"110106",obs:c.obs||"",tarifaKm:c.tarifaKm?String(c.tarifaKm):"",activo:c.activo===false?"no":"si",pideFondo:c.pideFondo?"si":"no"},err="";
  const J=rdColJefes(),CE=rdColCentros();
  while(true){
    const op=(L,sel)=>L.map(([val,t])=>`<option value="${esc(val)}"${val===sel?" selected":""}>${esc(t)}</option>`).join("");
    const html=`${err?`<div class="info" style="border-left:5px solid var(--r-ink);margin:0 0 10px">${esc(err)}</div>`:""}
      <div class="f"><label for="rcN">Nombre</label><input id="rcN" data-v="nombre" value="${esc(v.nombre)}" autocomplete="off"></div>
      <div class="f"><label for="rcR">RUT</label><input id="rcR" data-v="rut" value="${esc(v.rut)}" inputmode="text" autocomplete="off" placeholder="12.345.678-5"></div>
      <div class="f"><label for="rcM">Correo Microsoft (@puduhue.cl)</label><input id="rcM" data-v="correo" value="${esc(v.correo)}" type="email" autocomplete="off" placeholder="nombre@puduhue.cl"><span class="hint">Si usa la cuenta del predio, esa cuenta. Varios correos, separados por coma.</span></div>
      <div class="f"><label for="rcC">Centro por defecto</label><select id="rcC" data-v="centro"><option value="">Elegir…</option>${op(CE.map(([k,n])=>[k,n+" ("+k+")"]).concat(v.centro&&!CE.some(x=>x[0]===v.centro)?[[v.centro,v.centro+" (no existe)"]]:[]),v.centro)}</select></div>
      <div class="f"><label for="rcJ">Jefatura que aprueba</label><select id="rcJ" data-v="jefe"><option value="">Sin jefatura asignada (sus rendiciones esperan)</option><option value="${SIN_JEF}"${sinJefDecidida(v)?" selected":""}>Sin jefatura (aprueba Contabilidad)</option>${op(J.map(n=>[n,n]).concat(v.jefe&&!sinJefDecidida(v)&&!J.some(n=>normTxt(n)===normTxt(v.jefe))?[[v.jefe,v.jefe+" (no está en Aprobadores)"]]:[]),J.find(n=>normTxt(n)===normTxt(v.jefe))||v.jefe)}</select></div>
      <div class="f"><label for="rcF">Tipo de fondo</label><select id="rcF" data-v="fondo">${op([["Fondo por rendir","Fondo por rendir"],["Fondo fijo","Fondo fijo"]].concat(["Fondo por rendir","Fondo fijo"].includes(v.fondo)?[]:[[v.fondo,v.fondo]]),v.fondo)}</select></div>
      <div class="f"><label for="rcCu">Cuenta del fondo</label><input id="rcCu" data-v="cuenta" value="${esc(v.cuenta)}" inputmode="numeric" autocomplete="off"><span class="hint">110106 Fondos por rendir · 110105 Fondo fijo</span></div>
      <div class="f"><label for="rcO">Observaciones</label><input id="rcO" data-v="obs" value="${esc(v.obs)}" autocomplete="off"></div>
      <div class="f"><label for="rcTk">Tarifa por km (vehículo propio)</label><input id="rcTk" data-v="tarifaKm" value="${esc(v.tarifaKm)}" inputmode="numeric" autocomplete="off" placeholder="Ej.: 350"><span class="hint">Pesos por km. Solo si rinde kilometraje en su vehículo; si no, déjalo vacío.</span></div>
      <div class="f"><label for="rcPf">Puede pedir fondos en la app</label><select id="rcPf" data-v="pideFondo">${op([["no","No"],["si","Sí: ve «Pedir fondo» en Rendiciones"]],v.pideFondo)}</select><span class="hint">Pide el fondo en la app, lo aprueba su jefatura y lo paga Contabilidad.</span></div>
      ${nuevo?"":`<div class="f"><label for="rcA">Estado</label><select id="rcA" data-v="activo">${op([["si","Activo: rinde"],["no","Inactivo: ya no rinde"]],v.activo)}</select></div>`}`;
    const o=await askVal(nuevo?"Agregar colaborador":"Editar colaborador","",nuevo?"Agregar":"Guardar",html);if(!o)return null;
    v=Object.assign(v,o);v.nombre=v.nombre.trim().replace(/\s+/g," ");v.cuenta=String(v.cuenta||"").replace(/\D/g,"");
    const rut=normRut(v.rut),cos=correosDe({correo:v.correo}),otro=rut&&colabs().find(x=>x!==c&&normRut(x.rut)===rut);
    err=!v.nombre?"Escribe el nombre.":!rut||!rutValido(v.rut)?"El RUT no es válido: revisa los números y el dígito verificador.":otro?`Ese RUT ya es de ${otro.nombre}.`:!cos.length?"Escribe el correo con el que entra a la app.":!v.centro?"Elige el centro por defecto.":!v.cuenta?"Escribe la cuenta del fondo.":(maeTiene("cuentas")&&!MAE.cuentas[v.cuenta])?`La cuenta ${v.cuenta} no está en el plan de cuentas.`:"";
    if(err)continue;
    return{rut:rutLimpio(v.rut).replace(/\./g,""),nombre:v.nombre,centro:v.centro,fondo:v.fondo,cuenta:v.cuenta,jefe:v.jefe,correo:cos.join(", "),obs:v.obs.trim(),tarifaKm:+String(v.tarifaKm||"").replace(/[^\d]/g,"")||0,activo:v.activo!=="no",pideFondo:v.pideFondo==="si"||undefined}
  }
}
const RDCOL_ETQ={nombre:"Nombre",rut:"RUT",correo:"Correo",centro:"Centro",jefe:"Jefatura",fondo:"Tipo de fondo",cuenta:"Cuenta",obs:"Observaciones",tarifaKm:"Tarifa por km",activo:"Estado",pideFondo:"Pide fondos"};
function rdColDif(a,b){return Object.keys(RDCOL_ETQ).filter(k=>String(a[k]==null?"":a[k])!==String(b[k]==null?"":b[k])).map(k=>{const f=x=>k==="activo"?(x===false?"inactivo":"activo"):k==="pideFondo"?(x?"sí":"no"):k==="centro"?centroNombre(x):String(x||"—");return `${RDCOL_ETQ[k]}: ${f(a[k])} → ${f(b[k])}`}).join("; ")}
/* Excel: celdas que cambian, por hoja, buscando la fila por RUT (colaboradores) o correo/nombre (aprobadores) */
function colLetra(n){let s="";n++;while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s}
function colNum(L){let n=0;for(const ch of L)n=n*26+(ch.charCodeAt(0)-64);return n-1}
async function rdColExcelAplicar(ops){
  const nom=(MAE&&MAE.archivos&&MAE.archivos.colab&&MAE.archivos.colab.nombre)||"Colaboradores_y_Aprobaciones_Rendiciones.xlsx";
  const poner=(hoja,addr,val)=>odPedir("/od/celdas",{archivo:nom,hoja,addr,valor:val}); /* v195: por el servidor */
  for(const op of ops){
    const hoja=RDCOL_HOJA[op.tipo];const ur=await odPedir("/od/celdas/leer",{archivo:nom,hoja}); /* v216 */
    const m=/!?\$?([A-Z]+)\$?(\d+)(?::\$?([A-Z]+)\$?(\d+))?$/.exec(String(ur.address||"").split("!").pop()||"");if(!m)throw{error:"No se pudo leer la hoja "+hoja+"."};
    const c0=colNum(m[1]),r0=+m[2],V=ur.values||[];const h=(V[0]||[]).map(x=>String(x==null?"":x));let ancho=h.length;
    const col=op.tipo==="colab"?{rut:colIdx(h,"RUT"),nombre:colIdx(h,"Nombre"),centro:colIdx(h,"Centro por defecto (codigo)","Centro (codigo)","Centro"),centroN:colIdx(h,"Centro por defecto (nombre)","Centro (nombre)"),fondo:colIdx(h,"Tipo de fondo"),cuenta:colIdx(h,"Cuenta fondo"),jefe:colIdx(h,"Jefatura que aprueba","Jefatura"),obs:colIdx(h,"Observaciones"),correo:colIdx(h,"Correo Microsoft","Correo"),activo:colIdx(h,"Activo"),tarifaKm:colIdx(h,"Tarifa km"),pideFondo:colIdx(h,"Pide fondos")}
      :{nombre:colIdx(h,"Nombre"),correo:colIdx(h,"Correo"),rol:colIdx(h,"Rol")};
    const g=(r,i)=>i>=0?String(r[i]==null?"":r[i]).trim():"";
    let fi=V.slice(1).findIndex(r=>op.tipo==="colab"?(op.clave.rut?normRut(g(r,col.rut))===normRut(op.clave.rut):normTxt(g(r,col.nombre))===normTxt(op.clave.nombre)):(op.clave.correo&&(correosDe({correo:g(r,col.correo)})[0]||"")===op.clave.correo)||normTxt(g(r,col.nombre))===normTxt(op.clave.nombre));
    let fila=fi>=0?r0+1+fi:0;
    if(!fila){let u=V.length;while(u>1&&!(V[u-1]||[]).some(x=>String(x==null?"":x).trim()))u--;fila=r0+u}
    const d=Object.assign({},op.datos);
    if(op.tipo==="colab"&&d.activo!==undefined){if(col.activo<0){if(d.activo)delete d.activo;else{col.activo=ancho;ancho++;await poner(hoja,colLetra(c0+col.activo)+r0,"Activo")}}if(d.activo!==undefined)d.activo=d.activo?"Sí":"No"}
    if(op.tipo==="colab"&&d.tarifaKm!==undefined){if(!d.tarifaKm)d.tarifaKm="";if(col.tarifaKm<0){if(!d.tarifaKm)delete d.tarifaKm;else{col.tarifaKm=ancho;ancho++;await poner(hoja,colLetra(c0+col.tarifaKm)+r0,"Tarifa km ($ por km)")}}} /* v245 */
    if(op.tipo==="colab"&&"pideFondo" in d){d.pideFondo=d.pideFondo?"Sí":"";if(col.pideFondo<0){if(!d.pideFondo)delete d.pideFondo;else{col.pideFondo=ancho;ancho++;await poner(hoja,colLetra(c0+col.pideFondo)+r0,"Pide fondos")}}} /* v291 */
    if(op.tipo==="colab"&&d.centro!==undefined&&col.centroN>=0)d.centroN=centroNombre(d.centro);
    if(op.tipo==="aprob"&&d.rol!==undefined)d.rol=d.rol==="cont"?"Revisión contable":"Jefatura";
    for(const [k,val] of Object.entries(d)){const i=col[k];if(i===undefined||i<0)continue;await poner(hoja,colLetra(c0+i)+fila,val==null?"":String(val))}
  }
}
async function rdColExcel(ops){
  const L=rdColPend().concat(ops||[]);if(!L.length){RDCOL_EXCEL="";return true}
  try{if(navigator.onLine===false)throw{error:"Sin señal."};await rdColExcelAplicar(L);rdColPendSet([]);RDCOL_EXCEL="";return true}
  catch(e){console.warn("Excel colaboradores",e);rdColPendSet(L);RDCOL_EXCEL=(e&&e.error)||errMsg(e)||"No se pudo actualizar el Excel.";return false}
}
const rdColHist=(n,quien,que)=>{(n.colabHist=n.colabHist||[]).push({f:new Date().toISOString(),por:ME&&ME.nombre||"",quien,que});if(n.colabHist.length>300)n.colabHist=n.colabHist.slice(-300)};
async function rdColGuardar(tipo,clave,nuevo,datos,quien,que){
  if(!DB||navigator.onLine===false){toast("Se necesita señal para guardar la lista.");return false}
  try{await rdMaeGuardar(n=>{
      const L=n[tipo]=Array.isArray(n[tipo])?n[tipo]:[];
      const i=clave?L.findIndex(x=>tipo==="colab"?(clave.rut?normRut(x.rut)===normRut(clave.rut):x.nombre===clave.nombre):((clave.correo&&x.correo===clave.correo)||x.nombre===clave.nombre)):-1;
      if(i>=0)L[i]=Object.assign({},L[i],nuevo);else L.push(nuevo);
      n.archivos=n.archivos||{};const a=n.archivos[tipo]||{nombre:(n.archivos.colab&&n.archivos.colab.nombre)||"Colaboradores_y_Aprobaciones_Rendiciones.xlsx"};
      n.archivos[tipo]=Object.assign({},a,{filas:L.length,hora:new Date().toISOString(),por:ME&&ME.nombre});rdColHist(n,quien,que)})}
  catch(e){toast("No se pudo guardar: "+errMsg(e));return false}
  CORREOS_DE.clear();try{rdCompletarRut();rdSinJefaturaADirecto()}catch(e){}
  const ok=await rdColExcel([{tipo,clave:clave||(tipo==="colab"?{rut:nuevo.rut,nombre:nuevo.nombre}:{correo:nuevo.correo,nombre:nuevo.nombre}),datos}]);
  render();toast(ok?"Guardado en la app y en el Excel.":"Guardado en la app. El Excel queda pendiente: se reintenta al volver a esta pantalla.");return true}
async function rdColClick(A,b){
  if(A==="rdCol"){if(!esContab())return true;go("rdcol");window.scrollTo(0,0);if(rdColPend().length)rdColExcel([]).then(()=>{if(view==="rdcol")render()});return true}
  if(A==="rdColReint"){const ok=await rdColExcel([]);render();toast(ok?"Excel al día.":"Todavía no se pudo actualizar el Excel.");return true}
  if(A==="rdColNuevo"){if(!esContab())return true;const c={nombre:b.dataset.n||"",correo:b.dataset.c||""};const v=await rdColForm(c,true);if(!v)return true;
    await rdColGuardar("colab",null,v,{rut:v.rut,nombre:v.nombre,centro:v.centro,fondo:v.fondo,cuenta:v.cuenta,jefe:v.jefe,obs:v.obs,correo:v.correo,tarifaKm:v.tarifaKm||"",pideFondo:v.pideFondo||""},v.nombre,"agregado a la lista");return true}
  if(A==="rdColEd"){if(!esContab())return true;const c=rdColBuscar(b.dataset.k);if(!c)return true;const v=await rdColForm(c,false);if(!v)return true;
    const dif=rdColDif(c,v);if(!dif){toast("Sin cambios.");return true}
    const datos={};Object.keys(RDCOL_ETQ).forEach(k=>{if(String(c[k]==null?"":c[k])!==String(v[k]==null?"":v[k]))datos[k]=v[k]});
    await rdColGuardar("colab",{rut:c.rut,nombre:c.nombre},v,datos,v.nombre,dif);return true}
  if(A==="rdAprNuevo"||A==="rdAprEd"){if(!esContab())return true;const a=A==="rdAprEd"?aprobadores().find(x=>(x.correo||"")===b.dataset.c&&x.nombre===b.dataset.n):null;
    let v={nombre:a?a.nombre:"",correo:a?a.correo:"",rol:a?a.rol:"jef"},err="";
    while(true){const o=await askVal(a?"Editar aprobador":"Agregar aprobador",a?"El nombre no se cambia aquí porque las personas a cargo lo usan como referencia.":"",a?"Guardar":"Agregar",
      `${err?`<div class="info" style="border-left:5px solid var(--r-ink);margin:0 0 10px">${esc(err)}</div>`:""}${a?`<p class="note" style="margin:0 0 8px"><b>${esc(a.nombre)}</b></p>`:`<div class="f"><label for="raN">Nombre</label><input id="raN" data-v="nombre" value="${esc(v.nombre)}" autocomplete="off"></div>`}
       <div class="f"><label for="raM">Correo</label><input id="raM" data-v="correo" type="email" value="${esc(v.correo)}" autocomplete="off"></div>
       <div class="f"><label for="raR">Rol</label><select id="raR" data-v="rol"><option value="jef"${v.rol==="jef"?" selected":""}>Jefatura: aprueba a su equipo</option><option value="cont"${v.rol==="cont"?" selected":""}>Contabilidad: revisión contable</option></select></div>`);
      if(!o)return true;v=Object.assign(v,o);if(a)v.nombre=a.nombre;v.nombre=String(v.nombre||"").trim().replace(/\s+/g," ");const co=correosDe({correo:v.correo})[0]||"";
      err=!v.nombre?"Escribe el nombre.":!co?"Escribe un correo válido.":(!a&&aprobadores().some(x=>normTxt(x.nombre)===normTxt(v.nombre)))?"Ya hay un aprobador con ese nombre.":"";if(err)continue;v.correo=co;break}
    const nuevo={nombre:v.nombre,correo:v.correo,rol:v.rol};
    if(a){const datos={};if(a.correo!==nuevo.correo)datos.correo=nuevo.correo;if(a.rol!==nuevo.rol)datos.rol=nuevo.rol;if(!Object.keys(datos).length){toast("Sin cambios.");return true}
      await rdColGuardar("aprob",{correo:a.correo,nombre:a.nombre},nuevo,datos,a.nombre,[datos.correo?`Correo: ${a.correo} → ${nuevo.correo}`:"",datos.rol?`Rol: ${a.rol==="cont"?"Contabilidad":"Jefatura"} → ${nuevo.rol==="cont"?"Contabilidad":"Jefatura"}`:""].filter(Boolean).join("; "))}
    else await rdColGuardar("aprob",null,nuevo,{nombre:nuevo.nombre,correo:nuevo.correo,rol:nuevo.rol},nuevo.nombre,"agregado como aprobador");
    return true}
  return false}

function askVal(title,msg,ok,html){return new Promise(res=>{
  const m=document.createElement("div");m.className="modal";
  m.innerHTML=`<div class="sheet" role="alertdialog" aria-modal="true" aria-label="${esc(title)}"><h3>${esc(title)}</h3>${msg?`<p>${esc(msg)}</p>`:""}${html||""}<div class="btns"><button class="btn" data-m="no">Cancelar</button><button class="btn pri" data-m="yes" style="flex:1">${esc(ok)}</button></div></div>`;
  document.body.appendChild(m);document.body.style.overflow="hidden";
  const done=v=>{m.remove();document.body.style.overflow="";res(v)};
  m.addEventListener("click",e=>{e.stopPropagation();const a=e.target.dataset&&e.target.dataset.m;if(a==="yes"){const o={};m.querySelectorAll("[data-v]").forEach(x=>{o[x.dataset.v]=x.value});done(o)}else if(a==="no"||e.target===m)done(null)});
  const f=m.querySelector("[data-v]")||m.querySelector('[data-m="yes"]');if(f)f.focus()})}
async function rdClick(A,b){
  if(/^rdSf/.test(A)&&await sfClick(A,b))return true; /* v291: fondos pedidos en la app */
  if(/^rdKm/.test(A)&&await kmClick(A,b))return true; /* v245 */
  if(/^rd(Col|Apr(Nuevo|Ed)$)/.test(A)&&await rdColClick(A,b))return true; /* v117: colaboradores y aprobadores */
  if(A==="rdAutoCont"){if(!esAdmin())return true;const on=!rdAutoCont();
    if(on&&!await ask("¿Activar la revisión de las propias rendiciones?","Quien es de Contabilidad podrá revisar, aprobar y contabilizar también su propia rendición. Queda anotado en cada una. Apágalo cuando vuelva la persona que falta.","Activar"))return true;
    try{await rdMaeGuardar(n=>{n.autoCont={on,por:yo(),hora:new Date().toISOString()}});toast(on?"Contabilidad ya puede revisar sus propias rendiciones.":"Listo: cada rendición la vuelve a revisar otra persona.")}
    catch(e){toast("No se pudo guardar: "+errMsg(e))}render();return true}
  if(A==="rdColTopeCfg"){if(!(esAdmin()||esContab()))return true; /* v225 */
    const o=await askVal("Tope de colación","Monto por persona al día. Se aplica a las rendiciones que todavía no están aprobadas.","Guardar",`<div class="f"><label for="cTp">Monto por persona ($)</label><input id="cTp" data-v="monto" inputmode="numeric" value="${colTope()}"></div>`);
    if(!o)return true;const m=+String(o.monto||"").replace(/[^\d]/g,"");if(!(m>0)){toast("Escribe un monto mayor que cero.");return true}
    try{await rdMaeGuardar(n=>{n.topeCol=Object.assign({},n.topeCol,{monto:m,por:yo(),hora:new Date().toISOString()})});toast(`Tope de colación: ${fmtP(m)} por persona al día.`)}
    catch(e){toast("No se pudo guardar: "+errMsg(e))}render();return true}
  if(A==="rdRecVer"){rdRecVer();return true}
  if(A==="rdRecProbar"){rdRecProbar();return true}
  if(A==="rdVerPdf"){if(rdd&&rdv)await rdAbrirPdf(rdv,rdd);return true}
  if(A==="rdAnt"){await flush();go("rdant");window.scrollTo(0,0);return true} /* v303 */
  if(A==="rd"&&view==="rdv"&&rdv&&rdv.id===RD_ANT){await flush();rdv=null;rdd=null;go(RD_ANTV);return true}
  if(A==="rd"){const deCont=!!RC_COLA&&(view==="rdv"||view==="rdd");RD_ANT="";RC_COLA="";await flush();rdv=null;rdd=null;await rdPurgarVacias();if(deCont)rdTab="cont";else if(rendVals().some(r=>!r.anulada&&puedeJefatura(r))||sfPorAprobar().length)rdTab="jef";go("rd");return true} /* v207: lo que espera su aprobación, primero; v306: desde Contabilidad se vuelve a Contabilidad */
  if(A==="rdTab"){rdTab=b.dataset.t;rdContF="";render();return true}
  if(A==="rdPagosXlsx"){await rdPagosXlsx();return true} /* v209 */
  if(A==="rdPagosReint"){FD.errT=null;FD.intentoT=1;fdTraer(true,false,true);return true}
  if(A==="rdRcPaso"){rdContF=b.dataset.f||"";render();return true} /* v306 */
  if(A==="rdRcAb"){const k=b.dataset.k;RC_AB.has(k)?RC_AB.delete(k):RC_AB.add(k);render();const o=[...document.querySelectorAll("[data-a=rdRcAb]")].find(x=>x.dataset.k===k);if(o)o.focus({preventScroll:true});return true}
  if(A==="rdHis"){await flush();go("rdhis");window.scrollTo(0,0);return true}
  if(A==="rdMae"){go("rdm");return true}
  if(A==="rdPick"){if(rdv&&rdd&&!rdRO(rdv))rdPick(b.dataset.f);return true}
  if(A==="rdUsarRut"){if(rdv&&rdd&&!rdRO(rdv))rdSetCampo("rut",b.dataset.v);return true}
  if(A==="rdIrCampo"){rdIrCampo(b.dataset.c);return true}
  if(A==="rdOrgsFinn"){await rdOrgsFinnegans(false);return true}
  if(A==="rdMaeColab"){if(!window.XLSX)return true;await compartirBlob(new Blob([rdMaeColabXlsx()],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),"Colaboradores_y_Aprobaciones.xlsx","Excel listo.");return true}
  if(A==="rdMaeCat"){if(!window.XLSX)return true;await compartirBlob(new Blob([rdMaeCatXlsx()],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),"Catalogo_Tipos_de_Gasto.xlsx","Excel listo.");return true}
  if(A==="rdNueva"){const p=b.dataset.p,cs=colabsDeCuenta();let c=null;
    if(cs.length>1){const libres=cs.filter(x=>!rdAbiertaDe(p,x));const o=await askVal("¿Quién rinde?","Esta cuenta la usan varias personas. Cada una tiene su propia rendición del mes.","Empezar",`<div class="f"><label for="rdQuien">Persona</label><select id="rdQuien" data-v="rut">${(libres.length?libres:cs).map(x=>`<option value="${esc(x.rut)}">${esc(x.nombre)}</option>`).join("")}</select></div>`);if(!o)return true;c=colabPorRut(o.rut)||cs[0]}
    else if(cs.length===1)c=cs[0];
    await rdPurgarVacias();
    /* v111: la rendición nueva se guarda al agregar el primer documento (rdAgregarDoc); si se sale antes, no queda nada */
    let r=rdAbiertaDe(p,c);if(!r){const n=rdSiguienteN(p,c);r=nuevaRend(p,c);if(n>1)r.n=n;if(n>1)toast(`Rendición N°${n} de ${periodoTxt(p).toLowerCase()} creada.`)}rdv=r;go("rdv");
    if(sfDebePreguntar(r))setTimeout(async()=>{if(rdv!==r)return;const x=await sfHoja(r);if(x!==null&&rdv===r){r.fondoId=x;if(Object.keys(r.docs||{}).length)rdTouch();render()}},350); /* v291 */
    return true}
  if(A==="rdAbrir"){await flush();const r=REND[b.dataset.id];if(!r)return true;RD_ANT=view==="rdant"||view==="rdhis"?r.id:"";if(RD_ANT)RD_ANTV=view;RC_COLA=((view==="rd"&&rdTab==="cont")||(view==="rdv"&&RC_COLA))&&["enviada","revcont","aprobada"].includes(r.estado)?r.id:""; /* v306 */rdv=r;RD_COLA=null;if(!rdv.docs)rdv.docs={};rdd=null;go("rdv");return true}
  if(A==="rdAbrirDoc"){await flush();const r=REND[b.dataset.id];if(!r)return true;rdv=r;RD_COLA=null;if(!rdv.docs)rdv.docs={};const d=rdv.docs[b.dataset.k];RD_ELIGE=null;rdd=d||null;go(d?"rdd":"rdv");return true} /* v257: desde el resumen, directo al documento */
  if(A==="rdRmMenu"){if(rdv)rmMenu(rdv);return true} /* v314 */
  if(A==="rdRvAsi"){if(rdv){const v=b.dataset.v;RV_ASI=v==="doc"?"":rdv.id;render();if(v==="1"){const x=document.querySelector(".rvv .ds-pestanas");if(x)x.scrollIntoView({block:"center"})}}return true}
  if(A==="rdRvLin"){if(rdv){const k=rdv.id+"|"+b.dataset.i;RV_LIN=RV_LIN===k?"":k;render()}return true}
  if(A==="rdRvRev"){if(rdv){RV_REV=rdv.id;render()}return true}
  if(A==="rdDoc"){const d=rdv&&rdv.docs[b.dataset.k];if(!d)return true;RD_ELIGE=null;rdd=d;go("rdd");return true}
  if(A==="rdTopeDia"){if(rdv)colHoja(rdv,b.dataset.f);return true} /* v298 */
  if(A==="rdIrDoc"){if(b.closest("#rddbar"))rdPasa(rdd);await rdIrDoc(b.dataset.k);return true}
  if(A==="rdVolver"){await flush();RD_ELIGE=null;rdd=null;RD_COLA=null;go("rdv");return true}
  if(A==="rdGuardarBorr"){const r=rdv;if(!r||!editaPersona(r))return true;await flush();const id=r.id,dev=r.estado==="observada"; /* v260: dice que se guardó */
    rdv=null;rdd=null;RD_COLA=null;rdTab="mias";go("rd");toast(dev?"Cambios guardados. Recuerda reenviarla cuando esté lista.":"Rendición guardada como borrador. Puedes seguir cuando quieras.",4500);esperarFotos(id);return true}
  if(A==="rdReleer"){if(!rdd)return true;if(editaPersona(rdv)){rdd.revisadoManual=false;await leerDoc(rdv,rdd)}else if(rdRevLee(rdv))await leerDoc(rdv,rdd);return true} /* v236: también Contabilidad */
  if(A==="rdReleerTodo"){const r=rdv;if(!r||!(editaPersona(r)||rdRevLee(r)))return true;const L=docsLecFallo(r);if(!L.length)return true;toast(L.length===1?"Leyendo la foto…":`Leyendo ${L.length} fotos…`);
    for(const d of L){if(r.docs[d.k]===d)await leerDoc(r,d)}const n=L.filter(d=>d.lectura&&d.lectura.estado==="ok").length;
    toast(n===L.length?(n===1?"Listo: se leyó la foto.":`Listo: se leyeron las ${n} fotos.`):`Se leyeron ${n} de ${L.length}. Las otras: escribe los datos con «Corregir datos».`,6000);if(view==="rdv"&&rdv===r)render();return true}
  if(A==="rdPers"){if(rdv&&rdd)colPersHoja(rdv,rdd);return true} /* v238 */
  if(A==="rdQuitComp"){if(rdv)quitComp(rdv,+b.dataset.i);return true} /* v235 */
  if(A==="rdDupComp"){if(rdv)dupVer(rdv,b.dataset.k);return true} /* v234 */
  if(A==="rdDupOtro"){const d=rdv&&rdv.docs[b.dataset.k];if(d)dupOtro(rdv,d);return true} /* v233 */
  if(A==="rdDelDoc"){if(!editaPersona(rdv))return true;const d=rdv.docs[b.dataset.k];if(!d)return true;/* v148: deshacer en vez de confirmar; la foto y el PDF se borran de verdad al terminar el plazo */
    const r=rdv;delete r.docs[d.k];rdd=null;rdTouch();go("rdv");
    deshacer("Documento eliminado.",()=>{if(rdv!==r||view!=="rdv")return;r.docs[d.k]=d;rdTouch();render()},()=>{if(d.foto)borrarFotoRef(d.foto);rdQuitarPdf(d)});return true}
  if(A==="rdEnviar"){if(!editaPersona(rdv))return true;await rdDupSrvRevisar(rdv,true); /* v232 */const D=docsDe(rdv);if(!D.length)return true;
    if(sfDebePreguntar(rdv)){const x=await sfHoja(rdv);if(x===null)return true;rdv.fondoId=x;rdTouch();render()} /* v291; v294: pregunta siempre (a quien tiene fondos) */const inc=D.filter(d=>!docCompleto(rdv,d)).length;if(inc){toast(`Faltan datos en ${inc} ${inc===1?"documento":"documentos"}.`);return true}
    /* v193: sin la lista de colaboradores (no se pudo leer _maestros) no se sabe quién aprueba: no se envía, para que la
       rendición no pase directo a Contabilidad saltándose a la jefatura */
    if(!colabs().length){if(await ask("Todavía no se puede enviar","La app no ha podido leer la lista de colaboradores, así que no sabe quién aprueba tu rendición. Con señal, toca «Sincronizar» y vuelve a enviar. Si sigue igual, pide ayuda a TI. Tus documentos quedan guardados.","Sincronizar",false,"","Cerrar"))pull(true);return true}
    const c=colabDe(rdv);let j=c?jefaturaDe(c):null;if(j&&j.correo&&(j.correo===meCorreo()||correosDe(c).includes(j.correo)))j=null;
    const devCont=rdv.estado==="observada"&&rdv.devueltaEn==="revcont"&&!!rdv.aprobJef,cambio=devCont&&rdCambioDesdeDev(rdv); /* v133 (M-14) */
    const vuelveCont=devCont&&!cambio,eraObs=rdv.estado==="observada";
    const adv=D.reduce((n,d)=>n+docAdvertencias(rdv,d).filter(m=>!esDupMsg(m)&&!esNoBolMsg(m)&&!esNumMsg(m)&&!esMonMsg(m)).length,0),nDup=D.filter(d=>!d.noDup&&docAdvertencias(rdv,d).some(esDupMsg)).length; /* v189 */
    const nNB=D.filter(d=>docAdvertencias(rdv,d).some(esNoBolMsg)).length,nNum=D.filter(d=>docAdvertencias(rdv,d).some(esNumMsg)).length; /* v202 */
    const quienRev=vuelveCont?"Vuelve a revisión de Contabilidad, que recibirá un aviso por correo.":cambio&&j&&j.correo?`Como agregaste, quitaste o cambiaste el monto de documentos, vuelve a aprobación de ${j.nombre} (le llegará un aviso por correo) y después la revisa Contabilidad.`:j&&j.correo?`La aprueba ${j.nombre} (le llegará un aviso por correo) y después la revisa Contabilidad.`:sinJefDecidida(c)?"No tienes jefatura: la revisa Contabilidad, que recibirá un aviso por correo.":"No tienes jefatura en la lista de colaboradores: Contabilidad recibirá un aviso para asignarla y después la aprueba tu jefatura.";
    if(!(await ask(vuelveCont?"¿Reenviar la rendición?":"¿Enviar a aprobación?",`${D.length} ${D.length===1?"documento":"documentos"} por ${fmtP(totalRend(rdv))}. ${quienRev}${nDup?` Hay ${nDup===1?"un posible duplicado":`${nDup} posibles duplicados`}: revisa que no sea el mismo gasto dos veces.`:""}${nNB?` ${nNB===1?"Un documento no es":`${nNB} documentos no son`} boleta ni factura: Contabilidad decide si ${nNB===1?"lo acepta":"los acepta"}.`:""}${nNum?` Revisa el N° de ${nNum===1?"un documento":`${nNum} documentos`} (se repite con otro total).`:""}${adv?` Hay ${adv} ${adv===1?"dato en blanco":"datos en blanco"} que quien revisa podrá completar.`:""} Después de enviar no se puede modificar hasta que la revisen.`,"Enviar")))return true;
    if(!vuelveCont){rdv.jefatura=j;delete rdv.aprobJef}
    /* v199: sin jefatura con correo, la rendición espera en Contabilidad a que se le asigne una (antes, v74, pasaba directo a
       revisión contable). Solo con «Sin jefatura» elegida en la lista sigue pasando directo. */
    const sinJ=!vuelveCont&&!(j&&j.correo),directo=sinJ&&sinJefDecidida(c);
    delete rdv.aprobCont;rdv.estado=vuelveCont||directo?"revcont":"enviada";rdv.enviada=today();rdv.comentario="";delete rdv.devueltaEn;delete rdv.huellaDev;D.forEach(d=>{d.estadoRev=undefined;d.obsRev="";delete d.obsCampo;delete d.obsValor});rdHist(rdv,vuelveCont?"reenviada a Contabilidad":directo?"enviada directo a Contabilidad (sin jefatura)":"enviada",cambio?"cambió documentos después de la devolución de Contabilidad":sinJ&&!directo?"sin jefatura asignada":"");rdv.actualizado=new Date().toISOString();await saveRend(rdv);render();esperarFotos(rdv.id);rdAvisar(rdv,vuelveCont?"reenvCont":"enviada",vuelveCont||directo?"Rendición enviada a Contabilidad.":sinJ?"Rendición enviada. Contabilidad asignará tu jefatura.":"Rendición enviada a aprobación.",{corregida:eraObs}).catch(e=>console.warn("correo",e));return true}
  if(A==="rdRestaurar"){const r=rdv;if(!r||!r.anulada||!esContab())return true;
    if(!(await ask("¿Restaurar esta rendición?","Vuelve a las listas, al fondo por rendir y al Excel, en el estado que tenía. Queda registrado en el historial.","Restaurar")))return true;
    const x=r.anulada;delete r.anulada;rdHist(r,"restaurada",x&&x.motivo?"estaba "+(x.eliminada?"eliminada":"anulada")+": "+x.motivo:"");r.actualizado=new Date().toISOString();await saveRend(r);render();toast("Rendición restaurada.");
    if(r.estado!=="borrador"&&DB&&navigator.onLine!==false)subirExcel("rend:"+r.periodo,false,()=>rdXlsxUpload(r.periodo)).catch(e=>console.warn("excel rendición",e));return true}
  if(A==="rdEliminar"||A==="rdAnular"){const r=rdv,el=A==="rdEliminar";if(!(el?rdPuedeEliminar(r):rdPuedeAnular(r)))return true;
    const D=docsDe(r),nd=`${D.length} ${D.length===1?"documento":"documentos"}`;
    let mot="";const leer=()=>{const x=document.querySelector("#motAn");if(x)mot=x.value.trim()};document.addEventListener("input",leer,true);
    let ok;try{ok=await ask(el?"¿Eliminar esta rendición?":"¿Anular esta rendición?",
      el?`${D.length?`Se quita con ${D.length===1?"su documento":`sus ${nd}`} (${fmtP(totalRend(r))}). `:""}Deja de aparecer en tus rendiciones y en el fondo por rendir. No se puede deshacer.`
        :`La rendición de ${r.persona&&r.persona.nombre||"sin nombre"} (${nd}, ${fmtP(totalRend(r))}) sale de las listas, del fondo por rendir y del Excel. Queda registrada con el motivo y tu nombre.`,
      el?"Eliminar":"Anular",true,`<div class="f"><label for="motAn">Motivo${el?" (opcional)":""}</label><input id="motAn"${el?"":' data-obl="3"'} placeholder="Ej.: rendición de prueba"></div>`)}
    finally{leer();document.removeEventListener("input",leer,true)}
    if(!ok)return true;const enExcel=r.estado!=="borrador";
    r.anulada=Object.assign({por:yo(),fecha:today(),motivo:mot},el?{eliminada:true}:{});rdHist(r,el?"eliminada por quien rinde":"anulada",mot);
    r.actualizado=new Date().toISOString();await saveRend(r);go("rd");toast(el?"Rendición eliminada.":"Rendición anulada.");
    if(enExcel&&DB&&navigator.onLine!==false)subirExcel("rend:"+r.periodo,false,()=>rdXlsxUpload(r.periodo)).catch(e=>console.warn("excel rendición",e));
    return true}
  /* v179 (quien rinde): corregir desde la tarjeta, sin abrir el formulario completo */
  if(A==="rdCorregir"){if(!rdd||rdRO(rdv))return true;const d=rdd,c=b.dataset.c||"",fac=d.tipo==="factura"||num(d.neto)||num(d.iva);
    const tipos=TIPOS_RENDIR.includes(d.tipo)?TIPOS_RENDIR:TIPOS_RENDIR.concat(d.tipo?[d.tipo]:[]);
    const pr=askVal("Corregir datos","Compara con la foto y cambia solo lo que esté distinto.","Guardar",`
      <div class="f"><label for="cTd">Tipo de documento</label><select id="cTd" data-v="tipo">${d.tipo?"":`<option value="">Elegir</option>`}${tipos.map(k=>`<option value="${esc(k)}" ${d.tipo===k?"selected":""}>${esc(TIPO_DOC[k]||k)}${TIPOS_RENDIR.includes(k)?"":" (no sirve para rendir)"}</option>`).join("")}</select></div>
      <div class="f"><label for="cEm">Emisor (comercio o proveedor)</label><input id="cEm" data-v="emisor" value="${esc(d.emisor||"")}" autocomplete="off"></div>
      <div class="grid2 g2m"><div class="f"><label for="cRut">RUT del emisor</label><input id="cRut" data-v="rut" value="${esc(d.rut||"")}" placeholder="76.123.456-7" autocapitalize="characters" autocomplete="off"></div>
        <div class="f"><label for="cFol">N° de boleta</label><input id="cFol" data-v="folio" value="${esc(d.folio||"")}" inputmode="numeric" autocomplete="off"></div></div>
      <div class="grid2 g2m"><div class="f"><label for="cFe">Fecha</label><input id="cFe" type="date" data-v="fecha" value="${esc(d.fecha||"")}"></div>
        <div class="f"><label for="cTot">Total ($)</label><input id="cTot" data-v="total" inputmode="numeric" value="${d.total?esc(fmtN(num(d.total),0)):""}" autocomplete="off"></div></div>
      ${fac?`<div class="grid2 g2m"><div class="f"><label for="cNe">Neto ($)</label><input id="cNe" data-v="neto" inputmode="numeric" value="${d.neto?esc(fmtN(num(d.neto),0)):""}" autocomplete="off"></div>
        <div class="f"><label for="cIva">IVA ($)</label><input id="cIva" data-v="iva" inputmode="numeric" value="${d.iva?esc(fmtN(num(d.iva),0)):""}" autocomplete="off"></div></div>`:""}`);
    const hoja=document.querySelector(".modal:last-of-type .sheet");if(hoja)hoja.classList.add("rdhoja");
    if(c)setTimeout(()=>{const x=document.querySelector(".modal #"+c);if(x){try{x.focus();if(x.select)x.select()}catch(e){}}},80);
    const o=await pr;if(!o)return true;let cambio=false;Object.entries(o).forEach(([f,v])=>{if(rdPoner(d,f,v))cambio=true});
    if(cambio)rdTouch();render();return true}
  if(A==="rdDetalle"){if(!rdd||rdRO(rdv))return true;const d=rdd,cat=gastoDe(d);
    const o=await askVal("Detalle del gasto",colSobre(rdv,d)?"Esta colación es de un día que pasa el tope: explica por qué (por ejemplo, con quién fue).":"Qué se compró y para qué.","Guardar",`<div class="f"><label for="cGl">Detalle</label><input id="cGl" data-v="glosa" value="${esc(d.glosa||"")}" maxlength="120" placeholder="${esc(colPh(rdv,d,(cat&&cat.ph)||"Ej.: repuesto para el tractor"))}" autocomplete="off"></div>`);
    if(o&&rdPoner(d,"glosa",o.glosa))rdTouch();render();return true}
  if(A==="rdIrDato"){const c=b.dataset.c;if(!c)return true;const f=document.querySelector(`.rdok [data-dato="${CSS.escape(c)}"]`);
    if(!f){rdIrCampo(c);return true}  /* formulario completo */
    f.scrollIntoView({behavior:"smooth",block:"center"});f.classList.remove("flash");void f.offsetWidth;f.classList.add("flash");setTimeout(()=>f.classList.remove("flash"),1800);
    if(f.tagName==="BUTTON"&&f.dataset.a!=="rdIrCampo")setTimeout(()=>f.click(),550);return true}
  if(A==="rdIrCampo"){rdIrCampo(b.dataset.c);return true}
  /* v179 (quien revisa): revisar desde la barra de abajo */
  if(A==="rdRevIni"){if(!rdv)return true;const D=docsDe(rdv),d=rdv.docs[rdPorHacer(rdv).rev[0]]||D.find(x=>!x.estadoRev)||D[0];if(d)await rdIrDoc(d.k);return true}
  if(A==="rdRevQuitar"){if(!rdd||!rdRevisa(rdv))return true;rdd.estadoRev=undefined;rdd.obsRev="";delete rdd.obsCampo;delete rdd.obsValor;rdTouch();render();return true}
  if(A==="rdRevObs"){if(!rdd||!rdRevisa(rdv))return true;RD_ELIGE=rdd.k;render();const c=document.querySelector(".rdfic.elige");if(c)window.scrollTo({top:c.getBoundingClientRect().top+scrollY-76,behavior:"smooth"});return true}
  if(A==="rdElCancelar"){RD_ELIGE=null;render();return true}
  if(A==="rdRevOk"||A==="rdElDato"){if(!rdd||!rdRevisa(rdv))return true;const r=rdv,d=rdd;
    if(A==="rdElDato"){const campo=b.dataset.v||"",id=RDC_DE_CAMPO[campo],vt=id&&id!=="rdFotoBox"?rdcTexto(r,d,id,false)||"sin dato":"";let txt=d.estadoRev==="obs"&&(d.obsCampo||"")===campo?d.obsRev||"":"";const leer=()=>{const x=document.querySelector("#obsRevIn");if(x)txt=x.value.trim()};document.addEventListener("input",leer,true);let ok;
      try{ok=await ask(id?`Pedir corrección: ${RDC_DATO[id][1]}`:"Pedir corrección",`${vt?`Ahora dice: ${vt}. `:""}La persona lo verá cuando le devuelvas la rendición.`,"Pedir corrección",false,`<div class="f"><label for="obsRevIn">Qué debe corregir</label><input id="obsRevIn" value="${esc(txt)}" placeholder="${esc(OBS_EJ[campo]||"Ej.: no coincide con la boleta")}" maxlength="160" autocomplete="off" data-obl="3" data-oblmsg="Escribe qué debe corregir la persona: es lo que verá en este documento."></div>`)}
      finally{leer();document.removeEventListener("input",leer,true)}
      if(!ok||txt.length<3)return true;d.estadoRev="obs";d.obsRev=txt;RD_ELIGE=null;
      if(campo){d.obsCampo=campo;d.obsValor=rdcValor(r,d,campo)}else{delete d.obsCampo;delete d.obsValor}}
    else{d.estadoRev="ok";d.obsRev="";delete d.obsCampo;delete d.obsValor}
    rdTouch();rdPasa(d);const S=rdSigHacer(r,d),sig=S.sig;
    if(sig)await rdIrDoc(sig);
    else{await flush();rdd=null;RD_COLA=null;go("rdv");const nO=docsDe(r).filter(x=>x.estadoRev==="obs").length;
      toast(nO?`Revisaste todos: ${nO} por corregir. Toca «Devolver» para que ${nO===1?"lo":"los"} corrijan.`:S.mal.length?`${S.mal.length===1?"Queda 1 documento":`Quedan ${S.mal.length} documentos`} por corregir.`:"Revisaste todos los documentos. Ya puedes aprobar.",6000)}
    return true}
  if(A==="rdRev"){if(!rdd||!(puedeJefatura(rdv)||puedeContab(rdv)))return true;rdd.estadoRev=b.dataset.v;if(rdd.estadoRev==="ok"){rdd.obsRev="";delete rdd.obsCampo;delete rdd.obsValor}rdTouch();render();return true}
  /* v115: siempre activo y siempre con comentario para la persona (lo ve en su rendición, en «Para hoy» y en el correo) */
  if(A==="rdDevolver"){if(!(puedeJefatura(rdv)||puedeContab(rdv)))return true;const D=docsDe(rdv);const obs=D.filter(d=>d.estadoRev==="obs");
    {const sinT=obs.find(d=>String(d.obsRev||"").trim().length<3); /* v180: sin texto, la persona no sabría qué corregir */
      if(sinT){rdd=sinT;DIS_EDK=null;go("rdd");toast("Falta escribir qué debe corregir en este documento: toca «Pedir corrección».");return true}}
    let com="";const leer=()=>{const el=document.querySelector("#motAn");if(el)com=el.value.trim()};document.addEventListener("input",leer,true);
    let ok;try{ok=await ask(obs.length?"¿Devolver para corregir?":"¿Devolver la rendición?",obs.length?`${obs.length} ${obs.length===1?"documento por corregir":"documentos por corregir"}. La persona recibirá un aviso por correo con tu comentario y podrá corregir y reenviar.`:"Ningún documento está marcado con «Pedir corrección»: se devuelve la rendición completa. La persona recibirá un aviso por correo con tu comentario y podrá corregir y reenviar.","Devolver",true,`<div class="f"><label for="motAn">Comentario para ${esc((rdv.persona&&rdv.persona.nombre)||"quien rinde")}</label><input id="motAn" placeholder="Ej.: faltan boletas de combustible del viaje del 12"></div>`)}finally{leer();document.removeEventListener("input",leer,true)}
    if(!ok)return true;if(!com){toast("Escribe un comentario para la persona: es lo que verá al abrir su rendición.");return true}
    if(rdv.estado==="revcont")rdv.huellaDev=rdHuella(rdv);else delete rdv.huellaDev; /* v133 (M-14) */
    rdv.devueltaEn=rdv.estado;if(rdv.devueltaEn==="revcont"&&obs.length)(rdv.rechazos=rdv.rechazos||[]).push({fecha:new Date().toISOString(),por:yo(),docs:obs.map(d=>d.k)}); /* v267: para el indicador */rdv.estado="observada";rdv.comentario=com;rdv.revisadaPor=yo();if(rdv.devueltaEn==="enviada")delete rdv.aprobJef;delete rdv.aprobCont;rdHist(rdv,"devuelta",rdv.comentario);rdv.actualizado=new Date().toISOString();await saveRend(rdv);const rr=rdv;go("rd");rdAvisar(rr,"devuelta","Rendición devuelta.").catch(e=>console.warn("correo",e));return true}
  if(A==="rdPickAj"){if(!rdd||!puedeContab(rdv))return true;const f=b.dataset.f,base=imputar(rdv,rdd,true),bk={cuenta:"cuenta",producto:"prod",partida:"part",tercero:"ter"}[f];
    pickAj(f,{actual:(rdd.aj||{})[f]||"",base:base[bk]||"",onPick:v=>{rdd.aj=rdd.aj||{};if(v&&v!==String(base[bk]||""))rdd.aj[f]=v;else delete rdd.aj[f];if(!Object.keys(rdd.aj).length)delete rdd.aj;rdTouch();const keep=window.scrollY;render();window.scrollTo(0,keep)}});return true}
  if(A==="rdAjLin"){if(!puedeContab(rdv))return true;const l=rdAsiento(rdv).lineas[+b.dataset.i];if(l&&l.nc){toast("La nota de crédito sigue al documento que rebaja: cambia la imputación en ese documento.");return true}if(l)rdAjLinea(rdv,l);return true}
  if(A==="rdNcRef"){ncElegir();return true} /* v230 */
  if(A==="rdAprobarJef"){if(!puedeJefatura(rdv))return true;const D=docsDe(rdv);if(D.some(d=>d.estadoRev==="obs")){toast("Hay documentos por corregir: devuélvela o quita esa marca.");return true}
    if(!(await ask("¿Aprobar la rendición?",`${D.length} ${D.length===1?"documento":"documentos"} por ${fmtP(totalRend(rdv))} de ${rdv.persona.nombre}. Pasa a revisión de Contabilidad, que recibirá un aviso por correo.`,"Aprobar")))return true;
    D.forEach(d=>{d.estadoRev=undefined});rdv.aprobJef={por:yo(),fecha:today()};rdv.estado="revcont";rdHist(rdv,"aprobada por jefatura");rdv.actualizado=new Date().toISOString();await saveRend(rdv);const rr=rdv;go("rd");rdAvisar(rr,"aprobJef","Rendición aprobada; pasa a Contabilidad.").catch(e=>console.warn("correo",e));return true}
  if(A==="rdAprobarCont"){if(!puedeContab(rdv))return true;const D=docsDe(rdv);if(D.some(d=>d.estadoRev==="obs")){toast("Hay documentos por corregir: devuélvela o quita esa marca.");return true}
    const As=rdAsiento(rdv);if(As.bloq){toast("Hay cosas por corregir en el asiento.");render();return true}
    const nr=As.al.filter(a=>a.n==="r").length;
    if(!(await ask("¿Aprobar la imputación?",`Asiento de ${fmtP(As.debe)} con ${As.lineas.length} líneas${nr?` y ${nr} ${nr===1?"alerta revisada":"alertas revisadas"}`:""}. ${As.pend?`Falta crear en Finnegans: ${As.al.filter(a=>a.n==="p").map(a=>`${a.nombre} (${a.rut})`).join(", ")}; se podrá contabilizar cuando exista.`:"Queda lista para contabilizar en FinnegansGO."} ${rdv.persona&&rdv.persona.nombre?primerNombre(rdv.persona.nombre)+" recibirá un aviso por correo.":""}`,"Aprobar")))return true;
    D.forEach(d=>{d.estadoRev="ok"});rdv.aprobCont={por:yo(),fecha:today()};if(esPropia(rdv))rdv.aprobCont.propia=true;rdv.asiento={lineas:As.lineas.map(l=>({lado:l.lado,cuenta:l.cuenta,prod:l.prod,part:l.part,centro:l.centro,ter:l.ter,bu:l.bu,monto:l.monto,glosa:l.glosa})),fecha:As.fecha,desc:As.desc,debe:As.debe};rdv.estado="aprobada";rdHist(rdv,rdv.aprobCont.propia?"aprobada por Contabilidad (su propia rendición)":"aprobada por Contabilidad");rdv.actualizado=new Date().toISOString();await saveRend(rdv);const rr=rdv;go("rd");rdAvisar(rr,"aprobada","Imputación aprobada.").catch(e=>console.warn("correo",e));pdfMarca("rend:"+rr.id); /* v312 */if(DB&&navigator.onLine!==false)setTimeout(()=>rdArchivos(rr,true),2500);return true}
  if(A==="rdReabrir"){if(!puedeContabilizar(rdv))return true;const ex=rdv.exportada;
    if(!(await ask("¿Volver a revisión contable?",`Podrás corregir la imputación y aprobarla de nuevo.${ex?` Ya se exportó a Excel el ${fmtD(ex.fecha)}: si ya está cargada en FinnegansGO, corrígela también allá, porque al aprobarla de nuevo vuelve a salir en el Excel.`:""}`,"Volver a revisión")))return true;
    rdv.estado="revcont";delete rdv.aprobCont;delete rdv.exportada; /* v133 (A-07) */rdHist(rdv,"vuelve a revisión contable",ex?"estaba exportada: "+(ex.archivo||""):"");rdv.actualizado=new Date().toISOString();await saveRend(rdv);render();return true}
  if(A==="rdFinnEnviar"){await rdFinnEnviar();return true} /* v163 */
  if(A==="rdFinnAdj"){if(!rdv||!rdPuedeAdjuntar(rdv)||RD_FINN)return true; /* v182 */
    if(navigator.onLine===false){toast("Necesita señal para adjuntar en FinnegansGO.");return true}
    const id=rdv.id;toast("Revisando los últimos cambios en OneDrive…");await rdTraerUltimo();{const t=$(".toast");if(t)t.remove()}
    const r=REND[id]||rdv;if(rdv&&rdv.id===id)rdv=r;const n=rdAdjFaltan(r).length;
    if(!n){toast("Ya están todos adjuntos.");render();return true}
    if(!(await ask("¿Adjuntar en FinnegansGO?",`Se ${n===1?"sube 1 archivo":`suben ${n} archivos`} al asiento${r.contab&&r.contab.asiento?" "+r.contab.asiento:""}: ${rdAdjFaltan(r).map(x=>x.k==="resumen"?"el resumen":x.nombre).slice(0,4).join(", ")}${n>4?"…":""}.`,"Adjuntar")))return true;
    await rdFinnAdjuntar(r,false);return true}
  if(A==="rdContabilizar"){if(!puedeContabilizar(rdv))return true;const o=await askVal("¿Marcar como contabilizada?","Hazlo cuando el asiento ya esté cargado en FinnegansGO.","Marcar contabilizada",`<div class="f"><label for="rdAsN">N° de asiento en FinnegansGO (opcional)</label><input id="rdAsN" data-v="asiento" inputmode="numeric"></div>`);if(!o)return true;
    rdv.estado="contabilizada";rdv.contab={asiento:String(o.asiento||"").trim(),fecha:today(),por:yo()};rdHist(rdv,"contabilizada",rdv.contab.asiento);rdv.actualizado=new Date().toISOString();await saveRend(rdv);rdArchivos(rdv); /* v281: PDF con el asiento */render();exito("Rendición contabilizada","");return true}
  if(A==="rdContabTodas"){if(!esContab())return true;const L=rendVals().filter(r=>!r.anulada&&r.estado==="aprobada"&&r.exportada);if(!L.length)return true;
    if(!(await ask("¿Marcar como contabilizadas?",`${L.length} ${L.length===1?"rendición exportada":"rendiciones exportadas"} a Excel. Hazlo cuando ya estén cargadas en FinnegansGO.`,"Marcar contabilizadas")))return true;
    for(const r of L){r.estado="contabilizada";r.contab={asiento:"",fecha:today(),por:yo()};rdHist(r,"contabilizada");r.actualizado=new Date().toISOString();await saveRend(r)}
    L.forEach(r=>pdfMarca("rend:"+r.id)); /* v312 */L.forEach((r,i)=>setTimeout(()=>rdArchivos(r,true),1500+i*4000)); /* v281: el PDF de cada una, como contabilizada */render();toast(`${L.length} ${L.length===1?"rendición contabilizada":"rendiciones contabilizadas"}.`);return true}
  if(A==="rdImpUna"){if(!esContab()||!rdv)return true;const As=rdAsiento(rdv);if(As.bloq){toast("El asiento tiene cosas por corregir.");return true}
    /* v133 (A-07): descargar de nuevo una ya exportada o contabilizada pide confirmar */
    if(rdv.estado==="contabilizada"&&!(await ask("¿Descargar de nuevo?",`Esta rendición ya está contabilizada en FinnegansGO${rdv.contab&&rdv.contab.asiento?` (asiento ${rdv.contab.asiento})`:""}. No la cargues otra vez.`,"Descargar de nuevo")))return true;
    if(rdv.estado==="aprobada"&&rdv.exportada&&!(await ask("¿Descargar de nuevo?",`Esta rendición ya se exportó el ${fmtD(rdv.exportada.fecha)} (${rdv.exportada.archivo||"Excel"}). Si ya está cargada en FinnegansGO, no la cargues otra vez.`,"Descargar de nuevo")))return true;
    await rdExportarListas([rdv],rdv.estado==="aprobada");return true}
  if(A==="rdImpTodas"){if(!esContab())return true;const L=rendVals().filter(r=>!r.anulada&&r.estado==="aprobada"&&!r.exportada&&!rdAsiento(r).bloq).sort((a,b)=>String(a.periodo).localeCompare(String(b.periodo))||String(a.persona&&a.persona.nombre).localeCompare(String(b.persona&&b.persona.nombre)));await rdExportarListas(L,true,true);return true}
  if(A==="rdPdf"){const r=REND[b.dataset.id];if(r)await rdPdf(r);return true}
  if(A==="rdXlsx"){const r=REND[b.dataset.id];if(!r)return true;await flush();const buf=rdXlsxBuild(r.periodo,r.id);await compartirBlob(new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),`Rendicion_${r.periodo}_${limpiaNombre(r.persona?r.persona.nombre:"").replace(/\s+/g,"_")}${(r.n||1)>1?"_"+r.n:""}.xlsx`,"Excel listo.",carpetaRend(r));return true}
  /* v166: Excel de todas las rendiciones de un rango de meses (Contabilidad) */
  if(A==="rdXlsxRango"){if(!esContab())return true;
    const pers=[...new Set(rendVals().filter(r=>r&&!r.anulada&&/^\d{4}-\d{2}$/.test(String(r.periodo||""))).map(r=>r.periodo))].sort();
    if(!pers.length){toast("Todavía no hay rendiciones.");return true}
    const p0=pers[0],p1=pers[pers.length-1];
    const o=await askVal("Excel de rendiciones","Todas las rendiciones de esos meses, de todas las personas, con quién las aprobó y cómo se contabilizaron.","Armar Excel",
      `<div class="btns" style="gap:10px"><div class="f" style="flex:1"><label for="rxDesde">Desde</label><input id="rxDesde" type="month" data-v="desde" value="${p0}" min="${p0}" max="${p1}"></div><div class="f" style="flex:1"><label for="rxHasta">Hasta</label><input id="rxHasta" type="month" data-v="hasta" value="${p1}" min="${p0}" max="${p1}"></div></div><p class="note">Por defecto, de la primera a la última rendición que hay en la app (${periodoTxt(p0)} a ${periodoTxt(p1)}).</p>`);
    if(!o)return true;
    let d=/^\d{4}-\d{2}$/.test(o.desde||"")?o.desde:p0,h=/^\d{4}-\d{2}$/.test(o.hasta||"")?o.hasta:p1;if(d>h)[d,h]=[h,d];
    toast("Revisando los últimos cambios en OneDrive…");const alDia=await rdTraerUltimo();{const t=$(".toast");if(t)t.remove()}
    await flush();
    const RS=rendVals().filter(r=>r&&!r.anulada&&r.periodo>=d&&r.periodo<=h);
    if(!RS.length){toast("No hay rendiciones en esos meses.");return true}
    const nom=d===h?`Rendiciones_${d}.xlsx`:`Rendiciones_${d}_a_${h}.xlsx`;
    await compartirBlob(new Blob([rdXlsxLibro(RS)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),nom,`Excel listo: ${RS.length} ${RS.length===1?"rendición":"rendiciones"} de ${d===h?periodoTxt(d):periodoTxt(d)+" a "+periodoTxt(h)}.${alDia?"":" No se pudieron traer los últimos cambios de OneDrive."}`,["Informes"]);return true}
  if(A==="rdXlsxMes"){const p=b.dataset.p;await flush();const buf=rdXlsxBuild(p);await compartirBlob(new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),`Rendiciones_${p}.xlsx`,"Excel listo.",[p]);return true}
  return false;
}
function rdInput(ev){const t=ev.target;if(!rdv||!rdd)return false;const f=t.dataset.rdf;if(!f)return false;
  if(f==="obsRev"){if(puedeJefatura(rdv)||puedeContab(rdv)){rdd.obsRev=t.value;rdTouch()}return true}
  if(rdRO(rdv))return true;const contab=puedeContab(rdv);
  if(f.startsWith("aj.")){if(!contab)return true;const k=f.slice(3),v=t.value.trim();rdd.aj=rdd.aj||{};if(v)rdd.aj[k]=k==="producto"||k==="partida"?v.toUpperCase():v;else delete rdd.aj[k];if(!Object.keys(rdd.aj).length)delete rdd.aj;rdTouch();if(ev.type==="change")render();return true}
  const antes=rdd[f];
  if(["total","neto","iva"].includes(f)){const v=t.value.replace(/[^\d]/g,"");rdd[f]=v?+v:0}else rdd[f]=t.value;if(f==="glosa")delete rdd.glosaTimbre;
  if(f==="centro")delete rdd.predio;
  if(f==="gasto"){delete rdd.gastoIA;delete rdd.gastoHist;const c=gastoDe(rdd);if(!c||!c.dist)delete rdd.dist;if((rdd.tipo==="vale"||rdd.tipo==="otro")&&esGastoPeaje(rdd))rdd.tipo="peaje"}
  if(contab&&String(antes==null?"":antes)!==String(rdd[f]==null?"":rdd[f])){rdd.orig=rdd.orig||{};if(!(f in rdd.orig))rdd.orig[f]=antes==null?"":antes}
  if(f==="tipo"&&rdd.tipo==="peaje"&&!rdd.gasto&&catalogo().some(c=>c.id===GASTO_PEAJE))rdd.gasto=GASTO_PEAJE;
  if(f==="tipo"&&esNC(rdd))ncAuto(rdv,rdd); /* v230 */
  rdd.revisadoManual=true;rdTouch();
  if(f==="fecha"){rdd.fechaMano=true;rdFechaLuego(t);return true} /* v262: escrita a mano, no se avisa «¿día y mes al revés?» */
  if(ev.type==="change")sinPerderFoco(render);else if(["tipo","centro","gasto","bu","dist"].includes(f))render();return true}
/* v108: la fecha se redibuja al salir del campo. Al escribirla con el teclado (computador), Chrome dispara input/change
   en cuanto el valor es válido y, entre un número y otro, document.activeElement pasa a <body> sin blur: redibujar ahí
   devolvía el cursor al mes y la fecha quedaba mal. Respaldo: si en 3 s ya no está en el campo, se redibuja igual. */
function rdFechaLuego(t){if(t._rdF)return;const fin=()=>{if(!t._rdF)return;clearInterval(t._rdF);t._rdF=0;t.removeEventListener("blur",fin);if(view==="rdd")sinPerderFoco(render)};
  t._rdF=setInterval(()=>{if(!t.isConnected){clearInterval(t._rdF);t._rdF=0;return}if(document.activeElement!==t&&!t.matches(":focus"))fin()},3000);t.addEventListener("blur",fin)}
async function rdChange(ev){const t=ev.target;
  if(t.dataset.rdmae){const files=[...t.files];t.value="";if(files.length)await rdMaeCargar(files);return true}
  if(t.dataset.rdr){if(!puedeContab(rdv))return true;const f=t.dataset.rdr;
    if(f==="fechaAsiento")rdv.fechaAsiento=t.value||"";
    else if(f==="persona"){const c=colabPorRut(t.value);if(!c)return true;rdv.persona=Object.assign({},rdv.persona,{nombre:c.nombre,rut:c.rut});rdHist(rdv,"persona",c.nombre)}
    rdTouch();render();return true}
  if(t.dataset.rdfoto){if(!editaPersona(rdv))return true;const files=[...t.files];t.value="";const ok=files.filter(f=>esImagen(f)||esPdf(f));if(ok.length<files.length)toast(ok.length?"Se omiten los archivos que no son fotos ni PDF.":"Elige fotos o PDF de facturas y boletas.");const R=rdv,ks=[];for(const f of ok)ks.push(await rdAgregarDoc(R,f));rdTrasSubir(R,ks);return true}
  if(t.dataset.rdrefoto){const f=t.files[0];t.value="";if(f&&rdd&&editaPersona(rdv))await rdCambiarDoc(rdv,rdd,f);return true}
  return rdInput(ev)}
/* ---------- v245: kilometraje en vehículo propio ----------
   Benja (25-11-2026): «agregar un tipo de rendición para personas que rinden el uso de su vehículo: marcar en un mapa 2 puntos, y que
   cada persona tenga una tarifa, por ejemplo 350 $/km». Decidió: km por camino calculados por el servidor (OpenRouteService, ruta
   /ruta), sin corregirlos a mano. Es un documento sin boleta (tipo «km»): su «foto» es la imagen del mapa con la ruta, así sirve en el
   PDF, en el Excel y al revisar. Monto = km × la tarifa de la persona (Colaboradores, «Tarifa km»), que queda guardada en el documento. */
const KM_GASTO="kilometraje",KM_LIB="lib/leaflet-1.9.4/",KM_CENTRO=[-40.574,-73.133]; /* Osorno */
const esKm=d=>!!d&&d.tipo==="km";
const kmTarifa=r=>{const c=colabDe(r);const t=c?Math.round(num(c.tarifaKm)):0;return t>0?t:0};
const kmTxt=n=>{n=Math.round(num(n)*10)/10;return n.toLocaleString("es-CL",{minimumFractionDigits:n%1?1:0,maximumFractionDigits:1})};
const kmLinea=d=>{const k=d.km||{};if(!k.o||!k.d)return"";return `${d.glosa?"  · ":""}${k.o.n} – ${k.d.n}${k.hIni?` (${kmHora(k.hIni)} a ${kmHora(k.hFin)})`:""}${k.ida?" (ida y vuelta)":""} · ${kmTxt(k.km)} km x ${fmtP(k.tarifa)}`};
const kmPuede=()=>catalogo().some(t=>t.id===KM_GASTO);
const ICO_KM=`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 16V11l2-5h10l2 5v5"/><path d="M3 16h18v3H3z"/><circle cx="7.5" cy="13.5" r="1"/><circle cx="16.5" cy="13.5" r="1"/></svg>`;
/* v252: viaje registrado con la ubicación del teléfono (Benja, 01-12-2026: obligatorio, solo de A a B, con ida y vuelta).
   «Iniciar viaje» guarda dónde y a qué hora parte; el viaje en curso (KMV) queda en el teléfono aunque se cierre la app.
   «Terminar viaje» guarda la llegada, la app calcula los km por camino y se agrega a la rendición. Ya no se marca a mano. */
const KMV_K="pdh-kmviaje";
function kmVLeer(){try{const v=JSON.parse(localStorage.getItem(KMV_K)||"null");return v&&v.o&&ME&&v.cu===ME.id?v:null}catch(e){return null}}
function kmVGuardar(v){try{localStorage.setItem(KMV_K,JSON.stringify(v))}catch(e){console.warn("viaje",e)}}
function kmVBorrar(){try{localStorage.removeItem(KMV_K)}catch(e){}}
const kmHora=h=>{if(!h)return"";const d=new Date(h);return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`};
const kmFechaDe=h=>{const d=new Date(h);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`};
const kmDist=(a,b)=>{const r=x=>x*Math.PI/180,dl=r(b.lat-a.lat),dn=r(b.lon-a.lon),s=Math.sin(dl/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dn/2)**2;return 2*6371*Math.asin(Math.sqrt(s))};
function kmGps(){return new Promise((res,rej)=>{if(!navigator.geolocation){rej("Este teléfono no entrega la ubicación.");return}
  navigator.geolocation.getCurrentPosition(p=>res({lat:p.coords.latitude,lon:p.coords.longitude,prec:Math.round(p.coords.accuracy||0),t:Date.now()}),
    e=>rej(e&&e.code===1?"La app no tiene permiso para ver tu ubicación. Actívalo en los ajustes del teléfono y vuelve a intentar.":"No se pudo obtener tu ubicación. Revisa que la ubicación del teléfono esté encendida y vuelve a intentar."),
    {enableHighAccuracy:true,timeout:20000,maximumAge:0})})}
async function kmNombre(pt){try{const x=await srvFetch(`/lugar?lat=${pt.lat.toFixed(6)}&lon=${pt.lon.toFixed(6)}`);const j=await x.json();pt.n=(x.ok&&j.lugares&&j.lugares[0]&&j.lugares[0].n)||`${pt.lat.toFixed(4)}, ${pt.lon.toFixed(4)}`}
  catch(e){pt.n=`${pt.lat.toFixed(4)}, ${pt.lon.toFixed(4)}`}return pt}
const kmVTxt=v=>`Desde ${kmPuntoTxt(v.o)} · salida ${kmHora(v.hIni)}${v.d?` · llegada ${kmHora(v.hFin)}`:""}`;
function kmParaHoy(){const v=kmVLeer();if(!v)return[];
  return [phItem(ICO_KM,v.d?"Viaje terminado: falta agregarlo a la rendición":"Viaje en curso",`${kmVTxt(v)}. ${v.d?"Toca para agregarlo.":"Al llegar, toca para terminarlo."}`,`data-a="rdKmIr"`,"urg")]}
function kmBotonHTML(r){if(!kmPuede()||!kmTarifa(r))return""; /* por ahora solo quien tiene tarifa en Colaboradores (Benja, 25-11-2026) */
  const v=kmVLeer();
  if(v)return `<div class="kmviaje"><span class="kmvi" aria-hidden="true">${ICO_KM}</span><span class="kmvt"><b>${v.d?"Viaje terminado":"Viaje en curso"}</b><span>${kmVTxt(v)}</span></span><button class="btn pri" data-a="rdKmNuevo">${v.d?"Agregar":"Terminar viaje"}</button></div>`;
  return `<div class="btns"><button class="btn" data-a="rdKmNuevo" style="flex:1"><span class="icw" aria-hidden="true">${ICO_KM}</span> Iniciar viaje en vehículo propio</button></div>`}
let KM_P=null;
function kmLib(){if(window.L&&window.L.map)return Promise.resolve();if(KM_P)return KM_P;
  KM_P=new Promise((res,rej)=>{if(!document.querySelector("link[data-km]")){const l=document.createElement("link");l.rel="stylesheet";l.href=KM_LIB+"leaflet.css";l.dataset.km="1";document.head.appendChild(l)}
    const s=document.createElement("script");s.src=KM_LIB+"leaflet.js";s.onload=()=>res();s.onerror=()=>{KM_P=null;s.remove();rej(new Error("No se pudo cargar el mapa."))};document.head.appendChild(s)});
  return KM_P}
/* KMED: el recorrido que se está marcando. o/d = {lat,lon,n}; ruta = {km, geo:[[lat,lon]…]} del servidor */
let KMED=null,KM_MAP=null,KM_CAPAS=null;
function kmAbrir(r){const c=colabDe(r),v=kmVLeer(); /* v252: inicio, viaje en curso o viaje terminado (sin marcar a mano) */
  KMED={rid:r.id,r,k:null,modo:v?(v.d?"fin":"curso"):"inicio",v,o:v?v.o:null,d:v&&v.d||null,ida:v?v.ida!==false:true,ruta:v&&v.ruta||null,est:"",err:"",aqui:null,errGps:"",
    fecha:v?kmFechaDe(v.hIni):today(),glosa:v&&v.glosa||"",centro:c&&centroExiste(c.centro)?c.centro:"",res:null};
  go("rdkm");if(KMED&&KMED.modo==="fin"&&!KMED.ruta)kmCalcular()}
/* Contabilidad agrega a mano el viaje que la persona no registró (con motivo); no en su propia rendición */
const kmContabPuede=r=>!!(r&&!r.anulada&&kmPuede()&&puedeContab(r)&&!esPropia(r));
function kmContabBotonHTML(r){return kmContabPuede(r)?`<div class="btns"><button class="btn" data-a="rdKmManual" style="flex:1"><span class="icw" aria-hidden="true">${ICO_KM}</span> Agregar kilometraje a mano</button></div>`:""}
function kmAbrirManual(r,mot){const c=colabDe(r);
  KMED={rid:r.id,r,k:null,modo:"manual",v:null,o:null,d:null,ida:true,ruta:null,est:"",err:"",activo:"o",motM:mot,fecha:today(),glosa:"",centro:c&&centroExiste(c.centro)?c.centro:"",res:null};
  go("rdkm")}
const kmPuntoTxt=p=>p?esc(p.n||`${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}`):"";
function kmResumenHTML(){const E=KMED,r=E.r,t=kmTarifa(r);
  if(!E.o||!E.d)return `<p class="kmres vacio">${E.o?"Ahora marca el destino (B): toca el mapa o búscalo.":"Marca el origen (A): toca el mapa o búscalo."}</p>`;
  if(E.est==="calculando")return `<p class="kmres"><span class="spin" aria-hidden="true"></span> Calculando los km por camino…</p>`;
  if(E.est==="error"||!E.ruta)return `<p class="kmres err">${esc(E.err||"No se pudo calcular la ruta.")} <button type="button" class="lnk" data-a="rdKmCalc">Reintentar</button></p>`;
  const km=Math.round(E.ruta.km*(E.ida?2:1)*10)/10,tot=Math.round(km*t);
  return `<div class="kmres ok"><span>${kmTxt(E.ruta.km)} km por camino${E.ida?" × 2 (ida y vuelta)":""} = <b>${kmTxt(km)} km</b></span>
    <span>${t?`${kmTxt(km)} km × ${fmtP(t)} por km = <b class="kmtot">${fmtP(tot)}</b>`:`<b class="kmsin">Tu tarifa por km no está registrada.</b> Pídela a Contabilidad.`}</span></div>`}
function renderRDKm(){const E=KMED,r=E&&E.r;if(!r)return renderRD();const t=kmTarifa(r),v=E.v;
  const fila=(l,c,p,h,vac)=>`<div class="kmpt fija"><span class="kmlet ${c}">${l}</span><span class="kmpn${p?"":" vacio"}"><span class="kmpnn">${p?kmPuntoTxt(p):vac}</span>${h?`<small>${h}</small>`:""}</span></div>`;
  const tit=E.modo==="manual"?"Kilometraje a mano":E.modo==="inicio"?"Nuevo viaje":E.modo==="curso"?"Viaje en curso":"Viaje terminado";
  const cab=`<div class="top"><div class="in"><div class="bar" style="padding-bottom:10px"><button class="back" data-a="rdKmVolver">${esc(rdTituloCorto(r))}</button><div class="ttl">${tit}</div>${estadoChip()}</div></div></div>`;
  const mapa=`<div id="kmMapa" class="kmmapa${E.modo==="fin"?"":" bajo"}" role="img" aria-label="Mapa del viaje"><div class="kmcarga">Cargando el mapa…</div></div>`;
  if(E.modo==="manual"){const seg=(x,l,p)=>`<button type="button" class="kmpt${E.activo===x?" act":""}" data-a="rdKmAct" data-v="${x}" aria-pressed="${E.activo===x}"><span class="kmlet ${x}">${l}</span><span class="kmpn${p?"":" vacio"}">${p?kmPuntoTxt(p):x==="o"?"Origen: toca para marcarlo":"Destino: toca para marcarlo"}</span></button>`;
    return cab+`<main class="wrap kmw">
    <div class="info netbox"><b>Agregado a mano por Contabilidad</b> · ${esc(r.persona&&r.persona.nombre||"")}<br>Motivo: ${esc(E.motM||"")}</div>
    <p class="note">Marca dónde partió (A) y adónde fue (B). La app calcula los km por camino y el monto con su tarifa${t?` (${fmtP(t)} por km)`:""}.</p>
    <div class="kmpts">${seg("o","A",E.o)}${seg("d","B",E.d)}</div>
    <div class="kmbus"><input id="kmQ" type="search" placeholder="Buscar un lugar o dirección" autocomplete="off" enterkeyhint="search" value=""><button type="button" class="btn" data-a="rdKmBuscar">Buscar</button></div>
    <div id="kmLug" class="kmlug"></div>
    <div id="kmMapa" class="kmmapa" role="application" aria-label="Mapa: toca para marcar el punto ${E.activo==="o"?"A (origen)":"B (destino)"}"><div class="kmcarga">Cargando el mapa…</div></div>
    <label class="kmida"><input type="checkbox" id="kmIda" ${E.ida?"checked":""}> Ida y vuelta (se cuentan los km dos veces)</label>
    <div id="kmRes">${kmResumenHTML()}</div>
    <div class="f"><label for="kmFe">Fecha del viaje</label><input id="kmFe" type="date" value="${esc(E.fecha)}" max="${today()}"></div>
    <div class="f"><label for="kmGl">Motivo del viaje</label><input id="kmGl" value="${esc(E.glosa)}" placeholder="Ej.: visita a Coipomó por la revisión de la sala" autocomplete="off"></div>
    <div class="btns"><button class="btn" data-a="rdKmVolver">Cancelar</button><button class="btn pri" data-a="rdKmGuardar" style="flex:1" ${t?"":"disabled"}>Agregar a la rendición</button></div>
    <p class="note kmatr">Mapa: © OpenStreetMap. Ruta: openrouteservice.org.</p>
  </main>`}
  if(E.modo==="inicio")return cab+`<main class="wrap kmw">
    <p class="note">Toca <b>Iniciar viaje</b> al salir: la app guarda dónde y a qué hora partes. Al llegar, abre la app y toca <b>Terminar viaje</b>. Los km se calculan por camino con tu tarifa${t?` (${fmtP(t)} por km)`:""}.</p>
    ${mapa}
    <p class="kmaqui" id="kmAqui">${kmAquiTxt()}</p>
    <div class="btns"><button class="btn" data-a="rdKmVolver">Cancelar</button><button class="btn pri" data-a="rdKmIniciar" style="flex:1">Iniciar viaje</button></div>
  </main>`;
  if(E.modo==="curso")return cab+`<main class="wrap kmw">
    <div class="kmok" role="status"><b>Viaje iniciado a las ${kmHora(v.hIni)}</b><span>Ya puedes salir de la app o cerrarla: el viaje queda guardado en el teléfono.</span></div>
    <div class="kmpts">${fila("A","o",E.o,`Salida ${kmHora(v.hIni)}`)}${fila("B","d",null,"","Se marca al terminar el viaje")}</div>
    ${mapa}
    <p class="note">Al llegar, abre la app y toca <b>Terminar viaje</b> apenas llegues: la llegada se marca donde estés en ese momento. Mientras tanto, el viaje aparece en «Para hoy» y en la rendición.</p>
    <div class="btns kmbtns"><button class="btn pri" data-a="rdKmTerminar">Terminar viaje</button><button class="btn" data-a="rdKmVolver">Salir y seguir viajando</button></div>
    <p class="kmcanc"><button type="button" class="lnk" data-a="rdKmCancelarV">Cancelar el viaje</button></p>
  </main>`;
  return cab+`<main class="wrap kmw">
    <div class="kmpts">${fila("A","o",E.o,`Salida ${kmHora(v.hIni)}`)}${fila("B","d",E.d,`Llegada ${kmHora(v.hFin)}`)}</div>
    ${mapa}
    <label class="kmida"><input type="checkbox" id="kmIda" ${E.ida?"checked":""}> Ida y vuelta (se cuentan los km dos veces)</label>
    <div id="kmRes">${kmResumenHTML()}</div>
    <p class="kmfe">Fecha del viaje: <b>${esc(fmtD(E.fecha))}</b></p>
    <div class="f"><label for="kmGl">Motivo del viaje</label><input id="kmGl" value="${esc(E.glosa)}" placeholder="Ej.: visita a Coipomó por la revisión de la sala" autocomplete="off"></div>
    <div class="btns"><button class="btn pri" data-a="rdKmGuardar" style="flex:1" ${t?"":"disabled"}>Agregar a la rendición</button></div>
    <p class="kmcanc"><button type="button" class="lnk" data-a="rdKmCancelarV">Cancelar el viaje</button></p>
    <p class="note kmatr">Mapa: © OpenStreetMap. Ruta: openrouteservice.org. Los km se calculan por camino entre la salida y la llegada registradas por el teléfono.</p>
  </main>`}
function kmAquiTxt(){const E=KMED;return E.aqui?`Estás en <b>${kmPuntoTxt(E.aqui)}</b>${E.aqui.prec>100?` (± ${E.aqui.prec} m)`:""}`:E.errGps?esc(E.errGps):`<span class="spin" aria-hidden="true"></span> Buscando tu ubicación…`}
function kmPintar(){const el=document.getElementById("kmRes");if(el)el.innerHTML=kmResumenHTML();const a=document.getElementById("kmAqui");if(a&&KMED)a.innerHTML=kmAquiTxt();
  if(KMED&&KMED.modo==="manual")document.querySelectorAll(".kmpt[data-v]").forEach(b=>{const x=b.dataset.v,p=KMED[x];b.classList.toggle("act",KMED.activo===x);b.setAttribute("aria-pressed",KMED.activo===x);const s=b.querySelector(".kmpn");s.classList.toggle("vacio",!p);s.innerHTML=p?kmPuntoTxt(p):x==="o"?"Origen: toca para marcarlo":"Destino: toca para marcarlo"});
  kmCapas()}
/* el mapa (Leaflet): se arma de nuevo en cada render y dibuja lo que está en KMED */
async function kmMontar(){if(view!=="rdkm"||!KMED)return;const el=document.getElementById("kmMapa");if(!el)return;const E=KMED;
  const gl=document.getElementById("kmGl");if(gl)gl.addEventListener("input",()=>{E.glosa=gl.value;if(E.v){E.v.glosa=gl.value;kmVGuardar(E.v)}});
  const ida=document.getElementById("kmIda");if(ida)ida.addEventListener("change",()=>{E.ida=ida.checked;if(E.v){E.v.ida=ida.checked;kmVGuardar(E.v)}kmPintar()});
  const fe=document.getElementById("kmFe");if(fe)fe.addEventListener("input",()=>{E.fecha=fe.value});
  const q=document.getElementById("kmQ");if(q)q.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();kmBuscar()}});
  if(E.modo==="inicio"&&!E.aqui&&!E.buscando){E.buscando=true;E.errGps="";
    kmGps().then(p=>{E.buscando=false;if(KMED!==E)return;E.aqui=Object.assign(p,{n:"Buscando el nombre…"});kmPintar();kmCapas(true);kmNombre(E.aqui).then(()=>{if(KMED===E)kmPintar()})})
      .catch(m=>{E.buscando=false;if(KMED!==E)return;E.errGps=String(m);kmPintar()})}
  try{await kmLib()}catch(e){el.innerHTML=`<div class="kmcarga">No se pudo cargar el mapa. Revisa la señal y vuelve a intentar.</div>`;return}
  if(view!=="rdkm"||!document.body.contains(el))return;
  if(KM_MAP){try{KM_MAP.remove()}catch(e){}KM_MAP=null}el.innerHTML="";
  const m=L.map(el,{zoomControl:true,attributionControl:true}).setView(KM_CENTRO,10);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:"© OpenStreetMap"}).addTo(m);
  if(E.modo==="manual")m.on("click",e=>kmPoner({lat:e.latlng.lat,lon:e.latlng.lng}));
  KM_MAP=m;KM_CAPAS=L.layerGroup().addTo(m);kmCapas(true)}
function kmCapas(ajustar){if(!KM_MAP||!KM_CAPAS||!KMED)return;KM_CAPAS.clearLayers();const E=KMED,B=[];
  const ic=(t,c)=>L.divIcon({className:"kmpin "+c,html:`<span>${t}</span>`,iconSize:[30,30],iconAnchor:[15,15]});
  if(E.ruta&&E.ruta.geo&&E.ruta.geo.length>1){L.polyline(E.ruta.geo,{color:"#ffffff",weight:8,opacity:.9}).addTo(KM_CAPAS);L.polyline(E.ruta.geo,{color:"#2c4ca4",weight:5}).addTo(KM_CAPAS);E.ruta.geo.forEach(p=>B.push(p))}
  if(E.o){L.marker([E.o.lat,E.o.lon],{icon:ic("A","o"),keyboard:false}).addTo(KM_CAPAS);B.push([E.o.lat,E.o.lon])}
  if(E.d){L.marker([E.d.lat,E.d.lon],{icon:ic("B","d"),keyboard:false}).addTo(KM_CAPAS);B.push([E.d.lat,E.d.lon])}
  if(E.modo==="inicio"&&E.aqui){L.circle([E.aqui.lat,E.aqui.lon],{radius:Math.max(30,E.aqui.prec||0),color:"#2c4ca4",weight:1,fillOpacity:.12}).addTo(KM_CAPAS);L.circleMarker([E.aqui.lat,E.aqui.lon],{radius:8,color:"#fff",weight:3,fillColor:"#2c4ca4",fillOpacity:1}).addTo(KM_CAPAS);B.push([E.aqui.lat,E.aqui.lon])} /* v252: dónde estás */
  if(ajustar&&B.length>1)KM_MAP.fitBounds(B,{padding:[30,30],animate:false});else if(ajustar&&B.length===1)KM_MAP.setView(B[0],15,{animate:false})} /* v252: sin animación (el mapa se vuelve a armar al terminar el viaje) */
async function kmPoner(p,nombre){const E=KMED;if(!E)return;const v=E.activo;E[v]={lat:+p.lat,lon:+p.lon,n:nombre||"Buscando el nombre…"};
  E.ruta=null;E.est="";if(v==="o"&&!E.d)E.activo="d";kmPintar();
  if(!nombre){const pt=E[v];try{const x=await srvFetch(`/lugar?lat=${pt.lat.toFixed(6)}&lon=${pt.lon.toFixed(6)}`);const j=await x.json();pt.n=(x.ok&&j.lugares&&j.lugares[0]&&j.lugares[0].n)||`${pt.lat.toFixed(4)}, ${pt.lon.toFixed(4)}`}catch(e){pt.n=`${pt.lat.toFixed(4)}, ${pt.lon.toFixed(4)}`}
    if(KMED!==E)return;kmPintar()}
  if(E.o&&E.d)kmCalcular()}
async function kmCalcular(){const E=KMED;if(!E||!E.o||!E.d)return;if(navigator.onLine===false){E.est="error";E.err="Sin señal: los km se calculan con conexión.";kmPintar();return}
  E.est="calculando";E.ruta=null;kmPintar();
  try{const x=await srvFetch("/ruta",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({puntos:[[E.o.lat,E.o.lon],[E.d.lat,E.d.lon]]})});const j=await x.json().catch(()=>({}));
    if(KMED!==E)return;if(!x.ok||!(num(j.km)>0))throw{error:j.error||"No se pudo calcular la ruta."};E.ruta={km:Math.round(num(j.km)*10)/10,geo:Array.isArray(j.geo)?j.geo:[]};E.est="";if(E.v){E.v.ruta={km:E.ruta.km,geo:kmGeoCorta(E.ruta.geo)};kmVGuardar(E.v)}} /* v252 */
  catch(e){if(KMED!==E)return;E.est="error";E.err=(e&&e.error)||"No se pudo calcular la ruta. Revisa la señal y vuelve a intentar."}
  kmPintar();kmCapas(true)}
async function kmBuscar(){const q=(document.getElementById("kmQ")||{}).value||"",box=document.getElementById("kmLug");if(!box)return;
  if(q.trim().length<3){box.innerHTML=`<p class="hint">Escribe al menos 3 letras.</p>`;return}box.innerHTML=`<p class="hint"><span class="spin" aria-hidden="true"></span> Buscando…</p>`;
  try{const x=await srvFetch("/lugar?q="+encodeURIComponent(q.trim()));const j=await x.json();if(!x.ok)throw{error:j.error};KMED.res=j.lugares||[];
    box.innerHTML=KMED.res.length?KMED.res.map((l,i)=>`<button type="button" class="kmlr" data-a="rdKmLugar" data-i="${i}">${esc(l.n)}</button>`).join(""):`<p class="hint">No se encontró. Prueba con otro nombre o toca el mapa.</p>`}
  catch(e){box.innerHTML=`<p class="hint">${esc((e&&e.error)||"No se pudo buscar. Toca el lugar en el mapa.")}</p>`}}
/* imagen del recorrido (la «foto» del documento): calles de OpenStreetMap si se pueden bajar; si no, fondo liso. Ruta, A, B y el cálculo abajo */
async function kmImagen(E,tarifa){const W=900,H=600,PIE=118,MH=H-PIE,cv=document.createElement("canvas");cv.width=W;cv.height=H;const g=cv.getContext("2d");
  const P=(E.ruta&&E.ruta.geo&&E.ruta.geo.length>1?E.ruta.geo:[]).concat([[E.o.lat,E.o.lon],[E.d.lat,E.d.lon]]);
  const mx=lon=>(lon+180)/360,my=lat=>{const s=Math.sin(lat*Math.PI/180);return .5-Math.log((1+s)/(1-s))/(4*Math.PI)};
  const X0=Math.min(...P.map(p=>mx(p[1]))),X1=Math.max(...P.map(p=>mx(p[1]))),Y0=Math.min(...P.map(p=>my(p[0]))),Y1=Math.max(...P.map(p=>my(p[0])));
  let z=16;while(z>3&&((X1-X0)*256*2**z>W-90||(Y1-Y0)*256*2**z>MH-90))z--;
  const S=256*2**z,cx=(X0+X1)/2*S,cy=(Y0+Y1)/2*S,ox=cx-W/2,oy=cy-MH/2,px=p=>[mx(p[1])*S-ox,my(p[0])*S-oy];
  const fondo=()=>{g.fillStyle="#eef1ec";g.fillRect(0,0,W,MH);g.strokeStyle="#dde3dc";g.lineWidth=1;for(let x=0;x<W;x+=60){g.beginPath();g.moveTo(x,0);g.lineTo(x,MH);g.stroke()}for(let y=0;y<MH;y+=60){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}};
  let calles=false;
  try{const t0x=Math.floor(ox/256),t1x=Math.floor((ox+W)/256),t0y=Math.floor(oy/256),t1y=Math.floor((oy+MH)/256),L2=[];
    for(let tx=t0x;tx<=t1x;tx++)for(let ty=t0y;ty<=t1y;ty++)L2.push({tx,ty});
    if(L2.length>30||navigator.onLine===false)throw 0;
    const im=await Promise.all(L2.map(t=>new Promise((res,rej)=>{const i=new Image();i.crossOrigin="anonymous";const to=setTimeout(()=>rej(0),8000);i.onload=()=>{clearTimeout(to);res({t,i})};i.onerror=()=>{clearTimeout(to);rej(0)};i.src=`https://tile.openstreetmap.org/${z}/${t.tx}/${t.ty}.png`})));
    g.fillStyle="#eef1ec";g.fillRect(0,0,W,MH);im.forEach(({t,i})=>g.drawImage(i,t.tx*256-ox,t.ty*256-oy));g.getImageData(0,0,1,1);calles=true}
  catch(e){fondo()}
  const geo=E.ruta&&E.ruta.geo&&E.ruta.geo.length>1?E.ruta.geo:[[E.o.lat,E.o.lon],[E.d.lat,E.d.lon]];
  [["#ffffff",10],["#2c4ca4",6]].forEach(([c,w])=>{g.strokeStyle=c;g.lineWidth=w;g.lineJoin="round";g.lineCap="round";g.beginPath();geo.forEach((p,i)=>{const[x,y]=px(p);i?g.lineTo(x,y):g.moveTo(x,y)});g.stroke()});
  [[E.o,"A","#1e6e32"],[E.d,"B","#aa2828"]].forEach(([p,t,c])=>{const[x,y]=px([p.lat,p.lon]);g.fillStyle="#ffffff";g.beginPath();g.arc(x,y,17,0,7);g.fill();g.fillStyle=c;g.beginPath();g.arc(x,y,14,0,7);g.fill();g.fillStyle="#fff";g.font="bold 16px Helvetica, Arial, sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText(t,x,y+1)});
  if(calles){g.fillStyle="rgba(255,255,255,.8)";g.fillRect(W-150,MH-20,150,20);g.fillStyle="#333";g.font="12px Helvetica, Arial, sans-serif";g.textAlign="right";g.textBaseline="middle";g.fillText("© OpenStreetMap",W-8,MH-10)}
  const km=Math.round(E.ruta.km*(E.ida?2:1)*10)/10,tot=Math.round(km*tarifa);
  g.fillStyle="#ffffff";g.fillRect(0,MH,W,PIE);g.fillStyle="#2c4ca4";g.fillRect(0,MH,W,4);g.textAlign="left";g.textBaseline="alphabetic";
  const corto=(s,n)=>{s=String(s||"");return s.length>n?s.slice(0,n-1)+"…":s};
  g.fillStyle="#1e6e32";g.font="bold 17px Helvetica, Arial, sans-serif";g.fillText("A",18,MH+32);g.fillStyle="#222";g.font="16px Helvetica, Arial, sans-serif";g.fillText(corto(E.o.n,92),40,MH+32);
  g.fillStyle="#aa2828";g.font="bold 17px Helvetica, Arial, sans-serif";g.fillText("B",18,MH+58);g.fillStyle="#222";g.font="16px Helvetica, Arial, sans-serif";g.fillText(corto(E.d.n,92),40,MH+58);
  g.fillStyle="#222";g.font="bold 18px Helvetica, Arial, sans-serif";g.fillText(`${kmTxt(E.ruta.km)} km por camino${E.ida?" × 2 (ida y vuelta)":""} = ${kmTxt(km)} km × ${fmtP(tarifa)} por km = ${fmtP(tot)}`,18,MH+92);
  g.fillStyle="#666";g.font="13px Helvetica, Arial, sans-serif";g.fillText(`Viaje del ${fmtD(E.fecha)} · ruta calculada por la app (openrouteservice.org)`,18,MH+111);
  const dataURL=cv.toDataURL("image/jpeg",0.86),blob=await new Promise(res=>cv.toBlob(res,"image/jpeg",0.86));return{dataURL,blob}}
/* simplifica la ruta para guardarla (hasta ~120 puntos) */
const kmGeoCorta=G=>{if(!Array.isArray(G)||G.length<=120)return G||[];const p=Math.ceil(G.length/120),o=G.filter((x,i)=>i%p===0);if(o[o.length-1]!==G[G.length-1])o.push(G[G.length-1]);return o.map(x=>[Math.round(x[0]*1e5)/1e5,Math.round(x[1]*1e5)/1e5])};
async function kmGuardar(){const E=KMED,r=E&&E.r;if(!r)return;const t=kmTarifa(r),v=E.v,man=E.modo==="manual";
  if(man?!kmContabPuede(r):!editaPersona(r)){toast(man?"Esta rendición ya no está en revisión contable.":"Esta rendición ya no se puede cambiar. Abre una rendición en borrador y agrega el viaje desde ahí.",6000);return}
  const gl=document.getElementById("kmGl");if(gl)E.glosa=gl.value.trim();const fe=document.getElementById("kmFe");if(man&&fe)E.fecha=fe.value;
  const falta=man?(!E.o?"Marca el origen (A).":!E.d?"Marca el destino (B).":!E.ruta?"Espera a que se calculen los km.":!t?"La persona no tiene tarifa por km: regístrala en Colaboradores.":!E.fecha?"Indica la fecha del viaje.":E.fecha>today()?"La fecha no puede ser futura.":!E.glosa?"Escribe el motivo del viaje.":"")
    :!v||!E.o?"Primero inicia el viaje.":!E.d?"Primero termina el viaje.":!E.ruta?"Espera a que se calculen los km.":!t?"Tu tarifa por km no está registrada: pídela a Contabilidad.":!E.glosa?"Escribe el motivo del viaje.":"";
  if(falta){toast(falta,5000);return}
  const km=Math.round(E.ruta.km*(E.ida?2:1)*10)/10,tot=Math.round(km*t);
  let img;try{img=await kmImagen(E,t)}catch(e){console.warn(e);toast("No se pudo armar la imagen del recorrido.");return}
  const d={k:"d"+uid(),creado:new Date().toISOString(),tipo:"km",emisor:"Vehículo propio",rut:"",folio:"",neto:0,iva:0,gasto:KM_GASTO,centro:E.centro||"",
    fecha:E.fecha,total:tot,glosa:E.glosa,revisadoManual:true,km:{o:E.o,d:E.d,ida:!!E.ida,kmRuta:E.ruta.km,km,tarifa:t,geo:kmGeoCorta(E.ruta.geo),hora:new Date().toISOString(),...(man?{manual:{por:yo(),motivo:E.motM}}:{hIni:v.hIni,hFin:v.hFin,gps:true})}};
  if(man){d.estadoRev="ok";d.obsRev=""}
  const foto=await rdGuardarFoto(r,d,img);if(!foto)return;
  if(!r.docs)r.docs={};r.docs[d.k]=d;d.foto=foto;if(man)rdHist(r,"kilometraje agregado a mano por Contabilidad",E.motM);else kmVBorrar();
  rdv=r;rdTouch();KMED=null;if(KM_MAP){try{KM_MAP.remove()}catch(e){}KM_MAP=null}rdd=d;go("rdd");toast(man?"Kilometraje agregado a mano.":"Viaje agregado a la rendición.")}
/* ficha del documento de kilometraje (quien rinde y quien revisa) */
function kmFichaHTML(r,d,P,edita,persona){const k=d.km||{},cat=gastoDe(d),centro=centroDoc(r,d),rev=rdRevisa(r),tot=num(d.total);
  const L=rdcItems(r,d,P,{cont:esContab()&&rev});
  const fila=(attrs,et,val,vacio,id)=>{const mk=id&&rdcMarca(L,id),c=mk?mk.cls:"",m=mk?mk.msg:"",dd=id?` data-dato="${id}"`:"";return edita?`<button type="button" class="rdok-r${c}"${dd} ${attrs}><span class="rdok-et">${et}</span><span class="rdok-v${vacio?" vacio":""}">${val}</span>${ICO_CHEV}${m}</button>`
    :`<div class="rdok-r fija${c}"${dd}><span class="rdok-et">${et}</span><span class="rdok-v${vacio?" vacio":""}">${val}</span>${m}</div>`};
  const fija=(et,val)=>`<div class="rdok-r fija"><span class="rdok-et">${et}</span><span class="rdok-v">${val}</span></div>`;
  const est=!rev?"":d.estadoRev==="ok"?`<p class="rdfic-e ok">${RDFIC_OK}Revisado</p>`
    :d.estadoRev==="obs"?`<div class="rdfic-e obs"><span>${ICO_ALERTA}<span><b>Por corregir</b>${d.obsRev?`: ${esc(d.obsRev)}`:""}</span></span><button type="button" class="lnk" data-a="rdRevQuitar">Quitar</button></div>`:"";
  const av=P.a;
  return `<section class="rdok rdfic rdkmf" aria-label="Kilometraje en vehículo propio">${est}
    <div class="rdok-cab fija"><span class="rdok-em">${ICO_KM} Kilometraje en vehículo propio</span><span class="rdok-meta">${esc(d.fecha?fmtD(d.fecha):"sin fecha")}</span><span class="rdok-tot">${tot?fmtP(tot):"Sin total"}</span>${k.km?`<span class="rdok-iva">${kmTxt(k.km)} km × ${fmtP(k.tarifa)} por km</span>`:""}</div>
    <div class="rdok-l">
      ${fija(`<span class="kmlet o">A</span> Origen`,k.o?kmPuntoTxt(k.o)+(k.hIni?` · salida ${kmHora(k.hIni)}`:""):"Sin marcar")}
      ${fija(`<span class="kmlet d">B</span> Destino`,k.d?kmPuntoTxt(k.d)+(k.hFin?` · llegada ${kmHora(k.hFin)}`:""):"Sin marcar")}
      ${fija("Recorrido",k.kmRuta?`${kmTxt(k.kmRuta)} km por camino${k.ida?" · ida y vuelta":" · solo ida"}`:"Sin calcular")}
      ${fija("Registro",k.gps?"Con la ubicación del teléfono":k.manual?`A mano por ${esc(quien(k.manual.por))}${k.manual.motivo?` (${esc(k.manual.motivo)})`:""}`:"Marcado a mano en el mapa")}
      ${fila(`data-a="rdPick" data-f="centro"`,"Centro de costo",centro?esc(centroNombre(centro)):"Elegir",!centro,"rdCe")}
      ${fija("Tipo de gasto",cat?esc(cat.n):"Kilometraje en vehículo propio")}
      ${fila(`data-a="rdDetalle"`,"Motivo",d.glosa?esc(d.glosa):"Agregar el motivo del viaje",!d.glosa,"rdGl")}
    </div>
    ${av.length?`<p class="rdok-av">${ICO_ALERTA}<span>${esc(av.slice(0,3).join(" "))}</span></p>`:""}
  </section>`}
async function kmClick(A,b){
  if(A==="rdKmNuevo"){const r=rdv;if(!r||!editaPersona(r))return true;if(!kmTarifa(r)){await ask("Falta tu tarifa por km","Para rendir kilometraje, Contabilidad tiene que registrar tu tarifa (pesos por km) en la lista de colaboradores. Pídesela y vuelve a intentar.","Entendido");return true}
    await flush();kmAbrir(r);return true}
  if(A==="rdKmIr"){const v=kmVLeer();if(!v)return true;let r=REND[v.r];if(!r||!editaPersona(r))r=rdv&&editaPersona(rdv)?rdv:null; /* v252: desde «Para hoy» */
    if(!r){toast("Abre una rendición en borrador para terminar el viaje.",5000);go("rd");return true}rdv=r;rdd=null;kmAbrir(r);return true}
  if(A==="rdKmManual"){const r=rdv;if(!kmContabPuede(r))return true;
    if(!kmTarifa(r)){await ask("Falta la tarifa por km",`${(r.persona&&r.persona.nombre)||"Quien rinde"} no tiene tarifa por km. Regístrala en Colaboradores y vuelve a intentar.`,"Entendido");return true}
    let mot="";const leer=()=>{const x=document.querySelector("#kmMotM");if(x)mot=x.value.trim()};document.addEventListener("input",leer,true);let ok;
    try{ok=await ask("Agregar kilometraje a mano","Úsalo solo cuando la persona no pudo registrar el viaje con su teléfono. Queda anotado con tu nombre y el motivo.","Seguir",false,`<div class="f"><label for="kmMotM">¿Por qué se agrega a mano?</label><input id="kmMotM" data-obl="3" placeholder="Ej.: olvidó iniciar el viaje" autocomplete="off"></div>`)}
    finally{leer();document.removeEventListener("input",leer,true)}
    if(!ok||mot.length<3)return true;await flush();kmAbrirManual(r,mot);return true}
  if(A==="rdKmVolver"){KMED=null;if(KM_MAP){try{KM_MAP.remove()}catch(e){}KM_MAP=null}go("rdv");return true}
  if(!KMED)return false;const E=KMED;
  if(E.modo==="manual"){ /* el mapa de antes, solo para Contabilidad */
    if(A==="rdKmAct"){E.activo=b.dataset.v==="d"?"d":"o";kmPintar();return true}
    if(A==="rdKmBuscar"){await kmBuscar();return true}
    if(A==="rdKmLugar"){const l=E.res&&E.res[+b.dataset.i];if(!l)return true;const box=document.getElementById("kmLug");if(box)box.innerHTML="";const q=document.getElementById("kmQ");if(q)q.value="";
      if(KM_MAP)KM_MAP.setView([l.lat,l.lon],13);await kmPoner({lat:l.lat,lon:l.lon},l.n);return true}}
  if(A==="rdKmIniciar"){if(E.modo!=="inicio")return true;b.disabled=true;
    let p;try{p=E.aqui&&Date.now()-E.aqui.t<60000?E.aqui:await kmGps()}catch(m){b.disabled=false;await ask("No se pudo iniciar el viaje",String(m),"Entendido");return true}
    if(KMED!==E)return true;const o={lat:p.lat,lon:p.lon,prec:p.prec,n:p.n&&p.n!=="Buscando el nombre…"?p.n:"Buscando el nombre…"};
    const v={cu:ME.id,r:E.rid,o,hIni:new Date().toISOString(),ida:true};kmVGuardar(v);
    Object.assign(E,{modo:"curso",v,o,fecha:kmFechaDe(v.hIni)});render();toast("Viaje iniciado.");
    if(o.n==="Buscando el nombre…"){await kmNombre(o);kmVGuardar(v);if(KMED===E)render()}return true}
  if(A==="rdKmTerminar"){const v=E.v;if(E.modo!=="curso"||!v)return true;b.disabled=true;
    let p;try{p=await kmGps()}catch(m){b.disabled=false;await ask("No se pudo terminar el viaje",String(m),"Entendido");return true}
    if(KMED!==E)return true;
    if(kmDist(v.o,p)<0.3&&!await ask("¿Terminar el viaje aquí?","Estás a menos de 300 m de donde partiste. Si todavía no llegas, toca «Seguir el viaje».","Terminar aquí",false,"","Seguir el viaje")){b.disabled=false;return true}
    const d={lat:p.lat,lon:p.lon,prec:p.prec,n:"Buscando el nombre…"};v.d=d;v.hFin=new Date().toISOString();kmVGuardar(v);
    Object.assign(E,{modo:"fin",d,ruta:null,est:""});render();kmCalcular();await kmNombre(d);kmVGuardar(v);if(KMED===E)render();return true}
  if(A==="rdKmCancelarV"){if(!await ask("¿Cancelar el viaje?","Se borra el viaje y no se agrega a la rendición. Para rendirlo tendrás que iniciar uno nuevo.","Cancelar el viaje",true,"","Volver"))return true;
    kmVBorrar();KMED=null;if(KM_MAP){try{KM_MAP.remove()}catch(e){}KM_MAP=null}go("rdv");toast("Viaje cancelado.");return true}
  if(A==="rdKmCalc"){await kmCalcular();return true}
  if(A==="rdKmGuardar"){await kmGuardar();return true}
  return false}
async function rdGuardarFoto(r,d,file){
  let img;try{img=file&&file.dataURL&&file.blob?file:await compress(file,2560,0.8)}catch(e){toast(msgImg(e,file),7000);return null}
  let ref=null;if(IDB.db){const t="q:"+uid();try{const buf=await img.blob.arrayBuffer();await IDB.put("fotos",t,{data:buf,type:"image/jpeg",actaId:r.id,k:d.k,col:"rendiciones"});QF[t]={actaId:r.id,k:d.k,col:"rendiciones"};ref=t}catch(e){}}
  if(!ref)ref=refSinEspacio();if(!ref)return null; /* v106 (C-04) */
  FOTO[ref]=img.dataURL;schedSync(800);return ref;
}
/* v116: mientras se revisa una foto (timbre del SII y nitidez) se ve al instante la foto con «Revisando…»; antes la pantalla no
   cambiaba por uno a varios segundos. Tapa la pantalla para que no se toque otra cosa a medias. */
let PROC=null;
function procMostrar(file,txt){procQuitar();const m=document.createElement("div");m.className="proc";m.setAttribute("role","status");m.setAttribute("aria-live","polite");
  let u="";try{if(esImagen(file))u=URL.createObjectURL(file)}catch(e){}
  m.innerHTML=`<div class="procc">${u?`<img src="${esc(u)}" alt="">`:`<span class="procpdf" aria-hidden="true">PDF</span>`}<b><span class="spin" aria-hidden="true"></span> ${esc(txt)}</b><span class="procs">Buscando el código del SII y revisando que se lea bien.</span></div>`;
  PROC={m,u,t:setTimeout(()=>{if(PROC&&PROC.m===m)document.body.appendChild(m)},120)}}
/* v126: si la foto es HEIC, la devuelve convertida ({dataURL,blob}, como compress) y pone la miniatura del aviso «Revisando la foto…»;
   si no es HEIC (o no se puede leer la cabecera), devuelve null y todo sigue como antes */
async function rdHeicJpg(file){let h=false;try{h=await cabeceraImg(file)}catch(e){}if(!h)return null;
  const j=await compress(file,2560,0.8);const pi=PROC&&PROC.m.querySelector(".procc img");if(pi)pi.src=j.dataURL;return j}
function procQuitar(){if(!PROC)return;const{m,u,t}=PROC;PROC=null;clearTimeout(t);m.remove();if(u)URL.revokeObjectURL(u)}
async function rdAgregarDoc(r,file,op){
  op=op||{};
  procMostrar(file,(esPdf(file)?"Abriendo el PDF":"Revisando la foto")+(op.de>1?` ${op.i} de ${op.de}`:"")+"…");
  try{return await rdAgregarDoc0(r,file,op)}finally{procQuitar()}
}
async function rdAgregarDoc0(r,file,op){
  let img=null;if(esPdf(file)){img=await rdPdfImagen(file);if(!img)return}
  /* v126: una foto HEIC se convierte primero a JPEG; si no, no se leía el timbre ni se revisaba la nitidez */
  let hj=null;if(!img){try{hj=await rdHeicJpg(file)}catch(e){toast(msgImg(e,file),7000);return}}
  /* v98: el timbre del SII se busca en el teléfono (sirve sin señal); si no hay timbre, se revisa que la foto no esté borrosa ni oscura */
  let tim=op.timbre||null;
  if(!tim)tim=await timbreLeer(img?img.blob:hj?hj.blob:file); /* v116: el aviso «Revisando la foto…» ya está a la vista */
  if(!tim&&!img&&!op.sinRevisar){const q=await fotoCalidad(hj?hj.blob:file);if(q.mala){procQuitar();const x=await fotoPregunta(q);if(x==="descartar")return;if(x&&x!=="usar")return rdAgregarDoc(r,x,op);op={...op,sinRevisar:true}}}
  const c=colabDe(r);
  const d={k:"d"+uid(),creado:new Date().toISOString(),tipo:"boleta",emisor:"",rut:"",folio:"",fecha:"",total:0,neto:0,iva:0,centro:(c&&centroExiste(c.centro))?c.centro:"",gasto:"",glosa:""};if(d.centro)d.centroSug=true;
  const foto=await rdGuardarFoto(r,d,img||hj||file);if(!foto)return; /* v106 (C-04) */
  r.docs[d.k]=d;d.foto=foto;if(img)await rdPonerPdf(r,d,file,img);
  if(tim)timbreAplicar(d,tim);if(op.escaneo)d.deEscaneo=true;
  if(d.rut&&!d.gasto){const gh=gastoHistorial(d.rut,d.k);if(gh){d.gasto=gh;d.gastoHist=true}}
  d.lectura={estado:navigator.onLine===false?"pendiente":"leyendo"};r.actualizado=new Date().toISOString();await saveRend(r);render();
  leerDoc(r,d);return d.k;
}

/* ---------- v81: facturas y boletas en PDF ----------
   La primera página (y la última, si el PDF tiene varias) se convierte en imagen: con ella se muestra el documento,
   se lee con IA y va al resumen. El PDF original se guarda tal cual y se sube a OneDrive junto a la imagen.
   El lector de PDF (pdf.js) se descarga la primera vez que se usa y queda guardado en el equipo. */
const PDFJS_DIR="lib/pdfjs-6.3.289/",PDF_MAX=15*1024*1024;let PDFJS=null;
const esPdf=f=>!!f&&(f.type==="application/pdf"||/\.pdf$/i.test(f.name||""));
const esImagen=f=>!!f&&(/^image\//.test(f.type||"")||(!f.type&&/\.(jpe?g|png|heic|heif|webp|gif)$/i.test(f.name||"")));
async function cargarPdfjs(){
  if(PDFJS)return PDFJS;
  const base=new URL(PDFJS_DIR,location.href).href;
  const m=await import(base+"pdf.min.mjs");
  m.GlobalWorkerOptions.workerSrc=base+"pdf.worker.min.mjs";
  PDFJS=m;return m}
async function pdfPagina(doc,n,alto){
  const pg=await doc.getPage(n);const v1=pg.getViewport({scale:1});const vp=pg.getViewport({scale:alto/v1.height});
  const c=document.createElement("canvas");c.width=Math.round(vp.width);c.height=Math.round(vp.height);
  const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);
  await pg.render({canvasContext:ctx,viewport:vp}).promise;try{pg.cleanup()}catch(e){}return c}
async function pdfAImagen(file){
  let lib;try{lib=await cargarPdfjs()}catch(e){console.warn("pdf.js",e);throw{msg:navigator.onLine===false?"Para abrir un PDF por primera vez en este equipo se necesita conexión. Intenta de nuevo con señal.":"Este navegador no pudo abrir el lector de PDF. Toma una foto o una captura de pantalla de la factura."}}
  let doc;try{doc=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),wasmUrl:new URL(PDFJS_DIR+"wasm/",location.href).href,enableXfa:false}).promise}
  catch(e){console.warn("pdf",e);throw{msg:e&&e.name==="PasswordException"?"El PDF tiene clave. Ábrelo, guárdalo sin clave o toma una captura de pantalla de la factura.":"No se pudo abrir el PDF. Revisa que sea la factura o boleta y que no esté dañado."}}
  try{
    const n=doc.numPages;
    if(n<=1)return{canvas:await pdfPagina(doc,1,2000),paginas:1};
    /* varias páginas: la primera (emisor y folio) y la última (totales), lado a lado */
    const a=await pdfPagina(doc,1,1600),b=await pdfPagina(doc,n,1600),g=24;
    const c=document.createElement("canvas");c.width=a.width+g+b.width;c.height=Math.max(a.height,b.height);
    const ctx=c.getContext("2d");ctx.fillStyle="#9AA5B1";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(a,0,0);ctx.drawImage(b,a.width+g,0);
    return{canvas:c,paginas:n}}
  catch(e){console.warn("pdf",e);throw{msg:"No se pudo dibujar el PDF. Toma una foto o una captura de pantalla de la factura."}}
  finally{try{doc.destroy()}catch(e){}}
}
/* PDF → imagen lista para guardar como foto del documento; avisa y devuelve null si no se pudo */
async function rdPdfImagen(file){
  const t=setTimeout(()=>toast("Abriendo el PDF…"),400);
  try{const x=await pdfAImagen(file);const c=x.canvas;
    const blob=await new Promise(res=>c.toBlob(res,"image/jpeg",0.85));if(!blob)throw{msg:"No se pudo convertir el PDF en imagen."};
    return{dataURL:c.toDataURL("image/jpeg",0.85),blob,paginas:x.paginas}}
  catch(e){toast((e&&e.msg)||"No se pudo abrir el PDF.");return null}
  finally{clearTimeout(t)}
}
/* el PDF original queda en el teléfono hasta subirse a la carpeta de la rendición */
async function rdGuardarPdf(r,d,file){
  if(file.size>PDF_MAX){toast("El PDF es muy grande para guardarlo (más de 15 MB): queda solo la imagen del documento.");return null}
  if(!IDB.db)return null;const t="q:"+uid();
  try{const buf=await file.arrayBuffer();await IDB.put("fotos",t,{data:buf,type:"application/pdf",actaId:r.id,k:d.k,col:"rendiciones"});QF[t]={actaId:r.id,k:d.k,col:"rendiciones",pdf:1};schedSync(800);return t}catch(e){return null}
}
function rdQuitarPdf(d){if(d.pdf)borrarFotoRef(d.pdf);delete d.pdf;delete d.pdfPags;delete d.pdfNombre}
async function rdPonerPdf(r,d,file,img){d.pdf=await rdGuardarPdf(r,d,file);if(!d.pdf)delete d.pdf;d.pdfPags=img.paginas;d.pdfNombre=String(file.name||"").slice(0,100)}
/* cambiar la foto o el PDF de un documento ya creado */
async function rdCambiarDoc(r,d,f){
  let img=null;
  if(esPdf(f)){img=await rdPdfImagen(f);if(!img)return}
  else if(!esImagen(f)){toast("Elige una foto o un PDF de la factura o boleta.");return}
  else{try{img=await rdHeicJpg(f)}catch(e){toast(msgImg(e,f),7000);return}} /* v126: HEIC a JPEG (img queda null si no es HEIC) */
  const nf=await rdGuardarFoto(r,d,img||f);if(!nf)return; /* v106 (C-04) */
  if(d.foto)borrarFotoRef(d.foto);rdQuitarPdf(d);
  d.foto=nf;if(img&&esPdf(f))await rdPonerPdf(r,d,f,img);
  const tv=d.deEscaneo?d.timbre:null;delete d.timbre;delete d.deEscaneo;{const t=await timbreLeer(img?img.blob:f);if(t)timbreAplicar(d,t);else if(tv)timbreAplicar(d,tv)}
  d.lectura={estado:navigator.onLine===false?"pendiente":"leyendo"};d.revisadoManual=false;rdTouch();render();leerDoc(r,d)
}
/* enlace del documento para el Excel: el PDF si existe, si no la foto */
function rdLinkDoc(r,d){const U=r.fotoUrl||{};if(d.pdf&&U[d.pdf])return{t:"Abrir PDF",u:U[d.pdf]};if(d.foto&&U[d.foto])return{t:"Abrir foto",u:U[d.foto]};return{t:"",u:""}}
function rdPdfNombre(r,d){return limpiaNombre(`${d.fecha||""}_${d.emisor||"documento"}_${d.folio||""}`).replace(/\s+/g,"_").replace(/^_+|_+$/g,"").slice(0,70)+".pdf"}
async function rdPdfBlob(d){
  const ref=d.pdf;if(!ref)return null;
  if(IDB.db){const rec=await IDB.get("fotos",ref).catch(()=>null)||await IDB.get("cache",ref).catch(()=>null);const b=await recBlob(rec);if(b)return new Blob([b],{type:"application/pdf"})}
  if(ref.startsWith("a:")&&DB&&navigator.onLine!==false&&esItemId(ref.slice(2))){
    try{const x=await leerArchivo(ref.slice(2));const b=await x.blob(); /* v196 */
      if(b&&b.size){try{if(IDB.db)await IDB.put("cache",ref,{data:await b.arrayBuffer(),type:"application/pdf"})}catch(e){}return new Blob([b],{type:"application/pdf"})}}catch(e){console.warn("pdf",e)}}
  return null}
async function rdAbrirPdf(r,d){
  if(!d.pdf){toast("Este documento no tiene PDF.");return}
  const b=await rdPdfBlob(d);const web=r.fotoUrl&&r.fotoUrl[d.pdf];
  if(!b&&!(web&&navigator.onLine!==false)){toast(d.pdf.startsWith("q:")?"El PDF todavía no se envía desde el equipo donde se agregó.":navigator.onLine===false?"Sin señal: el PDF se podrá abrir cuando vuelva la conexión.":"No se encontró el PDF.");return}
  const nombre=rdPdfNombre(r,d),url=b?URL.createObjectURL(b):"",file=b?new File([b],nombre,{type:"application/pdf"}):null;
  const comp=!!(file&&!ESCRITORIO()&&navigator.canShare&&(()=>{try{return navigator.canShare({files:[file]})}catch(e){return false}})());
  const pags=d.pdfPags>1?`El PDF tiene ${d.pdfPags} páginas. `:"";
  const m=document.createElement("div");m.className="modal";
  m.innerHTML=`<div class="sheet pdfv" role="dialog" aria-modal="true" aria-label="PDF del documento"><h3>${esc(d.emisor||"Documento")} · PDF</h3>
    ${!b?`<p>${pags}El PDF está en la carpeta de la rendición en OneDrive.</p><div class="btns"><button class="btn" data-m="close">Cerrar</button><a class="btn pri" href="${esc(web)}" target="_blank" rel="noopener" style="flex:1">Abrir en OneDrive</a></div>`
    :ESCRITORIO()?`<iframe class="pdfif" src="${esc(url)}" title="PDF del documento"></iframe><div class="btns"><button class="btn" data-m="close">Cerrar</button><a class="btn" href="${esc(url)}" download="${esc(nombre)}">Descargar</a><a class="btn pri" href="${esc(url)}" target="_blank" rel="noopener" style="flex:1">Abrir en otra pestaña</a></div>`
    :`<p>${pags}${comp?"Toca <b>Ver o compartir</b> para abrirlo, guardarlo en Archivos o enviarlo.":"Ábrelo para verlo completo o guardarlo."}</p><div class="btns"><button class="btn" data-m="close">Cerrar</button>${comp?`<button class="btn pri" data-m="share" style="flex:1">Ver o compartir</button>`:`<a class="btn pri" href="${esc(url)}" target="_blank" rel="noopener" download="${esc(nombre)}" style="flex:1">Abrir PDF</a>`}</div>`}
  </div>`;
  document.body.appendChild(m);document.body.style.overflow="hidden";
  const close=()=>{m.remove();document.body.style.overflow="";if(url)setTimeout(()=>URL.revokeObjectURL(url),60000)};
  m.addEventListener("click",e=>{const a=e.target.dataset&&e.target.dataset.m;if(e.target===m||a==="close")close();
    if(a==="share")navigator.share({files:[file],title:nombre}).catch(err=>{if(!err||err.name!=="AbortError")toast("No se pudo abrir: "+((err&&err.message)||"error"))})});
}
function rdPdfInfo(d){return d.pdf||d.pdfPags?`<div class="rdpdf"><span><span class="icw" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M9.5 13h5M9.5 16.5h5"/></svg></span> Documento en PDF${d.pdfPags>1?` · ${d.pdfPags} páginas: se ven la primera y la última`:""}</span>${d.pdf?`<button class="btn" data-a="rdVerPdf">Ver PDF original</button>`:""}</div>`:""}

/* ---------- OneDrive: carpeta, Excel mensual y PDF ---------- */
const carpetaRend=r=>[r.periodo,limpiaNombre(r.persona?r.persona.nombre:"Sin nombre")];
async function rdSubir(segs,name,blob,type){const s=await odPedir("/od/subida",{ruta:segs,nombre:name});return subirPorSesion(s,blob)} /* v195: el servidor abre la carga (PDF de hasta 15 MB, por partes) */
/* v195: maestros.json por el servidor */
const rdMaeEscribir=nuevo=>odPedir("/od/maestros",{datos:nuevo});
function rdXlsxBuild(periodo,soloId){return rdXlsxLibro(rendVals().filter(r=>r.periodo===periodo&&!r.anulada&&(!soloId||r.id===soloId)))}
/* v166: cómo se contabilizó (para el Excel) */
const rdFormaContab=r=>!r||r.estado!=="contabilizada"?"":r.contab&&r.contab.finnegans?"Directo a FinnegansGO":r.exportada?"Excel para FinnegansGO":"Marcar contabilizada";
const rdContabCols=r=>{const c=r.estado==="contabilizada"&&r.contab||null;return c?[c.asiento||"",c.fecha?fmtD(String(c.fecha).slice(0,10)):"",c.por?quien(c.por):"",rdFormaContab(r)]:["","","",""]};
/* v166: un libro con las rendiciones que se le pasen (un mes, una rendición o un rango de meses) */
function rdXlsxLibro(RS,comoLibro){ /* v231: comoLibro devuelve el libro (datos de una persona) */
  RS=RS.slice().sort((a,b)=>String(a.periodo).localeCompare(String(b.periodo))||String(a.persona&&a.persona.nombre).localeCompare(String(b.persona&&b.persona.nombre)));const wb=XLSX.utils.book_new();
  const h=["Período","Persona","RUT","Estado rendición","Tipo documento","Emisor","RUT emisor","Folio","Fecha","Neto","IVA","Total","Centro de costo","Código centro","Tipo de gasto","Detalle","Cuenta","Producto","Partida","Bien de uso","Tercero","Lectura","Datos en blanco","Revisión","Observación","Jefatura","Aprobación jefatura","Contabilidad","Aprobación contable","N° asiento","Contabilizada el","Contabilizada por","Forma de contabilizar","Documento"]; /* v166: contabilización */
  const rows=[h];const links=[];
  RS.forEach(r=>docsDe(r).forEach(d=>{const le=d.lectura||{},cat=gastoDe(d),ce=centroDoc(r,d),im=imputar(r,ncRef(r,d)||d);rows.push([r.periodo,r.persona?r.persona.nombre:"",r.persona&&r.persona.rut||"",RD_ESTADO[r.estado]||r.estado,TIPO_DOC[d.tipo]||d.tipo||"",d.emisor||"",d.rut||"",d.folio||"",d.fecha?fmtD(d.fecha):"",(esNC(d)?-1:1)*num(d.neto)||"",(esNC(d)?-1:1)*num(d.iva)||"",valDoc(d),centroNombre(ce),ce,cat?cat.n:(d.gasto||""),[d.glosa||"",colPersTxt(d)].filter(Boolean).join(" · "),im.cuenta,im.prod,im.part,im.bu,im.ter,le.estado==="ok"?(d.revisadoManual?"IA + corrección manual":"IA"):"Manual",docAdvertencias(r,d).join(" · "),d.estadoRev==="ok"?"Revisada":d.estadoRev==="obs"?"Por corregir":"",d.obsRev||"",r.aprobJef?quien(r.aprobJef.por):(r.jefatura&&r.jefatura.nombre)||"",r.aprobJef?fmtD(r.aprobJef.fecha):"",r.aprobCont?quien(r.aprobCont.por):(r.aprobadaPor?quien(r.aprobadaPor):""),r.aprobCont?fmtD(r.aprobCont.fecha):(r.aprobadaFecha?fmtD(r.aprobadaFecha):""),...rdContabCols(r),rdLinkDoc(r,d).t]);{const L=rdLinkDoc(r,d);if(L.u)links.push([rows.length-1,L.u])}}));
  const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=[9,24,12,18,16,30,14,10,11,10,10,12,22,16,30,36,9,9,9,11,12,10,30,10,30,20,12,20,12,12,12,20,22,10].map(w=>({wch:w}));ws["!freeze"]={xSplit:0,ySplit:1};ws["!autofilter"]={ref:XLSX.utils.encode_range({s:{r:0,c:0},e:{r:rows.length-1,c:h.length-1}})};
  links.forEach(([rw,u])=>{const c=ws[XLSX.utils.encode_cell({r:rw,c:h.length-1})];if(c)c.l={Target:u,Tooltip:"Abrir en OneDrive"}});XLSX.utils.book_append_sheet(wb,ws,"Documentos");
  const res=[["Período","Persona","Estado","Documentos","Total","Jefatura","Contabilidad","N° asiento","Contabilizada por","Forma de contabilizar"]]; /* v166 */
  RS.forEach(r=>{const k=rdContabCols(r);res.push([r.periodo,r.persona?r.persona.nombre:"",RD_ESTADO[r.estado]||r.estado,docsDe(r).length,totalRend(r),r.aprobJef?`${quien(r.aprobJef.por)} ${fmtD(r.aprobJef.fecha)}`:"",r.aprobCont?`${quien(r.aprobCont.por)} ${fmtD(r.aprobCont.fecha)}`:"",k[0],k[2],k[3]])});
  const sumar=(L,clave)=>{const o={};L.forEach(r=>{const c=clave(r)||"Sin dato";(o[c]=o[c]||{n:0,t:0}).n++;o[c].t+=totalRend(r)});return o};
  const apr=RS.filter(r=>r.estado==="aprobada"||r.estado==="contabilizada");
  res.push([]);res.push(["Aprobado por mes","","Rendiciones","","Total"]);Object.entries(sumar(apr,r=>r.periodo)).sort((a,b)=>a[0].localeCompare(b[0])).forEach(([k,v])=>res.push([k,"",v.n,"",v.t]));
  res.push([]);res.push(["Aprobado en Contabilidad por","","Rendiciones","","Total"]);Object.entries(sumar(apr,r=>r.aprobCont?quien(r.aprobCont.por):"")).sort((a,b)=>b[1].t-a[1].t).forEach(([k,v])=>res.push([k,"",v.n,"",v.t]));
  res.push([]);res.push(["Contabilizado por","","Rendiciones","","Total"]);Object.entries(sumar(RS.filter(r=>r.estado==="contabilizada"),r=>r.contab&&r.contab.por?quien(r.contab.por):"")).sort((a,b)=>b[1].t-a[1].t).forEach(([k,v])=>res.push([k,"",v.n,"",v.t]));
  const porC={},porG={};RS.filter(r=>r.estado==="aprobada"||r.estado==="contabilizada").forEach(r=>docsDe(r).forEach(d=>{const ce=centroNombre(centroDoc(r,d))||"Sin centro",g=(gastoDe(d)||{}).n||"Sin tipo";porC[ce]=(porC[ce]||0)+valDoc(d);porG[g]=(porG[g]||0)+valDoc(d)}));
  res.push([]);res.push(["Aprobado por centro de costo","","","","Total"]);Object.entries(porC).sort((a,b)=>b[1]-a[1]).forEach(([k,v])=>res.push([k,"","","",v]));res.push([]);res.push(["Aprobado por tipo de gasto","","","","Total"]);Object.entries(porG).sort((a,b)=>b[1]-a[1]).forEach(([k,v])=>res.push([k,"","","",v]));
  const w2=XLSX.utils.aoa_to_sheet(res);w2["!cols"]=[{wch:30},{wch:24},{wch:24},{wch:12},{wch:14},{wch:26},{wch:26},{wch:12},{wch:22},{wch:22}];XLSX.utils.book_append_sheet(wb,w2,"Resumen");
  if(comoLibro)return wb;
  return XLSX.write(wb,{bookType:"xlsx",type:"array"});
}
/* v196: con odLee, quien rinde solo tiene sus rendiciones: el Excel del mes lo rearma Contabilidad (o el administrador) */
/* v280: el Excel del mes siempre al día (Benja, 13-12-2026: una rendición enviada el 11-12 no estaba en el Excel, «eso no puede
   pasar»). Antes solo se rearmaba cuando Contabilidad hacía algo con una rendición de ese mes en su equipo; lo que hacían los demás
   (enviar, aprobar como jefatura, agregar documentos) no lo actualizaba. La firma de un mes resume lo que sale en su Excel: cada
   rendición con su versión en OneDrive, su fecha de cambio, su estado y si está anulada. */
function rdFirmaMes(p){const L=rendVals().filter(r=>r&&r.periodo===p).map(r=>[r.id,ETAGS[rkey("rendiciones",r.id)]||"",r.actualizado||"",r.estado||"",r.anulada?1:0].join("|")).sort();
  const t=L.join("\n");let h=5381;for(let i=0;i<t.length;i++)h=((h<<5)+h+t.charCodeAt(i))|0;return L.length+":"+(h>>>0).toString(36)}
async function rdXlsxUpload(periodo){if(!esContab())return;await rdSubir([periodo],`Rendiciones_${periodo}.xlsx`,new Blob([rdXlsxBuild(periodo)]),"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}
/* v281: rearmar el Excel cuando cambia algo del mes pasó a excelesAlDia (index.html), para todos los Excel consolidados */
async function rdArchivos(r,marcada){
  try{if(!marcada)pdfMarca("rend:"+r.id);await pdfsEnCola(); /* v312: el PDF, por la lista de informes por subir (index.html) */
    await subirExcel("rend:"+r.periodo,false,()=>rdXlsxUpload(r.periodo));
  }catch(e){console.warn("archivos rendición",e)}
}
async function rdPdf(r,subir){
  if(!window.jspdf){toast("No se pudo cargar el generador de PDF.");return}
  await flush();if(!subir)toast("Preparando el resumen…");
  const D=docsDe(r);const IM=await pdfImgs(D.map(d=>d.foto),!subir); /* v248 */
  const {jsPDF}=window.jspdf;const doc=new jsPDF({unit:"mm",format:"a4"});const X=15,W=180;let y=10;
  const nueva=()=>{doc.addPage();y=15};const chk=h=>{if(y+h>282)nueva()};
  const AZ=[44,76,164],VE=[36,140,60],CA=[100,60,20];try{doc.addImage(MARCA,"PNG",X,y,22.5,20.3)}catch(e){}
  doc.setFont("helvetica","bold");doc.setFontSize(15);doc.setTextColor(...AZ);doc.text("Rendición de gastos",X+28,y+9);doc.setTextColor(90);doc.setFontSize(10);doc.setFont("helvetica","normal");doc.text(`${r.persona?r.persona.nombre:""}${r.persona&&r.persona.rut?" · "+r.persona.rut:""} · ${rdTitulo(r)} · ${RD_ESTADO[r.estado]||r.estado}`,X+28,y+16);doc.setTextColor(0);doc.setFillColor(...AZ);doc.rect(X,y+23.5,W*0.5,1.6,"F");doc.setFillColor(...VE);doc.rect(X+W*0.5,y+23.5,W*0.3,1.6,"F");doc.setFillColor(...CA);doc.rect(X+W*0.8,y+23.5,W*0.2,1.6,"F");y+=31;
  doc.setFontSize(9.5);doc.text(`Documentos: ${D.length} · Total: ${fmtP(totalRend(r))}${r.enviada?` · Enviada: ${fmtD(r.enviada)}`:""}`,X,y);y+=5;
  const apr=[r.aprobJef?`Jefatura: ${quien(r.aprobJef.por)} el ${fmtD(r.aprobJef.fecha)}`:"",r.aprobCont?`Contabilidad: ${quien(r.aprobCont.por)} el ${fmtD(r.aprobCont.fecha)}`:"",r.contab&&r.contab.asiento?`Asiento FinnegansGO ${rdNumAs(r.contab.asiento)}`:""].filter(Boolean).join(" · ");
  if(apr){doc.text(doc.splitTextToSize(apr,W)[0],X,y);y+=5}y+=3;
  const cols=[{t:"Fecha",w:18},{t:"Emisor",w:50},{t:"RUT",w:24},{t:"Folio",w:18},{t:"Centro / gasto",w:42},{t:"Total",w:28,r:1}];
  const headT=()=>{chk(8);doc.setFillColor(221,235,247);doc.rect(X,y-4.5,W,6.5,"F");doc.setFont("helvetica","bold");doc.setFontSize(8.5);let x=X;cols.forEach(c=>{doc.text(c.t,c.r?x+c.w-1.5:x+1.5,y,c.r?{align:"right"}:undefined);x+=c.w});doc.setFont("helvetica","normal");y+=6};
  headT();
  D.forEach(d=>{const em=doc.splitTextToSize(d.emisor||"",cols[1].w-3),pg=doc.splitTextToSize([centroNombre(centroDoc(r,d)),(gastoDe(d)||{}).n].filter(Boolean).join(" / "),cols[4].w-3);const h=Math.max(5.2,Math.max(em.length,pg.length)*4)+(d.glosa||d.obsRev?4.5:0);chk(h+1);if(y+h>282){nueva();headT()}
    if(d.estadoRev==="obs"){doc.setFillColor(250,228,228);doc.rect(X,y-3.8,W,h,"F")}
    let x=X;doc.setFontSize(8.5);const v=[d.fecha?fmtD(d.fecha):"",null,d.rut||"",d.folio||"",null,fmtDoc(d)];
    cols.forEach((c,i)=>{if(i===1)doc.text(em,x+1.5,y);else if(i===4)doc.text(pg,x+1.5,y);else doc.text(String(v[i]),c.r?x+c.w-1.5:x+1.5,y,c.r?{align:"right"}:undefined);x+=c.w});
    if(d.glosa||d.obsRev||colPersTxt(d)||esKm(d)){doc.setTextColor(90);doc.setFontSize(7.8);doc.text(doc.splitTextToSize((d.glosa?d.glosa:"")+(esKm(d)?kmLinea(d):"")+(colPersTxt(d)?`${d.glosa?"  · ":""}${colPersTxt(d)}`:"")+(d.obsRev?`  · Obs.: ${d.obsRev}`:""),W-22)[0],X+19.5,y+Math.max(em.length,pg.length)*4-0.5);doc.setTextColor(0)}
    y+=h});
  chk(8);doc.setFont("helvetica","bold");doc.setFontSize(10);doc.text(`Total ${fmtP(totalRend(r))}`,X+W-1.5,y+1,{align:"right"});doc.setFont("helvetica","normal");y+=10;
  /* fotos, 2 por fila */
  const fs=D.filter(d=>d.foto&&IM[d.foto]);if(fs.length){chk(12);doc.setFont("helvetica","bold");doc.setFontSize(11);doc.text("Imágenes de los documentos",X,y);y+=6;const IW=(W-6)/2,MH=95;let col=0;
    fs.forEach(d=>{const im=IM[d.foto];if(col===0)chk(MH+10);let w=IW,hh=w*im.h/im.w;if(hh>MH){hh=MH;w=hh*im.w/im.h}const x=X+col*(IW+6)+(IW-w)/2;try{doc.addImage(im.data,"JPEG",x,y,w,hh)}catch(e){}doc.setFontSize(8);doc.setFont("helvetica","normal");doc.text(doc.splitTextToSize(`${d.emisor||""} · ${d.fecha?fmtD(d.fecha):""} · ${fmtP(num(d.total))}`,IW)[0],X+col*(IW+6),y+MH+4);col++;if(col===2){col=0;y+=MH+9}});if(col===1)y+=MH+9}
  const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);doc.setFont("helvetica","normal");doc.setFontSize(7.5);doc.setTextColor(110);doc.text(`Página ${i} de ${n}`,195,289,{align:"right"});const a=autoriaTxt(r);if(a)doc.text(doc.splitTextToSize("Registro en la app: "+a.charAt(0).toLowerCase()+a.slice(1),150)[0],15,289);doc.setTextColor(0)}
  const name=`Rendicion_${r.periodo}_${limpiaNombre(r.persona?r.persona.nombre:"").replace(/\s+/g,"_")}${(r.n||1)>1?"_"+r.n:""}.pdf`;
  if(subir==="blob")return{blob:doc.output("blob"),nombre:name}; /* v182: para adjuntarlo en FinnegansGO */
  if(subir){await rdSubir(carpetaRend(r),name,doc.output("blob"),"application/pdf");return pdfFotosOk(D.map(d=>d.foto),IM)} /* v312 */
  await guardarPDF(doc,name,"Resumen listo.",IM); /* v317 */
}

/* ---------- v254: «Resumen» para jefaturas en el computador (Benja, 01-12-2026) ----------
   v255: más detalle (Benja): también las rendiciones propias, detalle al tocar un centro, un tipo de gasto o una persona, tendencia de
   6 meses, tiempos de aprobación, hallazgos vencidos, predios sin visita y actas del mes. Lo ven las jefaturas (Aprobadores con rol
   «jef») y el administrador; el botón está en el menú de la izquierda. */
const JR_ICO=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>`;
let JR_PER="";
const jefResPuede=()=>!!(ME&&(esAdmin()||esContab()||aprobadores().some(a=>a.rol==="jef"&&a.correo===meCorreo()))); /* v267: también Contabilidad */
const JR_EST=["enviada","revcont","aprobada","contabilizada"];
function jrEquipo(){return rendVals().filter(r=>r&&!r.anulada&&(soyJefeDe(r)||esAdmin()||esContab()||esPropia(r)))} /* v267: Contabilidad ve a todas las personas */ /* v255: también las propias */
const jrDias=f=>{if(!f)return null;const d=Math.floor((Date.now()-new Date(String(f).slice(0,10)+"T12:00:00").getTime())/864e5);return d<0?0:d};
const jrMes=p=>{const [y,m]=String(p).split("-");const t=(FD_MESL[(+m||1)-1]||"");return t.charAt(0).toUpperCase()+t.slice(1)+(y&&y!==today().slice(0,4)?" "+y:"")};
const jrMesAnt=(p,i)=>{const [y,m]=String(p).split("-").map(Number);const x=new Date(y,m-1-i,1);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}`};
function jrMeses(){const d=new Date(),L=[];for(let i=0;i<3;i++){const x=new Date(d.getFullYear(),d.getMonth()-i,1);L.push(`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}`)}return L}
const jrNom=r=>((r.persona&&r.persona.nombre)||"Sin nombre")+(esPropia(r)?" (tú)":"");
const jrN1=n=>(Math.round(n*10)/10).toLocaleString("es-CL",{maximumFractionDigits:1});
const jrGasto=d=>{const g=gastoDe(d);return g?{id:g.id,n:g.n}:{id:"",n:"Sin tipo de gasto"}};
/* los documentos del mes del equipo, con su rendición, centro y tipo de gasto */
function jrDocs(per){const L=[];jrEquipo().filter(r=>r.periodo===per&&JR_EST.includes(r.estado)).forEach(r=>docsDe(r).forEach(d=>L.push({r,d,c:centroDoc(r,d)||"",g:jrGasto(d),v:valDoc(d),p:jrNom(r)})));return L}
function jrBarras(grupos,tot,clave){const max=Math.max(1,...grupos.map(x=>x.v));
  return `<div class="jr-bars" role="list">${grupos.map(x=>{const pc=tot?Math.round(x.v/tot*100):0;
    return `<button type="button" class="jr-bar" role="listitem" data-a="jefrDet" data-k="${esc(clave+":"+x.k)}" title="${esc(x.n)}: ${fmtP(x.v)} (${pc} % del mes). Toca para ver los documentos."><span class="jr-bn">${esc(x.n)}</span><span class="jr-bt"><i style="width:${Math.max(1.5,x.v/max*100).toFixed(1)}%"></i></span><span class="jr-bv">${fmtP(x.v)}</span></button>`}).join("")}</div>`}
const jrAgrupar=(L,kf,nf)=>{const m={};L.forEach(x=>{const k=kf(x);const o=m[k]||(m[k]={k,n:nf(x),v:0,docs:0});o.v+=x.v;o.docs++});return Object.values(m).filter(o=>Math.abs(o.v)>0.5).sort((a,b)=>b.v-a.v)};
/* tiempos de cada paso, por el historial de la rendición (días con decimal) */
function jrTiempos(E){const t=(r,re)=>{const h=(r.hist||[]).find(x=>re.test(String(x.a||"")));return h&&h.fecha?new Date(h.fecha).getTime():null};
  const P={jef:[],cont:[],contab:[]},desde=jrMesAnt(jrMeses()[0],2);
  E.filter(r=>String(r.periodo)>=desde).forEach(r=>{const e=t(r,/^(enviada|reenviada)/),j=t(r,/^aprobada por jefatura/),c=t(r,/^aprobada por Contabilidad/),z=t(r,/^contabilizada/);
    if(e&&j&&j>=e)P.jef.push((j-e)/864e5);if(c&&(j||e)&&c>=(j||e))P.cont.push((c-(j||e))/864e5);if(z&&c&&z>=c)P.contab.push((z-c)/864e5)});
  const prom=L=>L.length?L.reduce((s,x)=>s+x,0)/L.length:null;return {jef:prom(P.jef),cont:prom(P.cont),contab:prom(P.contab),n:[P.jef.length,P.cont.length,P.contab.length]}}
/* v256: ordenar una tabla del resumen tocando el encabezado (data-o="n": número; si no, texto; data-v en la celda: el valor para ordenar) */
const JR_TH=(t,o,cls)=>`<th${cls?` class="${cls}"`:""} data-o="${o||"t"}" aria-sort="none"><button type="button" class="jr-th" data-a="jefrOrd" title="Ordenar por ${esc(String(t).toLowerCase())}">${t}<span class="jr-fl" aria-hidden="true"></span></button></th>`;
function jrOrdenar(th){const tb=th&&th.closest("table"),body=tb&&tb.tBodies[0];if(!body)return;const fila=th.parentNode,i=[...fila.children].indexOf(th),num=th.dataset.o==="n";
  const asc=th.getAttribute("aria-sort")!=="ascending";[...fila.children].forEach(x=>{if(x.dataset.o)x.setAttribute("aria-sort","none")});th.setAttribute("aria-sort",asc?"ascending":"descending");
  const val=tr=>{const td=tr.children[i];if(!td)return num?-Infinity:"";const dv=td.dataset.v;
    if(!num)return String(dv!==undefined?dv:td.innerText.trim()).toLowerCase();
    const n=dv!==undefined?parseFloat(dv):parseFloat(td.innerText.replace(/[^\d,-]/g,"").replace(",",".")); /* el texto: $1.234 o 84,8 % */
    return isNaN(n)?-Infinity:n};
  [...body.rows].map((r,k)=>({r,k,v:val(r)})).sort((a,b)=>{const c=num?a.v-b.v:a.v.localeCompare(b.v,"es");return (asc?c:-c)||a.k-b.k}).forEach(x=>body.appendChild(x.r))}
/* v259: en el teléfono, cada celda lleva el nombre de su columna (data-l) y cada tabla un «Ordenar por» */
const jrThTxt=th=>String(th.innerText||"").replace(/[↕▲▼]/g,"").trim();
function jrTrasRender(root){if(!root)return;root.querySelectorAll("table.jr-t").forEach(tb=>{const ths=[...(tb.tHead?tb.tHead.rows[0].cells:[])];if(!ths.length)return;
    const nom=ths.map(jrThTxt);[...tb.tBodies[0].rows].forEach(tr=>[...tr.cells].forEach((td,i)=>{if(i>0&&nom[i]&&!td.dataset.l)td.dataset.l=nom[i]}));
    const ord=ths.filter(th=>th.dataset.o),w=tb.closest(".jr-tw")||tb;if(!ord.length||tb.tBodies[0].rows.length<2||(w.previousElementSibling&&w.previousElementSibling.classList.contains("jr-ordsel")))return;
    const ops=[];ord.forEach(th=>{const n=jrThTxt(th),i=ths.indexOf(th),fe=/^(Fecha|Plazo|Última)/.test(n);
      if(th.dataset.o==="n"){ops.push([i,"d",`${n}: mayor a menor`]);ops.push([i,"a",`${n}: menor a mayor`])}else if(fe){ops.push([i,"d",`${n}: más reciente`]);ops.push([i,"a",`${n}: más antigua`])}else ops.push([i,"a",`${n}: A a Z`])});
    const lb=document.createElement("label");lb.className="jr-ordsel";lb.innerHTML=`<span>Ordenar por</span><select><option value="">Como viene</option>${ops.map(o=>`<option value="${o[0]}:${o[1]}">${esc(o[2])}</option>`).join("")}</select>`;
    lb.querySelector("select").addEventListener("change",e=>{const [i,dir]=e.target.value.split(":");const th=ths[+i];if(!th)return;th.setAttribute("aria-sort",dir==="a"?"none":"ascending");jrOrdenar(th)});
    w.parentNode.insertBefore(lb,w)})}
/* tarjeta del Inicio (sin el menú de la izquierda: teléfono y tablet) */
function jrInicioHTML(){try{if(!jefResPuede()||latAncho())return"";const per=today().slice(0,7),n=rendVals().filter(r=>!r.anulada&&puedeJefatura(r)).length,tot=jrDocs(per).reduce((s,x)=>s+x.v,0);
  return `<button class="jr-ini" data-a="jefr"><span class="jr-ini-i" aria-hidden="true">${JR_ICO}</span><span class="jr-ini-t"><b>Resumen de tu equipo</b><span>${n?`<em>${n} por aprobar</em> · `:""}gasto de ${esc(jrMes(per).toLowerCase())} ${fmtP(tot)}</span></span><span class="jr-ini-c" aria-hidden="true">›</span></button>`}catch(e){console.warn("resumen inicio",e);return""}}
function jrDetalle(k){const per=JR_PER,L=jrDocs(per),[t,...v]=String(k).split(":"),val=v.join(":");
  const D=L.filter(x=>t==="c"?x.c===val:t==="g"?x.g.id===val:x.p===val).sort((a,b)=>String(a.d.fecha||"").localeCompare(String(b.d.fecha||"")));
  const tit=t==="c"?(val?centroNombre(val):"Sin centro de costo"):t==="g"?(D[0]?D[0].g.n:"Sin tipo de gasto"):val,tot=D.reduce((s,x)=>s+x.v,0);
  const col3=t==="p"?"Centro de costo":"Persona";
  const m=document.createElement("div");m.className="modal jrm";
  m.innerHTML=`<div class="sheet jrs" role="dialog" aria-modal="true" aria-label="${esc(tit)}"><div class="jrs-cab"><div><h3>${esc(tit)}</h3><p class="jrs-res">${esc(jrMes(per))} · ${D.length} ${D.length===1?"documento":"documentos"} · <b>${fmtP(tot)}</b></p></div><button type="button" class="btn" data-m="cerrar">Cerrar</button></div>
    ${D.length>1?`<div class="jrs-bus"><input type="search" class="jrs-q" placeholder="Buscar: persona, emisor, N°, tipo de gasto…" aria-label="Buscar en estos documentos" autocomplete="off" enterkeyhint="search"></div><p class="jrs-nada" hidden>Ningún documento coincide con la búsqueda.</p>`:""}
    <div class="jr-tw"><table class="jr-t"><thead><tr>${JR_TH("Fecha")}${JR_TH(col3)}${JR_TH("Documento")}${JR_TH(t==="g"?"Centro de costo":"Tipo de gasto")}${JR_TH("Total","n","jr-num")}<th></th></tr></thead><tbody>${D.map(x=>`<tr data-val="${x.v}">
      <td class="jr-nw" data-v="${esc(x.d.fecha||"")}">${esc(x.d.fecha?fmtD(x.d.fecha):"")}</td><td>${esc(t==="p"?(x.c?centroNombre(x.c):"Sin centro"):x.p)}</td><td><b>${esc(x.d.emisor||"Sin emisor")}</b><span class="jr-sub">${esc(x.d.tipo==="km"?"Kilometraje":x.d.tipo||"")}${x.d.folio?" N° "+esc(x.d.folio):""}</span></td>
      <td>${esc(t==="g"?(x.c?centroNombre(x.c):"Sin centro"):x.g.n)}</td><td class="jr-num">${fmtP(x.v)}</td><td class="jr-acc"><button class="btn jr-btn" data-a="rdAbrirDoc" data-id="${esc(x.r.id)}" data-k="${esc(x.d.k)}" title="Abrir este documento">Abrir</button></td></tr>`).join("")}</tbody></table></div></div>`;
  document.body.appendChild(m);document.body.style.overflow="hidden";jrTrasRender(m); /* v259 */
  const cerrar=()=>{m.remove();document.body.style.overflow=""};
  const q=m.querySelector(".jrs-q");if(q){const res=m.querySelector(".jrs-res"),nada=m.querySelector(".jrs-nada"),filas=[...m.querySelectorAll("tbody tr")];
    q.addEventListener("input",()=>{const t=normTxt(q.value.trim());let n=0,s=0;filas.forEach(tr=>{const ok=!t||normTxt(tr.innerText).includes(t);tr.hidden=!ok;if(ok){n++;s+=+tr.dataset.val||0}});
      res.innerHTML=`${esc(jrMes(per))} · ${t?`${n} de ${D.length}`:D.length} ${D.length===1?"documento":"documentos"} · <b>${fmtP(s)}</b>`;nada.hidden=n>0});
    if(ESCRITORIO())setTimeout(()=>{try{q.focus()}catch(e){}},50)} /* v256: buscador */
  m.addEventListener("click",e=>{if(e.target===m||(e.target.dataset&&e.target.dataset.m==="cerrar")||e.target.closest("[data-a]")&&!e.target.closest("[data-a=jefrOrd]"))cerrar()})} /* v256: ordenar no cierra */
/* ---------- v267: indicadores del procedimiento de Rendiciones (11.1) ---------- */
const KPI={plazo:{t:"Rendiciones en plazo",meta:95,mt:"≥\u00a095\u00a0%",c:"Enviadas hasta el día 20 del mes",f:"Rendiciones enviadas hasta el día del plazo / rendiciones del mes"},
  pago:{t:"Pago oportuno",meta:100,mt:"100\u00a0%",c:"Aprobadas y pagadas el mismo mes",f:"Rendiciones aprobadas pagadas a fin de mes / rendiciones aprobadas en el mes"},
  rech:{t:"Documentos rechazados",meta:5,mt:"≤\u00a05\u00a0%",menor:true,c:"Devueltos o quitados por Contabilidad",f:"Documentos devueltos o quitados por Contabilidad / documentos rendidos"},
  cob:{t:"Cobertura de difusión",meta:100,mt:"100\u00a0%",c:"Personas que rinden con la capacitación registrada",f:"Personas que rinden capacitadas / personas que rinden (últimos 12 meses)"}};
const kpiNum=(k,p)=>(k==="rech"&&p<10?Math.round(p*10)/10:Math.round(p)).toLocaleString("es-CL")+"\u00a0%";
const KPI_RECH_DESDE="2026-12"; /* desde la v267 se guardan los documentos devueltos por Contabilidad */
const kpiFin=m=>{const [y,mm]=String(m).split("-").map(Number);return `${m}-${String(new Date(y,mm,0).getDate()).padStart(2,"0")}`};
const kpiLim=m=>`${m}-${String(rdPlazoDia(m)).padStart(2,"0")}`;
const kpiEnvio1=r=>{const h=(r.hist||[]).filter(x=>/^enviada/.test(String(x.a||""))&&x.fecha).map(x=>isoLocal(x.fecha)).sort();return h[0]||(r.estado!=="borrador"&&r.enviada?String(r.enviada).slice(0,10):"")};
const kpiAprob=r=>{const h=(r.hist||[]).filter(x=>/^aprobada por Contabilidad/.test(String(x.a||""))&&x.fecha).map(x=>isoLocal(x.fecha)).sort();return h.pop()||(r.aprobCont&&r.aprobCont.fecha?isoLocal(r.aprobCont.fecha):"")};
const kpiRends=()=>rendVals().filter(r=>r&&!r.anulada);
function kpiPlazo(m){const lim=kpiLim(m),hoy=today(),L=[];
  kpiRends().filter(r=>r.periodo===m&&(docsDe(r).length||r.estado!=="borrador")).forEach(r=>{const f=kpiEnvio1(r);
    if(f&&f<=lim)L.push({r,ok:true,f,t:"En plazo"});else if(f)L.push({r,ok:false,f,t:"Fuera de plazo"});else if(hoy>lim)L.push({r,ok:false,f:"",t:"Sin enviar"})});
  return{n:L.filter(x=>x.ok).length,d:L.length,L,abierto:hoy<=lim,sin:m<RD_PLAZO_DESDE,nota:`Plazo: ${fmtD(lim)}`}}
function kpiPago(m){const fin=kpiFin(m),L=[];
  kpiRends().filter(r=>["aprobada","contabilizada"].includes(r.estado)).forEach(r=>{const a=kpiAprob(r);if(!a||a.slice(0,7)!==m)return;
    if(r.estado==="aprobada"){L.push({r,ok:false,a,t:"Por contabilizar"});return}
    const g=fdPago(r);if(!g){if(FD.t)L.push({r,ok:null,a,t:"Sin dato en Finnegans"});return}
    if(g.e==="fondo")return; /* se descontó del fondo: no necesita pago */
    if(g.e==="ok"){const ok=!g.f||g.f<=fin;L.push({r,ok,a,t:g.f?`Pago registrado el ${fmtD(g.f)}`:"Pago registrado"});return}
    L.push({r,ok:false,a,t:"Sin pago registrado"})});
  const V=L.filter(x=>x.ok!==null);return{n:V.filter(x=>x.ok).length,d:V.length,L,abierto:today()<=fin,listo:!!FD.t,nota:"Según las órdenes de pago en Finnegans"}}
function kpiRech(m){const L=[];let tot=0;
  kpiRends().filter(r=>r.periodo===m&&r.estado!=="borrador"&&kpiEnvio1(r)).forEach(r=>{const ks=new Set(docsDe(r).map(d=>d.k)),rec=new Map();
    (r.rechazos||[]).forEach(x=>(x.docs||[]).forEach(k=>{if(!rec.has(k))rec.set(k,{t:"Devuelto para corregir",f:isoLocal(x.fecha)})}));
    quitadosDe(r).forEach(q=>rec.set(q.k||("q"+rec.size),{t:"Quitado por repetido",f:isoLocal(q.fecha),d:q.doc}));
    rec.forEach((v,k)=>{const d=v.d||(r.docs||{})[k]||{};L.push({r,d,ok:false,t:v.t,f:v.f})});
    tot+=new Set([...ks,...rec.keys()]).size});
  return{n:L.length,d:tot,L,sin:m<KPI_RECH_DESDE,abierto:today()<=kpiFin(m),nota:"Se registra desde diciembre de 2026"}}
function kpiCob(){const hoy=today(),d0=new Date();d0.setFullYear(d0.getFullYear()-1);const desde=isoLocal(d0),cap=new Map(),per=new Map();
  (permVe("ax")?Object.values(ACTAS):[]).filter(a=>a&&!a.anulada&&a.tipo==="capacitacion"&&a.estado==="cerrada"&&/rendici/i.test(normTxt(a.tema||""))&&String(a.fecha||"")>=desde)
    .forEach(a=>(a.participantes||[]).forEach(p=>{const n=normRut(p.rut);if(n&&!cap.has(n))cap.set(n,a)}));
  kpiRends().forEach(r=>{const f=kpiEnvio1(r),n=normRut(r.persona&&r.persona.rut);if(n&&f&&f>=desde&&f<=hoy&&!per.has(n))per.set(n,r)});
  const L=[...per.entries()].map(([n,r])=>({r,ok:cap.has(n),t:cap.has(n)?`Capacitación del ${fmtD(cap.get(n).fecha)}`:"Sin capacitación registrada"}));
  return{n:L.filter(x=>x.ok).length,d:L.length,L,sinAx:!permVe("ax"),nota:"Capacitaciones cerradas cuyo tema dice «rendición»"}}
const kpiCalc=(k,m)=>k==="plazo"?kpiPlazo(m):k==="pago"?kpiPago(m):k==="rech"?kpiRech(m):kpiCob();
const kpiPct=x=>x&&x.d?x.n/x.d*100:null;
const kpiCumple=(k,p)=>p===null?null:KPI[k].menor?p<=KPI[k].meta:p>=KPI[k].meta-1e-9;
function kpiCelda(k,m){const x=kpiCalc(k,m),na=(t,ti)=>`<span class="kpi-v na"${ti?` title="${esc(ti)}"`:""}>${t}</span>`;
  if(k==="pago"&&!x.listo)return na(FD.cargando?"Consultando…":"–","Sin datos de Finnegans todavía");
  if(k==="rech"&&x.sin)return na("–","Se registra desde diciembre de 2026");
  if(k==="plazo"&&x.sin)return na("–","El plazo del día 20 rige desde noviembre de 2026");
  if(k==="cob"&&x.sinAx)return na("Sin acceso a Actas");
  const p=kpiPct(x);if(p===null)return na("–",x.abierto?"El mes todavía no termina":"Sin rendiciones en este mes");
  const c=kpiCumple(k,p);
  return `<button type="button" class="kpi-v ${x.abierto?"ab":c?"ok":"mal"}" data-a="kpiDet" data-k="${k}" data-m="${esc(m||"")}" title="Ver el detalle">${kpiNum(k,p)}<small>${x.n} de ${x.d}${k==="rech"?" doc.":""}</small>${x.abierto?"<small>en curso</small>":""}</button>`}
function kpiHTML(per){if(!esContab())return "";try{
  if(!FD.t)fdAutoT();
  const M=[5,4,3,2,1,0].map(i=>jrMesAnt(per,i));
  const fila=k=>`<tr><th scope="row"><b>${KPI[k].t}</b><span class="jr-sub">${KPI[k].c}</span></th><td class="kpi-meta" data-l="Meta">${KPI[k].mt}</td>${M.map(m=>`<td class="kpi-c${m===per?" on":""}">${kpiCelda(k,m)}</td>`).join("")}</tr>`;
  return `<h2 class="jr-grupo">Indicadores del procedimiento</h2>
  <section class="jr-c kpi"><h2 class="vh">Indicadores de Rendiciones</h2><div class="kpi-cab"><p>Rendiciones · ${esc(jrMes(M[0]).toLowerCase())} a ${esc(jrMes(per).toLowerCase())}. Toca un valor para ver el detalle.</p><button type="button" class="btn kpi-x" data-a="kpiXlsx">Excel de indicadores</button></div>
    <div class="jr-tw"><table class="jr-t kpi-t"><thead><tr><th>Indicador</th><th>Meta</th>${M.map(m=>`<th class="kpi-c${m===per?" on":""}">${esc(jrMes(m))}</th>`).join("")}</tr></thead>
    <tbody>${["plazo","pago","rech"].map(fila).join("")}</tbody></table></div>
    <div class="kpi-anual"><div class="kpi-at"><b>${KPI.cob.t}</b><span class="jr-sub">${KPI.cob.c} · últimos 12 meses · meta ${KPI.cob.mt}</span></div>${kpiCelda("cob","")}</div>
    <p class="kpi-ley"><span><i class="kpi-p ok"></i>Cumple la meta</span><span><i class="kpi-p mal"></i>No la cumple</span><span><i class="kpi-p ab"></i>El mes todavía no termina</span><span><i class="kpi-p na"></i>Sin datos</span></p>
    <p class="jr-nota">El plazo del día ${RD_PLAZO_DEF} rige desde noviembre de 2026 (ese mes, el 25). «Documentos rechazados» se registra desde diciembre de 2026. «Pago oportuno» usa las órdenes de pago de Finnegans.</p>
  </section>`}catch(e){console.warn("indicadores",e);return ""}}
function kpiFilas(k,x){const nom=r=>(r.persona&&r.persona.nombre)||"Sin nombre",tit=r=>periodoTxt(r.periodo)+((r.n||1)>1?` N°${r.n}`:"");
  if(k==="plazo")return{e:3,H:["Persona","Rendición","Primer envío","Resultado"],F:x.L.map(y=>[nom(y.r),tit(y.r),y.f?fmtD(y.f):"",y.t]),ok:x.L.map(y=>y.ok)};
  if(k==="pago")return{e:4,H:["Persona","Rendición","Aprobada por Contabilidad","Total","Pago"],F:x.L.map(y=>[nom(y.r),tit(y.r),fmtD(y.a),totalRend(y.r),y.t]),ok:x.L.map(y=>y.ok)};
  if(k==="rech")return{e:4,H:["Persona","Rendición","Documento","Total","Motivo","Fecha"],F:x.L.map(y=>[nom(y.r),tit(y.r),[y.d.emisor||"Documento",y.d.folio?"N° "+y.d.folio:""].filter(Boolean).join(" · "),num(y.d.total)||0,y.t,y.f?fmtD(y.f):""]),ok:x.L.map(()=>false)};
  return{e:1,H:["Persona","Capacitación"],F:x.L.map(y=>[nom(y.r),y.t]),ok:x.L.map(y=>y.ok)}}
function kpiDetalle(k,m){if(!KPI[k])return;const x=kpiCalc(k,m),p=kpiPct(x),T=kpiFilas(k,x);
  const orden=T.F.map((f,i)=>({f,ok:T.ok[i]})).sort((a,b)=>(a.ok===b.ok?0:a.ok===false?-1:b.ok===false?1:0)||String(a.f[0]).localeCompare(String(b.f[0]),"es"));
  const U=T.e,celda=(ok)=>(v,i)=>i===U?`<td data-l="${esc(T.H[i])}"><span class="kpi-e ${ok===false?"mal":ok?"ok":"na"}">${esc(v)}</span></td>`:typeof v==="number"&&T.H[i]==="Total"?`<td class="jr-num" data-l="Total">${fmtP(v)}</td>`:`<td${i?` data-l="${esc(T.H[i])}"`:""}>${i?esc(v):`<b>${esc(v)}</b>`}</td>`;
  const m0=document.createElement("div");m0.className="modal jrm kpim";
  m0.innerHTML=`<div class="sheet jrs" role="dialog" aria-modal="true" aria-label="${esc(KPI[k].t)}"><div class="jrs-cab"><div><h3>${esc(KPI[k].t)}</h3><p class="jrs-res">${k==="cob"?"Últimos 12 meses":esc(jrMes(m))} · ${p===null?"sin datos":`<b>${kpiNum(k,p)}</b> (${x.n} de ${x.d})`} · meta ${KPI[k].mt}</p></div><button class="btn" data-m="cerrar">Cerrar</button></div>
    <p class="jr-nota">${esc(KPI[k].f)}. ${esc(x.nota||"")}.</p>
    ${orden.length?`<div class="jr-tw"><table class="jr-t"><thead><tr>${T.H.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${orden.map(o=>`<tr>${o.f.map(celda(o.ok)).join("")}</tr>`).join("")}</tbody></table></div>`:`<p class="jr-vacio">Nada que mostrar en este período.</p>`}</div>`;
  document.body.appendChild(m0);document.body.style.overflow="hidden";jrTrasRender(m0);
  const cerrar=()=>{m0.remove();document.body.style.overflow=""};
  m0.addEventListener("click",e=>{if(e.target===m0||(e.target.dataset&&e.target.dataset.m==="cerrar"))cerrar()})}
async function kpiXlsx(){if(!esContab())return;const per=JR_PER||today().slice(0,7),M=[5,4,3,2,1,0].map(i=>jrMesAnt(per,i));
  const wb=XLSX.utils.book_new(),pc=x=>{const p=kpiPct(x);return p===null?"":Math.round(p*10)/10};
  const res=[["Indicador","Fórmula","Meta",...M.map(m=>jrMes(m)+" "+m.slice(0,4))]];
  ["plazo","pago","rech"].forEach(k=>res.push([KPI[k].t,KPI[k].f,KPI[k].mt,...M.map(m=>{const x=kpiCalc(k,m);return (k==="rech"||k==="plazo")&&x.sin?"sin datos":k==="pago"&&!x.listo?"sin datos":pc(x)})]));
  const xc=kpiCob();res.push([KPI.cob.t,KPI.cob.f,KPI.cob.mt,pc(xc),"(últimos 12 meses)"]);
  res.push([]);res.push(["Emitido",fmtD(today())]);res.push(["Nota","Valores en %. El mes en curso puede cambiar hasta que termine. «Documentos rechazados» se registra desde diciembre de 2026; «Pago oportuno» según las órdenes de pago en Finnegans."]);
  const ws=XLSX.utils.aoa_to_sheet(res);ws["!cols"]=[{wch:24},{wch:60},{wch:8},...M.map(()=>({wch:14}))];XLSX.utils.book_append_sheet(wb,ws,"Indicadores");
  ["plazo","pago","rech","cob"].forEach(k=>{const x=kpiCalc(k,per),T=kpiFilas(k,x);const w=XLSX.utils.aoa_to_sheet([T.H].concat(T.F));w["!cols"]=T.H.map(h=>({wch:h==="Persona"?30:h==="Documento"?36:18}));
    XLSX.utils.book_append_sheet(wb,w,(KPI[k].t+(k==="cob"?"":" "+per)).slice(0,31))});
  await compartirBlob(new Blob([XLSX.write(wb,{bookType:"xlsx",type:"array"})],{type:FD_XLS_MIME}),`Indicadores_rendiciones_${per}.xlsx`,"Excel de indicadores listo.")}
function renderJefR(){
  if(!jefResPuede())return `<main class="wrap"><p class="note">Este resumen es para las jefaturas.</p></main>`;
  const meses=jrMeses();if(!JR_PER||!meses.includes(JR_PER))JR_PER=meses[0];const per=JR_PER,mesTxt=jrMes(per).toLowerCase();
  const E=jrEquipo(),porAp=E.filter(r=>puedeJefatura(r)).sort((a,b)=>String(a.enviada||"").localeCompare(String(b.enviada||"")));
  const delMes=E.filter(r=>r.periodo===per&&JR_EST.includes(r.estado)),DOCS=jrDocs(per);
  const tot=DOCS.reduce((s,x)=>s+x.v,0),totAp=porAp.reduce((s,r)=>s+totalRend(r),0);
  const CE=jrAgrupar(DOCS,x=>x.c,x=>x.c?centroNombre(x.c):"Sin centro de costo"),GA=jrAgrupar(DOCS,x=>x.g.id,x=>x.g.n);
  const pers={};delMes.forEach(r=>{const n=jrNom(r);const o=pers[n]||(pers[n]={n,t:0,docs:0,R:[]});o.t+=totalRend(r);o.docs+=docsDe(r).length;o.R.push(r)});
  const PE=Object.values(pers).sort((a,b)=>b.t-a.t);
  const verCl=permVe("cl"),verAx=permVe("ax");
  let RK=null;if(verCl)try{RK=rkDatos("visitas","todo")}catch(e){console.warn("resumen, ranking",e)}
  const hall=p=>{try{return abiertos(p,"visitas")}catch(e){return[]}};
  const CL=RK?RK.con.map(x=>({x,H:hall(x.u),ult:x.vis.length?x.vis[x.vis.length-1].fecha:""})):[];
  const CLG=RK?RK_GRUPOS.map(([g,n])=>{const pos={};rkDatos("visitas","todo",g).con.forEach(x=>pos[x.u]=x.pos);return{n,L:CL.filter(y=>pos[y.x.u]).map(y=>Object.assign({pos:pos[y.x.u]},y))}}).filter(z=>z.L.length):[]; /* v316: Lechería y Crianza */
  const nh=CL.reduce((s,y)=>s+y.H.length,0);
  const viejo=porAp.length?jrDias(porAp[0].enviada):null;
  const tile=(et,val,sub,cls)=>`<div class="jr-k${cls?" "+cls:""}"><span class="jr-ke">${et}</span><b class="jr-kv">${val}</b><span class="jr-ks">${sub}</span></div>`;
  const chips=meses.map(m=>`<button type="button" class="jr-per${m===per?" on":""}" data-a="jefrPer" data-p="${esc(m)}" aria-pressed="${m===per}">${esc(jrMes(m))}</button>`).join("");
  const sec=(tit,cuerpo,extra,cls)=>`<section class="jr-c${cls?" "+cls:""}"><h2>${tit}${extra||""}</h2>${cuerpo}</section>`;
  const vacio=t=>`<p class="jr-vacio">${t}</p>`;
  /* rendiciones */
  const filaAp=r=>{const d=jrDias(r.enviada);return `<tr><td><b>${esc(jrNom(r))}</b><span class="jr-sub">${esc(rdTituloCorto(r))} · ${docsDe(r).length} ${docsDe(r).length===1?"documento":"documentos"}</span></td>
    <td class="jr-num">${fmtP(totalRend(r))}</td><td data-v="${d===null?"":d}"><span class="jr-dias${d>=5?" urg":""}">${d===null?"":d===0?"Hoy":d===1?"Hace 1 día":`Hace ${d} días`}</span></td>
    <td class="jr-acc"><button class="btn pri jr-btn" data-a="rdAbrir" data-id="${esc(r.id)}">Revisar</button></td></tr>`};
  const ap=porAp.length?`<div class="jr-tw"><table class="jr-t"><thead><tr>${JR_TH("Persona")}${JR_TH("Total","n","jr-num")}${JR_TH("Enviada","n")}<th></th></tr></thead><tbody>${porAp.map(filaAp).join("")}</tbody></table></div>`
    :`<p class="jr-vacio">${EST_ICO.ok}<span>No tienes rendiciones por aprobar.</span></p>`;
  const estTxt=R=>{const c={};R.forEach(r=>{const t=RD_ESTADO[r.estado]||r.estado;c[t]=(c[t]||0)+1});return Object.entries(c).map(([t,n])=>n>1?`${n} ${t.toLowerCase()}`:t).join(" · ")};
  const pe=PE.length?`<div class="jr-tw"><table class="jr-t jr-clic"><thead><tr>${JR_TH("Persona")}${JR_TH("Documentos","n","jr-num")}${JR_TH("Total","n","jr-num")}${JR_TH("Estado")}</tr></thead><tbody>${PE.map(o=>`<tr data-a="jefrDet" data-k="${esc("p:"+o.n)}" title="Toca para ver sus documentos"><td><b>${esc(o.n)}</b></td><td class="jr-num">${o.docs}</td><td class="jr-num">${fmtP(o.t)}</td><td class="jr-est">${esc(estTxt(o.R))}</td></tr>`).join("")}</tbody></table></div>`
    :vacio(`Sin rendiciones enviadas de ${esc(mesTxt)}.`);
  /* tendencia: los 6 meses hasta el elegido */
  const M6=[5,4,3,2,1,0].map(i=>jrMesAnt(per,i)).map(m=>({m,v:E.filter(r=>r.periodo===m&&JR_EST.includes(r.estado)).reduce((s,r)=>s+totalRend(r),0)})),m6=Math.max(1,...M6.map(x=>x.v));
  const tend=`<div class="jr-cols" role="list">${M6.map(x=>`<div class="jr-col1${x.m===per?" on":""}" role="listitem" title="${esc(jrMes(x.m))}: ${fmtP(x.v)}"><span class="jr-cv">${x.v?`<span class="l">${fmtP(x.v)}</span><span class="c">${x.v>=1e6?"$"+jrN1(x.v/1e6)+" M":"$"+Math.round(x.v/1000)+" mil"}</span>`:"–"}</span><span class="jr-ct"><i style="height:${x.v?Math.max(2,x.v/m6*100).toFixed(1):0}%"></i></span><span class="jr-cm">${esc(jrMes(x.m).split(" ")[0].slice(0,3))}</span></div>`).join("")}</div>`;
  const T=jrTiempos(E),dt=v=>v===null?"Sin datos":`${jrN1(v)} ${Math.round(v*10)===10?"día":"días"}`;
  const dev=E.filter(r=>(r.hist||[]).some(h=>/^devuelta/.test(String(h.a||""))&&String(h.fecha||"").slice(0,7)===per));
  const tiempos=`<div class="jr-ti"><div><span>Envío → aprobación de jefatura</span><b>${dt(T.jef)}</b></div><div><span>Jefatura → aprobación contable</span><b>${dt(T.cont)}</b></div><div><span>Aprobación → contabilizada</span><b>${dt(T.contab)}</b></div></div>
    <p class="jr-nota">Promedio de las rendiciones de los últimos 3 meses.</p>
    <p class="jr-dev"><b>${dev.length}</b> ${dev.length===1?"rendición devuelta":"rendiciones devueltas"} en ${esc(mesTxt)}${dev.length?`: ${esc(dev.slice(0,4).map(jrNom).join(", "))}${dev.length>4?"…":""}`:""}.</p>`;
  /* check list */
  const cl=CL.length?CLG.map(Z=>`<h3 class="jr-h3">${esc(Z.n)}</h3><div class="jr-tw"><table class="jr-t"><thead><tr>${JR_TH("Predio")}${JR_TH("Puntaje","n","jr-num")}${JR_TH("Visitas","n","jr-num")}${JR_TH("Última visita")}${JR_TH("Hallazgos abiertos","n","jr-num")}</tr></thead><tbody>${Z.L.map(({x,H,ult,pos})=>`<tr><td data-v="${esc(x.u)}"><b>${pos}. ${esc(x.u)}</b></td>
      <td class="jr-num" data-v="${x.acc}"><span class="rkv ${semColor(Math.round(x.acc))} jr-pt">${rkNum(x.acc)} %</span></td><td class="jr-num">${x.vis.length}</td><td class="jr-nw" data-v="${esc(ult||"")}">${ult?esc(fmtD(ult)):""}</td><td class="jr-num">${H.length?`<b class="jr-h">${H.length}</b>`:"0"}</td></tr>`).join("")}</tbody></table></div>`).join("")
    :vacio("Todavía no hay visitas cerradas.");
  const hoy=today(),VENC=[];CL.forEach(({x,H})=>H.forEach(h=>{const pz=h.plan&&h.plan.plazo;if(pz&&pz<hoy)VENC.push({p:x.u,h,d:jrDias(pz)})}));VENC.sort((a,b)=>b.d-a.d);
  const venc=VENC.length?`<div class="jr-tw"><table class="jr-t"><thead><tr>${JR_TH("Predio")}${JR_TH("Punto")}${JR_TH("Responsable")}${JR_TH("Plazo")}${JR_TH("Vencido","n","jr-num")}</tr></thead><tbody>${VENC.slice(0,10).map(y=>`<tr><td><b>${esc(y.p)}</b></td><td><span class="jr-cod">${esc(codigo(y.h.it))}</span> ${esc(String(y.h.it.txt||"").slice(0,60))}${String(y.h.it.txt||"").length>60?"…":""}</td><td>${esc(y.h.plan.resp||"Sin responsable")}</td><td class="jr-nw" data-v="${esc(y.h.plan.plazo)}">${esc(fmtD(y.h.plan.plazo))}</td><td class="jr-num"><b class="jr-h">${y.d} ${y.d===1?"día":"días"}</b></td></tr>`).join("")}</tbody></table></div>${VENC.length>10?`<p class="jr-nota">Y ${VENC.length-10} más.</p>`:""}`
    :`<p class="jr-vacio">${EST_ICO.ok}<span>Ningún hallazgo con el plazo vencido.</span></p>`;
  const SV=CL.filter(y=>y.ult&&jrDias(y.ult)>30).map(y=>({p:y.x.u,d:jrDias(y.ult)})).concat((RK&&RK.sin||[]).map(p=>({p,d:null}))).sort((a,b)=>(b.d===null?1e9:b.d)-(a.d===null?1e9:a.d));
  const sinv=SV.length?`<div class="jr-chips">${SV.map(y=>`<span class="jr-chip">${esc(y.p)} · ${y.d===null?"sin visitas cerradas":`hace ${y.d} días`}</span>`).join("")}</div>`:`<p class="jr-vacio">${EST_ICO.ok}<span>Todos los predios tienen una visita en los últimos 30 días.</span></p>`;
  /* actas del mes */
  let actas="";if(verAx){const A=Object.values(ACTAS).filter(a=>a&&!a.anulada);
    const tipoDeA=a=>esAx(a)?a.tipo:"vivienda",NOM={vivienda:"Viviendas",vehiculo:"Vehículos",activo:"Activos fijos"};
    const fila=t=>{const L=A.filter(a=>tipoDeA(a)===t);const mes=L.filter(a=>String(a.fecha||"").slice(0,7)===per&&a.estado==="cerrada");
      return `<tr><td><b>${NOM[t]}</b></td><td class="jr-num">${mes.filter(a=>a.mov!=="devolucion").length}</td><td class="jr-num">${mes.filter(a=>a.mov==="devolucion").length}</td><td class="jr-num">${(n=>n?`<b class="jr-h">${n}</b>`:"0")(L.filter(a=>a.estado!=="cerrada").length)}</td></tr>`};
    const CAP=A.filter(a=>a.tipo==="capacitacion"&&String(a.fecha||"").slice(0,7)===per).sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha)));
    actas=`<div class="jr-tw"><table class="jr-t"><thead><tr><th>Actas de ${esc(mesTxt)}</th><th class="jr-num">Entregas</th><th class="jr-num">Devoluciones</th><th class="jr-num">En borrador (todas)</th></tr></thead><tbody>${["vivienda","vehiculo","activo"].map(fila).join("")}</tbody></table></div>
      <h3 class="jr-h3">Capacitaciones de ${esc(mesTxt)}</h3>${CAP.length?`<div class="jr-tw"><table class="jr-t"><thead><tr>${JR_TH("Fecha")}${JR_TH("Tema")}${JR_TH("Participantes","n","jr-num")}${JR_TH("Estado")}</tr></thead><tbody>${CAP.map(a=>`<tr><td data-v="${esc(a.fecha||"")}">${esc(fmtD(a.fecha))}</td><td><b>${esc(a.tema||"Sin tema")}</b></td><td class="jr-num">${(a.participantes||[]).filter(p=>p.nombre).length}</td><td class="jr-est">${a.estado==="cerrada"?"Cerrada":"En borrador"}</td></tr>`).join("")}</tbody></table></div>`:vacio(`Sin capacitaciones en ${esc(mesTxt)}.`)}`}
  setTimeout(()=>jrTrasRender(document.querySelector("main.jr")),0); /* v259 */
  return `<div class="top"><div class="in"><div class="bar"><button class="back" data-a="launch">Inicio</button><div class="ttl">Resumen</div>${estadoChip()}</div></div></div>
  <main class="wrap jr">
    <div class="jr-cab"><div><h1>Resumen de tu equipo</h1><p class="jr-cs">${esAdmin()?"Como administrador ves las rendiciones de todas las personas":esContab()?"Como Contabilidad ves las rendiciones de todas las personas":"Ves las rendiciones de las personas que apruebas y las tuyas"}${verCl?", y el check list de los predios":""}. Toca un centro, un tipo de gasto o una persona para ver sus documentos.</p></div><div class="jr-pers" role="group" aria-label="Mes">${chips}</div></div>
    <div class="jr-kpi">
      ${tile("Por aprobar",String(porAp.length),porAp.length?`${fmtP(totAp)}${viejo?` · la más antigua hace ${viejo} ${viejo===1?"día":"días"}`:""}`:"Estás al día",porAp.length?"urg":"")}
      ${tile(`Gasto de ${esc(mesTxt)}`,fmtP(tot),`${PE.length} ${PE.length===1?"persona":"personas"} · ${delMes.length} ${delMes.length===1?"rendición":"rendiciones"}`)}
      ${verCl?tile("Check list de visitas",RK&&RK.gen!==null&&RK.gen!==undefined?rkNum(RK.gen)+" %":"Sin datos",RK?`${RK.con.length} predios · meta 90 %`:""):""}
      ${verCl?tile("Hallazgos abiertos",String(nh),VENC.length?`${VENC.length} con el plazo vencido`:nh?"ninguno vencido":"Sin hallazgos abiertos",VENC.length?"urg":nh?"warn":""):""}
    </div>
    ${kpiHTML(per)}
    <h2 class="jr-grupo">Rendiciones</h2>
    ${sec(`Rendiciones por aprobar${porAp.length?`<span class="cnt">${porAp.length}</span>`:""}`,ap,"","jr-ap")}
    <div class="jr-grid">
      <div class="jr-col">${sec(`Gasto de ${esc(mesTxt)} por centro de costo`,CE.length?jrBarras(CE,tot,"c"):vacio(`Sin gastos en ${esc(mesTxt)}.`))}
        ${sec(`Por tipo de gasto`,GA.length?jrBarras(GA,tot,"g"):vacio(`Sin gastos en ${esc(mesTxt)}.`))}
        ${sec("Gasto de los últimos 6 meses",tend)}</div>
      <div class="jr-col">${sec("Por persona",pe)}${sec("Tiempos de aprobación",tiempos)}</div>
    </div>
    ${verCl?`<h2 class="jr-grupo">Check list de visitas</h2>
    <div class="jr-grid">
      <div class="jr-col">${sec("Puntaje por predio",cl,`<button class="lnk jr-lnk" data-a="clRk" data-t="visitas">Ver ranking</button>`)}</div>
      <div class="jr-col">${sec(`Hallazgos con el plazo vencido${VENC.length?`<span class="cnt">${VENC.length}</span>`:""}`,venc)}${sec("Predios sin visita hace más de 30 días",sinv)}</div>
    </div>`:""}
    ${verAx?`<h2 class="jr-grupo">Actas y capacitaciones</h2>${sec(`Actas y capacitaciones de ${esc(mesTxt)}`,actas)}`:""}
  </main>`}

/* ---------- v291: fondos por rendir pedidos en la app (v294: contabilizar, pago desde Finnegans y pregunta al rendir) ----------
   Quien tiene «Puede pedir fondos» (Contabilidad lo marca en Colaboradores) pide el fondo: monto, para qué, predio o centro y para
   cuándo. Lo aprueba su jefatura (sin jefatura, pasa directo a Contabilidad). v294: Contabilidad lo contabiliza como una rendición
   (FinnegansGO o Excel; asiento 110106 al debe y 210205 al haber, con la partida que elige) y queda «Contabilizado, por pagar»; la
   nómina paga la 210205 con una orden de pago y la app la ve en Finnegans (/fondo/porpagar) y lo marca pagado (o Contabilidad a mano).
   Al rendir, quien tiene fondos vigentes elige siempre de cuál son los gastos (o ninguno); la app nunca elige sola. Sin monto máximo
   ni plazo. Estados: enviada → revcont (por contabilizar) → contabilizada (por pagar; con pago, pagado); observada = rechazado. */
const SF_ICO=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/></svg>`;
const SF_CTA_D="110106",SF_CTA_H="210205"; /* cuentas del asiento del fondo (Contabilidad, 17-12-2026) */
const sfTodos=()=>Object.values(REND).filter(r=>sfEs(r)&&!r.anulada);
const sfMismaPersona=(a,b)=>{const ra=normRut(a&&a.persona&&a.persona.rut),rb=normRut(b&&b.persona&&b.persona.rut);if(ra||rb)return ra===rb;return !!(a&&b&&a.persona&&b.persona&&a.persona.id&&a.persona.id===b.persona.id)};
const sfMonto=f=>Math.round(num(f&&f.fondo&&f.fondo.monto));
const sfMotivo=f=>String(f&&f.fondo&&f.fondo.motivo||"").trim()||"Fondo por rendir";
const sfContab=f=>sfEs(f)&&!f.anulada&&f.estado==="contabilizada";
const sfPagado=f=>sfContab(f)&&!!f.pago;
const sfPorPagar=f=>sfContab(f)&&!f.pago;
const sfRechazado=f=>!!f&&f.estado==="observada";
const sfVigente=f=>sfEs(f)&&!f.anulada&&!sfRechazado(f)&&!f.cierre;
/* lo rendido en las rendiciones que eligieron este fondo (sin contar la que se está eligiendo) */
const sfRendExpl=(f,sin)=>rendVals().filter(r=>!r.anulada&&r.fondoId===f.id&&r.id!==sin).reduce((s,r)=>s+totalRend(r),0);
/* los fondos que puede elegir una rendición: pedidos, aprobados, contabilizados y pagados con saldo (Benja: A, todos con aviso) */
const sfOpciones=r=>sfTodos().filter(f=>sfVigente(f)&&sfMismaPersona(f,r)&&sfMonto(f)-sfRendExpl(f,r.id)>0.5).sort((a,b)=>String(a.creado||"").localeCompare(String(b.creado||""))); /* v296: no se ofrece un fondo ya usado entero */
/* v296 (A): con un fondo pagado con saldo, «No» sigue disponible (un gasto aparte), pero en Finnegans el fondo y las rendiciones de la
   persona van a la misma cuenta (110106): la app avisa que Contabilidad decide si se reembolsa o se descuenta de lo que tiene por rendir */
const sfSinNo=r=>sfOpciones(r).some(sfPagado);
/* el fondo de una rendición: el que eligió, mientras no lo rechacen; en borrador, tampoco si lo cerraron (vuelve a preguntar) */
const sfValidoPara=(f,r)=>sfEs(f)&&!f.anulada&&!sfRechazado(f)&&sfMismaPersona(f,r)&&!(f.cierre&&rdEditable(r)&&!r.enviada); /* v296: de la misma persona; la devuelta después de cerrar el fondo lo conserva */
const sfIdDe=r=>{if(!r||sfEs(r)||!r.fondoId)return "";const f=REND[r.fondoId];return sfValidoPara(f,r)?String(r.fondoId):""};
const sfDe=r=>{const id=sfIdDe(r);return id?REND[id]:null};
const sfRendTodas=f=>rendVals().filter(r=>!r.anulada&&sfIdDe(r)===f.id);
const sfRendiciones=f=>sfRendTodas(f).filter(r=>r.estado!=="borrador"); /* v296: lo rendido no cuenta los borradores */
const sfRendido=f=>sfRendiciones(f).reduce((s,r)=>s+totalRend(r),0);
const sfQueda=f=>sfMonto(f)-sfRendido(f);
const sfCerrado=f=>sfPagado(f)&&(!!f.cierre||sfQueda(f)<=0.5);
/* la rendición cuyo fondo todavía no se contabiliza: no queda como reembolso pendiente */
const sfEspera=r=>{const f=sfDe(r);return !!f&&!sfContab(f)};
/* a quién se le pregunta: «Puede pedir fondos» o, aunque se lo quiten, mientras tenga fondos vigentes (Benja: B) */
const sfHabil=r=>{const c=colabDe(r);return !!(c&&c.pideFondo)||sfTodos().some(f=>sfVigente(f)&&sfMismaPersona(f,r)&&!sfCerrado(f))};
const sfElegido=r=>r.fondoId===""||!!sfIdDe(r);
const sfDebePreguntar=r=>!!r&&!sfEs(r)&&!r.anulada&&editaPersona(r)&&!sfElegido(r)&&sfHabil(r)&&sfOpciones(r).length>0;
const sfQuienes=()=>colabsDeCuenta().filter(c=>c.pideFondo);
const sfPuedeJef=f=>sfEs(f)&&!f.anulada&&puedeJefatura(f);
const sfPuedeContab=f=>sfEs(f)&&!f.anulada&&f.estado==="revcont"&&esContab()&&contPropiaOk(f)&&!aprobeJef(f); /* v296: como las rendiciones: quien lo aprobó como jefatura no lo contabiliza; el propio, solo con «Contabilidad revisa las suyas» */
/* v296 (B): Contabilidad rechaza un fondo que espera a una jefatura que no responde, o uno contabilizado que no se va a pagar */
const sfPuedeRechCont=f=>sfEs(f)&&!f.anulada&&esContab()&&!esMiaR(f)&&(f.estado==="enviada"||f.estado==="revcont"||sfPorPagar(f));
const sfPuedePagar=sfPuedeContab; /* lo que Contabilidad tiene por hacer (la pestaña lo cuenta) */
const sfPorAprobar=()=>sfTodos().filter(sfPuedeJef);
const sfFecha=f=>f&&(f.enviada||String(f.creado||"").slice(0,10))||"";
function sfEstadoTxt(f){
  if(f.anulada)return f.anulada.retirada?"Retirada":"Eliminada"; /* v296 */
  if(f.estado==="enviada")return soyJefeDe(f)&&!esMiaR(f)?"Espera tu aprobación":`Esperando a ${(f.jefatura&&f.jefatura.nombre)||"la jefatura"}`;
  if(f.estado==="revcont")return "Aprobado, por contabilizar";
  if(f.estado==="observada")return "Rechazado";
  if(sfPorPagar(f))return "Contabilizado, por pagar";
  if(sfPagado(f))return f.cierre?"Cerrado":sfQueda(f)<=0.5?"Rendido completo":"Pagado";
  return f.estado||"";
}
/* v304: a quien pidió el fondo, el que está pagado y con saldo le dice lo que falta; en Contabilidad sigue diciendo «Pagado» */
const sfPorRendir=f=>sfPagado(f)&&!sfCerrado(f);
const sfMioTxt=f=>{if(!sfPorRendir(f))return sfEstadoTxt(f);const q=sfQueda(f),m=sfMonto(f);return q<m-0.5?`Faltan ${fmtP(q)} de ${fmtP(m)}`:"Falta rendir"};
const sfEstTipo=f=>sfRechazado(f)?"mal":sfPagado(f)?(sfCerrado(f)?"":"ok"):"av";
function sfBarra(f,esta,tot0){const m=sfMonto(f)||1,tot=tot0!=null?tot0:sfRendido(f),e=Math.max(0,Math.min(esta||0,tot)),pa=Math.min(100,Math.max(0,tot-e)/m*100),pe=Math.min(100-pa,e/m*100);
  return `<span class="sfbar" role="img" aria-label="Rendido ${fmtP(tot)} de ${fmtP(sfMonto(f))}"><i style="width:${pa.toFixed(1)}%"></i>${pe>0?`<i class="b" style="width:${pe.toFixed(1)}%"></i>`:""}</span>`}
function sfCard(f,ctx){const pag=sfPagado(f),abierto=pag&&!sfCerrado(f),nom=ctx&&!esMiaR(f)?(f.persona&&f.persona.nombre)||"":"";
  return `<button class="bod rdc sfrow" data-a="rdAbrir" data-id="${esc(f.id)}"><span class="rdc-i ${sfRechazado(f)?"bor":pag?"ok":"rev"}" aria-hidden="true">${SF_ICO}</span><span class="rdc-x"><span class="bodn">${nom?esc(nom)+" · ":""}${esc(sfMotivo(f))}</span><span class="bodm">Fondo de ${fmtP(sfMonto(f))} · pedido el ${esc(fmtD(sfFecha(f)))}</span>${abierto?sfBarra(f):""}<span class="bodc rdc-e">${dsEstado(sfEstadoTxt(f),sfEstTipo(f))}</span></span><b class="rdc-v">${fmtP(abierto?Math.max(0,sfQueda(f)):sfMonto(f))}</b>${ICO.arrow}</button>`}

/* Contabilidad: por contabilizar, por pagar, pagados con saldo y los que esperan a la jefatura */
/* seguimiento: Pedido, Jefatura, Contabilidad, Pagado */
function sfPasosHTML(f){
  const e=f.estado,dev=sfRechazado(f),rc=f.rechazoPor==="cont",dj=dev&&f.devueltaEn==="enviada"&&!rc,dc=dev&&(f.devueltaEn==="revcont"||f.devueltaEn==="contabilizada"||rc),conJ=!!(f.jefatura&&f.jefatura.correo),ct=sfContab(f),pag=sfPagado(f);
  const S=[{t:"Pedido",s:fmtD(sfFecha(f)).slice(0,5),st:"ok"},
    {t:"Jefatura",s:f.aprobJef?fmtD(f.aprobJef.fecha).slice(0,5):dj?"rechazó":conJ?(f.jefatura.nombre||""):"no aplica",st:f.aprobJef?"ok":dj?"dev":e==="enviada"?"act":conJ?"pend":"na"},
    {t:"Contabilidad",s:ct?(f.contab&&f.contab.fecha?fmtD(f.contab.fecha).slice(0,5):"contabilizó"):dc?"rechazó":e==="revcont"?"por contabilizar":"",st:ct?"ok":dc?"dev":e==="revcont"?"act":"pend"},
    {t:"Pagado",s:pag&&f.pago.fecha?fmtD(f.pago.fecha).slice(0,5):ct?"por pagar":"",st:pag?"ok":ct?"act":"pend"}];
  const txt={ok:"listo",act:"en curso",dev:"rechazado",na:"no aplica",pend:"pendiente"},mia=esMiaR(f);
  const fr=dev?`Rechazado${f.comentario?": "+f.comentario:"."}`:e==="enviada"?(sfPuedeJef(f)?"Revisa el monto y para qué es. Si lo apruebas, pasa a Contabilidad.":`Espera la aprobación de ${(f.jefatura&&f.jefatura.nombre)||"la jefatura"}, que recibió un aviso.`)
    :e==="revcont"?(sfPuedeContab(f)?"Elige la partida y contabilízalo en FinnegansGO (o con el Excel). Después se paga en la nómina.":"Aprobado. Contabilidad lo contabiliza y después lo paga en la nómina.")
    :sfPorPagar(f)?`Contabilizado${f.contab&&f.contab.asiento?` (asiento ${f.contab.asiento})`:""}. Se paga en la nómina: la app lo marca pagado cuando ve la orden de pago en Finnegans.`
    :pag?(f.cierre?`Cerrado el ${fmtD(f.cierre.fecha)}${f.cierre.motivo?": "+f.cierre.motivo:"."}`:sfQueda(f)<=0.5?"Rendido completo.":mia?"Cuando tengas las boletas, toca «Rendir este fondo»: la app descuenta los gastos.":"Quien lo pidió elige este fondo al rendir y la app descuenta los gastos."):"";
  return `<div class="rdst" role="group" aria-label="Seguimiento del fondo"><ol class="rdsteps">${S.map((s,i)=>`<li class="p-${s.st}${i<S.length-1&&s.st!=="pend"&&S[i+1].st!=="pend"?" p-sig":""}" aria-label="${s.t}: ${txt[s.st]}${s.s?`, ${esc(s.s)}`:""}"><span class="rdsc">${RD_ICO[s.st]||(s.st==="act"?"<i></i>":"")}</span><b>${s.t}</b><small>${esc(s.s||"")}</small></li>`).join("")}</ol><p class="rdsf${dev?" no":""}">${esc(fr)}</p></div>`}
/* ---- el asiento del fondo (Contabilidad, 17-12-2026) ---- */
const sfPartUlt=c=>{try{return localStorage.getItem("pdh-sf-part:"+c)||""}catch(e){return ""}};
function sfImp(f){const x=f.fondo||{},i=f.imp||{},centro=i.centro||x.centro||"";return{centro,part:i.part||sfPartUlt(centro)||""}}
function sfAsiento(f){const im=sfImp(f),nom=normTxt(f.persona&&f.persona.nombre),mot=normTxt(sfMotivo(f)),m=sfMonto(f),al=[],add=(n,t)=>al.push({n,m:t});
  const rut=String((f.persona&&f.persona.rut)||"").trim(),org=rut?orgPorRut(rut):null;let ter=org?org[0]:rut,terPend="";
  if(!rut)add("b","Falta el RUT de la persona.");else if(maeTiene("orgs")&&!org){terPend=rutFin(rut);ter="";al.push({n:"p",m:`Persona por crear en Finnegans: ${(f.persona&&f.persona.nombre)||""}, RUT ${terPend}.`,rut:terPend,nombre:(f.persona&&f.persona.nombre)||"",tipo:"persona"})}
  if(!im.centro)add("b","Falta el centro de costo.");else if(maeTiene("centros")&&!MAE.centros[im.centro]&&!CENTROS_DEF.some(c=>c[0]===im.centro))add("b",`El centro ${im.centro} no está en el maestro.`);
  if(!im.part)add("b","Elige la partida.");else if(maeTiene("partidas")&&!MAE.partidas[im.part]&&!PARTIDAS_DEF[im.part])add("b",`La partida ${im.part} no está en el maestro.`);
  if(!(m>0))add("b","El fondo no tiene monto.");
  const fc=(f.contab&&f.contab.fecha)||today(),fecha=fc.slice(8,10)+"-"+fc.slice(5,7)+"-"+fc.slice(0,4),desc=`FONDO POR RENDIR - ${nom}`,glosa=`FONDO POR RENDIR ${mot} - ${nom}`;
  const base={prod:"",part:im.part,centro:im.centro,ter,terPend,bu:"",monto:m,glosa};
  return{lineas:[Object.assign({lado:"D",cuenta:SF_CTA_D},base),Object.assign({lado:"H",cuenta:SF_CTA_H},base)],debe:m,haber:m,fecha,fechaISO:fc,desc,al,bloq:al.filter(a=>a.n==="b").length,pend:al.filter(a=>a.n==="p").length}}
const sfIdExt=f=>"RD-F"+String(f&&f.id||"").replace(/[^A-Za-z0-9]/g,"");
function sfImportXlsx(f){const A=sfAsiento(f),rows=[IMP_COLS.slice()];
  A.lineas.forEach(l=>{const w=new Array(28).fill(null);w[0]="2";w[1]="AG";w[2]="1";w[3]=A.fecha;w[4]=A.desc;w[5]=String(l.cuenta);w[6]="PES";
    if(l.lado==="D")w[7]=String(l.monto);else w[8]=String(l.monto);if(l.ter)w[9]=String(l.ter);w[11]="DIMCTC";w[12]=String(l.centro);w[13]=l.glosa;w[22]="DIMPARFIN";w[23]=String(l.part);w[26]="PES";w[27]="1";rows.push(w)});
  const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=IMP_COLS.map((h,i)=>({wch:i===13||i===4?44:Math.max(8,h.length+2)}));
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"IMPORTADOR");return XLSX.write(wb,{bookType:"xlsx",type:"array"})}
function sfAsientoHTML(f,edita){const A=sfAsiento(f),im=sfImp(f),tc=l=>l.ter||(l.terPend?`${l.terPend} (por crear)`:"–");
  return `<h2>Asiento contable</h2>
    <div class="lx-sync sks ${A.bloq?"no":"ok"}"><div class="lx-syncl"><span class="lx-synct">DEBE = HABER = ${fmtP(A.debe)}${A.bloq?"":" ✓"}</span><span class="lx-syncs">Fecha ${esc(A.fecha)} · ${esc(A.desc)}</span></div></div>
    ${edita?`<div class="btns"><button class="btn" data-a="rdSfPart">Partida: ${esc(im.part?im.part+" · "+partNombre(im.part):"elegir")}</button><button class="btn" data-a="rdSfCentro">Centro: ${esc(im.centro?centroNombre(im.centro):"elegir")}</button></div>`:""}
    ${A.al.length?`<div class="info" style="border-left:5px solid var(--r-ink)">${A.al.map(a=>`<p style="margin:2px 0">${esc(a.m)}</p>`).join("")}</div>`:""}
    <div class="odn-tw"><table class="odn-t sfat"><thead><tr><th class="l">Cuenta</th><th>Debe</th><th>Haber</th><th>Tercero</th><th>Centro</th><th>Partida</th></tr></thead><tbody>${A.lineas.map(l=>`<tr><td class="l">${esc(l.cuenta)}</td><td>${l.lado==="D"?fmtP(l.monto):""}</td><td>${l.lado==="H"?fmtP(l.monto):""}</td><td>${esc(tc(l))}</td><td>${esc(l.centro||"–")}</td><td>${esc(l.part||"–")}</td></tr>`).join("")}</tbody></table></div>
    <p class="note">Glosa de línea: ${esc(A.lineas[0].glosa)}</p>`}
/* ---- pago: la orden de pago de la nómina sobre la 210205 (servidor /fondo/porpagar) ---- */
let SF_PAG_T=0,SF_PAG_ON=false;
async function sfPagosAuto(forzar){
  /* v296: devuelve cuántos fondos quedaron pagados, o -1 (falló la consulta), -2 (ya se está buscando) o -3 (sin señal) */
  if(!esContab())return 0;if(SF_PAG_ON)return -2;if(navigator.onLine===false)return -3;const P=sfTodos().filter(sfPorPagar);if(!P.length)return 0;
  if(!forzar&&Date.now()-SF_PAG_T<10*60e3)return 0;SF_PAG_ON=true;SF_PAG_T=Date.now();let n=0,mal=false;
  const clave=x=>String(x.f||"").slice(0,10)+"|"+(x.ref||"")+"|"+Math.round(num(x.m));
  try{const r=await srvFetch("/fondo/porpagar"+(forzar?"?forzar=1":""));const j=await r.json();if(!r.ok||!j||!j.ok)throw j||{};
    for(const p of j.personas||[]){const rut=normRut(p.rut),mis=sfTodos().filter(f=>normRut(f.persona&&f.persona.rut)===rut);
      /* cada orden de pago sirve para un solo fondo: las ya asignadas no se usan, y cada fondo pagado a mano aparta una del mismo monto */
      const usados=new Set(mis.filter(f=>f.pago&&f.pago.m!=null).map(f=>clave({f:f.pago.f||f.pago.fecha,ref:f.pago.ref,m:f.pago.m}))); /* v297: un pago junto queda con el monto del pago: lo apartan todos sus fondos */
      const cand=(p.pagos||[]).filter(x=>!usados.has(clave(x))).sort((a,b)=>String(a.f).localeCompare(String(b.f)));
      const toma=f=>{const k=cand.findIndex(x=>Math.abs(num(x.m)-sfMonto(f))<1&&String(x.f||"").slice(0,10)>=sfFecha(f));return k<0?null:cand.splice(k,1)[0]};
      mis.filter(f=>sfPagado(f)&&f.pago.m==null).sort((a,b)=>String(a.pago.fecha||"").localeCompare(String(b.pago.fecha||""))).forEach(toma);
      for(const f of mis.filter(sfPorPagar).sort((a,b)=>String(sfFecha(a)).localeCompare(String(sfFecha(b))))){
        const pg=toma(f);if(!pg)continue;
        f.pago={fecha:String(pg.f).slice(0,10),por:"Finnegans",auto:true,ref:pg.ref||"",f:pg.f,m:pg.m};rdHist(f,"fondo pagado",`orden de pago en Finnegans${pg.ref?" "+pg.ref:""}`);f.actualizado=new Date().toISOString();await saveRend(f);n++;
        rdAvisar(f,"pagado","").catch(e=>console.warn("correo",e))}
      /* v297: un pago que junta varios fondos de la persona (la nómina pagó tres fondos en una transferencia): la suma de dos o más
         fondos por pagar, pedidos antes del pago, igual al monto del pago */
      let resto=mis.filter(sfPorPagar).sort((a,b)=>String(sfFecha(a)).localeCompare(String(sfFecha(b))));
      for(const x of cand.slice()){if(resto.length<2)break;const fx=String(x.f||"").slice(0,10),L=resto.filter(f=>sfFecha(f)<=fx).slice(0,12),obj=Math.round(num(x.m));
        let sol=null;const busca=(i,sum,sel)=>{if(sol)return;if(sel.length>=2&&Math.abs(sum-obj)<1){sol=sel.slice();return}if(i>=L.length||sum>obj+1)return;sel.push(L[i]);busca(i+1,sum+sfMonto(L[i]),sel);sel.pop();busca(i+1,sum,sel)};
        busca(0,0,[]);if(!sol)continue;cand.splice(cand.indexOf(x),1);resto=resto.filter(f=>!sol.includes(f));
        for(const f of sol){f.pago={fecha:fx,por:"Finnegans",auto:true,ref:x.ref||"",f:x.f,m:x.m,junto:sol.map(z=>z.id)};rdHist(f,"fondo pagado",`orden de pago en Finnegans${x.ref?" "+x.ref:""}, junto con ${sol.length-1} ${sol.length===2?"fondo más":"fondos más"} (${fmtP(obj)})`);f.actualizado=new Date().toISOString();await saveRend(f);n++;
          rdAvisar(f,"pagado","").catch(e=>console.warn("correo",e))}}}} /* v296: correo y notificación a la persona (antes solo la notificación, que el servidor rechazaba) */
  catch(e){console.warn("pagos de fondos",e);mal=true}
  finally{SF_PAG_ON=false}
  if(n){toast(n===1?"Un fondo quedó pagado: la app vio la orden de pago en Finnegans.":`${n} fondos quedaron pagados: la app vio las órdenes de pago en Finnegans.`);render()}
  return n||(mal?-1:0)}
/* la pantalla de un fondo (se abre como una rendición: rdv) */
function sfVerHTML(f){
  const mia=esMiaR(f),jef=sfPuedeJef(f),contab=sfPuedeContab(f),c=esContab(),P=sfPagado(f),m=sfMonto(f),R=sfRendTodas(f),tot=sfRendido(f),q=m-tot,x=f.fondo||{};
  if(c&&!mia&&sfPorPagar(f))setTimeout(()=>sfPagosAuto(),0);
  const dl=[["Para qué",sfMotivo(f)],["Para cuándo",fmtD(x.para)],["Predio o centro",x.centro?centroNombre(x.centro):""]].concat(mia?[]:[["Persona",(f.persona&&f.persona.nombre)||""]]).filter(z=>z[1]);
  let acc="";
  if(contab)acc+=`<div class="btns"><button class="btn" data-a="rdSfXls">Excel para FinnegansGO</button><button class="btn" data-a="rdSfMarcarCont">Marcar contabilizado</button></div>${f.exportada?`<p class="note">Excel descargado el ${esc(fmtD(f.exportada.fecha))}. Si ya lo cargaste en FinnegansGO, usa «Marcar contabilizado».</p>`:""}`;
  if(c&&!mia&&sfPorPagar(f))acc+=`<div class="btns"><button class="btn" data-a="rdSfRevPago">Buscar el pago en Finnegans</button><button class="btn" data-a="rdSfPagar">Marcar pagado</button></div><p class="note">Si no se va a pagar (por ejemplo, se contabilizó por error), recházalo y reversa el asiento en Finnegans.</p><div class="btns"><button class="btn danger" data-a="rdSfRechazar">Rechazar</button></div>`; /* v296 (B) */
  if(c&&!mia&&!jef&&f.estado==="enviada"&&!f.anulada)acc+=`<p class="note">Espera a la jefatura. Si no responde, Contabilidad puede rechazarlo con el motivo.</p><div class="btns"><button class="btn danger" data-a="rdSfRechazar">Rechazar</button></div>`; /* v296 (B) */
  if(mia&&f.estado==="enviada"&&!f.anulada)acc+=`<div class="btns"><button class="btn danger" data-a="rdSfRetirar">Retirar solicitud</button></div><p class="note">Mientras tu jefatura no lo apruebe, puedes retirarlo.</p>`; /* v296 (B) */
  if(c&&P&&!f.cierre&&!mia)acc+=`<div class="btns"><button class="btn" data-a="rdSfCerrar">Cerrar fondo</button></div><p class="note">Ciérralo si ya no se va a rendir más con él; por ejemplo, si devolvió lo que sobró.</p>`;
  if(mia&&sfRechazado(f)&&!f.anulada)acc+=`<div class="btns"><button class="btn danger" data-a="rdSfEliminar">Eliminar solicitud</button></div>`;
  const barra=jef?accBar("rdbar",accRes(fmtP(m),esc(sfMotivo(f))),`<button class="btn" data-a="rdSfRechazar">Rechazar</button><button class="btn pri" data-a="rdSfAprobar">Aprobar</button>`)
    :contab?accBar("rdbar",accRes(fmtP(m),esc((f.persona&&f.persona.nombre)||"")),`<button class="btn" data-a="rdSfRechazar">Rechazar</button><button class="btn pri" data-a="rdSfFinn" ${RD_FINN?"disabled":""}>${RD_FINN?"Enviando…":`<span class="rd-lg">Contabilizar en FinnegansGO</span><span class="rd-ct">Contabilizar</span>`}</button>`):""; /* v295 */
  const pr=mia&&sfPorRendir(f),ya=pr?sfAbierta(f):null; /* v304 */
  const barraR=pr?accBar("rdbar",accRes(fmtP(q),"Te queda por rendir"),`<button class="btn pri" data-a="rdSfRendir">${ya?ya.estado==="observada"?"Corregir la rendición":"Seguir la rendición":"Rendir este fondo"}</button>`):"";
  return `<div class="top"><div class="in"><div class="bar" style="padding-bottom:10px"><button class="back" data-a="rd">Rendiciones</button><div class="ttl">Fondo</div>${estadoChip()}</div></div></div>
  <main class="wrap"><div class="pendslot">${slotHTML()}</div>
    <h1>Fondo por rendir</h1>
    <div class="lx-sync sks ${pr?"camb":P?"ok":sfRechazado(f)?"no":"camb"}"><div class="lx-syncl"><span class="lx-synct">${esc(pr?sfMioTxt(f):sfEstadoTxt(f))}${pr&&q<m-0.5?"":` · ${fmtP(m)}`}</span><span class="lx-syncs">${esc((f.persona&&f.persona.nombre)||"")}${f.persona&&f.persona.rut?` · ${esc(f.persona.rut)}`:""} · pedido el ${esc(fmtD(sfFecha(f)))}</span></div></div>
    ${sfPasosHTML(f)}
    <section class="fdc" aria-label="Detalle del fondo"><div class="fdm"><span class="fdme">${mia?"Pediste":"Pide"}</span><b>${fmtP(m)}</b></div><dl class="fdl sfdl">${dl.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></section>
    ${P?`<section class="fdc" aria-label="Lo rendido de este fondo"><div class="fdm"><span class="fdme">${q<-0.5?"Se gastó más que el fondo":mia?"Te queda por rendir":"Le queda por rendir"}</span><b>${fmtP(Math.abs(q))}</b></div>${sfBarra(f)}<dl class="fdl"><div><dt>Fondo pagado${f.pago&&f.pago.fecha?` el ${esc(fmtD(f.pago.fecha))}`:""}</dt><dd>${fmtP(m)}</dd></div><div><dt>Rendido</dt><dd>${fmtP(tot)}</dd></div><div class="fdlt"><dt>${q<-0.5?"Diferencia, se reembolsa":"Queda"}</dt><dd>${fmtP(Math.abs(q))}</dd></div></dl></section>`:""}
    ${P||R.length?`<h2>Rendiciones de este fondo<span class="cnt">${R.length}</span></h2><div class="list">${R.map(r=>rdCard(r,mia?undefined:"cont")).join("")||`<div class="empty">Todavía no hay rendiciones de este fondo.</div>`}</div>`:""}
    ${c&&!mia&&(f.estado==="revcont"||sfContab(f))?sfAsientoHTML(f,contab):""}
    ${acc}
    ${f.anulada?`<div class="info netbox"><b>${f.anulada.retirada?"Solicitud retirada":"Solicitud eliminada"}</b> el ${esc(fmtD(f.anulada.fecha))}.</div>`:""}
  </main>${barraR||barra}`}
/* v304: «Rendir este fondo». La rendición sin enviar que ya usa el fondo (de cualquier mes) se sigue; si no hay, se abre la del mes con el
   fondo puesto. Sigue habiendo una sola sin enviar por mes: si la que está abierta tiene documentos de otra cosa, primero se envía esa. */
const sfAbierta=f=>misRend().find(r=>rdEditable(r)&&sfIdDe(r)===f.id)||null;
async function sfRendirEste(f){
  if(!esMiaR(f)||!sfPorRendir(f))return;
  await flush();
  const id=f.id,p=periodoActual(),fp=f.persona||{},c=colabPorRut(fp.rut)||(fp.rut?{rut:fp.rut,nombre:fp.nombre}:null);
  const abre=r=>{RD_ANT="";RD_COLA=null;if(!r.docs)r.docs={};rdTab="mias";rdv=r;rdd=null;go("rdv");window.scrollTo(0,0)};
  let r=sfAbierta(f);if(r){abre(r);return}
  await rdPurgarVacias();r=rdAbiertaDe(p,c);
  if(!r){const n=rdSiguienteN(p,c);r=nuevaRend(p,c);if(n>1)r.n=n;r.fondoId=id;abre(r);return} /* se guarda con el primer documento (v111) */
  const n=Object.keys(r.docs||{}).length,rid=r.id;
  if(n){const otro=sfDe(r),que=`«${rdTitulo(r)}» tiene ${n===1?"1 documento":`${n} documentos`} por ${fmtP(totalRend(r))} y ${r.estado==="observada"?"la devolvieron para corregir":"está sin enviar"}`;
    if(otro){if(!(await ask("Primero envía la rendición que tienes abierta",`${que}. Es del fondo «${sfMotivo(otro)}» y cada rendición es de un solo fondo: envíala y después vuelve a tocar «Rendir este fondo».`,"Abrir esa rendición")))return;abre(REND[rid]||r);return}
    const x=await sfElige("Ya tienes una rendición abierta",`${que}.`,`<button type="button" class="sfop" data-x="si"><span><b>Es de este fondo</b><small>Sigues en esa rendición y se descuenta de «${esc(sfMotivo(f))}»</small></span></button><button type="button" class="sfop" data-x="otra"><span><b>Es de otra cosa</b><small>Se abre para que la envíes primero; después vuelves a este fondo</small></span></button>`);
    if(x===null)return;r=REND[rid]||r;if(x==="otra"){abre(r);return}
    if(!rdEditable(r)){toast("Esa rendición ya se envió. Toca «Rendir este fondo» otra vez.");render();return}}
  r.fondoId=id;abre(r);rdTouch()}
/* la rendición: de qué fondo son los gastos */
function sfRendHTML(r){if(sfEs(r)||r.anulada)return "";
  const ed=editaPersona(r),ct=puedeContab(r),camb=ed||ct,f=sfDe(r),tu=esMiaR(r),lnk=t=>camb?`<button class="lnk" data-a="rdSfElegir">${t}</button>`:"";
  const elegido=r.fondoId?REND[r.fondoId]:null;
  if(f){const m=sfMonto(f),esta=totalRend(r),tot=sfRendido(f)+(r.estado==="borrador"?esta:0),q=m-tot,pend=!sfContab(f); /* v296: lo rendido no cuenta borradores; esta rendición sí */
    return `<section class="fdc sfr" aria-label="Fondo del que se descuenta"><div class="sfrh"><span class="fdme">Se descuenta del fondo</span>${lnk("Cambiar")}</div><b class="sfn">${esc(sfMotivo(f))} · ${fmtP(m)}</b>
      ${pend||!sfPagado(f)?`<p class="fdn">${dsEstado(sfEstadoTxt(f),"av")} ${f.estado==="enviada"?"Todavía no está aprobado: si lo rechazan, estos gastos se reembolsan como siempre.":"Todavía no está pagado: se descuenta igual."}</p>`:""}${sfBarra(f,esta,tot)}
      <div class="sfleg"><span><i></i>Ya rendido <b>${fmtP(Math.max(0,tot-esta))}</b></span><span><i class="b"></i>Esta rendición <b>${fmtP(esta)}</b></span></div>
      <dl class="fdl"><div class="fdlt"><dt>${q<-0.5?"Gasto mayor que el fondo":tu?"Te quedan":"Le quedan"}</dt><dd>${fmtP(Math.abs(q))}</dd></div></dl>${q<-0.5?`<p class="fdn">La diferencia se ${tu?"te ":""}reembolsa, como hoy.</p>`:""}</section>`}
  if(elegido&&sfEs(elegido)&&(sfRechazado(elegido)||elegido.anulada||(elegido.cierre&&ed&&!r.enviada)||!sfMismaPersona(elegido,r))){const mot=esc(sfMotivo(elegido)),porq=!sfMismaPersona(elegido,r)?"es de otra persona":elegido.anulada?"se retiró":elegido.cierre&&!sfRechazado(elegido)?"se cerró":"fue rechazado"; /* v296 */
    if(ed)return `<section class="fdc sfr" aria-label="Fondo del que se descuenta"><b class="sfn">El fondo «${mot}» ${porq}</b><p class="fdn">Elige de nuevo de qué fondo son estos gastos.</p><div class="btns"><button class="btn pri" data-a="rdSfElegir">Elegir fondo</button></div></section>`;
    return `<p class="note">Era del fondo «${mot}», que ${porq}: se reembolsa como siempre. ${lnk("Cambiar")}</p>`}
  if(!camb||!sfHabil(r)||!sfOpciones(r).length)return "";
  if(r.fondoId==="")return `<p class="note">${sfSinNo(r)?`No es de ningún fondo: se rinde aparte. Como ${tu?"tienes":"tiene"} un fondo pagado con saldo, Contabilidad decide si se reembolsa o se descuenta de lo que ${tu?"tienes":"tiene"} por rendir.`:"No es de ningún fondo: se reembolsa, como hoy."} ${lnk("Cambiar")}</p>`; /* v296 (A) */
  if(!ed)return "";
  return `<section class="fdc sfr" aria-label="Fondo del que se descuenta"><b class="sfn">¿Estos gastos son de un fondo?</b><p class="fdn">Tienes ${(n=>n===1?"un fondo vigente":`${n} fondos vigentes`)(sfOpciones(r).length)}. Elige de cuál son, o «No».</p><div class="btns"><button class="btn pri" data-a="rdSfElegir">Elegir</button></div></section>`}
/* hoja para elegir el fondo: devuelve el id, "" (ningún fondo) o null (cancelar) */
function sfHoja(r){return new Promise(res=>{const A=sfOpciones(r),cur=sfIdDe(r),sinNo=sfSinNo(r); /* v296 (A) */
  const sub=f=>sfPagado(f)?`Pagado el ${fmtD(f.pago.fecha)} · fondo de ${fmtP(sfMonto(f))}`:`${sfEstadoTxt(f)} · fondo de ${fmtP(sfMonto(f))}`;
  sfElige("¿Estos gastos son de un fondo?","Elige el fondo o «No». Lo puedes cambiar mientras no envíes la rendición.",`${A.map(f=>`<button type="button" class="sfop" data-x="${esc(f.id)}" aria-pressed="${cur===f.id}"><span><b>${esc(sfMotivo(f))}</b><small>${esc(sub(f))}</small></span><span class="sfv">${fmtP(Math.max(0,sfMonto(f)-sfRendExpl(f,r.id)))}</span></button>`).join("")}<button type="button" class="sfop" data-x="" aria-pressed="${r.fondoId===""}"><span><b>No, no son de ningún fondo</b><small>${sinNo?"Es un gasto aparte. Contabilidad decide si se reembolsa o se descuenta de lo que tienes por rendir":"Se reembolsa como siempre"}</small></span></button>`).then(res)})}
const sfElige=(tit,sub,ops)=>new Promise(res=>{ /* v304: hoja con opciones; null si se cancela */
  const m=document.createElement("div");m.className="modal mnsheet";
  m.innerHTML=`<div class="sheet vmsheet" role="dialog" aria-modal="true" aria-label="${esc(tit)}"><h3>${esc(tit)}</h3><p class="mnsub">${esc(sub)}</p>
    <div class="sfops">${ops}</div>
    <div class="vmops"><button class="btn cancel" data-x="no">Cancelar</button></div></div>`;
  document.body.appendChild(m);
  m.addEventListener("click",e=>{e.stopPropagation();const t=e.target.closest&&e.target.closest("[data-x]");if(e.target===m||(t&&t.dataset.x==="no")){m.remove();res(null);return}if(t){m.remove();res(t.dataset.x)}});
  const b=m.querySelector(".sfop");if(b)b.focus()});
/* aviso por correo y notificación de un fondo (rdCorreo lo llama con un registro de fondo) */
function sfCorreo(r,ev){const para=rdDestinos(r,ev);if(!para.length)return null;
  const nom=(r.persona&&r.persona.nombre)||"",mot=sfMotivo(r),tot=fmtP(sfMonto(r)),act=(ME&&(ME.nombre||ME.correo))||"";
  const aPersona=ev==="devuelta"||ev==="pagado",aCont=ev==="aprobJef"||(ev==="enviada"&&!(r.jefatura&&r.jefatura.correo));
  const nombres=aPersona?nom:ev==="enviada"&&!aCont?(r.jefatura.nombre||nombreDeCorreo(para[0])):listaNombres(para.map(nombreDeCorreo));
  const saludo=aPersona?primerNombre(nom):para.length===1?primerNombre(nombres):"";
  const RL=ev==="devuelta"?rendVals().filter(x=>!x.anulada&&x.fondoId===r.id):[];
  let asunto="",intro="",accion="Ver el fondo",queAccion="",pTit="";
  if(ev==="enviada"&&!aCont){asunto=`Fondo por aprobar: ${nom} · ${tot}`;intro=`${nom} pidió un fondo por rendir de ${tot} ${para.length>1?"para aprobación":"para tu aprobación"}.`;accion="Revisar y aprobar";queAccion="La solicitud quedó enviada";pTit="Fondo por aprobar"}
  else if(aCont){asunto=`Fondo por contabilizar: ${nom} · ${tot}`;intro=ev==="aprobJef"?`${act} aprobó el fondo por rendir que pidió ${nom}. Queda para contabilizarlo y pagarlo.`:`${nom} pidió un fondo por rendir de ${tot}. No tiene jefatura asignada: lo aprueba y lo contabiliza Contabilidad.`;queAccion=ev==="aprobJef"?"El fondo quedó aprobado":"La solicitud quedó enviada";pTit="Fondo por contabilizar"}
  else if(ev==="devuelta"){asunto="Tu solicitud de fondo fue rechazada";intro=`${act} rechazó tu solicitud de un fondo de ${tot}.${RL.length?" Las rendiciones que habías asociado a este fondo quedan sin fondo: se reembolsan como siempre.":""}`;accion="Ver la solicitud";queAccion="La solicitud quedó rechazada";pTit="Solicitud de fondo rechazada"}
  else if(ev==="pagado"){asunto=`Te pagaron el fondo de ${tot}`;intro=`Se registró el pago del fondo por rendir de ${tot}. Al rendir, elige este fondo y la app descuenta los gastos.`;queAccion="El fondo quedó pagado";pTit="Te pagaron el fondo"}
  else return null;
  const pTxt=ev==="devuelta"?`${act} rechazó tu solicitud de ${tot}${r.comentario?": "+r.comentario:"."}`:ev==="pagado"?`${mot} · ${tot}. Al rendir, elige este fondo.`:`${nom} · ${mot} · ${tot}`;
  const det=[["Persona",nom],["Monto",tot],["Para qué",mot],["Para cuándo",fmtD(r.fondo&&r.fondo.para)]].concat(ev==="devuelta"&&r.comentario?[["Motivo",r.comentario]]:[],RL.length?[["Rendiciones que quedan sin fondo",RL.map(x=>`${rdTitulo(x)} (${fmtP(totalRend(x))})`).join(", ")]]:[]).filter(x=>x[1]);
  const link=linkRend(r),fila=(k,v)=>`<tr><td style="padding:6px 12px 6px 0;color:#5B6F84;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;color:#17324D;font-weight:600">${esc(v)}</td></tr>`;
  const html=`<div style="font-family:Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.5;color:#17324D;max-width:560px">
<p style="margin:0 0 12px">${saludo?`Hola ${esc(saludo)}:`:"Hola:"}</p>
<p style="margin:0 0 16px">${esc(intro)}</p>
<table style="border-collapse:collapse;margin:0 0 16px">${det.map(x=>fila(x[0],x[1])).join("")}</table>
<p style="margin:0 0 20px"><a href="${esc(link)}" style="display:inline-block;background:#1F4E79;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700">${esc(accion)}</a></p>
<p style="margin:0;color:#5B6F84;font-size:13px">Aviso de la app Puduhue Terreno. Si respondes este correo, le llega a ${esc(act)}.</p></div>`;
  const texto=[saludo?`Hola ${saludo}:`:"Hola:","",intro,"",...det.map(x=>`${x[0]}: ${x[1]}`),"",`${accion}: ${link}`].join("\n");
  return{id:uid(),cuenta:meCorreo(),ev,rid:r.id,para,nombres,asunto,html,texto,queAccion,push:{titulo:pTit,texto:pTxt},creado:new Date().toISOString()};
}
/* pedir un fondo */
async function sfPedir(){
  const qs=sfQuienes();if(!qs.length){toast("Contabilidad todavía no te habilita para pedir fondos.");return}
  const CE=rdColCentros();let v={rut:qs[0].rut,monto:"",motivo:"",centro:qs[0].centro||"",para:""},err="";
  const op=(L,sel)=>L.map(([val,t])=>`<option value="${esc(val)}"${val===sel?" selected":""}>${esc(t)}</option>`).join("");
  while(true){
    const c0=qs.find(x=>normRut(x.rut)===normRut(v.rut))||qs[0];
    const ab=sfTodos().filter(f=>esMiaR(f)&&sfMismaPersona(f,{persona:{rut:c0.rut}})&&!sfCerrado(f)&&!sfRechazado(f));
    const html=`${err?`<div class="info" style="border-left:5px solid var(--r-ink);margin:0 0 10px">${esc(err)}</div>`:""}
      ${ab.length?`<div class="info netbox"><b>Ya tienes ${ab.length===1?"un fondo abierto":`${ab.length} fondos abiertos`}:</b> ${esc(ab.map(f=>`${sfMotivo(f)} (${sfPagado(f)?"te quedan "+fmtP(Math.max(0,sfQueda(f))):sfEstadoTxt(f).toLowerCase()})`).join("; "))}.</div>`:""}
      ${qs.length>1?`<div class="f"><label for="sfQ">Quién lo pide</label><select id="sfQ" data-v="rut">${op(qs.map(x=>[x.rut,x.nombre]),v.rut)}</select></div>`:""}
      <div class="f"><label for="sfM">¿Cuánto necesitas?</label><input id="sfM" data-v="monto" value="${esc(v.monto)}" inputmode="numeric" autocomplete="off" placeholder="$"></div>
      <div class="f"><label for="sfP">¿Para qué?</label><input id="sfP" data-v="motivo" value="${esc(v.motivo)}" autocomplete="off" maxlength="120" placeholder="Ej.: compra de repuestos para el tractor"><span class="hint">Una frase corta.</span></div>
      <div class="f"><label for="sfC">Predio o centro de costo</label><select id="sfC" data-v="centro"><option value="">Elegir…</option>${op(CE.map(([k,n])=>[k,n]).concat(v.centro&&!CE.some(z=>z[0]===v.centro)?[[v.centro,centroNombre(v.centro)]]:[]),v.centro)}</select></div>
      <div class="f"><label for="sfF">¿Para cuándo lo necesitas?</label><input id="sfF" data-v="para" type="date" value="${esc(v.para)}" min="${today()}"></div>`;
    const o=await askVal("Pedir un fondo","Lo aprueba tu jefatura y lo paga Contabilidad. Te avisamos en cada paso.","Enviar solicitud",html);if(!o)return;
    Object.assign(v,o);const m=Math.round(+String(v.monto||"").replace(/[^\d]/g,"")||0);v.monto=m?fmtP(m):"";v.motivo=String(v.motivo||"").trim().replace(/\s+/g," ");
    err=!(m>0)?"Escribe cuánto necesitas.":v.motivo.length<3?"Escribe para qué es.":!v.centro?"Elige el predio o centro de costo.":!/^\d{4}-\d{2}-\d{2}$/.test(String(v.para||""))?"Elige para cuándo lo necesitas.":"";
    if(err)continue;
    const c=qs.find(x=>normRut(x.rut)===normRut(v.rut))||qs[0];
    let j=jefaturaDe(c);if(j&&j.correo&&(j.correo===meCorreo()||correosDe(c).includes(j.correo)))j=null;const conJ=!!(j&&j.correo);
    const f={id:uid(),_col:"rendiciones",tipo:"fondo",persona:{id:"rut:"+normRut(c.rut),nombre:c.nombre,correo:meCorreo(),rut:c.rut},cuenta:meCorreo(),periodo:today().slice(0,7),
      estado:conJ?"enviada":"revcont",fondo:{monto:m,motivo:v.motivo,centro:v.centro,para:v.para},jefatura:conJ?j:null,docs:{},hist:[],enviada:today(),creadoPor:yo(),creado:new Date().toISOString(),actualizado:new Date().toISOString()};
    rdHist(f,conJ?"fondo pedido":"fondo pedido (sin jefatura, pasa a Contabilidad)",`${fmtP(m)} · ${v.motivo}`);
    await saveRend(f);rdv=f;rdd=null;go("rdv");window.scrollTo(0,0);
    const otrosC=contabCorreos().map(x=>String(x||"").toLowerCase()).filter(x=>x&&x!==String(meCorreo()).toLowerCase()&&!correosDe(c).map(y=>String(y).toLowerCase()).includes(x)); /* v296 */
    rdAvisar(f,"enviada",conJ?"Solicitud enviada a tu jefatura.":otrosC.length||rdAutoCont()?"Solicitud enviada a Contabilidad.":"Solicitud guardada, pero no hay otra persona en Contabilidad que la reciba: avísale al administrador.").catch(e=>console.warn("correo",e));return}
}
/* contabilizar en FinnegansGO (POST /finnegans/asiento, como las rendiciones; IdentificacionExterna «RD-F<id>») */
async function sfFinn(f){
  if(!sfPuedeContab(f)||RD_FINN)return;if(navigator.onLine===false){toast("Necesita señal para enviar a FinnegansGO.");return}
  if(sfAsiento(f).pend)await rdOrgsFinnegans(true);
  const A=sfAsiento(f);if(A.bloq){toast(A.al.filter(a=>a.n==="b").map(a=>a.m).join(" "));return}
  if(A.pend){await ask("Falta crear en Finnegans",`${A.al.filter(a=>a.n==="p").map(a=>a.m).join(" ")} Cuando exista, vuelve a intentarlo.`,"Entendido");return}
  if(f.exportada&&!(await ask("¿Ya lo cargaron con el Excel?",`Este fondo se exportó a Excel el ${fmtD(f.exportada.fecha)}. Si ya se cargó en FinnegansGO con ese Excel, no lo envíes: quedaría dos veces. En ese caso usa «Marcar contabilizado».`,"Enviar igual",true,"","Cancelar")))return;
  if(!(await ask("¿Contabilizar en FinnegansGO?",`Se envía el asiento «${A.desc}» del ${A.fecha}: ${SF_CTA_D} al debe y ${SF_CTA_H} al haber por ${fmtP(A.debe)}. Después se paga en la nómina.`,"Contabilizar")))return;
  RD_FINN=true;render();let j=null,err=null;const id=f.id;
  try{const resp=await srvFetch("/finnegans/asiento",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idExt:sfIdExt(f),asiento:{fecha:A.fecha,desc:A.desc,lineas:A.lineas.map(l=>({lado:l.lado,cuenta:String(l.cuenta),prod:"",part:l.part||"",centro:l.centro||"",ter:l.ter||"",bu:"",monto:Math.round(num(l.monto)),glosa:l.glosa||""}))}})});
    try{j=await resp.json()}catch(e){j={error:`El servidor respondió algo inesperado (estado ${resp.status}).`}}
    if(!resp.ok||!j||!j.ok)err=j||{}}
  catch(e){err={error:"No se pudo conectar con el servidor de Puduhue. Revisa la señal."}}
  RD_FINN=false;
  if(err){render();await ask("FinnegansGO no lo cargó",`${err.error||"Error inesperado."}${err.detalle?` Motivo: ${err.detalle}`:""} El fondo sigue por contabilizar.`,"Entendido");return}
  f=REND[id]||f;sfContabilizado(f,String(j.numero||"").trim(),`${j.ya?"ya estaba en FinnegansGO":"enviado a FinnegansGO"}${j.numero?": "+j.numero:""}`,{idExt:j.idExt||sfIdExt(f),interno:j.interno==null?null:j.interno,ya:!!j.ya});
  await saveRend(f);if(rdv&&rdv.id===id)rdv=f;render();toast("Fondo contabilizado. Se paga en la nómina.")}
function sfContabilizado(f,asiento,nota,finn,fecha){const im=sfImp(f);f.imp={centro:im.centro,part:im.part};try{if(im.centro&&im.part)localStorage.setItem("pdh-sf-part:"+im.centro,im.part)}catch(e){}
  f.estado="contabilizada";f.contab=Object.assign({asiento,fecha:fecha||today(),por:yo()},finn?{finnegans:finn}:{});delete f.devueltaEn;rdHist(f,"fondo contabilizado",nota);f.actualizado=new Date().toISOString()}
let SF_REND=false; /* v304: dos toques seguidos no abren dos veces */
async function sfClick(A,b){
  if(A==="rdSfPedir"){await flush();await sfPedir();return true}
  if(A==="rdSfElegir"){if(!rdv||sfEs(rdv)||!(editaPersona(rdv)||puedeContab(rdv)))return true;const x=await sfHoja(rdv);if(x===null)return true;
    const antes=sfIdDe(rdv);rdv.fondoId=x;if(puedeContab(rdv)&&antes!==x)rdHist(rdv,"fondo cambiado por Contabilidad",x?sfMotivo(REND[x]):"ningún fondo");
    if(Object.keys(rdv.docs||{}).length||puedeContab(rdv))rdTouch();render();return true}
  const f=rdv;if(!sfEs(f))return true;
  if(A==="rdSfRendir"){if(SF_REND)return true;SF_REND=true;try{await sfRendirEste(f)}finally{SF_REND=false}return true} /* v304 */
  if(A==="rdSfAprobar"){if(!sfPuedeJef(f))return true;
    if(!(await ask("¿Aprobar el fondo?",`${fmtP(sfMonto(f))} para ${(f.persona&&f.persona.nombre)||"quien lo pide"}: ${sfMotivo(f)}. Pasa a Contabilidad, que lo contabiliza y lo paga; recibirá un aviso.`,"Aprobar")))return true;
    f.aprobJef={por:yo(),fecha:today()};f.estado="revcont";rdHist(f,"fondo aprobado por jefatura");f.actualizado=new Date().toISOString();await saveRend(f);render();
    rdAvisar(f,"aprobJef","Fondo aprobado; pasa a Contabilidad.").catch(e=>console.warn("correo",e));return true}
  if(A==="rdSfRechazar"){if(!(sfPuedeJef(f)||sfPuedeContab(f)||sfPuedeRechCont(f)))return true;const yaCont=sfPorPagar(f),porCont=!sfPuedeJef(f); /* v296 (B) */
    const RL=rendVals().filter(x=>!x.anulada&&x.fondoId===f.id);
    const o=await askVal("¿Rechazar la solicitud?",`${(f.persona&&f.persona.nombre)||"La persona"} recibirá un aviso con el motivo.${yaCont?` Ya está contabilizado${f.contab&&f.contab.asiento?` (asiento ${f.contab.asiento})`:""}: reversa el asiento en Finnegans.`:""}${RL.length?` ${RL.length===1?"Una rendición asociada a este fondo queda":`${RL.length} rendiciones asociadas a este fondo quedan`} sin fondo: se reembolsan como siempre.`:""}`,"Rechazar",`<div class="f"><label for="sfMot">Motivo</label><input id="sfMot" data-v="mot" autocomplete="off" placeholder="Ej.: ese gasto lo paga Contabilidad directo"></div>`);
    if(!o)return true;const mot=String(o.mot||"").trim();if(mot.length<3){toast("Escribe el motivo: es lo que verá la persona.");return true}
    f.devueltaEn=f.estado;f.estado="observada";f.comentario=mot;f.revisadaPor=yo();if(porCont)f.rechazoPor="cont";else delete f.rechazoPor;if(f.devueltaEn==="enviada")delete f.aprobJef;rdHist(f,"fondo rechazado",mot);f.actualizado=new Date().toISOString();await saveRend(f);render();
    rdAvisar(f,"devuelta","Solicitud rechazada.").catch(e=>console.warn("correo",e));return true}
  if(A==="rdSfPart"||A==="rdSfCentro"){if(!sfPuedeContab(f))return true;const k=A==="rdSfPart"?"part":"centro",im=sfImp(f);
    pickAj(k==="part"?"partida":"centro",{actual:im[k]||"",base:"",onPick:async v=>{if(!v)return;f.imp=Object.assign({},sfImp(f),{[k]:v});f.actualizado=new Date().toISOString();await saveRend(f);render()}});return true}
  if(A==="rdSfFinn"){await sfFinn(f);return true}
  if(A==="rdSfXls"){if(!sfPuedeContab(f))return true;const As=sfAsiento(f);if(As.bloq){toast(As.al.filter(a=>a.n==="b").map(a=>a.m).join(" "));return true}if(As.pend){toast("Falta crear a la persona en Finnegans.");return true}
    if(!window.XLSX){toast("No se pudo cargar el generador de Excel.");return true}
    const name=`Importar_Fondo_${nomArch(f.persona&&f.persona.nombre)}_${today()}.xlsx`,blob=new Blob([sfImportXlsx(f)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
    f.exportada={archivo:name,fecha:today(),por:yo()};f.imp=Object.assign({},sfImp(f));rdHist(f,"fondo exportado",name);f.actualizado=new Date().toISOString();await saveRend(f);
    await compartirBlob(blob,name,"Excel para FinnegansGO listo.");render();return true}
  if(A==="rdSfMarcarCont"){if(!sfPuedeContab(f))return true;const As=sfAsiento(f);if(As.bloq){toast(As.al.filter(a=>a.n==="b").map(a=>a.m).join(" "));return true}
    const o=await askVal("¿Marcar como contabilizado?","Úsalo si ya lo cargaste en FinnegansGO (por ejemplo, con el Excel). Después se paga en la nómina.","Marcar contabilizado",`<div class="f"><label for="sfAs">N° de asiento (opcional)</label><input id="sfAs" data-v="as" autocomplete="off" inputmode="numeric"></div>`);
    if(!o)return true;sfContabilizado(f,String(o.as||"").trim(),"marcado a mano",null,f.exportada&&f.exportada.fecha); /* v296: con la fecha del Excel */await saveRend(f);render();toast("Fondo contabilizado. Se paga en la nómina.");return true}
  if(A==="rdSfRevPago"){if(!esContab())return true;toast("Buscando el pago en Finnegans…");const n=await sfPagosAuto(true);{const t=$(".toast");if(t)t.remove()}if(n===-3)toast("Sin señal: no se pudo buscar el pago.");else if(n===-2)toast("Ya se está buscando el pago. Espera un momento.");else if(n<0)toast("No se pudo consultar Finnegans. Intenta de nuevo en un rato.");else if(!n)toast("Todavía no aparece la orden de pago en Finnegans.");return true} /* v296 */
  if(A==="rdSfPagar"){if(!(esContab()&&!esMiaR(f)&&sfPorPagar(f)))return true;
    const o=await askVal("¿Marcar el fondo como pagado?",`${fmtP(sfMonto(f))} a ${(f.persona&&f.persona.nombre)||""}. La app lo hace sola cuando ve la orden de pago en Finnegans; úsalo solo si no aparece. A la persona le llega un aviso.`,"Marcar pagado",`<div class="f"><label for="sfFp">Fecha del pago</label><input id="sfFp" data-v="fecha" type="date" value="${today()}"></div>`);
    if(!o)return true;const fe=/^\d{4}-\d{2}-\d{2}$/.test(String(o.fecha||""))?o.fecha:today();
    f.pago={fecha:fe,por:yo()};rdHist(f,"fondo pagado",fmtD(fe)+" (a mano)");f.actualizado=new Date().toISOString();await saveRend(f);render();
    rdAvisar(f,"pagado","Fondo marcado como pagado.").catch(e=>console.warn("correo",e));return true}
  if(A==="rdSfCerrar"){if(!esContab()||!sfPagado(f)||f.cierre)return true;
    const q=sfQueda(f),o=await askVal("¿Cerrar el fondo?",q>0.5?`Le quedan ${fmtP(q)} por rendir. Las rendiciones en borrador que lo tenían elegido vuelven a preguntar de qué fondo son.`:"Ya no se podrá elegir para nuevas rendiciones.","Cerrar fondo",`<div class="f"><label for="sfCm">Motivo</label><input id="sfCm" data-v="mot" autocomplete="off" placeholder="Ej.: devolvió lo que sobró"></div>`);
    if(!o)return true;const mot=String(o.mot||"").trim();
    f.cierre={fecha:today(),por:yo(),motivo:mot};rdHist(f,"fondo cerrado",mot);f.actualizado=new Date().toISOString();await saveRend(f);render();toast("Fondo cerrado.");return true}
  if(A==="rdSfRetirar"){if(!esMiaR(f)||f.estado!=="enviada"||f.anulada)return true; /* v296 (B): mientras espera a la jefatura */
    if(!(await ask("¿Retirar la solicitud?","Tu jefatura todavía no la aprueba. Si la retiras, deja de estar en tus fondos.","Retirar",true)))return true;
    f.anulada={por:yo(),fecha:today(),motivo:"retirada por quien la pidió",retirada:true,eliminada:true};rdHist(f,"solicitud de fondo retirada");f.actualizado=new Date().toISOString();await saveRend(f);rdv=null;go("rd");toast("Solicitud retirada.");return true}
  if(A==="rdSfEliminar"){if(!esMiaR(f)||!sfRechazado(f)||f.anulada)return true;
    if(!(await ask("¿Eliminar la solicitud?","Deja de aparecer en tus fondos. No se puede deshacer.","Eliminar",true)))return true;
    f.anulada={por:yo(),fecha:today(),motivo:"",eliminada:true};rdHist(f,"solicitud de fondo eliminada");f.actualizado=new Date().toISOString();await saveRend(f);rdv=null;go("rd");toast("Solicitud eliminada.");return true}
  return false}
/* marca de que el módulo cargó completo (la revisa el arranque en index.html) */
window.MOD_RENDICIONES=true;
window.MODV=window.MODV||{};window.MODV["rendiciones"]="317"; /* v137 (M-29): versión del módulo (se sube con APP_VER en cada versión) */

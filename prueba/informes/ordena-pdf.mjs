/* Generado desde modulos/ordena.js por herramientas/app/extraer_ordpdf.js: NO EDITAR A MANO.
   Son las mismas funciones con que la app arma el informe diario y el de generadores de Ordeña (ordPdfDoc, ordGenPdfDoc) y lo que
   necesitan. Las usa el reporte que los manda por correo (puduhue/reportes-puduhue, reportes/ordena), que baja este repositorio en cada
   corrida. Para cambiarlas: cambiar modulos/ordena.js y volver a correr el script. */
/* eslint-disable */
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
const ORD_NUEVOS=["A13","A14","B9","A15","A16","B10"],ORD_NUEVOS_DESDE="2026-12-10",ORD_N269=["A13","A14","B9"];
const ORD_QUITADOS=["B1","B3","B8"],ORD_QUITADOS_DESDE="2026-12-09";
const ORD_SOLO={A14:{dias:[1],turnos:["AM"],txt:"Solo los lunes, turno AM"},A16:{dias:[5],turnos:["AM"],txt:"Solo los viernes, turno AM"},B10:{dias:[5],turnos:["PM"],txt:"Solo los viernes, turno PM"}};
const ORD_DESDE={A16:"2026-12-18",B10:"2026-12-18"};
const ORD_QUITADOS_K={A4:"2026-12-16"};
const ordAplica=(k,f,t)=>{const fs=String(f||"");if(ORD_DESDE[k]&&fs<ORD_DESDE[k])return false;if(ORD_QUITADOS_K[k]&&fs>=ORD_QUITADOS_K[k])return false;if(fs<ORD_QUITADOS_DESDE)return true;if(ORD_QUITADOS.includes(k))return false;
  const so=ORD_SOLO[k];return !so||(so.dias.includes(ordPF(fs).getDay())&&(!t||so.turnos.includes(t)))};
const ordSecF=(S,f,x,t)=>{const its=(x&&x.items)||{},fs=String(f||""),tt=t||(x&&x.turno),c269=fs>=ORD_NUEVOS_DESDE||ORD_N269.some(k=>its[k]);
  return ordSec(S).filter(k=>its[k]||((!ORD_NUEVOS.includes(k)||(ORD_N269.includes(k)?c269:fs>=ORD_NUEVOS_DESDE))&&ordAplica(k,fs,tt)))};
const ordNum=x=>{if(x===null||x===undefined||x==="")return null;const n=typeof x==="number"?x:parseFloat(String(x).replace(",","."));return isFinite(n)&&n>-10&&n<100?Math.round(n*10)/10:null};
const ordGrados=n=>n===null||n===undefined?"–":n.toLocaleString("es-CL",{maximumFractionDigits:1})+" °C";
const ordMedOk=m=>!!m&&ordNum(m.entrada)!==null&&ordNum(m.salida)!==null;
const ordDif=m=>ordMedOk(m)?Math.round((ordNum(m.entrada)-ordNum(m.salida))*10)/10:null;
const ordMedTxtT=m=>m?`Entrada ${ordGrados(ordNum(m.entrada))} · salida ${ordGrados(ordNum(m.salida))}${ordMedOk(m)?` · diferencia ${ordGrados(ordDif(m))}`:""}`:"";
const ORD_GEN_MIN=4;
const ordHoras=x=>{if(x===null||x===undefined||x==="")return null;if(typeof x==="number")return isFinite(x)&&x>=0&&x<1e6?Math.round(x*10)/10:null;
  let s=String(x).replace(/\s/g,"");if(s.includes(","))s=s.replace(/\./g,"").replace(",",".");else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,"");
  if(!/^\d+(\.\d*)?$/.test(s))return null;const n=parseFloat(s);return isFinite(n)&&n<1e6?Math.round(n*10)/10:null};
const ordHorasTxt=n=>n===null||n===undefined?"–":n.toLocaleString("es-CL",{maximumFractionDigits:1})+" h";
const ordKwh=x=>{if(x===null||x===undefined||x==="")return null;if(typeof x==="number")return isFinite(x)&&x>=0&&x<1e8?Math.round(x*10)/10:null;
  let s=String(x).replace(/\s/g,"");if(s.includes(","))s=s.replace(/\./g,"").replace(",",".");else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,"");
  if(!/^\d+(\.\d*)?$/.test(s))return null;const n=parseFloat(s);return isFinite(n)&&n<1e8?Math.round(n*10)/10:null};
const ordKwhTxt=n=>n===null||n===undefined?"–":n.toLocaleString("es-CL",{maximumFractionDigits:1})+" kWh";
const ordKwhDia=m=>{const h=ordKwh(m&&m.kwh),i=ordKwh(m&&m.kwhIni);return h!==null&&i!==null?Math.round((h-i)*10)/10:null};
const ordEsHoras=m=>!!m&&typeof m==="object"&&"horas" in m;
const ordGenDia=m=>{const h=ordHoras(m&&m.horas),i=ordHoras(m&&m.inicio);return h!==null&&i!==null?Math.round((h-i)*10)/10:null};
const ordMedTxt=m=>!m?"":ordEsHoras(m)||"kwh" in m?`Horómetro ${ordHorasTxt(ordHoras(m.horas))}${ordKwh(m.kwh)!==null?` · medidor ${ordKwhTxt(ordKwh(m.kwh))}`:""}${ordGenDia(m)!==null?` · ${ordHorasTxt(ordGenDia(m))} en el día (desde ${ordHorasTxt(ordHoras(m.inicio))})`:""}${ordKwhDia(m)!==null?` · ${ordKwhTxt(ordKwhDia(m))} en el día`:""}`:ordMedTxtT(m);
const ordMedCorto=m=>!m?"":ordEsHoras(m)?(ordGenDia(m)!==null?ordHorasTxt(ordGenDia(m))+" en el día"+(ordKwhDia(m)!==null?" · "+ordKwhTxt(ordKwhDia(m)):""):ordHoras(m.horas)!==null?ordHorasTxt(ordHoras(m.horas))+(ordKwh(m.kwh)!==null?" · "+ordKwhTxt(ordKwh(m.kwh)):""):""):ordMedOk(m)?ordGrados(ordDif(m)):"";
const ORD_TIRA_KIT={twin:"Twinsensor",tri:"Trisensor"},ORD_TIRA_LIN={twin:["T","B"],tri:["T","S","B"]},ORD_TIRA_NOM={T:"tetraciclinas",S:"sulfas",B:"betalactámicos"};
const ordTiraA=L=>{const N=(L||[]).map(x=>ORD_TIRA_NOM[x]||x),u=N.pop();return N.length?N.join(", ")+(/^[iy]/i.test(u)?" e ":" y ")+u:u||""};
const ordTiraTxt=t=>!t||!ORD_TIRA_KIT[t.kit]?"":`Tira ${ORD_TIRA_KIT[t.kit]}: ${t.res==="pos"?`${t.posible?"posible positiva":"positiva"} a ${ordTiraA(t.pos)}`:"negativa"} (${t.por==="persona"?`marcada a mano; ${t.app==="pos"?"la app leyó positiva":t.app==="neg"?"la app leyó negativa":"la app no la pudo leer"}`:"leída por la app"}${t.antes==="pos"&&t.app!=="pos"?"; una foto anterior salió positiva":""})`;
const ordTxt=k=>ORD_SECC.find(s=>s.k===k[0]).items[+k.slice(1)-1];
const ORD_PARTE={A:"Antes de ordeñar",B:"Después de ordeñar"},ORD_PC={A:"Antes",B:"Después"};
const ORD_SLOTS=[["AM","A"],["AM","B"],["PM","A"],["PM","B"]];
const ordP2=n=>String(n).padStart(2,"0");
const ordYmd=d=>`${d.getFullYear()}-${ordP2(d.getMonth()+1)}-${ordP2(d.getDate())}`;
const ordPF=f=>{const [y,m,d]=String(f).split("-").map(Number);return new Date(y,m-1,d)};
const ordAdd=(f,n)=>{const d=ordPF(f);d.setDate(d.getDate()+n);return ordYmd(d)};
const ordPct=p=>p===null||p===undefined?"–":p+" %";
const ordFD=f=>{const s=String(f||"");return /^\d{4}-\d{2}-\d{2}/.test(s)?`${s.slice(8,10)}-${s.slice(5,7)}-${s.slice(0,4)}`:s};
function osDiaTxt(f){let t="";try{t=ordPF(f).toLocaleDateString("es-CL",{weekday:"long",day:"numeric",month:"long"}).replace(",","")}catch(e){t=ordFD(f)}return t.charAt(0).toUpperCase()+t.slice(1)}
function ordSlotDe(r,S,fecha,hoy){const K=ordSecF(S,fecha,r),tot=K.length,n=r?K.filter(k=>r.items[k]).length:0,p=r&&r.partes&&r.partes[S]; /* v300: hoy como dato */
  const nc=r?K.filter(k=>r.items[k]&&r.items[k].estado==="NC").length:0,det=p?[p.horaRegistro,p.completadoPor].filter(Boolean).join(" · "):"";
  if(n===tot)return{cls:"ok",txt:"Completo",det,nc};if(n>0)return{cls:"warn",txt:`Incompleto ${n}/${tot}`,det,nc};
  if(fecha<hoy)return{cls:"bad",txt:"No se hizo",det:"Nadie lo envió",nc:0};return{cls:"na",txt:"Pendiente",det:"Aún no se envía",nc:0}}
function ordCumpl(items){const v=Object.values(items);const c=v.filter(i=>i.estado==="C").length,nc=v.filter(i=>i.estado==="NC").length;return c+nc?Math.round(c*100/(c+nc)):null}
function ordDatosDiaDe(salas,regs,f,hoy){return salas.map(s=>{const R={AM:regs[`${s.id}_${f}_AM`]||null,PM:regs[`${s.id}_${f}_PM`]||null};const sl=ORD_SLOTS.map(([t,S])=>ordSlotDe(R[t],S,f,hoy));const items={},hall=[]; /* v300: salas y controles por id como datos */
  ["AM","PM"].forEach(t=>R[t]&&Object.entries(R[t].items).forEach(([k,v])=>{items[t+k]=v;if(v.estado==="NC")hall.push({r:R[t],k,it:v})}));return{s,regs:R,slots:sl,pct:ordCumpl(items),hall}})}
function ordGenViernes(desde,hasta){const L=[];const d=ordPF(desde),h=ordPF(hasta);d.setDate(d.getDate()+((5-d.getDay()+7)%7));
  for(;d<=h;d.setDate(d.getDate()+7)){const f=d.getFullYear()+"-"+ordP2(d.getMonth()+1)+"-"+ordP2(d.getDate());if(ordAplica("A16",f,"AM"))L.push(f)}return L}
const ORD_GEN_RES={C:["Cumple","C"],NC:["No cumple","N"],na:["N/A","NA"],sc:["Sin cierre","P"],no:["Sin control","NA"]};
function ordGenFilaDe(regs,s,f){const a=regs[`${s.id}_${f}_AM`]||null,b=regs[`${s.id}_${f}_PM`]||null,i=a&&a.items.A16,c=b&&b.items.B10,mi=(i&&i.medida)||{},mc=(c&&c.medida)||{}; /* v300 */
  const hIni=ordHoras(mi.horas)!==null?ordHoras(mi.horas):ordHoras(mc.inicio),kIni=ordKwh(mi.kwh)!==null?ordKwh(mi.kwh):ordKwh(mc.kwhIni),hFin=ordHoras(mc.horas),kFin=ordKwh(mc.kwh);
  const hDia=hIni!==null&&hFin!==null?Math.round((hFin-hIni)*10)/10:null,kDia=kIni!==null&&kFin!==null?Math.round((kFin-kIni)*10)/10:null;
  const res=c?{C:"C",NC:"NC",NA:"na"}[c.estado]||"no":i?(i.estado==="NC"?"NC":i.estado==="NA"?"na":"sc"):"no"; /* sin B10: «No cumple» si en la mañana no partió; si no, «Sin cierre» */
  const quien=(r,S)=>{const p=r&&r.partes&&r.partes[S];return p?`${p.completadoPor||"-"}${p.horaRegistro?" ("+p.horaRegistro+")":""}`:""};
  return{s,f,i,c,hIni,hFin,hDia,kIni,kFin,kDia,res,obs:[i&&i.obs?"Inicio: "+i.obs:"",c&&c.obs?"Cierre: "+c.obs:""].filter(Boolean).join(" · "),qi:quien(a,"A"),qc:quien(b,"B")}}
function ordGenDatosDe(S,regs,desde,hasta){const V=ordGenViernes(desde,hasta); /* v300: salas y controles por id como datos */
  const F=[];V.forEach(f=>S.forEach(s=>F.push(ordGenFilaDe(regs,s,f))));
  const n=k=>F.filter(x=>x.res===k).length,hs=F.map(x=>x.hDia).filter(x=>x!==null&&x>=0),ks=F.map(x=>x.kDia).filter(x=>x!==null&&x>=0),sum=a=>Math.round(a.reduce((x,y)=>x+y,0)*10)/10;
  return{desde,hasta,V,S,F,cumple:n("C"),noCumple:n("NC"),incompl:n("sc")+n("no"),hTot:sum(hs),hProm:hs.length?Math.round(sum(hs)/hs.length*10)/10:null,kTot:sum(ks),kProm:ks.length?Math.round(sum(ks)/ks.length*10)/10:null}}
const ordGenRangoTxt=G=>G.V.length===1?`Viernes ${ordFD(G.V[0])}`:`${ordFD(G.desde)} al ${ordFD(G.hasta)} · ${G.V.length} viernes`;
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
export { ORD_DESDE, ORD_GEN_MIN, ORD_GEN_RES, ORD_KEYS, ORD_N269, ORD_NUEVOS, ORD_NUEVOS_DESDE, ORD_PARTE, ORD_PC, ORD_QUITADOS, ORD_QUITADOS_DESDE, ORD_QUITADOS_K, ORD_SECC, ORD_SLOTS, ORD_SOLO, ORD_TIRA_KIT, ORD_TIRA_LIN, ORD_TIRA_NOM, ordAdd, ordAplica, ordCumpl, ordDatosDiaDe, ordDif, ordEsHoras, ordFD, ordGenDatosDe, ordGenDia, ordGenFilaDe, ordGenPdfDoc, ordGenRangoTxt, ordGenViernes, ordGrados, ordHoras, ordHorasTxt, ordKwh, ordKwhDia, ordKwhTxt, ordMedCorto, ordMedOk, ordMedTxt, ordMedTxtT, ordNum, ordP2, ordPF, ordPct, ordPdfDoc, ordSec, ordSecF, ordSlotDe, ordTiraA, ordTiraTxt, ordTxt, ordYmd, osDiaTxt };

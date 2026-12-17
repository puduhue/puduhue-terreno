/*
  v94 · Saldo del fondo por rendir (cuenta 110106) desde el Libro Mayor de Finnegans
  ----------------------------------------------------------------------------------
  - El Libro Mayor (reporte libroMayor) trae cada movimiento de la 110106 con la organización (la persona) cuando
    Contabilidad la registró. Aquí se agrupa por organización y se devuelve a la app.
  - Cada persona ve solo lo suyo: el servidor sabe qué RUT corresponde a cada correo por el «padrón» que publica
    Contabilidad (o el administrador) desde la app, con la lista de colaboradores de los maestros contables.
  - Contabilidad (y el administrador) puede pedir todas las personas (?todos=1) y ve además lo que está sin persona.
  - El Libro Mayor se guarda 5 minutos en la caché del servidor para no consultar Finnegans en cada pedido.
  Variables opcionales en Cloudflare:
    FONDO_DESDE         fecha desde la que se leen los movimientos (AAAA-MM-DD). Por defecto 2023-01-01 (desde la v170; antes 2026-01-01).
    FONDO_CUENTAS       cuentas que se leen, separadas por coma (desde la v170). Por defecto 110106,110105 (fondo por rendir y fondo fijo).
    FONDO_CUENTA        cuenta del fondo. Por defecto 110106.
    FINN_PARAMS_FONDO   parámetros extra del Libro Mayor (ej.: PARAMWEBREPORT_Empresa=2).
  v243.8: líneas sin persona asignadas a mano. En la 110105 (fondo fijo), desde 2026, las rendiciones y los ajustes entran a
  Finnegans sin organización (el nombre solo en la descripción): la persona veía lo pagado sin lo rendido. La lista
  «Apps de terreno/_config/Fondo_asignaciones.json» { lineas: [{ cuenta, doc, debe | haber | monto, texto?, rut | org, nota? }] } dice
  de quién es cada línea sin organización (asignar); se lee cada 5 minutos. Nombres y RUT quedan en OneDrive, no aquí.
*/
/* v138 (B-15): Contabilidad = variable CORREOS_CONTAB de Cloudflare (separados por coma); el código público ya no trae correos */
import { santiago } from "./recordatorios.js";
import { odConfig, odListo, graphApp } from "./onedrive.js"; /* v243.8: lista de asignaciones en OneDrive */
export const contabDef = env => String((env && env.CORREOS_CONTAB) || "").toLowerCase().split(",").map(s => s.trim()).filter(Boolean);
const MAX_PERSONAS = 400;
const normK = k => String(k).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
const normTxt = t => String(t == null ? "" : t).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export const normRut = r => String(r == null ? "" : r).toUpperCase().replace(/[^0-9K]/g, "").replace(/^0+/, "");

export function numero(x) {
  if (x == null || x === "") return 0;
  if (typeof x === "number") return isFinite(x) ? x : 0;
  let s = String(x).trim().replace(/\s|\$/g, "");
  if (/^-?[\d.]+,\d+$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");           // 1.234,56
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");                  // 1.234.567
  else if (/^-?[\d,]+\.\d+$/.test(s)) s = s.replace(/,/g, "");                         // 1,234.56
  else if (/^-?\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, "");                    // 1,234,567
  const n = parseFloat(s); return isNaN(n) ? 0 : n;
}
export function fechaISO(x) {
  if (x == null || x === "") return "";
  const s = String(x).trim();
  let m = s.match(/\/Date\((-?\d+)/); if (m) return new Date(+m[1]).toISOString().slice(0, 10);
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return "";
}
/* columnas del Libro Mayor: se reconocen por nombre aunque cambien mayúsculas, tildes o espacios */
export function columnas(filas) {
  const f0 = filas.find(f => f && typeof f === "object") || {};
  const n = Object.keys(f0).map(k => [k, normK(k)]);
  const uno = (...pr) => { for (const p of pr) { const h = n.find(([, v]) => typeof p === "string" ? v === p : p(v)); if (h) return h[0]; } return null; };
  return {
    fecha: uno("fecha", v => /^fecha/.test(v) && !/comprob|venc|alta|modif|contab/.test(v), v => v.includes("fecha") && !/ano|mes|comprob|venc/.test(v)),
    debe: uno("debe", "debemonedappal", v => /^debe/.test(v) && v.includes("ppal"), v => /^debe/.test(v) && !/secund|transac|ext/.test(v)),
    haber: uno("haber", "habermonedappal", v => /^haber/.test(v) && v.includes("ppal"), v => /^haber/.test(v) && !/secund|transac|ext/.test(v)),
    imp: uno("importeoperacionppal", v => v.includes("importeoperacion") || v.includes("impoperacion"), "importe"),
    saldo: uno("saldomonedappal", "saldo", v => /^saldo/.test(v) && v.includes("ppal"), v => /^saldomon/.test(v)), /* v170: «Saldo mon. principal» */
    orgCod: uno(v => v.includes("organizacion") && v.includes("codigo"), v => v.includes("organizacion") && v.includes("rut")),
    /* el Libro Mayor trae dos organizaciones: la de la línea (transacción) y la del documento (cabecera) */
    orgNom: uno("organizaciontransaccion", v => v.includes("organizacion") && v.includes("transac") && !v.includes("id") && !v.includes("codigo")),
    orgDoc: uno("organizacion", "organizaciondocumento"),
    doc: uno("documento", v => /^documento/.test(v) && !v.includes("tipo")),
    tipo: uno("tipodedocumento", "tipodocumento", v => v.includes("tipo") && v.includes("doc")),
    comp: uno("comprobante", "numero", v => v.includes("comprobante") && !/adicional|fecha/.test(v)),
    desc: uno("descripcion", v => /^descrip/.test(v)),
    det: uno("detalle", v => /^detalle/.test(v)),
    cta: uno("codigocuenta", v => v.includes("cuenta") && v.includes("codigo")),
  };
}
const filasDe = d => Array.isArray(d) ? d : d && Array.isArray(d.data) ? d.data : d && Array.isArray(d.datos) ? d.datos : d && Array.isArray(d.rows) ? d.rows : [];
const txt = (f, k) => k && f[k] != null ? String(f[k]).trim() : "";
/* cada línea del mayor → un movimiento: + lo entregado (debe), − lo rendido o devuelto (haber) */
export function movimientos(datos, cuenta) {
  const filas = filasDe(datos), C = columnas(filas), out = [];
  for (const f of filas) {
    if (!f || typeof f !== "object") continue;
    if (C.cta && txt(f, C.cta) && normTxt(txt(f, C.cta)) !== normTxt(cuenta) && !(txt(f, C.cta).match(/\d{3,}/g) || []).includes(String(cuenta).trim())) continue; /* v170 */
    let m = Math.round(C.debe || C.haber ? numero(f[C.debe]) - numero(f[C.haber]) : numero(f[C.imp]));
    const fe = fechaISO(f[C.fecha]);
    const desc = txt(f, C.desc), det = txt(f, C.det), tipo = txt(f, C.tipo), doc = txt(f, C.doc), comp = txt(f, C.comp);
    const todo = normTxt([desc, det, tipo, doc].join(" "));
    /* la fila «Saldo Inicial» trae el saldo anterior a la fecha desde (sin debe ni haber) */
    if (!m && /SALDOINICIAL|SALDOANTERIOR/.test(normTxt(doc + " " + tipo)) && C.saldo) m = Math.round(numero(f[C.saldo]));
    if (!m) continue;
    let t;
    if (/SALDOINICIAL|SALDOANTERIOR|APERTURA/.test(todo)) t = "inicial";
    else if (/REVERS|ANULA/.test(todo)) t = "ajuste";
    else if (m > 0) t = "entrega";
    else if (/DEPOSITO|DEVOLUC|COBRANZA|INGRESO|RECIBO/.test(todo)) t = "devolucion";
    else if (/RENDIC|ASIENTO/.test(todo)) t = "rendicion";
    else t = "otro";
    const ref = [doc || tipo, comp].filter(Boolean).join(" ").replace(/\s+/g, " ").slice(0, 60);
    const onT = txt(f, C.orgNom), onD = txt(f, C.orgDoc);
    /* v169: detalle para la app (se ve al tocar el movimiento): documento, tipo, comprobante, descripción y detalle completos */
    const x = {}, pon = (k, v) => { v = String(v || "").replace(/\s+/g, " ").trim().slice(0, 300); if (v) x[k] = v; };
    pon("doc", doc); pon("td", tipo); pon("co", comp); pon("ds", desc); if (normTxt(det) !== normTxt(desc)) pon("dt", det);
    /* v243.10: si las dos organizaciones difieren, manda «Organización» (la de la línea, la que usa Contabilidad); antes mandaba
       «Organizacion transaccion» y dos órdenes de pago de 2023 y 2024 dejaban a cuatro personas con un fondo fijo que no tienen */
    const difieren = !!(onT && onD && normTxt(onT) !== normTxt(onD));
    out.push({ f: fe, t, m, ref, d: (desc || det).slice(0, 80), x, oc: txt(f, C.orgCod), on: difieren ? onD : onT || onD, de: difieren ? "documento" : onT ? "linea" : onD ? "documento" : "" });
  }
  const f0 = filas.find(f => f && typeof f === "object");
  return { movs: out, columnas: C, filas: filas.length, claves: f0 ? Object.keys(f0) : [], crudo: filas.slice(0, 3) };
}
/* padrón: correo → personas (RUT, nombre, organización en Finnegans). Lo publica Contabilidad o el administrador. */
export function validarPadron(b, dominio) {
  const personas = (Array.isArray(b && b.personas) ? b.personas : []).slice(0, MAX_PERSONAS).map(p => ({
    rut: String(p.rut || "").slice(0, 14), nombre: String(p.nombre || "").slice(0, 80),
    correos: (Array.isArray(p.correos) ? p.correos : []).map(x => String(x || "").trim().toLowerCase()).filter(x => x.endsWith(dominio)).slice(0, 6),
    org: p.org && typeof p.org === "object" ? { codigo: String(p.org.codigo || "").slice(0, 30), nombre: String(p.org.nombre || "").slice(0, 120) } : null,
  })).filter(p => normRut(p.rut));
  const contab = (Array.isArray(b && b.contab) ? b.contab : []).map(x => String(x || "").trim().toLowerCase()).filter(x => x.endsWith(dominio)).slice(0, 10);
  /* v186: el interruptor «Mostrar a cada persona su saldo» de la app; sin él (versiones anteriores) queda en null */
  const mostrar = b && b.mostrar === true ? true : b && b.mostrar === false ? false : null;
  return { personas, contab, mostrar };
}
const esDe = (p, mv) => {
  const oc = normTxt(mv.oc), on = normTxt(mv.on);
  if (p.org && p.org.codigo && oc && normTxt(p.org.codigo) === oc) return true;
  if (oc && normRut(mv.oc).length >= 7 && normRut(mv.oc) === normRut(p.rut)) return true;
  if (!oc && on && p.org && p.org.nombre && normTxt(p.org.nombre) === on) return true;
  return false;
};
/* agrupa los movimientos por persona; lo que no tiene organización va a «sin persona» */
export function agrupar(movs, padron, soloRuts) {
  const per = new Map(), sin = { total: 0, n: 0, por: {} }, otras = new Map();
  const P = padron.personas.filter(p => !soloRuts || soloRuts.has(normRut(p.rut)));
  for (const p of P) per.set(normRut(p.rut), { rut: p.rut, nombre: p.nombre, org: p.org ? p.org.codigo : "", movs: [] });
  for (const mv of movs) {
    const limpio = { f: mv.f, t: mv.t, m: mv.m, ref: mv.ref, d: mv.d };
    if (mv.x && Object.keys(mv.x).length) limpio.x = mv.x; /* v169 */
    if (mv.c) limpio.c = mv.c; /* v170: cuenta */
    if (!normTxt(mv.oc) && !normTxt(mv.on)) { sin.total += mv.m; sin.n++; if (mv.c) sin.por[mv.c] = (sin.por[mv.c] || 0) + mv.m; continue; }
    const p = P.find(x => esDe(x, mv));
    if (p) { per.get(normRut(p.rut)).movs.push(limpio); continue; }
    if (soloRuts) continue;
    const k = normTxt(mv.oc) || normTxt(mv.on);
    if (!otras.has(k)) otras.set(k, { rut: normRut(mv.oc).length >= 7 ? mv.oc : "", org: mv.oc || mv.on, nombre: mv.on || mv.oc, movs: [] });
    otras.get(k).movs.push(limpio);
  }
  for (const c in sin.por) sin.por[c] = Math.round(sin.por[c]);
  return { personas: [...per.values(), ...otras.values()], sinPersona: Math.round(sin.total), sinPersonaN: sin.n, sinPersonaPor: sin.por };
}
/* v170: varias cuentas (110106 fondo por rendir y 110105 fondo fijo), un libro mayor por cuenta; cada movimiento lleva c = cuenta */
/* v243.8: asignaciones a mano de líneas sin organización. Cada una toma una sola línea: misma cuenta y documento, mismo monto
   (debe − haber) y, si trae texto, que la descripción o el detalle lo contengan. La línea queda con el RUT como organización. */
export function validarAsignaciones(b) {
  const L = Array.isArray(b && b.lineas) ? b.lineas : Array.isArray(b) ? b : [];
  return L.slice(0, 500).map(e => {
    const m = e && e.monto != null && e.monto !== "" ? numero(e.monto) : e && e.haber != null && e.haber !== "" ? -numero(e.haber) : e && e.debe != null && e.debe !== "" ? numero(e.debe) : NaN;
    return { cuenta: String((e && e.cuenta) || "").trim(), doc: normTxt(e && e.doc), m: Math.round(m), texto: normTxt(e && e.texto), rut: String((e && e.rut) || "").trim(), org: String((e && e.org) || "").trim().slice(0, 120) };
  }).filter(e => e.doc && isFinite(e.m) && e.m !== 0 && (normRut(e.rut).length >= 7 || normTxt(e.org))); /* v243.9: rut u org */
}
export function asignar(movs, lista) {
  let n = 0; const usadas = new Set();
  for (const mv of movs || []) {
    if (normTxt(mv.oc) || normTxt(mv.on)) continue;
    const doc = normTxt((mv.x && mv.x.doc) || mv.ref || ""), todo = normTxt([mv.d, mv.x && mv.x.ds, mv.x && mv.x.dt].join(" "));
    const i = lista.findIndex((e, j) => !usadas.has(j) && (!e.cuenta || !mv.c || e.cuenta === mv.c) && (doc === e.doc || doc.startsWith(e.doc) && !/^\d/.test(doc.slice(e.doc.length))) && Math.round(mv.m) === e.m && (!e.texto || todo.includes(e.texto)));
    if (i < 0) continue;
    /* v243.9: toma la organización de otra línea de la misma persona (mismo nombre en Finnegans o mismo RUT), para quedar junto a
       sus pagos también si no está en la lista de colaboradores; si no hay otra, usa el RUT y el nombre de la lista */
    const e = lista[i], org = normTxt(e.org), rut = normRut(e.rut).length >= 7 ? normRut(e.rut) : "";
    const her = (movs || []).find(x => x !== mv && x.de !== "asignada" && (normTxt(x.oc) || normTxt(x.on)) && ((org && normTxt(x.on) === org) || (rut && normRut(x.oc) === rut)));
    usadas.add(i); mv.oc = her ? her.oc : e.rut; mv.on = her ? her.on : e.org; mv.de = "asignada"; n++;
  }
  return n;
}
let ASIG = null, ASIG_T = 0;
async function asignacionesFondo(env) {
  if (!odListo(env)) return [];
  if (ASIG && Date.now() - ASIG_T < 300000) return ASIG;
  try {
    const c = odConfig(env), r = await graphApp(env, `/drives/${encodeURIComponent(c.drive)}/items/${c.raiz}:/_config/Fondo_asignaciones.json:/content`);
    if (r.status === 404) { ASIG = []; ASIG_T = Date.now(); return ASIG; }
    if (!r.ok) return ASIG || [];
    ASIG = validarAsignaciones(await r.json()); ASIG_T = Date.now(); return ASIG;
  } catch (e) { return ASIG || []; }
}
export const cuentasFondo = env => [...new Set(String(env.FONDO_CUENTAS || "110106,110105").split(/[\s,;]+/).map(x => x.trim()).filter(x => /^\d{3,12}$/.test(x)))].slice(0, 4);
async function mayorFondo(env, ctx, reporte, forzar) {
  const cuentas = cuentasFondo(env).length ? cuentasFondo(env) : ["110106"], cuenta = cuentas[0], desde = (env.FONDO_DESDE || "2023-01-01").trim();
  const hoy = new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);
  const clave = new Request(`https://cache.puduhue-terreno/fondo-mayor?c=${encodeURIComponent(cuentas.join(","))}&d=${desde}&h=${hoy}`);
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const asig = await asignacionesFondo(env); /* v243.8 */
  if (cache && !forzar) { const r = await cache.match(clave); if (r) { const y = await r.json(); y.asignadas = asignar(y.movs, asig); return y; } }
  /* v204: las cuentas se consultan a la vez (antes una después de otra: el doble de espera) */
  const rs = await Promise.all(cuentas.map(async c => {
    const p = new URLSearchParams(env.FINN_PARAMS_FONDO || "");
    p.set("PARAMWEBREPORT_FechaDesde", desde); p.set("PARAMWEBREPORT_FechaHasta", hoy); p.set("PARAMWEBREPORT_cuenta", c);
    const r = movimientos(await reporte(env, "libroMayor", p), c);
    r.movs.forEach(m => { m.c = c; }); return r;
  }));
  const x = { hora: new Date().toISOString(), desde, cuenta, cuentas, movs: rs.flatMap(r => r.movs), columnas: rs[0].columnas, filas: rs.reduce((s, r) => s + r.filas, 0), claves: rs[0].claves };
  if (cache) ctx.waitUntil(cache.put(clave, new Response(JSON.stringify(x), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=300" } })));
  x.asignadas = asignar(x.movs, asig); /* v243.8: después de guardar en la caché (la caché queda como viene de Finnegans) */
  return forzar ? { ...x, crudo: rs.flatMap(r => r.crudo.slice(0, 3)) } : x;
}
/* v243.7: libro mayor de la cuenta por pagar de los fondos pedidos en la app (210205): la nómina la paga con una orden de pago
   (debe 210205, haber banco). Se guarda 5 minutos, como el del fondo. */
export const cuentaPorPagar = env => { const c = String(env.FONDO_CXP || "210205").trim(); return /^\d{3,12}$/.test(c) ? c : "210205"; };
async function mayorPorPagar(env, ctx, reporte, forzar) {
  const c = cuentaPorPagar(env), desde = (env.FONDO_DESDE || "2023-01-01").trim(), hoy = new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);
  const clave = new Request(`https://cache.puduhue-terreno/fondo-cxp?c=${c}&d=${desde}&h=${hoy}`);
  const cache = typeof caches !== "undefined" ? caches.default : null;
  if (cache && !forzar) { const r = await cache.match(clave); if (r) return await r.json(); }
  const p = new URLSearchParams(env.FINN_PARAMS_FONDO || "");
  p.set("PARAMWEBREPORT_FechaDesde", desde); p.set("PARAMWEBREPORT_FechaHasta", hoy); p.set("PARAMWEBREPORT_cuenta", c);
  const r = movimientos(await reporte(env, "libroMayor", p), c); r.movs.forEach(m => { m.c = c; });
  const x = { hora: new Date().toISOString(), cuenta: c, movs: r.movs };
  if (cache) ctx.waitUntil(cache.put(clave, new Response(JSON.stringify(x), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=300" } })));
  return x;
}
/* ---------- v186: aviso cuando llega el pago del reembolso ----------
   Modelo con reembolso: la rendición contabilizada deja el saldo de la persona a su favor y Contabilidad lo paga con una orden de
   pago. El servidor mira el libro mayor cada hora (días hábiles, de 8 a 20 h) y avisa los pagos nuevos. */
export const PAGOS_DIAS = 60, PAGOS_DESDE_H = 8, PAGOS_HASTA_H = 20;
const MESES_P = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const pesos = n => "$" + String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const fechaTxt = f => { const m = String(f || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${+m[3]} de ${MESES_P[+m[2] - 1]}` : ""; };
/* pagos de los últimos días que cubren un saldo a favor: por persona y cuenta, en orden de fecha (en una misma fecha, primero lo que
   descuenta). Cada uno: rut, k (clave para no avisarlo dos veces), m (lo que cubre del saldo a favor), f, ref y queda (lo que sigue
   a favor de la persona en esa cuenta después de todos los movimientos). */
/* v243.11: el asiento de un fondo pedido en la app (debe 110106, glosa «FONDO POR RENDIR», asiento genérico) no es un pago del reembolso */
export const esAsientoFondo = mv => !!mv && mv.m > 0 && /^FONDOPORRENDIR/.test(normTxt((mv.x && mv.x.ds) || mv.d || "")) && !/PAGO/.test(normTxt([(mv.x && mv.x.td) || "", (mv.x && mv.x.doc) || "", mv.ref || ""].join(" ")));
export function pagosRecientes(personas, hoy, dias = PAGOS_DIAS) {
  const desde = new Date(Date.parse(hoy + "T12:00:00Z") - dias * 864e5).toISOString().slice(0, 10), out = [];
  for (const p of personas || []) {
    const rut = normRut(p.rut); if (!rut) continue;
    const porCta = {}; for (const mv of p.movs || []) if (mv && mv.f) (porCta[mv.c || ""] = porCta[mv.c || ""] || []).push(mv);
    for (const [c, L] of Object.entries(porCta)) {
      L.sort((a, b) => String(a.f).localeCompare(String(b.f)) || (a.m < 0 ? 0 : 1) - (b.m < 0 ? 0 : 1));
      let run = 0; const mios = [];
      for (const mv of L) {
        const debe = Math.max(0, -run); run += mv.m || 0;
        if (mv.m > 0 && mv.t === "entrega" && !esAsientoFondo(mv) && debe > 0.5 && String(mv.f) >= desde) mios.push({ rut, k: [rut, c, mv.f, mv.ref || "", mv.m].join("|"), m: Math.round(Math.min(mv.m, debe)), f: String(mv.f).slice(0, 10), ref: mv.ref || "", c });
      }
      const queda = Math.round(Math.max(0, -run)); for (const e of mios) { e.queda = queda; out.push(e); }
    }
  }
  return out;
}
/* texto de la notificación para una persona (uno o varios pagos nuevos) */
export function textoPago(L) {
  const tot = L.reduce((s, e) => s + e.m, 0), ult = L.slice().sort((a, b) => String(a.f).localeCompare(String(b.f))).pop(), queda = Math.max(...L.map(e => e.queda || 0));
  /* v188: el servidor ve la orden de pago en el libro mayor, no la transferencia del banco: el texto no dice «te pagaron» */
  const doc = [ult.ref, fechaTxt(ult.f) ? "del " + fechaTxt(ult.f) : ""].filter(Boolean).join(" ");
  const fin = " La transferencia puede tardar unos días." + (queda > 0.5 ? ` Quedan ${pesos(queda)} por pagar.` : "");
  if (L.length === 1) return { titulo: `Pago de tu reembolso registrado: ${pesos(tot)}`, texto: `Contabilidad registró el pago${doc ? " (" + doc + ")" : ""}.${fin}` };
  return { titulo: `Pagos de tus reembolsos registrados: ${pesos(tot)}`, texto: `Contabilidad registró ${L.length} pagos${doc ? "; el último, " + doc : ""}.${fin}` };
}
/* lo llama la tarea programada de cada hora: lee el libro mayor y le pasa los pagos al almacenamiento, que avisa los nuevos */
export async function avisosDePago(env, ctx, obj, reporte, sujeto, cuando, forzar) {
  const s = santiago(new Date(cuando || Date.now()));
  if (!forzar && (s.dow > 5 || s.hora < PAGOS_DESDE_H || s.hora > PAGOS_HASTA_H)) return { omitido: "fuera de horario" };
  const padron = obj && await obj.leerPadron(); if (!padron || !(padron.personas || []).length) return { omitido: "sin lista de colaboradores" };
  const M = await mayorFondo(env, ctx, reporte, false), g = agrupar(M.movs, padron, null);
  const correos = {}; for (const p of padron.personas) if ((p.correos || []).length) correos[normRut(p.rut)] = p.correos;
  return obj.avisarPagos(pagosRecientes(g.personas.filter(p => correos[normRut(p.rut)]), s.fecha), correos, padron.mostrar === true, sujeto, s.fecha);
}
/* rutas /fondo… */
/* v134: ¿es de Contabilidad (o el administrador)? Lista fija o la que publica Contabilidad junto con el padrón del fondo */
export async function esContabSrv(obj, correo, admin, env) {
  if (admin || contabDef(env).includes(correo)) return true;
  try { const p = obj && await obj.leerPadron(); return !!(p && (p.contab || []).includes(correo)); } catch (e) { return false; }
}
export async function rutasFondo(req, env, ctx, url, correo, json, admin, obj, reporte) {
  if (url.pathname !== "/fondo" && !url.pathname.startsWith("/fondo/")) return null;
  const dominio = "@" + (env.DOMINIO || "puduhue.cl").toLowerCase();
  const padron = (obj && await obj.leerPadron()) || { personas: [], contab: [] };
  const esContab = admin || contabDef(env).includes(correo) || (padron.contab || []).includes(correo);
  if (url.pathname === "/fondo/padron") {
    if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
    if (!esContab) return json({ error: "Solo Contabilidad o el administrador publican la lista de colaboradores." }, 403);
    if (!obj) return json({ error: "Falta el almacenamiento del servidor." }, 500);
    let b; try { b = await req.json() } catch (e) { return json({ error: "Cuerpo inválido." }, 400) }
    const v = validarPadron(b, dominio);
    if (v.personas.length < 3) return json({ error: "La lista de colaboradores viene casi vacía; no se reemplazó." }, 400);
    await obj.guardarPadron({ ...v, hora: new Date().toISOString(), por: correo });
    return json({ ok: true, personas: v.personas.length });
  }
  if (url.pathname === "/fondo/pagos") { /* v186: diagnóstico del aviso de pagos (Contabilidad o el administrador) */
    if (!esContab) return json({ error: "Solo Contabilidad ve el estado de los avisos de pago." }, 403);
    const M = await mayorFondo(env, ctx, reporte, false), g = agrupar(M.movs, padron, null), nom = {}; for (const p of padron.personas) nom[normRut(p.rut)] = p.nombre;
    const con = new Set(padron.personas.filter(p => (p.correos || []).length).map(p => normRut(p.rut)));
    const rec = pagosRecientes(g.personas.filter(p => con.has(normRut(p.rut))), santiago().fecha);
    return json({ ok: true, activo: padron.mostrar === true, mostrar: padron.mostrar == null ? null : padron.mostrar, estado: obj && obj.estadoPagos ? await obj.estadoPagos() : null, dias: PAGOS_DIAS,
      recientes: rec.map(e => ({ nombre: nom[e.rut] || "", f: e.f, ref: e.ref, cuenta: e.c, m: e.m, queda: e.queda })) });
  }
  if (url.pathname === "/fondo/porpagar") { /* v243.7: pagos de los fondos pedidos en la app (Contabilidad o el administrador) */
    if (!esContab) return json({ error: "Solo Contabilidad ve los pagos de los fondos." }, 403);
    const M = await mayorPorPagar(env, ctx, reporte, url.searchParams.get("forzar") === "1"), g = agrupar(M.movs, padron, null);
    return json({ ok: true, hora: M.hora, cuenta: M.cuenta, personas: g.personas.map(p => ({ rut: p.rut, nombre: p.nombre, pagos: p.movs.filter(m => m.m > 0 && m.t !== "ajuste").map(m => ({ f: m.f, m: m.m, ref: m.ref || "", d: m.d || "" })) })).filter(p => p.pagos.length) });
  }
  if (url.pathname !== "/fondo") return json({ error: "Ruta no encontrada." }, 404);
  const todos = url.searchParams.get("todos") === "1", diag = url.searchParams.get("diag") === "1";
  if ((todos || diag) && !esContab) return json({ error: "Solo Contabilidad ve los fondos de todas las personas." }, 403);
  const mios = new Set(padron.personas.filter(p => p.correos.includes(correo)).map(p => normRut(p.rut)));
  if (!todos && !diag && !mios.size) return json({ ok: true, hora: new Date().toISOString(), personas: [], sinPadron: !padron.personas.length, aviso: padron.personas.length ? "Tu correo no está en la lista de colaboradores." : "Contabilidad todavía no publica la lista de colaboradores." });
  const M = await mayorFondo(env, ctx, reporte, diag || url.searchParams.get("forzar") === "1" && esContab);
  if (diag) {
    const est = {}; for (const mv of M.movs) { const k = (mv.de || "sin") + "|" + mv.t; const e = est[k] = est[k] || { n: 0, debe: 0, haber: 0 }; e.n++; if (mv.m > 0) e.debe += mv.m; else e.haber -= mv.m; }
    const g = agrupar(M.movs, padron, null);
    const porCuenta = {}; for (const mv of M.movs) porCuenta[mv.c || M.cuenta] = (porCuenta[mv.c || M.cuenta] || 0) + mv.m;
    return json({ ok: true, hora: M.hora, desde: M.desde, cuenta: M.cuenta, cuentas: M.cuentas, saldoPorCuenta: porCuenta, filas: M.filas, claves: M.claves, columnas: M.columnas, crudo: M.crudo || [], movimientos: M.movs.length, muestra: M.movs.slice(0, 8), estadistica: est,
      saldoTotal: M.movs.reduce((s, x) => s + x.m, 0), sinPersona: g.sinPersona, sinPersonaN: g.sinPersonaN, asignadas: M.asignadas || 0,
      porOrganizacion: g.personas.map(p => ({ n: p.nombre, s: p.movs.reduce((s, x) => s + x.m, 0), k: p.movs.length })).sort((a, b) => b.s - a.s),
      padron: { personas: padron.personas.length, hora: padron.hora || null } });
  }
  const g = agrupar(M.movs, padron, todos ? null : mios);
  return json({ ok: true, hora: M.hora, desde: M.desde, cuenta: M.cuenta, cuentas: M.cuentas, personas: g.personas, ...(todos ? { sinPersona: g.sinPersona, sinPersonaN: g.sinPersonaN, sinPersonaPor: g.sinPersonaPor } : {}) });
}

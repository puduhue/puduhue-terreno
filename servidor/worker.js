/*
  Puduhue Terreno · servidor pequeño (Cloudflare Worker)
  ------------------------------------------------------
  Qué hace: recibe pedidos desde la app, verifica que quien pide tenga sesión Microsoft de
  Puduhue, pide la clave (token) a Finnegans con las credenciales guardadas aquí y consulta
  el reporte. Las credenciales nunca viajan al teléfono.

  Publicación: este archivo vive en el repositorio actas-vivienda (carpeta servidor) y se publica solo en Cloudflare
  con GitHub Actions al subir cambios. Las variables y claves de abajo se quedan en Cloudflare (no están en el código).

  Variables en Cloudflare (Settings → Variables and Secrets, entorno Production):
    FINN_CLIENT_ID      (Secret)  client_id de Finnegans
    FINN_CLIENT_SECRET  (Secret)  client_secret de Finnegans
    FINN_REPORTE_STOCK  (texto)   nombre del reporte de stock: resumenStockPorDeposito
    FINN_PARAMS_STOCK   (texto)   opcional. Parámetros fijos del reporte de stock; si no se define se usan los de abajo
    FINN_REPORTES       (texto)   otros reportes que la app puede consultar, separados por coma (ej.: HACREPORTELECHE)
    CORREOS_ACTUALIZAR  (texto)   correos autorizados a usar /reporte (pantalla de prueba de Finnegans) y a cambiar
                                  parámetros del stock, separados por coma (el correo del administrador). Si queda vacía, nadie
                                  (desde la app v132; antes, todos).
                                  El stock (/stock) lo puede traer cualquier cuenta de Puduhue (desde la app v61).
                                  Desde la v174, /stock?ceros=1 trae también los productos en 0 y &deposito=…&nombre=… solo una bodega.
    ANTHROPIC_API_KEY   (Secret)  clave de la API de Claude, para leer boletas (módulo Rendiciones)
    MODELO_LECTURA      (texto)   opcional. Modelo de la primera lectura. Por defecto claude-haiku-5-5 (desde la v98)
    MODELO_REVISION     (texto)   opcional. Modelo que revisa las lecturas dudosas. Por defecto claude-sonnet-5-5; "no" la desactiva
                                  (ANTHROPIC_MODEL ya no se usa: se puede borrar)
    ORIGEN_APP          (texto)   opcional. Direcciones adicionales desde donde se puede usar el servidor, separadas por coma.
                                  Siempre se aceptan https://puduhue.github.io (app en la organización Puduhue, desde la v85)
                                  y https://benjaminbarrientoscardenas-glitch.github.io (dirección anterior, durante la mudanza).
    DOMINIO             (texto)   opcional. Por defecto puduhue.cl
    CORREOS_CONTAB      (texto)   desde la v138: correos de Contabilidad, separados por coma (antes estaban en el código). Sin
                                  ella, Contabilidad depende de la lista que publica junto con el padrón del fondo.
    TENANT_ID           (texto)   opcional (v134). Organización de Microsoft de Puduhue; por defecto la de TENANT_PUDUHUE
    CLIENT_ID           (texto)   opcional (v134). Aplicaciones de Entra aceptadas, separadas por coma; por defecto la de la app
    LIMITE_BOLETAS      (texto)   opcional (v134). Lecturas de boletas por persona al día; por defecto 150
    LIMITE_NOTIFICACIONES (texto) opcional (v134). Notificaciones que envía cada persona al día; por defecto 40
  Notificaciones (v83): no requieren variables. Los equipos registrados y las claves de envío se guardan en el
  Durable Object AVISOS (ver push.js y wrangler.toml); se crea solo al publicar.
  Firma por link (v154): ver firma.js. Usa el mismo Durable Object AVISOS; no requiere variables.
  Contabilizar en FinnegansGO (v163): POST /finnegans/asiento, solo Contabilidad y el administrador; ver contabilizar.js.
    Desde la v182, POST /finnegans/adjunto adjunta al asiento el Resumen PDF y cada documento (API uploadFileCustom).
  (v183.1 a v190: hubo una consulta temporal «ocPrueba» para saber qué «clase» pide uploadFileCustom con una orden de compra;
    respuesta: OperacionVO. Se quitó en la v190.1.)
    FINN_EMPRESA      (texto)   opcional. Empresa de Finnegans de los asientos; por defecto 2 (CAPAC SPA, como el Excel)
    FINN_PARAMS_COTIZACION (texto) opcional (v163.3). Parámetros del reporte MONEDACOTIZACION (ej.: PARAMWEBREPORT_Moneda=DOLARES)
  Fondo por rendir (v94): ver fondo.js. Usa el reporte libroMayor directo (no hace falta agregarlo a FINN_REPORTES).
  Recordatorios (v84): una tarea programada cada hora (wrangler.toml, [triggers]); a las 9:00 de Santiago en
  días hábiles revisa la agenda de pendientes que deja la app y avisa (ver recordatorios.js).
  Aviso del pago del reembolso (v186): la misma tarea, de lunes a viernes entre las 8 y las 20 h, lee el libro mayor de los fondos
  y avisa a cada persona cuando aparece el pago de un saldo a su favor (ver fondo.js, avisosDePago).
  OneDrive con la credencial propia del servidor (v193.1): ver onedrive.js (secreto OD_CLAVE_PRIVADA; ruta /od/prueba, solo el
    administrador). Es la etapa 1 del plan para que solo el servidor escriba en Rendiciones.
  Rendiciones guarda por el servidor (v194): ver rendod.js. POST /od/rend (cualquier cuenta, con reglas por rol), GET /od/avisos
    (administrador). OD_MODO (texto) «aviso» (por defecto: anota y deja pasar) o «bloquear»; OD_REND = "no" lo apaga.
    Desde la v195, también los archivos: /od/subida (sesión de carga), /od/maestros, /od/celdas y /od/borrar (rendod.js).
    Desde la v195.1, cada aviso se notifica al administrador (CORREOS_ACTUALIZAR), como máximo una vez cada 30 minutos.
  Rendiciones LEE por el servidor (v196): ver rendlee.js. /od/rend/bajar, /od/rend/leer, /od/maestros/leer, /od/permisos/leer,
    /od/archivo; cada persona ve solo lo suyo. OD_LEE = "no" lo apaga.
  Sincronización por cursor (v197): /od/rend/cambios (registro de cambios numerado en el Durable Object), /sync/medida (los
    teléfonos mandan cuánto tardó) y /od/medidas (resumen, administrador).
  Los demás módulos guardan por el servidor (v212, primero Stock y Control de bodega; v213, Check list; v214, Actas y
    «Permisos por persona», /od/permisos; v215, también leen: /od/mod/bajar, /od/mod/leer, /od/mod/jsonleer, /od/mod/info y
    /od/mod/archivo; v216: /od/mod/meta y /od/mod/mover; OD_MODS_LEE = "no" apaga la lectura): ver odmod.js.
  v217: la app manda su versión (?av=) y /salud dice cuántas personas usan cada una en los últimos 7 días (versiones7). /od/reg, /od/mod/subida,
    /od/mod/json y /od/mod/borrar, con «Permisos por persona» y OD_MODO; OD_MODS = "no" lo apaga.
  (También acepta los nombres anteriores FINN_API_KEY y FINN_SECRET_KEY.)
*/
import { rutasPush, Avisos, sujetoDe, objetoAvisos } from "./push.js";
import { rutasFondo, esContabSrv, contabDef, avisosDePago } from "./fondo.js";
import { santiago } from "./recordatorios.js";
import { rutaKm, buscarLugar } from "./ruta.js"; /* v236: kilometraje en vehículo propio */
import { leerBoleta, convertirMoneda, sugerirGasto, MODELO_LECTURA, MODELO_REVISION, REGLAS_LECTURA, revisarClaveClaude } from "./boleta.js";
import { rutasFirmaPublica, rutasFirma, FL_LIMITE } from "./firma.js"; /* v154: firma por link */
import { contabilizarAsiento, adjuntarArchivo } from "./contabilizar.js"; /* v163: contabilizar una rendición en FinnegansGO */
import { rutasOneDrive, odListo } from "./onedrive.js";
import { rutaRend, rutasArchivos, odRendActivo, odModo } from "./rendod.js";
import { rutasModulos, odModsActivo, odModsLeeActivo } from "./odmod.js"; /* v212: Stock y Control de bodega guardan por el servidor */
import { rutaAvisoOrdena, rutasAvisosOrdena, informeGeneradores } from "./ordena.js"; /* v243: avisos de «No cumple» del check list de ordeña */
import { rutasLectura, odLeeActivo, devolverDuplicadas, ioOneDrive } from "./rendlee.js"; /* v196: Rendiciones lee por el servidor */ /* v194: Rendiciones guarda por el servidor, con reglas */ /* v193.1: OneDrive con la credencial propia del servidor (certificado) */
export { Avisos };
/* v134 (A-08): la sesión debe ser de la organización de Puduhue en Microsoft y de la aplicación de Entra de la app (los dos datos
   son públicos: están en la app). Graph ya revisa la firma y el vencimiento del token; aquí se leen sus datos. */
const TENANT_PUDUHUE = "8812d491-c151-4cf4-ad03-7671f57a4a23", APP_ENTRA = "7dbe6da2-d0de-49f1-a4a5-76fe822ce9d0";
export function datosToken(auth) {
  try { const p = String(auth || "").replace(/^Bearer\s+/i, "").split(".")[1]; if (!p) return null;
    const b = atob(p.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((p.length + 3) % 4));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0)))); } catch (e) { return null; }
}
export function tokenDePuduhue(auth, env) {
  const t = datosToken(auth); if (!t) return false;
  const tenant = String(env.TENANT_ID || TENANT_PUDUHUE).trim().toLowerCase();
  const apps = String(env.CLIENT_ID || APP_ENTRA).split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  return String(t.tid || "").toLowerCase() === tenant && apps.includes(String(t.appid || t.azp || "").toLowerCase());
}
/* v141 (M-26): token propio de la app para el servidor (ámbito «Acceso» de api://<id de la app>). Se revisa aquí, sin llamar a Graph:
   firma RS256 con las llaves públicas de Microsoft, audiencia, emisor, organización, aplicación, ámbito y vigencia. */
export const ALCANCE_API = "Acceso";
const b64uBytes = s => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(s).length + 3) % 4)), c => c.charCodeAt(0));
let LLAVES = { t: 0, tenant: "", k: {} };
async function llavesMicrosoft(tenant, forzar) {
  if (!forzar && LLAVES.tenant === tenant && Date.now() - LLAVES.t < 864e5 && Object.keys(LLAVES.k).length) return LLAVES.k;
  const r = await fetch(`https://login.microsoftonline.com/${tenant}/discovery/v2.0/keys`);
  if (!r.ok) throw new Error("llaves de Microsoft: " + r.status);
  const j = await r.json(), k = {};
  for (const x of (j && j.keys) || []) if (x && x.kid && x.kty === "RSA" && x.n && x.e) k[x.kid] = x;
  LLAVES = { t: Date.now(), tenant, k }; return k;
}
export const audienciasApi = env => { const a = String(env.CLIENT_ID || APP_ENTRA).split(",")[0].trim().toLowerCase(); return ["api://" + a, a]; };
export const esTokenApi = (auth, env) => { const t = datosToken(auth); return !!t && audienciasApi(env).includes(String(t.aud || "").toLowerCase()); };
/* devuelve { correo, nombre } si el token es válido; null si no (y lanza un error solo si no se pudo consultar a Microsoft) */
export async function verificarTokenApi(auth, env, ahora = Date.now()) {
  const tok = String(auth || "").replace(/^Bearer\s+/i, ""), [h, p, f] = tok.split(".");
  if (!h || !p || !f) return null;
  let cab, t; try { cab = JSON.parse(new TextDecoder().decode(b64uBytes(h))); t = JSON.parse(new TextDecoder().decode(b64uBytes(p))); } catch (e) { return null; }
  const tenant = String(env.TENANT_ID || TENANT_PUDUHUE).trim().toLowerCase();
  const apps = String(env.CLIENT_ID || APP_ENTRA).split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  if (!cab || cab.alg !== "RS256" || !cab.kid) return null;
  if (!audienciasApi(env).includes(String(t.aud || "").toLowerCase())) return null;
  if (![`https://sts.windows.net/${tenant}/`, `https://login.microsoftonline.com/${tenant}/v2.0`].includes(String(t.iss || "").toLowerCase())) return null;
  if (String(t.tid || "").toLowerCase() !== tenant || !apps.includes(String(t.appid || t.azp || "").toLowerCase())) return null;
  if (!String(t.scp || "").split(" ").includes(ALCANCE_API)) return null;
  const margen = 300e3;
  if (!(+t.exp * 1000 + margen > ahora) || (t.nbf && +t.nbf * 1000 - margen > ahora)) return null;
  let k = (await llavesMicrosoft(tenant))[cab.kid];
  if (!k) k = (await llavesMicrosoft(tenant, true))[cab.kid];
  if (!k) return null;
  const llave = await crypto.subtle.importKey("jwk", { kty: "RSA", n: k.n, e: k.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", llave, b64uBytes(f), new TextEncoder().encode(h + "." + p)))) return null;
  const correo = String(t.preferred_username || t.upn || t.email || t.unique_name || "").toLowerCase();
  return correo ? { correo, nombre: String(t.name || "") } : null;
}
const FINN = "https://api.finneg.com/api";
const VERSION_SERVIDOR = "v243.18"; /* v243.18: la devolución automática dice si el otro documento está en una rendición sin enviar */ // /* v243.17: la lista de puntos del Check list la lee quien ve cualquiera de los check list */ // /* v243.16: la jefatura ve el documento que choca con el de su colaborador, mientras espera su aprobación */ // /* v243.15: /od/rend/dupver (quien rinde ve el documento que choca con el suyo; la v243.14 no se publicó) */ // /* v243.13: el informe de generadores encuentra los controles (en el archivo del mes van por «fecha_turno») */ // /* v243.12: avisos de Ordeña que se pueden revisar e informe de generadores de los viernes */ // /* v243.11: fondos: notificaciones, recordatorios, pagos sin reversas y retirar la solicitud */ // /* v243.10: fondo, si las dos organizaciones de la línea difieren manda «Organización» */ // /* v243.9: asignaciones del fondo por nombre de Finnegans (org) o RUT, junto a las otras líneas de la persona */ // /* v243.8: líneas del fondo sin persona asignadas a mano (_config/Fondo_asignaciones.json) */ /* v243.7: /fondo/porpagar, pagos de los fondos pedidos en la app (cuenta 210205) */ // /* v243.6: el aviso de ordeña nombra A16 y B10 (inicio y cierre de la prueba del generador) */ /* v243.5: el aviso de ordeña nombra A16 (ordeña con el generador) */ /* v243.4: la copia de Rendiciones no queda a medias (rlAplicar en orden; conciliar repara lo que quedó así) */ /* v243.3: posibles duplicados con otra hora impresa ya no se avisan (también entre personas) */ /* v243.2: lista inicial de avisos de ordeña en _config/Ordena_avisos.json */ /* v243.1: /ord/aviso llega al servidor de Lechería por el enlace directo (services) */ /* v243: avisos de «No cumple» del check list de ordeña (/ord/aviso, /ord/avisos) */ /* v242: permisos del Check list por tipo (visitas a predios, bodegas y camionetas) */ /* v241: fechas con el año primero (2026-12-2) en la lectura de boletas */ /* v240: de a 15 registros por pedido (los subpedidos de Cloudflare: Opera GX no terminaba de bajar) */ /* v239: quien rinde puede eliminar su rendición en borrador o devuelta */ /* v238: la jefatura puede marcar «no es duplicado» (noDup2) */ /* v237: nombres de lugares más claros (región completa, tipo, sin repetidos, solo el sur) */ /* v236: /ruta y /lugar (kilometraje en vehículo propio, OpenRouteService) */ /* v235: /od/rend/comparar (fotos de posibles duplicados) y aviso de documentos quitados */ /* v234: lectura del N° y la hora de los tickets de peaje */ /* v233: textos cortos de la devolución automática */ /* v232: /od/rend/dups (duplicados con las rendiciones de todas las personas) */ /* v229: aviso de privacidad en la página de firma por link */ /* v227.1: /od/archivo solo entrega archivos de Rendiciones */ /* v227: recordatorios hasta el plazo de envío */ /* v226: avisos de lecturas negadas sin notificación; título general */ /* v215.1: OD_MODO = "bloquear" en wrangler.toml */
/* v204: tiempo máximo de espera con Finnegans (antes no había: si Finnegans no respondía, la app quedaba esperando para siempre) */
const finnEspera = (env, ms) => AbortSignal.timeout(+env.FINN_ESPERA_MS > 0 ? +env.FINN_ESPERA_MS : ms);
const finnTarde = e => e && (e.name === "TimeoutError" || e.name === "AbortError") ? { status: 504, error: "Finnegans está tardando en responder. Intenta de nuevo en unos minutos." } : e;
/* v142: revisión diaria de la clave de Claude: en el primer cron desde las 8:00 de Chile (o enseguida si nunca se ha revisado) */
export async function revisionClaude(env, cuando) {
  const s = santiago(new Date(cuando || Date.now())), o = objetoAvisos(env), prev = await o.leerClaude();
  if (prev && (prev.fecha === s.fecha || s.hora < 8)) return null;
  const admins = String(env.CORREOS_ACTUALIZAR || "").toLowerCase().split(",").map(x => x.trim()).filter(Boolean);
  return o.registrarClaude(await revisarClaveClaude(env), admins, sujetoDe(env), s.fecha);
} /* se publica sola desde GitHub (carpeta servidor del repositorio actas-vivienda) */

/* ---- Lectura de boletas con Claude: ver boleta.js (desde la v98, con revisión y timbre del SII) ---- */
const PARAMS_STOCK = "PARAMWEBREPORT_Empresa=2&PARAMWEBREPORT_tipoStock=0&PARAMWEBREPORT_soloStockNoCero=true&PARAMWEBREPORT_soloStockDebajoPtoReposicion=false&PARAMWEBREPORT_soloDepositos=0&PARAMWEBREPORT_TipoPrecio=0&PARAMWEBREPORT_AgruparPor=1";
const hoyChile = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);

async function tokenFinnegans(env) {
  const id = env.FINN_CLIENT_ID || env.FINN_API_KEY, sec = env.FINN_CLIENT_SECRET || env.FINN_SECRET_KEY;
  if (!id || !sec) throw { status: 500, error: "Faltan las credenciales de Finnegans en el servidor." };
  const u = `${FINN}/oauth/token?grant_type=client_credentials&client_id=${encodeURIComponent(id)}&client_secret=${encodeURIComponent(sec)}`;
  let r, t; try { r = await fetch(u, { signal: AbortSignal.timeout(20000) }); t = (await r.text()).trim(); } catch (e) { throw finnTarde(e); } /* v204 */
  if (!r.ok) throw { status: 502, error: "Finnegans rechazó las credenciales.", detalle: t.slice(0, 300) };
  let tok = t; try { const j = JSON.parse(t); tok = typeof j === "string" ? j : (j.access_token || j.token || ""); } catch (e) {}
  tok = String(tok).replace(/"/g, "").trim();
  if (!tok) throw { status: 502, error: "Finnegans no devolvió una clave." };
  return tok;
}

/* v174: /stock con los productos en 0 (ceros=1), de una sola bodega (deposito=<DEPOSITOID>&nombre=<DEPOSITO>) y compacto (compacto=1,
   solo las columnas que usa la app). Sin esos parámetros, igual que antes (teléfonos con versiones anteriores). */
const SK_CAMPOS = ["PRODUCTOID","PRODUCTO","PRODUCTOCODIGO","DEPOSITOID","DEPOSITO","CANTIDAD1","UNIDAD1","CANTIDAD2","UNIDAD2","PRECIOUNIDADSTOCK1","IMPORTE","MONEDA","FAMILIA","SUBFAMILIA","RUBRO","PUNTOREPOSICION","STOCKMINIMO","STOCKDISPONIBLE","STOCKRESERVADO","PARTIDA","PARTIDA_VTO","LUGAR","ORGANIZACION"];
export async function stockSrv(env, url, autorizado, rep) {
  const nombre = env.FINN_REPORTE_STOCK, q = url.searchParams, t0 = Date.now();
  const p = new URLSearchParams(env.FINN_PARAMS_STOCK || PARAMS_STOCK);
  if (!p.get("PARAMWEBREPORT_fecha")) p.set("PARAMWEBREPORT_fecha", hoyChile());
  if (autorizado) for (const [k, v] of q) if (k.startsWith("PARAMWEBREPORT_")) p.set(k, v); // los demás usan siempre los parámetros fijos
  const ceros = q.get("ceros") === "1";
  if (ceros) p.set("PARAMWEBREPORT_soloStockNoCero", "false");
  const filasDe = d => Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []);
  const depId = String(q.get("deposito") || "").trim().slice(0, 80), depNom = String(q.get("nombre") || "").trim().slice(0, 160);
  let datos, filtro = null;
  if (depId || depNom) {
    const esDe = o => (depId && String(o.DEPOSITOID ?? "").trim() === depId) || (depNom && String(o.DEPOSITO ?? "").trim() === depNom);
    let L = [];
    if (depId) { const p1 = new URLSearchParams(p); p1.set("PARAMWEBREPORT_deposito", depId); try { L = filasDe(await rep(env, nombre, p1)); } catch (e) { L = []; } }
    if (L.length && L.every(esDe)) filtro = "finnegans";               // Finnegans filtró la bodega
    else if (L.some(esDe)) { L = L.filter(esDe); filtro = "servidor"; } // Finnegans no usó el parámetro: se filtra aquí
    else { L = filasDe(await rep(env, nombre, p)).filter(esDe); filtro = "completo"; } // el parámetro no sirvió: reporte completo y filtro
    datos = L;
  } else datos = await rep(env, nombre, p);
  const r = { ok: true, reporte: nombre, hora: new Date().toISOString(), ceros, deposito: depNom || depId || null, filtro, ms: Date.now() - t0 };
  if (q.get("compacto") === "1") { const L = filasDe(datos); r.campos = SK_CAMPOS; r.filas = L.map(o => SK_CAMPOS.map(c => o[c] == null ? "" : o[c])); }
  else r.datos = datos;
  return r;
}

async function reporte(env, nombre, params) {
  const tok = await tokenFinnegans(env);
  const u = new URL(`${FINN}/reports/${encodeURIComponent(nombre)}`);
  u.searchParams.set("ACCESS_TOKEN", tok);
  for (const [k, v] of params) if (k.startsWith("PARAMWEBREPORT_")) u.searchParams.set(k, v);
  let r, t; try { r = await fetch(u.toString(), { headers: { Accept: "application/json" }, signal: finnEspera(env, 60000) }); t = await r.text(); } catch (e) { throw finnTarde(e); } /* v204 */
  if (!r.ok) throw { status: 502, error: `Finnegans rechazó el reporte ${nombre}.`, estado: r.status, detalle: t.slice(0, 500) };
  try { return JSON.parse(t) } catch (e) { throw { status: 502, error: "El reporte no vino en formato JSON.", detalle: t.slice(0, 500) } }
}

/* ---- Maestros de Finnegans: listado de una entidad (para mantener al día los maestros de Rendiciones) ---- */
const MAESTROS_FINN = ["organizacion", "producto", "proveedor", "cliente"];
async function listarMaestro(env, entidad, desde) {
  const tok = await tokenFinnegans(env);
  const bases = [FINN, "https://api.teamplace.finneg.com/api"];
  const fechas = desde ? [desde] : ["", "01-01-2000", "2000-01-01"]; // sin fecha entrega el maestro completo (probado con organizacion)
  const intentos = [];
  for (const base of bases) for (const f of fechas) {
    const u = new URL(`${base}/${entidad}/list`);
    u.searchParams.set("ACCESS_TOKEN", tok);
    if (f) u.searchParams.set("updatedSince", f);
    let r, t;
    try { r = await fetch(u.toString(), { headers: { Accept: "application/json" } }); t = await r.text(); }
    catch (e) { intentos.push({ base, fecha: f, estado: "sin conexión" }); continue; }
    const i = { base, fecha: f, estado: r.status }; intentos.push(i);
    if (!r.ok) { i.muestra = t.slice(0, 200); continue; }
    try { return { datos: JSON.parse(t), base, fecha: f, intentos }; } catch (e) { i.muestra = t.slice(0, 200); }
  }
  throw { status: 502, error: `Finnegans no entregó el listado de ${entidad}.`, detalle: JSON.stringify(intentos).slice(0, 1500) };
}

const url0 = req => new URL(req.url);
export default {
  async fetch(req, env, ctx) {
    const origenes = ["https://puduhue.github.io", "https://benjaminbarrientoscardenas-glitch.github.io"].concat((env.ORIGEN_APP || "").split(",").map(x => x.trim().replace(/\/+$/, "")).filter(Boolean));
    const pide = req.headers.get("Origin") || "", origen = origenes.includes(pide) ? pide : origenes[0];
    const cors = { "Access-Control-Allow-Origin": origen, Vary: "Origin", "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Access-Control-Allow-Headers": "Authorization,Content-Type", "Access-Control-Max-Age": "86400" };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    /* v136 (A-09): cuántos pedidos llegan todavía desde la dirección antigua (para saber cuándo retirarla) */
    if (pide === "https://benjaminbarrientoscardenas-glitch.github.io" && env.AVISOS && url0(req).pathname !== "/salud") ctx.waitUntil(objetoAvisos(env).contarAntiguo(hoyChile()).catch(() => {}));
    const crudo = (cuerpo, h) => new Response(cuerpo, { status: 200, headers: { ...cors, ...h } }); /* v196: archivos (fotos y PDF) */
    const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" } });
    const url = new URL(req.url);
    if (url.pathname === "/" || url.pathname === "/salud") return json({ ok: true, servicio: "Puduhue Terreno", version: VERSION_SERVIDOR, hora: new Date().toISOString(), credenciales: !!((env.FINN_CLIENT_ID || env.FINN_API_KEY) && (env.FINN_CLIENT_SECRET || env.FINN_SECRET_KEY)), reporteStock: env.FINN_REPORTE_STOCK || null, lecturaBoletas: !!env.ANTHROPIC_API_KEY, oneDriveServidor: odListo(env), rendicionesPorServidor: odRendActivo(env) ? odModo(env) : false, rendicionesLeePorServidor: odLeeActivo(env), modeloLectura: env.MODELO_LECTURA || MODELO_LECTURA, modeloRevision: env.MODELO_REVISION || MODELO_REVISION, notificaciones: !!env.AVISOS, recordatorios: env.AVISOS ? await objetoAvisos(env).estadoRec().catch(() => null) : null, direccionAntigua: env.AVISOS ? await objetoAvisos(env).leerAntiguo().catch(() => null) : null, claveClaude: env.AVISOS ? await objetoAvisos(env).leerClaude().then(c => c && { estado: c.estado, detalle: c.detalle, fecha: c.fecha, alerta: c.alerta }).catch(() => null) : null, sesiones: env.AVISOS ? await objetoAvisos(env).leerSesiones(hoyChile()).catch(() => null) : null, firmaPorLink: !!env.AVISOS, rutasKm: !!env.ORS_CLAVE });
    /* v243: aviso de un «No cumple» de ordeña: lo pide el teléfono de la sala, sin cuenta (la clave de la sala se revisa en Lechería) */
    if (url.pathname === "/ord/aviso") { const r = await rutaAvisoOrdena(req, env, ctx, url, { json, avisos: env.AVISOS ? objetoAvisos(env) : null, sujeto: sujetoDe(env) }); if (r) return r; }
    /* v154: firma por link: la persona que firma abre /f/<link> sin cuenta (el link es la autorización) */
    if (url.pathname.startsWith("/f/")) { const av = env.AVISOS ? objetoAvisos(env) : null;
      const r = await rutasFirmaPublica(req, env, ctx, url, av, av ? (m, t) => av.enviar([m.por], { titulo: "Firma recibida", texto: `${(m.acta && m.acta.nombre) || "La persona"} firmó: ${(m.acta && m.acta.titulo) || "el documento"}.`, url: "./", etiqueta: "fl-" + t.slice(0, 10) }, sujetoDe(env)) : null);
      if (r) return r; }

    // Quién pide: se valida la sesión Microsoft que ya tiene la app (token propio de la app, revisado aquí; desde la v160.1, solo ese)
    const auth = req.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ")) return json({ error: "Falta la sesión de Microsoft." }, 401);
    if (!tokenDePuduhue(auth, env)) return json({ error: "Solo cuentas de Puduhue, desde la app Puduhue Terreno." }, 403); /* v134 (A-08) */
    let yo;
    if (esTokenApi(auth, env)) { /* v141 (M-26): token propio de la app, revisado aquí */
      let v = null; try { v = await verificarTokenApi(auth, env); } catch (e) { return json({ error: "No se pudo verificar la sesión." }, 502); }
      if (!v) return json({ error: "La sesión de Microsoft no es válida o venció." }, 401);
      yo = { mail: v.correo, displayName: v.nombre };
    } else { /* v160.1 (M-26, segunda parte): ya no se acepta el token de Graph (el servidor no llama a Graph para saber quién pide) */
      return json({ error: "La sesión no sirve para el servidor: abre la app con señal para que se actualice o vuelve a iniciar sesión." }, 401);
    }
    const correo = String(yo.mail || yo.userPrincipalName || "").toLowerCase();
    if (!correo.endsWith("@" + (env.DOMINIO || "puduhue.cl").toLowerCase())) return json({ error: "Solo cuentas de Puduhue." }, 403);
    if (env.AVISOS) ctx.waitUntil(objetoAvisos(env).contarSesion("api", correo, hoyChile(), String(url.searchParams.get("av") || "").replace(/[^0-9.]/g, "").slice(0, 8)).catch(() => {})); /* v141.1 (M-26); v217: con la versión de la app */
    const permitidos = (env.CORREOS_ACTUALIZAR || "").toLowerCase().split(",").map(s => s.trim()).filter(Boolean);
    const autorizado = permitidos.includes(correo); // v132 (M-22): con CORREOS_ACTUALIZAR vacía no queda nadie autorizado (antes, todos)
    if (url.pathname === "/reporte" && !autorizado) return json({ error: "Tu cuenta no está autorizada para consultar reportes de Finnegans." }, 403);
    /* v134 (M-20, M-21): Contabilidad (lista fija o la que publica Contabilidad con el padrón del fondo) o el administrador */
    let contab = null; const esContab = async () => contab ??= await esContabSrv(env.AVISOS ? objetoAvisos(env) : null, correo, autorizado, env);

    try {
      // /yo → roles de quien pide (v138, B-15): administrador, Contabilidad y la lista de Contabilidad
      if (url.pathname === "/yo") return json({ ok: true, correo, admin: autorizado, contab: await esContab(), contabCorreos: contabDef(env), odRend: odRendActivo(env), odLee: odLeeActivo(env), odCambios: odLeeActivo(env), odMods: odModsActivo(env), odModsLee: odModsLeeActivo(env) }); /* v215: odModsLee = los demás módulos leen por el servidor */ /* v212: odMods = los demás módulos guardan por el servidor */ /* v197: odCambios = sincronización por cursor */ /* v194: odRend = Rendiciones guarda por el servidor */
      // /od/... → OneDrive con la credencial del servidor (v193.1; por ahora solo /od/prueba, del administrador)
      const av = env.AVISOS ? objetoAvisos(env) : null;
      const rle = await rutasLectura(req, env, ctx, url, { correo, json, crudo, autorizado, esContab, avisos: av }); if (rle) return rle; /* v196 */
      const rao = await rutasAvisosOrdena(req, env, url, { json, avisos: av, autorizado, correo, sujeto: sujetoDe(env) }); if (rao) return rao; /* v243; v243.12: /ord/generadores */
      const rmo = await rutasModulos(req, env, ctx, url, { correo, json, crudo, autorizado, avisos: av }); if (rmo) return rmo; /* v212: /od/reg y /od/mod/... */
      const rar = await rutasArchivos(req, env, ctx, url, { correo, nombre: yo.displayName || "", json, autorizado, esContab, avisos: av }); if (rar) return rar; /* v195: fotos, PDF, Excel y maestros de Rendiciones */
      const rod = await rutasOneDrive(req, env, url, { correo, json, autorizado }, { avisos: av, modo: odModo(env), rend: () => rutaRend(req, env, ctx, { correo, json, autorizado, esContab, avisos: av }) }); if (rod) return rod;
      // /push/... → notificaciones en el teléfono (cualquier cuenta de Puduhue)
      const rp = await rutasPush(req, env, url, correo, json, autorizado, esContab); if (rp) return rp;
      // /firma/... → firma por link (v154; cualquier cuenta de Puduhue)
      const rfl = await rutasFirma(req, env, url, correo, json, env.AVISOS ? objetoAvisos(env) : null, env.AVISOS ? c => objetoAvisos(env).usar("firma", c, +env.LIMITE_FIRMAS || FL_LIMITE, santiago().fecha) : null); if (rfl) return rfl;
      // /fondo → saldo del fondo por rendir (110106) desde el Libro Mayor de Finnegans (v94)
      const rf = await rutasFondo(req, env, ctx, url, correo, json, permitidos.includes(correo), env.AVISOS ? objetoAvisos(env) : null, reporte); if (rf) return rf;
      // /finnegans/asiento → contabilizar una rendición aprobada en FinnegansGO (v163; solo Contabilidad y el administrador)
      if (url.pathname === "/finnegans/asiento") return await contabilizarAsiento(req, env, { correo, json, esContab, tokenFinnegans, FINN, reporte });
      // /finnegans/adjunto → adjuntar un archivo al asiento de una rendición (v182; solo Contabilidad y el administrador)
      if (url.pathname === "/finnegans/adjunto") return await adjuntarArchivo(req, env, { correo, json, esContab, tokenFinnegans, FINN });
      // /boleta → lectura de un documento con IA (cualquier cuenta de Puduhue)
      if (url.pathname === "/boleta" && req.method === "POST") {
        let body; try { body = await req.json() } catch (e) { return json({ error: "Cuerpo inválido." }, 400); }
        const imagen = String(body.imagen || "").replace(/^data:[^;]+;base64,/, "");
        if (!imagen || imagen.length < 100) return json({ error: "Falta la imagen." }, 400);
        if (imagen.length > 6_000_000) return json({ error: "La imagen es demasiado grande." }, 413);
        /* v134 (M-21): límite diario de lecturas por persona (cada lectura tiene costo) */
        if (env.AVISOS) { const tope = +env.LIMITE_BOLETAS || 150, u = await objetoAvisos(env).usar("boleta", correo, tope, santiago().fecha);
          if (!u.ok) return json({ error: `Llegaste al límite de ${tope} lecturas automáticas de hoy. Escribe los datos a mano; mañana la app vuelve a leer sola.` }, 429); }
        const r = await leerBoleta(env, { imagen, mime: body.mime || "image/jpeg", tipos: body.tipos, timbre: body.timbre, escaneo: body.escaneo === true });
        await convertirMoneda(r.datos); /* v203: dólares o euros a pesos con el valor del Banco Central de la fecha */
        return json({ ok: true, leidoPor: correo, hora: new Date().toISOString(), datos: r.datos, uso: r.uso, modelo: r.modelo, revision: r.revision, reglas: REGLAS_LECTURA });
      }
      // /gasto → v203: sugerencia de tipo de gasto según lo que la persona escribe (límite propio: LIMITE_SUGERENCIAS, 100 al día)
      if (url.pathname === "/gasto" && req.method === "POST") {
        let body; try { body = await req.json() } catch (e) { return json({ error: "Cuerpo inválido." }, 400); }
        if (!String(body.texto || "").trim()) return json({ error: "Falta el texto." }, 400);
        if (env.AVISOS) { const tope = +env.LIMITE_SUGERENCIAS || 100, u = await objetoAvisos(env).usar("gasto", correo, tope, santiago().fecha);
          if (!u.ok) return json({ error: `Llegaste al límite de ${tope} sugerencias de hoy. Elige el tipo de gasto de la lista.` }, 429); }
        const r = await sugerirGasto(env, body);
        return json({ ok: true, opciones: r.opciones, segura: r.segura, centro: r.centro, modelo: r.modelo });
      }
      // /ruta y /lugar → v236: kilometraje en vehículo propio (km por camino y búsqueda de lugares; límite propio: LIMITE_RUTAS, 300 al día)
      if ((url.pathname === "/ruta" && req.method === "POST") || (url.pathname === "/lugar" && req.method === "GET")) {
        if (env.AVISOS) { const tope = +env.LIMITE_RUTAS || 300, u = await objetoAvisos(env).usar("ruta", correo, tope, santiago().fecha);
          if (!u.ok) return json({ error: `Llegaste al límite de ${tope} consultas de rutas de hoy. Vuelve a intentar mañana.` }, 429); }
        let r;
        if (url.pathname === "/ruta") { let body; try { body = await req.json() } catch (e) { return json({ error: "Cuerpo inválido." }, 400); } r = await rutaKm(env, body); }
        else r = await buscarLugar(env, url);
        return json(r.cuerpo, r.estado);
      }
      // /stock → reporte de stock por depósito configurado en el servidor
      if (url.pathname === "/stock") {
        if (!env.FINN_REPORTE_STOCK) return json({ error: "Falta FINN_REPORTE_STOCK en el servidor." }, 500);
        const r = await stockSrv(env, url, autorizado, reporte); /* v174: con los productos en 0 y por bodega */
        return json(Object.assign(r, { consultadoPor: correo }));
      }
      // /maestro?entidad=organizacion → listado de un maestro de Finnegans (desde la v134, solo Contabilidad y el administrador)
      if (url.pathname === "/maestro") {
        const entidad = (url.searchParams.get("entidad") || "").trim().toLowerCase();
        if (!MAESTROS_FINN.includes(entidad)) return json({ error: "Ese maestro no está habilitado en el servidor." }, 403);
        if (!(await esContab())) return json({ error: "Solo Contabilidad o el administrador consultan los maestros de Finnegans." }, 403); /* v134 (M-21) */
        const r = await listarMaestro(env, entidad, (url.searchParams.get("desde") || "").trim());
        return json({ ok: true, entidad, consultadoPor: correo, hora: new Date().toISOString(), origen: r.base === FINN ? "api" : "teamplace", desde: r.fecha, cantidad: Array.isArray(r.datos) ? r.datos.length : null, datos: r.datos });
      }
      // /reporte?nombre=X&PARAMWEBREPORT_...=... → solo reportes autorizados en FINN_REPORTES
      if (url.pathname === "/reporte") {
        const pedido = (url.searchParams.get("nombre") || "").trim();
        const lista = (env.FINN_REPORTES || "").split(",").map(s => s.trim()).filter(Boolean).concat(env.FINN_REPORTE_STOCK ? [env.FINN_REPORTE_STOCK.trim()] : []);
        const nombre = lista.find(n => n.toLowerCase() === pedido.toLowerCase());
        if (!nombre) return json({ error: `El reporte ${pedido || "(sin nombre)"} no está autorizado en el servidor. Agrégalo en la variable FINN_REPORTES de Cloudflare.` }, 403);
        const datos = await reporte(env, nombre, url.searchParams);
        return json({ ok: true, reporte: nombre, consultadoPor: correo, hora: new Date().toISOString(), datos });
      }
    } catch (e) { return json({ error: e.error || "Error inesperado.", estado: e.estado, detalle: e.detalle || String(e.message || "") }, e.status || 500); }

    return json({ error: "Ruta no encontrada." }, 404);
  },
  /* v84: cada hora; los recordatorios salen a las 9:00 de Santiago en días hábiles (una vez al día) */
  async scheduled(ev, env, ctx) {
    if (!env.AVISOS) return;
    ctx.waitUntil(objetoAvisos(env).correrRecordatorios(sujetoDe(env), ev.scheduledTime, false).then(r => console.log("recordatorios", JSON.stringify(r))).catch(e => console.error("recordatorios", e)));
    ctx.waitUntil(avisosDePago(env, ctx, objetoAvisos(env), reporte, sujetoDe(env), ev.scheduledTime).then(r => console.log("pagos", JSON.stringify(r))).catch(e => console.error("pagos", (e && (e.error || e.message)) || e))); /* v186 */
    if (odRendActivo(env)) ctx.waitUntil(devolverDuplicadas(env, objetoAvisos(env), ioOneDrive(env), ev.scheduledTime).then(r => r.length && console.log("devueltas por duplicados", JSON.stringify(r))).catch(e => console.error("duplicados", (e && (e.error || e.message)) || e))); /* v232 */
    ctx.waitUntil(informeGeneradores(env, objetoAvisos(env), sujetoDe(env), ev.scheduledTime).then(r => r && console.log("generadores", JSON.stringify(r))).catch(e => console.error("generadores", (e && e.message) || e))); /* v243.12 */
    ctx.waitUntil(revisionClaude(env, ev.scheduledTime).then(r => r && console.log("clave de Claude", JSON.stringify(r))).catch(e => console.error("clave de Claude", e))); /* v142 */
  }
};

/* v243 (servidor; app v272): aviso de cada «No cumple» del check list de ordeña.
   - POST /ord/aviso { k, fecha, turno, parte } (sin cuenta: lo llama el teléfono de la sala después de enviar una parte). La clave de la
     sala (k) se revisa en el servidor de Lechería, y de ahí mismo se leen el registro y sus «No cumple»: lo que manda el teléfono no se
     usa como contenido. Cada punto se avisa una sola vez (Avisos.ordNuevos) y hay un tope por sala y día.
   - GET y PUT /ord/avisos (con cuenta, solo el administrador, CORREOS_ACTUALIZAR): a quiénes se avisa (Administración › Permisos ›
     Ordeña › «Recibe los avisos de No cumple»). Las direcciones se guardan en el Durable Object, no en el código (repositorio público).
   El aviso es una notificación de Puduhue Terreno: la persona tiene que tener la app con las notificaciones activadas. */
import { odConfig, graphApp } from "./onedrive.js";
import { idHijo } from "./rendod.js";
import { santiago } from "./recordatorios.js";
export const LECHERIA = "https://puduhue-lecheria.benjaminbarrientoscardenas.workers.dev";
const ITEMS = {
  A1: "Ropa de trabajo limpia y EPP", A2: "Suministro de agua de procesos y bebederos", A3: "Suministro de energía", A4: "Equipo electrógeno",
  A5: "Aseo de los estanques de leche", A6: "Sistema de frío de estanques, mangueras y válvulas", A7: "Filtros de partículas",
  A8: "Válvula del pre-enfriador", A9: "Temperatura del agua caliente", A10: "Motores y bombas de vacío", A11: "Dosificación de alimento",
  A12: "Dipping suficiente", A13: "Nivel de vacío en el manovacuómetro", A14: "Unidades de ordeña (pezoneras y tubos cortos)",
  A15: "Válvulas drenadoras", A16: "Generador (prueba semanal, inicio)", B1: "Suministro eléctrico", B2: "Suministro de agua en instalación y potreros", B3: "Temperatura del agua caliente",
  B4: "Químicos y detergente", B5: "Tendencia de frío (temperatura de la leche)", B6: "Muestra de antibiótico", B7: "Instalaciones ordenadas",
  B8: "Aseo de sala y patio de espera", B9: "Pre-enfriador de leche", B10: "Generador (prueba semanal, cierre: menos de 4 horas o falla)",
};
const PARTE = { A: "Antes de ordeñar", B: "Después de ordeñar" };
const TOPE_DIA = 40; /* avisos por sala y día, como máximo */
const corta = f => `${f.slice(8, 10)}-${f.slice(5, 7)}`;
async function lechería(env, ruta, params) {
  const u = new URL((env.LECHERIA_API || LECHERIA) + ruta); for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  /* v243.1: un Worker no puede llamar a otro de la misma cuenta por su dirección workers.dev (Cloudflare responde un error 1042):
     se usa el enlace directo «LECHERIA» (wrangler.toml, [[services]]); sin él, la dirección pública */
  const req = new Request(u.toString(), { headers: { Origin: "https://puduhue.github.io" } });
  const r = env.LECHERIA && typeof env.LECHERIA.fetch === "function" ? await env.LECHERIA.fetch(req) : await fetch(req); let j = null; try { j = await r.json(); } catch (e) {}
  return { ok: r.ok, status: r.status, j };
}
/* texto de la notificación (también lo usa la prueba) */
export function textoAviso(sala, fecha, turno, parte, quien, ncs) {
  const titulo = `No cumple · ${sala} ${turno}`;
  const uno = ncs.length === 1 ? `${ITEMS[ncs[0].k] || ncs[0].k}${ncs[0].obs ? `: «${ncs[0].obs}»` : ""}` : `${ncs.length} puntos: ${ncs.map(x => ITEMS[x.k] || x.k).join(", ")}`;
  return { titulo: titulo.slice(0, 80), texto: `${corta(fecha)} · ${PARTE[parte]} · ${quien || "sin nombre"}. ${uno}`.slice(0, 240) };
}
/* v243.2: mientras la lista no se cambie desde la app (Permisos), vale la de Apps de terreno/_config/Ordena_avisos.json { correos } */
const limpiarCorreos = L => [...new Set((Array.isArray(L) ? L : []).map(x => String(x || "").trim().toLowerCase()).filter(x => /^[^@\s]+@puduhue\.cl$/.test(x)))].slice(0, 20);
async function paraInicial(env) {
  try { const c = odConfig(env), d = encodeURIComponent(c.drive), conf = await idHijo(env, c.raiz, "_config", false); if (!conf) return [];
    const r = await graphApp(env, `/drives/${d}/items/${conf}:/Ordena_avisos.json:/content`); if (!r.ok) return [];
    return limpiarCorreos((await r.json()).correos); } catch (e) { return []; }
}
export async function destinatarios(env, avisos) { const L = await avisos.ordAvLeer(); return L === null || L === undefined ? paraInicial(env) : L; }
export async function rutaAvisoOrdena(req, env, ctx, url, { json, avisos, sujeto }) {
  if (url.pathname !== "/ord/aviso") return null;
  if (req.method !== "POST") return json({ error: "Usa POST." }, 405);
  if (!avisos) return json({ error: "Avisos no disponibles." }, 503);
  let b; try { b = await req.json(); } catch (e) { return json({ error: "Cuerpo inválido." }, 400); }
  const k = String(b.k || "").slice(0, 64), fecha = String(b.fecha || ""), turno = String(b.turno || ""), parte = String(b.parte || "");
  if (!k || !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !["AM", "PM"].includes(turno) || !["A", "B"].includes(parte)) return json({ error: "Datos inválidos." }, 400);
  const [s, r] = await Promise.all([lechería(env, "/api/sala", { k }), lechería(env, "/api/registro", { k, fecha, turno })]);
  if (!s.ok || !r.ok) return json({ error: "No se pudo revisar el check list en el servidor de Lechería." }, s.status === 403 || r.status === 403 ? 403 : 502);
  const reg = r.j && r.j.registro, sala = s.j && s.j.sala;
  if (!reg || !sala || !reg.partes || !reg.partes[parte]) return json({ ok: true, enviadas: 0, motivo: "sin parte" });
  const ncs = Object.entries(reg.items || {}).filter(([kk, it]) => kk[0] === parte && it && it.estado === "NC").map(([kk, it]) => ({ k: kk, obs: String(it.obs || "").slice(0, 140) }));
  if (!ncs.length) return json({ ok: true, enviadas: 0, motivo: "sin no cumple" });
  const para = await destinatarios(env, avisos); /* sin destinatarios no se marca nada como avisado */
  if (!para.length) { await avisos.ordLogAnotar({ hora: new Date().toISOString(), sala: sala.nombre || "", fecha, turno, parte, puntos: ncs.map(x => x.k), para: 0, enviadas: 0, sinEquipos: [] }).catch(() => {}); return json({ ok: true, enviadas: 0, motivo: "sin destinatarios" }); } /* v243.12 */
  const nuevos = await avisos.ordNuevos(ncs.map(x => `${reg.id || sala.id + "_" + fecha + "_" + turno}:${x.k}`), sala.id, fecha, TOPE_DIA);
  const avisar = ncs.filter(x => nuevos.includes(`${reg.id || sala.id + "_" + fecha + "_" + turno}:${x.k}`));
  if (!avisar.length) return json({ ok: true, enviadas: 0, motivo: "ya avisado" });
  const t = textoAviso(sala.nombre || "", fecha, turno, parte, reg.partes[parte].completadoPor, avisar);
  const res = await avisos.enviar(para, { titulo: t.titulo, texto: t.texto, url: "./?ord=hall", etiqueta: `ord-${sala.id}-${fecha}-${turno}-${parte}` }, sujeto);
  await avisos.ordLogAnotar({ hora: new Date().toISOString(), sala: sala.nombre || "", fecha, turno, parte, puntos: avisar.map(x => x.k), para: para.length, enviadas: res.enviadas, sinEquipos: res.sinEquipos, fallas: (res.fallas || []).length }).catch(() => {}); /* v243.12 */
  return json({ ok: true, enviadas: res.enviadas, sinEquipos: res.sinEquipos.length });
}
export async function rutasAvisosOrdena(req, env, url, { json, avisos, autorizado, correo, sujeto }) {
  if (url.pathname === "/ord/generadores") return rutaGeneradores(req, env, url, { json, avisos, autorizado, correo, sujeto }); /* v243.12 */
  if (url.pathname !== "/ord/avisos") return null;
  if (!autorizado) return json({ error: "Solo el administrador." }, 403);
  if (!avisos) return json({ error: "Avisos no disponibles." }, 503);
  if (req.method === "GET") { const L = await destinatarios(env, avisos);
    let gen = null; try { const G = await paraGeneradores(env); gen = { correos: G, equipos: await avisos.ordEquipos(G), ultimo: await avisos.ordGenUlt() }; } catch (e) {}
    return json({ ok: true, correos: L, equipos: await avisos.ordEquipos(L), ultimos: (await avisos.ordLog()).slice(-10).reverse(), gen }); } /* v243.12 */
  if (req.method === "POST") {
    let b; try { b = await req.json(); } catch (e) { return json({ error: "Cuerpo inválido." }, 400); }
    const L = limpiarCorreos(b.correos);
    await avisos.ordAvGuardar(L); return json({ ok: true, correos: L, equipos: await avisos.ordEquipos(L) });
  }
  return json({ error: "Usa GET o POST." }, 405);
}
/* v243.12: informe de generadores de los viernes, como notificación. Lee los controles directo de OneDrive («Apps de terreno»/Check
   list ordeña/_datos: salas.json y registros/<sala>/<AAAA-MM>.json, los mismos archivos que guarda el servidor de Lechería); lo
   calcula como ordGenFila de la app (A16 de la mañana y B10 de la tarde). A quiénes: «Apps de terreno»/_config/Ordena_generadores.json */
const ORD_DATOS = "Check list ordeña/_datos";
const GEN_RES = { C: "Cumple", NC: "No cumple", na: "N/A", sc: "Sin cierre", no: "Sin control" };
export const genNum = x => { if (x === null || x === undefined || x === "") return null; if (typeof x === "number") return isFinite(x) && x >= 0 && x < 1e8 ? Math.round(x * 10) / 10 : null;
  let s = String(x).replace(/\s/g, ""); if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  if (!/^\d+(\.\d*)?$/.test(s)) return null; const n = parseFloat(s); return isFinite(n) && n < 1e8 ? Math.round(n * 10) / 10 : null; };
async function leerApp(env, ruta) {
  const c = odConfig(env), d = encodeURIComponent(c.drive), r = await graphApp(env, `/drives/${d}/items/${c.raiz}:/${ruta.split("/").map(encodeURIComponent).join("/")}:/content`);
  if (r.status === 404) return null; if (!r.ok) throw new Error(`OneDrive respondió ${r.status} al leer ${ruta}.`); return await r.json();
}
export async function paraGeneradores(env) { const j = await leerApp(env, "_config/Ordena_generadores.json"); return limpiarCorreos(j && j.correos); }
export function genFila(sala, regs, f) {
  const a = regs[`${sala.id}_${f}_AM`], b = regs[`${sala.id}_${f}_PM`], i = a && a.items && a.items.A16, c = b && b.items && b.items.B10, mi = (i && i.medida) || {}, mc = (c && c.medida) || {};
  const hIni = genNum(mi.horas) ?? genNum(mc.inicio), hFin = genNum(mc.horas), kIni = genNum(mi.kwh) ?? genNum(mc.kwhIni), kFin = genNum(mc.kwh), r1 = x => Math.round(x * 10) / 10;
  const res = c ? ({ C: "C", NC: "NC", NA: "na" }[c.estado] || "no") : i ? (i.estado === "NC" ? "NC" : i.estado === "NA" ? "na" : "sc") : "no"; /* sin B10: «No cumple» si en la mañana no partió; si no, «Sin cierre» */
  return { sala: sala.nombre || sala.id, res, hDia: hIni !== null && hFin !== null ? r1(hFin - hIni) : null, kDia: kIni !== null && kFin !== null ? r1(kFin - kIni) : null,
    obs: [i && i.obs ? "inicio: " + i.obs : "", c && c.obs ? "cierre: " + c.obs : ""].filter(Boolean).join("; ") };
}
/* v243.13: el archivo del mes guarda los controles por «fecha_turno»; aquí quedan por su id («sala_fecha_turno»), como en la app */
export function porId(sala, m) { const R = {};
  for (const [k, r] of Object.entries((m && m.registros) || {})) if (r && typeof r === "object") R[r.id || `${sala.id}_${k}`] = r;
  return R; }
export async function datosGeneradores(env, fecha) {
  const salas = ((((await leerApp(env, ORD_DATOS + "/salas.json")) || {}).salas) || []).filter(s => s && s.id && s.activa !== false), F = [];
  for (const s of salas) { const m = await leerApp(env, `${ORD_DATOS}/registros/${s.id}/${fecha.slice(0, 7)}.json`);
    F.push(genFila(s, porId(s, m), fecha)); }
  return F;
}
const num1 = n => String(n).replace(".", ",");
export function textoGeneradores(fecha, F) {
  const con = F.filter(x => x.res !== "no"), sin = F.filter(x => x.res === "no");
  let texto = con.length ? con.map(x => `${x.sala}: ${GEN_RES[x.res]}${x.hDia !== null ? ` (${num1(x.hDia)} h)` : ""}`).join(" · ") : `Ninguna sala registró la prueba${F.length ? ` (${F.length} salas)` : ""}`;
  if (con.length && sin.length) texto += `. Sin control: ${sin.map(x => x.sala).join(", ")}`;
  texto += ".";
  return { titulo: `Generadores · viernes ${corta(fecha)}`, texto: texto.length > 240 ? texto.slice(0, 239) + "…" : texto };
}
export function ultimoViernes(t = Date.now()) { const s = santiago(new Date(t)), atras = (s.dow - 5 + 7) % 7; return new Date(Date.UTC(s.y, s.m - 1, s.d - atras)).toISOString().slice(0, 10); }
/* la tarea de cada hora: los viernes desde las 20:00 de Santiago, una vez */
export async function informeGeneradores(env, avisos, sujeto, t = Date.now()) {
  if (!avisos) return null; const s = santiago(new Date(t));
  if (s.dow !== 5 || s.hora < 20) return null;
  if (await avisos.ordGenHecho(s.fecha)) return null;
  const para = await paraGeneradores(env); if (!para.length) return { motivo: "sin destinatarios" };
  const F = await datosGeneradores(env, s.fecha), x = textoGeneradores(s.fecha, F);
  const res = await avisos.enviar(para, { titulo: x.titulo, texto: x.texto, url: "./?ord=gen", etiqueta: "ord-gen-" + s.fecha }, sujeto);
  const info = { hora: new Date(t).toISOString(), fecha: s.fecha, para: para.length, enviadas: res.enviadas, sinEquipos: res.sinEquipos, texto: x.texto };
  await avisos.ordGenMarcar(s.fecha, info); return info;
}
async function rutaGeneradores(req, env, url, { json, avisos, autorizado, correo, sujeto }) {
  if (!autorizado) return json({ error: "Solo el administrador." }, 403);
  const q = url.searchParams.get("fecha") || "", fecha = /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : ultimoViernes();
  let F; try { F = await datosGeneradores(env, fecha); } catch (e) { return json({ error: "No se pudieron leer los controles de ordeña en OneDrive: " + ((e && e.message) || e) }, 502); }
  const x = textoGeneradores(fecha, F);
  if (req.method === "GET") return json({ ok: true, fecha, ...x, filas: F });
  if (req.method !== "POST") return json({ error: "Usa GET o POST." }, 405);
  if (!avisos) return json({ error: "Avisos no disponibles." }, 503);
  const res = await avisos.enviar([correo], { titulo: x.titulo + " (prueba)", texto: x.texto, url: "./?ord=gen", etiqueta: "ord-gen-prueba" }, sujeto);
  return json({ ok: true, fecha, ...x, filas: F, enviadas: res.enviadas, sinEquipos: res.sinEquipos.length });
}

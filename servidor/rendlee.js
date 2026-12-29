/*
  Rendiciones: el servidor también LEE por las personas (v196, opción B / etapa 4 del plan; docs/plan_servidor_onedrive.md).
  ---------------------------------------------------------------------------------------------------------------------
  Así nadie necesita acceso a la carpeta Rendiciones en OneDrive (ni a _config) para usar Rendiciones, y cada persona ve
  solo lo suyo:
    - quien rinde: sus rendiciones (su cuenta, el correo de la persona o los correos de su ficha por RUT);
    - la jefatura: las que tiene asignadas (jefatura.correo de la rendición);
    - Contabilidad y el administrador: todas.
  Rutas (POST, cualquier cuenta de Puduhue):
    /od/rend/bajar   { conocidos: { id: eTag } }  → { lista: [[id, eTag]…] (las que puede ver), datos: { id: rendición } (las nuevas o cambiadas) }
    /od/rend/leer    { id }                        → { eTag, datos } (para combinar antes de subir); 404 si no está; 403 si no es suya
    /od/maestros/leer { etag }                     → { igual: true } o { eTag, datos } (maestros.json)
    /od/permisos/leer {}                           → { eTag, datos } con solo lo de quien pide (el administrador, todo); { vacio: true } si no hay
    /od/archivo      { id }                        → los bytes de una foto o PDF de una rendición que puede ver
  Para no leer todas las rendiciones de OneDrive en cada pedido, el servidor guarda una copia en el Durable Object (AVISOS):
  desde la v197, un registro de cambios numerado (rl:m:, rl:d:, rl:s:, rl:seq en push.js): cada escritura por /od/rend lo
  actualiza al instante y /od/rend/cambios {cursor} devuelve solo lo cambiado desde ese número, de a 300 (como las apps grandes).
  Cada 2 minutos como máximo se compara con OneDrive (conciliar) por si alguien cambió algo directo allá.
  Interruptor: OD_LEE = "no" → /yo dice odLee: false y la app vuelve a leer directo (para quien tenga acceso a la carpeta).
*/
import { odConfig, graphApp } from "./onedrive.js";
import { odRendActivo, maestrosSrv, correosDueno, carpetaDatos, idHijo, correosDe, RD_ROOT, metaDe } from "./rendod.js";
import { compararFotos } from "./boleta.js"; /* v235 */
/* v227.1: ¿el archivo (no carpeta) está dentro de la carpeta Rendiciones? Sube por las carpetas, por id, hasta 6 niveles.
   true / false; null si el id no existe */
export async function dentroDeRendiciones(env, d, id) {
  const r = await graphApp(env, `/drives/${d}/items/${id}?$select=id,folder,parentReference`);
  if (r.status === 404) return null; if (!r.ok) return false;
  const it = await r.json(); if (it.folder) return false;
  let pid = (it.parentReference || {}).id;
  for (let i = 0; i < 6 && pid; i++) {
    if (pid === RD_ROOT) return true;
    const q = await graphApp(env, `/drives/${d}/items/${pid}?$select=id,parentReference`); if (!q.ok) return false;
    pid = ((await q.json()).parentReference || {}).id;
  }
  return false;
}
export { metaDe };

export const odLeeActivo = env => odRendActivo(env) && String(env.OD_LEE || "").toLowerCase() !== "no";
const ID_OK = /^[A-Za-z0-9_-]{4,80}$/;

export function puedeVer(M, m, quien) {
  if (quien.admin || quien.contab) return true;
  if (!m) return false;
  if (m.j && m.j === quien.correo) return true;
  return correosDueno(M, { cuenta: m.c, persona: { correo: m.pc, rut: m.rut } }).includes(quien.correo);
}
async function enParalelo(L, n, fn) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, L.length) }, async () => { while (i < L.length) { const x = L[i++]; await fn(x); } })); }

/* v197: compara OneDrive con el registro de cambios (por si alguien cambió algo directo en OneDrive: Contabilidad o el
   administrador, o un teléfono con una versión anterior) y le da un número nuevo a lo que cambió. Como máximo cada 2 minutos. */
export const CADA_CONCILIAR = 120000;
export const MAX_CONCILIAR = 15;
export async function conciliar(env, avisos, forzar = false, ahora = Date.now()) {
  const est = await avisos.rlEstado(); if (!forzar && ahora - est.lista < CADA_CONCILIAR) return { saltado: true };
  const c = odConfig(env), d = encodeURIComponent(c.drive), datos = await carpetaDatos(env);
  const vistos = {}; let url = `/drives/${d}/items/${datos}/children?$select=id,name,eTag&$top=999`;
  while (url) {
    const r = await graphApp(env, url); if (!r.ok) throw { status: 502, error: `No se pudo listar las rendiciones (${r.status}).` };
    const j = await r.json(); (j.value || []).forEach(it => { if (/\.json$/i.test(it.name || "")) vistos[it.name.replace(/\.json$/i, "")] = it; });
    url = j["@odata.nextLink"] || null;
  }
  const metas = await avisos.rlMetas(), cambios = {};
  /* v243.4: primero las que quedaron a medias en la copia (índice sin datos o sin su lugar en el registro): con la versión correcta
     en el índice, antes no se volvían a leer nunca y ningún equipo las recibía */
  const malas = new Set(avisos.rlRevisar ? (await avisos.rlRevisar(metas)).filter(id => vistos[id]) : []);
  /* v240: como máximo MAX_CONCILIAR por vez (cada /content es una redirección que cuenta como otro subpedido); el resto, la vez siguiente */
  const leer = [...malas].concat(Object.keys(vistos).filter(id => !malas.has(id) && (!metas[id] || metas[id].borrado || metas[id].e !== vistos[id].eTag))).slice(0, MAX_CONCILIAR);
  await enParalelo(leer, 6, async id => {
    const r = await graphApp(env, `/drives/${d}/items/${vistos[id].id}/content`); if (!r.ok) return;
    let x = null; try { x = await r.json(); } catch (e) { return; }
    cambios[id] = { meta: metaDe(x, vistos[id].eTag), data: x };
  });
  Object.keys(metas).forEach(id => { if (!vistos[id] && !metas[id].borrado) cambios[id] = null; });
  if (Object.keys(cambios).length) await avisos.rlAplicar(cambios);
  await avisos.rlListado(ahora);
  return { cambios: Object.keys(cambios).length };
}
/* versión de la lista de colaboradores (si cambia, quién ve qué puede cambiar: el teléfono vuelve a bajar todo lo suyo) */
const VV = new WeakMap();
export function versionVis(M) { if (!M) return "0"; if (VV.has(M)) return VV.get(M); const t = JSON.stringify([M.colab || [], M.aprob || []]); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; const v = (h >>> 0).toString(36); VV.set(M, v); return v; }
export const PAGINA = 300;

/* v232: duplicados. Seguro: mismo RUT del emisor y mismo N° (3 o más dígitos). Posible: mismo día y mismo total, RUT compatible y sin
   N° distinto. Solo se marca el documento más nuevo (si el otro se subió después, no). Nota de crédito solo con nota de crédito. */
const dRut = s => String(s || "").replace(/[^0-9kK]/g, "").toUpperCase().replace(/^0+/, "");
const dFol = s => String(s || "").replace(/\D/g, "").replace(/^0+/, "");
/* v243.3: la hora impresa (horaDoc, «HH:MM»): dos documentos del mismo día y total con distinta hora no son un posible duplicado
   (dos pasadas por el mismo peaje, también de dos personas). Si la app no la manda, se toma la de la copia de la rendición. */
const dHora = h => { const m = /^(\d{1,2}):(\d{2})/.exec(String(h || "")); return m ? (+m[1]) * 60 + (+m[2]) : null; };
export function buscarDups(docs, rid, L, correo) {
  const out = {}, yo = String(correo || "").toLowerCase();
  const propia = (L || []).find(r => r.id === rid), horaPropia = k => { const x = propia && propia.d.find(t => t[0] === k); return x ? x[7] : ""; };
  for (const q of docs || []) {
    if (!q || !q.k) continue;
    const ru = dRut(q.rut), fo = dFol(q.folio), tot = Math.round(Number(q.total) || 0), fe = String(q.fecha || ""), nc = q.tipo === "nota_credito", cr = String(q.creado || ""), ho = dHora(q.horaDoc || horaPropia(q.k));
    if (!(tot > 0)) continue;
    let best = null;
    for (const r of L || []) {
      if (r.id === rid) continue;
      for (const [k2, tipo, rut, folio, fecha, total, creado, hora] of r.d) {
        if ((tipo === "nota_credito") !== nc) continue;
        if (cr && creado && creado > cr) continue; /* el otro es más nuevo: se marca allá, no aquí */
        const ru2 = dRut(rut), fo2 = dFol(folio);
        const seguro = !!(ru && ru2 && ru === ru2 && fo && fo2 && fo === fo2 && fo.length >= 3);
        const ho2 = dHora(hora);
        const posible = !seguro && total === tot && !!fe && fe === fecha && !(ru && ru2 && ru !== ru2) && !(fo && fo2 && fo !== fo2) && !(ho !== null && ho2 !== null && ho !== ho2);
        if (!seguro && !posible) continue;
        if (!best || (seguro && !best.seguro)) best = { seguro, rid: r.id, k: k2, persona: r.n, periodo: r.per, estado: r.est, mia: !!(yo && r.pc === yo), cuando: String(r.env || creado || "").slice(0, 10) };
        if (best.seguro) break;
      }
      if (best && best.seguro) break;
    }
    if (best) out[q.k] = best;
  }
  return out;
}
/* v232: devolución automática. Cada hora (tarea programada) el servidor revisa las rendiciones «enviada» (en revisión de
   jefatura); si una tiene un documento que ya rindió otra persona (o la misma en otra rendición) con el mismo RUT y N°, la devuelve
   sola: estado «observada», comentario y historial de «Revisión automática» (no de la jefatura) y esos documentos marcados con
   «Pedir corrección». Vuelve a leer el archivo de OneDrive y guarda con If-Match: si alguien la cambió entremedio, no hace nada. */
export const SISTEMA = { id: "sistema", nombre: "Revisión automática" };
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const perTxt = p => { const [y, m] = String(p || "").split("-"); return MESES[+m - 1] ? `${MESES[+m - 1]} de ${y}` : String(p || ""); };
const EST_TXT = { borrador: "borrador", enviada: "en revisión de jefatura", revcont: "en revisión contable", aprobada: "aprobada", contabilizada: "contabilizada", observada: "devuelta" };
const pesos = n => "$" + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const fechaTxt = f => /^\d{4}-\d{2}-\d{2}$/.test(String(f || "")) ? `${f.slice(8, 10)}-${f.slice(5, 7)}-${f.slice(0, 4)}` : "";
export function devolucionAuto(r, dups, ahora = Date.now()) {
  const ks = Object.keys(dups || {}).filter(k => dups[k] && dups[k].seguro && r && r.docs && r.docs[k]);
  if (!ks.length) return null;
  const x = JSON.parse(JSON.stringify(r)), f = new Date(ahora).toISOString();
  const lin = ks.map(k => {
    const d = x.docs[k], s = dups[k], cu = fechaTxt(s.cuando).slice(0, 5), q = s.mia ? "Ya está en otra rendición tuya" : s.estado === "borrador" ? `${s.persona || "Otra persona"} lo tiene en una rendición sin enviar` /* v243.18 */ : `Ya lo rindió ${s.persona || "otra persona"}${cu ? " el " + cu : ""}`; /* v233: corto */
    d.estadoRev = "obs"; d.obsCampo = "folio"; d.obsValor = String(d.folio || ""); d.obsRev = `${q}. Elimínalo.`;
    return `${d.emisor || "Documento"}${d.folio ? " N° " + d.folio : ""}${fechaTxt(d.fecha) ? " del " + fechaTxt(d.fecha) : ""} por ${pesos(d.total)}: ${q}`;
  });
  const bor = ks.some(k => dups[k].estado === "borrador" && !dups[k].mia); /* v243.18 */
  const com = `Devuelta automáticamente: ${ks.length === 1 ? `1 documento ya estaba ${bor ? "en otra rendición" : "rendido"}` : `${ks.length} documentos ya estaban ${bor ? "en otras rendiciones" : "rendidos"}`}. ${ks.length === 1 ? "Elimínalo" : "Elimínalos"} y vuelve a enviar.`; /* v233: corto; el detalle va en cada documento */
  x.devueltaEn = x.estado; x.estado = "observada"; x.comentario = com; x.revisadaPor = SISTEMA;
  delete x.aprobJef; delete x.aprobCont; delete x.huellaDev;
  x.hist = (Array.isArray(x.hist) ? x.hist : []).concat([{ a: "devuelta", por: SISTEMA, fecha: f, nota: com }]);
  x.devAuto = { fecha: f, docs: ks }; x.actualizado = f; x.modificadoPor = SISTEMA;
  return x;
}
export function ioOneDrive(env) {
  const c = odConfig(env), d = encodeURIComponent(c.drive);
  return {
    async leer(id) {
      const datos = await carpetaDatos(env), r0 = await graphApp(env, `/drives/${d}/items/${datos}:/${encodeURIComponent(id + ".json")}?$select=id,eTag`);
      if (!r0.ok) return null; const m = await r0.json(), rc = await graphApp(env, `/drives/${d}/items/${m.id}/content`);
      if (!rc.ok) return null; try { return { datos: await rc.json(), eTag: m.eTag }; } catch (e) { return null; }
    },
    async escribir(id, datos, eTag) {
      const carpeta = await carpetaDatos(env);
      const r = await graphApp(env, `/drives/${d}/items/${carpeta}:/${encodeURIComponent(id + ".json")}:/content`, { method: "PUT", headers: { "Content-Type": "application/json", "If-Match": eTag }, body: JSON.stringify(datos) });
      if (!r.ok) return null; const it = await r.json(); return { eTag: it.eTag };
    }
  };
}
let DEV_T = 0; /* v232: última revisión de duplicados hecha al sincronizar (en este servidor) */
export async function devolverDuplicadas(env, avisos, io, ahora = Date.now()) {
  if (!avisos || !avisos.rlDocs) return [];
  const L = await avisos.rlDocs(), out = [];
  for (const r of L) {
    if (r.est !== "enviada") continue;
    const docs = r.d.map(([k, tipo, rut, folio, fecha, total, creado, horaDoc]) => ({ k, tipo, rut, folio, fecha, total, creado, horaDoc }));
    const dups = buscarDups(docs, r.id, L, r.pc);
    if (!Object.values(dups).some(x => x.seguro)) continue;
    const cur = await io.leer(r.id);
    if (!cur || !cur.datos || cur.datos.estado !== "enviada") continue;
    const nuevo = devolucionAuto(cur.datos, dups, ahora);
    if (!nuevo) continue;
    const w = await io.escribir(r.id, nuevo, cur.eTag);
    if (!w) continue;
    if (avisos.rlAplicar) await avisos.rlAplicar({ [r.id]: { meta: metaDe(nuevo, w.eTag), data: nuevo } }).catch(() => {});
    out.push({ id: r.id, persona: (nuevo.persona || {}).nombre || "", docs: nuevo.devAuto.docs.length });
  }
  return out;
}

/* v243.15: el documento que choca con uno propio. Lo busca el servidor en su copia (el teléfono solo dice cuál es el suyo), así
   nadie puede pedir un documento cualquiera. {no} = por qué no se muestra; {espera} = la rendición o el documento aún no llega aquí. */
export function dupVisible({ metas, datos, M, L, quien, rid, k }) {
  const m = metas[rid]; if (!m || m.borrado) return { espera: true };
  const todo = !!(quien.admin || quien.contab), rinde = correosDueno(M, { cuenta: m.c, persona: { correo: m.pc, rut: m.rut } }).includes(quien.correo);
  const jefa = !rinde && !!m.j && m.j === quien.correo; /* v243.16: su jefatura, solo mientras espera su aprobación */
  if (!todo && !rinde && !jefa) return { no: "No es una rendición tuya." };
  const r = datos[rid]; if (!r) return { espera: true };
  if (r.anulada || (!todo && !(jefa ? ["enviada"] : ["borrador", "observada"]).includes(r.estado || "borrador"))) return { no: jefa ? "La rendición no está esperando tu aprobación." : "La rendición ya se envió." };
  const x = (r.docs || {})[k]; if (!x) return { espera: true };
  const o = buscarDups([{ k, tipo: x.tipo, rut: x.rut, folio: x.folio, fecha: x.fecha, total: x.total, creado: x.creado, horaDoc: x.horaDoc }], rid, L, quien.correo)[k];
  if (!o || !metas[o.rid] || metas[o.rid].borrado) return { espera: true };
  return { rid: o.rid, k: o.k };
}

export async function rutasLectura(req, env, ctx, url, { correo, json, crudo, autorizado, esContab, avisos }) {
  const rutas = ["/od/rend/dups", "/od/rend/dupver", "/od/rend/comparar", "/od/rend/bajar", "/od/rend/cambios", "/od/rend/leer", "/od/maestros/leer", "/od/permisos/leer", "/od/archivo", "/sync/medida", "/od/medidas"];
  if (!rutas.includes(url.pathname)) return null;
  if (req.method !== "POST" && !(url.pathname === "/od/medidas" && req.method === "GET")) return json({ error: "Usa POST." }, 405);
  if (!odLeeActivo(env) || !avisos) return json({ error: "El servidor no está leyendo rendiciones.", status: 503 }, 503);
  let b = {}; if (req.method === "POST") try { b = await req.json(); } catch (e) {}
  const c = odConfig(env), d = encodeURIComponent(c.drive), quien = { correo, admin: autorizado, contab: await esContab() };
  try {
    if ((url.pathname === "/od/rend/cambios" || url.pathname === "/od/rend/bajar") && ctx && ctx.waitUntil && odRendActivo(env) && Date.now() - DEV_T > 300000) { /* v232: al sincronizar, como máximo cada 5 minutos */
      DEV_T = Date.now(); ctx.waitUntil(devolverDuplicadas(env, avisos, ioOneDrive(env)).then(r => r.length && console.log("devueltas por duplicados", JSON.stringify(r))).catch(e => console.error("duplicados", (e && (e.error || e.message)) || e)));
    }
    if (url.pathname === "/od/rend/dups") { /* v232: duplicados con las rendiciones de todas las personas */
      try { await conciliar(env, avisos); } catch (e) {}
      const docs = Array.isArray(b && b.docs) ? b.docs.slice(0, 400) : [], L = avisos.rlDocs ? await avisos.rlDocs() : [];
      return json({ ok: true, dups: buscarDups(docs, String((b && b.rid) || ""), L, correo) });
    }
    if (url.pathname === "/od/rend/dupver") { /* v243.15: ver el documento que choca con el propio (solo ese) */
      const rid = String(b.rid || ""), k = String(b.k || ""); if (!ID_OK.test(rid) || !k) return json({ error: "Pedido no válido." }, 400);
      const metas = await avisos.rlMetas(), M = await maestrosSrv(env), L = avisos.rlDocs ? await avisos.rlDocs() : [];
      const o = dupVisible({ metas, datos: await avisos.odDatos([rid]), M, L, quien, rid, k });
      if (o.no) return json({ error: o.no, status: 403 }, 403);
      if (o.espera) return json({ ok: true, espera: true });
      const y = (((await avisos.odDatos([o.rid]))[o.rid] || {}).docs || {})[o.k]; if (!y) return json({ ok: true, espera: true });
      const f = String(y.foto || ""), hay = /^a:01[A-Z0-9]{20,}$/i.test(f);
      if (!b.foto) return json({ ok: true, rid2: o.rid, k2: o.k, foto: hay, doc: { tipo: String(y.tipo || ""), folio: String(y.folio || ""), fecha: String(y.fecha || ""), horaDoc: String(y.horaDoc || ""), total: Math.round(Number(y.total) || 0) } });
      if (!hay) return json({ error: "No tiene foto.", status: 404 }, 404);
      const u = await avisos.usar("dupver", correo, +env.LIMITE_DUPVER || 60, new Date().toISOString().slice(0, 10)); if (!u.ok) return json({ error: "Llegaste al límite de hoy.", status: 429 }, 429);
      const r = await graphApp(env, `/drives/${d}/items/${f.slice(2)}/content`); if (!r.ok) return json({ error: "No se pudo leer la foto.", status: r.status }, r.status === 404 ? 404 : 502);
      const mime = String(r.headers.get("Content-Type") || "image/jpeg").split(";")[0]; if (!/^image\//.test(mime)) return json({ error: "No es una imagen.", status: 415 }, 415);
      return crudo(r.body, { "Content-Type": mime, "Cache-Control": "no-store" });
    }
    if (url.pathname === "/od/rend/comparar") { /* v235: la inteligencia artificial mira las dos fotos de un posible duplicado */
      const rid = String(b.rid || ""), k = String(b.k || ""), rid2 = String(b.rid2 || rid), k2 = String(b.k2 || "");
      const metas = await avisos.rlMetas(), M = await maestrosSrv(env);
      if (!metas[rid] || metas[rid].borrado || !metas[rid2] || metas[rid2].borrado) return json({ ok: true, final: false, mismo: null, razon: "todavía no está en el servidor" });
      if (!quien.admin && !quien.contab && !puedeVer(M, metas[rid], quien)) return json({ error: "No es una rendición tuya.", status: 403 }, 403);
      const D = await avisos.odDatos([...new Set([rid, rid2])]), d1 = ((D[rid] || {}).docs || {})[k], d2 = ((D[rid2] || {}).docs || {})[k2];
      const f1 = String((d1 && d1.foto) || ""), f2 = String((d2 && d2.foto) || "");
      if (!/^a:/.test(f1) || !/^a:/.test(f2)) return json({ ok: true, final: false, mismo: null, razon: "falta una foto" });
      const clave = "cmp:" + [f1, f2].sort().join("|"), ya = await avisos.cmpLeer(clave);
      if (ya) return json({ ok: true, final: true, mismo: ya.mismo, razon: ya.razon, guardado: true });
      const u = await avisos.usar("cmp", correo, +env.LIMITE_COMPARAR || 80, new Date().toISOString().slice(0, 10));
      if (!u.ok) return json({ ok: true, final: false, mismo: null, razon: "límite de comparaciones de hoy" });
      const bajar = async f => {
        const r = await graphApp(env, `/drives/${d}/items/${f.slice(2)}/content`); if (!r.ok) throw { status: 502, error: `No se pudo leer la foto (${r.status}).` };
        const mime = String(r.headers.get("Content-Type") || "image/jpeg").split(";")[0]; if (!/^image\/(jpeg|png|webp|gif)$/.test(mime)) throw { status: 415, error: "La foto no es una imagen." };
        const ab = await r.arrayBuffer(); if (ab.byteLength > 4500000) throw { status: 413, error: "La foto es muy grande." };
        const x = new Uint8Array(ab); let s = ""; for (let i = 0; i < x.length; i += 0x8000) s += String.fromCharCode.apply(null, x.subarray(i, i + 0x8000));
        return { b64: btoa(s), mime };
      };
      let res; try { const [a1, a2] = await Promise.all([bajar(f1), bajar(f2)]); res = await compararFotos(env, a1, a2); }
      catch (e) { return json({ ok: true, final: false, mismo: null, razon: (e && e.error) || "no se pudo comparar" }); }
      await avisos.cmpGuardar(clave, { mismo: res.mismo, razon: res.razon, modelo: res.modelo, hora: new Date().toISOString() });
      return json({ ok: true, final: true, mismo: res.mismo, razon: res.razon });
    }
    if (url.pathname === "/od/rend/bajar") { /* v196 (lo usan los teléfonos que no tienen la v197): todo lo visible, con eTag */
      await conciliar(env, avisos);
      const metas = await avisos.rlMetas(), M = await maestrosSrv(env), con = (b && b.conocidos) || {};
      const vis = Object.keys(metas).filter(id => !metas[id].borrado && puedeVer(M, metas[id], quien));
      const faltan = vis.filter(id => con[id] !== metas[id].e), datos = faltan.length ? await avisos.odDatos(faltan) : {};
      return json({ ok: true, lista: vis.map(id => [id, metas[id].e]), datos });
    }
    if (url.pathname === "/od/rend/cambios") { /* v197: solo lo que cambió desde el cursor, de a PAGINA */
      await conciliar(env, avisos);
      const M = await maestrosSrv(env), v = versionVis(M), [cs, cv] = String((b && b.cursor) || "").split(":");
      const desde = cv === v && /^\d+$/.test(cs || "") ? +cs : 0;
      const pg = await avisos.rlDesde(desde, PAGINA), ver = [], fuera = [];
      for (const x of pg.lista) { if (!x.m || x.m.borrado || !puedeVer(M, x.m, quien)) { if (desde) fuera.push(x.id); } else ver.push([x.id, x.m.e]); }
      const datos = ver.length ? await avisos.odDatos(ver.map(x => x[0])) : {};
      const ultimo = pg.lista.length ? pg.lista[pg.lista.length - 1].s : (pg.mas ? desde : Math.max(desde, pg.seq));
      return json({ ok: true, completo: !desde, cambios: ver.filter(x => datos[x[0]]).map(x => [x[0], x[1], datos[x[0]]]), fuera, cursor: `${ultimo}:${v}`, mas: pg.mas });
    }
    if (url.pathname === "/sync/medida") { /* v197: cuánto tardó la sincronización en este teléfono */
      const n = x => Math.max(0, Math.min(600000, Math.round(+x || 0)));
      const partes = {}; Object.entries((b && b.partes) || {}).slice(0, 20).forEach(([k, x]) => { if (/^[a-z]{2,20}$/i.test(k)) partes[k] = n(x); });
      ctx.waitUntil(avisos.syncMedir({ hora: new Date().toISOString(), correo, ver: String((b && b.ver) || "").slice(0, 10), total: n(b && b.total), partes, cambios: n(b && b.cambios) }).catch(() => {}));
      return json({ ok: true });
    }
    if (url.pathname === "/od/medidas") { /* v197: resumen para el administrador */
      if (!quien.admin) return json({ error: "Solo el administrador." }, 403);
      const L = await avisos.syncMedidas(), med = a => { const x = a.filter(y => y >= 0).sort((p, q) => p - q); return x.length ? x[Math.floor(x.length / 2)] : null; }, p90 = a => { const x = [...a].sort((p, q) => p - q); return x.length ? x[Math.min(x.length - 1, Math.floor(x.length * 0.9))] : null; };
      const partes = {}; L.forEach(m => Object.entries(m.partes || {}).forEach(([k, x]) => (partes[k] = partes[k] || []).push(x)));
      return json({ ok: true, total: L.length, mediana: med(L.map(m => m.total)), p90: p90(L.map(m => m.total)), partes: Object.fromEntries(Object.entries(partes).map(([k, a]) => [k, med(a)])), ultimas: L.slice(-20).reverse() });
    }
    if (url.pathname === "/od/rend/leer") {
      const id = String(b.id || ""); if (!ID_OK.test(id)) return json({ error: "Id no válido." }, 400);
      const ruta = `/drives/${d}/items/${await carpetaDatos(env)}:/${encodeURIComponent(id + ".json")}`;
      const r0 = await graphApp(env, ruta + "?$select=id,eTag");
      if (r0.status === 404) return json({ error: "No está.", status: 404 }, 404);
      if (!r0.ok) return json({ error: `No se pudo leer la rendición (${r0.status}).`, status: r0.status }, 502);
      const m = await r0.json(), rc = await graphApp(env, `/drives/${d}/items/${m.id}/content`);
      if (!rc.ok) return json({ error: `No se pudo leer la rendición (${rc.status}).`, status: rc.status }, 502);
      const x = await rc.json();
      if (!puedeVer(await maestrosSrv(env), metaDe(x, m.eTag), quien)) return json({ error: "No es una rendición tuya.", status: 403 }, 403);
      return json({ ok: true, eTag: m.eTag, datos: x });
    }
    if (url.pathname === "/od/maestros/leer") {
      const ruta = `/drives/${d}/items/${await carpetaRdMae(env)}:/maestros.json`;
      const r0 = await graphApp(env, ruta + "?$select=id,eTag");
      if (r0.status === 404) return json({ ok: true, vacio: true });
      if (!r0.ok) return json({ error: `No se pudo leer la lista de colaboradores (${r0.status}).`, status: r0.status }, 502);
      const m = await r0.json(); if (b.etag && b.etag === m.eTag) return json({ ok: true, igual: true, eTag: m.eTag });
      const rc = await graphApp(env, `/drives/${d}/items/${m.id}/content`); if (!rc.ok) return json({ error: `No se pudo leer la lista de colaboradores (${rc.status}).` }, 502);
      return json({ ok: true, eTag: m.eTag, datos: await rc.json() });
    }
    if (url.pathname === "/od/permisos/leer") {
      let conf; try { conf = await idHijo(env, c.raiz, "_config", false); } catch (e) { return json({ ok: true, vacio: true }); }
      const r0 = await graphApp(env, `/drives/${d}/items/${conf}:/Permisos_app.json?$select=id,eTag`);
      if (r0.status === 404) return json({ ok: true, vacio: true });
      if (!r0.ok) return json({ error: `No se pudieron leer los permisos (${r0.status}).` }, 502);
      const m = await r0.json(), rc = await graphApp(env, `/drives/${d}/items/${m.id}/content`); if (!rc.ok) return json({ error: "No se pudieron leer los permisos." }, 502);
      const x = await rc.json(); if (!x || typeof x.personas !== "object") return json({ ok: true, vacio: true });
      if (!quien.admin) { /* solo lo de quien pide: su correo y los de su ficha de colaborador */
        let mios = [correo]; try { const M = await maestrosSrv(env); (M.colab || []).filter(k => k && k.activo !== false && correosDe(k).includes(correo)).forEach(k => correosDe(k).forEach(y => { if (!mios.includes(y)) mios.push(y); })); } catch (e) {}
        const p = {}; mios.forEach(k => { if (x.personas[k]) p[k] = x.personas[k]; });
        return json({ ok: true, eTag: m.eTag, datos: { personas: p, nombres: {}, actualizado: x.actualizado || "", por: x.por || "" } });
      }
      return json({ ok: true, eTag: m.eTag, datos: x });
    }
    if (url.pathname === "/od/archivo") {
      const id = String(b.id || ""); if (!/^01[A-Z0-9]{20,}$/i.test(id)) return json({ error: "Id no válido." }, 400);
      if (!quien.admin && !quien.contab) {
        const metas = await avisos.rlMetas(), M = await maestrosSrv(env);
        const ok = Object.values(metas).some(m => !m.borrado && (m.f || []).includes(id) && puedeVer(M, m, quien));
        if (!ok) return json({ error: "No es un archivo de una rendición tuya.", status: 403 }, 403);
      } else {
        /* v227.1: administrador y Contabilidad, solo archivos de una rendición o dentro de la carpeta Rendiciones (antes, cualquier id del drive) */
        const metas = await avisos.rlMetas();
        if (!Object.values(metas).some(m => !m.borrado && (m.f || []).includes(id))) {
          const en = await dentroDeRendiciones(env, d, id);
          if (en === null) return json({ error: "No está.", status: 404 }, 404);
          if (!en) return json({ error: "No es un archivo de Rendiciones.", status: 403 }, 403);
        }
      }
      const r = await graphApp(env, `/drives/${d}/items/${id}/content`);
      if (r.status === 404) return json({ error: "No está.", status: 404 }, 404);
      if (!r.ok) return json({ error: `No se pudo leer el archivo (${r.status}).`, status: r.status }, 502);
      return crudo(r.body, { "Content-Type": r.headers.get("Content-Type") || "application/octet-stream", "Cache-Control": "private, max-age=0" });
    }
  } catch (e) {
    return json({ error: (e && e.error) || "Error al leer de OneDrive.", status: (e && e.status) || 502 }, (e && e.status) || 502);
  }
}
let MAE_DIR = null;
async function carpetaRdMae(env) { return MAE_DIR || (MAE_DIR = await idHijo(env, RD_ROOT, "_maestros", false)); }

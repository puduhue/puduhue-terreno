/*
  Notificaciones en el teléfono (Web Push) · Puduhue Terreno
  ----------------------------------------------------------
  - Cada teléfono o computador que activa las notificaciones queda registrado aquí, asociado al correo
    de la cuenta Microsoft con que se usa la app (máximo 8 equipos por correo).
  - Los registros y las claves de envío (VAPID) se guardan en un Durable Object (almacenamiento del propio
    servidor en Cloudflare). Las claves se crean solas la primera vez; no hay que configurar nada.
  - El contenido de cada notificación va cifrado de punta a punta (RFC 8291, aes128gcm): el servicio de
    notificaciones de Google, Apple o Mozilla solo lo transporta.
*/
import { DurableObject } from "cloudflare:workers";
import { santiago, armarRecordatorios, validarAgenda, HORA_RECORDATORIOS } from "./recordatorios.js";
import { textoPago } from "./fondo.js"; /* v186: aviso del pago del reembolso */

const te = new TextEncoder();
const b64u = {
  enc(buf) { const a = new Uint8Array(buf); let s = ""; for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); },
  dec(str) { str = String(str || "").replace(/-/g, "+").replace(/_/g, "/"); while (str.length % 4) str += "="; const s = atob(str); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
};
const unir = (...xs) => { const o = new Uint8Array(xs.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of xs) { o.set(x, p); p += x.length; } return o; };
async function hkdf(salt, ikm, info, largo) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, largo * 8));
}

/* Cifrado del contenido para un equipo suscrito (RFC 8291 + RFC 8188, un solo registro) */
export async function cifrar(sub, texto) {
  const ua = b64u.dec(sub.keys.p256dh), auth = b64u.dec(sub.keys.auth);
  if (ua.length !== 65 || auth.length !== 16) throw new Error("suscripción con claves inválidas");
  const local = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", local.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, local.privateKey, 256));
  const ikm = await hkdf(auth, ecdh, unir(te.encode("WebPush: info\0"), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const k = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, k, unir(te.encode(texto), new Uint8Array([2]))));
  const rs = new Uint8Array(4); new DataView(rs.buffer).setUint32(0, 4096);
  return unir(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}

/* Firma VAPID: identifica a este servidor ante el servicio de notificaciones */
export async function firmaVapid(claves, endpoint, sujeto) {
  const h = b64u.enc(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const p = b64u.enc(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: sujeto })));
  const k = await crypto.subtle.importKey("jwk", claves.privada, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, te.encode(h + "." + p));
  return `vapid t=${h}.${p}.${b64u.enc(s)}, k=${claves.publica}`;
}

export async function enviarUno(claves, sub, datos, sujeto) {
  const body = await cifrar(sub, JSON.stringify(datos));
  const r = await fetch(sub.endpoint, { method: "POST", body, headers: { Authorization: await firmaVapid(claves, sub.endpoint, sujeto), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "172800", Urgency: "normal" } });
  let detalle = ""; if (!r.ok) { try { detalle = (await r.text()).slice(0, 200); } catch (e) {} }
  return { estado: r.status, detalle };
}

const MAX_EQUIPOS = 8;
const okEndpoint = u => { try { const x = new URL(u); return x.protocol === "https:"; } catch (e) { return false; } };

/* Almacenamiento: un solo objeto para toda la empresa (el volumen es bajo) */
import { flCrear, flLeer, flPdf, flFirmar, flEstado, flAnular, flRecibida, flLimpiar } from "./firma.js";
export class Avisos extends DurableObject {
  /* v154: firma por link (ver firma.js) */
  async flCrear(d) { return flCrear(this.ctx.storage, d); }
  async flLeer(t) { return flLeer(this.ctx.storage, t); }
  async flPdf(t) { return flPdf(this.ctx.storage, t); }
  async flFirmar(t, d, ahora) { return flFirmar(this.ctx.storage, t, d, ahora); }
  async flEstado(links) { return flEstado(this.ctx.storage, links); }
  async flAnular(t) { return flAnular(this.ctx.storage, t); }
  async flRecibida(t) { return flRecibida(this.ctx.storage, t); }
  async flLimpiar() { return flLimpiar(this.ctx.storage); }
  async claves() {
    let c = await this.ctx.storage.get("vapid");
    if (!c) {
      const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
      c = { privada: await crypto.subtle.exportKey("jwk", k.privateKey), publica: b64u.enc(await crypto.subtle.exportKey("raw", k.publicKey)), creada: new Date().toISOString() };
      await this.ctx.storage.put("vapid", c);
    }
    return c;
  }
  async clavePublica() { return (await this.claves()).publica; }
  async equipos(correo) { return (await this.ctx.storage.get("s:" + correo)) || []; }
  async suscribir(correo, sub, equipo) {
    const l = (await this.equipos(correo)).filter(x => x.endpoint !== sub.endpoint);
    l.push({ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }, equipo: String(equipo || "").slice(0, 80), desde: new Date().toISOString() });
    while (l.length > MAX_EQUIPOS) l.shift();
    await this.ctx.storage.put("s:" + correo, l);
    return l.length;
  }
  async quitar(correo, endpoint) {
    const l = (await this.equipos(correo)).filter(x => x.endpoint !== endpoint);
    if (l.length) await this.ctx.storage.put("s:" + correo, l); else await this.ctx.storage.delete("s:" + correo);
    return l.length;
  }
  async enviar(correos, datos, sujeto, rd) {
    const c = await this.claves(); const res = { enviadas: 0, sinEquipos: [], fallas: [] };
    const ag = await this.leerAgenda(); /* v139: cada notificación lleva el número del ícono de esa persona */
    for (const correo of correos) {
      const l = await this.equipos(correo); if (!l.length) { res.sinEquipos.push(correo); continue; }
      const quedan = [], d = conInsignia(datos, insigniaDe(ag, correo, rd));
      for (const s of l) {
        let r; try { r = await enviarUno(c, s, d, sujeto); } catch (e) { r = { estado: 0, detalle: String(e && e.message || e) }; }
        if (r.estado === 404 || r.estado === 410) continue;           // el equipo ya no existe: se borra
        quedan.push(s);
        if (r.estado >= 200 && r.estado < 300) res.enviadas++; else res.fallas.push({ correo, estado: r.estado, detalle: r.detalle });
      }
      if (quedan.length !== l.length) { if (quedan.length) await this.ctx.storage.put("s:" + correo, quedan); else await this.ctx.storage.delete("s:" + correo); }
    }
    return res;
  }
  /* v134 (M-20, M-21): cuenta los usos de cada persona en el día (de Santiago); ok=false si ya llegó al tope */
  async usar(tipo, correo, tope, fecha) {
    const k = "lim:" + tipo; let x = (await this.ctx.storage.get(k)) || null;
    if (!x || x.fecha !== fecha) x = { fecha, n: {} };
    const n = x.n[correo] || 0; if (n >= tope) return { ok: false, n };
    x.n[correo] = n + 1; await this.ctx.storage.put(k, x); return { ok: true, n: n + 1 };
  }
  /* v136 (A-09): pedidos desde la dirección antigua de la app */
  /* v243: avisos de «No cumple» del check list de ordeña (servidor/ordena.js) */
  async ordAvLeer() { const L = await this.ctx.storage.get("ord:av:para"); return Array.isArray(L) ? L : null; } /* v243.2: null = nunca se cambió desde la app */
  async ordAvGuardar(L) { await this.ctx.storage.put("ord:av:para", L); return L; }
  async ordNuevos(ids, salaId, fecha, tope) {
    const vistos = (await this.ctx.storage.get("ord:av:vistos")) || {}, kd = "ord:av:n:" + salaId + ":" + fecha, n = (await this.ctx.storage.get(kd)) || 0;
    const nuevos = ids.filter(id => !vistos[id]).slice(0, Math.max(0, tope - n)); if (!nuevos.length) return [];
    const ahora = Date.now(); for (const id of nuevos) vistos[id] = ahora;
    for (const [id, t] of Object.entries(vistos)) if (ahora - t > 20 * 864e5) delete vistos[id]; /* se olvidan a los 20 días */
    await this.ctx.storage.put("ord:av:vistos", vistos); await this.ctx.storage.put(kd, n + nuevos.length); return nuevos;
  }
  /* v243.12: los últimos avisos de «No cumple» (Permisos › Ordeña muestra si llegaron) e informe de generadores de los viernes */
  async ordLogAnotar(e) { const L = (await this.ctx.storage.get("ord:av:log")) || []; L.push(e); while (L.length > 20) L.shift(); await this.ctx.storage.put("ord:av:log", L); return L.length; }
  async ordLog() { return (await this.ctx.storage.get("ord:av:log")) || []; }
  async ordEquipos(correos) { const o = {}; for (const c of correos || []) o[c] = (await this.equipos(c)).length; return o; }
  async ordGenHecho(fecha) { return (await this.ctx.storage.get("ord:gen:hecho")) === fecha; }
  async ordGenMarcar(fecha, info) { await this.ctx.storage.put("ord:gen:hecho", fecha); await this.ctx.storage.put("ord:gen:ult", info); return info; }
  async ordGenUlt() { return (await this.ctx.storage.get("ord:gen:ult")) || null; }
  async contarAntiguo(fecha) { const x = (await this.ctx.storage.get("antiguo")) || { total: 0, desde: fecha, dias: {} }; x.total++; x.ultimo = fecha; x.dias[fecha] = (x.dias[fecha] || 0) + 1;
    const ks = Object.keys(x.dias).sort(); while (ks.length > 30) delete x.dias[ks.shift()]; await this.ctx.storage.put("antiguo", x); return x.total; }
  /* v194: avisos de las reglas de Rendiciones (rendod.js): los últimos 300, para revisar antes de pasar a «bloquear» */
  async odAnotar(e, ahora = Date.now()) { const L = (await this.ctx.storage.get("od:avisos")) || []; L.push(e); while (L.length > 300) L.shift(); await this.ctx.storage.put("od:avisos", L);
    /* v195.1: ¿toca avisar al administrador? Como máximo una notificación cada 30 minutos; la siguiente dice cuántos hubo entremedio */
    const p = (await this.ctx.storage.get("od:push")) || { hora: 0, sin: 0 }; p.sin++;
    if (ahora - p.hora < 30 * 60000) { await this.ctx.storage.put("od:push", p); return { total: L.length, avisar: false }; }
    const n = p.sin; await this.ctx.storage.put("od:push", { hora: ahora, sin: 0 }); return { total: L.length, avisar: true, n }; }
  async odLeer() { return (await this.ctx.storage.get("od:avisos")) || []; }
  /* v196: cada rendición guardada (rl:d:<id>) para leerla por el servidor (rendlee.js) */
  /* v197: registro de cambios de Rendiciones (como las apps grandes: «dame lo que cambió desde el cambio N»).
     rl:m:<id> = { e, c, pc, rut, j, f, s } (o { borrado: true, s }) · rl:d:<id> = la rendición · rl:s:<seq> = id · rl:seq = último número.
     Cada cambio recibe un número nuevo y borra su número anterior, así el registro tiene una entrada por rendición (más las borradas). */
  async rlMetas() { const m = await this.ctx.storage.list({ prefix: "rl:m:" }); const o = {}; for (const [k, v] of m) o[k.slice(5)] = v; return o; }
  async rlAplicar(cambios) {
    let seq = (await this.ctx.storage.get("rl:seq")) || 0; const S = this.ctx.storage, n = x => String(x).padStart(12, "0");
    /* v243.4: el orden importa (si algo se corta a medias): el número, los datos, el lugar en el registro y al final el índice con la
       versión. Antes el índice iba antes que los datos: si se cortaba ahí, quedaba la versión correcta sin datos y nadie la recibía. */
    for (const [id, c] of Object.entries(cambios || {})) {
      const prev = await S.get("rl:m:" + id);
      if (!c && (!prev || prev.borrado)) continue;
      seq++; await S.put("rl:seq", seq);
      if (!c) await S.delete("rl:d:" + id); else await S.put("rl:d:" + id, c.data);
      await S.put("rl:s:" + n(seq), id);
      await S.put("rl:m:" + id, c ? { ...c.meta, s: seq } : { borrado: true, s: seq });
      if (prev && prev.s && prev.s !== seq) await S.delete("rl:s:" + n(prev.s));
    }
    await S.put("rl:seq", seq); try { await this.avisarQuitados(cambios); } catch (e) {} /* v235 */ return seq;
  }
  /* v243.4: las que quedaron a medias: índice sin datos, o sin su lugar en el registro de cambios (conciliar las vuelve a leer) */
  async rlRevisar(metas) {
    const S = this.ctx.storage, n = x => String(x).padStart(12, "0"), out = [];
    for (const [id, m] of Object.entries(metas || {})) {
      if (!m || m.borrado) continue;
      if (!m.s || (await S.get("rl:s:" + n(m.s))) !== id || (await S.get("rl:d:" + id)) == null) out.push(id);
    }
    return out;
  }
  /* v235: documentos quitados por repetidos (r.quitados): una notificación a quien rinde, una vez por documento y solo si se
     quitó hace menos de 7 días. Sirve también cuando se quitan directo en OneDrive (llega por conciliar). */
  async avisarQuitados(cambios) {
    const S = this.ctx.storage, vistos = new Set((await S.get("quit:vistos")) || []); let nuevos = 0;
    const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
    for (const [id, c] of Object.entries(cambios || {})) {
      const x = c && c.data; if (!x || x.anulada || !Array.isArray(x.quitados)) continue;
      const L = x.quitados.filter(q => q && q.k && !vistos.has(id + "|" + q.k) && Date.now() - Date.parse(q.fecha || 0) < 7 * 864e5);
      if (!L.length) continue; L.forEach(q => vistos.add(id + "|" + q.k)); nuevos++;
      const para = [...new Set([x.cuenta, x.persona && x.persona.correo].map(s => String(s || "").trim().toLowerCase()).filter(s => /@puduhue\.cl$/.test(s)))];
      if (!para.length) continue;
      const tot = L.reduce((s, q) => s + (Math.round(+((q.doc || {}).total)) || 0), 0), m = /^(\d{4})-(\d{2})$/.exec(String(x.periodo || ""));
      const titulo = L.length === 1 ? "Se quitó un documento repetido" : `Se quitaron ${L.length} documentos repetidos`;
      const texto = `De tu rendición${m ? " de " + MES[+m[2] - 1] : ""}: estaban dos veces${tot ? " ($" + String(tot).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + ")" : ""}. Toca para ver las fotos.`;
      await this.enviar(para, { titulo, texto, url: "./?rd=" + encodeURIComponent(id), etiqueta: "quit-" + id }, sujetoDe());
    }
    if (nuevos) await S.put("quit:vistos", [...vistos].slice(-3000));
    return nuevos;
  }
  async cmpLeer(k) { return /^cmp:/.test(k) ? (await this.ctx.storage.get(k)) || null : null; }
  async cmpGuardar(k, v) { if (/^cmp:/.test(k)) await this.ctx.storage.put(k, v); }
  async rlDesde(cursor, limite) {
    const n = x => String(x).padStart(12, "0"), L = await this.ctx.storage.list({ prefix: "rl:s:", start: "rl:s:" + n((+cursor || 0) + 1), limit: limite + 1 });
    const filas = [...L], mas = filas.length > limite, usar = filas.slice(0, limite), out = [];
    for (const [k, id] of usar) out.push({ id, s: +k.slice(5), m: await this.ctx.storage.get("rl:m:" + id) });
    return { lista: out, mas, seq: (await this.ctx.storage.get("rl:seq")) || 0 };
  }
  /* v232: índice compacto de los documentos de todas las rendiciones (duplicados entre personas); se rehace cuando cambia rl:seq */
  async rlDocs() { const seq = (await this.ctx.storage.get("rl:seq")) || 0; if (this._rld && this._rld.seq === seq) return this._rld.L;
    const m = await this.ctx.storage.list({ prefix: "rl:d:" }), L = [];
    for (const [k, r] of m) { if (!r || r.anulada) continue; const p = r.persona || {};
      L.push({ id: k.slice(5), n: String(p.nombre || ""), pc: String(p.correo || r.cuenta || "").toLowerCase(), per: String(r.periodo || ""), est: String(r.estado || ""), env: String(r.enviada || ""),
        d: Object.values(r.docs || {}).map(x => [String(x.k || ""), String(x.tipo || ""), String(x.rut || ""), String(x.folio || ""), String(x.fecha || ""), Math.round(Number(x.total) || 0), String(x.creado || ""), String(x.horaDoc || "")]) }); } /* v243.3: la hora impresa */
    this._rld = { seq, L }; return L; }
  async rlEstado() { return { seq: (await this.ctx.storage.get("rl:seq")) || 0, lista: (await this.ctx.storage.get("rl:lista")) || 0 }; }
  async rlListado(t) { await this.ctx.storage.put("rl:lista", t); await this.ctx.storage.delete("rl:idx"); /* el índice de la v196 ya no se usa */ }
  /* v197: medidas de la sincronización que mandan los teléfonos (las últimas 500) */
  async syncMedir(x) { const L = (await this.ctx.storage.get("sync:medidas")) || []; L.push(x); while (L.length > 500) L.shift(); await this.ctx.storage.put("sync:medidas", L); }
  async syncMedidas() { return (await this.ctx.storage.get("sync:medidas")) || []; }
  async odDatos(ids) { const out = {}; for (const id of ids || []) { const x = await this.ctx.storage.get("rl:d:" + id); if (x) out[id] = x; } return out; }
  async leerAntiguo() { const x = await this.ctx.storage.get("antiguo"); return x ? { total: x.total, desde: x.desde, ultimo: x.ultimo } : { total: 0 }; }
  /* v141.1 (M-26): cómo llega la sesión (api: permiso propio; graph: token de Graph), por día, con huellas de correo (no correos) */
  async contarSesion(modo, correo, fecha, ver = "") {
    if (modo !== "api" && modo !== "graph") return;
    const h = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(correo || "").toLowerCase())))).slice(0, 6).map(b => b.toString(16).padStart(2, "0")).join("");
    const x = (await this.ctx.storage.get("sesiones")) || { desde: fecha, api: {}, graph: {} };
    const d = x[modo][fecha] || (x[modo][fecha] = { n: 0, p: [] }); d.n++; if (!d.p.includes(h)) d.p.push(h);
    /* v217: la última versión de la app de cada persona (por huella); sin versión = anterior a la v217 */
    const vs = x.ver || (x.ver = {}); vs[h] = { v: ver || "anterior", f: fecha };
    for (const k of Object.keys(vs)) if (vs[k].f < new Date(Date.parse(fecha + "T12:00:00Z") - 30 * 864e5).toISOString().slice(0, 10)) delete vs[k];
    for (const m of ["api", "graph"]) { const ks = Object.keys(x[m]).sort(); while (ks.length > 30) delete x[m][ks.shift()]; }
    await this.ctx.storage.put("sesiones", x);
  }
  async leerSesiones(hoy) {
    const x = await this.ctx.storage.get("sesiones"); if (!x) return null;
    const desde7 = new Date(Date.parse(hoy + "T12:00:00Z") - 6 * 864e5).toISOString().slice(0, 10), r = { desde: x.desde };
    for (const m of ["api", "graph"]) { const ds = Object.keys(x[m]).filter(f => f >= desde7), p = new Set(); let n = 0;
      ds.forEach(f => { n += x[m][f].n; x[m][f].p.forEach(h => p.add(h)); });
      r[m] = { pedidos7: n, personas7: p.size, ultimo: Object.keys(x[m]).sort().pop() || null }; }
    const v7 = {}; Object.values(x.ver || {}).filter(y => y.f >= desde7).forEach(y => { v7[y.v] = (v7[y.v] || 0) + 1; }); r.versiones7 = v7; /* v217 */
    return r;
  }
  /* v142: resultado de la revisión diaria de la clave de Claude; aviso al administrador si falla (una vez al día) y al volver */
  async leerClaude() { return (await this.ctx.storage.get("claude")) || null; }
  async registrarClaude(res, admins, sujeto, fecha) {
    const prev = await this.leerClaude();
    const temporales = res.estado === "temporal" ? ((prev && prev.temporales) || 0) + 1 : 0;
    const alerta = !["ok", "temporal"].includes(res.estado) || temporales >= 3;
    const x = { estado: res.estado, detalle: res.detalle, fecha, hora: new Date().toISOString(), temporales, alerta, desde: alerta ? ((prev && prev.alerta && prev.desde) || fecha) : null };
    let aviso = null;
    if (alerta) aviso = { titulo: "Revisar la clave de Claude", texto: res.detalle + " Mientras tanto, la lectura de boletas no funciona." };
    else if (prev && prev.alerta && res.estado === "ok") aviso = { titulo: "La clave de Claude volvió a funcionar", texto: "La lectura de boletas funciona de nuevo." };
    if (aviso && admins.length) { try { const r = await this.enviar(admins, { ...aviso, url: "./", etiqueta: "clave-claude" }, sujeto); x.avisados = r.enviadas; } catch (e) { x.avisados = 0; } }
    await this.ctx.storage.put("claude", x);
    return x;
  }
  /* v84: agenda de pendientes que deja la app y recordatorios diarios */
  async guardarAgenda(ag) { await this.ctx.storage.put("agenda", ag); return { aprobar: ag.aprobar.length, enviar: ag.enviar.length }; }
  async leerAgenda() { return (await this.ctx.storage.get("agenda")) || null; }
  /* v94: lista de colaboradores (correo → RUT) para el saldo del fondo por rendir; la publica Contabilidad */
  async guardarPadron(p) { await this.ctx.storage.put("fondo:padron", p); return true; }
  async leerPadron() { return (await this.ctx.storage.get("fondo:padron")) || null; }
  /* v186: avisos del pago del reembolso. «pagos» guarda las claves de los pagos ya vistos (los de los últimos 60 días). La primera
     vez solo toma nota; después avisa los nuevos a los correos de la persona, si Contabilidad muestra el saldo a cada persona. */
  async estadoPagos() { const x = await this.ctx.storage.get("pagos"); return x ? { desde: x.desde, hora: x.hora, vistos: (x.k || []).length, ultimo: x.ultimo || null } : null; }
  async avisarPagos(eventos, correos, activo, sujeto, fecha) {
    const st = await this.ctx.storage.get("pagos"), vistos = new Set(st ? st.k || [] : []);
    const nuevos = st ? eventos.filter(e => !vistos.has(e.k)) : [];
    const res = { fecha, pagos: eventos.length, nuevos: nuevos.length, avisos: 0, enviadas: 0, sinEquipos: 0, primera: !st, activo: !!activo };
    if (activo && nuevos.length) {
      const por = {}; for (const e of nuevos) (por[e.rut] = por[e.rut] || []).push(e);
      for (const [rut, L] of Object.entries(por)) {
        const para = (correos && correos[rut]) || []; if (!para.length) continue;
        const n = textoPago(L), r = await this.enviar(para, { titulo: n.titulo, texto: n.texto, url: "./?rdtab=mias", etiqueta: "pago-reembolso" }, sujeto);
        res.avisos++; res.enviadas += r.enviadas; res.sinEquipos += r.sinEquipos.length;
      }
    }
    await this.ctx.storage.put("pagos", { desde: st ? st.desde : fecha, hora: new Date().toISOString(), k: eventos.map(e => e.k), ultimo: res.avisos ? { fecha, avisos: res.avisos, enviadas: res.enviadas } : (st && st.ultimo) || null });
    return res;
  }
  async estadoRec() { const a = await this.leerAgenda(); return { agenda: a ? a.generado : null, ultimo: (await this.ctx.storage.get("rec:ultimo")) || null }; }
  async correrRecordatorios(sujeto, cuando, forzar) {
    const ahora = new Date(cuando || Date.now()), s = santiago(ahora);
    if (!forzar) {
      if (s.hora !== HORA_RECORDATORIOS) return { omitido: "fuera de horario" };
      const u = await this.ctx.storage.get("rec:ultimo"); if (u && u.fecha === s.fecha) return { omitido: "ya se enviaron hoy" };
    }
    const ag = await this.leerAgenda(); let res;
    if (!ag) res = { fecha: s.fecha, nota: "todavía no hay agenda" };
    else if (Date.now() - Date.parse(ag.generado) > 7 * 864e5) res = { fecha: s.fecha, nota: "agenda de hace más de 7 días: no se envió nada" };
    else {
      const { notificaciones } = armarRecordatorios(ag, ahora); let enviadas = 0, sinEquipos = 0;
      for (const n of notificaciones) { const r = await this.enviar([n.para], { titulo: n.titulo, texto: n.texto, url: n.url, etiqueta: n.etiqueta }, sujeto); enviadas += r.enviadas; sinEquipos += r.sinEquipos.length; }
      res = { fecha: s.fecha, notificaciones: notificaciones.length, enviadas, sinEquipos };
    }
    res.hora = new Date().toISOString(); await this.ctx.storage.put("rec:ultimo", res); return res;
  }
  /* lo que saldría el próximo día hábil a las 9:00 (hoy, si todavía no es esa hora) */
  async proximos() {
    const ag = await this.leerAgenda(); let t = Date.now();
    for (let k = 0; k < 8; k++) { const s = santiago(new Date(t)); if (s.dow <= 5 && (k > 0 || s.hora <= HORA_RECORDATORIOS)) break; t += 864e5; }
    const r = armarRecordatorios(ag, new Date(t));
    return { agenda: ag ? { generado: ag.generado, aprobar: ag.aprobar.length, enviar: ag.enviar.length } : null, fecha: r.hoy.fecha, notificaciones: r.notificaciones };
  }
}
/* v139: número del ícono de la app: rendiciones que la persona debe aprobar o revisar, más las suyas devueltas, según la agenda
   que publica Contabilidad (v84, v134). Como la agenda puede estar atrasada, la rendición de la notificación (rd: {rid, pendiente})
   se cuenta como pendiente o se descuenta según el aviso. Sin agenda o con una de más de 7 días no se manda (null). */
export function insigniaDe(ag, correo, rd) {
  if (!ag || !(Date.now() - Date.parse(ag.generado) <= 7 * 864e5)) return null;
  const c = String(correo || "").toLowerCase(), es = x => Array.isArray(x.para) && x.para.includes(c), ids = new Set();
  (ag.aprobar || []).filter(es).forEach(x => ids.add(String(x.rid)));
  (ag.enviar || []).filter(x => x.estado === "observada" && es(x)).forEach(x => ids.add(String(x.rid)));
  if (rd && rd.rid) { if (rd.pendiente) ids.add(String(rd.rid)); else ids.delete(String(rd.rid)); }
  return ids.size;
}
export const conInsignia = (datos, n) => n === null || n === undefined ? datos : { ...datos, insignia: n };
/* títulos que piden algo a quien recibe la notificación (aprobar, revisar o corregir); «Tu rendición fue aprobada» solo informa */
export const TITULOS_PENDIENTE = ["Rendición por aprobar", "Rendición corregida por aprobar", "Rendición para revisión contable", "Rendición corregida para revisión contable", "Tu rendición fue devuelta", "Fondo por aprobar", "Fondo por contabilizar"]; /* v243.11: fondos */
export const sujetoDe = () => "https://puduhue.github.io/puduhue-terreno/"; /* contacto que ven los servicios de notificaciones */
export const objetoAvisos = env => env.AVISOS.get(env.AVISOS.idFromName("puduhue"));

/* Rutas /push/... (la sesión Microsoft ya fue verificada: llega el correo de quien pide) */
/* v134 (M-20): títulos que usa la app (rdCorreo en modulos/rendiciones.js); otros no se envían */
export const TITULOS_PUSH = ["Rendición por aprobar", "Rendición corregida por aprobar", "Rendición para revisión contable", "Rendición corregida para revisión contable", "Tu rendición fue devuelta", "Tu rendición fue aprobada",
  "Fondo por aprobar", "Fondo por contabilizar", "Solicitud de fondo rechazada", "Te pagaron el fondo"]; /* v243.11: los fondos pedidos en la app (antes el servidor las rechazaba y solo llegaba el correo) */
export async function rutasPush(req, env, url, correo, json, admin, esContab) {
  if (!url.pathname.startsWith("/push/")) return null;
  if (!env.AVISOS) return json({ error: "Las notificaciones no están configuradas en el servidor." }, 500);
  const obj = objetoAvisos(env);
  const dominio = "@" + (env.DOMINIO || "puduhue.cl").toLowerCase();
  const sujeto = sujetoDe(env);
  const cuerpo = async () => { try { return await req.json(); } catch (e) { return null; } };
  const p = url.pathname.slice(6);
  if (p === "clave") return json({ ok: true, clave: await obj.clavePublica() });
  if (p === "recordatorios" && req.method === "GET") { if (!admin) return json({ error: "Solo el administrador de la app." }, 403); return json({ ok: true, estado: await obj.estadoRec(), proximos: await obj.proximos() }); }
  if (p === "estado") return json({ ok: true, equipos: (await obj.equipos(correo)).map(x => ({ equipo: x.equipo, desde: x.desde, endpoint: x.endpoint })) });
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
  const b = await cuerpo(); if (!b) return json({ error: "Cuerpo inválido." }, 400);
  if (p === "suscribir") {
    const s = b.suscripcion || {};
    if (!okEndpoint(s.endpoint) || !s.keys || !s.keys.p256dh || !s.keys.auth) return json({ error: "Suscripción inválida." }, 400);
    return json({ ok: true, equipos: await obj.suscribir(correo, s, b.equipo) });
  }
  if (p === "agenda") {
    if (!(esContab ? await esContab() : admin)) return json({ error: "Solo Contabilidad o el administrador publican la agenda de recordatorios." }, 403); /* v134 (M-20) */
    return json({ ok: true, ...(await obj.guardarAgenda(validarAgenda(b, dominio))) });
  }
  if (p === "recordatorios") {
    if (!admin) return json({ error: "Solo el administrador de la app." }, 403);
    const pr = await obj.proximos(); let enviadas = 0;
    for (const n of pr.notificaciones.slice(0, 6)) { const r = await obj.enviar([correo], { titulo: "Prueba · " + n.titulo, texto: n.texto, url: n.url, etiqueta: "prueba-" + n.etiqueta + "-" + enviadas }, sujeto); enviadas += r.enviadas; }
    return json({ ok: true, fecha: pr.fecha, notificaciones: pr.notificaciones.length, enviadas });
  }
  if (p === "quitar") return json({ ok: true, equipos: await obj.quitar(correo, String(b.endpoint || "")) });
  if (p === "prueba") {
    const r = await obj.enviar([correo], { titulo: "Notificaciones activadas", texto: "Así te avisará Puduhue Terreno cuando tengas algo por revisar.", url: "./", etiqueta: "prueba" }, sujeto);
    return json({ ok: true, ...r });
  }
  if (p === "enviar") {
    const para = [...new Set((Array.isArray(b.para) ? b.para : []).map(x => String(x || "").trim().toLowerCase()).filter(x => x.endsWith(dominio)))].slice(0, 15);
    if (!para.length) return json({ ok: true, enviadas: 0, sinEquipos: [], fallas: [] });
    const titulo = String(b.titulo || "").slice(0, 80), texto = String(b.texto || "").slice(0, 240);
    if (!titulo) return json({ error: "Falta el título." }, 400);
    if (!TITULOS_PUSH.includes(titulo)) return json({ error: "Título de notificación no permitido." }, 400); /* v134 (M-20) */
    { const tope = +env.LIMITE_NOTIFICACIONES || 40, u = await obj.usar("push", correo, tope, santiago().fecha);
      if (!u.ok) return json({ error: `Llegaste al límite de ${tope} notificaciones de hoy; los avisos por correo sí salen.` }, 429); }
    const u = String(b.url || "./"); const destino = /^\.\/(\?[\w=&%.-]*)?$/.test(u) ? u : "./";
    const etiqueta = String(b.etiqueta || "").slice(0, 60), mr = /^rd-(.+)$/.exec(etiqueta); /* v139: la rendición avisada cuenta en el número del ícono */
    const r = await obj.enviar(para, { titulo, texto, url: destino, etiqueta, de: correo }, sujeto, mr ? { rid: mr[1], pendiente: TITULOS_PENDIENTE.includes(titulo) } : null);
    return json({ ok: true, ...r });
  }
  return json({ error: "Ruta no encontrada." }, 404);
}

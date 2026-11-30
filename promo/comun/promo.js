// Promo para organizadores de torneos: utilidades compartidas por las escenas y el panel.
'use strict';

const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.warleagueplanner.app';
const DISCORD_DEFECTO = 'https://discord.gg/eChkZZNhk'; // el de qr-discord.svg
const IDS_TARJETAS = ['llave', 'coordinar', 'sala', 'resultados', 'comunidad', 'stream', 'reglas', 'gratis'];

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Las frases de mensajes.json pueden traer <b>…</b>; todo lo demás se escapa.
const conNegrita = (s) => esc(s).replace(/&lt;b&gt;/g, '<b>').replace(/&lt;\/b&gt;/g, '</b>');

// ---------- Textos (comun/mensajes.json) ----------
let MSG = null;
const mensajesListos = fetch('../comun/mensajes.json?v=' + Date.now(), { cache: 'no-store' })
  .then((r) => r.json()).then((m) => (MSG = m)).catch(() => null);

// ---------- Íconos propios (SVG, trazo) ----------
const ICONOS = {
  llave: '<path d="M8 12h18v20H8M26 22h14v22M8 56h18v20H8M26 66h14V44M40 44h18"/><path d="M62 32h18v9a9 9 0 0 1-18 0zM71 50v8M64 62h14"/>',
  equipo: '<circle cx="44" cy="26" r="11"/><path d="M24 70c0-12 9-21 20-21s20 9 20 21"/><circle cx="18" cy="34" r="8"/><path d="M4 66c0-9 6-15 14-15"/><circle cx="70" cy="34" r="8"/><path d="M84 66c0-9-6-15-14-15"/>',
  dado: '<rect x="14" y="14" width="60" height="60" rx="10"/><circle cx="30" cy="30" r="3"/><circle cx="58" cy="30" r="3"/><circle cx="44" cy="44" r="3"/><circle cx="30" cy="58" r="3"/><circle cx="58" cy="58" r="3"/>',
  camara: '<path d="M10 28h14l6-9h24l6 9h14v42H10z"/><circle cx="44" cy="48" r="13"/><path d="M58 76l8 7 14-16" stroke="var(--amarillo)"/>',
  discord: '<path d="M12 18h64v40H40L22 72V58H12z"/><path d="M30 38h4M44 38h4M58 38h4" stroke-width="5"/>',
  vivo: '<circle cx="44" cy="44" r="7"/><path d="M28 28a22 22 0 0 0 0 32M60 28a22 22 0 0 1 0 32M16 16a38 38 0 0 0 0 56M72 16a38 38 0 0 1 0 56"/>',
  ajustes: '<path d="M12 22h40M68 22h8M12 44h12M40 44h36M12 66h32M60 66h16"/><circle cx="60" cy="22" r="7"/><circle cx="32" cy="44" r="7"/><circle cx="52" cy="66" r="7"/>',
  gratis: '<path d="M46 10h28v28L40 72 12 44z"/><circle cx="62" cy="22" r="4"/>'
};
function icono(nombre, tam = 88) {
  return `<svg class="ico" viewBox="0 0 88 88" width="${tam}" height="${tam}" aria-hidden="true">${ICONOS[nombre] || ICONOS.llave}</svg>`;
}

// ---------- QR ----------
// Play y el Discord por defecto usan los SVG guardados; si cambias el Discord en el panel, se genera aquí mismo.
function qrHtml(url) {
  if (url === PLAY_URL) return '<img src="../comun/qr-play.svg" alt="">';
  if (!url || url === DISCORD_DEFECTO || typeof qrcode !== 'function') return '<img src="../comun/qr-discord.svg" alt="">';
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}
const discordCorto = (url) => String(url || DISCORD_DEFECTO).replace(/^https:\/\//, '');

// ---------- Carrusel: tarjetas activas + pasos + cierre ----------
function tarjetasActivas(estado) {
  const ocultas = new Set(estado?.config?.ocultas || []);
  return (MSG?.tarjetas || []).filter((t) => !ocultas.has(t.id));
}
function diapositivas(estado) {
  const seg = Math.max(4, Number(estado?.config?.seg) || 7) * 1000;
  return [
    ...tarjetasActivas(estado).map((t) => ({ tipo: 'tarjeta', id: t.id, t, dur: seg })),
    { tipo: 'pasos', id: 'pasos', dur: seg * 2 },
    { tipo: 'cierre', id: 'cierre', dur: seg * 2 }
  ];
}
// Qué diapositiva toca ahora: arranca en carrusel.i desde carrusel.desde y avanza sola (sin escribir en Supabase).
function posicion(estado, ahora = Date.now()) {
  const lista = diapositivas(estado), c = estado?.carrusel || {};
  let i = ((Number(c.i) || 0) % lista.length + lista.length) % lista.length;
  if (c.pausa) return { i, d: lista[i], pasado: 0, lista, pausa: true };
  let t = Math.max(0, ahora - (Number(c.desde) || ahora));
  const vuelta = lista.reduce((s, d) => s + d.dur, 0);
  t %= vuelta;
  while (t >= lista[i].dur) { t -= lista[i].dur; i = (i + 1) % lista.length; }
  return { i, d: lista[i], pasado: t, lista, pausa: false };
}
function nombreDiapo(d) {
  if (!d) return '';
  if (d.tipo === 'pasos') return 'Cómo ser creador';
  if (d.tipo === 'cierre') return 'Cierre + QR';
  return d.t.pregunta;
}

// ---------- Banner de gameplay ----------
// Sale solo a hora fija (cada N minutos según el reloj: :00, :10, :20…) y cuando aprietas «Lanzar ahora».
// Como depende de la hora y no de cuándo cargó la fuente, recargar OBS no lo reinicia.
function bannerAhora(estado, ahora = Date.now()) {
  const c = estado?.config || {}, g = estado?.gameplay || {};
  const dur = Math.max(10, Number(c.durSeg) || 30) * 1000, cada = Math.max(1, Number(c.cadaMin) || 10) * 60000;
  const quitado = Number(g.quitado) || 0, auto = c.auto !== false;
  const ventanas = [];
  if (auto) { const ini = ahora - (ahora % cada); ventanas.push({ ini, clave: 'a' + ini, idx: Math.floor(ahora / cada) }); }
  const desde = Number(g.desde) || 0;
  if (desde) ventanas.push({ ini: desde, clave: 'm' + desde, idx: Number(g.n) || 0 });
  const activo = ventanas.filter((v) => ahora >= v.ini - 3000 && ahora < v.ini + dur && v.ini > quitado).sort((a, b) => b.ini - a.ini)[0] || null;
  return { activo, dur, proximo: auto ? ahora - (ahora % cada) + cada : null };
}

// ---------- Imagen opcional en el marco de celular ----------
// Prueba los nombres en orden y usa el primero que exista en comun/img/app/. Devuelve una promesa con el nombre o null.
const _cacheImg = new Map();
function existeImg(nombre) {
  if (!_cacheImg.has(nombre)) {
    _cacheImg.set(nombre, new Promise((ok) => {
      const im = new Image();
      im.onload = () => ok(true); im.onerror = () => ok(false);
      im.src = '../comun/img/app/' + nombre;
    }));
  }
  return _cacheImg.get(nombre);
}
async function primeraImg(nombres = []) {
  for (const n of nombres) if (await existeImg(n)) return n;
  return null;
}
function fondoOpcional() {
  const capa = $('.fondo-img');
  if (!capa) return;
  const im = new Image();
  im.onload = () => { capa.style.backgroundImage = 'url(../comun/img/fondo.jpg)'; capa.classList.add('ok'); };
  im.src = '../comun/img/fondo.jpg';
}

// ---------- Conexión con Supabase (misma clave que /live, /mistel y /copa) ----------
const SUPABASE_URL = 'https://xkbsmpeqpezpzexiwfud.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_JB3Fy272a8T03Pipj7sExA_ecHOXT44'; // clave pública (la misma de la app)
const PARAMS = new URLSearchParams(location.search);
const CLAVE = PARAMS.get('clave') || '';
// Solo para pruebas en el PC: ?api=http://localhost:8787 (se ignora fuera de localhost)
const API = (location.hostname === 'localhost' && PARAMS.get('api')) || SUPABASE_URL + '/rest/v1/rpc';
if (PARAMS.has('captura')) document.documentElement.classList.add('captura');

async function llamar(funcion, cuerpo) {
  const res = await fetch(`${API}/${funcion}`, {
    method: 'POST', cache: 'no-store',
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_key: CLAVE, ...cuerpo })
  });
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(datos.message || 'Error ' + res.status);
    e.claveMala = res.status === 401 || res.status === 403 || /clave/i.test(datos.message || '');
    throw e;
  }
  return datos;
}
function enviarAccion(accion) { return llamar('overlay_promo_accion', { p_accion: accion }); }

function mostrarAvisoClave(texto) {
  let d = document.getElementById('aviso-clave');
  if (!d) {
    d = document.createElement('div');
    d.id = 'aviso-clave';
    d.style.cssText = 'position:fixed;left:50%;top:40px;transform:translateX(-50%);z-index:99;background:#D62828;color:#fff;font:700 22px Rajdhani,"Segoe UI",sans-serif;padding:10px 18px;text-align:center;max-width:90%';
    document.body.appendChild(d);
  }
  d.textContent = texto;
}

// Consulta el estado cada segundo y avisa solo cuando cambia (espera a que carguen los textos).
async function conectar(alCambiar) {
  await mensajesListos;
  if (!CLAVE) { mostrarAvisoClave('Overlay privado: falta ?clave=... en el link.'); return; }
  let ultimoJson = '', errores = 0;
  const tick = async () => {
    try {
      const estado = await llamar('overlay_promo_estado', {});
      errores = 0;
      document.body.classList.remove('desconectado');
      const json = JSON.stringify(estado);
      if (json !== ultimoJson) { ultimoJson = json; alCambiar(estado); }
      setTimeout(tick, window.CADA_PANEL || 1000);
    } catch (e) {
      if (e.claveMala) { mostrarAvisoClave('Overlay privado: la clave del link no es válida.'); return; }
      errores++;
      document.body.classList.add('desconectado');
      setTimeout(tick, Math.min(10000, 1000 * 2 ** Math.min(errores, 4)));
    }
  };
  tick();
}

document.addEventListener('DOMContentLoaded', () => {
  const d = document.createElement('div');
  d.id = 'sin-conexion';
  d.textContent = 'Sin conexión con Supabase: reintentando…';
  document.body.appendChild(d);
});

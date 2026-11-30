// Datos del evento Tanque Dragón y utilidades compartidas por todas las escenas.
'use strict';

const DIA = 86400000;
const ZONA = 'America/Santiago';
const EVENTO = {
  nombre: 'Tanque Dragón',
  vehiculo: 'T-34-85 (TPO-50)',
  inicio: Date.UTC(2026, 11, 2, 11, 0, 0), // 2 dic 2026 11:00 GMT (08:00 Chile)
  fin: Date.UTC(2026, 11, 14, 11, 0, 0),   // 14 dic 2026 11:00 GMT
  cupon: Date.UTC(2026, 11, 18, 11, 0, 0), // compra de etapas y mejora del cupón hasta aquí
  etapas: 6, // único lugar donde se cambia el número de etapas (y la lista de premios)
  diasEtapa: 2,
  meta: 35000,
  premios: [
    { t: 'Trofeo', d: 'Recompensa aleatoria', icono: 'trofeo' },
    { t: 'Calcomanía', d: 'Una de las dos: «Tanque-Dragón» o «Dragón de Fuego»', img: 'calco1.png', icono: 'calco' },
    { t: 'Trofeo', d: 'Recompensa aleatoria', icono: 'trofeo' },
    { t: 'Calcomanía', d: 'Una de las dos: «Tanque-Dragón» o «Dragón de Fuego»', img: 'calco2.png', icono: 'calco' },
    { t: 'Marco de avatar', d: '«Llama»', img: 'marco.png', icono: 'marco' },
    { t: '★ Cupón <span style="white-space:nowrap">T-34-85</span>', d: 'TPO-50 · El premio principal', img: 'tanque1.jpg', icono: 'tanque' }
  ]
};
const DIAS = EVENTO.etapas * EVENTO.diasEtapa;
const NUM_DIAPOS = 9;
document.documentElement.style.setProperty('--etapas', EVENTO.etapas);
EVENTO.inicioEtapa = (e) => EVENTO.inicio + (e - 1) * EVENTO.diasEtapa * DIA;

const PARAMS = new URLSearchParams(location.search);
const ES_LOCAL = location.hostname === 'localhost';
// Solo para pruebas en el PC: ?ahora=2026-11-28T16:00:00Z simula otra fecha (ignorado fuera de localhost)
const DESFASE = (() => {
  const a = ES_LOCAL && PARAMS.get('ahora');
  const t = a ? Date.parse(a) : NaN;
  return isNaN(t) ? 0 : t - Date.now();
})();
const ahoraMs = () => Date.now() + DESFASE;

function calcularEvento(ahora = ahoraMs()) {
  if (ahora < EVENTO.inicio) {
    return { fase: 'antes', etapa: 1, dia: 0, proximoCambio: EVENTO.inicio, restante: EVENTO.inicio - ahora };
  }
  if (ahora >= EVENTO.fin) {
    return { fase: 'despues', etapa: EVENTO.etapas, dia: DIAS, proximoCambio: null, restante: 0 };
  }
  const pasado = ahora - EVENTO.inicio;
  const etapa = Math.min(EVENTO.etapas, Math.floor(pasado / (EVENTO.diasEtapa * DIA)) + 1);
  const dia = Math.min(DIAS, Math.floor(pasado / DIA) + 1);
  const proximoCambio = etapa < EVENTO.etapas ? EVENTO.inicioEtapa(etapa + 1) : EVENTO.fin;
  return { fase: 'durante', etapa, dia, proximoCambio, restante: proximoCambio - ahora };
}

const ETAPAS = Array.from({ length: EVENTO.etapas }, (_, i) => i + 1);
const puntosDe = (estado, e) => Math.max(0, Number(estado.puntos?.[e]) || 0);
const etapaHecha = (estado, e) => !!estado.hechas?.[e] || puntosDe(estado, e) >= EVENTO.meta;
const etapasHechas = (estado) => ETAPAS.filter((e) => etapaHecha(estado, e)).length;
function estadoEtapa(estado, n, ev) {
  if (etapaHecha(estado, n)) return 'Lista';
  if (ev.fase === 'antes') return 'Próxima';
  if (ev.fase === 'despues') return 'Pendiente';
  return n === ev.etapa ? 'En curso' : n < ev.etapa ? 'Pendiente' : 'Próxima';
}
function casillasHtml(estado, ev) {
  return ETAPAS.map((n) => {
    const c = [etapaHecha(estado, n) ? 'hecha' : '', ev.fase === 'durante' && n === ev.etapa ? 'actual' : '', n === EVENTO.etapas ? 'estrella' : ''].join(' ');
    return `<span class="${c}">${n === EVENTO.etapas ? '★' : n}</span>`;
  }).join('');
}
function textoCambio(ev) {
  if (ev.fase === 'despues') return 'Evento terminado';
  const r = fmtDuracion(ev.restante);
  return (ev.fase === 'antes' ? 'Parte en ' : ev.etapa === EVENTO.etapas ? 'Termina en ' : 'Cambia en ') + r;
}
// Diapositiva que toca ahora: con avance automático se calcula sola, sin escribir en Supabase.
function diapoActual(estado, ahora = Date.now()) {
  const base = Number(estado.diapo) || 0;
  if (!estado.config?.diapoAuto) return Math.min(NUM_DIAPOS - 1, Math.max(0, base));
  const ms = Math.max(3, Number(estado.config.diapoSegundos) || 20) * 1000;
  return (base + Math.max(0, Math.floor((ahora - (Number(estado.autoDesde) || ahora)) / ms))) % NUM_DIAPOS;
}

function fmtPuntos(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
const dos = (n) => String(n).padStart(2, '0');
function fmtDuracion(ms, conDias = true) {
  ms = Math.max(0, ms);
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), seg = s % 60;
  if (conDias && d > 0) return `${d}d ${dos(h)}:${dos(m)}:${dos(seg)}`;
  if (h + d * 24 > 0) return `${h + d * 24}:${dos(m)}:${dos(seg)}`;
  return `${dos(m)}:${dos(seg)}`;
}
function fmtFechaCorta(ts) {
  return new Date(ts).toLocaleDateString('es-CL', { timeZone: ZONA, weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').replace(',', '');
}
function fmtHora(ts) {
  return new Date(ts).toLocaleTimeString('es-CL', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hour12: false });
}

// ---------- Imágenes ----------
const ICONOS = {
  trofeo: '<svg viewBox="0 0 48 48"><path fill="none" stroke="currentColor" stroke-width="3" d="M14 6h20v14a10 10 0 0 1-20 0zM14 10H6c0 8 3 12 9 13M34 10h8c0 8-3 12-9 13M24 30v8M15 42h18"/></svg>',
  calco: '<svg viewBox="0 0 48 48"><path fill="none" stroke="currentColor" stroke-width="3" d="M24 5l16 6v12c0 10-7 16-16 20C15 39 8 33 8 23V11z"/></svg>',
  marco: '<svg viewBox="0 0 48 48"><path fill="none" stroke="currentColor" stroke-width="3" d="M7 7h34v34H7zM13 13h22v22H13z"/></svg>',
  tanque: '<svg viewBox="0 0 48 48"><path fill="none" stroke="currentColor" stroke-width="3" d="M5 28h38l-5 11H10zM14 28v-9h16v9M30 22h15"/></svg>'
};
function imgPremio(p) {
  const icono = `<div class="icono">${ICONOS[p.icono]}</div>`;
  if (!p.img) return icono;
  return `<img src="../comun/img/${p.img}" alt="" onerror="this.outerHTML=this.dataset.icono" data-icono='${icono}'>`;
}
function imgOpcional(nombre, clase = '') {
  return `<img class="${clase}" src="../comun/img/${nombre}" alt="" onerror="this.remove()">`;
}

// ---------- Promoción: Alas de Acero y creadores de torneos ----------
function tarjetaAlas() {
  return `<div class="qr"><img src="../comun/qr-play.svg" alt=""></div><div><span class="etiqueta">Alas de Acero · T1</span><b>Liga 1v1 de aviones</b><p>Escanea, descarga <em>War League Planner</em> e inscríbete.</p></div>`;
}
function tarjetaCreadores() {
  return `<div class="qr"><img src="../comun/qr-play.svg" alt=""></div><div><span class="etiqueta">Organiza torneos</span><b>Crea tus torneos</b><p>La llave se arma sola. <em>Tú solo organizas.</em></p></div>`;
}
// Alterna Creadores y Alas cada 12 s.
function promoRotativa() {
  return Math.floor(Date.now() / 12000) % 2 === 0 ? tarjetaCreadores() : tarjetaAlas();
}
const MENSAJES_AVISO = [
  { qr: 'qr-play.svg', html: `<span class="etiqueta">Alas de Acero · Temporada 1</span>
      <h2>Liga 1v1 de aviones en War League Planner</h2>
      <p>Bronce <b>1.0–6.3</b> · Plata <b>6.7–10.3</b> · Oro <b>10.7+</b> · una partida por semana durante 3 meses</p>` },
  { qr: 'qr-play.svg', html: `<span class="etiqueta">Creadores de torneos</span>
      <h2>La llave se arma sola. Tú solo organizas.</h2>
      <p>Gratis. Se reporta <b>con foto</b>, el rival confirma y la llave avanza. <b>Tu Discord en tu torneo</b>.</p>` },
  { qr: 'qr-play.svg', html: `<span class="etiqueta">Alas de Acero · Premios</span>
      <h2>Campeón de división: 5.000 Águilas de Oro</h2>
      <p>2.º <b>2.500</b> · 3.º y 4.º <b>1.000</b> · 5.º a 8.º <b>Skilled Pilot Pack</b> · top 8 a playoffs en stream</p>` },
  { qr: 'qr-play.svg', html: `<span class="etiqueta">Creadores de torneos · Cómo</span>
      <h2>Pide ser creador en la app</h2>
      <p>Menú → <b>Solicitar ser creador de torneo</b> → formulario → <b>Enviar solicitud</b>. Te contactan por Discord.</p>` },
  { qr: 'qr-play.svg', html: `<span class="etiqueta">Alas de Acero · Inscríbete</span>
      <h2>Escanea el QR y descarga la app</h2>
      <p>Gratis en Google Play. ¿Tienes iPhone? Úsala en el PC con <b>BlueStacks</b>. Cada división parte con <b>30 pilotos</b>.</p>` }
];
const mensajesAviso = () => MENSAJES_AVISO;

// ---------- Conexión con Supabase ----------
// El estado solo responde con la clave privada del link (?clave=...), la misma de /live.
const SUPABASE_URL = 'https://xkbsmpeqpezpzexiwfud.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_JB3Fy272a8T03Pipj7sExA_ecHOXT44'; // clave pública (la misma que trae la app)
const CLAVE = PARAMS.get('clave') || '';
// Solo para pruebas en el PC: ?api=http://localhost:8787 (ignorado fuera de localhost)
const API = (ES_LOCAL && PARAMS.get('api')) || SUPABASE_URL + '/rest/v1/rpc';
const CADA_MS = window.CADA_PANEL || 1000; // los paneles consultan más lento

async function llamar(funcion, cuerpo) {
  const res = await fetch(`${API}/${funcion}`, {
    method: 'POST',
    cache: 'no-store',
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
function enviarAccion(accion) { return llamar('overlay_dragon_accion', { p_accion: accion }); }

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

function conectar(alCambiar) {
  if (!CLAVE) { mostrarAvisoClave('Overlay privado: falta ?clave=... en el link.'); return; }
  let ultimoJson = '', errores = 0;
  const tick = async () => {
    try {
      const estado = await llamar('overlay_dragon_estado', {});
      errores = 0;
      document.body.classList.remove('desconectado');
      const json = JSON.stringify(estado);
      if (json !== ultimoJson) { ultimoJson = json; alCambiar(estado); }
      setTimeout(tick, CADA_MS);
    } catch (e) {
      if (e.claveMala) { mostrarAvisoClave('Overlay privado: la clave del link no es válida.'); return; }
      errores++;
      document.body.classList.add('desconectado');
      setTimeout(tick, Math.min(10000, CADA_MS * 2 ** Math.min(errores, 4)));
    }
  };
  tick();
}

function cadaSegundo(fn) {
  fn();
  setTimeout(() => { fn(); setInterval(fn, 1000); }, 1000 - (Date.now() % 1000));
}

// Modo "?captura": sin animaciones, solo para sacar fotos de prueba.
if (PARAMS.has('captura')) {
  document.documentElement.insertAdjacentHTML('beforeend',
    '<style>*,*:before,*:after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}</style>');
}

document.addEventListener('DOMContentLoaded', () => {
  const d = document.createElement('div');
  d.id = 'sin-conexion';
  d.textContent = 'Sin conexión con Supabase: reintentando…';
  document.body.appendChild(d);
});

const $ = (s, r = document) => r.querySelector(s);

// Escribe solo si el contenido cambió: reescribir lo mismo hace parpadear el navegador de OBS.
const _ultimo = new WeakMap();
function poner(sel, valor, como = 'innerHTML') {
  const el = typeof sel === 'string' ? $(sel) : sel;
  if (!el) return;
  const firma = como + '|' + valor;
  if (_ultimo.get(el) === firma) return;
  _ultimo.set(el, firma);
  el[como] = valor;
}

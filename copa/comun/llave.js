// Stream 2 (torneo): llave desde la app, franja inferior, naciones y campeones.
'use strict';

const NACIONES = { usa: 'EE. UU.', alemania: 'Alemania', urss: 'URSS', reino_unido: 'Reino Unido', japon: 'Japón', china: 'China', italia: 'Italia', francia: 'Francia', suecia: 'Suecia' };
const nacion = (c) => NACIONES[c] || '';

function rondaTxt(round, numRounds) {
  const f = numRounds - round;
  return f === 0 ? 'Gran final' : f === 1 ? 'Semifinal' : f === 2 ? 'Cuartos de final' : f === 3 ? 'Octavos de final' : 'Ronda ' + round;
}

// Misma lógica que buildBracket() de la app (src/lib/bracketTree.ts) y del overlay /live.
function armarLlave(positionToEntry, allMatches, S) {
  const numRounds = Math.round(Math.log2(S));
  const pairKey = (a, b) => [a, b].sort().join('|');
  const matchByPair = new Map();
  for (const m of allMatches) if (m.team_a && m.team_b) matchByPair.set(pairKey(m.team_a, m.team_b), m);
  const slotState = (s) => s.status === 'anulado' ? 'empty' : s.winner ? 'won' : (!s.a && !s.b) ? 'empty' : 'pending';
  const rounds = [], r1 = [];
  for (let i = 0; i < S / 2; i++) {
    const a = positionToEntry.get(2 * i + 1) ?? null, b = positionToEntry.get(2 * i + 2) ?? null;
    if (a && b) { const m = matchByPair.get(pairKey(a, b)); r1.push({ a, b, bye: false, winner: m?.winner_entry ?? null, match: m ?? null, status: m?.status ?? 'pendiente' }); }
    else if (a || b) r1.push({ a: a ?? b, b: null, bye: true, winner: a ?? b, match: null, status: null });
    else r1.push({ a: null, b: null, bye: false, winner: null, match: null, status: null });
  }
  rounds.push(r1);
  let prevStates = r1.map(slotState);
  for (let r = 2; r <= numRounds; r++) {
    const prev = rounds[r - 2], cur = [];
    for (let j = 0; j < S / 2 ** r; j++) {
      const ls = prevStates[2 * j], rs = prevStates[2 * j + 1];
      const a = prev[2 * j].winner, b = prev[2 * j + 1].winner;
      if (ls === 'empty' || rs === 'empty') {
        const solo = ls === 'empty' ? b : a, soloWon = (ls === 'empty' ? rs : ls) === 'won';
        cur.push({ a: solo, b: null, bye: soloWon && !!solo, winner: soloWon ? solo : null, match: null, status: null });
        continue;
      }
      const m = a && b ? matchByPair.get(pairKey(a, b)) : undefined;
      cur.push({ a, b, bye: false, winner: m?.winner_entry ?? null, match: m ?? null, status: m?.status ?? (a && b ? 'pendiente' : null) });
    }
    rounds.push(cur);
    prevStates = cur.map((slot, j) => {
      const ls = prevStates[2 * j], rs = prevStates[2 * j + 1];
      if (ls === 'empty' && rs === 'empty') return 'empty';
      if (ls === 'empty') return rs;
      if (rs === 'empty') return ls;
      if (ls !== 'won' || rs !== 'won') return 'pending';
      return slotState(slot);
    });
  }
  return rounds;
}

// Datos listos para dibujar: rondas, nombres, ronda en curso, campeón y los que siguen en carrera.
function analizarLlave(llave) {
  const S = llave?.tournament?.bracket_size, entries = llave?.entries || [];
  if (!S || S < 2 || !entries.length) return null;
  const nombre = new Map(entries.map((e) => [e.id, e.name]));
  const rounds = armarLlave(new Map(entries.map((e) => [e.position, e.id])), llave.matches || [], S);
  const R = rounds.length;
  let enCurso = R;
  for (let r = 0; r < R; r++) if (rounds[r].some((s) => s.a && s.b && !s.winner && s.status !== 'anulado')) { enCurso = r + 1; break; }
  const fin = rounds[R - 1][0];
  const campeon = fin.winner && fin.match?.status === 'confirmado' ? fin.winner : null;
  const fuera = new Set();
  rounds.forEach((rd) => rd.forEach((s) => { if (s.winner && s.a && s.b) fuera.add(s.winner === s.a ? s.b : s.a); }));
  const siguen = entries.filter((e) => !fuera.has(e.id)).map((e) => e.id);
  return { S, R, rounds, nombre, enCurso, campeon, siguen };
}

// Dibuja la llave en espejo (izquierda y derecha hacia la final al centro) dentro de una caja de 1920 px de ancho.
function dibujarLlave(el, llave, { top = 170, bottom = 940, padX = 40 } = {}) {
  const a = analizarLlave(llave);
  if (!a) { poner(el, '<div class="llave-msg">La llave aparece cuando se haga el sorteo en la app.</div>'); return null; }
  const { S, R, rounds, nombre, enCurso } = a;
  // Con 32 equipos los nombres no se leen en espejo: se muestra una mitad a la vez (alterna cada 15 s).
  const mitad = S >= 32 ? (Math.floor(Date.now() / 15000) % 2 === 0 ? 'izq' : 'der') : null;
  const cols = mitad ? R : 2 * (R - 1) + 1, colW = (1920 - 2 * padX) / cols;
  const H = bottom - top, firstPerSide = Math.max(1, S / 4);
  const cardW = Math.min(mitad ? 360 : 330, colW - 22);
  const cardH = Math.max(40, Math.min(92, H / firstPerSide - 14));
  const fs = Math.max(14, Math.min(25, cardH * 0.28)), scW = Math.round(fs * 1.9);
  const pos = rounds.map((round, ri) => {
    const r = ri + 1;
    if (r === R) return [{ x: padX + (mitad ? R - 1 : R - 1) * colW + (colW - cardW) / 2, y: top + H / 2, side: 'c' }];
    const half = round.length / 2;
    return round.map((_, i) => {
      const left = i < half, k = left ? i : i - half;
      if (mitad) {
        if ((mitad === 'izq') !== left) return null;
        return { x: padX + (r - 1) * colW + (colW - cardW) / 2, y: top + (k + 0.5) * (H / half), side: 'l' };
      }
      const col = left ? r - 1 : cols - r;
      return { x: padX + col * colW + (colW - cardW) / 2, y: top + (k + 0.5) * (H / half), side: left ? 'l' : 'r' };
    });
  });
  let svg = '', cards = '', labels = '';
  if (mitad) labels += `<div class="rlabel activa" style="left:0;width:1920px;top:${bottom + 6}px">${mitad === 'izq' ? 'Lado A de la llave' : 'Lado B de la llave'} · alterna cada 15 s</div>`;
  for (let ri = 0; ri < R; ri++) {
    const r = ri + 1, lbl = esc(rondaTxt(r, R)), act = r === enCurso ? ' activa' : '';
    if (r === R || mitad) labels += `<div class="rlabel${act}" style="left:${padX + (r - 1) * colW}px;width:${colW}px;top:${top - 52}px">${lbl}</div>`;
    else {
      labels += `<div class="rlabel${act}" style="left:${padX + (r - 1) * colW}px;width:${colW}px;top:${top - 52}px">${lbl}</div>`;
      labels += `<div class="rlabel${act}" style="left:${padX + (cols - r) * colW}px;width:${colW}px;top:${top - 52}px">${lbl}</div>`;
    }
    rounds[ri].forEach((s, i) => {
      const p = pos[ri][i];
      if (!p) return;
      if (r < R) {
        const q = pos[ri + 1][Math.floor(i / 2)];
        const fromX = p.side === 'l' ? p.x + cardW : p.x;
        const toX = q.side === 'r' || (q.side === 'c' && p.side === 'r') ? q.x + cardW : q.x;
        svg += `<path class="${s.winner ? 'adv' : ''}" d="M${fromX} ${p.y} H${(fromX + toX) / 2} V${q.y} H${toX}"/>`;
      }
      if (r === 1 && !s.a && !s.b) return;
      const m = s.match;
      const lado = (entry) => {
        const nm = entry ? `<span class="nm">${esc(nombre.get(entry) ?? '—')}</span>` : `<span class="nm tbd">${s.bye ? 'Pasa directo' : 'Por definir'}</span>`;
        const cls = s.winner && entry ? (s.winner === entry ? ' gana' : ' pierde') : '';
        const sc = m && entry ? `<span class="sc" style="width:${scW}px">${m.team_a === entry ? m.score_a : m.score_b}</span>` : '';
        return `<div class="lado${cls}" style="font-size:${fs}px">${nm}${sc}</div>`;
      };
      const cls = ['llave-card'];
      if (r === R) cls.push('final');
      if (s.a && s.b && !s.winner && s.status !== 'anulado') cls.push(r === enCurso ? 'vivo' : 'espera');
      cards += `<div class="${cls.join(' ')}" style="left:${p.x}px;top:${p.y - cardH / 2}px;width:${cardW}px;height:${cardH}px">${lado(s.a)}${lado(s.b)}</div>`;
    });
  }
  let champ = '';
  if (a.campeon) {
    const p = pos[R - 1][0];
    champ = `<div class="llave-champ" style="left:${p.x - 100}px;width:${cardW + 200}px;top:${p.y + cardH / 2 + 18}px"><div class="k">Campeones</div><div class="who">${esc(nombre.get(a.campeon))}</div></div>`;
  }
  poner(el, `${labels}<svg class="llave-svg" width="1920" height="1080" viewBox="0 0 1920 1080">${svg}</svg>${cards}${champ}`);
  return a;
}

// Campeones: lo escrito en el panel manda; si está vacío, el ganador de la final en la app.
function campeones(estado, datos) {
  const c = estado?.campeones || {};
  if (c.equipo) return { equipo: c.equipo, jugadores: [c.j1, c.j2].filter(Boolean) };
  const a = analizarLlave(datos?.llave);
  if (!a?.campeon) return null;
  const ins = (datos.inscritos || []).find((d) => d.id === a.campeon);
  return { equipo: a.nombre.get(a.campeon), jugadores: ins?.jugadores || [] };
}

// Franja inferior: rota cada 12 s; se muestra u oculta desde el panel.
const FRANJA = [
  'Copa Dupla de Acero T3 · <b>2v2</b> · Tanques + aviones · <b>BR máximo 1.0</b>',
  'Regla: <b>misma nación por dupla</b>; si ganas una partida, <b>no repites esa nación</b> en la siguiente',
  'Premio: <b>1.000 Águilas Doradas</b> para cada campeón',
  'Discord: <b>discord.gg/eChkZZNhk</b>',
  'Resultados en vivo en la app <b>War League Planner</b>'
];
function iniciarFranja(getEstado) {
  const f = document.createElement('div');
  f.className = 'franja-baja hud';
  f.innerHTML = '<span class="etiqueta">Copa Dupla T3</span><div class="txt"></div>';
  document.body.appendChild(f);
  let i = -1;
  const girar = () => {
    i = (i + 1) % FRANJA.length;
    const t = f.querySelector('.txt');
    t.classList.remove('entra'); void t.offsetWidth;
    t.innerHTML = FRANJA[i]; t.classList.add('entra');
  };
  girar(); setInterval(girar, 12000);
  setInterval(() => { const e = getEstado(); f.classList.toggle('ver', !!e && e.config.franja !== false); }, 500);
}

// Inicio del día del torneo (hora de Chile, editable en el panel).
function inicioDia(estado) { const c = estado.config; return Number(c.dia) === 2 ? horaChile(29, c.horaDom || '18:00') : horaChile(28, c.horaSab || '18:00'); }

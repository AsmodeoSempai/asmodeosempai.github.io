// Tema navideño discreto para los overlays (Tanque Dragón y franja/banner de la promo).
// Ajustes en Supabase (fila 'dragon', clave "navidad"); se cambian desde el panel.
// Nieve en un solo <canvas> a 30 fps como máximo; se apaga sola con la pestaña oculta.
'use strict';
(function () {
  const VERDE = '#2D6A4F';
  const NIEVE = { gameplay: { no: 0, suave: 30, media: 50 }, escena: { no: 60, suave: 90, media: 120 } };
  const svgUrl = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
  const COPO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/><path d="M9 4l3 3 3-3M9 20l3-3 3 3M4 10.5l4-.5-1.5-3.7M20 13.5l-4 .5 1.5 3.7M4 13.5l4 .5-1.5 3.7M20 10.5l-4-.5 1.5-3.7"/></g></svg>';
  const GORRO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 54"><path d="M6 40C10 22 22 8 40 6c10-1 17 6 18 16l-6 1c-2-6-6-8-8-7 2 8 2 16 2 24z" fill="#D62828"/><path d="M40 6c10-1 17 6 18 16l-6 1c-2-6-6-8-8-7-1-4-2-7-4-10z" fill="#a51d1d"/><rect x="2" y="36" width="50" height="13" rx="6.5" fill="#F2F2F2"/><circle cx="55" cy="25" r="6.5" fill="#fff"/></svg>';
  const CAPA = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 14" preserveAspectRatio="none"><path d="M0 0h400v6c-14 5-24-3-38 2s-22 6-36 1-26 4-40 3-20-6-34-2-28 6-40 2-22-5-36-1-26 5-40 2-24-6-38-1-26 4-40 1-24-5-38-1V0z" fill="#fff" opacity=".92"/></svg>';
  const BANCO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 40" preserveAspectRatio="none"><path d="M0 40V22c80-10 150 6 240-2s160-14 260-4 170 10 260 0 180-14 280-4 170 12 270 2 170-12 270-3 130 8 210 4 90-6 130-4v29z" fill="#fff" opacity=".85"/><path d="M0 40V30c120-6 220 4 360-2s240-8 380 0 240 6 380-1 260-7 400 0 260 6 400-1v14z" fill="#dfe6ee" opacity=".9"/></svg>';

  const css = `
html.navidad .nav-solo{display:revert!important}
.nav-solo{display:none!important}
.nav-guirnalda{position:fixed;left:0;top:0;width:100vw;height:28px;pointer-events:none;z-index:40;display:none;transition:opacity .4s ease-out}
html.navidad.nav-guirnalda-on .nav-guirnalda{display:block}
html.nav-oculta-guirnalda .nav-guirnalda{opacity:0}
.nav-guirnalda .g0{animation:nav-brillo 4s ease-in-out infinite alternate}
.nav-guirnalda .g1{animation:nav-brillo 4s ease-in-out -1.3s infinite alternate}
.nav-guirnalda .g2{animation:nav-brillo 4s ease-in-out -2.6s infinite alternate}
@keyframes nav-brillo{from{opacity:.45}to{opacity:1}}
.nav-banco{position:fixed;left:0;right:0;bottom:0;height:36px;pointer-events:none;z-index:40;display:none;background:${svgUrl(BANCO)} center/100% 100% no-repeat}
html.navidad .nav-banco{display:block}
.nav-capa,.nav-gorro{display:none;position:absolute;pointer-events:none;z-index:3}
html.navidad .nav-capa{display:block;left:-1px;right:-1px;top:-5px;height:11px;background:${svgUrl(CAPA)} 0 0/100% 100% no-repeat}
html.navidad.nav-gorro-on .nav-gorro{display:block;width:54px;height:46px;left:-18px;top:-30px;transform:rotate(-14deg);background:${svgUrl(GORRO)} 0 0/contain no-repeat}
html.navidad .nav-copo:before{content:"";display:inline-block;width:.8em;height:.8em;margin-right:.3em;vertical-align:-.04em;background:${svgUrl(COPO)} 0 0/contain no-repeat;opacity:.9}
.nav-lienzo{position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none}
html.captura .nav-guirnalda *{animation:none!important}`;
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  const N = window.Navidad = { cfg: null, escena: 'escena', COPO, svgUrl };
  N.activo = function (cfg, t = Date.now()) {
    if (!cfg || cfg.modo === 'no') return false;
    if (cfg.modo === 'si') return true;
    // Automático: del 1 de diciembre al 6 de enero (hora de Chile)
    const f = new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/Santiago' });
    const md = f.slice(5);
    return md >= '12-01' || md <= '01-06';
  };

  // ---------- Guirnalda: deja un hueco sobre cada zona libre que toque el borde superior ----------
  function guirnaldaSvg(zonas) {
    const huecos = (zonas || []).filter((z) => z.t !== 'elipse' && z.y < 30).map((z) => [z.x - 10, z.x + z.w + 10]);
    const libre = (x) => !huecos.some(([a, b]) => x >= a && x <= b);
    const colores = ['#D62828', '#FFB703', '#FFFFFF', '#D62828', '#FFB703', VERDE];
    let cable = '', focos = '', i = 0;
    for (let x = 0; x < 1920; x += 80) {
      if (libre(x) && libre(x + 80)) cable += `<path d="M${x} 4Q${x + 40} 16 ${x + 80} 4"/>`;
    }
    for (let x = 40; x < 1920; x += 80) {
      if (!libre(x)) continue;
      const c = colores[i % colores.length];
      focos += `<g class="g${i % 3}"><rect x="${x - 2.5}" y="9" width="5" height="4" fill="#555"/><ellipse cx="${x}" cy="18" rx="4.5" ry="6.5" fill="${c}"/><ellipse cx="${x}" cy="18" rx="9" ry="10" fill="${c}" opacity=".18"/></g>`;
      i++;
    }
    return `<svg viewBox="0 0 1920 28" width="100%" height="100%" preserveAspectRatio="none"><g fill="none" stroke="#3a3a3a" stroke-width="1.5">${cable}</g>${focos}</svg>`;
  }

  // ---------- Nieve ----------
  let lienzo = null, ctx = null, copos = [], ultimo = 0;
  function factorZonas(x, y, zonas) {
    let f = 1;
    for (const z of zonas) {
      let g;
      if (z.t === 'elipse') {
        const rx = z.w / 2, ry = z.h / 2, n = Math.hypot((x - z.x - rx) / rx, (y - z.y - ry) / ry);
        g = (n - 1) / 0.2;
      } else {
        const dx = Math.max(z.x - x, 0, x - z.x - z.w), dy = Math.max(z.y - y, 0, y - z.y - z.h);
        g = Math.hypot(dx, dy) / 40;
      }
      if (g < f) f = Math.max(0, g);
      if (f === 0) break;
    }
    return f;
  }
  function nuevoCopo(arriba) {
    return { x: Math.random() * 1920, y: arriba ? -10 : Math.random() * 1080, r: 1 + Math.random() * 1.5, a: 0.3 + Math.random() * 0.3,
      v: 22 + Math.random() * 22, fase: Math.random() * 6.28, amp: 8 + Math.random() * 14 };
  }
  function cuadro(ts) {
    requestAnimationFrame(cuadro);
    if (document.hidden || ts - ultimo < 33) return; // 30 fps como máximo
    const dt = ultimo ? Math.min(0.1, (ts - ultimo) / 1000) : 0;
    ultimo = ts;
    const cfg = N.cfg, zonas = (cfg && cfg.zonas) || [];
    const ver = cfg && cfg.verZonas && N.escena === 'gameplay';
    if (!copos.length && !ver && !lienzo.dataset.sucio) return;
    ctx.clearRect(0, 0, 1920, 1080);
    lienzo.dataset.sucio = '';
    const protege = N.escena === 'gameplay';
    for (const c of copos) {
      c.y += c.v * dt;
      c.fase += dt * 0.8;
      if (c.y > 1090) Object.assign(c, nuevoCopo(true));
      const x = c.x + Math.sin(c.fase) * c.amp;
      const f = protege ? factorZonas(x, c.y, zonas) : 1;
      if (f <= 0) continue;
      ctx.globalAlpha = c.a * f;
      ctx.beginPath();
      ctx.arc(x, c.y, c.r, 0, 6.2832);
      ctx.fill();
    }
    if (copos.length) lienzo.dataset.sucio = '1';
    if (ver) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#D62828';
      ctx.lineWidth = 3;
      ctx.font = '700 22px Rajdhani, sans-serif';
      for (const z of zonas) {
        ctx.beginPath();
        if (z.t === 'elipse') ctx.ellipse(z.x + z.w / 2, z.y + z.h / 2, z.w / 2, z.h / 2, 0, 0, 6.2832);
        else ctx.rect(z.x, z.y, z.w, z.h);
        ctx.stroke();
        ctx.fillStyle = '#D62828';
        ctx.fillText(z.n || '', z.x + 8, z.y + 26);
        ctx.fillStyle = '#fff';
      }
      lienzo.dataset.sucio = '1';
    }
  }

  // escena: 'gameplay' | 'escena' (empezando, intro, pausa, final) | 'franja' | 'banner'
  N.iniciar = function (escena) {
    N.escena = escena;
    if (escena === 'gameplay' || escena === 'escena') {
      lienzo = document.createElement('canvas');
      lienzo.className = 'nav-lienzo';
      lienzo.width = 1920; lienzo.height = 1080;
      // Detrás de los paneles: después del fondo de la escena (si hay) y antes de todo lo demás.
      const fondo = document.querySelector('.fondo-hud');
      if (fondo) fondo.after(lienzo); else document.body.prepend(lienzo);
      ctx = lienzo.getContext('2d');
      ctx.fillStyle = '#fff';
      requestAnimationFrame(cuadro);
      const g = document.createElement('div');
      g.className = 'nav-guirnalda';
      document.body.appendChild(g);
    }
    if (escena === 'escena') {
      const b = document.createElement('div');
      b.className = 'nav-banco';
      document.body.appendChild(b);
    }
  };
  // Capa de nieve y gorro sobre un panel (el elemento debe tener position)
  N.adornar = function (el, conGorro = true) {
    if (!el) return;
    el.insertAdjacentHTML('beforeend', '<i class="nav-capa"></i>' + (conGorro ? '<i class="nav-gorro"></i>' : ''));
  };
  N.aplicar = function (cfg) {
    N.cfg = cfg || null;
    const on = N.activo(cfg);
    const h = document.documentElement;
    h.classList.toggle('navidad', on);
    h.classList.toggle('nav-guirnalda-on', !!(cfg && cfg.guirnalda !== false));
    h.classList.toggle('nav-gorro-on', !!(cfg && cfg.gorro !== false));
    const g = document.querySelector('.nav-guirnalda');
    const firma = JSON.stringify(cfg && cfg.zonas);
    if (g && g.dataset.firma !== firma) { g.dataset.firma = firma; g.innerHTML = guirnaldaSvg(N.escena === 'gameplay' ? cfg && cfg.zonas : []); }
    if (lienzo) {
      const tabla = NIEVE[N.escena === 'gameplay' ? 'gameplay' : 'escena'];
      const n = on ? (tabla[cfg.nieve] ?? tabla.suave) : 0;
      while (copos.length < n) copos.push(nuevoCopo(false));
      copos.length = n;
    }
  };
  // Para la franja y el banner de la promo: leen el ajuste de la fila 'dragon' cada 20 s.
  N.seguir = function (llamar) {
    const tick = () => llamar('overlay_dragon_estado', {}).then((e) => N.aplicar(e.navidad)).catch(() => {}).finally(() => setTimeout(tick, 20000));
    tick();
  };
})();

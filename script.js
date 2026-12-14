(function () {
  'use strict';
  try { init(); } catch (err) {
    var r = document.documentElement;
    r.classList.add('no-anim'); r.classList.remove('tav');
    if (window.console) console.error(err);
  }

  function init() {
    var root = document.documentElement;
    var MQ = '(min-width:1100px) and (min-height:700px) and (prefers-reduced-motion:no-preference)';
    var mq = window.matchMedia(MQ);
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var $ = function (s, c) { return (c || document).querySelector(s); };
    var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

    var bozza = $('#bozza'), palco = $('#palco'), tavolo = $('#tavolo'), piano = $('#piano');
    var seg = $('#filo-seg'), punta = $('#filo-punta'), mini = $('#mini');
    var zone = $$('.zona'), N = zone.length;
    var timbro = $('.timbro'), scorri = $('#scorri');
    var navLinks = $$('.zone a[data-z]');
    var NS = 'http://www.w3.org/2000/svg';

    /* posizione delle zone sul tavolo, in schermate (x, y) */
    var POS = [[0, 0], [1.32, .14], [1.12, 1.38], [-.04, 1.58], [.12, 2.92], [1.4, 2.8]];
    var DW = [1, 1.15, 1.2, 1, .95, 1];

    var tav = false;
    var G = null;               /* geometria del tavolo */
    var curZone = 0, lastKey = '', tick = false;
    var lin = { len: 0, H: 0 };

    function ease(u) { return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

    function misuraBanner() { root.style.setProperty('--bn', bozza.offsetHeight + 'px'); }

    /* ================= modo TAVOLO ================= */
    function costruisciTavolo() {
      misuraBanner();
      var sw = tavolo.clientWidth, sh = tavolo.clientHeight;
      var minX = Math.min.apply(null, POS.map(function (p) { return p[0]; }));
      var minY = Math.min.apply(null, POS.map(function (p) { return p[1]; }));
      var maxX = Math.max.apply(null, POS.map(function (p) { return p[0]; }));
      var maxY = Math.max.apply(null, POS.map(function (p) { return p[1]; }));
      var padx = sw * .55, pady = sh * .55;
      var bw = (maxX - minX + 1) * sw + 2 * padx, bh = (maxY - minY + 1) * sh + 2 * pady;
      root.style.setProperty('--sw', sw + 'px'); root.style.setProperty('--sh', sh + 'px');
      root.style.setProperty('--padx', padx + 'px'); root.style.setProperty('--pady', pady + 'px');
      root.style.setProperty('--bw', bw + 'px'); root.style.setProperty('--bh', bh + 'px');

      var C = POS.map(function (p, i) {
        zone[i].style.setProperty('--zx', (p[0] - minX).toFixed(3));
        zone[i].style.setProperty('--zy', (p[1] - minY).toFixed(3));
        return { x: (p[0] - minX) * sw + padx + sw / 2, y: (p[1] - minY) * sh + pady + sh / 2 };
      });

      /* il tratto: un segmento per ogni passaggio da una zona all'altra */
      seg.textContent = '';
      var paths = [], lens = [];
      for (var i = 0; i < N - 1; i++) {
        var a = C[i], b = C[i + 1], dx = b.x - a.x, dy = b.y - a.y, d;
        if (Math.abs(dx) > Math.abs(dy)) d = 'M' + a.x + ' ' + a.y + ' C' + (a.x + dx * .55) + ' ' + a.y + ' ' + (b.x - dx * .55) + ' ' + b.y + ' ' + b.x + ' ' + b.y;
        else d = 'M' + a.x + ' ' + a.y + ' C' + a.x + ' ' + (a.y + dy * .55) + ' ' + b.x + ' ' + (b.y - dy * .55) + ' ' + b.x + ' ' + b.y;
        var p = document.createElementNS(NS, 'path');
        p.setAttribute('d', d); seg.appendChild(p);
        var l = p.getTotalLength();
        p.style.strokeDasharray = l; p.style.strokeDashoffset = l;
        paths.push(p); lens.push(l);
      }

      /* tempi dello scroll */
      var dwell = DW.map(function (w) { return w * sh * .55; });
      var trav = sh * .9, starts = [], acc = 0;
      for (var k = 0; k < N; k++) { starts.push(acc); acc += dwell[k]; if (k < N - 1) acc += trav; }
      var L = acc;
      root.style.setProperty('--ph', (L + sh) + 'px');

      /* minimappa */
      mini.textContent = '';
      mini.style.setProperty('--ar-mini', (bw / bh).toFixed(3));
      var mz = zone.map(function (z, i) {
        var e = document.createElement('i');
        e.textContent = 'ABCDEF'.charAt(i);
        e.style.left = ((C[i].x - sw / 2) / bw * 100) + '%'; e.style.top = ((C[i].y - sh / 2) / bh * 100) + '%';
        e.style.width = (sw / bw * 100) + '%'; e.style.height = (sh / bh * 100) + '%';
        e.addEventListener('click', function () { vaiAllaZona(i, 'smooth'); });
        mini.appendChild(e); return e;
      });
      var mv = document.createElement('b'); mini.appendChild(mv);

      G = { sw: sw, sh: sh, bw: bw, bh: bh, C: C, paths: paths, lens: lens, dwell: dwell, trav: trav, starts: starts, L: L, mz: mz, mv: mv,
            top: palco.getBoundingClientRect().top + window.scrollY, dw: [] };
      lastKey = '';
      aggiornaTavolo();
    }

    function aggiornaTavolo() {
      if (!G) return;
      var t = clamp(window.scrollY - G.top, 0, G.L), acc = 0, k, cz = 0, cx, cy, s = 1, vtrav = -1, e = 0, u = 0, dwv = 0, arriva = -1;
      for (k = 0; k < N; k++) {
        if (t <= acc + G.dwell[k] || k === N - 1) {
          dwv = clamp((t - acc) / G.dwell[k], 0, 1) * 2 - 1; cz = k; cx = G.C[k].x; cy = G.C[k].y; break;
        }
        acc += G.dwell[k];
        if (t <= acc + G.trav) {
          u = (t - acc) / G.trav; e = ease(u); vtrav = k;
          var pt = G.paths[k].getPointAtLength(G.lens[k] * e);
          cx = pt.x; cy = pt.y; s = 1 - .4 * Math.sin(Math.PI * e);
          cz = u < .5 ? k : k + 1; arriva = u > .1 ? k + 1 : -1; break;
        }
        acc += G.trav;
      }
      piano.style.transform = 'translate3d(' + (G.sw / 2 - cx * s).toFixed(1) + 'px,' + (G.sh / 2 - cy * s).toFixed(1) + 'px,0) scale(' + s.toFixed(4) + ')';

      /* tratto e punta */
      for (var j = 0; j < G.paths.length; j++) {
        var off = vtrav >= 0 ? (j < vtrav ? 0 : j === vtrav ? G.lens[j] * (1 - e) : G.lens[j]) : (j < cz ? 0 : G.lens[j]);
        G.paths[j].style.strokeDashoffset = off;
      }
      punta.setAttribute('transform', 'translate(' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ')');

      /* zona corrente, ingresso dei pezzi, parallasse */
      zone[cz].classList.add('attiva');
      if (arriva >= 0) zone[arriva].classList.add('attiva');
      var key = cz + ':' + dwv.toFixed(2);
      if (key !== lastKey) {
        lastKey = key;
        zone.forEach(function (z, i) {
          var v = i === cz ? dwv : (i < cz ? 1 : -1);
          if (G.dw[i] !== v) { G.dw[i] = v; z.style.setProperty('--dw', v.toFixed(3)); }
        });
      }
      if (cz !== curZone || !G.init) {
        curZone = cz; G.init = true;
        navLinks.forEach(function (a) { if (+a.getAttribute('data-z') === cz) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
        G.mz.forEach(function (m, i) { m.className = i === cz ? 'corrente' : ''; });
      }
      /* riquadro della camera nella minimappa */
      var vw = G.sw / s, vh = G.sh / s;
      G.mv.style.left = ((cx - vw / 2) / G.bw * 100) + '%'; G.mv.style.top = ((cy - vh / 2) / G.bh * 100) + '%';
      G.mv.style.width = (vw / G.bw * 100) + '%'; G.mv.style.height = (vh / G.bh * 100) + '%';
      if (timbro) timbro.style.setProperty('--rot', ((window.scrollY / 6) % 360).toFixed(1));
      if (scorri) scorri.classList.toggle('via', window.scrollY > 40);
    }

    function vaiAllaZona(k, behavior) {
      if (!G) return;
      var y = G.top + G.starts[k] + G.dwell[k] * .5;
      window.scrollTo({ top: y, behavior: behavior || 'smooth' });
    }

    /* ================= modo LINEARE ================= */
    function costruisciLineare() {
      misuraBanner();
      seg.textContent = '';
      var H = piano.scrollHeight, W = piano.clientWidth;
      var step = Math.max(520, W * .9), pts = [], y = 0, i = 0;
      while (y < H + step) { pts.push({ x: W * (i % 2 ? .9 : .1) + Math.sin(i * 1.7) * W * .04, y: y }); y += step; i++; }
      var d = 'M' + pts[0].x + ' ' + pts[0].y;
      for (var j = 1; j < pts.length; j++) {
        var a = pts[j - 1], b = pts[j];
        d += ' C' + a.x + ' ' + (a.y + step * .5) + ' ' + b.x + ' ' + (b.y - step * .5) + ' ' + b.x + ' ' + b.y;
      }
      var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); seg.appendChild(p);
      lin.len = p.getTotalLength(); lin.p = p; lin.H = H;
      p.style.strokeDasharray = lin.len;
      aggiornaLineare();
    }
    function aggiornaLineare() {
      if (!lin.p) return;
      var top = piano.getBoundingClientRect().top + window.scrollY;
      var f = reduce ? 1 : clamp((window.scrollY + window.innerHeight * .6 - top) / lin.H, 0, 1);
      lin.p.style.strokeDashoffset = lin.len * (1 - f);
      if (reduce) punta.setAttribute('visibility', 'hidden');
      else { punta.removeAttribute('visibility'); var pt = lin.p.getPointAtLength(lin.len * f); punta.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) + ')'); }
      if (timbro && !reduce) timbro.style.setProperty('--rot', ((window.scrollY / 6) % 360).toFixed(1));
    }

    /* ================= modi ================= */
    function applicaModo() {
      var vuole = mq.matches;
      tav = vuole; root.classList.toggle('tav', vuole);
      lin.p = null; G = null; curZone = 0; lastKey = '';
      zone.forEach(function (z) { z.style.removeProperty('--dw'); });
      piano.style.transform = '';
      if (vuole) { costruisciTavolo(); } else { costruisciLineare(); }
    }
    function ricalcola() { if (tav) { var y = window.scrollY, rel = G ? (y - G.top) / (G.L || 1) : 0; costruisciTavolo(); window.scrollTo(0, G.top + rel * G.L); } else costruisciLineare(); }

    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (mq.matches !== tav) applicaModo(); else ricalcola(); }, 160); });
    if (mq.addEventListener) mq.addEventListener('change', function () { applicaModo(); });
    window.addEventListener('scroll', function () {
      if (tick) return; tick = true;
      requestAnimationFrame(function () { tick = false; if (tav) aggiornaTavolo(); else aggiornaLineare(); });
    }, { passive: true });
    window.addEventListener('load', function () {
      document.fonts && document.fonts.ready.then(function () { ricalcola(); });
      ricalcola();
      setTimeout(function () { if (tav) aggiornaTavolo(); else aggiornaLineare(); }, 250);
    });

    /* ingresso dei pezzi nel modo lineare */
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('attiva'); io.unobserve(e.target); } });
      }, { threshold: .1, rootMargin: '0px 0px -8% 0px' });
      zone.forEach(function (z) { io.observe(z); });
    } else zone.forEach(function (z) { z.classList.add('attiva'); });

    applicaModo();
    zone.forEach(function (z) { var r = z.getBoundingClientRect(); if (r.top < window.innerHeight * .9 && r.bottom > 0) z.classList.add('attiva'); });
    if (tav && location.hash) { var zi = zone.map(function (z) { return '#' + z.id; }).indexOf(location.hash); if (zi > 0) setTimeout(function () { vaiAllaZona(zi, 'auto'); }, 60); }

    /* ---------- navigazione tra le zone (tavolo) ---------- */
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || !tav) return;
      var id = a.getAttribute('href').slice(1), z = document.getElementById(id), k = zone.indexOf(z);
      if (k < 0) return;
      e.preventDefault(); vaiAllaZona(k, 'smooth');
      if (history.replaceState) history.replaceState(null, '', '#' + id);
      var h = z.querySelector('h1,h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    });
    document.addEventListener('focusin', function (e) {
      if (!tav || !G) return;
      var z = e.target.closest && e.target.closest('.zona'); if (!z) return;
      var k = zone.indexOf(z);
      if (k !== curZone) vaiAllaZona(k, 'smooth');
    });

    /* ---------- menu zone (modo lineare) ---------- */
    var zb = $('#zone-btn'), zn = $('#zone');
    function chiudiMenu() { zn.classList.remove('aperto'); zb.setAttribute('aria-expanded', 'false'); }
    zb.addEventListener('click', function (e) {
      e.stopPropagation();
      var ap = zn.classList.toggle('aperto'); zb.setAttribute('aria-expanded', ap ? 'true' : 'false');
    });
    zn.addEventListener('click', function (e) { if (e.target.closest('a')) chiudiMenu(); });
    document.addEventListener('click', function (e) { if (!zn.contains(e.target) && e.target !== zb) chiudiMenu(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && zn.classList.contains('aperto')) { chiudiMenu(); zb.focus(); } });

    /* ---------- lavori: inchiostro / colori ---------- */
    var cb = $('#colori'), lavori = $('#lavori');
    cb.addEventListener('click', function () {
      var on = lavori.classList.toggle('colori');
      cb.setAttribute('aria-pressed', on ? 'true' : 'false');
      cb.textContent = on ? 'Torna all’inchiostro' : 'Mostra a colori';
    });

    /* ---------- orari: oggi, aperto ora, ago (Europe/Rome) ---------- */
    var orari = { 1: [[600, 780], [960, 1140]], 2: [[600, 780], [960, 1140]], 3: [[600, 780], [960, 1140]], 4: [[600, 780], [960, 1140]], 5: [[600, 780], [960, 1140]], 6: [], 0: [] };
    var nomi = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
    function oraRoma() {
      try {
        var p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
        var o = {}; p.forEach(function (x) { o[x.type] = x.value; });
        var map = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
        return { g: map[o.weekday], m: (parseInt(o.hour, 10) % 24) * 60 + parseInt(o.minute, 10) };
      } catch (er) { var d = new Date(); return { g: d.getDay(), m: d.getHours() * 60 + d.getMinutes() }; }
    }
    function hh(m) { return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2); }
    var ora = oraRoma();
    var riga = $('tr[data-g="' + ora.g + '"]');
    if (riga) {
      riga.classList.add('oggi');
      var br = $('.barre', riga), pos = (ora.m - 480) / 720 * 100;
      if (br && pos >= 0 && pos <= 100) { var ago = document.createElement('span'); ago.className = 'ago'; ago.setAttribute('aria-hidden', 'true'); ago.style.left = pos + '%'; br.appendChild(ago); }
    }
    var stato = $('#stato');
    if (stato) {
      var fasce = orari[ora.g], aperto = null, prossimo = null;
      fasce.forEach(function (f) { if (ora.m >= f[0] && ora.m < f[1]) aperto = f; else if (ora.m < f[0] && !prossimo) prossimo = { g: ora.g, m: f[0], oggi: true }; });
      if (aperto) { stato.className = 'stato aperto'; stato.textContent = 'Aperto ora, fino alle ' + hh(aperto[1]) + ' (secondo gli orari indicati)'; }
      else {
        if (!prossimo) { for (var q = 1; q <= 7; q++) { var gg = (ora.g + q) % 7; if (orari[gg].length) { prossimo = { g: gg, m: orari[gg][0][0], oggi: false, k: q }; break; } } }
        var quando = prossimo.oggi ? 'oggi' : (prossimo.k === 1 ? 'domani' : nomi[prossimo.g]);
        stato.className = 'stato';
        stato.textContent = 'Chiuso ora, riapre ' + quando + ' alle ' + hh(prossimo.m) + ' (secondo gli orari indicati)';
      }
    }

    /* ---------- mappa a richiesta ---------- */
    var mb = $('#mappa-btn');
    if (mb) mb.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.title = 'Mappa: Ink Lab Tattoo Studio, via Pietro Riccio 12, Oristano';
      f.loading = 'lazy';
      f.src = 'https://www.openstreetmap.org/export/embed.html?bbox=8.5858%2C39.9034%2C8.5938%2C39.9074&layer=mapnik&marker=39.9054185%2C8.5898548';
      var box = $('#mappa'); box.classList.add('caricata'); box.appendChild(f); mb.remove();
    });

    /* ---------- lightbox ---------- */
    var foto = [
      { src: 'foto/flash-nuragico.jpg', alt: 'Foglio flash su carta chiara con sei figure ispirate ai bronzetti nuragici.', cap: 'Foglio flash a tema nuragico' },
      { src: 'foto/dotwork-nodo.jpg', alt: 'Nodo intrecciato tatuato a puntini sul collo del piede.', cap: 'Dotwork: nodo' },
      { src: 'foto/realistico-medusa.jpg', alt: 'Medusa in bianco e nero con occhi rossi e serpenti, tatuata sulla spalla.', cap: 'Realistico: Medusa' },
      { src: 'foto/tradizionale-rosa.jpg', alt: 'Fiore con petali rosa e un volto al centro, in stile tradizionale.', cap: 'Tradizionale: rosa' },
      { src: 'foto/colore-fiori.jpg', alt: 'Mazzo di viole del pensiero e lavanda a colori sull\'avambraccio.', cap: 'Colore: fiori' }
    ];
    var lb = $('#lb'), img = $('#lb-img'), cap = $('#lb-cap'), num = $('#lb-n'), cur = 0;
    function mostra(i) {
      cur = (i + foto.length) % foto.length;
      var f = foto[cur];
      img.src = f.src; img.alt = f.alt; cap.textContent = f.cap + ' — dal profilo Instagram dello studio';
      num.textContent = (cur + 1) + ' / ' + foto.length;
    }
    $$('[data-lb]').forEach(function (b) {
      b.addEventListener('click', function () {
        mostra(parseInt(b.getAttribute('data-lb'), 10));
        if (lb.showModal) lb.showModal(); else lb.setAttribute('open', '');
      });
    });
    $('#lb-prev').addEventListener('click', function () { mostra(cur - 1); });
    $('#lb-next').addEventListener('click', function () { mostra(cur + 1); });
    $('#lb-x').addEventListener('click', function () { lb.close(); });
    lb.addEventListener('click', function (e) { if (e.target === lb) lb.close(); });
    lb.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') mostra(cur - 1);
      if (e.key === 'ArrowRight') mostra(cur + 1);
    });
    var x0t = null;
    lb.addEventListener('touchstart', function (e) { x0t = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      if (x0t === null) return;
      var dx = e.changedTouches[0].clientX - x0t;
      if (Math.abs(dx) > 50) mostra(cur + (dx < 0 ? 1 : -1));
      x0t = null;
    });
  }
})();

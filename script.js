(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var radice = document.documentElement;
  var fermo = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
  var stretto = function (x) { return Math.max(0, Math.min(1, x)); };
  var morbido = function (k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };

  /* ---------- inchiostro ---------- */
  var hero = $('.hero'), quadro = $('.quadro'), foglio = $('.foglio');
  var teleInk = null;
  if (!fermo && window.Inchiostro) {
    var t1 = Inchiostro.crea($('.hero__foto canvas'), [.5, .45]);
    var t2 = t1 && Inchiostro.crea($('canvas', quadro));
    var t3 = t2 && Inchiostro.crea($('canvas', foglio));
    if (t3) teleInk = { apertura: t1, rullo: t2, foglio: t3 };
  }
  if (!teleInk) $$('canvas').forEach(function (c) { c.remove(); });
  else radice.classList.add('vivo');

  /* se una texture non si può leggere (file aperto dal disco), resta la foto normale */
  function spegni() {
    radice.classList.remove('vivo');
    teleInk = null;
    $$('canvas').forEach(function (c) { c.parentNode.classList.remove('viva'); c.remove(); });
  }

  /* apertura: si traccia lo stencil, poi l'inchiostro lo riempie; scorrendo via torna disegno */
  var apertura = { tratto: 0, macchia: 0, pronta: false };
  var scatto = null;
  function disegnaApertura() {
    if (!teleInk || !scatto) return;
    var via = stretto(window.scrollY / (hero.offsetHeight * .8));
    teleInk.apertura.disegna({
      da: scatto[0], a: scatto[1], linee: true, seme: [.47, .46],
      tratto: apertura.tratto,
      macchia: apertura.pronta ? 1 - via * .92 : apertura.macchia
    });
  }
  if (teleInk) {
    Promise.all([Inchiostro.carica('foto/tratto/medusa.jpg'), Inchiostro.carica('foto/realistico-medusa.jpg')]).then(function (im) {
      scatto = im;
      try { disegnaApertura(); } catch (e) { return spegni(); }
      $('.hero__foto').classList.add('viva');
      Inchiostro.anima(3000, function (k) {
        var ms = k * 3000;
        apertura.tratto = morbido(stretto(ms / 1700));
        apertura.macchia = morbido(stretto((ms - 1100) / 1900));
        disegnaApertura();
      }, function () { apertura.pronta = true; disegnaApertura(); });
    }, spegni);
  }

  /* lavori in grande: scorrendo, una macchia scopre il lavoro dopo */
  var mostrati = ['leone', 'colore-fiori', 'bronzetto', 'tradizionale-rosa', 'farfalla'];
  var opere = $$('.griglia .opera');
  var rullo = $('.rullo'), tacche = $('.tacche');
  rullo.style.setProperty('--n', mostrati.length - 1);
  mostrati.forEach(function () { tacche.appendChild(document.createElement('i')); });
  var semi = [[.2, .85], [.85, .2], [.15, .2], [.8, .85], [.5, .5]];
  var scatti = [], attuale = 0, voluto = 0, inCorso = false;
  function segnaTacca() {
    $$('i', tacche).forEach(function (t, i) { t.classList.toggle('qui', i === voluto); });
  }
  function disegnaRullo(da, a, k) {
    teleInk.rullo.disegna({ da: scatti[da], a: scatti[a], linee: false, tratto: 1, macchia: k, seme: semi[a] });
  }
  function avanza() {
    if (inCorso || voluto === attuale || !scatti.length || !teleInk) return;
    inCorso = true;
    var da = attuale, a = voluto;
    Inchiostro.anima(950, function (k) { disegnaRullo(da, a, morbido(k)); }, function () {
      attuale = a; inCorso = false; avanza();
    });
  }
  function caricaRullo() {
    if (!teleInk) return;
    Promise.all(mostrati.map(function (n) { return Inchiostro.carica('foto/' + n + '.jpg'); })).then(function (im) {
      scatti = im;
      try { disegnaRullo(attuale, attuale, 1); } catch (e) { return spegni(); }
      avanza();
    }, spegni);
  }

  /* foglio flash: da disegno a foglio */
  var fogli = null, foglioFatto = false;
  function caricaFoglio() {
    if (!teleInk) return;
    Promise.all([Inchiostro.carica('foto/tratto/flash.jpg'), Inchiostro.carica('foto/flash-nuragico.jpg')]).then(function (im) {
      fogli = im;
      var d = function (tratto, macchia) {
        if (teleInk) teleInk.foglio.disegna({ da: fogli[0], a: fogli[1], linee: true, seme: [.5, .55], tratto: tratto, macchia: macchia });
      };
      try { d(0, 0); } catch (e) { return spegni(); }
      foglio.classList.add('viva');
      var parti = function () {
        if (foglioFatto) return; foglioFatto = true;
        Inchiostro.anima(3200, function (k) {
          var ms = k * 3200;
          d(morbido(stretto(ms / 1900)), morbido(stretto((ms - 1700) / 1500)));
        });
      };
      if (!('IntersectionObserver' in window)) return parti();
      var o = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { parti(); o.disconnect(); }
      }, { threshold: .45 });
      o.observe(foglio);
    }, spegni);
  }

  /* le immagini dell'inchiostro si scaricano quando ci si avvicina */
  function quandoVicino(el, fai) {
    if (!('IntersectionObserver' in window)) return fai();
    var o = new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) { o.disconnect(); fai(); }
    }, { rootMargin: '100% 0px' });
    o.observe(el);
  }
  quandoVicino(rullo, caricaRullo);
  quandoVicino(foglio, caricaFoglio);

  /* ---------- comparse ---------- */
  var daVedere = $$('.rv');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      var n = 0;
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.style.setProperty('--d', (n++ * .07) + 's');
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -6% 0px' });
    daVedere.forEach(function (el) { io.observe(el); });
  } else daVedere.forEach(function (el) { el.classList.add('in'); });

  /* ---------- scorrimento ---------- */
  var barra = $('.barra'), voci = $$('.barra__voci a'), nomi = $$('.voce h3 span');
  function scorri() {
    var y = window.scrollY, vh = window.innerHeight;
    barra.classList.toggle('su', y > hero.offsetHeight * .6);

    var qui = -1;
    voci.forEach(function (a, i) {
      if ($(a.getAttribute('href')).getBoundingClientRect().top < vh * .5) qui = i;
    });
    voci.forEach(function (a, i) {
      if (i === qui) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });

    if (!teleInk) return;
    if (apertura.pronta && y < hero.offsetHeight) disegnaApertura();

    var r = rullo.getBoundingClientRect();
    var p = stretto(-r.top / Math.max(1, r.height - vh));
    voluto = Math.round(p * (mostrati.length - 1));
    segnaTacca();
    avanza();

    nomi.forEach(function (s) {
      var t = s.getBoundingClientRect().top;
      s.style.setProperty('--p', stretto((vh * .92 - t) / (vh * .42)).toFixed(3));
    });
  }
  var attesa = false;
  window.addEventListener('scroll', function () {
    if (attesa) return; attesa = true;
    requestAnimationFrame(function () { attesa = false; scorri(); });
  }, { passive: true });
  window.addEventListener('resize', scorri);
  scorri();

  /* ---------- menu ---------- */
  var tenda = $('.tenda');
  $('.barra .apri').addEventListener('click', function () { tenda.showModal(); });
  $('.tenda__chiudi').addEventListener('click', function () { tenda.close(); });
  $$('.tenda a').forEach(function (a) { a.addEventListener('click', function () { tenda.close(); }); });

  /* ---------- foto ingrandita: frecce, dito, tastiera ---------- */
  var lente = $('.lente'), grande = $('.lente__foto img'), conta = $('.lente__conta');
  var lista = [], n = 0, partenza = null;
  function mostra(i) {
    n = (i + lista.length) % lista.length;
    var img = $('img', lista[n]);
    grande.src = img.src;
    grande.alt = img.alt;
    conta.textContent = lista.length > 1 ? (n + 1) + ' di ' + lista.length : '';
    $('.lente__prima').hidden = $('.lente__dopo').hidden = lista.length < 2;
  }
  function scivola(verso) {
    mostra(n + verso);
    if (!fermo && grande.animate) grande.animate(
      [{ opacity: 0, transform: 'translateX(' + verso * 3 + 'rem) scale(.96)' }, { opacity: 1, transform: 'none' }],
      { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' });
  }
  function apri(chi, gruppo, i) {
    lista = gruppo; partenza = chi;
    mostra(i);
    lente.showModal();
  }
  opere.forEach(function (o, i) { o.addEventListener('click', function () { apri(o, opere, i); }); });
  quadro.addEventListener('click', function () {
    var nome = mostrati[voluto];
    var i = opere.map(function (o) { return $('img', o).getAttribute('src'); }).indexOf('foto/' + nome + '.jpg');
    apri(quadro, opere, Math.max(0, i));
  });
  foglio.addEventListener('click', function () { apri(foglio, [foglio], 0); });
  $('.lente__chiudi').addEventListener('click', function () { lente.close(); });
  $('.lente__prima').addEventListener('click', function () { scivola(-1); });
  $('.lente__dopo').addEventListener('click', function () { scivola(1); });
  lente.addEventListener('keydown', function (e) {
    if (lista.length < 2) return;
    if (e.key === 'ArrowLeft') scivola(-1);
    if (e.key === 'ArrowRight') scivola(1);
  });
  lente.addEventListener('close', function () { if (partenza) partenza.focus({ preventScroll: true }); });
  var x0 = null, zona = $('.lente__foto');
  grande.draggable = false;
  zona.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
  zona.addEventListener('pointerup', function (e) {
    if (x0 === null || lista.length < 2) return;
    var dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 45) scivola(dx < 0 ? 1 : -1);
  });

  /* ---------- aperto o chiuso, ora italiana ---------- */
  var d = new Date(), g = d.getDay(), m = d.getHours() * 60 + d.getMinutes();
  var anno = d.getFullYear(), mese = d.getMonth() + 1, giorno = d.getDate();
  try {
    var o = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', weekday: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).forEach(function (p) { o[p.type] = p.value; });
    g = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday);
    m = o.hour * 60 + Number(o.minute);
    anno = Number(o.year); mese = Number(o.month); giorno = Number(o.day);
  } catch (e) {}
  var oggi = $('.orari [data-g="' + g + '"]'); if (oggi) oggi.classList.add('oggi');
  /* feste nazionali: gli orari di Maps non valgono, meglio far chiamare */
  function pasquetta(a) {
    var c = Math.floor(a / 100), n = a % 19;
    var h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * n + 15) % 30;
    var i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - n) / 11));
    var l = i - (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7;
    var me = 3 + Math.floor((l + 40) / 44);
    return Date.UTC(a, me - 1, l + 28 - 31 * Math.floor(me / 4) + 1);
  }
  function festa(t) {
    var x = new Date(t);
    return ['1-1', '6-1', '25-4', '1-5', '2-6', '15-8', '4-10', '1-11', '8-12', '25-12', '26-12'].indexOf(x.getUTCDate() + '-' + (x.getUTCMonth() + 1)) >= 0 || t === pasquetta(x.getUTCFullYear());
  }
  var qui = Date.UTC(anno, mese - 1, giorno), feriale = g >= 1 && g <= 5;
  var testo;
  if (feriale && festa(qui)) testo = 'Oggi è festa: chiama prima di venire';
  else if (feriale && m >= 600 && m < 780) testo = 'Aperto ora, fino alle 13:00';
  else if (feriale && m >= 960 && m < 1140) testo = 'Aperto ora, fino alle 19:00';
  else if (feriale && m < 600) testo = 'Chiuso ora, apre alle 10:00';
  else if (feriale && m >= 780 && m < 960) testo = 'Chiuso ora, riapre alle 16:00';
  else {
    var fra = 1;
    while ((g + fra) % 7 === 0 || (g + fra) % 7 === 6 || festa(qui + fra * 864e5)) fra++;
    testo = 'Chiuso ora, riapre ' + (fra === 1 ? 'domani' : ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'][(g + fra) % 7]) + ' alle 10:00';
  }
  $('#stato').textContent = testo;
})();

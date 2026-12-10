/* ============================================================
   BOBBY WHITE — "MAIN EVENT" behaviour
   - file:// preview helper (folder links → index.html)
   - Menu mode: panes, keyboard, synthesised audio, boot screen
   Content is never trapped: every pane is a real #anchor and
   the whole page works as a plain scroll without this file.
   ============================================================ */
(function () {
  'use strict';
  var root = document.documentElement;

  /* ---- local preview: make folder links open index.html ---- */
  if (location.protocol === 'file:') {
    document.querySelectorAll('a[href]').forEach(function (a) {
      var h = a.getAttribute('href');
      if (!h || /^[a-z]+:|^#|^\/\//i.test(h)) return;
      var parts = h.split('#'), p = parts[0];
      if (p === '' ) return;
      if (p.slice(-1) === '/') a.setAttribute('href', p + 'index.html' + (parts[1] ? '#' + parts[1] : ''));
    });
  }

  /* ---- view toggle (both modes) ---- */
  function setView(v) { try { localStorage.setItem('bw-view', v); } catch (e) {} }
  document.querySelectorAll('[data-view]').forEach(function (a) {
    a.addEventListener('click', function () { setView(a.getAttribute('data-view')); });
  });

  /* ---- trailer: swap the poster for a YouTube player on click ---- */
  document.querySelectorAll('a.vid[data-yt]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + a.getAttribute('data-yt') + '?autoplay=1&rel=0';
      f.title = 'Trailer';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      var box = document.createElement('div'); box.className = 'vid'; box.appendChild(f);
      a.replaceWith(box);
    });
  });

  /* ---- CV request: confirmation after FormSubmit redirects back ---- */
  if (/[?&]cv=sent/.test(location.search)) {
    var sent = document.getElementById('cv-sent'), row = document.querySelector('.cv-row');
    if (sent) { sent.hidden = false; if (row) row.hidden = true; }
  }

  if (!root.classList.contains('mm')) return;
  if (!window.matchMedia('(min-width:900px) and (min-height:560px)').matches) return;

  /* ============================================================
     AUDIO — synthesised Web Audio, no files. Never before a gesture.
     ============================================================ */
  var Snd = (function () {
    var ctx = null, on = true;
    try { on = localStorage.getItem('bw-sfx') !== 'off'; } catch (e) {}
    function init() {
      if (!ctx) { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); }
      if (ctx.state === 'suspended') ctx.resume();
    }
    function tone(freq, dur, type, vol, slideTo) {
      if (!on || !ctx) return;
      var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol || .05, t + .006);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + .02);
    }
    function noise(dur, vol) {
      if (!on || !ctx) return;
      var n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
      var s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = 1400; g.gain.value = vol; s.buffer = buf;
      s.connect(f); f.connect(g); g.connect(ctx.destination); s.start();
    }
    return {
      start: init,
      move:   function () { tone(760, .045, 'square', .04); },
      hover:  function () { tone(1150, .022, 'sine', .018); },
      select: function () { tone(420, .09, 'square', .05, 880); noise(.06, .035); },
      back:   function () { tone(620, .1, 'square', .04, 300); },
      boot:   function () { tone(300, .1, 'sawtooth', .045, 900); setTimeout(function () { tone(880, .2, 'square', .04, 1320); noise(.14, .03); }, 110); },
      set:    function (v) { on = v; try { localStorage.setItem('bw-sfx', v ? 'on' : 'off'); } catch (e) {} if (v) { init(); tone(900, .05, 'square', .04); } },
      isOn:   function () { return on; }
    };
  })();

  /* ============================================================
     PANES
     ============================================================ */
  var items = [].slice.call(document.querySelectorAll('.mi'));
  var panes = [].slice.call(document.querySelectorAll('.pane'));
  var nowEl = document.getElementById('now');
  var stage = document.getElementById('stage');
  var keys = items.map(function (m) { return m.getAttribute('data-p'); });
  var idx = 0, booted = false;

  function go(i, sound) {
    if (i < 0) i = items.length - 1;
    if (i >= items.length) i = 0;
    idx = i;
    var key = keys[i];
    items.forEach(function (m, n) {
      m.classList.toggle('sel', n === i);
      if (n === i) m.setAttribute('aria-current', 'true'); else m.removeAttribute('aria-current');
    });
    panes.forEach(function (p) { p.classList.toggle('on', p.id === key); });
    nowEl.textContent = String(i + 1).padStart(2, '0') + ' · ' + items[i].querySelector('.txt').textContent;
    stage.scrollTop = 0;
    if (history.replaceState) history.replaceState(null, '', '#' + key);
    if (sound) Snd.select();
  }

  items.forEach(function (m, i) {
    m.addEventListener('click', function (e) { e.preventDefault(); go(i, true); });
    m.addEventListener('mouseenter', function () { if (i !== idx) Snd.hover(); });
  });

  /* in-page links to a pane (e.g. "Get in touch" → #contact) switch panes */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    if (a.classList.contains('mi')) return;
    a.addEventListener('click', function (e) {
      var k = a.getAttribute('href').slice(1), i = keys.indexOf(k);
      if (i > -1) { e.preventDefault(); go(i, true); }
    });
  });
  window.addEventListener('hashchange', function () {
    var i = keys.indexOf(location.hash.slice(1)); if (i > -1 && i !== idx) go(i, false);
  });

  document.querySelectorAll('.btn, .tbtn').forEach(function (b) { b.addEventListener('mouseenter', Snd.hover); });
  document.querySelectorAll('.card, .cli, .pf').forEach(function (c) { c.addEventListener('mouseenter', Snd.hover); });

  /* ---- start on the pane in the URL, else the first ---- */
  var startAt = keys.indexOf(location.hash.slice(1));
  go(startAt > -1 ? startAt : 0, false);

  /* ---- boot screen: first visit only, never over a deep link ---- */
  var boot = document.getElementById('boot');
  var seen = false;
  try { seen = sessionStorage.getItem('bw-booted') === '1'; } catch (e) {}
  function start() {
    if (booted) return; booted = true;
    Snd.start(); Snd.boot();
    boot.classList.add('gone');
    setTimeout(function () { boot.hidden = true; }, 500);
    try { sessionStorage.setItem('bw-booted', '1'); } catch (e) {}
  }
  if (startAt === -1 && !seen) {
    boot.hidden = false;
    boot.addEventListener('click', start);
    var pressBtn = boot.querySelector('.press');
    if (pressBtn) pressBtn.focus({ preventScroll: true });
  } else {
    booted = true;
    document.addEventListener('pointerdown', function once() { Snd.start(); document.removeEventListener('pointerdown', once); });
  }

  /* ---- SFX toggle ---- */
  var sfxBtn = document.getElementById('sfx');
  function paintSfx() {
    var v = Snd.isOn();
    sfxBtn.textContent = v ? '◼ SFX on' : '◻ SFX off';
    sfxBtn.classList.toggle('off', !v);
    sfxBtn.setAttribute('aria-pressed', v ? 'true' : 'false');
  }
  paintSfx();
  sfxBtn.addEventListener('click', function (e) { e.stopPropagation(); Snd.set(!Snd.isOn()); paintSfx(); });

  /* ---- keyboard ---- */
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (!booted) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); start(); }
      return;
    }
    var t = e.target.tagName;
    if (t === 'INPUT' || t === 'TEXTAREA') return;
    switch (e.key) {
      case 'ArrowDown': case 's': case 'S': e.preventDefault(); go(idx + 1, false); Snd.move(); items[idx].focus({ preventScroll: true }); break;
      case 'ArrowUp':   case 'w': case 'W': e.preventDefault(); go(idx - 1, false); Snd.move(); items[idx].focus({ preventScroll: true }); break;
      case 'Escape':    Snd.back(); go(0, false); break;
      case 'm': case 'M': sfxBtn.click(); break;
    }
  });
})();

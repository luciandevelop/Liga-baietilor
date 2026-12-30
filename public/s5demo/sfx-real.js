/* PLAY LEAGUE · Sezonul 5 · sunete REALE (fișiere), fără sinteză din cod.
   Același API ca biblioteca veche: SFX.unlock(), SFX.play(nume), SFX.enabled, SFX.setEnabled(b), SFX.asked(), SFX.stopAll(), SFX.preload().
   Un nume fără fișier = liniște. Harta implicită se poate schimba cu window.SFX_MAP înainte de includere. */
(function () {
  var BASE = (function () {
    var s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/[^/]*$/, "") : "/s5demo/";
  })();
  var FILES = { corn: "audio/corn.mp3", sabii: "audio/sabii.mp3" };
  var MAP = window.SFX_MAP || { horn: "corn", clash: "sabii", hit: "sabii" };
  var VOL = { corn: 0.8, sabii: 0.7 };
  var K = "pl_s5_sound";
  var en = true, asked = false;
  try { var v = localStorage.getItem(K); asked = v !== null; en = v !== "off"; } catch (e) {}
  var ctx = null, bufs = {}, loading = {}, live = [];
  function load(k) {
    if (!ctx || bufs[k] || loading[k]) return;
    loading[k] = true;
    fetch(BASE + FILES[k]).then(function (r) { return r.arrayBuffer(); }).then(function (ab) {
      return new Promise(function (ok, ko) { ctx.decodeAudioData(ab, ok, ko); });
    }).then(function (b) { bufs[k] = b; }).catch(function () { loading[k] = false; });
  }
  function htmlPlay(k, vol) {
    try { var a = new Audio(BASE + FILES[k]); a.volume = vol; a.play().catch(function () {}); live.push({ stop: function () { a.pause(); } }); } catch (e) {}
  }
  window.SFX = {
    unlock: function () {
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}
      try {
        if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (C) ctx = new C(); }
        if (ctx) {
          if (ctx.resume) ctx.resume();
          var b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);
          Object.keys(FILES).forEach(load);
        }
      } catch (e) {}
    },
    asked: function () { return asked; },
    get enabled() { return en; },
    setEnabled: function (b) { en = !!b; asked = true; try { localStorage.setItem(K, b ? "on" : "off"); } catch (e) {} if (!b) this.stopAll(); },
    set: function () {},
    has: function (n) { return !!MAP[n]; },
    preload: function () {},
    play: function (n, o) {
      var k = MAP[n];
      if (!en || !k || !FILES[k]) return 0;
      var vol = Math.min(1, (o && o.vol) || 1) * (VOL[k] || 1);
      try {
        if (ctx && bufs[k]) {
          if (ctx.resume) ctx.resume();
          var src = ctx.createBufferSource(), g = ctx.createGain();
          src.buffer = bufs[k]; g.gain.value = vol; src.connect(g); g.connect(ctx.destination); src.start(0);
          live.push({ stop: function () { try { src.stop(); } catch (e) {} } });
          return bufs[k].duration;
        }
        htmlPlay(k, vol);
      } catch (e) {}
      return 0;
    },
    stopAll: function () { live.forEach(function (x) { try { x.stop(); } catch (e) {} }); live = []; }
  };
})();

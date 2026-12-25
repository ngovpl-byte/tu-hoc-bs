(function () {
  'use strict';

  var host = document.getElementById('focusMusicDock');
  if (!host) return;

  var PREFS_KEY = 'thbs_focus_music_v1';
  var TIMER_OPTIONS = [0, 25, 50, 90];
  var SYNTH_TRACKS = [
    { title: '🌧 Tiếng mưa nhẹ tập trung (Offline)', type: 'synth', mode: 'rain' },
    { title: '🌊 Sóng Brown Noise chống xao nhãng', type: 'synth', mode: 'brown' }
  ];

  var prefs = { volume: 0.45, muted: false, collapsed: false };
  try {
    Object.assign(prefs, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'));
  } catch (e) {}

  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {}
  }

  var tracks = SYNTH_TRACKS.slice();
  var idx = 0;
  var playing = false;
  var timerIdx = 0;
  var timerSec = 0;
  var timerInt = null;

  var audio = new Audio();
  audio.loop = true;
  audio.volume = prefs.muted ? 0 : Math.min(1, Math.max(0, Number(prefs.volume) || 0.45));

  var actx = null;
  var synthGain = null;
  var synthSrc = null;

  function stopAll() {
    try { audio.pause(); } catch (e) {}
    if (synthSrc) {
      try { synthSrc.stop(); } catch (e) {}
      try { synthSrc.disconnect(); } catch (e) {}
      synthSrc = null;
    }
    if (synthGain) {
      try { synthGain.disconnect(); } catch (e) {}
      synthGain = null;
    }
    playing = false;
  }

  function startSynth(mode) {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    if (!actx) actx = new Ctx();
    if (actx.state === 'suspended') actx.resume().catch(function () {});

    var sr = actx.sampleRate || 44100;
    var len = sr * 3;
    var buf = actx.createBuffer(1, len, sr);
    var data = buf.getChannelData(0);

    if (mode === 'brown') {
      var last = 0;
      for (var i = 0; i < len; i++) {
        var w = Math.random() * 2 - 1;
        data[i] = (last + 0.02 * w) / 1.02;
        last = data[i];
        data[i] *= 2.6;
      }
    } else {
      var b0 = 0, b1 = 0, b2 = 0;
      for (var j = 0; j < len; j++) {
        var r = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + r * 0.099046;
        b1 = 0.96300 * b1 + r * 0.2965164;
        b2 = 0.57000 * b2 + r * 1.0526913;
        data[j] = (b0 + b1 + b2 + r * 0.1848) * 0.06;
      }
    }

    synthSrc = actx.createBufferSource();
    synthSrc.buffer = buf;
    synthSrc.loop = true;
    synthGain = actx.createGain();
    synthGain.gain.value = prefs.muted ? 0 : Math.min(1, Math.max(0, Number(prefs.volume) || 0.45));
    synthSrc.connect(synthGain);
    synthGain.connect(actx.destination);
    synthSrc.start(0);
    return true;
  }

  function playCurrent() {
    stopAll();
    var t = tracks[idx] || tracks[0];
    if (t.type === 'synth') {
      playing = startSynth(t.mode);
    } else {
      audio.src = t.file;
      audio.volume = prefs.muted ? 0 : Math.min(1, Math.max(0, Number(prefs.volume) || 0.45));
      audio.play().catch(function () {});
      playing = true;
    }
    render();
  }

  function togglePlay() {
    if (playing) {
      stopAll();
      render();
    } else {
      playCurrent();
    }
  }

  function cycleTimer() {
    timerIdx = (timerIdx + 1) % TIMER_OPTIONS.length;
    if (timerInt) { clearInterval(timerInt); timerInt = null; }
    var mins = TIMER_OPTIONS[timerIdx];
    timerSec = mins * 60;
    if (mins > 0) {
      timerInt = setInterval(function () {
        timerSec -= 1;
        if (timerSec <= 0) {
          clearInterval(timerInt);
          timerInt = null;
          timerIdx = 0;
          stopAll();
        }
        render();
      }, 1000);
    }
    render();
  }

  function fmtTimer(s) {
    if (!s || s <= 0) return 'Hẹn giờ';
    var m = Math.floor(s / 60);
    var sec = s % 60;
    return m + ':' + (sec < 10 ? '0' : '') + sec;
  }

  function render() {
    var t = tracks[idx] || tracks[0];
    var volPct = Math.round((Number(prefs.volume) || 0.45) * 100);
    host.innerHTML =
      '<div style="background:#f8fafc;border:1px solid #d8e2e7;border-radius:8px;padding:10px 14px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;font-size:0.86rem;color:#0f2942;">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" id="thbsPlayBtn" style="padding:5px 12px;border-radius:6px;border:none;background:#0d7377;color:#fff;font-weight:700;cursor:pointer;">' + (playing ? '⏸ Tạm dừng' : '▶ Nhạc tập trung') + '</button>' +
          '<button type="button" id="thbsNextBtn" style="padding:5px 10px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;color:#0f2942;font-weight:600;cursor:pointer;">Đổi âm thanh ↻</button>' +
          '<span style="font-weight:600;color:#334155;">' + t.title + '</span>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '<label style="display:flex;align-items:center;gap:6px;">🔊 <input type="range" id="thbsVol" min="0" max="100" value="' + volPct + '" style="width:85px;"></label>' +
          '<button type="button" id="thbsTimerBtn" style="padding:4px 10px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;color:#0f4c81;font-weight:600;cursor:pointer;">⏱ ' + fmtTimer(timerSec) + '</button>' +
        '</div>' +
      '</div>';

    var playBtn = document.getElementById('thbsPlayBtn');
    var nextBtn = document.getElementById('thbsNextBtn');
    var volEl = document.getElementById('thbsVol');
    var timerBtn = document.getElementById('thbsTimerBtn');
    if (playBtn) playBtn.onclick = togglePlay;
    if (nextBtn) nextBtn.onclick = function () {
      idx = (idx + 1) % tracks.length;
      if (playing) playCurrent();
      else render();
    };
    if (volEl) volEl.oninput = function () {
      prefs.volume = Math.max(0, Math.min(1, Number(volEl.value) / 100));
      prefs.muted = prefs.volume === 0;
      audio.volume = prefs.volume;
      if (synthGain) synthGain.gain.value = prefs.volume;
      savePrefs();
    };
    if (timerBtn) timerBtn.onclick = cycleTimer;
  }

  render();

  if (window.location.protocol !== 'file:') {
    fetch('/api/music')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && Array.isArray(data.tracks) && data.tracks.length) {
          tracks = SYNTH_TRACKS.concat(data.tracks);
          render();
        }
      })
      .catch(function () {});
  }
})();

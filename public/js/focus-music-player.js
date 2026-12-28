(function () {
  'use strict';

  // Nếu đang chạy trong iframe và trang cha đã có trình phát nhạc -> không tạo bản trùng lặp
  if (window.self !== window.top) {
    try {
      var topDoc = window.top.document;
      if (topDoc && (topDoc.getElementById('focusMusicDock') || topDoc.getElementById('focusMusicHost'))) {
        return;
      }
    } catch (e) {}
  }

  if (window.__THBS_MUSIC_MOUNTED__ || document.getElementById('focusMusicHost')) return;
  window.__THBS_MUSIC_MOUNTED__ = true;

  var PREFS_KEY = 'thbs_focus_music_mp3_v2';
  var TIMER_OPTIONS = [0, 25, 50, 90];

  var prefs = {
    volume: 0.55,
    muted: false,
    loopMode: 'all', // 'all' | 'one'
    trackIdx: 0,
    collapsed: false,
    lastFile: ''
  };
  try {
    Object.assign(prefs, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'));
  } catch (e) {}

  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {}
  }

  function inferMusicBase() {
    try {
      var scripts = document.querySelectorAll('script[src*="focus-music-player.js"]');
      for (var i = scripts.length - 1; i >= 0; i--) {
        var src = scripts[i].getAttribute('src') || '';
        if (src) {
          return src.replace(/js\/focus-music-player\.js.*$/i, 'music/');
        }
      }
    } catch (e) {}
    return '/music/';
  }

  var musicBase = inferMusicBase();
  var tracks = [];
  var loadingTracks = /^https?:$/i.test(window.location.protocol);
  var playing = false;
  var timerIdx = 0;
  var timerSec = 0;
  var timerInt = null;
  var seeking = false;

  var audio = new Audio();
  audio.preload = 'metadata';
  audio.volume = prefs.muted ? 0 : Math.min(1, Math.max(0, Number(prefs.volume) || 0.55));

  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '00:00';
    var s = Math.floor(sec);
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var r = s % 60;
    var mm = (m < 10 ? '0' : '') + m;
    var rr = (r < 10 ? '0' : '') + r;
    return h > 0 ? (h + ':' + mm + ':' + rr) : (mm + ':' + rr);
  }

  function getStaticFallbackTracks() {
    var list = Array.isArray(window.FOCUS_MUSIC_TRACKS) ? window.FOCUS_MUSIC_TRACKS : [];
    return list.map(function (t) {
      var f = String((t && t.file) || '');
      var u = /^https?:|^\/|^\.\.?\/|^blob:/i.test(f) ? f : (musicBase + encodeURIComponent(f));
      return {
        title: (t && t.title) || f,
        file: u,
        url: u,
        type: 'audio'
      };
    });
  }

  function normalizeTrack(t) {
    var u = (t && (t.url || t.file)) || '';
    return {
      title: (t && t.title) || u,
      file: u,
      url: u,
      type: 'audio'
    };
  }

  function syncAudioVolume() {
    audio.volume = prefs.muted ? 0 : Math.min(1, Math.max(0, Number(prefs.volume) || 0.55));
  }

  function stopMp3() {
    try { audio.pause(); } catch (e) {}
    playing = false;
  }

  function loadAndPlay(newIdx, autoPlay) {
    if (!tracks.length) return;
    if (typeof newIdx === 'number') {
      prefs.trackIdx = ((newIdx % tracks.length) + tracks.length) % tracks.length;
    }
    var t = tracks[prefs.trackIdx] || tracks[0];
    if (!t) return;
    var targetSrc = t.url || t.file;
    prefs.lastFile = targetSrc;
    savePrefs();

    if (audio.getAttribute('data-file') !== targetSrc) {
      audio.src = targetSrc;
      audio.setAttribute('data-file', targetSrc);
      audio.load();
    }
    syncAudioVolume();

    if (autoPlay) {
      audio.play().then(function () {
        playing = true;
        onStateChange();
      }).catch(function () {
        playing = false;
        onStateChange();
      });
    } else {
      playing = false;
      onStateChange();
    }
  }

  function toggleMp3() {
    if (!tracks.length) return;
    if (playing) {
      stopMp3();
      onStateChange();
    } else {
      loadAndPlay(prefs.trackIdx, true);
    }
  }

  function cycleTimer(onTickDone) {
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
          timerSec = 0;
          stopMp3();
          if (onTickDone) onTickDone();
          onStateChange();
          return;
        }
        onStateChange();
      }, 1000);
    }
    onStateChange();
  }

  audio.addEventListener('play', function () { playing = true; onStateChange(); });
  audio.addEventListener('pause', function () { playing = false; onStateChange(); });
  audio.addEventListener('ended', function () {
    if (!tracks.length) return;
    if (prefs.loopMode === 'one' || tracks.length === 1) {
      audio.currentTime = 0;
      audio.play().catch(function () {});
    } else {
      var nextIdx = (prefs.trackIdx + 1) % tracks.length;
      prefs.trackIdx = nextIdx;
      var t = tracks[nextIdx];
      var targetSrc = t.url || t.file;
      prefs.lastFile = targetSrc;
      savePrefs();
      audio.src = targetSrc;
      audio.setAttribute('data-file', targetSrc);
      audio.currentTime = 0;
      audio.play().catch(function () {});
      onStateChange();
    }
  });

  var dockEl = document.getElementById('focusMusicDock');
  var onStateChange = function () {};
  var renderFn = function () {};

  if (dockEl) {
    // Chế độ Dock trên trang viewer (/hoc/<slug>)
    onStateChange = function () {
      var playBtn = document.getElementById('thbsPlayBtn');
      if (playBtn) playBtn.textContent = playing ? 'Tạm dừng' : 'Phát nhạc';
      var timerBtn = document.getElementById('thbsTimerBtn');
      if (timerBtn) timerBtn.textContent = timerSec > 0 ? 'Pomodoro: ' + fmtTime(timerSec) : 'Hẹn giờ Pomodoro';
      var loopBtn = document.getElementById('thbsLoopBtn');
      if (loopBtn) loopBtn.textContent = prefs.loopMode === 'one' ? 'Lặp: 1 bài' : 'Lặp: Tất cả';
      var sel = document.getElementById('thbsTrackSel');
      if (sel && tracks[prefs.trackIdx]) sel.value = String(prefs.trackIdx);
    };

    audio.addEventListener('timeupdate', function () {
      if (seeking) return;
      var seekEl = document.getElementById('thbsSeek');
      var timeEl = document.getElementById('thbsTime');
      if (seekEl && audio.duration) {
        seekEl.value = String(Math.round((audio.currentTime / audio.duration) * 1000));
      }
      if (timeEl) {
        timeEl.textContent = fmtTime(audio.currentTime) + ' / ' + fmtTime(audio.duration || 0);
      }
    });

    renderFn = function () {
      var volPct = Math.round((Number(prefs.volume) || 0.55) * 100);
      var curIdx = Math.min(prefs.trackIdx || 0, Math.max(0, tracks.length - 1));
      prefs.trackIdx = curIdx;

      var trackOptions = tracks.map(function (t, i) {
        return '<option value="' + i + '"' + (i === curIdx ? ' selected' : '') + '>' + t.title + '</option>';
      }).join('');

      dockEl.innerHTML =
        '<div class="music-dock-card">' +
          '<div class="music-dock-head">' +
            '<div class="music-dock-title">' +
              '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>' +
              '<span>Âm thanh Tập trung MP3 &amp; Pomodoro</span>' +
              '<span class="music-dock-count">' + tracks.length + ' bản MP3</span>' +
            '</div>' +
            '<div class="music-dock-actions">' +
              '<button type="button" id="thbsLoopBtn" class="music-btn">' + (prefs.loopMode === 'one' ? 'Lặp: 1 bài' : 'Lặp: Tất cả') + '</button>' +
              '<button type="button" id="thbsTimerBtn" class="music-btn">' + (timerSec > 0 ? 'Pomodoro: ' + fmtTime(timerSec) : 'Hẹn giờ Pomodoro') + '</button>' +
              '<button type="button" id="thbsCollapseBtn" class="music-btn">' + (prefs.collapsed ? 'Mở rộng' : 'Thu gọn') + '</button>' +
            '</div>' +
          '</div>' +
          (prefs.collapsed ? '' : (
            '<div class="music-dock-controls">' +
              (tracks.length
                ? '<button type="button" id="thbsPrevBtn" title="Bài trước" class="music-btn">Trước</button>' +
                  '<button type="button" id="thbsPlayBtn" class="music-btn music-btn-primary">' + (playing ? 'Tạm dừng' : 'Phát nhạc') + '</button>' +
                  '<button type="button" id="thbsNextBtn" title="Bài tiếp" class="music-btn">Tiếp</button>' +
                  '<select id="thbsTrackSel" class="music-select" aria-label="Chọn bản nhạc nền">' + trackOptions + '</select>' +
                  '<input type="range" id="thbsSeek" min="0" max="1000" value="0" style="width:130px;" title="Tua thời gian">' +
                  '<span id="thbsTime" class="music-time">' + fmtTime(audio.currentTime) + ' / ' + fmtTime(audio.duration || 0) + '</span>' +
                  '<label style="display:flex;align-items:center;gap:6px;font-size:12px;color:#425669;">Âm lượng <input type="range" id="thbsVol" min="0" max="100" value="' + volPct + '" style="width:76px;"></label>' +
                  '<label class="music-btn" style="cursor:pointer;margin:0;">+MP3<input type="file" id="thbsAddMp3" accept=".mp3,.m4a,audio/*" multiple style="display:none;"></label>'
                : '<span style="color:#647789;">' + (loadingTracks ? 'Đang tải danh sách nhạc nền...' : 'Chưa có file nhạc MP3.') + '</span>') +
            '</div>'
          )) +
        '</div>';

      var timerBtn = document.getElementById('thbsTimerBtn');
      var loopBtn = document.getElementById('thbsLoopBtn');
      var colBtn = document.getElementById('thbsCollapseBtn');
      if (timerBtn) timerBtn.onclick = function () { cycleTimer(renderFn); };
      if (loopBtn) loopBtn.onclick = function () {
        prefs.loopMode = prefs.loopMode === 'one' ? 'all' : 'one';
        savePrefs();
        onStateChange();
      };
      if (colBtn) colBtn.onclick = function () { prefs.collapsed = !prefs.collapsed; savePrefs(); renderFn(); };

      var playBtn = document.getElementById('thbsPlayBtn');
      var prevBtn = document.getElementById('thbsPrevBtn');
      var nextBtn = document.getElementById('thbsNextBtn');
      var trackSel = document.getElementById('thbsTrackSel');
      var seekEl = document.getElementById('thbsSeek');
      var volEl = document.getElementById('thbsVol');
      var addMp3 = document.getElementById('thbsAddMp3');

      if (playBtn) playBtn.onclick = toggleMp3;
      if (prevBtn) prevBtn.onclick = function () { loadAndPlay(prefs.trackIdx - 1, true); };
      if (nextBtn) nextBtn.onclick = function () { loadAndPlay(prefs.trackIdx + 1, true); };
      if (trackSel) trackSel.onchange = function () { loadAndPlay(Number(trackSel.value), true); };
      if (seekEl) {
        seekEl.onmousedown = function () { seeking = true; };
        seekEl.ontouchstart = function () { seeking = true; };
        seekEl.onchange = function () {
          if (audio.duration) {
            audio.currentTime = (Number(seekEl.value) / 1000) * audio.duration;
          }
          seeking = false;
        };
      }
      if (volEl) volEl.oninput = function () {
        prefs.volume = Math.max(0, Math.min(1, Number(volEl.value) / 100));
        prefs.muted = prefs.volume <= 0.01;
        syncAudioVolume();
        savePrefs();
      };
      if (addMp3) addMp3.onchange = function (ev) {
        var files = Array.prototype.slice.call(ev.target.files || []);
        if (!files.length) return;
        var firstIdx = tracks.length;
        files.forEach(function (f) {
          var u = URL.createObjectURL(f);
          tracks.push({ title: '🎵 ' + f.name.replace(/\.[^.]+$/, ''), file: u, url: u, type: 'audio' });
        });
        renderFn();
        loadAndPlay(firstIdx, true);
        ev.target.value = '';
      };
    };

    renderFn();
  } else {
    // Chế độ Thanh nổi cuối màn hình (mở toàn màn hình /apps/<slug>/index.html hoặc offline file://)
    var host = document.createElement('div');
    host.id = 'focusMusicHost';
    var shadow = host.attachShadow({ mode: 'open' });

    var css = [
      ':host { all: initial; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }',
      '@media print { :host { display: none !important; } }',
      '.fm-wrap { position: fixed; bottom: 8px; left: 14px; right: 64px; max-width: 960px; margin: 0 auto; z-index: 88; pointer-events: none; }',
      '.fm-bar { pointer-events: auto; display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 12px; background: rgba(255,255,255,0.96); color: #0f172a; border: 1px solid #cbd5e1; box-shadow: 0 6px 22px rgba(15, 41, 66, 0.14); backdrop-filter: blur(8px); font-size: 13px; min-height: 44px; flex-wrap: nowrap; }',
      ':host(.dark) .fm-bar { background: rgba(19, 28, 49, 0.96); color: #e2e8f0; border-color: #334155; box-shadow: 0 6px 24px rgba(0, 0, 0, 0.45); }',
      '.fm-pill { pointer-events: auto; display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; background: #0f2942; color: #fff; border: 1px solid rgba(255,255,255,0.2); box-shadow: 0 4px 14px rgba(15,41,66,0.25); cursor: pointer; font-size: 12.5px; font-weight: 600; }',
      ':host(.dark) .fm-pill { background: #0d7377; }',
      '.fm-hidden { display: none !important; }',
      '.fm-btn { appearance: none; border: 1px solid #cbd5e1; background: #f8fafc; color: #0f172a; border-radius: 8px; height: 30px; min-width: 30px; padding: 0 7px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; font-size: 12.5px; font-weight: 600; flex: 0 0 auto; transition: border-color .15s, background .15s; }',
      '.fm-btn:hover { border-color: #0d7377; color: #0d7377; }',
      '.fm-btn.pri { background: #0d7377; color: #fff; border-color: #0d7377; width: 32px; padding: 0; }',
      '.fm-btn.pri:hover { background: #09585b; color: #fff; }',
      '.fm-btn.on { background: #e6f4f4; color: #0d7377; border-color: #0d7377; }',
      ':host(.dark) .fm-btn { background: #1e293b; color: #e2e8f0; border-color: #334155; }',
      ':host(.dark) .fm-btn:hover { border-color: #14b8a6; color: #14b8a6; }',
      ':host(.dark) .fm-btn.pri { background: #14b8a6; color: #0b1120; border-color: #14b8a6; }',
      ':host(.dark) .fm-btn.on { background: rgba(20,184,166,0.18); color: #5eead4; border-color: #14b8a6; }',
      '.fm-eq { display: inline-flex; align-items: flex-end; gap: 2px; height: 14px; width: 14px; flex: 0 0 auto; }',
      '.fm-eq span { display: block; width: 3px; background: #0d7377; border-radius: 2px; height: 4px; }',
      ':host(.dark) .fm-eq span { background: #14b8a6; }',
      '.fm-eq.playing span:nth-child(1) { animation: fmEq .7s infinite alternate; }',
      '.fm-eq.playing span:nth-child(2) { animation: fmEq .5s .2s infinite alternate; }',
      '.fm-eq.playing span:nth-child(3) { animation: fmEq .65s .1s infinite alternate; }',
      '@keyframes fmEq { from { height: 4px; } to { height: 14px; } }',
      '.fm-select { flex: 1 1 170px; min-width: 110px; max-width: 260px; height: 30px; padding: 0 8px; border-radius: 8px; border: 1px solid #cbd5e1; background: #f8fafc; color: #0f172a; font-size: 12.5px; font-weight: 600; outline: none; text-overflow: ellipsis; }',
      ':host(.dark) .fm-select { background: #1e293b; color: #e2e8f0; border-color: #334155; }',
      '.fm-seek-wrap { flex: 1 1 130px; display: flex; align-items: center; gap: 6px; min-width: 100px; }',
      '.fm-range { -webkit-appearance: none; appearance: none; width: 100%; height: 5px; border-radius: 999px; background: #cbd5e1; outline: none; cursor: pointer; }',
      ':host(.dark) .fm-range { background: #334155; }',
      '.fm-range::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 13px; height: 13px; border-radius: 50%; background: #0d7377; cursor: pointer; }',
      ':host(.dark) .fm-range::-webkit-slider-thumb { background: #14b8a6; }',
      '.fm-time { font-variant-numeric: tabular-nums; font-size: 11.5px; color: #475569; white-space: nowrap; flex: 0 0 auto; }',
      ':host(.dark) .fm-time { color: #94a3b8; }',
      '.fm-vol { width: 58px; flex: 0 0 auto; }',
      '.fm-file { display: none; }',
      '@media (max-width: 780px) { .fm-wrap { right: 58px; left: 8px; bottom: 6px; } .fm-bar { flex-wrap: wrap; gap: 6px; padding: 6px 8px; } .fm-select { max-width: none; flex: 1 1 140px; } .fm-vol-wrap { display: none; } }'
    ].join('\n');

    shadow.innerHTML =
      '<style>' + css + '</style>' +
      '<div class="fm-wrap">' +
        '<button type="button" class="fm-pill fm-hidden" id="fmPill" title="Mở trình phát nhạc nền">🎵 Nhạc nền Ghibli</button>' +
        '<div class="fm-bar" id="fmBar">' +
          '<div class="fm-eq" id="fmEq" title="Nhạc nền tự học"><span></span><span></span><span></span></div>' +
          '<button type="button" class="fm-btn" id="fmPrev" title="Phần trước">⏮</button>' +
          '<button type="button" class="fm-btn pri" id="fmPlay" title="Phát / Tạm dừng">▶</button>' +
          '<button type="button" class="fm-btn" id="fmNext" title="Phần tiếp theo">⏭</button>' +
          '<select class="fm-select" id="fmSelect" title="Chọn nhạc nền"></select>' +
          '<div class="fm-seek-wrap">' +
            '<input type="range" class="fm-range" id="fmSeek" min="0" max="100" value="0" title="Tua nhanh" />' +
            '<span class="fm-time" id="fmTime">00:00 / 00:00</span>' +
          '</div>' +
          '<button type="button" class="fm-btn" id="fmLoop" title="Chế độ lặp">🔁</button>' +
          '<button type="button" class="fm-btn" id="fmTimer" title="Hẹn giờ tắt nhạc (25p / 50p / 90p)">⏱</button>' +
          '<span class="fm-vol-wrap" style="display:inline-flex;align-items:center;gap:4px;">' +
            '<button type="button" class="fm-btn" id="fmMute" title="Bật / Tắt tiếng">🔊</button>' +
            '<input type="range" class="fm-range fm-vol" id="fmVol" min="0" max="1" step="0.02" title="Âm lượng" />' +
          '</span>' +
          '<label class="fm-btn" title="Chọn thêm file MP3 từ máy tính" style="margin:0;">📂+MP3<input type="file" class="fm-file" id="fmFile" accept=".mp3,.m4a,audio/*" multiple /></label>' +
          '<button type="button" class="fm-btn" id="fmMin" title="Thu gọn thanh nhạc">–</button>' +
        '</div>' +
      '</div>';

    var mountHost = function () {
      if (!document.body || document.getElementById('focusMusicHost')) return;
      document.body.appendChild(host);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mountHost);
    } else {
      mountHost();
    }

    var elPill = shadow.getElementById('fmPill');
    var elBar = shadow.getElementById('fmBar');
    var elEq = shadow.getElementById('fmEq');
    var elPrev = shadow.getElementById('fmPrev');
    var elPlay = shadow.getElementById('fmPlay');
    var elNext = shadow.getElementById('fmNext');
    var elSelect = shadow.getElementById('fmSelect');
    var elSeek = shadow.getElementById('fmSeek');
    var elTime = shadow.getElementById('fmTime');
    var elLoop = shadow.getElementById('fmLoop');
    var elTimer = shadow.getElementById('fmTimer');
    var elMute = shadow.getElementById('fmMute');
    var elVol = shadow.getElementById('fmVol');
    var elFile = shadow.getElementById('fmFile');
    var elMin = shadow.getElementById('fmMin');

    var baseBodyPad = document.body ? (document.body.style.paddingBottom || '') : '';

    function syncDarkMode() {
      var isDark = document.documentElement.classList.contains('dark') ||
        (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches && !document.documentElement.classList.contains('light'));
      host.classList.toggle('dark', !!isDark);
    }
    syncDarkMode();
    if (window.MutationObserver) {
      new MutationObserver(syncDarkMode).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    }
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', syncDarkMode);
    }

    function applyCollapsed() {
      elBar.classList.toggle('fm-hidden', !!prefs.collapsed);
      elPill.classList.toggle('fm-hidden', !prefs.collapsed);
      if (!document.body) return;
      if (prefs.collapsed) {
        document.body.style.paddingBottom = baseBodyPad;
      } else {
        var curPad = parseInt(window.getComputedStyle(document.body).paddingBottom || '0', 10);
        if (curPad < 64) document.body.style.paddingBottom = '64px';
      }
    }

    onStateChange = function () {
      elPlay.textContent = playing ? '⏸' : '▶';
      elEq.classList.toggle('playing', playing);
      elPill.textContent = playing ? '🎵 Đang phát Ghibli...' : '🎵 Nhạc nền Ghibli';
      elLoop.textContent = prefs.loopMode === 'one' ? '🔂' : '🔁';
      elLoop.title = prefs.loopMode === 'one' ? 'Đang lặp 1 phần' : 'Đang phát lặp liên tục';
      elLoop.classList.toggle('on', prefs.loopMode === 'one');
      elVol.value = prefs.muted ? 0 : prefs.volume;
      elMute.textContent = (prefs.muted || prefs.volume <= 0.01) ? '🔇' : '🔊';
      if (timerSec > 0) {
        elTimer.textContent = '⏱' + Math.ceil(timerSec / 60) + 'p';
        elTimer.classList.add('on');
      } else {
        elTimer.textContent = '⏱';
        elTimer.classList.remove('on');
      }
      if (tracks[prefs.trackIdx]) {
        elSelect.value = String(prefs.trackIdx);
      }
    };

    renderFn = function () {
      elSelect.innerHTML = '';
      tracks.forEach(function (t, i) {
        var opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = t.title;
        elSelect.appendChild(opt);
      });
      if (tracks.length) {
        var curIdx = Math.min(prefs.trackIdx || 0, tracks.length - 1);
        prefs.trackIdx = curIdx;
        elSelect.value = String(curIdx);
      }
      applyCollapsed();
      onStateChange();
    };

    audio.addEventListener('loadedmetadata', function () {
      elTime.textContent = fmtTime(audio.currentTime) + ' / ' + fmtTime(audio.duration);
    });
    audio.addEventListener('timeupdate', function () {
      if (seeking || !audio.duration) return;
      elSeek.value = String((audio.currentTime / audio.duration) * 100);
      elTime.textContent = fmtTime(audio.currentTime) + ' / ' + fmtTime(audio.duration);
    });

    elPlay.onclick = toggleMp3;
    elPrev.onclick = function () { loadAndPlay(prefs.trackIdx - 1, true); };
    elNext.onclick = function () { loadAndPlay(prefs.trackIdx + 1, true); };
    elSelect.onchange = function () { loadAndPlay(Number(elSelect.value) || 0, true); };
    elSeek.addEventListener('input', function () {
      seeking = true;
      if (audio.duration) {
        var t = (parseFloat(elSeek.value) / 100) * audio.duration;
        elTime.textContent = fmtTime(t) + ' / ' + fmtTime(audio.duration);
      }
    });
    elSeek.addEventListener('change', function () {
      if (audio.duration) {
        audio.currentTime = (parseFloat(elSeek.value) / 100) * audio.duration;
      }
      seeking = false;
    });
    elLoop.onclick = function () {
      prefs.loopMode = prefs.loopMode === 'one' ? 'all' : 'one';
      savePrefs();
      onStateChange();
    };
    elTimer.onclick = function () { cycleTimer(); };
    elVol.addEventListener('input', function () {
      prefs.volume = parseFloat(elVol.value);
      prefs.muted = prefs.volume <= 0.01;
      syncAudioVolume();
      onStateChange();
      savePrefs();
    });
    elMute.onclick = function () {
      prefs.muted = !prefs.muted;
      syncAudioVolume();
      onStateChange();
      savePrefs();
    };
    elFile.addEventListener('change', function (ev) {
      var files = Array.prototype.slice.call(ev.target.files || []);
      if (!files.length) return;
      var firstAdded = tracks.length;
      files.forEach(function (f) {
        var u = URL.createObjectURL(f);
        tracks.push({ title: '🎵 ' + f.name.replace(/\.[^.]+$/, ''), file: u, url: u, type: 'audio' });
      });
      renderFn();
      loadAndPlay(firstAdded, true);
      ev.target.value = '';
    });
    elMin.onclick = function () { prefs.collapsed = true; savePrefs(); applyCollapsed(); };
    elPill.onclick = function () { prefs.collapsed = false; savePrefs(); applyCollapsed(); };

    renderFn();
  }

  function applyTrackList(list) {
    tracks = (list || []).map(normalizeTrack);
    var startIdx = 0;
    if (prefs.lastFile) {
      var found = tracks.findIndex(function (x) { return x.file === prefs.lastFile || x.url === prefs.lastFile; });
      if (found >= 0) startIdx = found;
    }
    prefs.trackIdx = startIdx;
    renderFn();
    if (tracks.length) {
      loadAndPlay(startIdx, false);
    }
  }

  if (loadingTracks) {
    var apiEndpoint = dockEl ? '/api/music' : '/api/focus-music';
    fetch(apiEndpoint)
      .then(function (r) { return r.json(); })
      .then(function (data) {
        loadingTracks = false;
        var apiTracks = Array.isArray(data && data.tracks) ? data.tracks : [];
        applyTrackList(apiTracks.length ? apiTracks : getStaticFallbackTracks());
      })
      .catch(function () {
        loadingTracks = false;
        applyTrackList(getStaticFallbackTracks());
      });
  } else {
    applyTrackList(getStaticFallbackTracks());
  }

  // Tự động nạp Thanh Đọc Sách AI khi mở app học toàn màn hình
  try {
    if (window.self === window.top && !document.getElementById('bookTtsDock') && !window.__THBS_TTS_MOUNTED__) {
      var ttsSrc = musicBase.replace(/music\/?$/i, 'js/book-tts-reader.js?v=1');
      if (!document.querySelector('script[src*="book-tts-reader.js"]')) {
        var s = document.createElement('script');
        s.src = ttsSrc;
        s.defer = true;
        (document.head || document.body || document.documentElement).appendChild(s);
      }
    }
  } catch (e) {}
})();

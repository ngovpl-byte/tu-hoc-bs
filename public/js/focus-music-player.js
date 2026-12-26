(function () {
  'use strict';

  // Nếu đang chạy trong iframe và trang cha đã có trình phát nhạc -> không tạo bản trùng lặp
  if (window.self !== window.top) {
    try {
      if (window.parent && window.parent.document && window.parent.document.getElementById('focusMusicDock')) {
        return;
      }
    } catch (e) {}
  }

  var host = document.getElementById('focusMusicDock');
  if (!host) return;

  var PREFS_KEY = 'thbs_focus_music_mp3_v1';
  var TIMER_OPTIONS = [0, 25, 50, 90];

  var prefs = {
    volume: 0.6,
    trackIdx: 0,
    collapsed: false
  };
  try {
    Object.assign(prefs, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'));
  } catch (e) {}

  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {}
  }

  var tracks = [];
  var loadingTracks = window.location.protocol !== 'file:';
  var playing = false;
  var timerIdx = 0;
  var timerSec = 0;
  var timerInt = null;
  var seeking = false;

  var audio = new Audio();
  audio.preload = 'metadata';
  audio.volume = Math.min(1, Math.max(0, Number(prefs.volume) || 0.6));

  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '00:00';
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function stopMp3() {
    try { audio.pause(); } catch (e) {}
    playing = false;
  }

  function playMp3(newIdx) {
    if (!tracks.length) return;
    if (typeof newIdx === 'number') {
      prefs.trackIdx = ((newIdx % tracks.length) + tracks.length) % tracks.length;
    }
    var t = tracks[prefs.trackIdx] || tracks[0];
    if (!t) return;
    if (audio.getAttribute('data-file') !== t.file) {
      audio.src = t.file;
      audio.setAttribute('data-file', t.file);
    }
    audio.volume = Math.min(1, Math.max(0, Number(prefs.volume) || 0.6));
    audio.play().then(function () {
      playing = true;
      updateUiStates();
    }).catch(function () {
      playing = false;
      updateUiStates();
    });
    savePrefs();
  }

  function toggleMp3() {
    if (!tracks.length) return;
    if (playing) {
      stopMp3();
      updateUiStates();
    } else {
      playMp3(prefs.trackIdx);
    }
  }

  audio.addEventListener('ended', function () {
    if (tracks.length) playMp3(prefs.trackIdx + 1);
  });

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
          stopMp3();
          render();
          return;
        }
        var btn = document.getElementById('thbsTimerBtn');
        if (btn) btn.textContent = '⏱ ' + fmtTime(timerSec);
      }, 1000);
    }
    updateUiStates();
  }

  function updateUiStates() {
    var playBtn = document.getElementById('thbsPlayBtn');
    if (playBtn) playBtn.textContent = playing ? '⏸ Tạm dừng' : '▶ Phát nhạc';
    var timerBtn = document.getElementById('thbsTimerBtn');
    if (timerBtn) timerBtn.textContent = timerSec > 0 ? '⏱ ' + fmtTime(timerSec) : '⏱ Hẹn giờ';
    var sel = document.getElementById('thbsTrackSel');
    if (sel && tracks[prefs.trackIdx]) sel.value = String(prefs.trackIdx);
  }

  function render() {
    var volPct = Math.round((Number(prefs.volume) || 0.6) * 100);
    var curIdx = Math.min(prefs.trackIdx || 0, Math.max(0, tracks.length - 1));
    prefs.trackIdx = curIdx;

    var trackOptions = tracks.map(function (t, i) {
      return '<option value="' + i + '"' + (i === curIdx ? ' selected' : '') + '>' + t.title + '</option>';
    }).join('');

    host.innerHTML =
      '<div style="background:#f8fafc;border:1px solid #d8e2e7;border-radius:12px;padding:12px 14px;font-size:0.86rem;color:#0f2942;box-shadow:0 2px 8px rgba(15,41,66,0.05);">' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:' + (prefs.collapsed ? '0' : '10px') + ';">' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
            '<strong style="color:#0d7377;">🎧 Nhạc Tập Trung MP3 &amp; Pomodoro</strong>' +
            '<span style="background:#e6f4f1;color:#0d7377;padding:2px 8px;border-radius:999px;font-size:0.76rem;font-weight:700;">' + tracks.length + ' bản MP3</span>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px;">' +
            '<button type="button" id="thbsTimerBtn" style="padding:4px 10px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;color:#0f4c81;font-weight:600;cursor:pointer;">' + (timerSec > 0 ? '⏱ ' + fmtTime(timerSec) : '⏱ Hẹn giờ') + '</button>' +
            '<button type="button" id="thbsCollapseBtn" style="padding:4px 9px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;color:#475569;font-weight:600;cursor:pointer;">' + (prefs.collapsed ? 'Mở rộng ▾' : 'Thu gọn ▴') + '</button>' +
          '</div>' +
        '</div>' +
        (prefs.collapsed ? '' : (
          '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">' +
            (tracks.length
              ? '<button type="button" id="thbsPrevBtn" title="Bài trước" style="padding:5px 9px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;">⏮</button>' +
                '<button type="button" id="thbsPlayBtn" style="padding:6px 14px;border-radius:6px;border:none;background:#0d7377;color:#fff;font-weight:700;cursor:pointer;">' + (playing ? '⏸ Tạm dừng' : '▶ Phát nhạc') + '</button>' +
                '<button type="button" id="thbsNextBtn" title="Bài tiếp" style="padding:5px 9px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;">⏭</button>' +
                '<select id="thbsTrackSel" style="flex:1;min-width:210px;padding:5px 8px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#0f2942;font-weight:600;">' + trackOptions + '</select>' +
                '<input type="range" id="thbsSeek" min="0" max="1000" value="0" style="width:130px;" title="Tua thời gian">' +
                '<span id="thbsTime" style="font-size:0.78rem;color:#475569;min-width:86px;">' + fmtTime(audio.currentTime) + ' / ' + fmtTime(audio.duration || 0) + '</span>' +
                '<label style="display:flex;align-items:center;gap:5px;font-size:0.8rem;">🔊 <input type="range" id="thbsVol" min="0" max="100" value="' + volPct + '" style="width:76px;"></label>'
              : '<span style="color:#64748b;">' + (loadingTracks ? 'Đang tải danh sách nhạc Focus MP3...' : 'Chưa có file nhạc MP3.') + '</span>') +
          '</div>'
        )) +
      '</div>';

    var timerBtn = document.getElementById('thbsTimerBtn');
    var colBtn = document.getElementById('thbsCollapseBtn');
    if (timerBtn) timerBtn.onclick = cycleTimer;
    if (colBtn) colBtn.onclick = function () { prefs.collapsed = !prefs.collapsed; savePrefs(); render(); };

    var playBtn = document.getElementById('thbsPlayBtn');
    var prevBtn = document.getElementById('thbsPrevBtn');
    var nextBtn = document.getElementById('thbsNextBtn');
    var trackSel = document.getElementById('thbsTrackSel');
    var seekEl = document.getElementById('thbsSeek');
    var volEl = document.getElementById('thbsVol');

    if (playBtn) playBtn.onclick = toggleMp3;
    if (prevBtn) prevBtn.onclick = function () { playMp3(prefs.trackIdx - 1); };
    if (nextBtn) nextBtn.onclick = function () { playMp3(prefs.trackIdx + 1); };
    if (trackSel) trackSel.onchange = function () { playMp3(Number(trackSel.value)); };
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
      audio.volume = prefs.volume;
      savePrefs();
    };
  }

  render();

  if (loadingTracks) {
    fetch('/api/music')
      .then(function (r) { return r.json(); })
      .then(function (data) {
        loadingTracks = false;
        tracks = Array.isArray(data && data.tracks) ? data.tracks : [];
        render();
      })
      .catch(function () {
        loadingTracks = false;
        render();
      });
  }
})();

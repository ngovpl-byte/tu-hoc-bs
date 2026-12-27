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
        if (btn) btn.textContent = 'Pomodoro: ' + fmtTime(timerSec);
      }, 1000);
    }
    updateUiStates();
  }

  function updateUiStates() {
    var playBtn = document.getElementById('thbsPlayBtn');
    if (playBtn) playBtn.textContent = playing ? 'Tạm dừng' : 'Phát nhạc';
    var timerBtn = document.getElementById('thbsTimerBtn');
    if (timerBtn) timerBtn.textContent = timerSec > 0 ? 'Pomodoro: ' + fmtTime(timerSec) : 'Hẹn giờ Pomodoro';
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
      '<div class="music-dock-card">' +
        '<div class="music-dock-head">' +
          '<div class="music-dock-title">' +
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>' +
            '<span>Âm thanh Tập trung MP3 &amp; Pomodoro</span>' +
            '<span class="music-dock-count">' + tracks.length + ' bản MP3</span>' +
          '</div>' +
          '<div class="music-dock-actions">' +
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
                '<select id="thbsTrackSel" class="music-select" aria-label="Chọn bản nhạc tập trung">' + trackOptions + '</select>' +
                '<input type="range" id="thbsSeek" min="0" max="1000" value="0" style="width:130px;" title="Tua thời gian">' +
                '<span id="thbsTime" class="music-time">' + fmtTime(audio.currentTime) + ' / ' + fmtTime(audio.duration || 0) + '</span>' +
                '<label style="display:flex;align-items:center;gap:6px;font-size:12px;color:#425669;">Âm lượng <input type="range" id="thbsVol" min="0" max="100" value="' + volPct + '" style="width:76px;"></label>'
              : '<span style="color:#647789;">' + (loadingTracks ? 'Đang tải danh sách nhạc Focus MP3...' : 'Chưa có file nhạc MP3.') + '</span>') +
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

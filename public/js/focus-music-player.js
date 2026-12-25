(function () {
  'use strict';

  var host = document.getElementById('focusMusicDock');
  if (!host) return;

  var PREFS_KEY = 'thbs_focus_music_v2';
  var TIMER_OPTIONS = [0, 25, 50, 90];
  var YT_PRESETS = [
    { id: 'eNXPoaD_Tgc', label: '🎹 Calm Piano · Pomodoro 50/10 (2h)' },
    { id: 'lTRiuFIWV54', label: '📚 Lofi Girl · 1 A.M Study Session' },
    { id: '1fueZCTYkpA', label: '☕ Lofi Girl · Morning Coffee Lofi' },
    { id: '4xDzrJKXOOY', label: '🌌 Synthwave · Deep Focus Beats' }
  ];

  var prefs = {
    mode: 'mp3',
    volume: 0.6,
    trackIdx: 0,
    ytId: 'eNXPoaD_Tgc',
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
  var ytActive = false;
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

  function extractYoutubeId(input) {
    var raw = String(input || '').trim();
    if (!raw) return '';
    if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;
    var m = raw.match(/(?:v=|youtu\.be\/|\/embed\/|\/live\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
    return m ? m[1] : '';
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
    ytActive = false;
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
          ytActive = false;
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
    var isYt = prefs.mode === 'youtube';
    var volPct = Math.round((Number(prefs.volume) || 0.6) * 100);
    var curIdx = Math.min(prefs.trackIdx || 0, Math.max(0, tracks.length - 1));
    prefs.trackIdx = curIdx;

    var trackOptions = tracks.map(function (t, i) {
      return '<option value="' + i + '"' + (i === curIdx ? ' selected' : '') + '>' + t.title + '</option>';
    }).join('');

    var ytButtons = YT_PRESETS.map(function (p) {
      var active = p.id === prefs.ytId && ytActive;
      return '<button type="button" data-yt-id="' + p.id + '" style="padding:5px 10px;border-radius:6px;border:1px solid ' + (active ? '#dc2626' : '#cbd5e1') + ';background:' + (active ? '#dc2626' : '#fff') + ';color:' + (active ? '#fff' : '#0f2942') + ';font-size:0.8rem;font-weight:600;cursor:pointer;">' + p.label + '</button>';
    }).join('');

    host.innerHTML =
      '<div style="background:#f8fafc;border:1px solid #d8e2e7;border-radius:10px;padding:12px 14px;font-size:0.86rem;color:#0f2942;">' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:' + (prefs.collapsed ? '0' : '10px') + ';">' +
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
            '<strong style="color:#0d7377;">🎧 Nhạc Tập Trung &amp; Pomodoro</strong>' +
            '<button type="button" id="thbsTabMp3" style="padding:4px 10px;border-radius:999px;border:1px solid ' + (!isYt ? '#0d7377' : '#cbd5e1') + ';background:' + (!isYt ? '#0d7377' : '#fff') + ';color:' + (!isYt ? '#fff' : '#334155') + ';font-size:0.78rem;font-weight:700;cursor:pointer;">🎵 Nhạc Focus MP3 (' + tracks.length + ')</button>' +
            '<button type="button" id="thbsTabYt" style="padding:4px 10px;border-radius:999px;border:1px solid ' + (isYt ? '#dc2626' : '#cbd5e1') + ';background:' + (isYt ? '#dc2626' : '#fff') + ';color:' + (isYt ? '#fff' : '#334155') + ';font-size:0.78rem;font-weight:700;cursor:pointer;">▶ YouTube Pomodoro</button>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px;">' +
            '<button type="button" id="thbsTimerBtn" style="padding:4px 10px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;color:#0f4c81;font-weight:600;cursor:pointer;">' + (timerSec > 0 ? '⏱ ' + fmtTime(timerSec) : '⏱ Hẹn giờ') + '</button>' +
            '<button type="button" id="thbsCollapseBtn" style="padding:4px 9px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;color:#475569;font-weight:600;cursor:pointer;">' + (prefs.collapsed ? 'Mở rộng ▾' : 'Thu gọn ▴') + '</button>' +
          '</div>' +
        '</div>' +
        (prefs.collapsed ? '' : (
          !isYt
            ? '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">' +
                (tracks.length
                  ? '<button type="button" id="thbsPrevBtn" title="Bài trước" style="padding:5px 9px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;">⏮</button>' +
                    '<button type="button" id="thbsPlayBtn" style="padding:6px 14px;border-radius:6px;border:none;background:#0d7377;color:#fff;font-weight:700;cursor:pointer;">' + (playing ? '⏸ Tạm dừng' : '▶ Phát nhạc') + '</button>' +
                    '<button type="button" id="thbsNextBtn" title="Bài tiếp" style="padding:5px 9px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;">⏭</button>' +
                    '<select id="thbsTrackSel" style="flex:1;min-width:210px;padding:5px 8px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#0f2942;font-weight:600;">' + trackOptions + '</select>' +
                    '<input type="range" id="thbsSeek" min="0" max="1000" value="0" style="width:130px;" title="Tua thời gian">' +
                    '<span id="thbsTime" style="font-size:0.78rem;color:#475569;min-width:86px;">' + fmtTime(audio.currentTime) + ' / ' + fmtTime(audio.duration || 0) + '</span>' +
                    '<label style="display:flex;align-items:center;gap:5px;font-size:0.8rem;">🔊 <input type="range" id="thbsVol" min="0" max="100" value="' + volPct + '" style="width:76px;"></label>'
                  : '<span style="color:#64748b;">' + (loadingTracks ? 'Đang tải danh sách nhạc Focus MP3...' : 'Chưa có file MP3; hãy chuyển sang tab <strong>▶ YouTube Pomodoro</strong> ngay bên cạnh.') + '</span>') +
              '</div>'
            : '<div>' +
                '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;">' + ytButtons + '</div>' +
                '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">' +
                  '<input type="text" id="thbsYtInput" placeholder="Hoặc dán link YouTube Pomodoro / Lofi bất kỳ vào đây..." style="flex:1;min-width:220px;padding:6px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;">' +
                  '<button type="button" id="thbsYtLoadBtn" style="padding:6px 14px;border-radius:6px;border:none;background:#dc2626;color:#fff;font-weight:700;cursor:pointer;">▶ Phát YouTube</button>' +
                  (ytActive ? '<button type="button" id="thbsYtStopBtn" style="padding:6px 10px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;color:#334155;font-weight:600;cursor:pointer;">Tắt video</button>' : '') +
                '</div>' +
                (ytActive && prefs.ytId
                  ? '<div style="margin-top:10px;border-radius:8px;overflow:hidden;border:1px solid #cbd5e1;background:#000;max-width:480px;"><iframe width="100%" height="220" src="https://www.youtube-nocookie.com/embed/' + prefs.ytId + '?autoplay=1&rel=0" title="YouTube Pomodoro Player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="display:block;"></iframe></div>'
                  : '') +
              '</div>'
        )) +
      '</div>';

    var tabMp3 = document.getElementById('thbsTabMp3');
    var tabYt = document.getElementById('thbsTabYt');
    var timerBtn = document.getElementById('thbsTimerBtn');
    var colBtn = document.getElementById('thbsCollapseBtn');

    if (tabMp3) tabMp3.onclick = function () { prefs.mode = 'mp3'; ytActive = false; savePrefs(); render(); };
    if (tabYt) tabYt.onclick = function () { prefs.mode = 'youtube'; stopMp3(); savePrefs(); render(); };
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

    var presetBtns = host.querySelectorAll('[data-yt-id]');
    for (var k = 0; k < presetBtns.length; k++) {
      presetBtns[k].onclick = function () {
        stopMp3();
        prefs.ytId = this.getAttribute('data-yt-id');
        ytActive = true;
        savePrefs();
        render();
      };
    }

    var ytLoadBtn = document.getElementById('thbsYtLoadBtn');
    var ytInput = document.getElementById('thbsYtInput');
    var ytStopBtn = document.getElementById('thbsYtStopBtn');
    if (ytLoadBtn && ytInput) {
      ytLoadBtn.onclick = function () {
        var id = extractYoutubeId(ytInput.value);
        if (!id) {
          alert('Link YouTube chưa đúng định dạng.');
          return;
        }
        stopMp3();
        prefs.ytId = id;
        ytActive = true;
        savePrefs();
        render();
      };
    }
    if (ytStopBtn) ytStopBtn.onclick = function () { ytActive = false; render(); };
  }

  render();

  if (loadingTracks) {
    fetch('/api/music')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        loadingTracks = false;
        if (data && Array.isArray(data.tracks)) tracks = data.tracks;
        if (!tracks.length && prefs.mode === 'mp3') prefs.mode = 'youtube';
        render();
      })
      .catch(function () {
        loadingTracks = false;
        render();
      });
  }
})();

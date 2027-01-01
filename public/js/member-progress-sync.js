(function () {
  'use strict';

  var init = window.__THBS_PROGRESS_INIT__;
  if (!init || !init.memberId || !init.slug) return;
  if (typeof window.localStorage === 'undefined') return;

  var IGNORED_PREFIXES = ['thbs_music_', 'thbs_tts_', 'thbs_progress_', 'thbs_sync_'];
  var OWNER_KEY = 'thbs_progress_owner';
  var SYNCED_KEYS_KEY = 'thbs_progress_synced_keys';
  var TS_KEY = 'thbs_progress_ts_' + init.slug;

  function isIgnoredKey(k) {
    if (!k || typeof k !== 'string') return true;
    for (var i = 0; i < IGNORED_PREFIXES.length; i++) {
      if (k.indexOf(IGNORED_PREFIXES[i]) === 0) return true;
    }
    return false;
  }

  function safeParse(raw) {
    try { return JSON.parse(raw); } catch (e) { return null; }
  }

  function parseTimestampMs(ts) {
    if (!ts) return 0;
    var s = String(ts).trim();
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) {
      s = s.replace(' ', 'T') + 'Z';
    }
    var n = Date.parse(s);
    return Number.isFinite(n) ? n : 0;
  }

  function getSyncedKeysList() {
    var parsed = safeParse(localStorage.getItem(SYNCED_KEYS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  }

  function addSyncedKeys(keys) {
    var set = {};
    var cur = getSyncedKeysList();
    for (var i = 0; i < cur.length; i++) set[cur[i]] = true;
    for (var j = 0; j < keys.length; j++) set[keys[j]] = true;
    try { localStorage.setItem(SYNCED_KEYS_KEY, JSON.stringify(Object.keys(set))); } catch (e) {}
  }

  // 1. Tách chủ sở hữu trình duyệt nếu đổi tài khoản thành viên trên cùng máy
  try {
    var curOwner = localStorage.getItem(OWNER_KEY);
    if (curOwner && curOwner !== String(init.memberId)) {
      var oldKeys = getSyncedKeysList();
      for (var i = 0; i < oldKeys.length; i++) {
        if (!isIgnoredKey(oldKeys[i])) localStorage.removeItem(oldKeys[i]);
      }
      localStorage.removeItem(SYNCED_KEYS_KEY);
    }
    localStorage.setItem(OWNER_KEY, String(init.memberId));
  } catch (e) {}

  // 2. Nạp đồng bộ từ server trước khi iframe chạy
  var serverStorage = (init.storage && typeof init.storage === 'object') ? init.storage : {};
  var serverUpdatedMs = parseTimestampMs(init.updatedAt);
  var localTsMs = Number(localStorage.getItem(TS_KEY) || '0') || 0;
  var appKeys = {};
  var newlyWritten = [];

  Object.keys(serverStorage).forEach(function (k) {
    if (isIgnoredKey(k) || typeof serverStorage[k] !== 'string') return;
    appKeys[k] = true;
    try {
      var existing = localStorage.getItem(k);
      if (existing === null || (serverUpdatedMs > 0 && serverUpdatedMs > localTsMs)) {
        localStorage.setItem(k, serverStorage[k]);
        newlyWritten.push(k);
      }
    } catch (e) {}
  });
  if (newlyWritten.length) {
    addSyncedKeys(newlyWritten);
    try { localStorage.setItem(TS_KEY, String(serverUpdatedMs || Date.now())); } catch (e) {}
  }

  // 3. Chụp baseline để phát hiện thay đổi từ app trong iframe (cùng origin)
  var baseline = {};
  try {
    for (var idx = 0; idx < localStorage.length; idx++) {
      var keyName = localStorage.key(idx);
      if (!isIgnoredKey(keyName)) {
        baseline[keyName] = localStorage.getItem(keyName);
      }
    }
  } catch (e) {}

  var dirty = false;
  var debounceTimer = null;

  function computeSummary(storageMap) {
    var summary = {};
    Object.keys(storageMap).forEach(function (k) {
      var parsed = safeParse(storageMap[k]);
      if (!parsed || typeof parsed !== 'object') return;
      if (parsed.readChapters && typeof parsed.readChapters === 'object') {
        var c = Object.keys(parsed.readChapters).filter(function (x) { return parsed.readChapters[x]; }).length;
        if (c > 0) summary.chaptersRead = Math.max(summary.chaptersRead || 0, c);
      }
      if (parsed.mcqAnswers && typeof parsed.mcqAnswers === 'object') {
        var m = Object.keys(parsed.mcqAnswers).length;
        if (m > 0) summary.mcqAnswered = Math.max(summary.mcqAnswered || 0, m);
      }
      if (parsed.spotAnswers && typeof parsed.spotAnswers === 'object') {
        var sp = Object.keys(parsed.spotAnswers).length;
        if (sp > 0) summary.spotAnswered = Math.max(summary.spotAnswered || 0, sp);
      }
      if (parsed.flashKnown && typeof parsed.flashKnown === 'object') {
        var fl = Object.keys(parsed.flashKnown).filter(function (x) { return parsed.flashKnown[x]; }).length;
        if (fl > 0) summary.flashKnown = Math.max(summary.flashKnown || 0, fl);
      }
      if (parsed.lastChapter !== undefined && parsed.lastChapter !== null && parsed.lastChapter !== '') {
        summary.lastChapter = String(parsed.lastChapter);
      }
    });
    return summary;
  }

  function collectPayload() {
    var storageMap = {};
    Object.keys(appKeys).forEach(function (k) {
      if (isIgnoredKey(k)) return;
      try {
        var val = localStorage.getItem(k);
        if (typeof val === 'string') storageMap[k] = val;
      } catch (e) {}
    });
    return {
      app_slug: init.slug,
      storage: storageMap,
      summary: computeSummary(storageMap)
    };
  }

  function pushProgress(useBeacon) {
    if (!dirty) return;
    dirty = false;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    var keys = Object.keys(appKeys);
    if (!keys.length) return;
    addSyncedKeys(keys);
    try { localStorage.setItem(TS_KEY, String(Date.now())); } catch (e) {}

    var payloadStr = JSON.stringify(collectPayload());
    if (useBeacon && navigator && typeof navigator.sendBeacon === 'function') {
      try {
        navigator.sendBeacon('/api/member/progress', new Blob([payloadStr], { type: 'application/json' }));
        return;
      } catch (e) {}
    }
    if (typeof window.fetch === 'function') {
      window.fetch('/api/member/progress', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: payloadStr,
        keepalive: Boolean(useBeacon)
      }).catch(function () {});
    }
  }

  function scanLocalStorageChanges() {
    var changed = false;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (isIgnoredKey(k)) continue;
        var val = localStorage.getItem(k);
        if (baseline[k] !== val) {
          baseline[k] = val;
          appKeys[k] = true;
          changed = true;
        }
      }
    } catch (e) {}
    if (changed) {
      dirty = true;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(function () { pushProgress(false); }, 2500);
    }
  }

  window.addEventListener('storage', function (ev) {
    if (!ev || isIgnoredKey(ev.key)) return;
    if (baseline[ev.key] !== ev.newValue) {
      baseline[ev.key] = ev.newValue;
      appKeys[ev.key] = true;
      dirty = true;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(function () { pushProgress(false); }, 2500);
    }
  });

  setInterval(function () {
    if (document.visibilityState === 'hidden') return;
    scanLocalStorageChanges();
  }, 5000);

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      scanLocalStorageChanges();
      pushProgress(true);
    }
  });
  window.addEventListener('pagehide', function () {
    scanLocalStorageChanges();
    pushProgress(true);
  });
})();

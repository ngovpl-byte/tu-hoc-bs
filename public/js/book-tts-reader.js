(function () {
  'use strict';

  // Nếu đang chạy trong iframe và trang cha đã gắn thanh đọc -> không gắn trùng
  if (window.self !== window.top) {
    try {
      if (window.top.__THBS_TTS_MOUNTED__ || window.top.document.getElementById('bookTtsDock')) {
        return;
      }
    } catch (e) {}
  }
  if (window.__THBS_TTS_MOUNTED__) return;
  window.__THBS_TTS_MOUNTED__ = true;

  var PREFS_KEY = 'thbs_book_tts_prefs_v2';
  var DEFAULT_NANO = [
    { id: 'nano:Minh Quân', label: 'Minh Quân (VieNeu Nano)', desc: 'Nam · Bắc · Tự nhiên', offline: true },
    { id: 'nano:Adam', label: 'Adam (VieNeu Nano)', desc: 'Nam · Nam · Tự nhiên', offline: true },
    { id: 'nano:Ái Hân', label: 'Ái Hân (VieNeu Nano)', desc: 'Nữ · Nam · Tin tức', offline: true },
    { id: 'nano:Mỹ Duyên', label: 'Mỹ Duyên (VieNeu Nano)', desc: 'Nữ · Bắc · Đọc truyện', offline: true },
    { id: 'nano:Đức Trí', label: 'Đức Trí (VieNeu Nano)', desc: 'Nam · Bắc · Đọc truyện', offline: true },
    { id: 'nano:Hữu Quân', label: 'Hữu Quân (VieNeu Nano)', desc: 'Nam · Bắc · Tin tức', offline: true },
    { id: 'nano:Xuân Tiên', label: 'Xuân Tiên (VieNeu Nano)', desc: 'Nữ · Bắc · Tin tức', offline: true },
    { id: 'nano:Mai Anh', label: 'Mai Anh (VieNeu Nano)', desc: 'Nữ · Bắc · Tin tức', offline: true },
    { id: 'nano:Trúc Ly', label: 'Trúc Ly (VieNeu Nano)', desc: 'Nữ · Bắc · Tự nhiên', offline: true },
    { id: 'nano:Anh Khôi', label: 'Anh Khôi (VieNeu Nano)', desc: 'Nam · Bắc · Kể chuyện', offline: true },
    { id: 'nano:Mạnh Dũng', label: 'Mạnh Dũng (VieNeu Nano)', desc: 'Nam · Bắc · Tự nhiên', offline: true }
  ];
  var DEFAULT_EDGE = [
    { id: 'edge:hoaimy', label: 'Hoài My (Microsoft Neural)', desc: 'Nữ · Miền Nam (Cần mạng)', offline: false },
    { id: 'edge:namminh', label: 'Nam Minh (Microsoft Neural)', desc: 'Nam · Miền Bắc (Cần mạng)', offline: false }
  ];

  var prefs = {
    voice: 'nano:Minh Quân',
    speed: 1.2,
    quality: 'fast',
    enMode: 'vi_voice', // 'vi_voice' | 'en_voice' | 'vi_only'
    autoScroll: true,
    clickToRead: false,
    collapsed: false,
    serverUrl: ''
  };
  try {
    Object.assign(prefs, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'));
  } catch (e) {}
  prefs.speed = clampSpeed(prefs.speed);

  function clampSpeed(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) return 1.2;
    return Math.round(Math.max(0.7, Math.min(3.0, n)) * 10) / 10;
  }

  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {}
  }

  function fmtSpeed(v) {
    return clampSpeed(v).toFixed(1).replace('.', ',') + 'x';
  }

  function getApiBase() {
    var custom = String(prefs.serverUrl || '').trim().replace(/\/+$/, '');
    if (custom) return custom + '/api/tts';
    if (/^https?:$/i.test(window.location.protocol)) return '/api/tts';
    return '';
  }

  // ------------------------------------------------------------ Trạng thái & Audio
  var serverStatus = {
    checked: false,
    online: false,
    ready: false,
    mode: '',
    fallbackReady: false,
    activeEngine: '',
    isFallback: false,
    nanoVoices: DEFAULT_NANO,
    edgeVoices: DEFAULT_EDGE,
    lastRtf: 0
  };

  var audio = new Audio();
  audio.preload = 'auto';
  try { audio.preservesPitch = true; } catch (e) {}

  var reader = {
    state: 'idle', // 'idle' | 'loading' | 'playing' | 'paused'
    items: [],     // [{ text, el }]
    cur: -1,
    gen: 0,
    activeEl: null,
    activeDoc: null,
    prefetchCache: new Map(), // key -> Promise<string|null> (blobUrl or null for browser fallback)
    statusMsg: '',
    isSelectionMode: false
  };

  var PREFETCH_COUNT = 4;
  var ABBR_SET = { al:1, vd:1, ts:1, bs:1, ths:1, pgs:1, gs:1, dr:1, mr:1, mrs:1, 'e.g':1, 'i.e':1, tr:1, fig:1, vol:1, no:1, st:1, spp:1, sp:1, var:1, cf:1, vs:1, ca:1 };
  var VN_MARK = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
  var VN_SYL = /^(ngh|ng|nh|ch|gh|gi|kh|ph|qu|th|tr|[bcdghklmnprstvx])?(uye|uya|oai|oay|uay|uoi|ieu|yeu|uou|[aeiouy]{1,2})(ng|nh|ch|[cmnpt])?$/i;

  function isEnglishWord(w) {
    if (!w || w.length < 2 || VN_MARK.test(w) || /^\d+$/.test(w)) return false;
    if (!/^[A-Za-z0-9'’]+$/.test(w)) return false;
    if (/\d/.test(w)) return false; // CD4, IL6, 5mg -> giọng Việt đọc
    if (w === w.toUpperCase() && w.length <= 5) return false; // ADN, HIV, ECG -> giọng Việt đọc
    return !VN_SYL.test(w.toLowerCase());
  }

  function splitLangSegments(text) {
    if (prefs.enMode === 'vi_voice') return [{ lang: 'vi', text: text }];
    if (prefs.enMode === 'vi_only') {
      var cleaned = text.replace(/\([^)]*[A-Za-z]{3,}[^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
      var wordsOnly = cleaned.match(/[A-Za-zÀ-ỹĐđ]+/g) || [];
      if (!wordsOnly.length) return [];
      var enCnt = wordsOnly.filter(isEnglishWord).length;
      if (enCnt / wordsOnly.length > 0.65) return [];
      return [{ lang: 'vi', text: cleaned }];
    }

    var re = /[A-Za-zÀ-ỹĐđ0-9]+(?:['’][A-Za-z]+)?/g;
    var words = [];
    var m;
    while ((m = re.exec(text)) !== null) {
      words.push({ s: m.index, e: m.index + m[0].length, w: m[0] });
    }
    if (!words.length) return [{ lang: 'vi', text: text }];

    var flags = words.map(function (it) { return isEnglishWord(it.w); });
    for (var i = 1; i < words.length - 1; i++) {
      if (!flags[i] && flags[i - 1] && flags[i + 1] && /^[A-Za-z]+$/.test(words[i].w)) {
        flags[i] = true;
      }
    }

    var segs = [];
    var curLang = null;
    var curStart = 0;
    for (var j = 0; j < words.length; j++) {
      var lang = flags[j] ? 'en' : 'vi';
      if (curLang === null) {
        curLang = lang;
        curStart = 0;
      } else if (lang !== curLang) {
        segs.push({ lang: curLang, text: text.slice(curStart, words[j].s) });
        curLang = lang;
        curStart = words[j].s;
      }
    }
    segs.push({ lang: curLang, text: text.slice(curStart) });

    var out = [];
    segs.forEach(function (seg) {
      if (!/\w|[À-ỹ]/.test(seg.text)) {
        if (out.length) out[out.length - 1].text += seg.text;
        return;
      }
      if (out.length && out[out.length - 1].lang === seg.lang) {
        out[out.length - 1].text += seg.text;
      } else {
        out.push({ lang: seg.lang, text: seg.text });
      }
    });
    return out.map(function (s) { return { lang: s.lang, text: s.text.trim() }; }).filter(function (s) { return !!s.text; });
  }

  function splitSentences(text, maxLen) {
    maxLen = maxLen || 240;
    var clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    var out = [];
    var re = /[.!?…]+["”’)\]]*\s+/g;
    var pos = 0;
    var m;

    function pushSeg(s, e) {
      while (e - s > maxLen) {
        var sub = clean.slice(s, s + maxLen);
        var cut = Math.max(sub.lastIndexOf(', '), sub.lastIndexOf('; '), sub.lastIndexOf(': '));
        if (cut < maxLen / 3) cut = sub.lastIndexOf(' ');
        if (cut <= 0) cut = maxLen - 1;
        var piece = clean.slice(s, s + cut + 1).trim();
        if (piece) out.push(piece);
        s = s + cut + 1;
        while (s < e && /\s/.test(clean[s])) s++;
      }
      var tail = clean.slice(s, e).trim();
      if (tail && /[A-Za-zÀ-ỹĐđ0-9]/.test(tail)) out.push(tail);
    }

    while ((m = re.exec(clean)) !== null) {
      var e = m.index + m[0].length;
      if (m[0][0] === '.' && m[0].slice(0, 2) !== '..') {
        var before = clean.slice(Math.max(pos, m.index - 6), m.index).split(' ').pop().toLowerCase();
        var after = clean.slice(e, e + 1);
        if (ABBR_SET[before] || (after && (/[a-zà-ỹđ0-9]/.test(after)))) continue;
      }
      pushSeg(pos, e);
      pos = e;
    }
    if (pos < clean.length) pushSeg(pos, clean.length);
    return out;
  }

  // ------------------------------------------------------------ Tương tác với Document của App Học
  function getTargetDoc() {
    var frame = document.querySelector('iframe.viewer-frame');
    if (frame) {
      try {
        if (frame.contentDocument && frame.contentDocument.body) {
          return frame.contentDocument;
        }
      } catch (e) {}
    }
    return document;
  }

  function injectHighlightStyle(doc) {
    if (!doc || !doc.head || doc.getElementById('thbsTtsDocStyle')) return;
    var st = doc.createElement('style');
    st.id = 'thbsTtsDocStyle';
    st.textContent =
      '.thbs-tts-active-block{background:rgba(250,204,21,0.22)!important;outline:2px solid rgba(13,115,119,0.45)!important;border-radius:6px;transition:background .2s ease;}' +
      '.thbs-tts-sel-pill{position:fixed;z-index:99999;background:#0f2942;color:#fff;border:1px solid rgba(255,255,255,0.25);border-radius:999px;padding:6px 12px;font:600 12.5px/1.2 system-ui,-apple-system,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,0.25);cursor:pointer;display:none;}' +
      '.thbs-tts-sel-pill:hover{background:#0d7377;}';
    doc.head.appendChild(st);
  }

  function clearActiveHighlight() {
    if (reader.activeEl) {
      try { reader.activeEl.classList.remove('thbs-tts-active-block'); } catch (e) {}
      reader.activeEl = null;
    }
  }

  function highlightElement(el) {
    clearActiveHighlight();
    if (!el || !el.classList) return;
    try {
      injectHighlightStyle(el.ownerDocument);
      el.classList.add('thbs-tts-active-block');
      reader.activeEl = el;
      if (prefs.autoScroll) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } catch (e) {}
  }

  function isElementVisible(win, el) {
    if (!el || el.nodeType !== 1) return false;
    try {
      var cs = win.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false;
      if (el.getClientRects().length === 0) return false;
    } catch (e) {
      return true;
    }
    return true;
  }

  function findContentRoot(doc) {
    var win = doc.defaultView || window;
    var selectors = [
      '#bookMain',
      '#readerBody',
      '#readerCard',
      '.tab-panel.active',
      '#tab-book',
      '#tab-slides',
      '#tab-mcq',
      '#tab-spot',
      '#tab-essay',
      '#part2',
      'article',
      'main',
      'body'
    ];
    for (var i = 0; i < selectors.length; i++) {
      var el = doc.querySelector(selectors[i]);
      if (el && isElementVisible(win, el) && (el.innerText || '').trim().length > 40) {
        return el;
      }
    }
    return doc.body;
  }

  function collectReadableItems(doc, startEl) {
    injectHighlightStyle(doc);
    var win = doc.defaultView || window;
    var root = findContentRoot(doc);
    if (!root) return [];

    var blockSel = 'h1,h2,h3,h4,p,li,blockquote,.book-callout,.callout,.pearl,.scenario-box,.quiz-q,.spot-q,.essay-q,td';
    var candidates = Array.prototype.slice.call(root.querySelectorAll(blockSel));
    if (!candidates.length) candidates = [root];

    var items = [];
    var seenTexts = new Set();
    var startIndex = -1;

    candidates.forEach(function (el) {
      if (el.closest('nav,header,footer,aside,.sidebar,.topbar,.viewer-bar,#bookTtsHost,#focusMusicHost,#bookTtsDock,button,.btn')) return;
      if (!isElementVisible(win, el)) return;
      // Bỏ phần tử cha nếu bên trong đã có phần tử con nằm trong candidates
      if (el.querySelector('p,li,h2,h3,h4,blockquote,td')) return;

      var txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt.length < 3 || /^🔒/.test(txt)) return;
      if (seenTexts.has(txt) && txt.length < 25) return;
      seenTexts.add(txt);

      if (startEl && (el === startEl || el.contains(startEl) || startEl.contains(el)) && startIndex < 0) {
        startIndex = items.length;
      }
      splitSentences(txt, 240).forEach(function (sent) {
        items.push({ text: sent, el: el });
      });
    });

    if (!items.length) {
      var fallback = (root.innerText || '').replace(/\s+/g, ' ').trim();
      splitSentences(fallback, 240).forEach(function (sent) {
        items.push({ text: sent, el: root });
      });
    }

    return { items: items, startIndex: startIndex >= 0 ? startIndex : 0 };
  }

  function getSelectedText(doc) {
    try {
      var win = doc.defaultView || window;
      var sel = win.getSelection ? win.getSelection() : null;
      return sel ? String(sel).replace(/\s+/g, ' ').trim() : '';
    } catch (e) {
      return '';
    }
  }

  var boundDocs = new WeakSet();
  function bindDocInteractions(doc) {
    if (!doc || boundDocs.has(doc)) return;
    boundDocs.add(doc);
    injectHighlightStyle(doc);

    var pill = doc.createElement('button');
    pill.type = 'button';
    pill.className = 'thbs-tts-sel-pill';
    pill.textContent = '🔊 Đọc đoạn này';
    if (doc.body) doc.body.appendChild(pill);

    var lastSelText = '';
    function updateSelPill() {
      var t = getSelectedText(doc);
      if (t.length >= 12) {
        lastSelText = t;
        try {
          var sel = (doc.defaultView || window).getSelection();
          var rect = sel.getRangeAt(0).getBoundingClientRect();
          pill.style.left = Math.max(12, Math.min((doc.defaultView || window).innerWidth - 150, rect.left + rect.width / 2 - 65)) + 'px';
          pill.style.top = Math.max(12, rect.top - 38) + 'px';
          pill.style.display = 'block';
        } catch (e) {
          pill.style.display = 'none';
        }
      } else {
        pill.style.display = 'none';
      }
    }

    pill.addEventListener('mousedown', function (e) {
      e.preventDefault();
      e.stopPropagation();
      pill.style.display = 'none';
      if (lastSelText) playCustomText(lastSelText);
    });

    doc.addEventListener('mouseup', function () { setTimeout(updateSelPill, 20); });
    doc.addEventListener('keyup', function () { setTimeout(updateSelPill, 20); });
    doc.addEventListener('click', function (e) {
      if (e.target === pill) return;
      if (!prefs.clickToRead && !e.altKey) return;
      if (getSelectedText(doc).length > 0) return;
      var blk = e.target.closest('p,li,h1,h2,h3,h4,blockquote,.book-callout,.callout,.pearl');
      if (!blk || blk.closest('nav,header,footer,aside,.sidebar,.topbar,button,.btn')) return;
      playFromElement(doc, blk);
    });
  }

  // ------------------------------------------------------------ Gọi Server TTS & Web Speech Fallback
  function checkServerVoices() {
    var base = getApiBase();
    if (!base) {
      serverStatus.checked = true;
      serverStatus.online = false;
      updateUi();
      return Promise.resolve(serverStatus);
    }
    return fetch(base + '/voices?probe=1', { signal: AbortSignal.timeout(4000) })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        serverStatus.checked = true;
        serverStatus.online = !!(data && data.ok);
        serverStatus.ready = !!(data && data.ready);
        serverStatus.mode = String((data && data.mode) || '');
        serverStatus.fallbackReady = !!(data && data.fallbackReady);
        if (Array.isArray(data && data.nanoVoices) && data.nanoVoices.length) {
          serverStatus.nanoVoices = data.nanoVoices;
        }
        if (Array.isArray(data && data.edgeVoices) && data.edgeVoices.length) {
          serverStatus.edgeVoices = data.edgeVoices;
        }
        serverStatus.lastRtf = Number(data && data.lastRtf) || 0;
        if (!serverStatus.ready && prefs.voice.indexOf('nano:') === 0) {
          reader.statusMsg = serverStatus.fallbackReady
            ? 'VieNeu Nano đang tắt -> dùng giọng Việt dự phòng'
            : 'Model VieNeu Nano chưa sẵn sàng.';
        }
        updateUi();
        return serverStatus;
      })
      .catch(function () {
        serverStatus.checked = true;
        serverStatus.online = false;
        updateUi();
        return serverStatus;
      });
  }

  function fetchAudioBlob(text, voiceId) {
    var base = getApiBase();
    if (!base || voiceId.indexOf('browser:') === 0) {
      return Promise.resolve(null);
    }
    return fetch(base + '/synthesize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: text,
        voice: voiceId,
        quality: prefs.quality === 'high' ? 'high' : 'fast',
        modelSpeed: 1.0
      })
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var rtf = Number(r.headers.get('x-tts-rtf') || 0);
      if (rtf > 0) serverStatus.lastRtf = rtf;
      serverStatus.activeEngine = r.headers.get('x-tts-engine') || voiceId;
      serverStatus.isFallback = r.headers.get('x-tts-fallback') === '1';
      return r.blob();
    }).then(function (blob) {
      return URL.createObjectURL(blob);
    });
  }

  function hasMatchingBrowserVoice(lang) {
    if (!('speechSynthesis' in window)) return null;
    var voices = window.speechSynthesis.getVoices() || [];
    var rx = lang === 'en' ? /^en\b/i : /^vi\b/i;
    return voices.find(function (v) { return v.lang && rx.test(v.lang); }) || null;
  }

  function speakWithBrowser(text, lang, gen) {
    return new Promise(function (resolve) {
      var match = hasMatchingBrowserVoice(lang);
      if (!match) {
        if (lang !== 'en') {
          reader.statusMsg = 'Chưa kết nối được máy chủ giọng tiếng Việt (trình duyệt không có giọng Việt).';
          updateUi();
        }
        resolve(false);
        return;
      }
      try {
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(text);
        u.lang = lang === 'en' ? 'en-US' : 'vi-VN';
        u.rate = Math.max(0.5, Math.min(2.5, clampSpeed(prefs.speed)));
        u.voice = match;
        u.onend = function () { resolve(reader.gen === gen); };
        u.onerror = function () { resolve(false); };
        window.speechSynthesis.speak(u);
      } catch (e) {
        resolve(false);
      }
    });
  }

  function playBlobUrl(blobUrl, gen) {
    return new Promise(function (resolve) {
      if (reader.gen !== gen) { resolve(false); return; }
      var done = false;
      function finish(ok) {
        if (done) return;
        done = true;
        audio.onended = null;
        audio.onerror = null;
        try { URL.revokeObjectURL(blobUrl); } catch (e) {}
        resolve(ok);
      }
      audio.src = blobUrl;
      audio.playbackRate = clampSpeed(prefs.speed);
      try { audio.preservesPitch = true; } catch (e) {}
      audio.onended = function () { finish(reader.gen === gen); };
      audio.onerror = function () { finish(false); };
      audio.play().catch(function () { finish(false); });
    });
  }

  function getOrFetchSegment(seg, gen) {
    var voiceId = seg.lang === 'en' ? 'edge:jenny' : prefs.voice;
    var key = voiceId + '|' + prefs.quality + '|' + seg.text;
    if (reader.prefetchCache.has(key)) {
      return reader.prefetchCache.get(key);
    }
    var p = fetchAudioBlob(seg.text, voiceId).catch(function () {
      // Nếu lỗi mạng khi gọi Edge English -> fallback sang browser TTS
      return null;
    });
    reader.prefetchCache.set(key, p);
    if (reader.prefetchCache.size > 16) {
      var firstKey = reader.prefetchCache.keys().next().value;
      reader.prefetchCache.delete(firstKey);
    }
    return p;
  }

  function prefetchAhead(startIdx, gen) {
    for (var i = startIdx; i < Math.min(reader.items.length, startIdx + PREFETCH_COUNT); i++) {
      var segs = splitLangSegments(reader.items[i].text);
      for (var j = 0; j < segs.length; j++) {
        getOrFetchSegment(segs[j], gen);
      }
    }
  }

  function stopPlayback() {
    reader.gen += 1;
    reader.state = 'idle';
    reader.statusMsg = '';
    try { audio.pause(); audio.removeAttribute('src'); } catch (e) {}
    try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {}
    clearActiveHighlight();
    updateUi();
  }

  function pausePlayback() {
    if (reader.state !== 'playing' && reader.state !== 'loading') return;
    reader.state = 'paused';
    try { audio.pause(); } catch (e) {}
    try { if ('speechSynthesis' in window) window.speechSynthesis.pause(); } catch (e) {}
    updateUi();
  }

  function resumePlayback() {
    if (reader.state !== 'paused') return;
    if (audio.src && !audio.ended) {
      reader.state = 'playing';
      audio.playbackRate = clampSpeed(prefs.speed);
      audio.play().catch(function () { playFromIndex(reader.cur); });
      updateUi();
      return;
    }
    playFromIndex(Math.max(0, reader.cur));
  }

  function playFromIndex(idx) {
    if (!reader.items.length) return;
    idx = Math.max(0, Math.min(reader.items.length - 1, idx));
    reader.gen += 1;
    var gen = reader.gen;
    reader.cur = idx;
    reader.state = 'loading';
    reader.statusMsg = 'Đang tạo giọng đọc…';
    try { audio.pause(); } catch (e) {}
    try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {}
    updateUi();

    (async function loop() {
      for (var i = idx; i < reader.items.length; i++) {
        if (reader.gen !== gen) return;
        reader.cur = i;
        var item = reader.items[i];
        if (item.el) highlightElement(item.el);
        prefetchAhead(i + 1, gen);

        var segs = splitLangSegments(item.text);
        if (!segs.length) continue;

        for (var s = 0; s < segs.length; s++) {
          if (reader.gen !== gen) return;
          while (reader.state === 'paused' && reader.gen === gen) {
            await new Promise(function (r) { setTimeout(r, 120); });
          }
          if (reader.gen !== gen) return;

          var seg = segs[s];
          var blobUrl = await getOrFetchSegment(seg, gen);
          if (reader.gen !== gen) return;

          reader.state = 'playing';
          reader.statusMsg = '';
          updateUi();

          if (blobUrl) {
            var ok = await playBlobUrl(blobUrl, gen);
            if (!ok && reader.gen === gen) {
              var spoke = await speakWithBrowser(seg.text, seg.lang, gen);
              if (!spoke && seg.lang !== 'en' && reader.gen === gen) {
                stopPlayback();
                return;
              }
            }
          } else {
            var spoke2 = await speakWithBrowser(seg.text, seg.lang, gen);
            if (!spoke2 && seg.lang !== 'en' && reader.gen === gen) {
              stopPlayback();
              return;
            }
          }
        }
      }
      if (reader.gen === gen) {
        reader.state = 'idle';
        reader.statusMsg = 'Đã đọc xong.';
        clearActiveHighlight();
        updateUi();
      }
    })();
  }

  function playDocument(startEl) {
    var doc = getTargetDoc();
    bindDocInteractions(doc);
    var res = collectReadableItems(doc, startEl);
    if (!res.items.length) {
      reader.statusMsg = 'Không tìm thấy nội dung chữ trên trang này.';
      updateUi();
      return;
    }
    reader.items = res.items;
    reader.isSelectionMode = false;
    playFromIndex(res.startIndex);
  }

  function playFromElement(doc, el) {
    var res = collectReadableItems(doc, el);
    if (!res.items.length) return;
    reader.items = res.items;
    reader.isSelectionMode = false;
    playFromIndex(res.startIndex);
  }

  function playCustomText(text) {
    var sents = splitSentences(text, 240);
    if (!sents.length) return;
    reader.items = sents.map(function (t) { return { text: t, el: null }; });
    reader.isSelectionMode = true;
    playFromIndex(0);
  }

  function previewVoice() {
    var sample = 'Xin chào, đây là giọng đọc sách y khoa hỗ trợ học tập trên Tự học BS.';
    playCustomText(sample);
  }

  // ------------------------------------------------------------ Giao diện Dock & Thanh nổi
  var ui = {};

  function buildVoiceOptionsHtml() {
    var g1 = '<optgroup label="11 Giọng VieNeu Nano (Offline trên máy)">' +
      serverStatus.nanoVoices.map(function (v) {
        return '<option value="' + v.id + '"' + (prefs.voice === v.id ? ' selected' : '') + '>' + v.name + ' · ' + v.desc + '</option>';
      }).join('') + '</optgroup>';
    var g2 = '<optgroup label="Microsoft Neural (Cần mạng)">' +
      serverStatus.edgeVoices.map(function (v) {
        return '<option value="' + v.id + '"' + (prefs.voice === v.id ? ' selected' : '') + '>' + v.label + '</option>';
      }).join('') + '</optgroup>';
    var g3 = '<optgroup label="Giọng Trình duyệt (Dự phòng)">' +
      '<option value="browser:vi"' + (prefs.voice === 'browser:vi' ? ' selected' : '') + '>Giọng Tiếng Việt của trình duyệt</option>' +
      '</optgroup>';
    return g1 + g2 + g3;
  }

  function buildControlsMarkup(isFloating) {
    return '' +
      '<div class="tts-bar" id="ttsBar">' +
        '<div class="tts-left">' +
          '<span class="tts-badge" title="VieNeu-TTS v3 Nano Offline">🔊 Đọc sách AI</span>' +
          '<button type="button" class="tts-btn" id="ttsPrev" title="Câu trước">⏮</button>' +
          '<button type="button" class="tts-btn pri" id="ttsPlay" title="Đọc bài / Tạm dừng">▶ Đọc bài</button>' +
          '<button type="button" class="tts-btn" id="ttsNext" title="Câu tiếp theo">⏭</button>' +
          '<button type="button" class="tts-btn" id="ttsStop" title="Dừng đọc">⏹</button>' +
          '<button type="button" class="tts-btn" id="ttsSel" title="Đọc đoạn chữ đang bôi đen">✂ Bôi đen</button>' +
        '</div>' +
        '<div class="tts-mid">' +
          '<select class="tts-select" id="ttsVoice" aria-label="Chọn giọng đọc">' + buildVoiceOptionsHtml() + '</select>' +
          '<button type="button" class="tts-btn" id="ttsPreview" title="Nghe thử giọng đang chọn">Thử</button>' +
          '<div class="tts-speed-box" title="Tốc độ đọc (đổi ngay lập tức)">' +
            '<span class="tts-speed-lbl" id="ttsSpeedLbl">' + fmtSpeed(prefs.speed) + '</span>' +
            '<input type="range" class="tts-range" id="ttsSpeedRange" min="0.7" max="3.0" step="0.1" value="' + prefs.speed + '">' +
          '</div>' +
        '</div>' +
        '<div class="tts-right">' +
          '<span class="tts-pos" id="ttsPos">Sẵn sàng</span>' +
          '<button type="button" class="tts-btn" id="ttsCfgBtn" title="Tuỳ chỉnh tiếng Anh & chất lượng">⚙</button>' +
          (isFloating ? '<button type="button" class="tts-btn" id="ttsMinBtn" title="Thu gọn">–</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="tts-pop" id="ttsPop" hidden>' +
        '<div class="tts-pop-row">' +
          '<label>Tốc độ nhanh:</label>' +
          '<div class="tts-presets">' +
            [1.0, 1.25, 1.5, 2.0, 2.5, 3.0].map(function (sp) {
              return '<button type="button" class="tts-chip' + (Math.abs(prefs.speed - sp) < 0.06 ? ' on' : '') + '" data-sp="' + sp + '">' + sp.toFixed(sp % 1 === 0 ? 1 : 2).replace('.', ',') + 'x</button>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<div class="tts-pop-row">' +
          '<label for="ttsEnMode">Thuật ngữ Tiếng Anh:</label>' +
          '<select id="ttsEnMode" class="tts-select">' +
            '<option value="en_voice"' + (prefs.enMode === 'en_voice' ? ' selected' : '') + '>Đọc thuật ngữ Anh bằng giọng Anh</option>' +
            '<option value="vi_voice"' + (prefs.enMode === 'vi_voice' ? ' selected' : '') + '>Đọc tất cả bằng giọng Việt (100% Offline)</option>' +
            '<option value="vi_only"' + (prefs.enMode === 'vi_only' ? ' selected' : '') + '>Chỉ đọc tiếng Việt (bỏ câu tiếng Anh)</option>' +
          '</select>' +
        '</div>' +
        '<div class="tts-pop-row">' +
          '<label for="ttsQuality">Chất lượng VieNeu Nano:</label>' +
          '<select id="ttsQuality" class="tts-select">' +
            '<option value="fast"' + (prefs.quality !== 'high' ? ' selected' : '') + '>Nhanh (8 bước · khuyên dùng)</option>' +
            '<option value="high"' + (prefs.quality === 'high' ? ' selected' : '') + '>Kỹ (16 bước · chậm hơn)</option>' +
          '</select>' +
        '</div>' +
        '<div class="tts-pop-row">' +
          '<label><input type="checkbox" id="ttsAutoScroll"' + (prefs.autoScroll ? ' checked' : '') + '> Tự cuộn theo câu đang đọc</label>' +
          '<label><input type="checkbox" id="ttsClickRead"' + (prefs.clickToRead ? ' checked' : '') + '> Bấm vào đoạn văn để đọc từ đó (hoặc giữ Alt + Bấm)</label>' +
        '</div>' +
        '<div class="tts-pop-row">' +
          '<label for="ttsServerUrl">Máy chủ giọng đọc (tuỳ chọn cho web tĩnh):</label>' +
          '<input type="url" id="ttsServerUrl" class="tts-input" placeholder="Mặc định dùng máy chủ hiện tại (/api/tts)" value="' + (prefs.serverUrl || '').replace(/"/g, '&quot;') + '">' +
        '</div>' +
        '<div class="tts-pop-foot" id="ttsNetNote"></div>' +
      '</div>';
  }

  var SHARED_CSS =
    '.tts-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 12px;background:#f5f9fb;border:1px solid #cbd5e1;border-radius:10px;color:#0f2942;font:13px/1.35 "Nunito Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;box-shadow:0 2px 10px rgba(15,41,66,.08);}' +
    '.tts-left,.tts-mid,.tts-right{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}' +
    '.tts-badge{font-weight:700;font-size:12.5px;color:#0d7377;white-space:nowrap;margin-right:2px;}' +
    '.tts-btn{appearance:none;border:1px solid #cbd5e1;background:#fff;color:#0f2942;border-radius:8px;height:31px;padding:0 9px;font-size:12.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;}' +
    '.tts-btn:hover{border-color:#0d7377;color:#0d7377;}' +
    '.tts-btn.pri{background:#0d7377;border-color:#0d7377;color:#fff;}' +
    '.tts-btn.pri:hover{background:#09585b;color:#fff;}' +
    '.tts-select{height:31px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#0f2942;padding:0 8px;font-size:12.5px;font-weight:600;max-width:250px;outline:none;}' +
    '.tts-speed-box{display:inline-flex;align-items:center;gap:6px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;height:31px;padding:0 8px;}' +
    '.tts-speed-lbl{font-variant-numeric:tabular-nums;font-weight:700;font-size:12.5px;min-width:34px;color:#0d7377;}' +
    '.tts-range{width:76px;accent-color:#0d7377;cursor:pointer;}' +
    '.tts-pos{font-size:12px;color:#475569;font-variant-numeric:tabular-nums;white-space:nowrap;}' +
    '.tts-pop{margin-top:6px;padding:10px 12px;background:#fff;border:1px solid #cbd5e1;border-radius:10px;box-shadow:0 8px 24px rgba(15,41,66,.14);font-size:12.5px;color:#0f2942;}' +
    '.tts-pop-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;}' +
    '.tts-pop-row:last-child{margin-bottom:0;}' +
    '.tts-presets{display:flex;gap:4px;flex-wrap:wrap;}' +
    '.tts-chip{border:1px solid #cbd5e1;background:#f8fafc;color:#0f2942;border-radius:999px;padding:3px 9px;font-size:12px;font-weight:600;cursor:pointer;}' +
    '.tts-chip.on{background:#0d7377;color:#fff;border-color:#0d7377;}' +
    '.tts-input{flex:1 1 240px;height:30px;border:1px solid #cbd5e1;border-radius:8px;padding:0 8px;font-size:12.5px;}' +
    '.tts-pop-foot{font-size:11.5px;color:#64748b;margin-top:4px;}' +
    ':host(.dark) .tts-bar,:host(.dark) .tts-pop{background:rgba(19,28,49,.97);color:#e2e8f0;border-color:#334155;}' +
    ':host(.dark) .tts-btn,:host(.dark) .tts-select,:host(.dark) .tts-speed-box,:host(.dark) .tts-input,:host(.dark) .tts-chip{background:#1e293b;color:#e2e8f0;border-color:#334155;}' +
    ':host(.dark) .tts-btn.pri,:host(.dark) .tts-chip.on{background:#14b8a6;color:#0b1120;border-color:#14b8a6;}' +
    ':host(.dark) .tts-badge,:host(.dark) .tts-speed-lbl{color:#5eead4;}' +
    ':host(.dark) .tts-pos,:host(.dark) .tts-pop-foot{color:#94a3b8;}';

  function bindUiEvents(root) {
    ui.play = root.getElementById('ttsPlay');
    ui.prev = root.getElementById('ttsPrev');
    ui.next = root.getElementById('ttsNext');
    ui.stop = root.getElementById('ttsStop');
    ui.sel = root.getElementById('ttsSel');
    ui.voice = root.getElementById('ttsVoice');
    ui.preview = root.getElementById('ttsPreview');
    ui.speedRange = root.getElementById('ttsSpeedRange');
    ui.speedLbl = root.getElementById('ttsSpeedLbl');
    ui.pos = root.getElementById('ttsPos');
    ui.cfgBtn = root.getElementById('ttsCfgBtn');
    ui.pop = root.getElementById('ttsPop');
    ui.enMode = root.getElementById('ttsEnMode');
    ui.quality = root.getElementById('ttsQuality');
    ui.autoScroll = root.getElementById('ttsAutoScroll');
    ui.clickRead = root.getElementById('ttsClickRead');
    ui.serverUrl = root.getElementById('ttsServerUrl');
    ui.netNote = root.getElementById('ttsNetNote');
    ui.minBtn = root.getElementById('ttsMinBtn');

    ui.play.onclick = function () {
      if (reader.state === 'playing' || reader.state === 'loading') pausePlayback();
      else if (reader.state === 'paused') resumePlayback();
      else playDocument(null);
    };
    ui.prev.onclick = function () { if (reader.items.length) playFromIndex(reader.cur - 1); };
    ui.next.onclick = function () { if (reader.items.length) playFromIndex(reader.cur + 1); };
    ui.stop.onclick = stopPlayback;
    ui.sel.onclick = function () {
      var doc = getTargetDoc();
      var txt = getSelectedText(doc) || getSelectedText(document);
      if (txt.length < 3) {
        reader.statusMsg = 'Hãy bôi đen đoạn chữ muốn đọc trước.';
        updateUi();
        return;
      }
      playCustomText(txt);
    };
    ui.voice.onchange = function () {
      prefs.voice = ui.voice.value;
      savePrefs();
      if (reader.state === 'playing' || reader.state === 'loading') {
        playFromIndex(reader.cur);
      }
    };
    ui.preview.onclick = previewVoice;

    function applySpeed(val) {
      prefs.speed = clampSpeed(val);
      ui.speedRange.value = String(prefs.speed);
      ui.speedLbl.textContent = fmtSpeed(prefs.speed);
      root.querySelectorAll('.tts-chip').forEach(function (c) {
        c.classList.toggle('on', Math.abs(Number(c.dataset.sp) - prefs.speed) < 0.06);
      });
      // Đổi tốc độ ngay lập tức trên âm thanh đang phát!
      try {
        audio.playbackRate = prefs.speed;
        audio.preservesPitch = true;
      } catch (e) {}
      savePrefs();
    }

    ui.speedRange.oninput = function () { applySpeed(ui.speedRange.value); };
    root.querySelectorAll('.tts-chip').forEach(function (c) {
      c.onclick = function () { applySpeed(c.dataset.sp); };
    });

    ui.cfgBtn.onclick = function () {
      ui.pop.hidden = !ui.pop.hidden;
    };
    ui.enMode.onchange = function () {
      prefs.enMode = ui.enMode.value;
      savePrefs();
    };
    ui.quality.onchange = function () {
      prefs.quality = ui.quality.value;
      savePrefs();
    };
    ui.autoScroll.onchange = function () {
      prefs.autoScroll = !!ui.autoScroll.checked;
      savePrefs();
    };
    ui.clickRead.onchange = function () {
      prefs.clickToRead = !!ui.clickRead.checked;
      savePrefs();
    };
    ui.serverUrl.onchange = function () {
      prefs.serverUrl = ui.serverUrl.value.trim();
      savePrefs();
      checkServerVoices();
    };
  }

  function updateUi() {
    if (!ui.play) return;
    var playing = reader.state === 'playing' || reader.state === 'loading';
    ui.play.textContent = playing ? '⏸ Tạm dừng' : (reader.state === 'paused' ? '▶ Tiếp tục' : '▶ Đọc bài');

    if (reader.statusMsg) {
      ui.pos.textContent = reader.statusMsg;
    } else if (reader.items.length > 0 && reader.cur >= 0) {
      var engTag = '';
      if (serverStatus.isFallback) {
        engTag = ' · Google VN (máy VieNeu đang tắt)';
      } else if (serverStatus.activeEngine) {
        if (serverStatus.activeEngine.indexOf('nano:') === 0) engTag = ' · VieNeu ' + serverStatus.activeEngine.slice(5);
        else if (serverStatus.activeEngine === 'edge:hoaimy') engTag = ' · Hoài My';
        else if (serverStatus.activeEngine === 'edge:namminh') engTag = ' · Nam Minh';
      }
      ui.pos.textContent = 'Câu ' + (reader.cur + 1) + '/' + reader.items.length + engTag;
    } else {
      ui.pos.textContent = serverStatus.online && serverStatus.ready
        ? '11 giọng VieNeu sẵn sàng'
        : (serverStatus.online && serverStatus.fallbackReady ? 'Giọng Việt dự phòng sẵn sàng' : 'Sẵn sàng');
    }

    if (ui.netNote) {
      if (serverStatus.online && serverStatus.ready) {
        ui.netNote.textContent = 'Trạng thái: Đã kết nối 11 giọng VieNeu Nano (' + (serverStatus.mode === 'remote-vieneu' ? 'qua cầu nối máy tính' : 'Offline tại máy') + ')' +
          (serverStatus.lastRtf ? ' · Tốc độ tạo: ' + Math.round(serverStatus.lastRtf * 100) + '% thời lượng câu.' : '.');
      } else if (serverStatus.online && serverStatus.fallbackReady) {
        ui.netNote.textContent = 'Chế độ Cloud dự phòng: Máy chủ VieNeu Nano đang tắt nên tự đọc bằng giọng Google Tiếng Việt (hoặc bật cầu nối VieNeu trên máy tính).';
      } else if (serverStatus.checked && !serverStatus.online) {
        ui.netNote.textContent = 'Không kết nối được /api/tts. Hãy nhập URL máy chủ giọng đọc hoặc kiểm tra mạng.';
      } else {
        ui.netNote.textContent = 'Đang kiểm tra máy chủ giọng đọc VieNeu Nano...';
      }
    }
    if (ui.pill) {
      ui.pill.textContent = playing ? '🔊 Đang đọc bài...' : '🔊 Đọc sách AI';
    }
  }

  function mountReader() {
    var dock = document.getElementById('bookTtsDock');
    if (dock) {
      var styleEl = document.createElement('style');
      styleEl.textContent = '#bookTtsDock{margin-bottom:10px;}' + SHARED_CSS;
      document.head.appendChild(styleEl);
      dock.innerHTML = buildControlsMarkup(false);
      bindUiEvents(document);

      var frame = document.querySelector('iframe.viewer-frame');
      if (frame) {
        frame.addEventListener('load', function () {
          try { bindDocInteractions(frame.contentDocument); } catch (e) {}
        });
        try {
          if (frame.contentDocument && frame.contentDocument.readyState === 'complete') {
            bindDocInteractions(frame.contentDocument);
          }
        } catch (e) {}
      }
    } else {
      var host = document.createElement('div');
      host.id = 'bookTtsHost';
      var shadow = host.attachShadow({ mode: 'open' });
      var floatCss =
        ':host{all:initial;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;}' +
        '@media print{:host{display:none!important;}}' +
        '.tts-float{position:fixed;bottom:58px;left:14px;right:64px;max-width:960px;margin:0 auto;z-index:89;pointer-events:none;}' +
        '.tts-float>*{pointer-events:auto;}' +
        '.tts-pill{display:inline-flex;align-items:center;gap:6px;padding:7px 13px;border-radius:999px;background:#0d7377;color:#fff;border:1px solid rgba(255,255,255,.22);box-shadow:0 4px 14px rgba(15,41,66,.26);cursor:pointer;font:600 12.5px/1.2 system-ui,sans-serif;}' +
        '.tts-hidden{display:none!important;}' +
        '@media(max-width:780px){.tts-float{bottom:64px;left:8px;right:58px;}}' +
        SHARED_CSS;

      shadow.innerHTML =
        '<style>' + floatCss + '</style>' +
        '<div class="tts-float">' +
          '<button type="button" class="tts-pill" id="ttsPill">🔊 Đọc sách AI</button>' +
          '<div id="ttsBarWrap">' + buildControlsMarkup(true) + '</div>' +
        '</div>';

      document.body.appendChild(host);
      ui.pill = shadow.getElementById('ttsPill');
      ui.barWrap = shadow.getElementById('ttsBarWrap');

      function applyFloatCollapsed() {
        var col = !!prefs.collapsed;
        ui.barWrap.classList.toggle('tts-hidden', col);
        ui.pill.classList.toggle('tts-hidden', !col);
      }

      function syncDark() {
        var isDark = document.documentElement.classList.contains('dark') ||
          (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches && !document.documentElement.classList.contains('light'));
        host.classList.toggle('dark', !!isDark);
      }
      syncDark();
      if (window.MutationObserver) {
        new MutationObserver(syncDark).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
      }

      bindUiEvents(shadow);
      if (ui.minBtn) ui.minBtn.onclick = function () { prefs.collapsed = true; savePrefs(); applyFloatCollapsed(); };
      ui.pill.onclick = function () { prefs.collapsed = false; savePrefs(); applyFloatCollapsed(); };
      applyFloatCollapsed();
      bindDocInteractions(document);
    }

    updateUi();
    checkServerVoices();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountReader);
  } else {
    mountReader();
  }
})();

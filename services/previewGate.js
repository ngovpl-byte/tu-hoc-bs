'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { anonymizeText, buildRemoteUrls } = require('./assetProxy');
const {
  getPaymentConfig,
  getEffectiveAppPrice,
  getAppAccessMode,
  formatVnd
} = require('./paymentService');

const MAX_CACHE_ENTRIES = 80;
const MAX_CACHE_BYTES = 45 * 1024 * 1024;
const gatedCache = new Map();
let gatedCacheBytes = 0;
const STATIC_EXT_RE = /\.(?:jpe?g|png|webp|gif|svg|ico|css|woff2?|ttf|otf|eot|mp3|m4a|wav|ogg|mp4|webm|map)$/i;
const SAFE_CHAPTER_FIELDS = ['id', 'number', 'num', 'order', 'code', 'part', 'unit', 'category', 'icon', 'color'];

const CHAPTER_GATE_CONFIG = {
  bolognia: { total: 160, zeroIndexed: true },
  rook: { total: 160, zeroIndexed: false },
  harrison: { total: 474, zeroIndexed: false }
};

function isChapterLocked(slug, chNum, ratio) {
  const cfg = CHAPTER_GATE_CONFIG[slug];
  if (!cfg) return { locked: false, limit: 0, total: 0 };
  const limit = Math.max(1, Math.ceil(cfg.total * ratio));
  const locked = cfg.zeroIndexed ? (chNum >= limit) : (chNum > limit);
  return { locked, limit, total: cfg.total };
}

function estimateEntryBytes(val) {
  if (typeof val === 'string') return Buffer.byteLength(val, 'utf8');
  if (val && typeof val.body === 'string') return Buffer.byteLength(val.body, 'utf8');
  return 0;
}

function cacheGet(key) {
  if (!gatedCache.has(key)) return null;
  const entry = gatedCache.get(key);
  gatedCache.delete(key);
  gatedCache.set(key, entry);
  return entry.value;
}

function cacheSet(key, val) {
  const bytes = estimateEntryBytes(val);
  if (bytes > MAX_CACHE_BYTES) return;

  if (gatedCache.has(key)) {
    const old = gatedCache.get(key);
    gatedCacheBytes -= old.bytes;
    gatedCache.delete(key);
  }

  while (
    gatedCache.size >= MAX_CACHE_ENTRIES ||
    (gatedCache.size > 0 && gatedCacheBytes + bytes > MAX_CACHE_BYTES)
  ) {
    const oldestKey = gatedCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldest = gatedCache.get(oldestKey);
    gatedCacheBytes -= oldest.bytes;
    gatedCache.delete(oldestKey);
  }

  gatedCache.set(key, { value: val, bytes });
  gatedCacheBytes += bytes;
}

function clearPreviewGateCache(slug) {
  if (!slug) {
    gatedCache.clear();
    gatedCacheBytes = 0;
    return;
  }
  const clean = String(slug).trim();
  const p1 = `${clean}:`;
  const p2 = `inline:${clean}:`;
  for (const [key, entry] of gatedCache.entries()) {
    if (key.startsWith(p1) || key.startsWith(p2)) {
      gatedCacheBytes -= entry.bytes;
      gatedCache.delete(key);
    }
  }
  if (gatedCacheBytes < 0) gatedCacheBytes = 0;
}

async function loadAppResource(appsRoot, slug, relPath) {
  const cleanRel = String(relPath || '/index.html').replace(/\\/g, '/');
  if (cleanRel.includes('..')) return null;

  const safeParts = cleanRel.replace(/^\/+/, '').split('/').filter(Boolean);
  const candidates = [
    path.join(appsRoot, slug, ...safeParts),
    path.join(__dirname, '..', 'public', 'apps', slug, ...safeParts)
  ];
  const isText = /\.(html?|js|json)$/i.test(cleanRel);

  for (const localFile of candidates) {
    try {
      const st = await fs.promises.stat(localFile);
      if (st && st.isFile()) {
        const raw = await fs.promises.readFile(localFile, 'utf8');
        return isText ? anonymizeText(raw) : raw;
      }
    } catch (e) {
      // Thử candidate tiếp theo
    }
  }

  const base = (process.env.ASSETS_BASE || '').trim().replace(/\/+$/, '');
  if (!base) return null;

  const urls = buildRemoteUrls(base, '/apps', `/${slug}/${safeParts.join('/')}`, '');
  for (const url of urls) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!r.ok) continue;
      const text = await r.text();
      return isText ? anonymizeText(text) : text;
    } catch (e) {
      // Thử URL tiếp theo
    }
  }
  return null;
}

function gateStudySuiteJs(code, ratio, percent) {
  const ctx = { window: {} };
  vm.runInNewContext(code, ctx, { timeout: 5000 });

  const counts = {};
  const win = ctx.window || {};

  if (Array.isArray(win.BOOK_CHAPTERS)) {
    const total = win.BOOK_CHAPTERS.length;
    const limit = Math.max(1, Math.ceil(total * ratio));
    counts.BOOK_CHAPTERS = { free: limit, total };
    win.BOOK_CHAPTERS = win.BOOK_CHAPTERS.map((ch, idx) => {
      if (idx < limit) return ch;
      const safeCh = {};
      if (ch && typeof ch === 'object') {
        for (const field of SAFE_CHAPTER_FIELDS) {
          if (ch[field] !== undefined) safeCh[field] = ch[field];
        }
      }
      const titleStr = String((ch && ch.title) || `Chương ${idx + 1}`);
      const shortStr = String((ch && (ch.shortLabel || ch.label)) || titleStr);
      return {
        ...safeCh,
        __locked: true,
        title: titleStr.startsWith('🔒') ? titleStr : `🔒 ${titleStr}`,
        shortLabel: shortStr.startsWith('🔒') ? shortStr : `🔒 ${shortStr}`,
        summary: '',
        keyPoints: [],
        sections: [
          {
            id: 'locked-sec',
            code: '🔒',
            title: `Nội dung trả phí (sau ${percent}% học thử)`,
            blocks: [
              {
                type: 'callout',
                style: 'warning',
                title: `🔒 Đã hết ${percent}% học thử miễn phí`,
                text: `Bạn đã xem hết ${limit}/${total} chương đầu miễn phí. Vui lòng mua mã mở khóa qua VietQR hoặc Bot Telegram để học tiếp toàn bộ 100% chương, MCQ, Spot Test, Slide và Tự luận.`
              }
            ],
            heading: `🔒 Nội dung trả phí (sau ${percent}% học thử)`,
            paragraphs: [
              `Bạn đã học hết ${percent}% đầu miễn phí (${limit}/${total} phần). Hãy mua mã mở khóa để truy cập 100% nội dung.`
            ],
            bullets: [],
            tables: [],
            pearl: ''
          }
        ]
      };
    });
  }

  if (Array.isArray(win.SLIDES_DATA)) {
    const total = win.SLIDES_DATA.length;
    const limit = Math.max(1, Math.ceil(total * ratio));
    counts.SLIDES_DATA = { free: limit, total };
    const sliced = win.SLIDES_DATA.slice(0, limit);
    if (limit < total) {
      sliced.push({
        chapter: 0,
        layout: 'title',
        title: `🔒 Đã hết ${percent}% học thử miễn phí (${limit}/${total} slide)`,
        subtitle: `Mở khóa toàn bộ ${total} slide qua VietQR hoặc Bot Telegram`,
        bullets: [
          'Bấm nút Mở khóa ở thanh trên cùng để quét mã VietQR hoặc mở Bot Telegram nhận mã tự động.'
        ],
        speakerNotes: ''
      });
    }
    win.SLIDES_DATA = sliced;
  }

  for (const key of [
    'MCQ_DATA',
    'IMAGE_QUIZ_DATA',
    'ESSAY_DATA',
    'GLOSSARY_DATA',
    'SIM_CASES',
    'CASE_QUIZ_DATA',
    'CLINICAL_SIM_DATA',
    'FLASHCARDS_DATA',
    'CARDS_DATA',
    'ROLEPLAY_DATA',
    'PHRASEBANK_DATA',
    'CASES_DATA'
  ]) {
    if (Array.isArray(win[key])) {
      const total = win[key].length;
      const limit = Math.max(1, Math.ceil(total * ratio));
      counts[key] = { free: limit, total };
      win[key] = win[key].slice(0, limit);
    }
  }

  const parts = ['window.__THBS_SERVER_GATED__ = true;'];
  for (const [k, v] of Object.entries(win)) {
    parts.push(`window[${JSON.stringify(k)}] = ${JSON.stringify(v)};`);
  }
  parts.push(`window.__THBS_GATED_COUNTS__ = Object.assign(window.__THBS_GATED_COUNTS__ || {}, ${JSON.stringify(counts)});`);
  return parts.join('\n');
}

async function gateJsonData(slug, relPath, rawText, ratio, percent, appsRoot) {
  const cleanRel = String(relPath || '').replace(/\\/g, '/');

  if (CHAPTER_GATE_CONFIG[slug]) {
    const m = cleanRel.match(/^\/(?:lessons|imgp|figs)\/c(\d+)\.json$/i);
    if (m) {
      const ch = parseInt(m[1], 10);
      const { locked, limit, total } = isChapterLocked(slug, ch, ratio);
      if (locked) {
        return {
          status: 402,
          body: JSON.stringify({
            locked: true,
            error: `Chương này thuộc phần trả phí sau ${percent}% học thử miễn phí (${limit}/${total} chương đầu).`
          })
        };
      }
    }
  }

  if (slug === 'fitzpatrick' && /^\/data\/lessons\.json$/i.test(cleanRel)) {
    const parsed = JSON.parse(rawText);
    const keys = Object.keys(parsed).sort((a, b) => {
      const na = parseInt(a.replace(/\D+/g, ''), 10) || 0;
      const nb = parseInt(b.replace(/\D+/g, ''), 10) || 0;
      return na - nb;
    });
    const limit = Math.max(1, Math.ceil(keys.length * ratio));
    const out = {};
    keys.forEach((k, idx) => {
      if (idx < limit) {
        out[k] = parsed[k];
      } else {
        out[k] = {
          locked: true,
          title: `🔒 ${(parsed[k] && parsed[k].title) || k} (Cần mở khóa)`,
          points: [],
          mcq: []
        };
      }
    });
    return { status: 200, body: JSON.stringify(out) };
  }

  if (slug === 'gia-lap-lam-sang' && /^\/cases\/([^/]+)\.json$/i.test(cleanRel) && !/\/index\.json$/i.test(cleanRel)) {
    const caseName = cleanRel.replace(/^\/cases\//i, '').replace(/\.json$/i, '');
    const idxText = await loadAppResource(appsRoot, slug, '/cases/index.json');
    if (idxText) {
      const idxJson = JSON.parse(idxText);
      const list = Array.isArray(idxJson.ca) ? idxJson.ca : [];
      const limit = Math.max(1, Math.ceil(list.length * ratio));
      const pos = list.findIndex((item) => {
        const s = String((item && (item.id || item.slug || item.file)) || '').replace(/\.json$/i, '');
        return s === caseName;
      });
      if (pos >= limit) {
        return {
          status: 402,
          body: JSON.stringify({
            locked: true,
            error: `Ca lâm sàng này thuộc phần trả phí sau ${percent}% học thử miễn phí.`
          })
        };
      }
    }
  }

  if (slug === 'baltazar-hampton-ecg' && /^\/data\/ecg-data\.json$/i.test(cleanRel)) {
    const parsed = JSON.parse(rawText);
    if (Array.isArray(parsed.chapters)) {
      const limit = Math.max(1, Math.ceil(parsed.chapters.length * ratio));
      parsed.chapters = parsed.chapters.map((ch, idx) => {
        if (idx < limit) return ch;
        return {
          ...ch,
          locked: true,
          title: `🔒 ${ch.title || `Bài ${idx + 1}`}`,
          sections: [],
          content: ''
        };
      });
    }
    for (const k of ['chapterExercises', 'quizBank', 'hampton150']) {
      if (Array.isArray(parsed[k])) {
        const limit = Math.max(1, Math.ceil(parsed[k].length * ratio));
        parsed[k] = parsed[k].slice(0, limit);
      }
    }
    return { status: 200, body: JSON.stringify(parsed) };
  }

  return null;
}

function gateInlineAppHtml(slug, html, ratio, percent) {
  if (!html || typeof html !== 'string') return html;

  if (slug === 'acls') {
    const m = html.match(/const CASES = \[[\s\S]*?\n\s*\];/);
    if (!m) return html;
    const ctx = {};
    const expr = m[0].replace(/^const\s+CASES\s*=/, 'CASES =');
    vm.runInNewContext(expr, ctx, { timeout: 3000 });
    if (!Array.isArray(ctx.CASES) || !ctx.CASES.length) return html;

    const total = ctx.CASES.length;
    const limit = Math.max(1, Math.ceil(total * ratio));
    const gatedCases = ctx.CASES.map((c, idx) => {
      if (idx < limit) return c;
      const titleStr = String((c && c.title) || `Ca ${idx + 1}`);
      return {
        id: c.id,
        domain: c.domain,
        title: titleStr.startsWith('🔒') ? titleStr : `🔒 ${titleStr}`,
        __locked: true,
        steps: [
          {
            title: '🔒 Nội dung trả phí',
            prompt: `Ca lâm sàng này thuộc phần trả phí sau ${percent}% học thử miễn phí.`,
            options: [
              {
                text: 'Mua mã mở khóa để học toàn bộ 12 ca ACLS',
                correct: true,
                explain: 'Bấm nút Mở khóa ở thanh trên cùng.'
              }
            ]
          }
        ]
      };
    });
    const replacement = `const CASES = ${JSON.stringify(gatedCases, null, 2)};`;
    return html.replace(/const CASES = \[[\s\S]*?\n\s*\];/, () => replacement);
  }

  if (slug === 'cap-cuu-115') {
    const markerIdx = html.indexOf('window.CASES = []');
    if (markerIdx === -1) return html;
    const scriptStart = html.lastIndexOf('<script', markerIdx);
    const openEnd = html.indexOf('>', scriptStart);
    const scriptEnd = html.indexOf('</script>', markerIdx);
    if (scriptStart === -1 || openEnd === -1 || scriptEnd === -1) return html;

    const scriptBody = html.slice(openEnd + 1, scriptEnd);
    const ctx = {};
    ctx.window = ctx;
    vm.runInNewContext(scriptBody, ctx, { timeout: 5000 });
    if (!Array.isArray(ctx.CASES) || !ctx.CASES.length) return html;

    const total = ctx.CASES.length;
    const limit = Math.max(1, Math.ceil(total * ratio));
    const gatedCases = ctx.CASES.map((c, idx) => {
      if (idx < limit) return c;
      const titleStr = String((c && c.title) || `Ca ${idx + 1}`);
      return {
        id: c.id,
        order: c.order,
        title: titleStr.startsWith('🔒') ? titleStr : `🔒 ${titleStr}`,
        cover: c.cover,
        group: c.group,
        difficulty: c.difficulty,
        patient: c.patient,
        __locked: true,
        dispatch: `🔒 Nội dung trả phí sau ${percent}% học thử miễn phí.`,
        history: [],
        criticalActions: [],
        start: 'locked',
        nodes: {
          locked: {
            title: '🔒 Cần mở khóa',
            text: 'Vui lòng mở khóa để thực hành toàn bộ 111 ca cấp cứu.',
            choices: []
          }
        },
        diagnosis: '',
        teaching: '',
        pitfalls: [],
        references: []
      };
    });
    const replacement = `<script>window.CASES = ${JSON.stringify(gatedCases)};</script>`;
    return html.slice(0, scriptStart) + replacement + html.slice(scriptEnd + '</script>'.length);
  }

  if (slug === 'sti-clinic-pro') {
    const startIdx = html.indexOf('var Ty=[');
    const endMarker = 'var wa=[...Ty,...ky,...Sy,...Iy];';
    const endIdx = startIdx !== -1 ? html.indexOf(endMarker, startIdx) : -1;
    if (startIdx === -1 || endIdx === -1) return html;

    const seg = html.slice(startIdx, endIdx);
    const cases = [];
    let depth = 0;
    let objStart = -1;
    let inStr = null;
    let escaped = false;

    for (let i = 0; i < seg.length; i++) {
      const ch = seg[i];
      if (inStr) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === inStr) {
          inStr = null;
        }
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        inStr = ch;
        continue;
      }
      if (ch === '{') {
        if (depth === 0) objStart = i;
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0 && objStart !== -1) {
          cases.push(seg.slice(objStart, i + 1));
          objStart = -1;
        }
      }
    }

    if (!cases.length) return html;
    const total = cases.length;
    const limit = Math.max(1, Math.ceil(total * ratio));

    const extractLit = (head, key, fallback) => {
      const m = head.match(new RegExp(`(?:^|[,{])\\s*${key}:("(?:[^"\\\\]|\\\\.)*")`));
      return m ? m[1] : fallback;
    };
    const extractNum = (head, key, fallback) => {
      const m = head.match(new RegExp(`(?:^|[,{])\\s*${key}:(\\d+)`));
      return m ? m[1] : fallback;
    };

    const resultLiterals = cases.map((objStr, idx) => {
      if (idx < limit) return objStr;
      const head = objStr.slice(0, 600);
      const idLit = extractLit(head, 'id', JSON.stringify(`case_${idx + 1}`));
      const codeLit = extractLit(head, 'code', JSON.stringify(`BN-${idx + 1}`));
      const nameLit = extractLit(head, 'name', JSON.stringify(`Ca ${idx + 1}`));
      const ageNum = extractNum(head, 'age', '25');
      const genderLit = extractLit(head, 'gender', '"Nam"');
      const branchLit = extractLit(head, 'syndromeBranch', '"urethral_discharge"');
      const diffLit = extractLit(head, 'difficulty', '"Cơ bản"');
      const lockMsg = JSON.stringify(`🔒 Nội dung trả phí sau ${percent}% học thử miễn phí.`);
      return `{id:${idLit},code:${codeLit},name:"🔒 "+${nameLit},age:${ageNum},gender:${genderLit},syndromeBranch:${branchLit},difficulty:${diffLit},chiefComplaint:${lockMsg},triageVitalsPreview:"🔒 Cần mở khóa",hiddenProfile:"",offlineAnswers:{default:${lockMsg}},exams:{vitals:"🔒 Cần mở khóa"},labResults:j({}),visualPlate:{photoContext:"exam",svgKind:"",atlasTitle:"🔒 Cần mở khóa",atlasSubtitle:"",keyFindings:[],revealAt:"exam"},audit:{requiredTopics:[],requiredExams:[],requiredLabs:[],correctIcd:"",validRegimens:[],safetyRules:[],missingCriticalDrugWarnings:[],requiredCounseling:[],standardDiagnosis:"🔒 Cần mở khóa",standardRx:"",standardFollowup:"",evidenceSource:"",clinicalPearl:"",decisionTreeId:""},__locked:!0}`;
    });

    const replacement = `var Ty=[],ky=[],Sy=[],Iy=[],wa=[${resultLiterals.join(',')}];`;
    return html.slice(0, startIdx) + replacement + html.slice(endIdx + endMarker.length);
  }

  return html;
}

function injectPreviewGateScript(html, config) {
  const safeJson = JSON.stringify(config).replace(/</g, '\\u003c');
  const snippet = `<script>window.__THBS_PREVIEW__=${safeJson};</script><script src="/js/paywall-preview-gate.js?v=1"></script>`;
  // Force fresh fetch of data/*.js in preview mode so 7-day cached unlocked copies are bypassed
  const bustedHtml = html.replace(
    /(<script[^>]+src=["'](?:\.?\/)?data\/[^"'?]+\.js)(?:\?[^"']*)?(["'])/gi,
    `$1?thbs_preview=${encodeURIComponent(String(config.percent || 30))}$2`
  );
  if (/<head[^>]*>/i.test(bustedHtml)) {
    return bustedHtml.replace(/<head[^>]*>/i, (m) => `${m}\n${snippet}`);
  }
  if (/<\/head>/i.test(bustedHtml)) {
    return bustedHtml.replace(/<\/head>/i, `${snippet}\n</head>`);
  }
  return `${snippet}\n${bustedHtml}`;
}

function createPreviewGateMiddleware(db, appsRoot) {
  return async function previewGateMiddleware(req, res, next) {
    try {
      const slug = String(req.params.slug || '').trim();
      if (!slug) return next();

      const appRow = db.getCachedAppBySlug
        ? await db.getCachedAppBySlug(slug)
        : await db.prepare('SELECT id, slug, title, is_paid, price_vnd FROM apps WHERE slug = ?').get(slug);
      if (!appRow) return next();

      const payCfg = await getPaymentConfig(db);
      const accessMode = getAppAccessMode(appRow, payCfg, req);

      if (accessMode === 'full') return next();
      if (STATIC_EXT_RE.test(req.path || '') && accessMode !== 'locked') {
        return next();
      }

      if (accessMode === 'locked') {
        if ((req.headers.accept || '').includes('application/json') || req.path.endsWith('.json')) {
          return res.status(402).json({ error: 'Ứng dụng này yêu cầu mở khóa.', appSlug: slug });
        }
        return res.status(402).send(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Cần mở khóa</title></head><body style="font-family:sans-serif;text-align:center;padding:48px 16px;background:#f8fafc;color:#0f2942;"><h2>Ứng dụng này cần mở khóa để truy cập</h2><p style="margin:12px 0 20px;color:#475569;">Vui lòng mở trang học chính thức để thanh toán qua VietQR hoặc nhập mã mở khóa.</p><a href="/hoc/${encodeURIComponent(slug)}" style="display:inline-block;padding:10px 18px;background:#0d7377;color:#fff;text-decoration:none;border-radius:6px;font-weight:700;">Đi tới trang mở khóa →</a></body></html>`);
      }

      const relPath = req.path === '/' ? '/index.html' : req.path;
      const percent = payCfg.freePreviewPercent;
      const ratio = percent / 100;

      if (/\.html?$/i.test(relPath)) {
        const html = await loadAppResource(appsRoot, slug, relPath);
        if (html === null) return next();

        const priceVnd = getEffectiveAppPrice(appRow, payCfg);
        const comboPriceVnd = payCfg.comboPriceVnd || 199000;
        let totalAppsCount = 0;
        try {
          if (db.getCachedPublishedCount) {
            totalAppsCount = Number(await db.getCachedPublishedCount()) || 0;
          } else {
            const cntRow = await db.prepare('SELECT COUNT(*) AS cnt FROM apps WHERE is_published = 1').get();
            totalAppsCount = Number(cntRow && cntRow.cnt ? cntRow.cnt : 0);
          }
        } catch (e) { /* ignore */ }
        const previewConfig = {
          slug,
          title: appRow.title,
          percent,
          ratio,
          priceVnd,
          priceFormatted: formatVnd(priceVnd),
          comboPriceVnd,
          comboPriceFormatted: formatVnd(comboPriceVnd),
          totalAppsCount,
          telegramBotUsername: payCfg.telegramBotUsername || '',
          unlockPageUrl: `/hoc/${encodeURIComponent(slug)}`
        };

        let gatedHtml = html;
        if (slug === 'acls' || slug === 'cap-cuu-115' || slug === 'sti-clinic-pro') {
          const inlineCacheKey = `inline:${slug}:${relPath}:${percent}`;
          let cachedInline = cacheGet(inlineCacheKey);
          if (!cachedInline) {
            cachedInline = gateInlineAppHtml(slug, html, ratio, percent);
            cacheSet(inlineCacheKey, cachedInline);
          }
          gatedHtml = cachedInline;
        }

        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.send(injectPreviewGateScript(gatedHtml, previewConfig));
      }

      if (/^\/data\/(book_content|slides_data|mcq_data|image_quiz_data|essay_data|glossary_data|simulator_data)\.js$/i.test(relPath)) {
        const cacheKey = `${slug}:${relPath}:${percent}`;
        let gatedJs = cacheGet(cacheKey);
        if (!gatedJs) {
          const rawJs = await loadAppResource(appsRoot, slug, relPath);
          if (rawJs === null) return next();
          gatedJs = gateStudySuiteJs(rawJs, ratio, percent);
          cacheSet(cacheKey, gatedJs);
        }
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        return res.send(gatedJs);
      }

      if (CHAPTER_GATE_CONFIG[slug] && /^\/text\/c(\d+)\.txt$/i.test(relPath)) {
        const tm = relPath.match(/^\/text\/c(\d+)\.txt$/i);
        const ch = parseInt(tm[1], 10);
        const { locked, limit, total } = isChapterLocked(slug, ch, ratio);
        if (locked) {
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          return res.status(402).send(`Nội dung này thuộc phần trả phí sau ${percent}% học thử miễn phí (${limit}/${total} chương đầu).`);
        }
      }

      if (/\.json$/i.test(relPath)) {
        const cacheKey = `${slug}:${relPath}:${percent}`;
        const cachedJson = cacheGet(cacheKey);
        if (cachedJson) {
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          return res.status(cachedJson.status).send(cachedJson.body);
        }

        const needsRaw = (slug === 'fitzpatrick' && /^\/data\/lessons\.json$/i.test(relPath))
          || (slug === 'baltazar-hampton-ecg' && /^\/data\/ecg-data\.json$/i.test(relPath));
        const rawText = needsRaw ? await loadAppResource(appsRoot, slug, relPath) : '';
        if (needsRaw && rawText === null) return next();

        const gated = await gateJsonData(slug, relPath, rawText, ratio, percent, appsRoot);
        if (gated) {
          cacheSet(cacheKey, gated);
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          return res.status(gated.status).send(gated.body);
        }
      }

      return next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = {
  createPreviewGateMiddleware,
  gateStudySuiteJs,
  gateJsonData,
  gateInlineAppHtml,
  clearPreviewGateCache
};

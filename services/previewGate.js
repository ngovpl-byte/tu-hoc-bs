'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { anonymizeText, buildRemoteUrls } = require('./assetProxy');
const {
  getPaymentConfig,
  getEffectiveAppPrice,
  getAppAccessMode,
  applyMemberDiscount,
  formatVnd
} = require('./paymentService');
const { getMemberMembershipStatus } = require('./memberService');

const MAX_CACHE_ENTRIES = 80;
const MAX_CACHE_BYTES = 45 * 1024 * 1024;
const gatedCache = new Map();
let gatedCacheBytes = 0;
const STATIC_EXT_RE = /\.(?:jpe?g|png|webp|gif|svg|ico|css|woff2?|ttf|otf|eot|mp3|m4a|wav|ogg|mp4|webm|map)$/i;
const SAFE_CHAPTER_FIELDS = ['id', 'label', 'number', 'num', 'order', 'code', 'part', 'unit', 'category', 'icon', 'color'];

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

function gateDataArray(key, arr, ratio, percent, counts) {
  if (!Array.isArray(arr)) return arr;
  const total = arr.length;
  const limit = Math.max(1, Math.ceil(total * ratio));
  if (counts) counts[key] = { free: limit, total };

  if (key === 'BOOK_CHAPTERS') {
    return arr.map((ch, idx) => {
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
        label: String((ch && ch.label) || `Chương ${idx + 1}`),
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
                text: `Bạn đã xem hết ${limit}/${total} chương đầu miễn phí. Vui lòng mua hoặc xin mở khóa (cần tài khoản đăng ký, quản trị viên duyệt) để học tiếp toàn bộ 100% chương, MCQ, Spot Test, Slide và Tự luận.`
              }
            ],
            heading: `🔒 Nội dung trả phí (sau ${percent}% học thử)`,
            paragraphs: [
              `Bạn đã học hết ${percent}% đầu miễn phí (${limit}/${total} phần). Hãy mua hoặc xin mở khóa để truy cập 100% nội dung.`
            ],
            bullets: [],
            tables: [],
            pearl: ''
          }
        ]
      };
    });
  }

  if (key === 'SLIDES_DATA') {
    const sliced = arr.slice(0, limit);
    if (limit < total) {
      sliced.push({
        chapter: 0,
        layout: 'title',
        title: `🔒 Đã hết ${percent}% học thử miễn phí (${limit}/${total} slide)`,
        subtitle: `Mua hoặc xin mở khóa để xem toàn bộ ${total} slide`,
        bullets: [
          'Bấm vào slide bị khóa để chọn phương án mua hoặc xin mở khóa.'
        ],
        speakerNotes: ''
      });
    }
    return sliced;
  }

  return arr.slice(0, limit);
}

function gateStudySuiteJs(code, ratio, percent) {
  const ctx = { window: {} };
  vm.runInNewContext(code, ctx, { timeout: 5000 });

  const counts = {};
  const win = ctx.window || {};

  for (const key of [
    'BOOK_CHAPTERS',
    'SLIDES_DATA',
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
      win[key] = gateDataArray(key, win[key], ratio, percent, counts);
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

function extractBalancedLiteral(str, startIdx, openCh, closeCh) {
  if (!str || startIdx < 0 || str[startIdx] !== openCh) return -1;
  let depth = 0;
  let inStr = null;
  let escaped = false;
  for (let i = startIdx; i < str.length; i++) {
    const ch = str[i];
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
    if (ch === openCh) {
      depth++;
    } else if (ch === closeCh) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function parseJsLiteral(literalText) {
  try {
    return JSON.parse(literalText);
  } catch (e) {
    const ctx = {};
    vm.runInNewContext(`__val = (${literalText});`, ctx, { timeout: 5000 });
    return ctx.__val;
  }
}

function gateInlineArrayAssignments(html, keys, ratio, percent) {
  let out = html;
  for (const key of keys) {
    const rx = new RegExp(`window\\.${key}\\s*=\\s*\\[`);
    const m = rx.exec(out);
    if (!m) continue;
    const arrStart = m.index + m[0].length - 1;
    const arrEnd = extractBalancedLiteral(out, arrStart, '[', ']');
    if (arrEnd === -1) continue;
    const rawArr = out.slice(arrStart, arrEnd + 1);
    try {
      const parsed = parseJsLiteral(rawArr);
      if (Array.isArray(parsed)) {
        const gated = gateDataArray(key, parsed, ratio, percent, null);
        out = out.slice(0, arrStart) + JSON.stringify(gated) + out.slice(arrEnd + 1);
      }
    } catch (e) {
      // Giữ nguyên nếu parse thất bại
    }
  }
  return out;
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
                text: 'Mua hoặc xin mở khóa để học toàn bộ 12 ca ACLS',
                correct: true,
                explain: 'Bấm vào đây để chọn phương án mua hoặc xin mở khóa.'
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

  if (slug === 'nckh') {
    const m = /window\.COURSE\s*=\s*\{/.exec(html);
    if (!m) return html;
    const objStart = m.index + m[0].length - 1;
    const objEnd = extractBalancedLiteral(html, objStart, '{', '}');
    if (objEnd === -1) return html;
    try {
      const course = parseJsLiteral(html.slice(objStart, objEnd + 1));
      if (!course || typeof course !== 'object') return html;

      if (course.docs && typeof course.docs === 'object') {
        const docKeys = Object.keys(course.docs);
        const docLimit = Math.max(1, Math.ceil(docKeys.length * ratio));
        const gatedDocs = {};
        docKeys.forEach((k, idx) => {
          const item = course.docs[k] || {};
          if (idx < docLimit) {
            gatedDocs[k] = item;
          } else {
            const titleStr = String(item.title || k);
            gatedDocs[k] = {
              ...item,
              __locked: true,
              title: titleStr.startsWith('🔒') ? titleStr : `🔒 ${titleStr}`,
              content: `# 🔒 Nội dung trả phí\n\nBạn đã xem hết ${percent}% đầu miễn phí. Vui lòng mua hoặc xin mở khóa để học toàn bộ 100% học liệu NCKH.`
            };
          }
        });
        course.docs = gatedDocs;
      }

      if (course.quizzes && typeof course.quizzes === 'object') {
        const qKeys = Object.keys(course.quizzes);
        const qLimit = Math.max(1, Math.ceil(qKeys.length * ratio));
        const gatedQuizzes = {};
        qKeys.forEach((k, idx) => {
          gatedQuizzes[k] = idx < qLimit ? course.quizzes[k] : [];
        });
        course.quizzes = gatedQuizzes;
      }

      return html.slice(0, objStart) + JSON.stringify(course) + html.slice(objEnd + 1);
    } catch (e) {
      return html;
    }
  }

  if (slug === 'chat-lam-day-filler') {
    return gateInlineArrayAssignments(
      html,
      ['BOOK_CHAPTERS', 'GLOSSARY_DATA', 'SLIDES_DATA', 'MCQ_DATA', 'IMAGE_QUIZ_DATA', 'ESSAY_DATA', 'CLINICAL_SIM_DATA'],
      ratio,
      percent
    );
  }

  if (slug === '100-ca-lam-sang-da-lieu') {
    return gateInlineArrayAssignments(html, ['CASE_QUIZ_DATA'], ratio, percent);
  }

  return html;
}

function injectPreviewGateScript(html, config) {
  const safeJson = JSON.stringify(config).replace(/</g, '\\u003c');
  const snippet = `<script>window.__THBS_PREVIEW__=${safeJson};</script><script src="/js/unlock-request.js?v=1"></script><script src="/js/paywall-preview-gate.js?v=5"></script>`;
  // Force fresh fetch of data/*.js in preview mode so 7-day cached unlocked copies are bypassed
  const previewQs = config.forcePreview ? '&preview=1' : '';
  const bustedHtml = html.replace(
    /(<script[^>]+src=["'](?:\.?\/)?data\/[^"'?]+\.js)(?:\?[^"']*)?(["'])/gi,
    `$1?thbs_preview=${encodeURIComponent(String(config.percent || 30))}${previewQs}$2`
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
        return res.status(402).send(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Cần mở khóa</title></head><body style="font-family:sans-serif;text-align:center;padding:48px 16px;background:#f8fafc;color:#0f2942;"><h2>Ứng dụng này cần mở khóa để truy cập</h2><p style="margin:12px 0 20px;color:#475569;">Vui lòng mở trang học chính thức để mua hoặc xin mở khóa.</p><a href="/hoc/${encodeURIComponent(slug)}" style="display:inline-block;padding:10px 18px;background:#0d7377;color:#fff;text-decoration:none;border-radius:6px;font-weight:700;">Đi tới trang mở khóa →</a></body></html>`);
      }

      const relPath = req.path === '/' ? '/index.html' : req.path;
      const percent = payCfg.freePreviewPercent;
      const ratio = percent / 100;

      if (/\.html?$/i.test(relPath)) {
        const html = await loadAppResource(appsRoot, slug, relPath);
        if (html === null) return next();

        const isMember = Boolean(req.session && req.session.member);
        const discountPercent = payCfg.memberDiscountPercent || 0;
        const listPriceVnd = getEffectiveAppPrice(appRow, payCfg);
        const listComboVnd = payCfg.comboPriceVnd || 199000;
        const priceVnd = isMember ? applyMemberDiscount(listPriceVnd, discountPercent) : listPriceVnd;
        const comboPriceVnd = isMember ? applyMemberDiscount(listComboVnd, discountPercent) : listComboVnd;
        let totalAppsCount = 0;
        let telegramUrl = '';
        let membershipGiftRemaining = 0;
        let membershipGiftLimit = Number.isFinite(Number(payCfg.membershipMonthlyGiftLimit)) ? Number(payCfg.membershipMonthlyGiftLimit) : 1;
        let membershipActive = false;
        const membershipGiftEligible = Number(appRow.is_paid) === 1 && listPriceVnd === 10000;
        if (isMember && req.session.member.id) {
          try {
            const memSt = await getMemberMembershipStatus(db, req.session.member.id, payCfg);
            membershipActive = Boolean(memSt && memSt.isActive);
            membershipGiftRemaining = Number((memSt && memSt.remainingThisMonth) || 0);
            membershipGiftLimit = Number((memSt && memSt.monthlyLimit) || membershipGiftLimit);
          } catch (e) { /* ignore */ }
        }
        try {
          if (db.getCachedSettings) {
            const st = (await db.getCachedSettings()) || {};
            telegramUrl = String(st.telegram_url || '').trim();
          }
        } catch (e) { /* ignore */ }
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
          forcePreview: Boolean(req.query && req.query.preview === '1'),
          priceVnd,
          priceFormatted: formatVnd(priceVnd),
          listPriceFormatted: formatVnd(listPriceVnd),
          listComboPriceFormatted: formatVnd(listComboVnd),
          memberDiscountPercent: discountPercent,
          comboPriceVnd,
          comboPriceFormatted: formatVnd(comboPriceVnd),
          totalAppsCount,
          telegramBotUsername: payCfg.telegramBotUsername || '',
          telegramUrl,
          member: (req.session && req.session.member)
            ? {
                username: req.session.member.username,
                display_name: req.session.member.display_name,
                membershipActive,
                membershipGiftRemaining,
                membershipGiftLimit,
                membershipGiftEligible
              }
            : null,
          unlockPageUrl: `/hoc/${encodeURIComponent(slug)}`
        };

        let gatedHtml = html;
        if (['acls', 'cap-cuu-115', 'sti-clinic-pro', 'nckh', 'chat-lam-day-filler', '100-ca-lam-sang-da-lieu'].includes(slug)) {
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

      if (/^\/data\/(book_content|slides_data|mcq_data|image_quiz_data|essay_data|glossary_data|simulator_data|cases_data|flashcards_data|roleplay_data|phrasebank_data)\.js$/i.test(relPath)) {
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

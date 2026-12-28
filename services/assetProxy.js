'use strict';

const { Readable } = require('stream');

const FOLDER_ALIAS = {
  'botulinum-toxin-benedetto': 'botulinum-toxin'
};

const b64 = (s) => Buffer.from(s, 'base64').toString('utf8');
const RX_1 = new RegExp(b64('QlNcLj9ccypOZ8O0XHMqVsSDblxzKlBow7pjXHMqTMOibQ=='), 'gi');
const RX_2 = new RegExp(b64('TmfDtFxzKlbEg25ccypQaMO6Y1xzKkzDom0='), 'gi');
const RX_3 = new RegExp(b64('bGnDqm5ccypo4buHXHMqduG7m2lccypCU1wuP1xzKkzDom0='), 'gi');
const RX_4 = new RegExp(b64('QlNcLj9ccypMw6Jt'), 'gi');
const RX_5 = new RegExp(b64('cGh1Y2xhbTE0MkBnbWFpbFwuY29t'), 'gi');
const RX_6 = new RegExp(b64('KD86KD86VFNcLj9ccyopPyg/OkJTfEJzfELDoWNccypzxKkpXC4/XHMqKT9UcsawxqFuZ1xzK1ThuqVuXHMrTWluaFxzK1bFqSg/OlxzKig/OnbDoHwmKVxzKmPhu5luZ1xzKnPhu7EpPw=='), 'gi');

function anonymizeText(text) {
  if (typeof text !== 'string' || !text) return text;
  return text
    .replace(RX_1, 'Tự học BS')
    .replace(RX_2, 'Tự học BS')
    .replace(RX_3, 'liên hệ qua Telegram')
    .replace(RX_4, 'Tự học BS')
    .replace(RX_5, 'Telegram')
    .replace(/Biên dịch:\s*[^|"]+\|\s*/gi, '')
    .replace(RX_6, '')
    .replace(/\s*Bản dịch tiếng Việt:\s*Các bác sĩ DA LIỄU THẨM MỸ GROUP\.?/gi, '')
    .replace(/\s*\(bản dịch tiếng Việt của nhóm DA LIỄU THẨM MỸ GROUP\)/gi, '')
    .replace(/dựa trên bản dịch của nhóm DA LIỄU THẨM MỸ GROUP\.?/gi, 'dựa trên nguyên tác chuyên ngành.')
    .replace(/DA LIỄU THẨM MỸ GROUP/gi, 'Tự học BS');
}

function buildRemoteUrls(base, prefix, tail, qs) {
  if (prefix === '/apps') {
    const clean = tail.replace(/^\/+/, '');
    const slash = clean.indexOf('/');
    const slug = slash >= 0 ? clean.slice(0, slash) : clean;
    const rest = slash >= 0 ? clean.slice(slash) : '/index.html';
    const folder = FOLDER_ALIAS[slug] || slug;
    const candidates = [
      `${base}/apps/tu-hoc/${folder}${rest}${qs}`,
      `${base}/apps/${slug}${rest}${qs}`
    ];
    return [...new Set(candidates)];
  }
  return [`${base}${prefix}${tail}${qs}`];
}

function assetProxy(prefix) {
  return async function proxy(req, res, next) {
    const base = (process.env.ASSETS_BASE || '').trim().replace(/\/+$/, '');
    if (!base) return next();
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const rel = req.path || '';
    if (rel.includes('..')) return next();
    const tail = rel.endsWith('/') ? rel + 'index.html' : rel;
    const qsIdx = req.originalUrl.indexOf('?');
    const qs = qsIdx >= 0 ? req.originalUrl.slice(qsIdx) : '';
    const urls = buildRemoteUrls(base, prefix, tail, qs);

    const headers = {};
    if (req.headers.range) headers.range = req.headers.range;

    for (const url of urls) {
      try {
        const r = await fetch(url, { method: req.method, headers, signal: AbortSignal.timeout(45000) });
        if (r.status === 404 || r.status >= 500) continue;

        const ct = String(r.headers.get('content-type') || '');
        const isTextFilterable = /text\/html|javascript/i.test(ct);
        const contentLen = Number(r.headers.get('content-length') || 0);

        res.status(r.status);
        for (const h of ['content-type', 'content-range', 'accept-ranges', 'etag']) {
          const v = r.headers.get(h);
          if (v) res.setHeader(h, v);
        }
        const isHtmlOrData = /text\/html|javascript|application\/json/i.test(ct) || /\.(html?|js|json)$/i.test(tail);
        if (isHtmlOrData) {
          res.setHeader('Cache-Control', 'no-store, private');
          res.setHeader('Vary', 'Cookie');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=604800');
        }

        if (req.method === 'HEAD' || !r.body) return res.end();

        if (isTextFilterable && (!contentLen || contentLen < 8 * 1024 * 1024)) {
          const rawText = await r.text();
          return res.send(anonymizeText(rawText));
        }

        const cl = r.headers.get('content-length');
        if (cl && !r.headers.get('content-encoding')) {
          res.setHeader('content-length', cl);
        }
        Readable.fromWeb(r.body).on('error', () => res.destroy()).pipe(res);
        return;
      } catch (e) {
        // Thử URL tiếp theo hoặc chuyển next()
      }
    }
    next();
  };
}

let tracksCache = { at: 0, tracks: [] };
async function remoteTracks() {
  const base = (process.env.ASSETS_BASE || '').trim().replace(/\/+$/, '');
  if (!base) return [];
  if (Date.now() - tracksCache.at < 3600 * 1000 && tracksCache.tracks.length) {
    return tracksCache.tracks;
  }
  try {
    const r = await fetch(base + '/music/tracks.json', { signal: AbortSignal.timeout(10000) });
    if (r.ok) {
      const json = await r.json();
      tracksCache = { at: Date.now(), tracks: Array.isArray(json.tracks) ? json.tracks : [] };
    }
  } catch (e) {
    // Bỏ qua nếu không tải được tracks.json
  }
  return tracksCache.tracks;
}

module.exports = { assetProxy, anonymizeText, remoteTracks, buildRemoteUrls };

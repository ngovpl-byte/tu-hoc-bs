'use strict';

const { Readable } = require('stream');

function assetProxy(prefix) {
  const base = (process.env.ASSETS_BASE || '').trim().replace(/\/+$/, '');
  return async function proxy(req, res, next) {
    if (!base) return next();
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const rel = req.path || '';
    if (rel.includes('..')) return next();
    const tail = rel.endsWith('/') ? rel + 'index.html' : rel;
    const qsIdx = req.originalUrl.indexOf('?');
    const qs = qsIdx >= 0 ? req.originalUrl.slice(qsIdx) : '';
    const url = base + prefix + tail + qs;

    const headers = {};
    if (req.headers.range) headers.range = req.headers.range;

    try {
      const r = await fetch(url, { method: req.method, headers, signal: AbortSignal.timeout(30000) });
      if (r.status === 404 || r.status >= 500) return next();
      res.status(r.status);
      for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'etag']) {
        const v = r.headers.get(h);
        if (v) res.setHeader(h, v);
      }
      const isHtml = (r.headers.get('content-type') || '').includes('text/html');
      res.setHeader('Cache-Control', isHtml ? 'no-cache' : 'public, max-age=604800');
      if (req.method === 'HEAD' || !r.body) return res.end();
      Readable.fromWeb(r.body).on('error', () => res.destroy()).pipe(res);
    } catch (e) {
      next();
    }
  };
}

module.exports = { assetProxy };

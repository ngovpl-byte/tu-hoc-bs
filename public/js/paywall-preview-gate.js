(function () {
  var cfg = window.__THBS_PREVIEW__;
  if (!cfg || !cfg.slug) return;

  var ratio = typeof cfg.ratio === 'number' ? cfg.ratio : 0.3;
  var percent = cfg.percent || 30;
  var pollTimer = null;

  // 1. Intercept fetch 402 responses (for chapter/case JSON apps)
  if (typeof window.fetch === 'function') {
    var origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      var target = input;
      if (cfg.forcePreview && typeof input === 'string' && !/[?&]preview=1(?:&|$)/.test(input)) {
        if (/(?:^|\/)(?:lessons|cases|data|text)\//i.test(input) || /\.(?:json|txt)(?:\?|$)/i.test(input)) {
          target = input + (input.indexOf('?') === -1 ? '?preview=1' : '&preview=1');
        }
      }
      return origFetch.call(null, target, init).then(function (res) {
        if (res && res.status === 402) {
          setTimeout(function () {
            openUnlockModal('Bạn đã học hết ' + percent + '% đầu miễn phí. Vui lòng mua mã mở khóa để xem tiếp.');
          }, 10);
        }
        return res;
      });
    };
  }

  // 2. Intercept embedded inline globals (e.g. 100-ca-lam-sang-da-lieu, chat-lam-day-filler)
  function gateArray(key, arr) {
    if (window.__THBS_SERVER_GATED__ || !Array.isArray(arr) || arr.__thbsGated) return arr;
    var limit = Math.max(1, Math.ceil(arr.length * ratio));
    if (key === 'BOOK_CHAPTERS') {
      var out = arr.map(function (ch, idx) {
        if (idx < limit) return ch;
        var t = String((ch && ch.title) || ('Chương ' + (idx + 1)));
        return Object.assign({}, ch, {
          __locked: true,
          title: t.indexOf('🔒') === 0 ? t : '🔒 ' + t,
          sections: [
            {
              id: 'locked-sec',
              code: '🔒',
              title: 'Nội dung trả phí (sau ' + percent + '% học thử)',
              blocks: [{
                type: 'callout',
                style: 'warning',
                title: '🔒 Đã hết ' + percent + '% học thử miễn phí',
                text: 'Vui lòng mở khóa để học tiếp 100% nội dung.'
              }]
            }
          ]
        });
      });
      out.__thbsGated = true;
      return out;
    }
    var sliced = arr.slice(0, limit);
    sliced.__thbsGated = true;
    return sliced;
  }

  ['CASE_QUIZ_DATA', 'BOOK_CHAPTERS', 'SLIDES_DATA', 'MCQ_DATA', 'IMAGE_QUIZ_DATA', 'ESSAY_DATA', 'GLOSSARY_DATA', 'CLINICAL_SIM_DATA', 'SIM_CASES', 'CASES_DATA', 'FLASHCARDS_DATA', 'ROLEPLAY_DATA', 'PHRASEBANK_DATA'].forEach(function (key) {
    if (key in window) return;
    var internalVal;
    try {
      Object.defineProperty(window, key, {
        configurable: true,
        enumerable: true,
        get: function () { return internalVal; },
        set: function (v) { internalVal = gateArray(key, v); }
      });
    } catch (e) {}
  });

  // 3. Styles + Top Preview Bar + Unlock Modal
  function injectUi() {
    if (document.getElementById('thbs-preview-style')) return;
    var style = document.createElement('style');
    style.id = 'thbs-preview-style';
    style.textContent = [
      '#thbs-preview-bar{position:sticky;top:0;z-index:99990;background:linear-gradient(90deg,#0f2942,#0d7377);color:#fff;padding:8px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;font-family:system-ui,-apple-system,sans-serif;font-size:13px;box-shadow:0 2px 10px rgba(0,0,0,0.18);}',
      '#thbs-preview-bar .thbs-pb-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}',
      '#thbs-preview-bar button,#thbs-preview-bar a{border:none;border-radius:6px;padding:6px 11px;font-size:12px;font-weight:700;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:4px;}',
      '#thbs-preview-bar .thbs-btn-qr{background:#fbbf24;color:#0f172a;}',
      '#thbs-preview-bar .thbs-btn-tg{background:#0088cc;color:#fff;}',
      '#thbs-preview-bar .thbs-btn-key{background:rgba(255,255,255,0.18);color:#fff;border:1px solid rgba(255,255,255,0.35);}',
      '[data-thbs-locked="1"]{opacity:0.62 !important;position:relative !important;}',
      '#thbs-unlock-backdrop{position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.72);display:none;align-items:center;justify-content:center;padding:16px;font-family:system-ui,-apple-system,sans-serif;}',
      '#thbs-unlock-modal{background:#fff;color:#0f2942;border-radius:12px;max-width:560px;width:100%;max-height:92vh;overflow-y:auto;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,0.35);position:relative;}',
      '#thbs-unlock-modal h3{margin:0 0 6px;font-size:18px;color:#0f2942;}',
      '#thbs-unlock-close{position:absolute;top:12px;right:14px;background:#e2e8f0;color:#334155;border:none;border-radius:50%;width:30px;height:30px;font-size:16px;cursor:pointer;font-weight:700;}',
      '.thbs-tabs{display:flex;gap:6px;margin:14px 0;border-bottom:1px solid #e2e8f0;padding-bottom:8px;flex-wrap:wrap;}',
      '.thbs-tab{background:#f1f5f9;color:#334155;border:none;border-radius:6px;padding:7px 12px;font-size:13px;font-weight:700;cursor:pointer;}',
      '.thbs-tab.active{background:#0d7377;color:#fff;}',
      '.thbs-plan-row{display:flex;gap:8px;margin:10px 0 12px;flex-wrap:wrap;}',
      '.thbs-plan-btn{flex:1;min-width:170px;padding:10px;border:2px solid #cbd5e1;border-radius:8px;background:#f8fafc;cursor:pointer;text-align:left;font-size:13px;}',
      '.thbs-plan-btn.active{border-color:#0d7377;background:#ecfdf5;}',
      '.thbs-primary-btn{width:100%;padding:10px 14px;background:#0d7377;color:#fff;border:none;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;}',
      '.thbs-input{width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #cbd5e1;border-radius:6px;font-size:14px;margin-bottom:10px;}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);

    var bar = document.createElement('div');
    bar.id = 'thbs-preview-bar';
    var tgBtn = cfg.telegramBotUsername
      ? '<a class="thbs-btn-tg" href="https://t.me/' + encodeURIComponent(cfg.telegramBotUsername) + '?start=buy_' + encodeURIComponent(cfg.slug) + '" target="_blank" rel="noopener">🤖 Bot Telegram</a>'
      : '';
    bar.innerHTML =
      '<div><strong>🔓 Học thử ' + percent + '% đầu miễn phí</strong> · Mở khóa 100% chỉ <strong>' + cfg.priceFormatted + '</strong></div>' +
      '<div class="thbs-pb-actions">' +
      '  <button type="button" class="thbs-btn-qr" id="thbsBarQr">💳 Mua mã VietQR</button>' +
      tgBtn +
      '  <button type="button" class="thbs-btn-key" id="thbsBarKey">🔑 Nhập mã</button>' +
      '</div>';
    if (document.body) {
      document.body.insertBefore(bar, document.body.firstChild);
    }

    var backdrop = document.createElement('div');
    backdrop.id = 'thbs-unlock-backdrop';
    var botDeepApp = cfg.telegramBotUsername
      ? 'https://t.me/' + encodeURIComponent(cfg.telegramBotUsername) + '?start=buy_' + encodeURIComponent(cfg.slug)
      : '';
    var botDeepAll = cfg.telegramBotUsername
      ? 'https://t.me/' + encodeURIComponent(cfg.telegramBotUsername) + '?start=buy_all'
      : '';
    var appCountLabel = cfg.totalAppsCount ? (cfg.totalAppsCount + ' App') : 'tất cả App';
    var tgPaneHtml = cfg.telegramBotUsername
      ? '<p style="font-size:13px;color:#334155;margin:0 0 12px;">Mua mã trực tiếp qua Bot Telegram tự động — nhận mã mở khóa ngay sau khi thanh toán:</p>' +
        '<a href="' + botDeepApp + '" target="_blank" rel="noopener" class="thbs-primary-btn" style="display:block;text-align:center;text-decoration:none;background:#0088cc;margin-bottom:8px;">🤖 Mua App này qua Bot (' + cfg.priceFormatted + ') ↗</a>' +
        '<a href="' + botDeepAll + '" target="_blank" rel="noopener" class="thbs-primary-btn" style="display:block;text-align:center;text-decoration:none;background:#0f4c81;">💎 Mua Combo ' + appCountLabel + ' qua Bot (' + cfg.comboPriceFormatted + ') ↗</a>'
      : '<p style="font-size:13px;color:#475569;">Bot Telegram chưa được kích hoạt bởi quản trị viên. Vui lòng dùng tab <b>VietQR</b> hoặc vào trang <a href="/mua-sach-dich" target="_blank">Mua sách dịch</a>.</p>';

    backdrop.innerHTML =
      '<div id="thbs-unlock-modal">' +
      '  <button type="button" id="thbs-unlock-close" aria-label="Đóng">×</button>' +
      '  <h3>🔒 Mở khóa 100% nội dung</h3>' +
      '  <div id="thbs-unlock-reason" style="font-size:13px;color:#475569;">Bạn đang ở chế độ học thử ' + percent + '% đầu miễn phí. Mua mã để học toàn bộ chương, MCQ, Spot Test, Slide và Tự luận.</div>' +
      '  <div class="thbs-tabs">' +
      '    <button type="button" class="thbs-tab active" data-tab="qr">💳 Thanh toán VietQR</button>' +
      '    <button type="button" class="thbs-tab" data-tab="tg">🤖 Bot Telegram</button>' +
      '    <button type="button" class="thbs-tab" data-tab="key">🔑 Nhập mã mở khóa</button>' +
      '  </div>' +
      '  <div id="thbs-pane-qr">' +
      '    <div class="thbs-plan-row">' +
      '      <button type="button" class="thbs-plan-btn active" data-plan="single"><strong>App này</strong><br><span style="color:#0d7377;font-weight:700;">' + cfg.priceFormatted + '</span></button>' +
      '      <button type="button" class="thbs-plan-btn" data-plan="combo"><strong>💎 Combo Toàn bộ ' + appCountLabel + '</strong><br><span style="color:#6d28d9;font-weight:700;">' + cfg.comboPriceFormatted + '</span></button>' +
      '    </div>' +
      '    <div style="background:#ecfdf5;border:1px solid #86efac;color:#166534;font-size:12px;padding:8px 10px;border-radius:6px;margin-bottom:10px;">🎁 <strong>Mua App Tặng Sách Dịch:</strong> Nhập Email để nhận thư cảm ơn, mã mở khóa &amp; link tải Sách dịch Google Drive ngay sau khi chuyển khoản!</div>' +
      '    <input type="email" id="thbsModalContact" class="thbs-input" placeholder="Email nhận mã & link tải sách dịch Google Drive">' +
      '    <button type="button" id="thbsModalCreateQr" class="thbs-primary-btn">Tạo mã QR thanh toán</button>' +
      '    <div id="thbsModalQrResult" style="display:none;margin-top:12px;text-align:center;">' +
      '      <img id="thbsModalQrImg" src="" alt="VietQR" style="max-width:210px;border-radius:8px;border:1px solid #cbd5e1;margin:0 auto 8px;display:block;">' +
      '      <div id="thbsModalQrInfo" style="font-size:13px;text-align:left;background:#f8fafc;padding:10px;border-radius:6px;border:1px solid #e2e8f0;"></div>' +
      '      <div id="thbsModalQrStatus" style="margin-top:8px;font-size:13px;font-weight:700;color:#0f4c81;">⏳ Đang chờ xác nhận chuyển khoản...</div>' +
      '    </div>' +
      '  </div>' +
      '  <div id="thbs-pane-tg" style="display:none;">' + tgPaneHtml + '</div>' +
      '  <div id="thbs-pane-key" style="display:none;">' +
      '    <input type="text" id="thbsModalKeyInput" class="thbs-input" placeholder="Nhập mã mở khóa (VD: THAB12CD)" style="text-transform:uppercase;">' +
      '    <button type="button" id="thbsModalRedeemBtn" class="thbs-primary-btn" style="background:#0f4c81;">Mở khóa ngay</button>' +
      '    <div id="thbsModalRedeemMsg" style="margin-top:8px;font-size:13px;color:#dc2626;"></div>' +
      '  </div>' +
      '</div>';

    document.body.appendChild(backdrop);

    var selectedPlan = 'single';
    backdrop.querySelectorAll('.thbs-plan-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        selectedPlan = b.getAttribute('data-plan');
        backdrop.querySelectorAll('.thbs-plan-btn').forEach(function (x) {
          x.classList.toggle('active', x === b);
        });
      });
    });

    function switchTab(tabName) {
      backdrop.querySelectorAll('.thbs-tab').forEach(function (t) {
        t.classList.toggle('active', t.getAttribute('data-tab') === tabName);
      });
      ['qr', 'tg', 'key'].forEach(function (p) {
        var el = document.getElementById('thbs-pane-' + p);
        if (el) el.style.display = (p === tabName) ? 'block' : 'none';
      });
    }

    backdrop.querySelectorAll('.thbs-tab').forEach(function (t) {
      t.addEventListener('click', function () { switchTab(t.getAttribute('data-tab')); });
    });

    document.getElementById('thbs-unlock-close').addEventListener('click', function () {
      backdrop.style.display = 'none';
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    });
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) {
        backdrop.style.display = 'none';
        if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      }
    });

    document.getElementById('thbsBarQr').addEventListener('click', function () { openUnlockModal(null, 'qr'); });
    document.getElementById('thbsBarKey').addEventListener('click', function () { openUnlockModal(null, 'key'); });

    document.getElementById('thbsModalCreateQr').addEventListener('click', async function () {
      var btn = this;
      btn.disabled = true;
      btn.textContent = 'Đang tạo mã QR...';
      try {
        var targetSlug = selectedPlan === 'combo' ? '*' : cfg.slug;
        var res = await fetch('/api/paywall/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            app_slug: targetSlug,
            customer_contact: document.getElementById('thbsModalContact').value.trim()
          })
        });
        var data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Không tạo được đơn');
        var qrResult = document.getElementById('thbsModalQrResult');
        var qrImg = document.getElementById('thbsModalQrImg');
        var qrInfo = document.getElementById('thbsModalQrInfo');
        var qrStatus = document.getElementById('thbsModalQrStatus');
        qrResult.style.display = 'block';
        if (data.qrUrl) {
          qrImg.src = data.qrUrl;
          qrImg.style.display = 'block';
        } else {
          qrImg.style.display = 'none';
        }
        qrInfo.innerHTML =
          '<div><strong>Gói:</strong> ' + data.appTitle + '</div>' +
          '<div><strong>Số tiền:</strong> ' + data.amountFormatted + '</div>' +
          '<div><strong>Nội dung CK / Mã đơn:</strong> <code>' + data.orderCode + '</code></div>' +
          (data.bankInfo && data.bankInfo.accountNo
            ? '<div><strong>Tài khoản:</strong> ' + data.bankInfo.bankCode + ' - ' + data.bankInfo.accountNo + ' (' + (data.bankInfo.accountName || '') + ')</div>'
            : '<div style="color:#b45309;">Quản trị viên chưa cấu hình tài khoản ngân hàng; hãy dùng mã đơn trên để duyệt.</div>');

        if (pollTimer) clearInterval(pollTimer);
        pollTimer = setInterval(async function () {
          try {
            var pr = await fetch('/api/paywall/orders/' + encodeURIComponent(data.orderCode));
            var pj = await pr.json();
            if (pj.unlocked) {
              clearInterval(pollTimer);
              qrStatus.innerHTML = '✅ Đã mở khóa! Đang tải lại 100% nội dung...' +
                (pj.driveUrl ? '<br><a href="' + pj.driveUrl + '" target="_blank" rel="noopener" style="display:inline-block;margin-top:6px;padding:6px 12px;background:#16a34a;color:#fff;border-radius:6px;text-decoration:none;">🎁 Tải Sách dịch tặng kèm (Google Drive) ↗</a>' : '');
              qrStatus.style.color = '#16a34a';
              if (window.parent && window.parent !== window) {
                window.parent.postMessage({ type: 'THBS_UNLOCKED' }, '*');
              }
              setTimeout(function () { window.location.reload(); }, pj.driveUrl ? 1800 : 300);
            }
          } catch (e) {}
        }, 4000);
      } catch (err) {
        alert(err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Tạo mã QR thanh toán';
      }
    });

    document.getElementById('thbsModalRedeemBtn').addEventListener('click', async function () {
      var key = document.getElementById('thbsModalKeyInput').value.trim();
      var msgEl = document.getElementById('thbsModalRedeemMsg');
      msgEl.textContent = '';
      try {
        var res = await fetch('/api/paywall/redeem', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ unlock_key: key })
        });
        var data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Mã không hợp lệ');
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: 'THBS_UNLOCKED' }, '*');
        }
        window.location.reload();
      } catch (err) {
        msgEl.textContent = err.message;
      }
    });

    window.__thbsSwitchUnlockTab = switchTab;
  }

  function openUnlockModal(reason, tab) {
    injectUi();
    var backdrop = document.getElementById('thbs-unlock-backdrop');
    var reasonEl = document.getElementById('thbs-unlock-reason');
    if (reason && reasonEl) reasonEl.textContent = reason;
    if (tab && typeof window.__thbsSwitchUnlockTab === 'function') {
      window.__thbsSwitchUnlockTab(tab);
    }
    if (backdrop) backdrop.style.display = 'flex';
  }
  window.__thbsOpenUnlockModal = openUnlockModal;

  // 4. Mark DOM items beyond 30% in custom/single-file apps
  function markContainerItems(items) {
    if (!items || items.length < 4) return;
    var limit = Math.max(1, Math.ceil(items.length * ratio));
    for (var i = limit; i < items.length; i++) {
      var el = items[i];
      if (!el || el.getAttribute('data-thbs-locked') === '1') continue;
      el.setAttribute('data-thbs-locked', '1');
      if (el.textContent && el.textContent.indexOf('🔒') === -1) {
        var badge = document.createElement('span');
        badge.textContent = ' 🔒';
        badge.style.fontSize = '0.85em';
        el.appendChild(badge);
      }
    }
  }

  function enforceDomLocks() {
    var toc = document.getElementById('toclist');
    if (toc) markContainerItems(toc.querySelectorAll('a, button, li, .ch, .lesson-item, [data-ch], [onclick]'));

    var caseList = document.getElementById('case-list');
    if (caseList) markContainerItems(caseList.children);

    var nav = document.getElementById('nav');
    if (nav) markContainerItems(nav.querySelectorAll('.nav-item'));

    if (cfg.slug === 'cap-cuu-115' || cfg.slug === 'gia-lap-lam-sang') {
      var appEl = document.getElementById('app');
      if (appEl) {
        var caseCards = appEl.querySelectorAll('.case-card, [data-case-id], button[onclick*="startCase"]');
        if (caseCards.length >= 4) markContainerItems(caseCards);
      }
    }

    if (cfg.slug === 'sti-clinic-pro') {
      var rootEl = document.getElementById('root');
      if (rootEl) {
        var btns = rootEl.querySelectorAll('button, [role="button"]');
        var caseBtns = Array.prototype.filter.call(btns, function (b) {
          return /Ca\s*#?\d+|Case\s*#?\d+/i.test(b.textContent || '');
        });
        if (caseBtns.length >= 4) markContainerItems(caseBtns);
      }
    }
  }

  document.addEventListener('click', function (e) {
    var lockedEl = e.target && e.target.closest ? e.target.closest('[data-thbs-locked="1"], .thbs-open-unlock-btn') : null;
    if (lockedEl) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openUnlockModal('Mục này thuộc phần trả phí sau ' + percent + '% học thử miễn phí.');
      return;
    }
    var itemEl = e.target && e.target.closest ? e.target.closest('button, li, a, .ch-item, .chapter-item, .nav-item') : null;
    if (itemEl && !itemEl.closest('#thbs-preview-bar, #thbs-unlock-backdrop') && (itemEl.textContent || '').indexOf('🔒') !== -1) {
      setTimeout(function () {
        openUnlockModal('Chương này thuộc phần trả phí sau ' + percent + '% học thử miễn phí. Mua mã để mở khóa toàn bộ 100%.');
      }, 60);
    }
  }, true);

  document.addEventListener('DOMContentLoaded', function () {
    injectUi();
    enforceDomLocks();
    var obsTimer = null;
    var observer = new MutationObserver(function () {
      if (obsTimer) return;
      obsTimer = setTimeout(function () {
        obsTimer = null;
        enforceDomLocks();
      }, 250);
    });
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  });
})();

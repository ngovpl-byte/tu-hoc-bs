(function () {
  var cfg = window.__THBS_PREVIEW__;
  if (!cfg || !cfg.slug) return;

  var ratio = typeof cfg.ratio === 'number' ? cfg.ratio : 0.3;
  var percent = cfg.percent || 30;
  var pollTimer = null;
  var requestMounted = false;
  var modalEverOpened = false;
  var lastInteraction = 0;
  var sentEvents = {};

  function trackEvent(eventType) {
    if (!eventType || sentEvents[eventType]) return;
    sentEvents[eventType] = true;
    var payload = JSON.stringify({ app_slug: cfg.slug, event_type: eventType });
    try {
      if (navigator && typeof navigator.sendBeacon === 'function') {
        navigator.sendBeacon('/api/paywall/event', new Blob([payload], { type: 'application/json' }));
        return;
      }
    } catch (e) {}
    try {
      if (typeof window.fetch === 'function') {
        window.fetch('/api/paywall/event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true
        }).catch(function () {});
      }
    } catch (e) {}
  }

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
            openUnlockModal('Bạn đã học hết ' + percent + '% phần miễn phí. Hãy mua hoặc xin mở khóa để xem tiếp.');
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
                text: 'Hãy mua hoặc xin mở khóa để học tiếp 100% nội dung.'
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

  // 3. Styles + Unlock Modal (chỉ hiện khi người học chạm tới phần bị khóa sau 30%)
  function injectUi() {
    if (document.getElementById('thbs-preview-style')) return;
    var style = document.createElement('style');
    style.id = 'thbs-preview-style';
    style.textContent = [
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

    var backdrop = document.createElement('div');
    backdrop.id = 'thbs-unlock-backdrop';
    var botDeepApp = cfg.telegramBotUsername
      ? 'https://t.me/' + encodeURIComponent(cfg.telegramBotUsername) + '?start=buy_' + encodeURIComponent(cfg.slug)
      : '';
    var botDeepAll = cfg.telegramBotUsername
      ? 'https://t.me/' + encodeURIComponent(cfg.telegramBotUsername) + '?start=buy_all'
      : '';
    var appCountLabel = cfg.totalAppsCount ? (cfg.totalAppsCount + ' App') : 'tất cả App';
    var botHtml = (cfg.telegramBotUsername && !cfg.member)
      ? '<div style="margin-top:14px;padding-top:12px;border-top:1px dashed #cbd5e1;">' +
        '<p style="font-size:13px;color:#334155;margin:0 0 8px;">Hoặc mua mã qua Bot Telegram — nhận mã ngay sau khi thanh toán:</p>' +
        '<a href="' + botDeepApp + '" target="_blank" rel="noopener" class="thbs-primary-btn" style="display:block;text-align:center;text-decoration:none;background:#0088cc;margin-bottom:8px;box-sizing:border-box;">🤖 Mua App này qua Bot (' + cfg.priceFormatted + ') ↗</a>' +
        '<a href="' + botDeepAll + '" target="_blank" rel="noopener" class="thbs-primary-btn" style="display:block;text-align:center;text-decoration:none;background:#0f4c81;box-sizing:border-box;">💎 Mua Combo ' + appCountLabel + ' qua Bot (' + cfg.comboPriceFormatted + ') ↗</a>' +
        '</div>'
      : '';

    var discountPct = cfg.memberDiscountPercent || 0;
    var nextUrl = encodeURIComponent(cfg.unlockPageUrl || ('/hoc/' + encodeURIComponent(cfg.slug)));
    var memberNote = '';
    if (cfg.member && cfg.member.membershipActive && cfg.member.membershipGiftEligible && cfg.member.membershipGiftRemaining > 0) {
      memberNote += '<div style="background:#fffbeb;border:1px solid #f59e0b;color:#92400e;font-size:13px;padding:10px 12px;border-radius:8px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
        '<span>👑 <strong>Thành viên VIP:</strong> Còn <strong>' + cfg.member.membershipGiftRemaining + '/' + cfg.member.membershipGiftLimit + '</strong> sách 10k tặng tháng này.</span>' +
        '<button type="button" id="thbsModalVipClaim" style="background:#d97706;color:#fff;border:0;border-radius:6px;padding:6px 11px;font-weight:700;cursor:pointer;">🎁 Nhận miễn phí ngay</button>' +
      '</div>';
    }
    if (discountPct > 0 && cfg.member) {
      memberNote += '<div style="background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-size:12.5px;padding:8px 10px;border-radius:6px;margin-bottom:10px;">🎯 Ưu đãi thành viên <strong>' + cfg.member.username + '</strong>: đã giảm <strong>' + discountPct + '%</strong> (giá gốc ' + cfg.listPriceFormatted + ').</div>';
    } else if (discountPct > 0) {
      memberNote += '<div style="background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-size:12.5px;padding:8px 10px;border-radius:6px;margin-bottom:10px;">🎯 Thành viên đã đăng ký được <strong>giảm ' + discountPct + '%</strong> hoặc <a href="/thanh-vien" target="_top"><strong>nhận 1 sách 10k tặng/tháng</strong></a>. <a href="/auth/dang-ky?next=' + nextUrl + '" target="_top">Đăng ký</a> · <a href="/auth/dang-nhap?next=' + nextUrl + '" target="_top">Đăng nhập</a></div>';
    }

    backdrop.innerHTML =
      '<div id="thbs-unlock-modal">' +
      '  <button type="button" id="thbs-unlock-close" aria-label="Đóng">×</button>' +
      '  <h3>🔒 Bạn đã học hết ' + percent + '% phần miễn phí</h3>' +
      '  <div id="thbs-unlock-reason" style="font-size:13px;color:#475569;">Để học tiếp toàn bộ chương, MCQ, Spot Test, Slide và Tự luận, bạn có thể mua mã mở khóa hoặc xin quản trị viên duyệt mở khóa.</div>' +
      '  <div class="thbs-tabs">' +
      '    <button type="button" class="thbs-tab active" data-tab="buy">💳 Mua mã mở khóa</button>' +
      '    <button type="button" class="thbs-tab" data-tab="req">🙋 Xin mở khóa</button>' +
      '    <button type="button" class="thbs-tab" data-tab="key">🔑 Nhập mã</button>' +
      '  </div>' +
      '  <div id="thbs-pane-buy">' +
      memberNote +
      '    <div class="thbs-plan-row">' +
      '      <button type="button" class="thbs-plan-btn active" data-plan="single"><strong>App này</strong><br><span style="color:#0d7377;font-weight:700;">' + cfg.priceFormatted + '</span></button>' +
      '      <button type="button" class="thbs-plan-btn" data-plan="combo"><strong>💎 Combo Toàn bộ ' + appCountLabel + '</strong><br><span style="color:#6d28d9;font-weight:700;">' + cfg.comboPriceFormatted + '</span></button>' +
      '    </div>' +
      '    <div style="background:#ecfdf5;border:1px solid #86efac;color:#166534;font-size:12px;padding:8px 10px;border-radius:6px;margin-bottom:10px;">🎁 <strong>Mua App Tặng Sách Dịch:</strong> Nhập Email để nhận thư cảm ơn, mã mở khóa &amp; link tải Sách dịch Google Drive ngay sau khi chuyển khoản!</div>' +
      '    <input type="email" id="thbsModalContact" class="thbs-input" placeholder="Email nhận mã &amp; link tải sách dịch Google Drive">' +
      '    <button type="button" id="thbsModalCreateQr" class="thbs-primary-btn">Tạo mã QR thanh toán</button>' +
      '    <div id="thbsModalQrResult" style="display:none;margin-top:12px;text-align:center;">' +
      '      <img id="thbsModalQrImg" src="" alt="VietQR" style="max-width:210px;border-radius:8px;border:1px solid #cbd5e1;margin:0 auto 8px;display:block;">' +
      '      <div id="thbsModalQrInfo" style="font-size:13px;text-align:left;background:#f8fafc;padding:10px;border-radius:6px;border:1px solid #e2e8f0;"></div>' +
      '      <div id="thbsModalQrStatus" style="margin-top:8px;font-size:13px;font-weight:700;color:#0f4c81;">⏳ Đang chờ xác nhận chuyển khoản...</div>' +
      '    </div>' +
      botHtml +
      '  </div>' +
      '  <div id="thbs-pane-req" style="display:none;"></div>' +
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
      trackEvent('tab_' + tabName);
      backdrop.querySelectorAll('.thbs-tab').forEach(function (t) {
        t.classList.toggle('active', t.getAttribute('data-tab') === tabName);
      });
      ['buy', 'req', 'key'].forEach(function (p) {
        var el = document.getElementById('thbs-pane-' + p);
        if (el) el.style.display = (p === tabName) ? 'block' : 'none';
      });
      if (tabName === 'req' && !requestMounted && window.THBSUnlockRequest) {
        requestMounted = true;
        window.THBSUnlockRequest.mount(document.getElementById('thbs-pane-req'), {
          slug: cfg.slug,
          title: cfg.title,
          member: cfg.member || null,
          telegramUrl: cfg.telegramUrl || '',
          nextUrl: cfg.unlockPageUrl || ('/hoc/' + encodeURIComponent(cfg.slug))
        });
      }
    }

    backdrop.querySelectorAll('.thbs-tab').forEach(function (t) {
      t.addEventListener('click', function () { switchTab(t.getAttribute('data-tab')); });
    });

    function closeModal() {
      backdrop.style.display = 'none';
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    }
    document.getElementById('thbs-unlock-close').addEventListener('click', closeModal);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeModal();
    });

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
        trackEvent('qr_created');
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
          '<div><strong>Số tiền:</strong> ' + data.amountFormatted + (data.discountPercent ? ' <span style="color:#166534;">(giảm ' + data.discountPercent + '% thành viên, gốc ' + data.originalAmountFormatted + ')</span>' : '') + '</div>' +
          '<div><strong>Nội dung CK / Mã đơn:</strong> <code>' + data.orderCode + '</code></div>' +
          (data.bankInfo && data.bankInfo.accountNo
            ? '<div><strong>Tài khoản:</strong> ' + data.bankInfo.bankCode + ' - ' + data.bankInfo.accountNo + ' (' + (data.bankInfo.accountName || '') + ')</div>'
            : '<div style="color:#b45309;">Quản trị viên chưa cấu hình tài khoản ngân hàng; hãy dùng mã đơn trên để duyệt.</div>') +
          (data.botPayUrl ? '<div style="margin-top:6px;"><a href="' + data.botPayUrl + '" target="_blank" rel="noopener">🤖 Thanh toán &amp; nhận mã qua Bot Telegram ↗</a></div>' : '');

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

    var modalVipBtn = document.getElementById('thbsModalVipClaim');
    if (modalVipBtn) {
      modalVipBtn.addEventListener('click', function () {
        if (!window.confirm('Dùng 1 suất sách tặng Thành viên tháng này để mở khóa vĩnh viễn học liệu này?')) return;
        modalVipBtn.disabled = true;
        fetch('/api/member/claim-monthly-book', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ app_slug: cfg.slug })
        })
          .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, body: j }; }); })
          .then(function (res) {
            if (!res.ok) throw new Error((res.body && res.body.error) || 'Không nhận được sách.');
            if (window.parent && window.parent !== window) {
              window.parent.postMessage({ type: 'THBS_UNLOCKED' }, '*');
            }
            window.location.reload();
          })
          .catch(function (err) {
            alert(err.message || 'Lỗi nhận sách');
            modalVipBtn.disabled = false;
          });
      });
    }

    window.__thbsSwitchUnlockTab = switchTab;
  }

  function openUnlockModal(reason, tab) {
    modalEverOpened = true;
    trackEvent('lock_hit');
    injectUi();
    var backdrop = document.getElementById('thbs-unlock-backdrop');
    var reasonEl = document.getElementById('thbs-unlock-reason');
    if (reason && reasonEl) reasonEl.textContent = reason;
    if (typeof window.__thbsSwitchUnlockTab === 'function') {
      window.__thbsSwitchUnlockTab(tab || 'buy');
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

  // Khi người học TỰ chuyển tới nội dung đã bị khóa (slide/chương/ca cuối...), tự hiện phương án mua / xin.
  var LOCK_MARKERS = ['% học thử miễn phí', 'Nội dung trả phí', 'thuộc phần trả phí', 'Cần mở khóa'];
  var scanTimer = null;
  function scanForLockedView() {
    if (modalEverOpened || !document.body) return;
    if (Date.now() - lastInteraction > 2500) return;
    var txt = document.body.textContent || '';
    for (var i = 0; i < LOCK_MARKERS.length; i++) {
      if (txt.indexOf(LOCK_MARKERS[i]) !== -1) {
        openUnlockModal('Bạn đã đọc tới phần nội dung khóa sau ' + percent + '% miễn phí.');
        return;
      }
    }
  }
  function scheduleScan() {
    if (modalEverOpened || scanTimer) return;
    scanTimer = setTimeout(function () {
      scanTimer = null;
      scanForLockedView();
    }, 350);
  }

  ['click', 'keydown', 'touchstart'].forEach(function (evt) {
    document.addEventListener(evt, function () {
      lastInteraction = Date.now();
      scheduleScan();
    }, true);
  });

  document.addEventListener('click', function (e) {
    var lockedEl = e.target && e.target.closest ? e.target.closest('[data-thbs-locked="1"], .thbs-open-unlock-btn') : null;
    if (lockedEl) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openUnlockModal('Mục này thuộc phần khóa sau ' + percent + '% miễn phí.');
      return;
    }
    var itemEl = e.target && e.target.closest ? e.target.closest('button, li, a, .ch-item, .chapter-item, .nav-item') : null;
    if (itemEl && !itemEl.closest('#thbs-unlock-backdrop') && (itemEl.textContent || '').indexOf('🔒') !== -1) {
      setTimeout(function () {
        openUnlockModal('Chương này thuộc phần khóa sau ' + percent + '% miễn phí. Hãy mua hoặc xin mở khóa để học toàn bộ 100%.');
      }, 60);
    }
  }, true);

  document.addEventListener('DOMContentLoaded', function () {
    enforceDomLocks();
    var obsTimer = null;
    var observer = new MutationObserver(function () {
      scheduleScan();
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

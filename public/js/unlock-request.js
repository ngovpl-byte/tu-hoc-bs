(function () {
  'use strict';

  var STYLE_ID = 'thbs-ur-style';

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = [
      '.thbs-ur{font-family:system-ui,-apple-system,sans-serif;font-size:14px;color:#0f2942;line-height:1.5;}',
      '.thbs-ur p{margin:0 0 10px;}',
      '.thbs-ur textarea{width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #cbd5e1;border-radius:6px;font-size:14px;margin-bottom:10px;font-family:inherit;resize:vertical;min-height:60px;}',
      '.thbs-ur .thbs-ur-btn{display:block;width:100%;box-sizing:border-box;text-align:center;text-decoration:none;padding:10px 14px;border:0;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;color:#fff;background:#0d7377;margin-bottom:8px;}',
      '.thbs-ur .thbs-ur-btn.alt{background:#0f4c81;}',
      '.thbs-ur .thbs-ur-btn.tg{background:#0088cc;}',
      '.thbs-ur .thbs-ur-btn.ghost{background:#e2e8f0;color:#334155;}',
      '.thbs-ur .thbs-ur-btn[disabled]{opacity:.6;cursor:default;}',
      '.thbs-ur .thbs-ur-box{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;margin-bottom:10px;}',
      '.thbs-ur .thbs-ur-ok{background:#ecfdf5;border-color:#86efac;color:#166534;}',
      '.thbs-ur .thbs-ur-warn{background:#fffbeb;border-color:#fcd34d;color:#92400e;}',
      '.thbs-ur .thbs-ur-err{color:#dc2626;font-size:13px;margin-top:6px;}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  function el(tag, props, children) {
    var n = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (k) {
        if (k === 'text') n.textContent = props[k];
        else if (k === 'class') n.className = props[k];
        else n.setAttribute(k, props[k]);
      });
    }
    (children || []).forEach(function (c) {
      if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return n;
  }

  function link(text, href, cls, target) {
    var a = el('a', { href: href, class: 'thbs-ur-btn ' + (cls || ''), text: text });
    if (target) a.setAttribute('target', target);
    if (target === '_blank') a.setAttribute('rel', 'noopener');
    return a;
  }

  function mount(container, opts) {
    injectStyle();
    opts = opts || {};
    var slug = opts.slug;
    var root = el('div', { class: 'thbs-ur' });
    container.innerHTML = '';
    container.appendChild(root);
    var pollTimer = null;

    function stopPoll() {
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    }

    function onApproved() {
      stopPoll();
      root.innerHTML = '';
      root.appendChild(el('div', { class: 'thbs-ur-box thbs-ur-ok', text: '✅ Yêu cầu đã được duyệt! Đang tải lại để mở toàn bộ nội dung...' }));
      if (typeof opts.onApproved === 'function') opts.onApproved();
      setTimeout(function () { window.location.reload(); }, 700);
    }

    function telegramButtons(botUrl) {
      var url = botUrl || opts.telegramUrl || '';
      if (!url) return null;
      return link(botUrl ? '💬 Nhắn Telegram để được báo kết quả' : '💬 Nhắn Telegram cho quản trị viên', url, 'tg', '_blank');
    }

    function renderLoggedOut() {
      root.innerHTML = '';
      var next = opts.nextUrl || ('/hoc/' + encodeURIComponent(slug));
      root.appendChild(el('div', { class: 'thbs-ur-box thbs-ur-warn' }, [
        el('strong', { text: 'Cần có tài khoản đã đăng ký. ' }),
        'Chỉ thành viên có tài khoản mới gửi được yêu cầu xin mở khóa. Quản trị viên sẽ xem và duyệt từng yêu cầu.'
      ]));
      root.appendChild(link('📝 Đăng ký tài khoản', '/auth/dang-ky?next=' + encodeURIComponent(next), '', '_top'));
      root.appendChild(link('🔐 Tôi đã có tài khoản — Đăng nhập', '/auth/dang-nhap?next=' + encodeURIComponent(next), 'alt', '_top'));
    }

    function renderPending(code, botUrl) {
      root.innerHTML = '';
      root.appendChild(el('div', { class: 'thbs-ur-box thbs-ur-warn' }, [
        el('strong', { text: '⏳ Đã gửi yêu cầu ' }),
        el('code', { text: code || '' }),
        '. Đang chờ quản trị viên duyệt — trang sẽ tự mở khóa khi được duyệt.'
      ]));
      var tg = telegramButtons(botUrl);
      if (tg) root.appendChild(tg);
      root.appendChild(el('p', { style: 'font-size:12px;color:#64748b;', text: 'Bạn có thể đóng cửa sổ này và quay lại sau; quyền mở khóa gắn với tài khoản của bạn.' }));
      stopPoll();
      pollTimer = setInterval(check, 6000);
    }

    function renderForm(rejected) {
      root.innerHTML = '';
      root.appendChild(el('p', {}, [
        'Xin chào ', el('strong', { text: (opts.member && (opts.member.display_name || opts.member.username)) || '' }),
        '. Gửi yêu cầu xin mở khóa ', el('strong', { text: opts.title || 'học liệu này' }),
        ' — cần quản trị viên duyệt.'
      ]));
      if (rejected) {
        root.appendChild(el('div', { class: 'thbs-ur-box thbs-ur-warn', text: 'Yêu cầu trước đó chưa được duyệt. Bạn có thể gửi lại kèm lời nhắn.' }));
      }
      var scopeOne = el('input', { type: 'radio', name: 'thbs-ur-scope', value: 'one', checked: 'checked' });
      var scopeAll = el('input', { type: 'radio', name: 'thbs-ur-scope', value: 'all' });
      var scopeBox = el('div', { class: 'thbs-ur-box' }, [
        el('label', { style: 'display:block;cursor:pointer;margin-bottom:4px;' }, [scopeOne, ' Chỉ học liệu này']),
        el('label', { style: 'display:block;cursor:pointer;' }, [scopeAll, ' 💎 Toàn bộ học liệu trên web (combo)'])
      ]);
      var note = el('textarea', { placeholder: 'Lời nhắn cho quản trị viên (lý do học, đơn vị công tác... — không bắt buộc)', maxlength: '300' });
      var btn = el('button', { type: 'button', class: 'thbs-ur-btn', text: '🙋 Gửi yêu cầu xin mở khóa' });
      var err = el('div', { class: 'thbs-ur-err' });
      btn.addEventListener('click', function () {
        btn.disabled = true;
        err.textContent = '';
        fetch('/api/paywall/requests', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ app_slug: scopeAll.checked ? '*' : slug, note: note.value.trim() })
        }).then(function (r) {
          return r.json().then(function (j) { return { ok: r.ok, body: j }; });
        }).then(function (res) {
          if (res.body && res.body.needLogin) { renderLoggedOut(); return; }
          if (res.body && res.body.alreadyUnlocked) { onApproved(); return; }
          if (!res.ok) throw new Error((res.body && res.body.error) || 'Không gửi được yêu cầu.');
          renderPending(res.body.requestCode, res.body.botUrl);
        }).catch(function (e) {
          err.textContent = e.message || 'Không gửi được yêu cầu.';
          btn.disabled = false;
        });
      });
      root.appendChild(scopeBox);
      root.appendChild(note);
      root.appendChild(btn);
      root.appendChild(err);
    }

    function check() {
      fetch('/api/paywall/requests?app_slug=' + encodeURIComponent(slug), { credentials: 'same-origin', cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j.loggedIn) { stopPoll(); renderLoggedOut(); return; }
          if (j.unlocked || j.status === 'approved') { onApproved(); return; }
          if (j.status === 'pending') {
            if (!pollTimer) renderPending(j.requestCode, j.botUrl);
            return;
          }
          if (j.status === 'rejected') {
            if (pollTimer) stopPoll();
            renderForm(true);
            return;
          }
          if (!root.querySelector('textarea')) renderForm(false);
        })
        .catch(function () {});
    }

    if (!opts.member) {
      renderLoggedOut();
    } else {
      root.appendChild(el('p', { text: 'Đang kiểm tra yêu cầu của bạn...' }));
      check();
    }

    return { stop: stopPoll };
  }

  window.THBSUnlockRequest = { mount: mount };
})();

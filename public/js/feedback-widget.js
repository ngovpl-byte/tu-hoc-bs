(function () {
  'use strict';

  var root = document.getElementById('thbsFeedbackRoot');
  if (!root || window.__THBS_FEEDBACK_MOUNTED__) return;
  window.__THBS_FEEDBACK_MOUNTED__ = true;

  var isStatic = root.getAttribute('data-static') === '1';
  var appSlug = root.getAttribute('data-app-slug') || '';
  var appTitle = root.getAttribute('data-app-title') || '';
  var memberName = root.getAttribute('data-member-name') || '';
  var telegramUrl = root.getAttribute('data-telegram-url') || '';
  var STORAGE_KEY = 'thbs_feedback_sender_v1';

  var savedSender = { name: '', contact: '' };
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        savedSender.name = String(parsed.name || '');
        savedSender.contact = String(parsed.contact || '');
      }
    }
  } catch (e) {}

  var TYPES = [
    {
      id: 'sai-sot',
      label: '🩺 Báo sai sót',
      placeholder: 'Mô tả sai sót bạn phát hiện (VD: Chương 2, câu MCQ số 4 đáp án đúng hoặc thuật ngữ cần chỉnh sửa)...'
    },
    {
      id: 'cai-thien',
      label: '💡 Cải thiện web',
      placeholder: 'Chia sẻ ý kiến đóng góp hoặc tính năng bạn mong muốn để cải thiện trải nghiệm tự học trên web...'
    },
    {
      id: 'giao-dien-loi',
      label: '⚙️ Lỗi kỹ thuật',
      placeholder: 'Mô tả lỗi hiển thị, âm thanh, hình ảnh hoặc thao tác chưa mượt trên thiết bị của bạn...'
    },
    {
      id: 'de-xuat-sach',
      label: '📚 Đề xuất sách',
      placeholder: 'Gợi ý tên giáo trình, sách chuyên khoa hoặc chủ đề lâm sàng bạn muốn bổ sung lên Tự học BS...'
    }
  ];

  var defaultType = appSlug ? 'sai-sot' : 'cai-thien';
  var selectedType = defaultType;
  var isOpen = false;

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var contextHtml = appTitle
    ? '<div class="thbs-fb-context"><span>📘 Đang xem:</span> <strong>' + esc(appTitle) + '</strong></div>'
    : '';

  var typeBtnsHtml = TYPES.map(function (t) {
    return '<button type="button" class="thbs-fb-chip' + (t.id === selectedType ? ' active' : '') + '" data-fb-type="' + t.id + '">' + t.label + '</button>';
  }).join('');

  root.innerHTML =
    '<button type="button" id="thbsFeedbackTrigger" class="thbs-fb-trigger" aria-expanded="false" aria-controls="thbsFeedbackPanel" title="Góp ý sai sót hoặc đóng góp cải thiện web cho Admin">' +
      '<span class="thbs-fb-trigger-icon" aria-hidden="true">' +
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>' +
        '</svg>' +
      '</span>' +
      '<span class="thbs-fb-trigger-text"><strong>Góp ý</strong><small>Báo lỗi</small></span>' +
    '</button>' +
    '<aside id="thbsFeedbackPanel" class="thbs-fb-panel" role="dialog" aria-label="Góp ý gửi cho Admin" hidden>' +
      '<div class="thbs-fb-head">' +
        '<div>' +
          '<h3>Góp ý &amp; Báo lỗi cho Admin</h3>' +
          '<p>Báo sai sót học liệu hoặc đóng góp ý kiến cải thiện web</p>' +
        '</div>' +
        '<button type="button" id="thbsFeedbackClose" class="thbs-fb-close" aria-label="Đóng khung góp ý">×</button>' +
      '</div>' +
      '<div class="thbs-fb-body" id="thbsFeedbackFormWrap">' +
        contextHtml +
        '<div class="thbs-fb-label">Chọn nội dung góp ý:</div>' +
        '<div class="thbs-fb-chips" role="group" aria-label="Phân loại góp ý">' + typeBtnsHtml + '</div>' +
        '<form id="thbsFeedbackForm" novalidate>' +
          '<input type="text" name="website_hp" id="thbsFbHp" tabindex="-1" autocomplete="off" class="thbs-fb-hp" aria-hidden="true">' +
          '<div class="thbs-fb-field">' +
            '<div class="thbs-fb-label-row">' +
              '<label for="thbsFbMessage">Nội dung góp ý <span style="color:#dc2626;">*</span></label>' +
              '<span id="thbsFbCount" class="thbs-fb-count">0/3000</span>' +
            '</div>' +
            '<textarea id="thbsFbMessage" rows="4" maxlength="3000" required></textarea>' +
          '</div>' +
          '<div class="thbs-fb-row2">' +
            '<div class="thbs-fb-field">' +
              '<label for="thbsFbName">Tên bạn đọc (tùy chọn)</label>' +
              '<input type="text" id="thbsFbName" maxlength="100" placeholder="VD: BS. Minh / SV Y4" value="' + esc(memberName || savedSender.name) + '">' +
            '</div>' +
            '<div class="thbs-fb-field">' +
              '<label for="thbsFbContact">Email / Telegram (tùy chọn)</label>' +
              '<input type="text" id="thbsFbContact" maxlength="150" placeholder="Để Admin phản hồi lại" value="' + esc(savedSender.contact) + '">' +
            '</div>' +
          '</div>' +
          '<div id="thbsFbError" class="thbs-fb-err" hidden></div>' +
          '<button type="submit" id="thbsFbSubmit" class="thbs-fb-submit">📩 Gửi góp ý cho Admin</button>' +
          (telegramUrl
            ? '<div class="thbs-fb-alt">Hoặc nhắn nhanh qua <a href="' + esc(telegramUrl) + '" target="_blank" rel="noopener">Telegram hỗ trợ ↗</a></div>'
            : '') +
        '</form>' +
      '</div>' +
      '<div class="thbs-fb-body thbs-fb-done" id="thbsFeedbackDoneWrap" hidden>' +
        '<div class="thbs-fb-done-icon">✅</div>' +
        '<h4>Đã gửi góp ý tới Admin!</h4>' +
        '<p id="thbsFbDoneMsg">Cảm ơn bạn đã dành thời gian báo sai sót / đóng góp ý kiến để Tự học BS ngày càng chuẩn xác và hữu ích hơn.</p>' +
        '<div class="thbs-fb-done-btns">' +
          '<button type="button" id="thbsFbAnother" class="thbs-fb-btn-sec">Gửi thêm góp ý khác</button>' +
          '<button type="button" id="thbsFbDoneClose" class="thbs-fb-submit" style="width:auto;padding:9px 18px;">Đóng</button>' +
        '</div>' +
      '</div>' +
    '</aside>';

  var triggerBtn = document.getElementById('thbsFeedbackTrigger');
  var panelEl = document.getElementById('thbsFeedbackPanel');
  var closeBtn = document.getElementById('thbsFeedbackClose');
  var formEl = document.getElementById('thbsFeedbackForm');
  var formWrap = document.getElementById('thbsFeedbackFormWrap');
  var doneWrap = document.getElementById('thbsFeedbackDoneWrap');
  var doneMsg = document.getElementById('thbsFbDoneMsg');
  var msgInput = document.getElementById('thbsFbMessage');
  var countEl = document.getElementById('thbsFbCount');
  var nameInput = document.getElementById('thbsFbName');
  var contactInput = document.getElementById('thbsFbContact');
  var hpInput = document.getElementById('thbsFbHp');
  var errEl = document.getElementById('thbsFbError');
  var submitBtn = document.getElementById('thbsFbSubmit');
  var anotherBtn = document.getElementById('thbsFbAnother');
  var doneCloseBtn = document.getElementById('thbsFbDoneClose');

  function updateTypeUi() {
    var activeObj = TYPES[0];
    TYPES.forEach(function (t) {
      if (t.id === selectedType) activeObj = t;
    });
    if (msgInput) msgInput.placeholder = activeObj.placeholder;
    root.querySelectorAll('[data-fb-type]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-fb-type') === selectedType);
    });
  }
  updateTypeUi();

  function openPanel(typeOverride) {
    if (typeOverride) {
      selectedType = typeOverride;
      updateTypeUi();
    }
    isOpen = true;
    panelEl.hidden = false;
    triggerBtn.setAttribute('aria-expanded', 'true');
    triggerBtn.classList.add('is-open');
    setTimeout(function () {
      if (!formWrap.hidden && msgInput) msgInput.focus();
    }, 40);
  }

  function closePanel() {
    isOpen = false;
    panelEl.hidden = true;
    triggerBtn.setAttribute('aria-expanded', 'false');
    triggerBtn.classList.remove('is-open');
  }

  triggerBtn.addEventListener('click', function () {
    if (isOpen) closePanel();
    else openPanel();
  });

  closeBtn.addEventListener('click', closePanel);
  doneCloseBtn.addEventListener('click', closePanel);

  anotherBtn.addEventListener('click', function () {
    doneWrap.hidden = true;
    formWrap.hidden = false;
    msgInput.value = '';
    countEl.textContent = '0/3000';
    errEl.hidden = true;
    msgInput.focus();
  });

  root.querySelectorAll('[data-fb-type]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      selectedType = btn.getAttribute('data-fb-type') || defaultType;
      updateTypeUi();
      msgInput.focus();
    });
  });

  msgInput.addEventListener('input', function () {
    countEl.textContent = msgInput.value.length + '/3000';
    if (!errEl.hidden && msgInput.value.trim().length >= 5) {
      errEl.hidden = true;
    }
  });

  msgInput.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      formEl.requestSubmit ? formEl.requestSubmit() : submitBtn.click();
    }
  });

  document.addEventListener('click', function (e) {
    var openLink = e.target && e.target.closest ? e.target.closest('[data-open-feedback]') : null;
    if (openLink) {
      e.preventDefault();
      openPanel(openLink.getAttribute('data-feedback-type') || '');
      return;
    }
    if (isOpen && !root.contains(e.target)) {
      closePanel();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isOpen) {
      closePanel();
    }
  });

  formEl.addEventListener('submit', function (e) {
    e.preventDefault();
    errEl.hidden = true;
    var text = msgInput.value.trim();
    if (text.length < 5) {
      errEl.textContent = 'Vui lòng nhập nội dung góp ý hoặc mô tả sai sót (ít nhất 5 ký tự).';
      errEl.hidden = false;
      msgInput.focus();
      return;
    }

    if (isStatic) {
      if (telegramUrl) {
        window.open(telegramUrl, '_blank', 'noopener');
        return;
      }
      errEl.textContent = 'Bản web tĩnh ngoại tuyến không kết nối máy chủ nhận góp ý trực tiếp.';
      errEl.hidden = false;
      return;
    }

    var sName = nameInput.value.trim();
    var sContact = contactInput.value.trim();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ name: sName, contact: sContact }));
    } catch (ex) {}

    submitBtn.disabled = true;
    submitBtn.textContent = 'Đang gửi góp ý...';

    fetch('/api/feedback', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        feedback_type: selectedType,
        app_slug: appSlug,
        page_url: window.location.pathname + window.location.search,
        sender_name: sName,
        sender_contact: sContact,
        message: text,
        website_hp: hpInput.value
      })
    })
      .then(function (r) {
        return r.json().then(function (j) { return { ok: r.ok, body: j }; });
      })
      .then(function (res) {
        if (!res.ok) {
          throw new Error((res.body && res.body.error) || 'Không gửi được góp ý. Vui lòng thử lại.');
        }
        if (res.body && res.body.message) {
          doneMsg.textContent = res.body.message;
        }
        formWrap.hidden = true;
        doneWrap.hidden = false;
      })
      .catch(function (err) {
        errEl.textContent = err.message || 'Lỗi kết nối máy chủ. Vui lòng thử lại.';
        errEl.hidden = false;
      })
      .finally(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = '📩 Gửi góp ý cho Admin';
      });
  });

  // Hỗ trợ nút lên đầu trang (#back-top) trên mọi trang
  var backTop = document.getElementById('back-top');
  if (backTop) {
    var syncBackTop = function () {
      backTop.classList.toggle('visible', window.scrollY > 320);
    };
    window.addEventListener('scroll', syncBackTop, { passive: true });
    syncBackTop();
  }

  window.THBSFeedback = { open: openPanel, close: closePanel };
})();

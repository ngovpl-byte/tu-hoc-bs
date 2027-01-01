'use strict';

const crypto = require('crypto');
const { getSafeBaseUrl } = require('../middleware/security');
const {
  generateOrderCode,
  generateUnlockKey,
  formatVnd,
  getPaymentConfig,
  buildVietQrUrl,
  getEffectiveAppPrice,
  applyMemberDiscount
} = require('./paymentService');
const {
  resolveBonusDriveUrl,
  sendOrderThankYouEmail
} = require('./emailService');
const {
  getMemberById,
  activateMemberSubscription,
  approveUnlockRequest,
  rejectUnlockRequest,
  getPendingRequestsSummary,
  approveAllPendingRequests
} = require('./memberService');

function getBaseUrl(req) {
  return getSafeBaseUrl(req);
}

function stripAccents(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

async function callTelegramApi(token, method, payload) {
  if (!token) return { ok: false, description: 'Chưa cấu hình Telegram Bot Token.' };
  const url = `https://api.telegram.org/bot${token}/${method}`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {}),
      signal: AbortSignal.timeout(15000)
    });
    const data = await res.json().catch(() => ({ ok: false, description: `HTTP ${res.status}` }));
    return data;
  } catch (err) {
    return { ok: false, description: err.message || 'Lỗi kết nối Telegram API' };
  }
}

async function sendMessage(token, chatId, text, extra = {}) {
  return callTelegramApi(token, 'sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...extra
  });
}

async function sendPhoto(token, chatId, photoUrl, caption, extra = {}) {
  return callTelegramApi(token, 'sendPhoto', {
    chat_id: chatId,
    photo: photoUrl,
    caption,
    parse_mode: 'HTML',
    ...extra
  });
}

function escHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function getPublishedAppCount(db) {
  try {
    const row = await db.prepare('SELECT COUNT(*) AS cnt FROM apps WHERE is_published = 1').get();
    return Number(row && row.cnt ? row.cnt : 0);
  } catch (e) {
    return 0;
  }
}

async function createOrderRecord(db, { appSlug, customerContact = '', telegramChatId = '', paidImmediately = false, paymentRef = '', member = null }) {
  const cfg = await getPaymentConfig(db);
  const slug = String(appSlug || '').trim();
  let appTitle = '';
  let amountVnd = 0;

  const memberId = member && member.id ? Number(member.id) : 0;

  if (slug === '@membership') {
    if (!memberId && !paidImmediately) {
      return { error: 'Vui lòng đăng nhập tài khoản trước khi đăng ký Thành viên.', status: 401, needLogin: true };
    }
    const days = cfg.membershipDurationDays || 30;
    const giftLim = Number.isFinite(Number(cfg.membershipMonthlyGiftLimit)) ? cfg.membershipMonthlyGiftLimit : 1;
    appTitle = `Gói Thành viên Tự học BS (${days} ngày · Tặng ${giftLim} sách/tháng)`;
    amountVnd = cfg.membershipPriceVnd || 49000;
  } else if (slug === '*' || slug === 'all') {
    const appCount = await getPublishedAppCount(db);
    appTitle = `Combo Mở khóa Toàn bộ ${appCount ? `${appCount} ` : ''}Ứng dụng`;
    amountVnd = cfg.comboPriceVnd || 199000;
  } else {
    const app = await db.prepare('SELECT * FROM apps WHERE slug = ? AND is_published = 1').get(slug);
    if (!app) return { error: 'Không tìm thấy ứng dụng.', status: 404 };
    if (Number(app.is_paid) !== 1 && !paidImmediately) {
      return { error: 'Ứng dụng này đang miễn phí.', status: 400 };
    }
    appTitle = app.title;
    amountVnd = getEffectiveAppPrice(app, cfg);
  }

  const normalizedSlug = slug === 'all' ? '*' : slug;

  // Thành viên đã đăng ký được giảm giá (mặc định 30%) — không áp dụng cho mã Admin tạo thủ công hoặc phí gói Thành viên
  const originalAmountVnd = amountVnd;
  let discountPercent = 0;
  if (memberId && !paidImmediately && normalizedSlug !== '@membership') {
    discountPercent = cfg.memberDiscountPercent || 0;
    amountVnd = applyMemberDiscount(amountVnd, discountPercent);
  }
  let orderCode = generateOrderCode('TH');
  for (let i = 0; i < 6; i++) {
    const exists = await db.prepare('SELECT id FROM app_orders WHERE order_code = ? OR unlock_key = ?').get(orderCode, orderCode);
    if (!exists) break;
    orderCode = generateOrderCode('TH');
  }

  let unlockKey = generateUnlockKey();
  for (let i = 0; i < 6; i++) {
    const exists = await db.prepare('SELECT id FROM app_orders WHERE order_code = ? OR unlock_key = ?').get(unlockKey, unlockKey);
    if (!exists) break;
    unlockKey = generateUnlockKey();
  }

  const status = paidImmediately ? 'paid' : 'pending_payment';
  if (paidImmediately) {
    await db.prepare(`
      INSERT INTO app_orders (order_code, unlock_key, app_slug, app_title, amount_vnd, customer_contact, telegram_chat_id, status, payment_ref, paid_at, member_id, discount_percent)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'paid', ?, CURRENT_TIMESTAMP, ?, 0)
    `).run(orderCode, unlockKey, normalizedSlug, appTitle, amountVnd, String(customerContact || '').slice(0, 150), String(telegramChatId || ''), String(paymentRef || 'admin'), memberId);
  } else {
    await db.prepare(`
      INSERT INTO app_orders (order_code, unlock_key, app_slug, app_title, amount_vnd, customer_contact, telegram_chat_id, status, member_id, discount_percent)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_payment', ?, ?)
    `).run(orderCode, unlockKey, normalizedSlug, appTitle, amountVnd, String(customerContact || '').slice(0, 150), String(telegramChatId || ''), memberId, discountPercent);
  }
  await db.flush();

  const qrUrl = buildVietQrUrl({
    bankCode: cfg.bankCode,
    accountNo: cfg.accountNo,
    accountName: cfg.accountName,
    amountVnd,
    transferCode: orderCode
  });

  return {
    status: 201,
    order: {
      order_code: orderCode,
      unlock_key: unlockKey,
      app_slug: normalizedSlug,
      app_title: appTitle,
      amount_vnd: amountVnd,
      customer_contact: String(customerContact || ''),
      telegram_chat_id: String(telegramChatId || ''),
      status
    },
    orderCode,
    unlockKey,
    appSlug: normalizedSlug,
    appTitle,
    amountVnd,
    originalAmountVnd,
    discountPercent,
    amountFormatted: formatVnd(amountVnd),
    originalAmountFormatted: formatVnd(originalAmountVnd),
    botPayUrl: cfg.telegramBotUsername
      ? `https://t.me/${encodeURIComponent(cfg.telegramBotUsername)}?start=pay_${encodeURIComponent(orderCode)}`
      : '',
    qrUrl,
    bankInfo: {
      bankCode: cfg.bankCode,
      accountNo: cfg.accountNo,
      accountName: cfg.accountName
    }
  };
}

async function notifyTelegramOrderPaid(db, order, baseUrl) {
  const cfg = await getPaymentConfig(db);
  if (!cfg.telegramBotToken || !order || !order.telegram_chat_id) {
    return { sent: false };
  }
  const cleanBase = (baseUrl || getBaseUrl(null)).replace(/\/+$/, '');
  const magicUrl = `${cleanBase}/api/paywall/magic/${encodeURIComponent(order.unlock_key)}`;
  const driveUrl = await resolveBonusDriveUrl(db, order.app_slug, cfg);
  const text =
    `🎉 <b>Thanh toán thành công!</b>\n\n` +
    `📘 <b>Ứng dụng:</b> ${escHtml(order.app_title)}\n` +
    `🔑 <b>Mã mở khóa của bạn:</b> <code>${escHtml(order.unlock_key)}</code>\n\n` +
    `Bấm nút bên dưới để mở khóa tự động trên trình duyệt, hoặc nhập mã <code>${escHtml(order.unlock_key)}</code> vào ô <b>Nhập mã mở khóa</b> trên web.` +
    (driveUrl ? `\n\n🎁 <b>Quà tặng kèm:</b> Bạn được tặng link tải Sách dịch tiếng Việt trên Google Drive bên dưới!` : '');

  const rows = [
    [{ text: '🚀 Bấm để mở khóa ngay trên Web', url: magicUrl }]
  ];
  if (driveUrl) {
    rows.push([{ text: '🎁 Tải Sách dịch tặng kèm (Google Drive)', url: driveUrl }]);
  }
  rows.push([{ text: '📚 Mua thêm ứng dụng khác', callback_data: 'menu:home' }]);

  return sendMessage(cfg.telegramBotToken, order.telegram_chat_id, text, {
    reply_markup: { inline_keyboard: rows }
  });
}

async function notifyAdminPendingOrder(db, cfg, orderInfo, chatId, username, sourceLabel = 'Bot Telegram') {
  if (!cfg.telegramBotToken || !cfg.telegramAdminChatId) return;
  const buyerLabel = sourceLabel === 'Website'
    ? (username || 'Khách Web')
    : (username ? `@${username}` : `Chat ID ${chatId}`);
  const headerText = sourceLabel === 'Website'
    ? '🔔 <b>Đơn mua mã mới từ Website</b>'
    : '🔔 <b>Đơn mua mã mới qua Bot Telegram</b>';
  const text =
    `${headerText}\n` +
    `• Mã đơn: <code>${escHtml(orderInfo.orderCode)}</code>\n` +
    `• Ứng dụng: ${escHtml(orderInfo.appTitle)}\n` +
    `• Số tiền: <b>${escHtml(orderInfo.amountFormatted)}</b>\n` +
    `• Người mua: ${escHtml(buyerLabel)}`;
  await sendMessage(cfg.telegramBotToken, cfg.telegramAdminChatId, text, {
    reply_markup: {
      inline_keyboard: [
        [
          { text: '✅ Duyệt & Gửi mã', callback_data: `admin_approve:${orderInfo.orderCode}` },
          { text: '❌ Hủy đơn', callback_data: `admin_cancel:${orderInfo.orderCode}` }
        ]
      ]
    }
  });
}

// Báo Admin qua Telegram khi thành viên (đã đăng ký tài khoản) xin mở khóa miễn phí
async function notifyAdminUnlockRequest(db, cfg, request, member) {
  if (!cfg.telegramBotToken || !cfg.telegramAdminChatId) return { sent: false };
  const who = member
    ? `${escHtml(member.username)}${member.email ? ` (${escHtml(member.email)})` : ''}`
    : `ID ${escHtml(request.member_id)}`;
  const text =
    `🙋 <b>Yêu cầu xin mở khóa miễn phí</b>\n` +
    `• Mã yêu cầu: <code>${escHtml(request.request_code)}</code>\n` +
    `• Học liệu: ${escHtml(request.app_title || request.app_slug)}\n` +
    `• Tài khoản: ${who}` +
    (request.note ? `\n• Ghi chú: ${escHtml(request.note)}` : '');
  return sendMessage(cfg.telegramBotToken, cfg.telegramAdminChatId, text, {
    reply_markup: {
      inline_keyboard: [
        [
          { text: '✅ Duyệt cho xem', callback_data: `req_approve:${request.request_code}` },
          { text: '❌ Từ chối', callback_data: `req_reject:${request.request_code}` }
        ]
      ]
    }
  });
}

// Báo kết quả duyệt cho khách nếu họ đã nhắn Bot (deep-link ?start=xin_<mã>)
async function notifyRequesterDecision(db, cfg, request, approved, baseUrl) {
  if (!cfg.telegramBotToken || !request || !request.telegram_chat_id) return { sent: false };
  const cleanBase = (baseUrl || getBaseUrl(null)).replace(/\/+$/, '');
  const url = request.app_slug === '*' ? cleanBase : `${cleanBase}/hoc/${encodeURIComponent(request.app_slug)}`;
  const text = approved
    ? `🎉 <b>Yêu cầu của bạn đã được duyệt!</b>\n📘 ${escHtml(request.app_title || request.app_slug)}\n\nĐăng nhập tài khoản trên web và tải lại trang để học toàn bộ nội dung.`
    : `Rất tiếc, yêu cầu xin mở khóa <b>${escHtml(request.app_title || request.app_slug)}</b> chưa được duyệt lần này.`;
  const extra = approved
    ? { reply_markup: { inline_keyboard: [[{ text: '📖 Mở học liệu', url }]] } }
    : {};
  return sendMessage(cfg.telegramBotToken, request.telegram_chat_id, text, extra);
}

async function decideUnlockRequest(db, cfg, code, approve, baseUrl) {
  const days = (cfg && cfg.membershipDurationDays) || 30;
  const result = approve ? await approveUnlockRequest(db, code, days) : await rejectUnlockRequest(db, code);
  if (result.ok && !result.already) {
    notifyRequesterDecision(db, cfg, result.request, approve, baseUrl).catch(() => {});
  }
  return result;
}

const FEEDBACK_TYPE_LABELS = {
  'sai-sot': '🩺 Báo sai sót nội dung / Đáp án',
  'giao-dien-loi': '⚙️ Lỗi kỹ thuật / Giao diện',
  'cai-thien': '💡 Ý kiến đóng góp cải thiện web',
  'de-xuat-sach': '📚 Đề xuất thêm sách / học liệu'
};

async function notifyAdminNewFeedback(db, feedback, baseUrl) {
  const cfg = await getPaymentConfig(db);
  if (!cfg.telegramBotToken || !cfg.telegramAdminChatId || !feedback) return { sent: false };
  const cleanBase = (baseUrl || getBaseUrl(null)).replace(/\/+$/, '');
  const typeLabel = FEEDBACK_TYPE_LABELS[feedback.feedback_type] || '💬 Góp ý từ bạn đọc';
  const senderParts = [feedback.sender_name, feedback.sender_contact].filter(Boolean);
  const senderLabel = senderParts.length ? senderParts.join(' · ') : 'Bạn đọc ẩn danh';
  const contextLine = feedback.app_title
    ? `\n• Học liệu: <b>${escHtml(feedback.app_title)}</b> (<code>/${escHtml(feedback.app_slug)}</code>)`
    : (feedback.page_url ? `\n• Trang: <code>${escHtml(feedback.page_url)}</code>` : '');
  const text =
    `📩 <b>Góp ý mới từ Website</b>\n` +
    `• Phân loại: <b>${escHtml(typeLabel)}</b>` +
    contextLine +
    `\n• Người gửi: ${escHtml(senderLabel)}\n\n` +
    `📝 <b>Nội dung:</b>\n${escHtml(String(feedback.message || '').slice(0, 1500))}`;
  return sendMessage(cfg.telegramBotToken, cfg.telegramAdminChatId, text, {
    reply_markup: {
      inline_keyboard: [
        [{ text: '🔧 Xem & Xử lý trong Quản trị', url: `${cleanBase}/admin/feedback` }]
      ]
    }
  });
}

async function notifyAdminBookRequest(db, bookReq, member, baseUrl) {
  const cfg = await getPaymentConfig(db);
  if (!cfg.telegramBotToken || !cfg.telegramAdminChatId || !bookReq) return { sent: false };
  const cleanBase = (baseUrl || getBaseUrl(null)).replace(/\/+$/, '');
  const who = member
    ? `${member.username}${member.email ? ` (${member.email})` : ''}`
    : `#${bookReq.member_id}`;
  const text =
    `📮 <b>Yêu cầu sách mới từ Thành viên</b>\n` +
    `• Thành viên: <b>${escHtml(who)}</b>\n` +
    `• Tên sách: <b>${escHtml(bookReq.book_title)}</b>` +
    (bookReq.book_author ? `\n• Tác giả / Ấn bản: ${escHtml(bookReq.book_author)}` : '') +
    (bookReq.specialty ? `\n• Chuyên khoa: ${escHtml(bookReq.specialty)}` : '') +
    (bookReq.note ? `\n• Ghi chú: ${escHtml(bookReq.note)}` : '');
  return sendMessage(cfg.telegramBotToken, cfg.telegramAdminChatId, text, {
    reply_markup: {
      inline_keyboard: [
        [{ text: '📚 Quản lý Yêu cầu sách', url: `${cleanBase}/admin/members` }]
      ]
    }
  });
}

async function sendPendingRequestsReminder(db, baseUrl, { onlyOlderThanHours = 0, force = false } = {}) {
  const cfg = await getPaymentConfig(db);
  if (!cfg.telegramBotToken || !cfg.telegramAdminChatId) {
    return { sent: false, reason: 'not_configured' };
  }
  const cleanBase = (baseUrl || getBaseUrl(null)).replace(/\/+$/, '');
  const list = await getPendingRequestsSummary(db, onlyOlderThanHours);
  if (!list || !list.length) {
    if (!force) return { sent: false, count: 0 };
    const r = await sendMessage(cfg.telegramBotToken, cfg.telegramAdminChatId, '✅ Hiện không có yêu cầu xin mở khóa nào đang chờ duyệt.');
    return { sent: Boolean(r && r.ok), count: 0, error: r && !r.ok ? r.description : undefined };
  }

  const total = list.length;
  const shown = list.slice(0, 10);
  const lines = shown.map((r) => {
    const ts = Date.parse(String(r.created_at || '').replace(' ', 'T') + 'Z');
    const hrs = Number.isFinite(ts) ? Math.max(0, Math.floor((Date.now() - ts) / 3600000)) : 0;
    const ageLabel = hrs >= 24 ? `${Math.floor(hrs / 24)} ngày` : `${hrs} giờ`;
    const who = r.member_username || ('#' + r.member_id);
    return `• <code>${escHtml(r.request_code)}</code> — <b>${escHtml(who)}</b> xin <i>${escHtml(r.app_title || r.app_slug)}</i> (chờ ${ageLabel})`;
  });
  if (total > shown.length) {
    lines.push(`... và ${total - shown.length} yêu cầu khác.`);
  }
  const text = `⏰ <b>Nhắc duyệt yêu cầu mở khóa (${total} đang chờ):</b>\n\n${lines.join('\n')}`;
  const res = await sendMessage(cfg.telegramBotToken, cfg.telegramAdminChatId, text, {
    reply_markup: {
      inline_keyboard: [
        [{ text: `✅ Duyệt tất cả (${total} yêu cầu)`, callback_data: 'req_approve_all' }],
        [{ text: '🔗 Mở trang Quản trị', url: `${cleanBase}/admin/orders` }]
      ]
    }
  });
  return { sent: Boolean(res && res.ok), count: total, error: res && !res.ok ? res.description : undefined };
}

async function sendMainMenu(token, chatId, cfg, baseUrl, appCount = 0) {
  const cleanBase = (baseUrl || getBaseUrl(null)).replace(/\/+$/, '');
  const countLabel = appCount ? `${appCount} App` : 'Tất cả App';
  const text =
    `📘 <b>Tự học BS — Bot Mua Mã Mở Khóa</b>\n\n` +
    `Mở khóa toàn bộ nội dung các ứng dụng tự học trên web.\n` +
    `Chọn chuyên ngành hoặc gói Combo bên dưới để nhận mã mở khóa 100% nội dung:`;

  return sendMessage(token, chatId, text, {
    reply_markup: {
      inline_keyboard: [
        [{ text: '📚 Chọn theo 8 Chuyên ngành', callback_data: 'menu:specialties' }],
        [{ text: `💎 Combo Toàn bộ ${countLabel} (${formatVnd(cfg.comboPriceVnd)})`, callback_data: 'buy:*' }],
        [{ text: '🔑 Đơn hàng & Mã của tôi', callback_data: 'menu:orders' }],
        [{ text: '🌐 Mở Web Tự học BS', url: cleanBase }]
      ]
    }
  });
}

async function sendOrderPaymentPrompt(db, token, chatId, username, appSlug, baseUrl, cfg) {
  const contact = username ? `tg:@${username}` : `tg:${chatId}`;
  const created = await createOrderRecord(db, {
    appSlug,
    customerContact: contact,
    telegramChatId: String(chatId)
  });

  if (created.error) {
    return sendMessage(token, chatId, `⚠️ ${escHtml(created.error)}`);
  }

  const cleanBase = (baseUrl || getBaseUrl(null)).replace(/\/+$/, '');
  const webUrl = created.appSlug === '*' ? cleanBase : `${cleanBase}/hoc/${encodeURIComponent(created.appSlug)}`;
  const bankLine = created.bankInfo.accountNo
    ? `🏦 <b>Ngân hàng:</b> ${escHtml(created.bankInfo.bankCode)} · <code>${escHtml(created.bankInfo.accountNo)}</code> (${escHtml(created.bankInfo.accountName)})\n`
    : `ℹ️ <i>Quản trị viên sẽ xác nhận chuyển khoản thủ công qua mã đơn.</i>\n`;

  const caption =
    `🧾 <b>Đơn mở khóa:</b> ${escHtml(created.appTitle)}\n` +
    `💰 <b>Số tiền:</b> ${escHtml(created.amountFormatted)}\n` +
    `📝 <b>Nội dung CK:</b> <code>${escHtml(created.orderCode)}</code>\n` +
    bankLine +
    `\nSau khi chuyển khoản, bấm <b>Tôi đã chuyển khoản</b> để kiểm tra và nhận mã ngay!`;

  const keyboard = {
    inline_keyboard: [
      [{ text: '✅ Tôi đã chuyển khoản', callback_data: `check:${created.orderCode}` }],
      [{ text: '🌐 Mở trang học trên Web', url: webUrl }],
      [{ text: '⬅️ Menu chính', callback_data: 'menu:home' }]
    ]
  };

  if (created.qrUrl) {
    const r = await sendPhoto(token, chatId, created.qrUrl, caption, { reply_markup: keyboard });
    if (!r || !r.ok) {
      await sendMessage(token, chatId, caption, { reply_markup: keyboard });
    }
  } else {
    await sendMessage(token, chatId, caption, { reply_markup: keyboard });
  }

  await notifyAdminPendingOrder(db, cfg, created, chatId, username);
}

// Thành viên tạo đơn trên web (đã giảm giá) rồi bấm sang Bot thanh toán: /start pay_<mã đơn>
async function sendExistingOrderPrompt(db, token, chatId, username, orderCode, baseUrl, cfg) {
  const order = await db.prepare('SELECT * FROM app_orders WHERE order_code = ?').get(String(orderCode || '').trim().toUpperCase());
  if (!order || (order.telegram_chat_id && String(order.telegram_chat_id) !== String(chatId))) {
    return sendMessage(token, chatId, '⚠️ Không tìm thấy đơn này. Vui lòng tạo đơn lại từ website.');
  }
  if (order.status === 'paid') {
    return notifyTelegramOrderPaid(db, { ...order, telegram_chat_id: chatId }, baseUrl);
  }
  if (order.status !== 'pending_payment') {
    return sendMessage(token, chatId, '⚠️ Đơn này đã bị hủy. Vui lòng tạo đơn mới từ website.');
  }
  if (!order.telegram_chat_id) {
    await db.prepare('UPDATE app_orders SET telegram_chat_id = ? WHERE id = ?').run(String(chatId), order.id);
    await db.flush();
  }
  const qrUrl = buildVietQrUrl({
    bankCode: cfg.bankCode,
    accountNo: cfg.accountNo,
    accountName: cfg.accountName,
    amountVnd: order.amount_vnd,
    transferCode: order.order_code
  });
  const discountLine = Number(order.discount_percent) > 0
    ? `🎯 <b>Ưu đãi thành viên:</b> giảm ${Number(order.discount_percent)}%\n`
    : '';
  const bankLine = cfg.accountNo
    ? `🏦 <b>Ngân hàng:</b> ${escHtml(cfg.bankCode)} · <code>${escHtml(cfg.accountNo)}</code> (${escHtml(cfg.accountName)})\n`
    : `ℹ️ <i>Quản trị viên sẽ xác nhận chuyển khoản thủ công qua mã đơn.</i>\n`;
  const caption =
    `🧾 <b>Đơn mở khóa:</b> ${escHtml(order.app_title)}\n` +
    discountLine +
    `💰 <b>Số tiền:</b> ${escHtml(formatVnd(order.amount_vnd))}\n` +
    `📝 <b>Nội dung CK:</b> <code>${escHtml(order.order_code)}</code>\n` +
    bankLine +
    `\nSau khi chuyển khoản, bấm <b>Tôi đã chuyển khoản</b> để kiểm tra và nhận mã ngay!`;
  const keyboard = {
    inline_keyboard: [
      [{ text: '✅ Tôi đã chuyển khoản', callback_data: `check:${order.order_code}` }],
      [{ text: '⬅️ Menu chính', callback_data: 'menu:home' }]
    ]
  };
  if (qrUrl) {
    const r = await sendPhoto(token, chatId, qrUrl, caption, { reply_markup: keyboard });
    if (r && r.ok) return r;
  }
  return sendMessage(token, chatId, caption, { reply_markup: keyboard });
}

async function handleTelegramUpdate(db, update, baseUrl) {
  if (!update || typeof update !== 'object') return { handled: false };
  const cfg = await getPaymentConfig(db);
  if (!cfg.telegramBotToken) return { handled: false, reason: 'no_token' };

  const token = cfg.telegramBotToken;
  const cleanBase = (baseUrl || getBaseUrl(null)).replace(/\/+$/, '');

  if (update.callback_query) {
    const cq = update.callback_query;
    const data = String(cq.data || '');
    const chatId = cq.message && cq.message.chat ? String(cq.message.chat.id) : String(cq.from.id);
    const username = (cq.from && cq.from.username) || '';

    await callTelegramApi(token, 'answerCallbackQuery', { callback_query_id: cq.id });

    if (data === 'menu:home') {
      const appCount = await getPublishedAppCount(db);
      await sendMainMenu(token, chatId, cfg, cleanBase, appCount);
      return { handled: true };
    }

    if (data === 'menu:specialties') {
      const cats = await db.prepare('SELECT id, name, slug FROM categories ORDER BY sort_order ASC, id ASC').all();
      const rows = [];
      for (let i = 0; i < cats.length; i += 2) {
        const pair = cats.slice(i, i + 2).map((c) => ({
          text: c.name,
          callback_data: `cat:${c.slug}`
        }));
        rows.push(pair);
      }
      rows.push([{ text: '⬅️ Menu chính', callback_data: 'menu:home' }]);
      await sendMessage(token, chatId, '📚 <b>Chọn chuyên ngành cần mua mã mở khóa:</b>', {
        reply_markup: { inline_keyboard: rows }
      });
      return { handled: true };
    }

    if (data.startsWith('cat:')) {
      const rawCat = data.slice(4);
      const colonIdx = rawCat.lastIndexOf(':');
      const catSlug = colonIdx > 0 ? rawCat.slice(0, colonIdx) : rawCat;
      const page = colonIdx > 0 ? Math.max(0, parseInt(rawCat.slice(colonIdx + 1), 10) || 0) : 0;
      const cat = await db.prepare('SELECT * FROM categories WHERE slug = ?').get(catSlug);
      if (!cat) {
        await sendMessage(token, chatId, 'Không tìm thấy chuyên ngành.');
        return { handled: true };
      }
      const apps = await db.prepare(
        'SELECT slug, short_title, title, price_vnd FROM apps WHERE category_id = ? AND is_published = 1 ORDER BY sort_order ASC, id ASC'
      ).all(cat.id);
      const pageSize = 12;
      const totalPages = Math.max(1, Math.ceil(apps.length / pageSize));
      const safePage = Math.min(page, totalPages - 1);
      const slice = apps.slice(safePage * pageSize, (safePage + 1) * pageSize);

      const keyboard = slice.map((a) => [{
        text: `🔓 ${a.short_title || a.title} (${formatVnd(getEffectiveAppPrice(a, cfg))})`,
        callback_data: `buy:${a.slug}`
      }]);
      if (totalPages > 1) {
        const navRow = [];
        if (safePage > 0) {
          navRow.push({ text: '⬅️ Trang trước', callback_data: `cat:${catSlug}:${safePage - 1}` });
        }
        if (safePage < totalPages - 1) {
          navRow.push({ text: 'Trang sau ➡️', callback_data: `cat:${catSlug}:${safePage + 1}` });
        }
        if (navRow.length) keyboard.push(navRow);
      }
      keyboard.push([{ text: '⬅️ Chọn chuyên ngành khác', callback_data: 'menu:specialties' }]);
      const pageInfo = totalPages > 1 ? ` (Trang ${safePage + 1}/${totalPages})` : '';
      await sendMessage(token, chatId, `📂 <b>${escHtml(cat.name)}</b>${pageInfo} — Chọn ứng dụng:`, {
        reply_markup: { inline_keyboard: keyboard }
      });
      return { handled: true };
    }

    if (data.startsWith('buy:')) {
      const slug = data.slice(4);
      await sendOrderPaymentPrompt(db, token, chatId, username, slug, cleanBase, cfg);
      return { handled: true };
    }

    if (data.startsWith('check:')) {
      const code = data.slice(6).trim().toUpperCase();
      const order = await db.prepare('SELECT * FROM app_orders WHERE order_code = ?').get(code);
      if (!order) {
        await sendMessage(token, chatId, `❌ Không tìm thấy đơn <code>${escHtml(code)}</code>.`);
        return { handled: true };
      }
      if (order.status === 'paid') {
        await notifyTelegramOrderPaid(db, { ...order, telegram_chat_id: chatId }, cleanBase);
        return { handled: true };
      }
      await sendMessage(
        token,
        chatId,
        `⏳ Đơn <code>${escHtml(code)}</code> đang chờ xác nhận thanh toán.\nNếu bạn vừa chuyển khoản, vui lòng đợi 10–30 giây rồi bấm lại nút kiểm tra hoặc chờ quản trị viên duyệt.`
      );
      await notifyAdminPendingOrder(db, cfg, {
        orderCode: order.order_code,
        appTitle: order.app_title,
        amountFormatted: formatVnd(order.amount_vnd)
      }, chatId, username);
      return { handled: true };
    }

    if (data === 'menu:orders') {
      const orders = await db.prepare(
        'SELECT order_code, unlock_key, app_title, amount_vnd, status FROM app_orders WHERE telegram_chat_id = ? ORDER BY id DESC LIMIT 10'
      ).all(chatId);
      if (!orders.length) {
        await sendMessage(token, chatId, 'Bạn chưa có đơn hàng nào trên Bot này.');
      } else {
        const lines = orders.map((o) => {
          const st = o.status === 'paid' ? `✅ Đã mở khóa · Mã: <code>${escHtml(o.unlock_key)}</code>`
            : (o.status === 'cancelled' ? '❌ Đã hủy' : '⏳ Chờ thanh toán');
          return `• <b>${escHtml(o.app_title)}</b> (${formatVnd(o.amount_vnd)})\n  Đơn <code>${escHtml(o.order_code)}</code> — ${st}`;
        });
        await sendMessage(token, chatId, `🔑 <b>Đơn hàng gần đây của bạn:</b>\n\n${lines.join('\n\n')}`);
      }
      return { handled: true };
    }

    if (data === 'req_approve_all') {
      if (!cfg.telegramAdminChatId || chatId !== cfg.telegramAdminChatId) {
        await sendMessage(token, chatId, '⛔ Chỉ quản trị viên mới có quyền duyệt yêu cầu.');
        return { handled: true };
      }
      const resAll = await approveAllPendingRequests(db);
      for (const reqRow of resAll.approvedRequests || []) {
        notifyRequesterDecision(db, cfg, reqRow, true, cleanBase).catch(() => {});
      }
      await sendMessage(token, chatId, `✅ Đã duyệt tất cả <b>${resAll.count}</b> yêu cầu đang chờ.`);
      return { handled: true };
    }

    if (data.startsWith('req_approve:') || data.startsWith('req_reject:')) {
      if (!cfg.telegramAdminChatId || chatId !== cfg.telegramAdminChatId) {
        await sendMessage(token, chatId, '⛔ Chỉ quản trị viên mới có quyền duyệt yêu cầu.');
        return { handled: true };
      }
      const approve = data.startsWith('req_approve:');
      const code = data.split(':')[1].trim().toUpperCase();
      const result = await decideUnlockRequest(db, cfg, code, approve, cleanBase);
      if (!result.ok) {
        await sendMessage(token, chatId, `⚠️ ${escHtml(result.error)}`);
      } else {
        await sendMessage(token, chatId, approve
          ? `✅ Đã duyệt yêu cầu <code>${escHtml(code)}</code> — tài khoản đã được mở khóa.`
          : `❌ Đã từ chối yêu cầu <code>${escHtml(code)}</code>.`);
      }
      return { handled: true };
    }

    if (data.startsWith('admin_approve:') || data.startsWith('admin_cancel:')) {
      if (!cfg.telegramAdminChatId || chatId !== cfg.telegramAdminChatId) {
        await sendMessage(token, chatId, '⛔ Chỉ quản trị viên mới có quyền duyệt đơn.');
        return { handled: true };
      }
      const isApprove = data.startsWith('admin_approve:');
      const code = data.split(':')[1].trim().toUpperCase();
      const order = await db.prepare('SELECT * FROM app_orders WHERE order_code = ?').get(code);
      if (!order) {
        await sendMessage(token, chatId, `Không tìm thấy đơn <code>${escHtml(code)}</code>.`);
        return { handled: true };
      }
      if (isApprove) {
        await db.prepare(
          "UPDATE app_orders SET status = 'paid', payment_ref = 'telegram-admin', paid_at = CURRENT_TIMESTAMP WHERE id = ?"
        ).run(order.id);
        await db.flush();
        if (order.app_slug === '@membership' && Number(order.member_id) > 0) {
          await activateMemberSubscription(db, order.member_id, cfg.membershipDurationDays || 30, order.order_code);
        }
        const paidOrder = { ...order, status: 'paid' };
        await notifyTelegramOrderPaid(db, paidOrder, cleanBase);
        sendOrderThankYouEmail(db, paidOrder, cleanBase).catch(() => {});
        await sendMessage(token, chatId, `✅ Đã duyệt đơn <code>${escHtml(code)}</code> và gửi mã cho khách.`);
      } else {
        await db.prepare("UPDATE app_orders SET status = 'cancelled' WHERE id = ?").run(order.id);
        await db.flush();
        await sendMessage(token, chatId, `❌ Đã hủy đơn <code>${escHtml(code)}</code>.`);
      }
      return { handled: true };
    }

    return { handled: true };
  }

  if (update.message && update.message.text) {
    const msg = update.message;
    const chatId = String(msg.chat.id);
    const username = (msg.from && msg.from.username) || '';
    const text = String(msg.text || '').trim();

    if (text === '/myid') {
      await sendMessage(token, chatId, `🆔 Telegram Chat ID của bạn là: <code>${escHtml(chatId)}</code>`);
      return { handled: true };
    }

    if (text.startsWith('/start')) {
      const arg = text.slice(6).trim();
      if (arg.startsWith('xin_')) {
        const code = arg.slice(4).trim().toUpperCase();
        const reqRow = await db.prepare('SELECT * FROM unlock_requests WHERE request_code = ?').get(code);
        if (!reqRow) {
          await sendMessage(token, chatId, 'Không tìm thấy yêu cầu này. Vui lòng gửi lại yêu cầu từ website.');
          return { handled: true };
        }
        if (!reqRow.telegram_chat_id) {
          await db.prepare('UPDATE unlock_requests SET telegram_chat_id = ? WHERE id = ?').run(chatId, reqRow.id);
          await db.flush();
        }
        const member = await getMemberById(db, reqRow.member_id);
        if (reqRow.status === 'approved') {
          await notifyRequesterDecision(db, cfg, { ...reqRow, telegram_chat_id: chatId }, true, cleanBase);
        } else if (reqRow.status === 'rejected') {
          await sendMessage(token, chatId, `Yêu cầu <code>${escHtml(code)}</code> chưa được duyệt. Bạn có thể gửi yêu cầu mới từ website.`);
        } else {
          await sendMessage(token, chatId,
            `📨 Đã ghi nhận yêu cầu xin mở khóa <b>${escHtml(reqRow.app_title || reqRow.app_slug)}</b> (mã <code>${escHtml(code)}</code>).\nQuản trị viên sẽ xem và duyệt; kết quả sẽ được báo lại tại đây và trên website.`);
          await notifyAdminUnlockRequest(db, cfg, { ...reqRow, note: (reqRow.note || '') + (username ? ` [Telegram @${username}]` : '') }, member);
        }
        return { handled: true };
      }
      if (arg.startsWith('pay_')) {
        await sendExistingOrderPrompt(db, token, chatId, username, arg.slice(4), cleanBase, cfg);
        return { handled: true };
      }
      if (arg.startsWith('buy_')) {
        const target = arg.slice(4).trim();
        await sendOrderPaymentPrompt(db, token, chatId, username, target === 'all' ? '*' : target, cleanBase, cfg);
        return { handled: true };
      }
      const appCount = await getPublishedAppCount(db);
      await sendMainMenu(token, chatId, cfg, cleanBase, appCount);
      return { handled: true };
    }

    if (text === '/menu') {
      const appCount = await getPublishedAppCount(db);
      await sendMainMenu(token, chatId, cfg, cleanBase, appCount);
      return { handled: true };
    }

    if (text === '/donhang') {
      const orders = await db.prepare(
        'SELECT order_code, unlock_key, app_title, amount_vnd, status FROM app_orders WHERE telegram_chat_id = ? ORDER BY id DESC LIMIT 10'
      ).all(chatId);
      if (!orders.length) {
        await sendMessage(token, chatId, 'Bạn chưa có đơn hàng nào trên Bot này.');
      } else {
        const lines = orders.map((o) => {
          const st = o.status === 'paid' ? `✅ Mã: <code>${escHtml(o.unlock_key)}</code>` : (o.status === 'cancelled' ? '❌ Đã hủy' : '⏳ Chờ TT');
          return `• <b>${escHtml(o.app_title)}</b> — ${st}`;
        });
        await sendMessage(token, chatId, lines.join('\n'));
      }
      return { handled: true };
    }

    // Lệnh Admin trên Telegram
    if (cfg.telegramAdminChatId && chatId === cfg.telegramAdminChatId) {
      if (text.startsWith('/taoma')) {
        const slugArg = text.slice(6).trim() || '*';
        const created = await createOrderRecord(db, {
          appSlug: slugArg === 'all' ? '*' : slugArg,
          customerContact: 'telegram-admin-gen',
          telegramChatId: chatId,
          paidImmediately: true,
          paymentRef: 'telegram-admin'
        });
        if (created.error) {
          await sendMessage(token, chatId, `⚠️ ${escHtml(created.error)}`);
        } else {
          const magicUrl = `${cleanBase}/api/paywall/magic/${encodeURIComponent(created.unlockKey)}`;
          await sendMessage(token, chatId,
            `🎟 <b>Đã tạo mã mở khóa:</b>\n• App: ${escHtml(created.appTitle)}\n• Mã: <code>${escHtml(created.unlockKey)}</code>\n• Link mở nhanh: ${escHtml(magicUrl)}`
          );
        }
        return { handled: true };
      }

      if (text.startsWith('/duyetxin') || text.startsWith('/tuchoi')) {
        const approve = text.startsWith('/duyetxin');
        const code = text.split(/\s+/)[1] ? text.split(/\s+/)[1].trim().toUpperCase() : '';
        if (!code) {
          await sendMessage(token, chatId, 'Cú pháp: <code>/duyetxin XMXXXXXX</code> hoặc <code>/tuchoi XMXXXXXX</code>');
          return { handled: true };
        }
        const result = await decideUnlockRequest(db, cfg, code, approve, cleanBase);
        await sendMessage(token, chatId, result.ok
          ? (approve ? `✅ Đã duyệt yêu cầu <code>${escHtml(code)}</code>.` : `❌ Đã từ chối yêu cầu <code>${escHtml(code)}</code>.`)
          : `⚠️ ${escHtml(result.error)}`);
        return { handled: true };
      }

      if (text.startsWith('/duyet')) {
        const code = text.slice(6).trim().toUpperCase();
        if (!code) {
          await sendMessage(token, chatId, 'Cú pháp: <code>/duyet THXXXXXX</code>');
          return { handled: true };
        }
        const order = await db.prepare('SELECT * FROM app_orders WHERE order_code = ?').get(code);
        if (!order) {
          await sendMessage(token, chatId, `Không tìm thấy đơn <code>${escHtml(code)}</code>.`);
          return { handled: true };
        }
        await db.prepare(
          "UPDATE app_orders SET status = 'paid', payment_ref = 'telegram-admin', paid_at = CURRENT_TIMESTAMP WHERE id = ?"
        ).run(order.id);
        await db.flush();
        if (order.app_slug === '@membership' && Number(order.member_id) > 0) {
          await activateMemberSubscription(db, order.member_id, cfg.membershipDurationDays || 30, order.order_code);
        }
        const paidOrder = { ...order, status: 'paid' };
        await notifyTelegramOrderPaid(db, paidOrder, cleanBase);
        sendOrderThankYouEmail(db, paidOrder, cleanBase).catch(() => {});
        await sendMessage(token, chatId, `✅ Đã duyệt đơn <code>${escHtml(code)}</code>.`);
        return { handled: true };
      }

      if (text === '/choduyet') {
        await sendPendingRequestsReminder(db, cleanBase, { force: true });
        return { handled: true };
      }

      if (text === '/duyettatca') {
        const resAll = await approveAllPendingRequests(db);
        for (const reqRow of resAll.approvedRequests || []) {
          notifyRequesterDecision(db, cfg, reqRow, true, cleanBase).catch(() => {});
        }
        await sendMessage(token, chatId, `✅ Đã duyệt tất cả <b>${resAll.count}</b> yêu cầu đang chờ.`);
        return { handled: true };
      }

      if (text === '/thongke') {
        const totalRow = await db.prepare('SELECT COUNT(*) AS cnt FROM app_orders').get();
        const paidRow = await db.prepare("SELECT COUNT(*) AS cnt, COALESCE(SUM(amount_vnd),0) AS sum FROM app_orders WHERE status = 'paid'").get();
        const pendRow = await db.prepare("SELECT COUNT(*) AS cnt FROM app_orders WHERE status = 'pending_payment'").get();
        await sendMessage(token, chatId,
          `📊 <b>Thống kê đơn hàng:</b>\n• Tổng đơn: ${totalRow?.cnt || 0}\n• Đã thanh toán: ${paidRow?.cnt || 0} (${formatVnd(paidRow?.sum || 0)})\n• Chờ thanh toán: ${pendRow?.cnt || 0}`
        );
        return { handled: true };
      }
    }

    // Tìm kiếm app theo từ khóa người dùng nhắn
    const q = stripAccents(text.replace(/^\/tim\s+/i, '').trim());
    if (q.length >= 2) {
      const allApps = await db.prepare(
        'SELECT slug, short_title, title, keywords, price_vnd FROM apps WHERE is_published = 1 ORDER BY sort_order ASC'
      ).all();
      const matched = allApps.filter((a) => {
        const hay = stripAccents(`${a.title} ${a.short_title} ${a.keywords}`);
        return hay.includes(q);
      }).slice(0, 8);

      if (matched.length) {
        const kb = matched.map((a) => [{
          text: `🔓 ${a.short_title || a.title} (${formatVnd(getEffectiveAppPrice(a, cfg))})`,
          callback_data: `buy:${a.slug}`
        }]);
        kb.push([{ text: '⬅️ Menu chính', callback_data: 'menu:home' }]);
        await sendMessage(token, chatId, `🔍 Kết quả cho "<b>${escHtml(text)}</b>":`, {
          reply_markup: { inline_keyboard: kb }
        });
        return { handled: true };
      }
    }

    const appCount = await getPublishedAppCount(db);
    await sendMainMenu(token, chatId, cfg, cleanBase, appCount);
    return { handled: true };
  }

  return { handled: false };
}

async function setupTelegramWebhook(db, baseUrl) {
  const cfg = await getPaymentConfig(db);
  if (!cfg.telegramBotToken) {
    return { ok: false, error: 'Vui lòng nhập Telegram Bot Token trước.' };
  }
  const me = await callTelegramApi(cfg.telegramBotToken, 'getMe', {});
  if (!me || !me.ok || !me.result) {
    return { ok: false, error: `Token Bot không hợp lệ: ${(me && me.description) || 'Lỗi Telegram'}` };
  }

  const botUsername = String(me.result.username || '').trim();
  let secret = cfg.telegramBotSecret;
  if (!secret) {
    secret = crypto.randomBytes(20).toString('hex');
  }

  const cleanBase = (baseUrl || getBaseUrl(null)).replace(/\/+$/, '');
  const webhookUrl = `${cleanBase}/api/telegram/webhook`;
  const hookRes = await callTelegramApi(cfg.telegramBotToken, 'setWebhook', {
    url: webhookUrl,
    secret_token: secret,
    allowed_updates: ['message', 'callback_query']
  });

  if (!hookRes || !hookRes.ok) {
    return { ok: false, error: `Không đăng ký được Webhook: ${(hookRes && hookRes.description) || 'Lỗi Telegram'}` };
  }

  await db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('telegram_bot_username', botUsername);
  await db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('telegram_bot_secret', secret);
  await db.flush();

  return { ok: true, botUsername, webhookUrl };
}

module.exports = {
  getBaseUrl,
  callTelegramApi,
  createOrderRecord,
  notifyTelegramOrderPaid,
  notifyAdminPendingOrder,
  notifyAdminUnlockRequest,
  notifyAdminNewFeedback,
  notifyAdminBookRequest,
  decideUnlockRequest,
  sendPendingRequestsReminder,
  handleTelegramUpdate,
  setupTelegramWebhook
};

'use strict';

const nodemailer = require('nodemailer');
const { getPaymentConfig, formatVnd } = require('./paymentService');

function extractEmail(raw) {
  const m = String(raw || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return m ? m[0].trim() : '';
}

function escHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatFromHeader(smtpFrom, smtpUser) {
  const from = String(smtpFrom || '').trim();
  const user = String(smtpUser || '').trim();
  if (from.includes('@')) return from;
  if (from) return `"${from.replace(/"/g, '')}" <${user}>`;
  return `"Tự học BS" <${user}>`;
}

async function resolveBonusDriveUrl(db, appSlug, payCfg) {
  const cfg = payCfg || (db ? await getPaymentConfig(db) : {});
  const slug = String(appSlug || '').trim();
  if (db && slug && slug !== '*') {
    try {
      const row = await db.prepare('SELECT book_drive_url FROM apps WHERE slug = ?').get(slug);
      if (row && row.book_drive_url && /^https?:\/\//i.test(String(row.book_drive_url).trim())) {
        return String(row.book_drive_url).trim();
      }
    } catch (e) { /* ignore */ }
  }
  const globalUrl = String((cfg && cfg.bonusDriveUrl) || '').trim();
  return /^https?:\/\//i.test(globalUrl) ? globalUrl : '';
}

function buildThankYouEmailContent({ order, driveUrl, magicUrl, payCfg }) {
  const appTitle = String((order && order.app_title) || 'Ứng dụng Tự học BS');
  const unlockKey = String((order && order.unlock_key) || '');
  const amountFmt = formatVnd(order && order.amount_vnd ? order.amount_vnd : 0);

  const rawSubject = String((payCfg && payCfg.emailThankYouSubject) || '🎁 Cảm ơn bạn đã mở khóa {app_title} — Mã mở khóa & Quà tặng Sách dịch');
  const subject = rawSubject
    .replace(/\{app_title\}/g, appTitle)
    .replace(/\{unlock_key\}/g, unlockKey);

  const thankNote = String((payCfg && payCfg.emailThankYouNote) || 'Chân thành cảm ơn bạn đã tin tưởng và ủng hộ Tự học BS! Chúc bạn học tập thật hiệu quả và ứng dụng tốt trong thực hành lâm sàng.');

  const driveSectionText = driveUrl
    ? `\n🎁 QUÀ TẶNG SÁCH DỊCH TIẾNG VIỆT (Google Drive):\nLink tải: ${driveUrl}\n`
    : '';

  const text =
    `Xin chào,\n\n` +
    `${thankNote}\n\n` +
    `📘 Ứng dụng đã mở khóa: ${appTitle}\n` +
    `💰 Số tiền: ${amountFmt}\n` +
    `🔑 Mã mở khóa của bạn: ${unlockKey}\n` +
    `🚀 Link mở khóa nhanh trên Web: ${magicUrl}\n` +
    driveSectionText +
    `\nTrân trọng,\nTự học BS`;

  const driveButtonHtml = driveUrl
    ? `<div style="margin:18px 0;padding:16px;background:#ecfdf5;border:1px solid #86efac;border-radius:8px;">
        <div style="font-weight:700;color:#166534;margin-bottom:6px;">🎁 Quà tặng kèm: Kho Sách dịch tiếng Việt (Google Drive)</div>
        <div style="font-size:13px;color:#15803d;margin-bottom:12px;">Bạn được tặng quyền tải bản sách dịch tiếng Việt từ thư mục Google Drive bên dưới:</div>
        <a href="${escHtml(driveUrl)}" target="_blank" rel="noopener" style="display:inline-block;padding:11px 18px;background:#16a34a;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:700;">📥 Mở &amp; Tải Sách dịch (Google Drive) ↗</a>
      </div>`
    : '';

  const html = `
  <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#f8fafc;color:#0f2942;">
    <div style="background:#ffffff;border-radius:12px;padding:24px;border:1px solid #dbe4ee;border-top:4px solid #0d7377;">
      <h2 style="margin:0 0 10px;color:#0f4c81;font-size:20px;">🎉 Cảm ơn bạn đã ủng hộ Tự học BS!</h2>
      <p style="margin:0 0 16px;line-height:1.6;color:#334155;">${escHtml(thankNote)}</p>

      <div style="background:#f1f5f9;border-radius:8px;padding:14px 16px;margin-bottom:16px;">
        <div style="margin-bottom:6px;"><strong>📘 Ứng dụng:</strong> ${escHtml(appTitle)}</div>
        <div style="margin-bottom:6px;"><strong>💰 Thanh toán:</strong> ${escHtml(amountFmt)}</div>
        <div><strong>🔑 Mã mở khóa:</strong> <code style="background:#e0f2fe;color:#0369a1;padding:3px 8px;border-radius:4px;font-size:15px;font-weight:700;">${escHtml(unlockKey)}</code></div>
      </div>

      <div style="margin:14px 0;">
        <a href="${escHtml(magicUrl)}" target="_blank" rel="noopener" style="display:inline-block;padding:11px 18px;background:#0d7377;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:700;">🚀 Bấm để mở khóa 100% App trên Web ↗</a>
      </div>

      ${driveButtonHtml}

      <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;">
      <p style="margin:0;font-size:12px;color:#64748b;">Email được gửi tự động từ hệ thống Tự học BS. Bạn có thể lưu lại mã <strong>${escHtml(unlockKey)}</strong> để mở khóa trên các thiết bị khác.</p>
    </div>
  </div>`;

  return { subject, text, html };
}

async function sendOrderThankYouEmail(db, order, baseUrl) {
  if (!order) return { sent: false, reason: 'no_order' };
  const to = extractEmail(order.customer_contact);
  if (!to) return { sent: false, reason: 'no_email' };

  const payCfg = await getPaymentConfig(db);
  if (!payCfg.smtpUser || !payCfg.smtpPass) {
    return { sent: false, reason: 'smtp_not_configured' };
  }

  const cleanBase = String(baseUrl || process.env.PUBLIC_BASE_URL || 'https://tu-hoc-bs.onrender.com').replace(/\/+$/, '');
  const magicUrl = `${cleanBase}/api/paywall/magic/${encodeURIComponent(order.unlock_key)}`;
  const driveUrl = await resolveBonusDriveUrl(db, order.app_slug, payCfg);
  const { subject, text, html } = buildThankYouEmailContent({ order, driveUrl, magicUrl, payCfg });

  const port = Number(payCfg.smtpPort) || 465;
  const transporter = nodemailer.createTransport({
    host: payCfg.smtpHost || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: {
      user: payCfg.smtpUser,
      pass: payCfg.smtpPass
    }
  });

  const from = formatFromHeader(payCfg.smtpFrom, payCfg.smtpUser);
  await transporter.sendMail({ from, to, subject, text, html });

  if (db && order.id) {
    await db.prepare('UPDATE app_orders SET email_sent_at = CURRENT_TIMESTAMP WHERE id = ?').run(order.id);
    await db.flush();
  }

  return { sent: true, to, driveUrl };
}

async function sendTestEmail(db, toEmail, baseUrl) {
  const cleanTo = extractEmail(toEmail);
  if (!cleanTo) return { sent: false, error: 'Email nhận thử không hợp lệ.' };

  const payCfg = await getPaymentConfig(db);
  if (!payCfg.smtpUser || !payCfg.smtpPass) {
    return { sent: false, error: 'Vui lòng điền SMTP User (Gmail) và SMTP Password (App Password) trước.' };
  }

  const cleanBase = String(baseUrl || process.env.PUBLIC_BASE_URL || 'https://tu-hoc-bs.onrender.com').replace(/\/+$/, '');
  const sampleOrder = {
    app_slug: '*',
    app_title: 'Combo Toàn bộ Ứng dụng (Email thử nghiệm)',
    amount_vnd: payCfg.comboPriceVnd || 199000,
    unlock_key: 'THTEST99',
    customer_contact: cleanTo
  };
  const driveUrl = await resolveBonusDriveUrl(db, '*', payCfg);
  const { subject, text, html } = buildThankYouEmailContent({
    order: sampleOrder,
    driveUrl,
    magicUrl: cleanBase,
    payCfg
  });

  const port = Number(payCfg.smtpPort) || 465;
  const transporter = nodemailer.createTransport({
    host: payCfg.smtpHost || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: {
      user: payCfg.smtpUser,
      pass: payCfg.smtpPass
    }
  });

  const from = formatFromHeader(payCfg.smtpFrom, payCfg.smtpUser);
  await transporter.sendMail({ from, to: cleanTo, subject, text, html });
  return { sent: true, to: cleanTo, driveUrl };
}

async function sendPasswordResetEmail(db, toEmail, resetUrl) {
  const to = extractEmail(toEmail);
  if (!to) return { sent: false, reason: 'no_email' };
  const payCfg = await getPaymentConfig(db);
  if (!payCfg.smtpUser || !payCfg.smtpPass) return { sent: false, reason: 'smtp_not_configured' };
  const port = Number(payCfg.smtpPort) || 465;
  const transporter = nodemailer.createTransport({
    host: payCfg.smtpHost || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user: payCfg.smtpUser, pass: payCfg.smtpPass }
  });
  const from = formatFromHeader(payCfg.smtpFrom, payCfg.smtpUser);
  const safeUrl = escHtml(resetUrl);
  await transporter.sendMail({
    from,
    to,
    subject: '🔑 Đặt lại mật khẩu tài khoản Tự học BS',
    text: `Bạn (hoặc ai đó) vừa yêu cầu đặt lại mật khẩu. Mở liên kết sau (hiệu lực 60 phút):\n${resetUrl}\n\nNếu không phải bạn, hãy bỏ qua email này.`,
    html: `<p>Bạn (hoặc ai đó) vừa yêu cầu đặt lại mật khẩu tài khoản <b>Tự học BS</b>.</p><p><a href="${safeUrl}" style="display:inline-block;padding:10px 18px;background:#0d7377;color:#fff;border-radius:6px;text-decoration:none;font-weight:700;">Đặt lại mật khẩu</a></p><p style="font-size:13px;color:#64748b;">Liên kết có hiệu lực 60 phút. Nếu không phải bạn, hãy bỏ qua email này.</p>`
  });
  return { sent: true, to };
}

module.exports = {
  sendPasswordResetEmail,
  extractEmail,
  resolveBonusDriveUrl,
  buildThankYouEmailContent,
  sendOrderThankYouEmail,
  sendTestEmail
};

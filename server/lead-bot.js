// Яндекс Cloud Functions (Node.js 18+): заявки с сайта → Telegram-бот
// Переменные окружения функции: BOT_TOKEN (токен от @BotFather), CHAT_ID (ваш Telegram ID)

const ALLOWED_ORIGINS = ['https://daiki20.github.io'];
const FORMS = { 'lead-1': 'после кейсов', 'lead-2': 'после цен', 'lead-3': 'в конце страницы' };

const esc = (s) => String(s || '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const clip = (s, n) => String(s || '').trim().slice(0, n);

const headers = (origin) => ({
  'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json; charset=utf-8',
});

const reply = (origin, statusCode, data) => ({ statusCode, headers: headers(origin), body: JSON.stringify(data) });

module.exports.handler = async (event) => {
  const origin = (event.headers && (event.headers.Origin || event.headers.origin)) || '';
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: headers(origin), body: '' };
  if (event.httpMethod !== 'POST') return reply(origin, 405, { ok: false, error: 'method' });
  if (!ALLOWED_ORIGINS.includes(origin)) return reply(origin, 403, { ok: false, error: 'origin' });

  let data;
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : (event.body || '');
    data = JSON.parse(raw);
  } catch (e) {
    return reply(origin, 400, { ok: false, error: 'json' });
  }

  // Защита от ботов: скрытое поле должно остаться пустым
  if (data.website) return reply(origin, 200, { ok: true });

  const name = clip(data.name, 80);
  const phoneRaw = clip(data.phone, 30);
  const digits = phoneRaw.replace(/\D/g, '');
  const budget = clip(data.budget, 40);
  const messenger = data.messenger === 'WhatsApp' ? 'WhatsApp' : 'Telegram';
  const form = FORMS[data.form] || 'сайт';

  if (!name || digits.length < 10 || digits.length > 15 || !budget) {
    return reply(origin, 400, { ok: false, error: 'fields' });
  }

  const intl = digits.length === 11 && digits[0] === '8' ? `7${digits.slice(1)}` : digits;
  const wa = { text: 'Написать в WhatsApp', url: `https://wa.me/${intl}` };
  const tg = { text: 'Написать в Telegram', url: `https://t.me/+${intl}` };
  const buttons = messenger === 'WhatsApp' ? [[wa], [tg]] : [[tg], [wa]];
  const time = new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow', dateStyle: 'short', timeStyle: 'short' });

  const text = [
    '<b>Новая заявка с сайта</b>',
    '',
    `<b>Имя:</b> ${esc(name)}`,
    `<b>Телефон:</b> +${esc(intl)}`,
    `<b>Бюджет:</b> ${esc(budget)}`,
    `<b>Где написать:</b> ${esc(messenger)}`,
    '',
    `<i>Форма ${esc(form)} · ${esc(time)} МСК</i>`,
  ].join('\n');

  try {
    const res = await fetch(`https://api.telegram.org/bot${process.env.BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: process.env.CHAT_ID,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        reply_markup: { inline_keyboard: buttons },
      }),
    });
    const out = await res.json();
    if (!out.ok) return reply(origin, 502, { ok: false, error: 'telegram' });
  } catch (e) {
    return reply(origin, 502, { ok: false, error: 'network' });
  }

  return reply(origin, 200, { ok: true });
};

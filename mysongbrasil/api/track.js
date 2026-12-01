const ALLOWED_EVENTS = new Set([
  'visit',
  'whatsapp',
  'call',
  'maps',
  'field_view',
  'order_click',
]);

function parseUserAgent(ua = '') {
  const device = /Mobile|Android|iPhone|iPad/i.test(ua) ? 'Celular' : 'Computador';
  let os = 'Desconhecido';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/iPhone|iPad|iOS/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Desconhecido';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  return `${device} • ${os} • ${browser}`;
}

function parseCookies(cookieHeader = '') {
  return Object.fromEntries(
    cookieHeader
      .split(';')
      .map((c) => c.trim().split('='))
      .filter(([k]) => k)
      .map(([k, ...v]) => [k, v.join('=')])
  );
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).end();
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).end();
    }
  }

  const { event, button, field, fieldName } = body || {};
  if (!ALLOWED_EVENTS.has(event)) {
    return res.status(400).end();
  }

  if (event === 'field_view') {
    if (!Number.isInteger(field) || field < 1 || field > 10) {
      return res.status(400).end();
    }
  }

  const cookies = parseCookies(req.headers.cookie || '');
  if (event === 'visit') {
    if (cookies.vt === '1') {
      return res.status(204).end();
    }
    res.setHeader('Set-Cookie', 'vt=1; Path=/; HttpOnly; SameSite=Lax; Max-Age=1800');
  }

  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) {
    return res.status(204).end();
  }

  const ua = req.headers['user-agent'] || '';
  const lang = (req.headers['accept-language'] || 'N/A').split(',')[0];
  const country = req.headers['x-vercel-ip-country'] || 'N/A';
  const referer = req.headers.referer || 'Direto';
  const timestamp = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'Europe/Dublin',
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(new Date());

  let title = '👀 Nova Visita no Site';
  let color = 0x3e63dd;
  const fields = [
    { name: 'Dispositivo / SO / Navegador', value: parseUserAgent(ua), inline: false },
    { name: 'País', value: country, inline: true },
    { name: 'Idioma', value: lang, inline: true },
    { name: 'Horário (Europe/Dublin)', value: timestamp, inline: true },
  ];

  if (event === 'visit') {
    fields.push({ name: 'Origem / Referer', value: referer, inline: false });
  } else if (event === 'field_view') {
    title = `📝 Cliente visualizou campo ${field}`;
    fields.unshift({
      name: 'Campo',
      value: fieldName ? `${field} — ${String(fieldName).slice(0, 60)}` : `Campo ${field}`,
      inline: false,
    });
  } else if (event === 'order_click') {
    title = '🛒 Cliente clicou em Criar Música';
  } else {
    title = `📲 Clique em ${event}`;
    if (button) {
      fields.push({ name: 'Botão', value: String(button).slice(0, 100), inline: true });
    }
  }

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        embeds: [{ title, color, fields }],
      }),
    });
  } catch {
    // Silencioso para não expor falhas ao cliente
  }

  return res.status(204).end();
}

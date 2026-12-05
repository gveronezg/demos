// Netlify Function v2 — POST /api/track
// O segredo vem SOMENTE da variável de ambiente DISCORD_WEBHOOK (painel da Netlify). Nunca escreva o valor aqui.

// TROQUE pelos seus domínios (o Origin do navegador precisa estar nesta lista)
const ORIGINS = ["https://SEU-SITE.netlify.app", "https://SEU-DOMINIO.com.br"];

// evento → [título, cor]
const EVENTS = {
  visit: ["👀 Nova visita", 0x8e4dff],
  whatsapp: ["💬 Clique no WhatsApp", 0x25d366],
  call: ["📞 Clique em ligar", 0x3b82f6],
  maps: ["📍 Clique no mapa", 0xef4444],
  buy_click: ["🎯 Clique em Criar Música", 0xff7ad9],
  order_click: ["🛒 Pedido enviado para conferência", 0xf4c46d],
  field_view: ["📝 Etapa do formulário", 0x7cc4ff],
};
// field_view dispara 1 evento por etapa; para não lotar o Discord só avisamos nestas etapas (1 = início, 10 = última)
const FIELD_VIEW_NOTIFY = [1, 10];

const cut = (v, n = 200) => String(v ?? "").slice(0, n);
const num = (v, max) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
const reply = (status) => new Response(null, { status });

export default async (req, context) => {
  if (req.method !== "POST" || !ORIGINS.includes(req.headers.get("origin"))) return reply(403);

  let d;
  try { d = await req.json(); } catch { return reply(400); }
  if (!d || typeof d !== "object" || typeof d.event !== "string" || !Object.hasOwn(EVENTS, d.event)) return reply(400);

  if (d.event === "field_view" && !FIELD_VIEW_NOTIFY.includes(Number(d.field))) return reply(204);

  const hook = Netlify.env.get("DISCORD_WEBHOOK");
  if (!hook) {
    console.error("DISCORD_WEBHOOK não configurada");
    return reply(500);
  }

  const geo = context?.geo;
  const place = [geo?.city, geo?.country?.code].filter(Boolean).join(", ") || "—";
  const [title, color] = EVENTS[d.event];
  const f = (name, value, inline = true) => ({ name, value: cut(value) || "—", inline });

  const fields = [
    f("📍 Local", place),
    f("🌐 Idioma do site", d.extra),
    f("⏱️ Tempo", num(d.secs, 86400) + "s"),
    f("📜 Scroll", num(d.scroll, 100) + "%"),
    f("🖥️ Tela / idioma do navegador", cut(d.screen, 20) + " · " + cut(d.lang, 20)),
    f("🔗 Referrer", d.ref || "direto"),
    f("📱 User agent", d.ua || req.headers.get("user-agent"), false),
  ];
  if (d.button) fields.splice(2, 0, f("🔘 Botão", d.button));
  if (d.field) fields.splice(2, 0, f("📝 Etapa", cut(d.field, 5) + (d.fieldName ? " — " + cut(d.fieldName, 60) : "")));

  try {
    const res = await fetch(hook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        allowed_mentions: { parse: [] },
        embeds: [{ title, color, timestamp: new Date().toISOString(), fields }],
      }),
    });
    if (!res.ok) console.error("Discord respondeu", res.status);
  } catch {
    console.error("Falha ao chamar o Discord");
  }
  return reply(204);
};

export const config = {
  path: "/api/track",
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};

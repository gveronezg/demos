// Netlify Function v2 — POST /api/notify  (pedido confirmado no site → aviso no Discord)
// O segredo vem SOMENTE da variável de ambiente DISCORD_WEBHOOK_PEDIDOS (painel da Netlify). Nunca escreva o valor aqui.
// ATENÇÃO: este aviso contém dados pessoais (nome, e-mail, WhatsApp). Use um canal PRIVADO do Discord.

// TROQUE pelos seus domínios (o Origin do navegador precisa estar nesta lista)
const ORIGINS = ["https://SEU-SITE.netlify.app", "https://SEU-DOMINIO.com.br"];

// campo do formulário → [rótulo no Discord, obrigatório, tamanho máximo]
const FIELDS = {
  nome_destinatario: ["🎁 Homenageado", true, 50],
  destinatario: ["💞 Relação", true, 60],
  momentos_especiais: ["✨ Momentos especiais", true, 700],
  qualidades_destinatario: ["🌟 Qualidades", true, 500],
  mensagem_principal: ["💬 Mensagem principal", true, 500],
  estilo_musical: ["🎼 Estilo musical", true, 60],
  voz_cantor: ["🎤 Voz do cantor", true, 60],
  detalhes_musicais: ["📝 Detalhes musicais", false, 500],
  nome: ["🙋 Cliente", true, 100],
  email: ["📧 E-mail", true, 120],
  celular: ["📱 WhatsApp", true, 20],
};

const reply = (status) => new Response(null, { status });

export default async (req, context) => {
  if (req.method !== "POST" || !ORIGINS.includes(req.headers.get("origin"))) return reply(403);

  let d;
  try { d = await req.json(); } catch { return reply(400); }
  if (!d || typeof d !== "object") return reply(400);

  const fields = [];
  for (const [key, [label, required, max]] of Object.entries(FIELDS)) {
    const v = typeof d[key] === "string" ? d[key].trim().slice(0, max) : "";
    if (required && !v) return reply(400);
    fields.push({ name: label, value: v || "—", inline: v.length <= 40 });
  }

  const hook = Netlify.env.get("DISCORD_WEBHOOK_PEDIDOS");
  if (!hook) {
    console.error("DISCORD_WEBHOOK_PEDIDOS não configurada");
    return reply(500);
  }

  const geo = context?.geo;
  const place = [geo?.city, geo?.country?.code].filter(Boolean).join(", ") || "—";
  fields.push({ name: "🌐 Idioma do site", value: String(d.idioma ?? "").slice(0, 10) || "—", inline: true });
  fields.push({ name: "📍 Local", value: place, inline: true });

  try {
    const res = await fetch(hook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        allowed_mentions: { parse: [] },
        embeds: [{ title: "🛒 Novo pedido — aguardando pagamento", color: 0xff7ad9, timestamp: new Date().toISOString(), fields }],
      }),
    });
    if (!res.ok) console.error("Discord respondeu", res.status);
  } catch {
    console.error("Falha ao chamar o Discord");
  }
  return reply(204);
};

export const config = {
  path: "/api/notify",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};

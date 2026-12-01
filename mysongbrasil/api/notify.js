function truncate(val, max = 1024) {
  const str = val == null ? '' : String(val).trim();
  return str ? str.slice(0, max) : '-';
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
      body = {};
    }
  }
  const d = body || {};

  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (webhookUrl) {
    const fields = [
      { name: 'Homenageado', value: truncate(d.nome_destinatario), inline: true },
      { name: 'Relação', value: truncate(d.destinatario), inline: true },
      {
        name: 'Estilo / Voz',
        value: truncate(`${d.estilo_musical || '-'} • ${d.voz_cantor || '-'}`),
        inline: false,
      },
      { name: 'Momentos', value: truncate(d.momentos_especiais), inline: false },
      { name: 'Qualidades', value: truncate(d.qualidades_destinatario), inline: false },
      { name: 'Mensagem', value: truncate(d.mensagem_principal), inline: false },
      { name: 'Detalhes', value: truncate(d.detalhes_musicais), inline: false },
      {
        name: 'Cliente',
        value: truncate(`${d.nome || '-'} | ${d.email || '-'} | ${d.celular || '-'}`),
        inline: false,
      },
    ];

    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          embeds: [
            {
              title: '🎵 Novo Pedido MySong',
              color: 0x3e63dd,
              fields,
            },
          ],
        }),
      });
    } catch {
      // Falha não bloqueia o pagamento
    }
  }

  return res.status(200).json({ ok: true });
}


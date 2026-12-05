/* Rastreamento: envia eventos para /api/track (mesma origem). Não contém nenhum segredo. */
(() => {
  const t0 = Date.now();
  const lang = () => document.documentElement.lang;
  let maxScroll = 0;

  const onScroll = () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    maxScroll = Math.max(maxScroll, h > 0 ? Math.min(100, Math.round((scrollY / h) * 100)) : 100);
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const send = (event, extra) => {
    try {
      const json = JSON.stringify({
        event, extra, scroll: maxScroll, secs: Math.round((Date.now() - t0) / 1000),
        ua: navigator.userAgent, lang: navigator.language, screen: screen.width + "x" + screen.height, ref: document.referrer,
      });
      navigator.sendBeacon("/api/track", new Blob([json], { type: "application/json" }));
    } catch (e) {}
  };

  // Visita: uma vez por sessão, após 1,2 s
  let seen = false;
  try { seen = !!sessionStorage.getItem("visit"); } catch (e) {}
  if (!seen) setTimeout(() => {
    try { sessionStorage.setItem("visit", "1"); } catch (e) {}
    send("visit", lang());
  }, 1200);

  // Cliques (delegação: continua valendo depois da troca de idioma)
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    const ev = a.matches("[data-wa]") ? "whatsapp"
      : a.matches('[href^="tel:"]') ? "call"
      : a.matches('[href*="google.com/maps"]') ? "maps" : null;
    if (ev) send(ev, lang());
  });
})();

// Eckonomia: serve o site estático e conta utilizações das calculadoras, sem cookies nem dados pessoais.
// Cada evento guarda só: página, ação e país (do Cloudflare). Não guarda IP, nem identificadores.
const PAGES = /^[a-z0-9-]{1,40}(\/[a-z0-9-]{1,60})?$/;
const ACTIONS = new Set(["uso", "guardar", "pdf", "partilhar", "fatura", "repor"]);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/evento") return evento(request, env);
    if (url.pathname === "/api/estatisticas") return estatisticas(url, env);
    return env.ASSETS.fetch(request);
  },
};

async function evento(request, env) {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  let body = {};
  try { body = JSON.parse((await request.text()).slice(0, 300)); } catch { return new Response(null, { status: 400 }); }
  const p = String(body.p || ""), a = String(body.a || "");
  if (!PAGES.test(p) || !ACTIONS.has(a)) return new Response(null, { status: 400 });
  try { env.EVENTOS?.writeDataPoint({ blobs: [p, a, request.cf?.country || ""], doubles: [1], indexes: [p] }); } catch {}
  return new Response(null, { status: 204 });
}

// Resumo dos últimos 30 dias, protegido por uma chave. Precisa de dois segredos no Cloudflare:
// CF_ACCOUNT_ID e CF_API_TOKEN (token com permissão "Account Analytics: Read"), e STATS_KEY.
async function estatisticas(url, env) {
  if (!env.STATS_KEY || url.searchParams.get("chave") !== env.STATS_KEY) return new Response("Não autorizado", { status: 401 });
  if (!env.CF_ACCOUNT_ID || !env.CF_API_TOKEN) return new Response("Faltam os segredos CF_ACCOUNT_ID e CF_API_TOKEN", { status: 500 });
  const sql = "SELECT blob1 AS pagina, blob2 AS acao, SUM(_sample_interval) AS total FROM eckonomia_eventos WHERE timestamp > NOW() - INTERVAL '30' DAY GROUP BY pagina, acao ORDER BY total DESC";
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/analytics_engine/sql`, { method: "POST", headers: { Authorization: `Bearer ${env.CF_API_TOKEN}` }, body: sql });
  const data = await r.json().catch(() => ({}));
  const rows = (data.data || []).map(x => `<tr><td>${x.pagina}</td><td>${x.acao}</td><td style="text-align:right">${x.total}</td></tr>`).join("");
  return new Response(`<!DOCTYPE html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Estatísticas Eckonomia</title><body style="font-family:system-ui;max-width:640px;margin:24px auto;padding:0 12px"><h1>Utilização nos últimos 30 dias</h1><table style="width:100%;border-collapse:collapse"><tr><th align="left">Página</th><th align="left">Ação</th><th align="right">Total</th></tr>${rows || "<tr><td colspan=3>Ainda sem dados.</td></tr>"}</table></body>`, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

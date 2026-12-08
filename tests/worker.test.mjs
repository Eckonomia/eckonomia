import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
const mkEnv = () => { const pts = []; return { pts, EVENTOS: { writeDataPoint: d => pts.push(d) }, ASSETS: { fetch: () => new Response("asset") } }; };
const post = body => new Request("https://eckonomia.pt/api/evento", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) });
test("conta um evento válido", async () => {
  const env = mkEnv(); const r = await worker.fetch(post({ p: "carro-eletrico", a: "pdf" }), env);
  assert.equal(r.status, 204); assert.deepEqual(env.pts[0].blobs.slice(0, 2), ["carro-eletrico", "pdf"]);
});
test("aceita páginas dos guias", async () => { const env = mkEnv(); assert.equal((await worker.fetch(post({ p: "guias/quantos-paineis-solares", a: "uso" }), env)).status, 204); });
test("recusa dados inválidos sem gravar", async () => {
  const env = mkEnv();
  for (const b of [{ p: "<script>", a: "pdf" }, { p: "x", a: "apagar" }, "não é json", { p: "a".repeat(200), a: "uso" }]) assert.equal((await worker.fetch(post(b), env)).status, 400);
  assert.equal((await worker.fetch(new Request("https://eckonomia.pt/api/evento"), env)).status, 405);
  assert.equal(env.pts.length, 0);
});
test("o resto vai para o site estático", async () => { assert.equal(await (await worker.fetch(new Request("https://eckonomia.pt/index.html"), mkEnv())).text(), "asset"); });
test("estatísticas pedem chave", async () => { assert.equal((await worker.fetch(new Request("https://eckonomia.pt/api/estatisticas"), { ...mkEnv(), STATS_KEY: "x" })).status, 401); });

// Testes automáticos dos cálculos partilhados. Correr com: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

// Carregar common.js como no navegador, com um "window" mínimo
const ctx = { window: {}, document: { readyState: "complete", querySelectorAll: () => [], addEventListener() {} }, console };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../public/common.js"), "utf8"), ctx);
const K = ctx.window.K;
const S = require("../public/solar.js");
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} não está a ±${tol} de ${b}`);

test("fatura: 250 kWh a 6,9 kVA bate com a fatura publicada (63,72 €)", () => {
  near(K.bill({ kwh: 250 }).total, 63.72, 0.02, "total");
});

test("fatura: IVA a 6% só nos primeiros 200 kWh até 6,9 kVA", () => {
  const b = K.bill({ kwh: 150 });
  // 150 kWh × 0,1711 + CAV a 6%; potência, IEC e DGEG a 23%
  const esperado = (150 * 0.1711 + 2.85) * 1.06 + (0.3659 * 30 + 0.15 + 0.07) * 1.23;
  near(b.total, esperado, 0.001, "150 kWh");
});

test("fatura: família numerosa tem 300 kWh a 6%", () => {
  const a = K.bill({ kwh: 300 }).total, b = K.bill({ kwh: 300, numerosa: true }).total;
  near(a - b, 100 * 0.1711 * 0.17, 0.001, "diferença");
});

test("fatura: acima de 6,9 kVA não há IVA reduzido na energia", () => {
  const b = K.bill({ kwh: 300, kva: 10.35 });
  const esperado = 2.85 * 1.06 + (300 * 0.1711 + 0.5397 * 30 + 0.3 + 0.07) * 1.23;
  near(b.total, esperado, 0.001, "10,35 kVA");
});

test("fatura: casos extremos", () => {
  const zero = K.bill({ kwh: 0 }).total;
  near(zero, 2.85 * 1.06 + (0.3659 * 30 + 0.07) * 1.23, 0.001, "consumo zero paga só fixos");
  assert.equal(K.bill({ kwh: -50 }).total, zero, "consumo negativo conta como zero");
  assert.ok(isFinite(K.bill({ kwh: 1e6, kva: 20.7 }).total), "consumo enorme dá número finito");
  // potência desconhecida usa 6,9 kVA
  near(K.bill({ kwh: 100, kva: 7.7 }).pot, 0.3659 * 30, 1e-9, "potência desconhecida");
});

test("fatura: a conta cresce sempre com o consumo", () => {
  let prev = -1;
  for (let k = 0; k <= 1000; k += 25) { const t = K.bill({ kwh: k }).total; assert.ok(t > prev, `${k} kWh`); prev = t; }
});

test("custo extra: carregar um carro custa mais quando já se passa dos 200 kWh", () => {
  const baixo = K.extraCost(50, 100), alto = K.extraCost(250, 100);
  assert.ok(alto > baixo);
  near(alto, 100 * (0.1711 + 0.001) * 1.23, 0.001, "acima de 200 kWh tudo a 23%");
});

test("autoconsumo sem bateria (E-REDES): forma da curva", () => {
  assert.equal(S.cover(0), 0);
  near(S.cover(0.1), 0.1, 0.001, "produção pequena é toda aproveitada");
  near(S.cover(1), 0.438, 0.001, "produção = consumo");
  for (let r = 0; r < 4; r += 0.05) assert.ok(S.cover(r + 0.05) >= S.cover(r) - 1e-12, `cresce em r=${r}`);
  assert.ok(S.cover(10) < 0.5, "sem bateria nunca passa de metade");
  for (let r = 0.05; r < 4; r += 0.05) assert.ok(S.cover(r) <= r + 1e-9, `não cobre mais do que produz (r=${r})`);
});

test("autoconsumo com bateria: nunca pior do que sem, cresce com a bateria, limitado a 100%", () => {
  for (const r of [0.2, 0.5, 1, 1.5, 2.5]) {
    let prev = S.cover(r);
    for (const b of [0, 0.05, 0.1, 0.3, 0.6, 1, 1.5, 3]) {
      const c = S.coverBat(r, b);
      assert.ok(c >= prev - 1e-9, `cresce (r=${r}, b=${b})`); assert.ok(c <= 1 && c <= r + 1e-9, `limite (r=${r}, b=${b})`); prev = c;
    }
  }
});

test("época do ano: os pesos mensais têm média 1 ao longo do ano", () => {
  const D = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  near(S.SEAS.reduce((a, v, i) => a + v * D[i], 0) / 365, 1, 0.005, "média ponderada");
  assert.ok(S.SEAS[0] > 1.2 && S.SEAS[4] < 0.9, "inverno acima, primavera abaixo");
});

test("verificador: fatura real do mercado livre (30 dias, 4,6 kVA, 637 kWh líquidos, bónus) dá 126,33 €", () => {
  const r = K.checkBill({ days: 30, kva: 4.6, potDia: 0.373, parts: [{ kwh: 637, price: 0.1561 }], desconto: 7.10 });
  near(r.total, 126.33, 0.10, "total");
  near(r.k6, 200, 1e-9, "200 kWh a 6%");
  near(r.iva, 19.24, 0.05, "IVA");
});

test("verificador: com os preços regulados coincide com a fatura simulada", () => {
  const a = K.checkBill({ days: 30, kva: 6.9, potDia: K.TAR.pot["6.9"], parts: [{ kwh: 250, price: K.TAR.simples }] }).total;
  near(a, K.bill({ kwh: 250 }).total, 1e-9, "mesma conta");
});

test("verificador: bi-horária reparte os 200 kWh a 6% pelos dois períodos", () => {
  const r = K.checkBill({ days: 30, kva: 6.9, potDia: 0.3659, parts: [{ kwh: 150, price: 0.1143 }, { kwh: 250, price: 0.2045 }] });
  near(r.k6, 200, 1e-9, "200 kWh a 6%");
  const esperado = (200 / 400) * (150 * 0.1143 + 250 * 0.2045);
  near(r.base6 - 2.85, esperado, 1e-9, "base a 6% proporcional");
});

test("verificador: acima de 6,9 kVA tudo a 23% exceto a contribuição audiovisual", () => {
  const r = K.checkBill({ days: 30, kva: 10.35, potDia: 0.5, parts: [{ kwh: 300, price: 0.16 }] });
  near(r.base6, 2.85, 1e-9, "só CAV a 6%");
});

test("verificador: segunda fatura real (outro comercializador, potência a dobrar, encargo da tarifa social à parte) dá 97,67 €", () => {
  // 30 dias, 6,9 kVA, 386 kWh faturados menos 15 kWh de estimativa anulada por nota de crédito
  const r = K.checkBill({ days: 30, kva: 6.9, potDia: 0.3436 + 0.4003, parts: [{ kwh: 371, price: 0.1561 }], ts: 0.0020666 });
  near(r.total, 97.67, 0.30, "total");
});

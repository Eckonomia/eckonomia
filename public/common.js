// Funções partilhadas por todas as calculadoras
window.K = (() => {
  const $ = id => document.getElementById(id);
  const num = id => { const v = parseFloat(String($(id).value).replace(",", ".")); return isFinite(v) ? v : 0; };
  const eur = (v, d) => v.toLocaleString("pt-PT", { style: "currency", currency: "EUR", minimumFractionDigits: d ?? (Math.abs(v) >= 100 ? 0 : 2), maximumFractionDigits: d ?? (Math.abs(v) >= 100 ? 0 : 2) });
  const n = (v, d = 0) => v.toLocaleString("pt-PT", { minimumFractionDigits: d, maximumFractionDigits: d });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Preços de referência dos combustíveis (€/l): atualizar todas as semanas, junto com combustiveis.html.
  const REF = { gas: 1.81, die: 1.88, semana: "21 de dezembro de 2026" };

  // ===== Fatura de eletricidade (Portugal continental, BTN) =====
  // Tarifas transitórias ERSE, 4.º trimestre de 2026, sem IVA.
  const TAR = {
    simples: 0.1711, foraVazio: 0.2045, vazio: 0.1143,
    pot: { "3.45": 0.1917, "4.6": 0.2499, "5.75": 0.3079, "6.9": 0.3659, "10.35": 0.5397, "13.8": 0.7136, "17.25": 0.8875, "20.7": 1.0614 }
  };
  // kwh: consumo do mês; price: preço médio do kWh sem IVA; kva: potência contratada; numerosa: família numerosa.
  // IVA 6% nos primeiros 200 kWh (300 em famílias numerosas) até 6,9 kVA e na CAV; 23% no resto.
  // Potência, IEC (0,001 €/kWh) e taxa DGEG (0,07 €/mês) a 23%. Mês de 30 dias.
  function bill({ kwh, price = TAR.simples, kva = 6.9, numerosa = false, days = 30 }) {
    kwh = Math.max(kwh, 0);
    const lim = kva <= 6.9 ? (numerosa ? 300 : 200) * days / 30 : 0;
    const k6 = Math.min(kwh, lim), k23 = kwh - k6;
    const energy = kwh * price, pot = (TAR.pot[String(kva)] ?? TAR.pot["6.9"]) * days;
    const cav = 2.85, iec = 0.001 * kwh, dgeg = 0.07;
    const base6 = k6 * price + cav, base23 = k23 * price + pot + iec + dgeg;
    const iva = base6 * 0.06 + base23 * 0.23;
    return { total: base6 + base23 + iva, energy, pot, taxes: cav + iec + dgeg, iva };
  }
  // Fatura com os preços do SEU contrato (mercado livre ou regulado), para verificar uma fatura real.
  // parts: [{kwh, price}] (um para simples; vazio e fora de vazio na bi-horária). Preços sem IVA, já com tarifas de acesso.
  // desconto: descontos e bónus da fatura, sem IVA (número positivo), repartidos pelos kWh a 6% e a 23%.
  function checkBill({ days = 30, kva = 6.9, numerosa = false, potDia = 0, parts = [], desconto = 0, cav = 2.85, iec = 0.001, dgeg = 0.07, ts = 0 }) {
    const kwh = parts.reduce((a, p) => a + Math.max(p.kwh || 0, 0), 0);
    const energia = parts.reduce((a, p) => a + Math.max(p.kwh || 0, 0) * (p.price || 0), 0);
    const lim = kva <= 6.9 ? (numerosa ? 300 : 200) * days / 30 : 0;
    const f6 = kwh > 0 ? Math.min(kwh, lim) / kwh : 0;
    const pot = potDia * days, iecV = iec * kwh;
    // ts: encargo da tarifa social por kWh, que alguns comercializadores faturam à parte (segue o IVA da energia)
    const tsV = ts * kwh;
    const base6 = (energia - desconto + tsV) * f6 + cav;
    const base23 = (energia - desconto + tsV) * (1 - f6) + pot + iecV + dgeg;
    const iva6 = base6 * 0.06, iva23 = base23 * 0.23;
    return { kwh, energia, pot, iec: iecV, ts: tsV, cav, dgeg, desconto, k6: kwh * f6, base6, base23, iva6, iva23, iva: iva6 + iva23, total: base6 + base23 + iva6 + iva23 };
  }
  // Custo de acrescentar `extra` kWh a uma casa que já consome `base` kWh (com IVA).
  const extraCost = (base, extra, opts = {}) => bill({ ...opts, kwh: base + extra }).total - bill({ ...opts, kwh: base }).total;

  function bars(el, rows, fmt) {
    const max = Math.max(...rows.map(r => Math.abs(r.v)), 0.0001);
    el.innerHTML = rows.map(r => `<div class="bar"><div class="top"><span>${esc(r.n)}</span><b>${esc(fmt(r.v))}</b></div><div class="track"><div class="fill" style="width:${(Math.abs(r.v) / max * 100).toFixed(1)}%;background:${r.col}"></div></div>${r.sub ? `<div class="sub">${esc(r.sub)}</div>` : ""}</div>`).join("");
  }

  // Guarda os valores no navegador; valores no endereço (link partilhado) têm prioridade.
  function persist(key, ids) {
    const def = {}; ids.forEach(id => def[id] = $(id).value);
    try { const s = JSON.parse(localStorage.getItem(key) || "null"); if (s) ids.forEach(id => { if (s[id] != null) $(id).value = s[id]; }); } catch (e) {}
    try { const q = new URLSearchParams(location.search); ids.forEach(id => { if (q.has(id)) $(id).value = q.get(id); }); } catch (e) {}
    return {
      save() { try { const o = {}; ids.forEach(id => o[id] = $(id).value); localStorage.setItem(key, JSON.stringify(o)); } catch (e) {} },
      reset() { ids.forEach(id => $(id).value = def[id]); },
      link() { const q = new URLSearchParams(); ids.forEach(id => { if ($(id).value !== def[id]) q.set(id, $(id).value); }); const s = q.toString(); return location.origin + location.pathname + (s ? "?" + s : ""); }
    };
  }
  async function copy(text, msgEl) {
    try { await navigator.clipboard.writeText(text); msgEl.textContent = "Copiado."; } catch (e) { msgEl.textContent = text; }
  }

  // Partilhar e guardar em «A minha poupança».
  // get() devolve { title, summary, monthly } com monthly = poupança mensal em euros (ou null).
  // ===== Relatório em PDF, criado no próprio dispositivo =====
  let jspdfP = null;
  const loadJsPDF = () => jspdfP || (jspdfP = new Promise((ok, ko) => { const sc = document.createElement("script"); sc.src = "vendor/jspdf.umd.min.js"; sc.onload = () => ok(window.jspdf.jsPDF); sc.onerror = ko; document.head.append(sc); }));
  // As fontes base do PDF só têm o alfabeto latino: trocar símbolos que não existem nelas
  const clean = t => String(t ?? "").replace(/≈/g, "~").replace(/²/g, "2").replace(/³/g, "3").replace(/[→⟶]/g, "->").replace(/≤/g, "<=").replace(/≥/g, ">=").replace(/×/g, "x").replace(/−/g, "-").replace(/[\u00a0\u202f]/g, " ")
    .replace(/[^\x20-\x7e\u00a1-\u00ff€–—‘’“”•…]/g, "").replace(/[ \t]+/g, " ").trim();
  function formData() {
    const rows = [], seen = new Set();
    document.querySelectorAll("form input, form select, [data-pdf-form] input, [data-pdf-form] select").forEach(el => {
      if (el.type === "hidden" || el.type === "file" || el.closest("[hidden]") || !el.id || seen.has(el.id)) return;
      const lab = el.closest("label") || document.querySelector(`label[for="${el.id}"]`); if (!lab) return;
      let name = ""; lab.childNodes.forEach(nd => { if (nd.nodeType === 3 || (nd.nodeType === 1 && !nd.matches("input,select,span.tip,b[id]"))) name += nd.textContent; });
      let val = el.tagName === "SELECT" ? el.options[el.selectedIndex]?.text : el.type === "checkbox" ? (el.checked ? "Sim" : "Não") : el.value;
      name = clean(name).replace(/:$/, ""); if (!name || val === "") return; seen.add(el.id); rows.push([name, clean(val)]);
    });
    return rows;
  }
  function resultText() {
    const box = document.querySelector(".out, .res, [data-pdf-res]"); if (!box) return [];
    const hide = [...box.querySelectorAll("#acts, #cmsg, button, a[href^='retorno'], svg")].map(x => [x, x.style.display]);
    hide.forEach(([x]) => x.style.display = "none");
    // Os números com rótulo («Poupança por ano» + valor) ficam numa linha: "Poupança por ano: 785 €"
    const kp = [...box.querySelectorAll(".kp > div, .kpis > div")].map(d => { const b = d.querySelector("b"); return b ? clean(d.textContent.replace(b.textContent, "")) + ": " + clean(b.textContent) : clean(d.textContent); });
    const kpBoxes = [...box.querySelectorAll(".kp, .kpis")].map(x => [x, x.style.display]); kpBoxes.forEach(([x]) => x.style.display = "none");
    const txt = box.innerText;
    kpBoxes.forEach(([x, d]) => x.style.display = d);
    hide.forEach(([x, d]) => x.style.display = d);
    return [...txt.split("\n").map(clean).filter(Boolean), ...kp];
  }
  async function pdf(r, url) {
    const JsPDF = await loadJsPDF(), doc = new JsPDF({ unit: "mm", format: "a4" }), W = 210, M = 16, CW = W - 2 * M; let y = 0;
    const navy = [15, 39, 66], amber = [245, 166, 35], grey = [90, 100, 112];
    const page = () => { doc.addPage(); y = 18; };
    const need = h => { if (y + h > 280) page(); };
    const para = (t, size = 10, color = [20, 20, 20], style = "normal", gap = 1.5) => {
      doc.setFont("helvetica", style); doc.setFontSize(size); doc.setTextColor(...color);
      const lines = doc.splitTextToSize(clean(t), CW), lh = size * 0.42; need(lines.length * lh); doc.text(lines, M, y + lh * 0.8); y += lines.length * lh + gap;
    };
    const head = t => { y += 3; need(12); doc.setDrawColor(...amber); doc.setLineWidth(0.8); doc.line(M, y, M + 12, y); y += 4; para(t, 13, navy, "bold", 2); };
    doc.setFillColor(...navy); doc.rect(0, 0, W, 30, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(20); doc.setTextColor(255, 255, 255); doc.text("Eckonomia", M, 14);
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...amber); doc.text("Faça as contas. Poupe com confiança.", M, 21);
    doc.setTextColor(220, 228, 236); doc.text(clean(new Date().toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric" })), W - M, 14, { align: "right" });
    y = 40; para(r.title || document.title, 16, navy, "bold", 2);
    if (r.summary) para(r.summary, 11, [20, 20, 20], "normal", 2);
    if (r.img) { try { const h = Math.min(CW * (r.ratio || 0.56), 120), w2 = h / (r.ratio || 0.56); need(h + 4); doc.addImage(r.img, "JPEG", M + (CW - w2) / 2, y, w2, h); y += h + 4; } catch (e) {} }
    const res = resultText(); if (res.length) { head("Resultados"); res.forEach(l => para(l, 10)); }
    const data = formData();
    if (data.length) {
      head("Os seus dados");
      data.forEach(([k, v]) => { doc.setFontSize(10); const kl = doc.splitTextToSize(k, CW * 0.6), h = kl.length * 4.2 + 1.5; need(h);
        doc.setFont("helvetica", "normal"); doc.setTextColor(...grey); doc.text(kl, M, y + 3.4);
        doc.setFont("helvetica", "bold"); doc.setTextColor(20, 20, 20); doc.text(doc.splitTextToSize(v, CW * 0.38), W - M, y + 3.4, { align: "right" }); y += h; });
    }
    head("Rever ou alterar esta simulação");
    para("Abra este endereço para voltar a ver a simulação com os mesmos valores:", 10, grey);
    doc.setTextColor(...navy); doc.setFontSize(9); const ul = doc.splitTextToSize(url, CW); need(ul.length * 4); doc.textWithLink(ul[0], M, y + 3, { url }); if (ul.length > 1) doc.text(ul.slice(1), M, y + 7); y += ul.length * 4 + 2;
    para("Estimativa informativa com base nas tarifas e nos dados públicos indicados em eckonomia.pt/metodologia. Não substitui uma proposta de um instalador ou do seu comercializador.", 8.5, grey);
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(...grey); doc.setFont("helvetica", "normal"); doc.text("eckonomia.pt", M, 290); doc.text(`${i} / ${pages}`, W - M, 290, { align: "right" }); }
    const slug = (location.pathname.split("/").pop() || "simulacao").replace(/\.html$/, "") || "simulacao";
    doc.save(`eckonomia-${slug}-${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  // ===== Contador de utilização: sem cookies, sem identificadores; só página e ação =====
  const page = () => (location.pathname.replace(/^\/|\.html$/g, "").replace(/\/index$/, "").replace(/\/$/, "") || "index").slice(0, 100);
  const sent = new Set();
  function track(a, once) {
    if (once && sent.has(a)) return; sent.add(a);
    try { if (location.protocol === "https:") navigator.sendBeacon("/api/evento", JSON.stringify({ p: page(), a })); } catch (e) {}
  }
  // «uso»: a primeira vez que alguém mexe num campo da calculadora nesta visita
  document.addEventListener("input", e => { if (e.target.closest && e.target.closest("form, [data-pdf-form]")) track("uso", true); }, true);

  function actions(st, get) {
    const box = $("acts"); if (!box) return;
    box.innerHTML = `<button type="button" class="pri" data-a="save">Guardar em A minha poupança</button><button type="button" data-a="pdf">Descarregar PDF</button><button type="button" data-a="share">Partilhar</button><button type="button" data-a="reset">Repor valores</button>`;
    const msg = $("cmsg");
    box.addEventListener("click", async e => {
      const a = e.target.closest("button")?.dataset.a; if (!a) return;
      const r = get(), url = st.link();
      track({ save: "guardar", pdf: "pdf", share: "partilhar", reset: "repor" }[a] || "uso");
      if (a === "reset") { st.reset(); document.querySelector("form")?.dispatchEvent(new Event("input", { bubbles: true })); msg.textContent = "Valores de referência repostos."; }
      if (a === "save") {
        try {
          const list = JSON.parse(localStorage.getItem("eck-saved") || "[]");
          list.unshift({ t: new Date().toLocaleDateString("pt-PT"), page: document.title, title: r.title, summary: r.summary, monthly: r.monthly, url });
          localStorage.setItem("eck-saved", JSON.stringify(list.slice(0, 30)));
          msg.innerHTML = `Guardado. <a href="minha-poupanca" style="color:var(--y)">Ver A minha poupança →</a>`;
        } catch (err) { msg.textContent = "Não foi possível guardar neste navegador."; }
      }
      if (a === "pdf") {
        msg.textContent = "A preparar o PDF…";
        try { await pdf(r, url); msg.textContent = "PDF descarregado."; } catch (err) { msg.textContent = "Não foi possível criar o PDF neste navegador."; }
      }
      if (a === "share") {
        const text = `${r.summary} Faça a sua conta: ${url}`;
        if (navigator.share) { try { await navigator.share({ title: r.title, text: r.summary, url }); return; } catch (err) { if (err.name === "AbortError") return; } }
        msg.innerHTML = `<a href="https://wa.me/?text=${encodeURIComponent(text)}" style="color:var(--y)">Enviar por WhatsApp</a> · <a href="#" id="cpl" style="color:var(--y)">Copiar link</a>`;
        $("cpl").addEventListener("click", ev => { ev.preventDefault(); copy(url, msg); });
      }
    });
  }
  return { $, num, eur, n, esc, bars, persist, copy, actions, track, TAR, REF, bill, checkBill, extraCost };
})();
// Rótulos das tabelas empilhadas no telemóvel
(() => { const f = () => { for (const c of document.querySelectorAll('.stack td:not([data-l])')) { let i = 0, p = c; while (p = p.previousElementSibling) i += p.colSpan; c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || ''; } }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f); else f(); })();

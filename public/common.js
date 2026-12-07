// Funções partilhadas por todas as calculadoras
window.K = (() => {
  const $ = id => document.getElementById(id);
  const num = id => { const v = parseFloat(String($(id).value).replace(",", ".")); return isFinite(v) ? v : 0; };
  const eur = (v, d) => v.toLocaleString("pt-PT", { style: "currency", currency: "EUR", minimumFractionDigits: d ?? (Math.abs(v) >= 100 ? 0 : 2), maximumFractionDigits: d ?? (Math.abs(v) >= 100 ? 0 : 2) });
  const n = (v, d = 0) => v.toLocaleString("pt-PT", { minimumFractionDigits: d, maximumFractionDigits: d });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Preços de referência dos combustíveis (€/l): atualizar todas as semanas, junto com combustiveis.html.
  const REF = { gas: 1.82, die: 1.99, semana: "30 de novembro de 2026" };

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
  function actions(st, get) {
    const box = $("acts"); if (!box) return;
    box.innerHTML = `<button type="button" class="pri" data-a="save">Guardar em A minha poupança</button><button type="button" data-a="share">Partilhar</button><button type="button" data-a="reset">Repor valores</button>`;
    const msg = $("cmsg");
    box.addEventListener("click", async e => {
      const a = e.target.closest("button")?.dataset.a; if (!a) return;
      const r = get(), url = st.link();
      if (a === "reset") { st.reset(); document.querySelector("form")?.dispatchEvent(new Event("input", { bubbles: true })); msg.textContent = "Valores de referência repostos."; }
      if (a === "save") {
        try {
          const list = JSON.parse(localStorage.getItem("eck-saved") || "[]");
          list.unshift({ t: new Date().toLocaleDateString("pt-PT"), page: document.title, title: r.title, summary: r.summary, monthly: r.monthly, url });
          localStorage.setItem("eck-saved", JSON.stringify(list.slice(0, 30)));
          msg.innerHTML = `Guardado. <a href="minha-poupanca.html" style="color:var(--y)">Ver A minha poupança →</a>`;
        } catch (err) { msg.textContent = "Não foi possível guardar neste navegador."; }
      }
      if (a === "share") {
        const text = `${r.summary} Faça a sua conta: ${url}`;
        if (navigator.share) { try { await navigator.share({ title: r.title, text: r.summary, url }); return; } catch (err) { if (err.name === "AbortError") return; } }
        msg.innerHTML = `<a href="https://wa.me/?text=${encodeURIComponent(text)}" style="color:var(--y)">Enviar por WhatsApp</a> · <a href="#" id="cpl" style="color:var(--y)">Copiar link</a>`;
        $("cpl").addEventListener("click", ev => { ev.preventDefault(); copy(url, msg); });
      }
    });
  }
  return { $, num, eur, n, esc, bars, persist, copy, actions, TAR, REF, bill, extraCost };
})();
// Rótulos das tabelas empilhadas no telemóvel
(() => { const f = () => { for (const c of document.querySelectorAll('.stack td:not([data-l])')) { let i = 0, p = c; while (p = p.previousElementSibling) i += p.colSpan; c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || ''; } }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f); else f(); })();

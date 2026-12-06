// Funções partilhadas por todas as calculadoras
window.K = (() => {
  const $ = id => document.getElementById(id);
  const num = id => { const v = parseFloat(String($(id).value).replace(",", ".")); return isFinite(v) ? v : 0; };
  const eur = (v, d) => v.toLocaleString("pt-PT", { style: "currency", currency: "EUR", minimumFractionDigits: d ?? (Math.abs(v) >= 100 ? 0 : 2), maximumFractionDigits: d ?? (Math.abs(v) >= 100 ? 0 : 2) });
  const n = (v, d = 0) => v.toLocaleString("pt-PT", { minimumFractionDigits: d, maximumFractionDigits: d });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function bars(el, rows, fmt) {
    const max = Math.max(...rows.map(r => Math.abs(r.v)), 0.0001);
    el.innerHTML = rows.map(r => `<div class="bar"><div class="top"><span>${esc(r.n)}</span><b>${esc(fmt(r.v))}</b></div><div class="track"><div class="fill" style="width:${(Math.abs(r.v) / max * 100).toFixed(1)}%;background:${r.col}"></div></div>${r.sub ? `<div class="sub">${esc(r.sub)}</div>` : ""}</div>`).join("");
  }
  function persist(key, ids) {
    const def = {}; ids.forEach(id => def[id] = $(id).value);
    try { const s = JSON.parse(localStorage.getItem(key) || "null"); if (s) ids.forEach(id => { if (s[id] != null) $(id).value = s[id]; }); } catch (e) {}
    return {
      save() { try { const o = {}; ids.forEach(id => o[id] = $(id).value); localStorage.setItem(key, JSON.stringify(o)); } catch (e) {} },
      reset() { ids.forEach(id => $(id).value = def[id]); }
    };
  }
  async function copy(text, msgEl) {
    try { await navigator.clipboard.writeText(text); msgEl.textContent = "Resultado copiado."; } catch (e) { msgEl.textContent = text; }
  }
  return { $, num, eur, n, esc, bars, persist, copy };
})();
// Rótulos das tabelas empilhadas no celular
(() => { const f = () => { for (const c of document.querySelectorAll('.stack td:not([data-l])')) { let i = 0, p = c; while (p = p.previousElementSibling) i += p.colSpan; c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || ''; } }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f); else f(); })();

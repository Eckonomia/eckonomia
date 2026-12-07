// Dados de autoconsumo partilhados pelas calculadoras solares (perfis oficiais E-REDES 2026, 15 em 15 minutos).
// Funciona no navegador (window.SOLAR) e no Node (module.exports) para os testes automáticos.
(function (root) {
// ===== Autoconsumo sem bateria (dados oficiais E-REDES 2026) =====
  // Fração do consumo anual coberta na hora pelos painéis, em função de r = produção anual ÷ consumo anual,
  // calculada de 15 em 15 minutos com o perfil doméstico BTN C e o perfil solar MP da E-REDES para 2026.
  const COV = [0,.100,.200,.291,.343,.376,.398,.413,.423,.431,.438,.443,.448,.452,.456,.459,.462,.464,.467,.469,.471,.473,.475,.476,.478,.480,.481,.482,.483,.485,.486,.487,.488,.489,.490,.491,.492,.492,.493,.494,.495];
  function cover(r) { if (r <= 0) return 0; const x = Math.min(r, 4) * 10, i = Math.min(Math.floor(x), 39); return COV.at(i) + (COV.at(i + 1) - COV.at(i)) * (x - i); }
  // Com baterias: mesma simulação de 15 em 15 minutos, bateria com 90% de rendimento e potência até 0,5C.
  // Linhas: capacidade útil em dias de consumo (BB); colunas: produção ÷ consumo de 0 a 3 (passo 0,2).
  const BB = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1.0, 1.25, 1.5], BT = [[0.0,0.2,0.343,0.398,0.423,0.438,0.448,0.456,0.462,0.467,0.471,0.475,0.478,0.481,0.483,0.486],[0.0,0.2,0.391,0.473,0.513,0.533,0.543,0.551,0.557,0.562,0.566,0.57,0.573,0.576,0.578,0.581],[0.0,0.2,0.394,0.53,0.588,0.621,0.638,0.646,0.652,0.657,0.661,0.665,0.668,0.671,0.673,0.676],[0.0,0.2,0.394,0.572,0.65,0.696,0.725,0.74,0.747,0.752,0.756,0.76,0.763,0.766,0.768,0.771],[0.0,0.2,0.394,0.58,0.703,0.763,0.801,0.826,0.839,0.844,0.848,0.851,0.853,0.855,0.857,0.859],[0.0,0.2,0.394,0.58,0.729,0.799,0.844,0.874,0.894,0.906,0.908,0.91,0.911,0.913,0.914,0.915],[0.0,0.2,0.394,0.58,0.729,0.802,0.853,0.89,0.917,0.935,0.946,0.948,0.949,0.95,0.951,0.952],[0.0,0.2,0.394,0.58,0.73,0.802,0.855,0.895,0.927,0.951,0.971,0.984,0.993,0.994,0.994,0.995],[0.0,0.2,0.394,0.58,0.73,0.803,0.855,0.896,0.927,0.952,0.971,0.986,0.996,0.999,0.999,0.999],[0.0,0.2,0.394,0.58,0.731,0.803,0.856,0.896,0.928,0.953,0.972,0.987,0.997,0.999,0.999,0.999],[0.0,0.2,0.394,0.58,0.732,0.804,0.857,0.897,0.929,0.953,0.973,0.987,0.998,0.999,0.999,0.999]];
  function coverBat(r, b) {
    if (b <= 0) return cover(r);
    const lerp1 = row => { const x = Math.min(Math.max(r, 0), 3) / 0.2, i = Math.min(Math.floor(x), 14); return row.at(i) + (row.at(i + 1) - row.at(i)) * (x - i); };
    b = Math.min(b, 1.5); let j = 0; while (j < BB.length - 2 && BB.at(j + 1) < b) j++;
    const t = (b - BB.at(j)) / (BB.at(j + 1) - BB.at(j)), base = lerp1(BT.at(j)), top = lerp1(BT.at(j + 1));
    return Math.max(base + (top - base) * t, cover(r));
  }
  // Consumo diário de cada mês face à média do ano (perfil BTN C da E-REDES): serve para passar uma fatura a consumo anual.
  const SEAS = [1.278, 1.17, 1.058, 0.927, 0.862, 0.876, 0.929, 0.944, 0.881, 0.877, 1.0, 1.204];
  const api = { COV, BB, BT, SEAS, cover, coverBat };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SOLAR = api;
})(typeof window !== "undefined" ? window : globalThis);

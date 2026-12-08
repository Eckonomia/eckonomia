# Testes

- `node --test tests/*.test.js tests/*.test.mjs`: cálculos da fatura, custo extra e autoconsumo (corre também no GitHub a cada envio).
- `python3 tests/smoke.py`: abre todas as páginas no navegador (telemóvel e computador), procura erros e confirma os resultados por defeito. Precisa de um servidor local: `cd public && python3 -m http.server 8765`.

Correr os dois antes de publicar. Se um valor de referência mudar de propósito (por exemplo, tarifas novas), atualizar o teste no mesmo envio.

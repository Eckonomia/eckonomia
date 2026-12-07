# Eckonomia

Código do site [eckonomia.pt](https://eckonomia.pt): calculadoras grátis de custos de energia em Portugal.

- Site estático (HTML, CSS e JavaScript), publicado na Cloudflare.
- Os preços dos combustíveis estão no início do script de `combustiveis.html` (constantes `WEEKS`, `YEAR_AGO` e `FORECAST`) e são atualizados todas as segundas-feiras. Atualizar também `REF` em `common.js` (usado no simulador da página inicial), o quadro de preços em `index.html` e os valores iniciais de `carro-eletrico.html`.

## Publicação

Cada `git push` para o ramo `main` publica o site automaticamente na Cloudflare (`npx wrangler deploy`, configurado em `wrangler.jsonc`).

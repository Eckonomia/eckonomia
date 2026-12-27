# Teste de fumo no navegador: todas as páginas abrem sem erros, sem scroll horizontal no telemóvel,
# e os resultados por defeito batem com os valores verificados. Correr: python3 tests/smoke.py (com servidor em :8765)
import asyncio, sys
from playwright.async_api import async_playwright
BASE = "http://localhost:8765/"
PAGES = ["index", "verificar-fatura", "combustiveis", "carro-eletrico", "consumo-aparelhos", "tarifa-bi-horaria", "paineis-solares", "retorno-upac", "telhado-3d", "minha-poupanca", "metodologia", "sobre", "privacidade", "guias/index", "guias/quantos-paineis-solares", "guias/bateria-solar-vale-a-pena", "guias/tarifa-simples-ou-bi-horaria", "guias/bi-horaria-com-paineis-solares", "guias/consumo-ar-condicionado", "combustiveis-proxima-semana", "widget/combustiveis"]
# (página, seletor, texto esperado contido)
CHECKS = [
  ("carro-eletrico", "#save", "€"),
  ("paineis-solares", "#np", "5"),
  ("paineis-solares", "#verd", "44%"),
  ("telhado-3d", "#rn", "5"),
  ("telhado-3d", "#rc", "44%"),
  ("consumo-aparelhos", "#solar", "painéis"),
  ("retorno-upac", "#pb", "8,9 anos"),
  ("verificar-fatura", "#verd", "Bate certo"),
  ("combustiveis", "#fuels", "1,938"),
  ("combustiveis-proxima-semana", ".fuels", "1,938"),
]
async def main():
    fails = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl"])
        for w in (390, 1280):
            ctx = await b.new_context(viewport={"width": w, "height": 844})
            for name in PAGES:
                pg = await ctx.new_page(); errs = []
                pg.on("pageerror", lambda e, errs=errs: errs.append(str(e)))
                await pg.goto(BASE + name + ".html"); await pg.wait_for_timeout(1800 if name == "telhado-3d" else 600)
                if errs: fails.append(f"{name}@{w}: erro JS {errs[0][:120]}")
                if await pg.evaluate("document.documentElement.scrollWidth") > w + 1: fails.append(f"{name}@{w}: scroll horizontal")
                for (pn, sel, exp) in CHECKS:
                    if pn == name:
                        t = await pg.inner_text(sel)
                        if exp not in t: fails.append(f"{name}@{w}: {sel} = {t[:80]!r}, esperado {exp!r}")
                await pg.close()
            await ctx.close()
        await b.close()
    print("\n".join(fails) or "Tudo certo: %d páginas × 2 ecrãs" % len(PAGES))
    sys.exit(1 if fails else 0)
asyncio.run(main())

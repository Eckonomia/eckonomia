"""Atualização semanal dos combustíveis.

1. Editar public/combustiveis-dados.js (nova linha em WEEKS, FORECAST quando houver).
2. Correr: python3 tools/combustiveis.py
Preenche o texto estático (lido pelo Google e pelos chats de IA sem correr JavaScript)
em combustiveis, combustiveis-proxima-semana, widget e página inicial, e os valores de
referência em common.js, carro-eletrico e sitemap.
"""
import datetime as dt
import json
import pathlib
import re

PUB = pathlib.Path(__file__).resolve().parent.parent / "public"
MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto",
       "setembro", "outubro", "novembro", "dezembro"]
FUELS = [("die", "Gasóleo simples"), ("gas", "Gasolina 95 simples"), ("gpl", "GPL Auto")]


def load():
    s = (PUB / "combustiveis-dados.js").read_text()
    return json.loads(s[s.index("{"):s.rindex("}") + 1])


def d(s):
    return dt.date.fromisoformat(s)


def dia(x, ano=False):
    x = d(x) if isinstance(x, str) else x
    return f"{x.day} de {MES[x.month - 1]}" + (f" de {x.year}" if ano else "")


def semana(x):
    a = d(x); b = a + dt.timedelta(days=6)
    if a.year != b.year:
        return f"{dia(a, True)} a {dia(b, True)}"
    if a.month != b.month:
        return f"{dia(a)} a {dia(b, True)}"
    return f"{a.day} a {dia(b, True)}"


def p3(v):
    return f"{v:.3f}".replace(".", ",")


def c1(v):
    return f"{abs(v):.1f}".replace(".", ",")


def seta(c):
    return "▲" if c > 0.05 else "▼" if c < -0.05 else "="


def put(path, key, html):
    f = PUB / path
    s = f.read_text()
    pat = re.compile(rf"<!--gen:{key}-->.*?<!--/gen-->", re.S)
    assert pat.search(s), (path, key)
    s = pat.sub(lambda m: f"<!--gen:{key}-->{html}<!--/gen-->", s)
    f.write_text(s)


def sub(path, pattern, repl, count=1):
    f = PUB / path
    s = f.read_text()
    s2, n = re.subn(pattern, repl, s, count=count)
    assert n, (path, pattern)
    f.write_text(s2)


def last_of(W, k):
    return next(w for w in reversed(W) if w.get(k) is not None)


def prev_of(W, k):
    ws = [w for w in W if w.get(k) is not None]
    return ws[-2]


def outlook(F):
    """O que se sabe sobre a semana seguinte: previsão nova, ou a estimativa desta semana."""
    W, fc = F["WEEKS"], F["FORECAST"]
    last, prev = W[-1], W[-2]
    if fc and fc["from"] > last["d"]:
        return dict(de=fc["from"], die=fc["die"], gas=fc["gas"], base=last, src=fc["src"], futuro=True)
    if last.get("est"):
        return dict(de=last["d"], die=last["die"], gas=last["gas"], base=prev, src=f"estimativa {last['est']}", futuro=False)
    return None


def main():
    F = load()
    W, YA = F["WEEKS"], F["YEAR_AGO"]
    last = W[-1]
    est = " (estimativa)" if last.get("est") else ""

    # combustiveis: quadro estático e tabela
    put("combustiveis.html", "when", f"Semana de {dia(last['d'], True)}" + (f" · estimativa {last['est']} até a DGEG publicar a média oficial" if last.get("est") else ""))
    cards = []
    for k, name in FUELS:
        w, pw = last_of(W, k), prev_of(W, k)
        c = (w[k] - pw[k]) * 100
        cls = "dn" if c < 0 else "up" if c > 0 else ""
        cards.append(f'<div class="fuel"><h3>{name}</h3><div class="p">{p3(w[k])} <small>€/l{" (estimativa)" if w.get("est") else ""}</small></div><div class="chg"><b class="{cls}">{seta(c)} {c1(c)} cênt.</b> face a {dia(pw["d"])}</div></div>')
    put("combustiveis.html", "fuels", "".join(cards))
    rows = "".join(
        f'<tr><td data-l="Semana">{dia(w["d"], True)}{" *" if w.get("est") else ""}</td><td data-l="Gasóleo" class="n">{p3(w["die"])} €</td><td data-l="Gasolina 95" class="n">{p3(w["gas"])} €</td><td data-l="GPL Auto" class="n">{p3(w["gpl"]) + " €" if w.get("gpl") else "–"}</td></tr>'
        for w in reversed(W))
    tabela = (f'<h3>Preço médio por semana (€/l)</h3><table class="stack"><thead><tr><th>Semana (segunda-feira)</th><th class="n">Gasóleo simples</th><th class="n">Gasolina 95 simples</th><th class="n">GPL Auto</th></tr></thead><tbody>{rows}</tbody></table>'
              + (f'<p class="note">* Estimativa {last["est"]}, substituída pela média oficial da DGEG quando sair.</p>' if last.get("est") else ""))
    put("combustiveis.html", "tabela", tabela)

    # página inicial
    board = []
    for k, name in FUELS:
        w, pw = last_of(W, k), prev_of(W, k)
        c = (w[k] - pw[k]) * 100
        tag = f"<i>{seta(c)} {c1(c)}</i>" if k != "gpl" else ""
        board.append(f'<div class="price"><span>{name.replace("Gasolina 95 simples", "Gasolina 95 simples")}</span><b>{p3(w[k])} <small>€/l</small>{tag}</b></div>')
    fonte = last.get("fonte", "Média DGEG")
    put("index.html", "board", "\n" + "\n".join(board) + f'\n<p class="upd">Semana de {semana(last["d"])} · {fonte} · <a href="combustiveis">Evolução</a> · <a href="combustiveis-proxima-semana">Próxima semana →</a></p>\n')

    # próxima semana
    o = outlook(F)
    if o:
        b = o["base"]
        cd, cg = (o["die"] - b["die"]) * 100, (o["gas"] - b["gas"]) * 100
        verbo = lambda c: "subir" if c > 0.05 else "descer" if c < -0.05 else "ficar igual"
        quando = "deve" if o["futuro"] else "deve"
        resumo = (f'<p class="lede" style="margin:0">Na semana de <b>{semana(o["de"])}</b>, o gasóleo simples {quando} {verbo(cd)} '
                  f'{c1(cd)} cêntimos, para <b>{p3(o["die"])} €/l</b>, e a gasolina 95 {verbo(cg)} {c1(cg)} cêntimos, para <b>{p3(o["gas"])} €/l</b> '
                  f'({o["src"]}, comparada com a média de {dia(b["d"])}).</p>')
        cartoes = "".join(
            f'<div class="fuel"><h3>{name}</h3><div class="p">{p3(v)} <small>€/l</small></div><div class="chg"><b class="{"up" if c > 0 else "dn" if c < 0 else ""}">{seta(c)} {c1(c)} cênt.</b> · num depósito de 50 litros: {"+" if c > 0 else "−" if c < 0 else ""}{f"{abs(c) / 2:.2f}".replace(".", ",")} €</div></div>'
            for name, v, c in [("Gasóleo simples", o["die"], cd), ("Gasolina 95 simples", o["gas"], cg)])
        quando_txt = f'Semana de {semana(o["de"])} · {o["src"]}'
    else:
        resumo = f'<p class="lede" style="margin:0">Ainda não há previsão para a próxima semana. A média mais recente da DGEG ({dia(last["d"])}) é de <b>{p3(last["die"])} €/l</b> no gasóleo e <b>{p3(last["gas"])} €/l</b> na gasolina 95. As previsões saem à sexta-feira.</p>'
        cartoes = ""
        quando_txt = "Sem previsão publicada"
    put("combustiveis-proxima-semana.html", "resumo", resumo)
    put("combustiveis-proxima-semana.html", "cartoes", cartoes)
    put("combustiveis-proxima-semana.html", "quando", quando_txt)
    hist = []
    for a, b in zip(W[-9:-1], W[-8:]):
        cd, cg = (b["die"] - a["die"]) * 100, (b["gas"] - a["gas"]) * 100
        hist.append(f'<tr><td data-l="Semana">{dia(b["d"], True)}{" *" if b.get("est") else ""}</td><td data-l="Gasóleo" class="n">{seta(cd)} {c1(cd)} cênt.</td><td data-l="Gasolina 95" class="n">{seta(cg)} {c1(cg)} cênt.</td></tr>')
    put("combustiveis-proxima-semana.html", "historico", "".join(reversed(hist)))

    # widget
    put("widget/combustiveis.html", "fuels", "".join(
        f'<div class="r"><span>{name}</span><b>{p3(last_of(W, k)[k])} €/l</b></div>' for k, name in FUELS))
    put("widget/combustiveis.html", "when", f"Preço médio em Portugal continental, semana de {dia(last['d'], True)}{est}")

    # referências noutras páginas
    sub("common.js", r'const REF = \{[^}]*\};', f'const REF = {{ gas: {last["gas"]:.2f}, die: {last["die"]:.2f}, semana: "{dia(last["d"], True)}" }};')
    ce = "carro-eletrico.html"
    sub(ce, r'(id="pg"[^>]*value=")[\d.]+', rf'\g<1>{last["gas"]:.2f}')
    sub(ce, r'(id="pd"[^>]*value=")[\d.]+', rf'\g<1>{last["die"]:.2f}')
    sub(ce, r'semana de \d+ de \w+ de \d{4}', f'semana de {dia(last["d"], True)}', count=0)
    sub(ce, r'(<td>Gasolina 95 simples</td><td class="n">≈ )[\d,]+', rf'\g<1>{last["gas"]:.2f}'.replace(".", ","))
    sub(ce, r'(<td>Gasóleo simples</td><td class="n">≈ )[\d,]+', rf'\g<1>{last["die"]:.2f}'.replace(".", ","))
    hoje = dt.date.today().isoformat()
    for page in ("combustiveis", "combustiveis-proxima-semana"):
        sub("sitemap.xml", rf'(<loc>https://eckonomia.pt/{page}</loc><lastmod>)[^<]*', rf'\g<1>{hoje}')
    print("Semana", last["d"], "gasóleo", p3(last["die"]), "gasolina", p3(last["gas"]), "· próxima:", o and (o["de"], p3(o["die"]), p3(o["gas"])))


if __name__ == "__main__":
    main()

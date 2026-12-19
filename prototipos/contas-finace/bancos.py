"""Inclui os ícones e a distribuição da carteira no HTML independente do Finace."""

import base64
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent

# Nome gravado na carteira, arquivo do símbolo, cor usada nos gráficos.
BANCOS = {
    "Itaú Unibanco": ("IT", "#2456BA"),
    "Bradesco": ("BR", "#D92955"),
    "Banco do Brasil": ("BB", "#E0B516"),
    "Santander": ("SA", "#E32629"),
    "Caixa": ("CX", "#147DB4"),
    "BTG Pactual": ("BT", "#153760"),
    "XP Investimentos": ("XP", "#E9AE13"),
    "Nubank": ("NU", "#8934DF"),
    "Banco Inter": ("IN", "#FF7926"),
    "C6 Bank": ("C6", "#424553"),
    "Banco Safra": ("SF", "#495B91"),
    "Banco Original": ("OR", "#13AD6A"),
    "Banco Sofisa": ("SO", "#007569"),
    "PicPay": ("PP", "#19B673"),
    "Mercado Pago": ("MP", "#16ADE0"),
    "BMG": ("BG", "#DF501C"),
    "Banco Pan": ("PA", "#08AABC"),
    "Daycoval": ("DC", "#526ABB"),
    "Paraná Banco": ("PB", "#3B82F6"),
    "Agibank": ("AG", "#6FAD1B"),
    "Rico": ("RI", "#E65939"),
    "Órama": ("OM", "#FFAE4D"),
    "Banco Master": ("BM", "#586880"),
    "Neon": ("NE", "#00B5CA"),
    "Will Bank": ("WB", "#F0CA23"),
    "Tesouro Direto": ("TD", "#5CD6B0"),
    "Outro": ("OT", "#8E9BB8"),
}


def estilos_bancos():
    estilos = [(ROOT / "bancos.css").read_text()]
    for nome, (icone, cor) in BANCOS.items():
        dados = (ROOT / "monogramas" / f"{icone}.svg").read_bytes()
        imagem = base64.b64encode(dados).decode("ascii")
        estilos.append(f'.marca-banco.{icone}{{background-image:url("data:image/svg+xml;base64,{imagem}")}}')
    return "\n".join(estilos) + "\n"


def incluir_bancos(html):
    for nome, (icone, cor) in BANCOS.items():
        padrao = rf"{{n:'{re.escape(nome)}', c:'#[a-fA-F0-9]{{6}}'}}"
        registro = f"{{n:'{nome}', c:'{cor}', icone:'{icone}'}}"
        html, ocorrencias = re.subn(padrao, registro, html)
        if ocorrencias != 1:
            raise ValueError(f"Confira o cadastro de {nome}")

    html = html.replace("</style>", estilos_bancos() + "</style>", 1)
    inicio = html.index("function alocacao(dados)")
    fim = html.index("/* ===", inicio)
    html = html[:inicio] + (ROOT / "bancos.js").read_text() + "\n\n" + html[fim:]
    html = html.replace("  listaPosicoes(dados);\n  alocacao(dados);",
                        "  const grupos = agruparPorBanco(dados);\n"
                        "  listaPosicoes(dados, grupos);\n  alocacao(dados, grupos);")
    html = html.replace("function listaPosicoes(dados){", "function listaPosicoes(dados, grupos = agruparPorBanco(dados)){")
    html = html.replace("  const grupos = agruparPorBanco(dados);\n  const nApl", "  const nApl")
    html = html.replace('<div class="av" style="background:${c}">${sigla(g.banco)}',
                        '<div class="av">${marcaBanco(g.banco)}')
    html = html.replace('<span class="diario-av" style="background:${cor(b.banco)}">${esc(sigla(b.banco))}</span>',
                        '${marcaBanco(b.banco)}')
    html = html.replace('<i style="background:${cor(b.banco)}"></i>', '${marcaBanco(b.banco)}')
    html = html.replace('<i style="background:${x.c}"></i><span class="nm">${esc(x.b)}</span>',
                        '${marcaBanco(x.b)}<i style="background:${x.c}"></i><span class="nm">${esc(x.b)}</span>')
    return html

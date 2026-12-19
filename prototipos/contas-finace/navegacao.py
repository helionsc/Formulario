"""Substitui a barra da carteira original nas versões web e embarcada."""

import re


ICONES = {
    "hist": '<path d="M5 19v-6m7 6V5m7 14V9"/>',
    "fut": '<path d="m3 17 6-6 4 4 8-9m-6 0h6v6"/>',
}


def atualizar_navegacao(html):
    # A fonte versionada acumula várias gerações de estilos do menu.
    for inicio, fim in [
        ("/* navegação */", ".fab{"),
        ("/* abas: 4 itens + botão central */", ".fab{"),
        ("/* indicador que desliza entre as abas */", "/* segmentado com indicador"),
        ("/* Navegação flutuante em vidro", ".fab{display:none}"),
        ("/* O ícone mantém seu nome acessível", ".perfil-dialog{"),
        ("/* indicador que acompanha a aba ativa */", "/* indicador dos modos do gráfico */"),
    ]:
        pos = html.index(inicio)
        html = html[:pos] + html[html.index(fim, pos):]
    html = html.replace("html[data-nivel] nav .tab.on{color:var(--marca)}", "")
    for aba, desenho in ICONES.items():
        # A mesma ação usa o mesmo símbolo nos atalhos e na barra inferior.
        padrao = rf'(<button [^>]*data-(?:v|acao)="{aba}"[^>]*>\s*(?:<span>)?<svg [^>]*>).*?</svg>'
        html, quantidade = re.subn(padrao, rf'\g<1>{desenho}</svg>', html)
        if quantidade != 2:
            raise ValueError(f"Confira os ícones da aba {aba}")

    # O indicador ocupa uma coluna da grade. A largura acompanha o menu por CSS,
    # mesmo durante o toque, a rotação da tela e a animação de compactação.
    html = html.replace("const nav=document.querySelector('nav'),dock=nav&&nav.querySelector('.nav-in');",
                        "const nav=document.querySelector('nav');")
    html = html.replace("if(!nav||!dock)return;", "if(!nav)return;")
    html = html.replace(";requestAnimationFrame(moveInd);", ";")
    html = html.replace("    else requestAnimationFrame(moveInd);\n", "")
    html = html.replace("  if(typeof ResizeObserver==='function')new ResizeObserver(moveInd).observe(dock);\n"
                        "  else dock.addEventListener('transitionend',moveInd);\n", "")
    html = html.replace("moveInd(); moveMind(", "moveMind(")
    inicio = html.index("  document.querySelectorAll('.tab').forEach(o=>o.classList.remove('on'));")
    fim = html.index("  document.querySelectorAll('.view')", inicio)
    html = html[:inicio] + """  if(atual){
    atual.classList.remove('on');
    atual.removeAttribute('aria-current');
  }
  t.classList.add('on');
  t.setAttribute('aria-current','page');
  const coluna = Array.from(t.parentElement.querySelectorAll('.tab')).indexOf(t);
  $('navInd').style.transform = `translateX(${coluna * 100}%)`;
""" + html[fim:]
    html = html.replace("window.scrollTo({top:0, behavior:'smooth'});\n  requestAnimationFrame(() => {\n    const d = calcular();",
                        "window.scrollTo({top:0, behavior:atual === t && !reduz() ? 'smooth' : 'instant'});\n"
                        "  requestAnimationFrame(() => {\n    const d = calcular();")
    return html

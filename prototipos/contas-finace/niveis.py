"""Acrescenta as faixas e o cartão de metas às carteiras do Finace."""

import json


FAIXAS = [
    {"id": "n1", "minimo": 0, "cor": "#135A50", "nome": "Origem"},
    {"id": "n5", "minimo": 10000, "cor": "#14213D", "nome": "Horizonte", "legado": "n1"},
    {"id": "n6", "minimo": 25000, "cor": "#543D78", "nome": "Prisma", "legado": "n1"},
    {"id": "n2", "minimo": 50000, "cor": "#DDE1E7", "nome": "Atlas"},
    {"id": "n3", "minimo": 100000, "cor": "#2A2D33", "nome": "Titânio"},
    {"id": "n4", "minimo": 150000, "cor": "#6E5419", "nome": "Áureo"},
    {"id": "n7", "minimo": 200000, "cor": "#000000", "nome": "Ônix", "legado": "n4"},
]

CARD = '''    <div class="sec" id="secNiveis" hidden>
      <details class="card nivel-card">
        <summary class="nivel-resumo">
          <span>Níveis da carteira</span>
          <span class="nivel-atual"><span class="nivel-cor" aria-hidden="true"></span><strong id="nivelAtual"></strong><span class="nivel-seta" aria-hidden="true"></span></span>
        </summary>
        <div class="nivel-conteudo">
          <p class="nivel-meta" id="nivelMeta"></p>
          <progress id="nivelBarra" max="100" value="0" aria-label="Progresso até o próximo nível"></progress>
          <p class="nivel-info" id="nivelFalta"></p>
          <button class="nivel-link" type="button" id="abrirNiveis" aria-haspopup="dialog" aria-controls="niveisDialog">Ver todos os níveis <span aria-hidden="true">›</span></button>
        </div>
      </details>
    </div>
'''

OPTION = '''  <label class="opt nivel-opt">
    <span class="opt-t"><b>Mostrar níveis da carteira</b><span>Exibe os marcos do saldo líquido e o progresso até o próximo nível.</span></span>
    <input type="checkbox" id="mostrarNiveis" checked>
  </label>
'''

DIALOG = '''<dialog class="perfil-dialog niveis-dialog" id="niveisDialog" aria-labelledby="niveisTitulo">
  <h2 id="niveisTitulo">Níveis da carteira</h2>
  <p>Os marcos acompanham o saldo líquido da carteira. Cada faixa tem uma cor.</p>
  <ol id="listaNiveis" class="lista-niveis"></ol>
  <form method="dialog"><button class="cta ghost" autofocus>Concluir</button></form>
</dialog>
'''

STYLE = '''
#secNiveis[hidden], #nivelBarra[hidden], body.hide #secNiveis{display:none!important}
#secNiveis{margin-top:12px}
.nivel-resumo{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:48px;padding:10px 14px;border-radius:inherit;list-style:none;font-size:13px;font-weight:600;cursor:pointer}
.nivel-resumo::-webkit-details-marker{display:none}
.nivel-resumo:focus-visible,.nivel-link:focus-visible,.nivel-opt input:focus-visible{outline:2px solid var(--marca);outline-offset:-2px}
.nivel-atual{display:flex;align-items:center;gap:7px}
.nivel-atual strong{font-weight:650}
.nivel-cor{display:inline-block;flex:none;width:13px;height:13px;border-radius:50%;background:var(--hb);border:1px solid #0003}
.nivel-seta{flex:none;width:7px;height:7px;margin:-4px 2px 0 4px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(45deg)}
.nivel-card[open] .nivel-seta{margin-top:4px;transform:rotate(225deg)}
.nivel-conteudo{display:grid;gap:8px;margin:0 14px;padding:12px 0 4px;border-top:1px solid var(--line)}
.nivel-meta,.nivel-info{margin:0;font-size:12px;line-height:1.4;color:var(--ink-2)}
.nivel-meta{font-weight:600;color:var(--ink)}
.nivel-link{justify-self:start;min-height:44px;padding:0 8px;margin-left:-8px;border:0;border-radius:8px;background:transparent;color:var(--marca);font:inherit;font-size:12px;font-weight:650;text-align:left;cursor:pointer}
.nivel-card progress{display:block;width:100%;height:7px;appearance:none;border:0;border-radius:999px;background:var(--surface-2);overflow:hidden}
.nivel-card progress::-webkit-progress-bar{background:var(--surface-2);border-radius:999px}
.nivel-card progress::-webkit-progress-value{background:var(--marca);border-radius:999px}
.nivel-card progress::-moz-progress-bar{background:var(--marca);border-radius:999px}
.nivel-opt{cursor:pointer}
.nivel-opt input{flex:none;width:20px;height:20px;margin:0 6px;accent-color:var(--marca);cursor:pointer}
.niveis-dialog{max-height:calc(100dvh - 32px);overflow:auto;background:var(--card);color:var(--ink)}
.lista-niveis{list-style:none;margin:0;padding:0}
.lista-niveis li{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:8px;padding:10px 0;border-bottom:1px solid var(--line)}
.lista-niveis li span:not(.nivel-cor){font-size:12px}
.lista-niveis li b{font-size:13px;display:block;margin-bottom:2px}
.lista-niveis li > span:last-child{color:var(--ink-2);text-align:right}
'''

SCRIPT = '''
function aplicarNivel(saldoLiquido){
  const centavos = Math.round(saldoLiquido * 100);
  const proximo = NIVEIS.findIndex(faixa => centavos < faixa.minimo * 100);
  const indice = proximo < 0 ? NIVEIS.length - 1 : proximo - 1;
  const faixa = NIVEIS[Math.max(0, indice)];
  const raiz = document.documentElement;
  if(raiz.dataset.nivelCarteira !== faixa.id){
    raiz.dataset.nivelCarteira = faixa.id;
    // Os apps anteriores ainda leem data-nivel para definir a barra e o ícone.
    raiz.dataset.nivel = faixa.legado || faixa.id;
    document.querySelector('meta[name="theme-color"]').content = faixa.cor;
    $('metaStatus').content = faixa.id === 'n2' ? 'default' : 'black-translucent';
    try{ protoStorage.setItem('nivel-topo', faixa.id); }catch(e){}
  }
  const marco = NIVEIS[proximo];
  $('nivelAtual').textContent = faixa.nome;
  $('nivelMeta').textContent = marco ? 'Próximo nível: ' + marco.nome + ' · ' + fmt(marco.minimo) : 'Último nível alcançado';
  $('nivelFalta').textContent = marco ? 'Faltam ' + fmt((marco.minimo * 100 - centavos) / 100) + ' no saldo líquido' : 'Saldo líquido de ' + fmt(faixa.minimo) + ' ou mais';
  $('nivelBarra').hidden = !marco;
  $('nivelBarra').value = marco ? centavos / marco.minimo : 100;
}

const mostrarNiveis = $('mostrarNiveis');
const chaveNiveis = 'finace:mostrar-niveis';
try{ mostrarNiveis.checked = localStorage.getItem(chaveNiveis) !== 'false'; }catch(e){}
$('secNiveis').hidden = !mostrarNiveis.checked;
mostrarNiveis.onchange = () => {
  $('secNiveis').hidden = !mostrarNiveis.checked;
  try{ localStorage.setItem(chaveNiveis, String(mostrarNiveis.checked)); }catch(e){}
};
$('abrirNiveis').onclick = () => {
  const atual = NIVEIS.findIndex(faixa => faixa.id === document.documentElement.dataset.nivelCarteira);
  $('listaNiveis').innerHTML = NIVEIS.map((faixa, indice) => `
    <li${indice === atual ? ' aria-current="step"' : ''}>
      <span class="nivel-cor" style="background:${faixa.cor}" aria-hidden="true"></span>
      <span><b>${faixa.nome}</b>${faixa.minimo ? fmt(faixa.minimo) : 'Faixa inicial'}</span>
      <span>${indice === atual ? 'Atual' : indice < atual ? 'Alcançado' : indice === atual + 1 ? 'Próximo' : ''}</span>
    </li>`).join('');
  $('niveisDialog').showModal();
};
'''


def adicionar_niveis(html):
    cores = {faixa["id"]: faixa["cor"] for faixa in FAIXAS}
    legados = {faixa["id"]: faixa["legado"] for faixa in FAIXAS if "legado" in faixa}
    html = html.replace("var cores = {n1:'#14213D', n2:'#DDE1E7', n3:'#2A2D33', n4:'#6E5419'};",
                        f"var cores = {json.dumps(cores)}, legados = {json.dumps(legados)};")
    html = html.replace("document.documentElement.setAttribute('data-nivel', n);",
                        "document.documentElement.dataset.nivelCarteira = n;\n"
                        "  document.documentElement.dataset.nivel = legados[n] || n;")
    inicio = html.index("/* Faixas pelo total aplicado:")
    fim = html.index("function render(){", inicio)
    html = html[:inicio] + f"const NIVEIS = {json.dumps(FAIXAS, ensure_ascii=False)};\n" + SCRIPT + html[fim:]
    html = html.replace("  aplicarNivel(T.aplic);", "  aplicarNivel(T.liq);", 1)
    html = html.replace('    <div class="sec" id="secVenc"', CARD + '    <div class="sec" id="secVenc"', 1)
    html = html.replace('  <div class="dinfo" id="dInfo">', OPTION + '  <div class="dinfo" id="dInfo">', 1)
    html = html.replace('<div class="toast" id="toast">', DIALOG + '<div class="toast" id="toast">', 1)
    temas = "\n".join(f'html[data-nivel-carteira="{faixa["id"]}"]'
                      f'{{--hb:{faixa["cor"]};--marca:{faixa["cor"]}}}'
                      for faixa in FAIXAS if faixa["id"] == "n1" or "legado" in faixa)
    return html.replace("</style>", temas + STYLE + "</style>", 1)
